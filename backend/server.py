from fastapi import FastAPI, APIRouter, HTTPException, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
import jwt
import bcrypt
import socket
import ssl
import asyncio
import aiohttp
import re
import json
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
from datetime import datetime, timezone, timedelta
from urllib.parse import urlparse

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', str(uuid.uuid4()))
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# --- Models ---
class UserRegister(BaseModel):
    name: str
    email: str
    password: str

class UserLogin(BaseModel):
    email: str
    password: str

class DomainCheckRequest(BaseModel):
    domains: List[str]

class EmailVerifyRequest(BaseModel):
    emails: List[str]

class PlagiarismCheckRequest(BaseModel):
    text: str

class SocialScanRequest(BaseModel):
    username: str

class EcommerceScanRequest(BaseModel):
    url: str

class WebsiteSafetyRequest(BaseModel):
    url: str

class CryptoAddressRequest(BaseModel):
    address: str
    chain: Optional[str] = "auto"

class SocialAuthenticityRequest(BaseModel):
    profile_url: str
    platform: Optional[str] = "auto"

class PriceCheckRequest(BaseModel):
    product_name: str
    category: Optional[str] = None

class SupplierDirectoryRequest(BaseModel):
    supplier_name: str
    platform: Optional[str] = None

class DarkWebCheckRequest(BaseModel):
    query: str
    check_type: str = "url"  # url, email, username, domain

# --- Auth Helpers ---
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str) -> str:
    payload = {
        "user_id": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS),
        "iat": datetime.now(timezone.utc)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# --- Auth Endpoints ---
@api_router.post("/auth/register")
async def register(data: UserRegister):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "name": data.name,
        "email": data.email,
        "password": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "scans_count": 0
    }
    await db.users.insert_one(user)
    token = create_token(user_id)
    return {"token": token, "user": {"id": user_id, "name": data.name, "email": data.email}}

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(user["id"])
    return {"token": token, "user": {"id": user["id"], "name": user["name"], "email": user["email"]}}

@api_router.get("/auth/me")
async def get_me(user=Depends(get_current_user)):
    return {"id": user["id"], "name": user["name"], "email": user["email"], "scans_count": user.get("scans_count", 0)}

# --- Domain Check ---
@api_router.post("/tools/domain-check")
async def domain_check(data: DomainCheckRequest, user=Depends(get_current_user)):
    results = []
    for domain in data.domains[:20]:
        domain = domain.strip().lower().replace("https://", "").replace("http://", "").split("/")[0]
        if not domain:
            continue
        result = {"domain": domain, "status": "unknown", "dns": False, "ssl": False, "http": False, "details": {}}
        try:
            ip = socket.gethostbyname(domain)
            result["dns"] = True
            result["details"]["ip"] = ip
            result["status"] = "active"
        except socket.gaierror:
            result["status"] = "inactive"
            result["details"]["error"] = "DNS resolution failed"
            results.append(result)
            continue
        try:
            ctx = ssl.create_default_context()
            with ctx.wrap_socket(socket.socket(), server_hostname=domain) as s:
                s.settimeout(5)
                s.connect((domain, 443))
                cert = s.getpeercert()
                result["ssl"] = True
                result["details"]["ssl_issuer"] = str(dict(x[0] for x in cert.get("issuer", [])))
                result["details"]["ssl_expiry"] = cert.get("notAfter", "")
        except Exception:
            result["details"]["ssl_note"] = "SSL check failed or no SSL"
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=5)) as session:
                async with session.get(f"https://{domain}", ssl=False) as resp:
                    result["http"] = True
                    result["details"]["http_status"] = resp.status
                    result["details"]["server"] = resp.headers.get("Server", "Unknown")
        except Exception:
            try:
                async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=5)) as session:
                    async with session.get(f"http://{domain}") as resp:
                        result["http"] = True
                        result["details"]["http_status"] = resp.status
            except Exception:
                result["details"]["http_note"] = "HTTP connection failed"
        results.append(result)

    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "domain_check",
        "input": data.domains, "results": results,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": results}

# --- Email Verification ---
DISPOSABLE_DOMAINS = {"tempmail.com", "throwaway.email", "guerrillamail.com", "mailinator.com", "yopmail.com", "sharklasers.com", "dispostable.com", "trashmail.com", "10minutemail.com", "guerrillamailblock.com"}

@api_router.post("/tools/email-verify")
async def email_verify(data: EmailVerifyRequest, user=Depends(get_current_user)):
    results = []
    for email in data.emails[:50]:
        email = email.strip().lower()
        if not email:
            continue
        result = {"email": email, "valid_format": False, "mx_records": False, "disposable": False, "free_provider": False, "score": 0, "risk": "unknown"}
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        if re.match(pattern, email):
            result["valid_format"] = True
            result["score"] += 30
        else:
            result["risk"] = "high"
            results.append(result)
            continue
        domain = email.split("@")[1]
        if domain in DISPOSABLE_DOMAINS:
            result["disposable"] = True
            result["risk"] = "high"
            result["score"] = 15
            results.append(result)
            continue
        try:
            import dns.resolver
            mx_records = dns.resolver.resolve(domain, 'MX')
            result["mx_records"] = True
            result["score"] += 40
            result["mx_hosts"] = [str(r.exchange) for r in mx_records]
        except Exception:
            pass
        try:
            socket.gethostbyname(domain)
            result["score"] += 20
        except Exception:
            pass
        free_providers = {"gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "icloud.com", "mail.com", "protonmail.com", "zoho.com"}
        result["free_provider"] = domain in free_providers
        if result["score"] >= 80:
            result["risk"] = "low"
        elif result["score"] >= 50:
            result["risk"] = "medium"
        else:
            result["risk"] = "high"
        results.append(result)

    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "email_verify",
        "input": data.emails, "results": results,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": results}

# --- Plagiarism Checker (GPT-5.2) ---
@api_router.post("/tools/plagiarism-check")
async def plagiarism_check(data: PlagiarismCheckRequest, user=Depends(get_current_user)):
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="AI service not configured")

    chat = LlmChat(
        api_key=api_key,
        session_id=f"plagiarism-{uuid.uuid4()}",
        system_message="""You are an AI plagiarism and content analysis expert. Analyze the given text and respond ONLY with valid JSON:
{
    "ai_score": <0-100 how likely AI-written>,
    "originality_score": <0-100 how original>,
    "quality_score": <0-100 writing quality>,
    "findings": ["finding1", "finding2", "finding3"],
    "suspicious_patterns": ["pattern1", "pattern2"],
    "recommendation": "brief summary",
    "reading_level": "grade level estimate"
}"""
    ).with_model("openai", "gpt-5.2")

    message = UserMessage(text=f"Analyze this text for plagiarism and AI detection:\n\n{data.text[:5000]}")
    response = await chat.send_message(message)

    try:
        json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response, re.DOTALL)
        if json_match:
            analysis = json.loads(json_match.group())
        else:
            analysis = {"ai_score": 50, "originality_score": 50, "quality_score": 50, "findings": [response[:300]], "suspicious_patterns": [], "recommendation": response[:500], "reading_level": "Unknown"}
    except (json.JSONDecodeError, Exception):
        analysis = {"ai_score": 50, "originality_score": 50, "quality_score": 50, "findings": [response[:300]], "suspicious_patterns": [], "recommendation": response[:500], "reading_level": "Unknown"}

    analysis["word_count"] = len(data.text.split())
    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "plagiarism_check",
        "input": {"text_preview": data.text[:200] + "...", "word_count": len(data.text.split())},
        "results": analysis, "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": analysis}

# --- Social Media Scanner ---
SOCIAL_PLATFORMS = {
    "twitter": "https://x.com/{username}",
    "instagram": "https://www.instagram.com/{username}/",
    "github": "https://github.com/{username}",
    "linkedin": "https://www.linkedin.com/in/{username}",
    "tiktok": "https://www.tiktok.com/@{username}",
    "youtube": "https://www.youtube.com/@{username}",
    "reddit": "https://www.reddit.com/user/{username}",
    "pinterest": "https://www.pinterest.com/{username}/",
    "facebook": "https://www.facebook.com/{username}",
    "twitch": "https://www.twitch.tv/{username}",
}

@api_router.post("/tools/social-scan")
async def social_scan(data: SocialScanRequest, user=Depends(get_current_user)):
    username = data.username.strip().lstrip("@")
    results = []

    async def check_platform(platform, url_template):
        url = url_template.format(username=username)
        try:
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=8), headers=headers) as session:
                async with session.get(url, allow_redirects=True, ssl=False) as resp:
                    found = resp.status == 200
                    return {"platform": platform, "url": url, "found": found, "status_code": resp.status}
        except Exception:
            return {"platform": platform, "url": url, "found": False, "status_code": 0, "error": "timeout"}

    tasks = [check_platform(p, u) for p, u in SOCIAL_PLATFORMS.items()]
    results = await asyncio.gather(*tasks)
    found_count = sum(1 for r in results if r.get("found"))

    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "social_scan",
        "input": {"username": username},
        "results": {"profiles": list(results), "found_count": found_count, "total_platforms": len(SOCIAL_PLATFORMS)},
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": scan["results"]}

# --- E-commerce Supplier Scanner ---
@api_router.post("/tools/ecommerce-scan")
async def ecommerce_scan(data: EcommerceScanRequest, user=Depends(get_current_user)):
    url = data.url.strip()
    if not url.startswith("http"):
        url = f"https://{url}"
    parsed = urlparse(url)
    domain = parsed.netloc or parsed.path.split("/")[0]

    result = {"url": url, "domain": domain, "trust_score": 0, "checks": {}, "red_flags": [], "green_flags": [], "recommendation": ""}

    try:
        ctx = ssl.create_default_context()
        with ctx.wrap_socket(socket.socket(), server_hostname=domain) as s:
            s.settimeout(5)
            s.connect((domain, 443))
            result["checks"]["ssl"] = True
            result["trust_score"] += 20
            result["green_flags"].append("Valid SSL certificate")
    except Exception:
        result["checks"]["ssl"] = False
        result["red_flags"].append("No valid SSL certificate")

    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
            async with session.get(url, ssl=False) as resp:
                result["checks"]["accessible"] = resp.status == 200
                if resp.status == 200:
                    result["trust_score"] += 15
                    result["green_flags"].append("Website is accessible")
                    body = (await resp.text()).lower()
                    checks = [
                        (["contact", "phone", "email", "address"], "contact_info", 15, "Contact information found", "No contact information found"),
                        (["privacy policy", "terms of service", "terms and conditions"], "privacy_policy", 10, "Privacy policy / Terms found", "No privacy policy or terms found"),
                        (["secure checkout", "stripe", "paypal", "visa", "mastercard"], "payment_security", 15, "Secure payment indicators found", None),
                        (["return policy", "refund", "money back", "guarantee"], "return_policy", 10, "Return/refund policy found", "No return policy found"),
                        (["review", "testimonial", "rating", "stars"], "social_proof", 10, "Social proof/reviews found", None),
                    ]
                    for terms, key, score, green, red in checks:
                        found = any(t in body for t in terms)
                        result["checks"][key] = found
                        if found:
                            result["trust_score"] += score
                            result["green_flags"].append(green)
                        elif red:
                            result["red_flags"].append(red)
    except Exception:
        result["checks"]["accessible"] = False
        result["red_flags"].append("Website is not accessible")

    result["trust_score"] = min(result["trust_score"], 100)
    if result["trust_score"] >= 70:
        result["recommendation"] = "This supplier appears trustworthy. Standard precautions recommended."
    elif result["trust_score"] >= 40:
        result["recommendation"] = "Exercise caution. Some trust indicators missing. Research further before purchasing."
    else:
        result["recommendation"] = "High risk. Multiple trust indicators missing. Proceed with extreme caution."

    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "ecommerce_scan",
        "input": {"url": url}, "results": result,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Website Safety Scanner ---
@api_router.post("/tools/website-safety")
async def website_safety(data: WebsiteSafetyRequest, user=Depends(get_current_user)):
    url = data.url.strip()
    if not url.startswith("http"):
        url = f"https://{url}"
    parsed = urlparse(url)
    domain = parsed.netloc or parsed.path.split("/")[0]

    result = {"url": url, "domain": domain, "safety_score": 0, "checks": {}, "threats": [], "safe_indicators": [], "overall_rating": "Unknown"}

    try:
        ctx = ssl.create_default_context()
        with ctx.wrap_socket(socket.socket(), server_hostname=domain) as s:
            s.settimeout(5)
            s.connect((domain, 443))
            cert = s.getpeercert()
            result["checks"]["ssl_valid"] = True
            result["checks"]["ssl_expiry"] = cert.get("notAfter", "")
            result["safety_score"] += 25
            result["safe_indicators"].append("Valid SSL certificate")
    except Exception:
        result["checks"]["ssl_valid"] = False
        result["threats"].append("No valid SSL certificate")

    try:
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
            async with session.get(url, ssl=False) as resp:
                result["checks"]["accessible"] = True
                result["checks"]["status_code"] = resp.status
                result["safety_score"] += 15
                headers = {k.lower(): v for k, v in resp.headers.items()}
                security_checks = [
                    ("strict-transport-security", "hsts", 10, "HSTS enabled"),
                    ("x-frame-options", "x_frame", 10, "Clickjacking protection"),
                    ("x-content-type-options", "content_type", 5, "Content type protection"),
                    ("content-security-policy", "csp", 15, "Content Security Policy"),
                ]
                for header, key, score, label in security_checks:
                    if header in headers:
                        result["checks"][key] = True
                        result["safety_score"] += score
                        result["safe_indicators"].append(label)

                if resp.history and len(resp.history) > 3:
                    result["threats"].append("Multiple redirects detected")
                    result["safety_score"] -= 10

                body = (await resp.text()).lower()
                suspicious = ["you've won", "click here immediately", "urgent action required", "account suspended"]
                found_sus = [t for t in suspicious if t in body]
                if found_sus:
                    result["threats"].append(f"Suspicious content: {', '.join(found_sus)}")
                    result["safety_score"] -= 5 * len(found_sus)

                scripts = re.findall(r'<script[^>]*src=["\']([^"\']*)', body)
                result["checks"]["external_scripts"] = len(scripts)
                if len(scripts) > 20:
                    result["threats"].append(f"High external scripts count ({len(scripts)})")
    except Exception:
        result["checks"]["accessible"] = False
        result["threats"].append("Website not accessible")

    try:
        ip = socket.gethostbyname(domain)
        result["checks"]["dns_resolves"] = True
        result["checks"]["ip_address"] = ip
        result["safety_score"] += 15
    except Exception:
        result["checks"]["dns_resolves"] = False
        result["threats"].append("DNS does not resolve")

    result["safety_score"] = max(0, min(100, result["safety_score"]))
    if result["safety_score"] >= 70:
        result["overall_rating"] = "Safe"
    elif result["safety_score"] >= 40:
        result["overall_rating"] = "Moderate Risk"
    else:
        result["overall_rating"] = "High Risk"

    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "website_safety",
        "input": {"url": url}, "results": result,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Scan History ---
@api_router.get("/scans/history")
async def get_scan_history(user=Depends(get_current_user)):
    scans = await db.scans.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    return {"scans": scans}

@api_router.get("/scans/{scan_id}")
async def get_scan(scan_id: str, user=Depends(get_current_user)):
    scan = await db.scans.find_one({"id": scan_id, "user_id": user["id"]}, {"_id": 0})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    return scan

# --- Dashboard Stats ---
@api_router.get("/dashboard/stats")
async def get_dashboard_stats(user=Depends(get_current_user)):
    total_scans = await db.scans.count_documents({"user_id": user["id"]})
    pipeline = [{"$match": {"user_id": user["id"]}}, {"$group": {"_id": "$type", "count": {"$sum": 1}}}]
    type_counts = {}
    async for doc in db.scans.aggregate(pipeline):
        type_counts[doc["_id"]] = doc["count"]
    recent = await db.scans.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(5)
    return {"total_scans": total_scans, "scan_types": type_counts, "recent_scans": recent, "member_since": user.get("created_at", "")}

app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
