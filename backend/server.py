import asyncio
import html
import io
import json
import logging
import os
import re
import socket
import ssl
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import List, Optional
from urllib.parse import urlparse

import aiohttp
import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Query
from fastapi.responses import StreamingResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from starlette.middleware.cors import CORSMiddleware

from logic import (
    MIN_PASSWORD_LENGTH,
    api_key_preview,
    assert_public_hostname,
    assert_public_http_url,
    crypto_explorer_url,
    detect_crypto_chain,
    detect_social_platform,
    email_risk_from_score,
    hash_api_key,
    is_disposable_email,
    is_free_email_provider,
    is_valid_email,
    normalize_domain,
    normalize_email,
    threat_level_from_score,
)


def load_llm_client():
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    return LlmChat, UserMessage


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ.get('MONGO_URL')
db_name = os.environ.get('DB_NAME')
if not mongo_url or not db_name:
    raise RuntimeError("MONGO_URL and DB_NAME must be set. Copy backend/.env.example to backend/.env.")

client = AsyncIOMotorClient(mongo_url)
db = client[db_name]

JWT_SECRET = os.environ.get('JWT_SECRET', '')
if len(JWT_SECRET) < 16:
    raise RuntimeError("JWT_SECRET must be set to a string of at least 16 characters.")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# --- Subscription Tiers ---
TIERS = {
    "free": {
        "name": "Free",
        "scans_per_month": 25,
        "watchlist_items": 5,
        "batch_limit": 5,
        "api_access": False,
        "pdf_reports": False,
        "priority_support": False,
        "price": 0
    },
    "pro": {
        "name": "Pro",
        "scans_per_month": 500,
        "watchlist_items": 50,
        "batch_limit": 50,
        "api_access": True,
        "pdf_reports": True,
        "priority_support": False,
        "price": 19
    },
    "enterprise": {
        "name": "Enterprise",
        "scans_per_month": -1,  # Unlimited
        "watchlist_items": -1,
        "batch_limit": 200,
        "api_access": True,
        "pdf_reports": True,
        "priority_support": True,
        "price": 99
    }
}

app = FastAPI(title="Logic.IQ API", version="1.0.0", description="AI-powered verification and security intelligence platform")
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

# --- New Models for Marketability Features ---
class WatchlistItem(BaseModel):
    item_type: str  # domain, email, crypto, url
    value: str
    name: Optional[str] = None
    alert_on_change: bool = True

class WatchlistUpdateRequest(BaseModel):
    name: Optional[str] = None
    alert_on_change: Optional[bool] = None

class APIKeyRequest(BaseModel):
    name: str

class FeedbackRequest(BaseModel):
    scan_id: str
    rating: int  # 1-5
    comment: Optional[str] = None

class ReportScamRequest(BaseModel):
    url: str
    scam_type: str  # phishing, fake_shop, crypto_scam, malware, other
    description: Optional[str] = None
    evidence_urls: Optional[List[str]] = None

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

def generate_api_key() -> str:
    return f"liq_{uuid.uuid4().hex}"

def require_public_hostname(value: str) -> str:
    host = normalize_domain(value)
    try:
        assert_public_hostname(host)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return host

def require_public_url(value: str) -> str:
    try:
        return assert_public_http_url(value)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    
    # Check if it's an API key
    if token.startswith("liq_"):
        api_key = await db.api_keys.find_one({"key_hash": hash_api_key(token), "active": True}, {"_id": 0})
        if not api_key:
            raise HTTPException(status_code=401, detail="Invalid API key")
        user = await db.users.find_one({"id": api_key["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        # Update last used
        await db.api_keys.update_one({"id": api_key["id"]}, {"$set": {"last_used": datetime.now(timezone.utc).isoformat()}})
        return user
    
    # Otherwise treat as JWT
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# --- Usage & Tier Helpers ---
async def get_user_tier(user: dict) -> dict:
    tier_name = user.get("tier", "free")
    return TIERS.get(tier_name, TIERS["free"])

async def check_usage_limit(user: dict, increment: bool = True) -> dict:
    """Check if user has remaining scans, return usage info"""
    tier = await get_user_tier(user)
    
    # Get current month's usage
    now = datetime.now(timezone.utc)
    month_key = now.strftime("%Y-%m")
    
    usage = await db.usage.find_one({"user_id": user["id"], "month": month_key}, {"_id": 0})
    
    if not usage:
        usage = {"user_id": user["id"], "month": month_key, "scans": 0, "created_at": now.isoformat()}
        await db.usage.insert_one(usage)
    
    scans_used = usage.get("scans", 0)
    scans_limit = tier["scans_per_month"]
    
    # -1 means unlimited
    if scans_limit != -1 and scans_used >= scans_limit:
        raise HTTPException(
            status_code=429, 
            detail=f"Monthly scan limit reached ({scans_limit} scans). Upgrade to Pro for more."
        )
    
    if increment:
        await db.usage.update_one(
            {"user_id": user["id"], "month": month_key},
            {"$inc": {"scans": 1}}
        )
    
    return {
        "scans_used": scans_used + (1 if increment else 0),
        "scans_limit": scans_limit,
        "tier": tier["name"]
    }

# --- Auth Endpoints ---
@api_router.get("/health")
async def health():
    return {"status": "ok"}

@api_router.post("/auth/register")
async def register(data: UserRegister):
    email = normalize_email(data.email)
    name = (data.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    if not is_valid_email(email):
        raise HTTPException(status_code=400, detail="Invalid email address")
    if len(data.password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(status_code=400, detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters")
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user_id = str(uuid.uuid4())
    user = {
        "id": user_id,
        "name": name,
        "email": email,
        "password": hash_password(data.password),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "scans_count": 0,
        "tier": "free",
        "onboarding_completed": False
    }
    await db.users.insert_one(user)
    token = create_token(user_id)
    tier = TIERS["free"]
    return {
        "token": token, 
        "user": {
            "id": user_id, 
            "name": name, 
            "email": email,
            "tier": "free",
            "tier_info": tier
        }
    }

@api_router.post("/auth/login")
async def login(data: UserLogin):
    user = await db.users.find_one({"email": normalize_email(data.email)}, {"_id": 0})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token(user["id"])
    tier = TIERS.get(user.get("tier", "free"), TIERS["free"])
    return {
        "token": token, 
        "user": {
            "id": user["id"], 
            "name": user["name"], 
            "email": user["email"],
            "tier": user.get("tier", "free"),
            "tier_info": tier
        }
    }

@api_router.get("/auth/me")
async def get_me(user=Depends(get_current_user)):
    tier = TIERS.get(user.get("tier", "free"), TIERS["free"])
    
    # Get current usage
    now = datetime.now(timezone.utc)
    month_key = now.strftime("%Y-%m")
    usage = await db.usage.find_one({"user_id": user["id"], "month": month_key}, {"_id": 0})
    scans_used = usage.get("scans", 0) if usage else 0
    
    # Get watchlist count
    watchlist_count = await db.watchlist.count_documents({"user_id": user["id"]})
    
    return {
        "id": user["id"], 
        "name": user["name"], 
        "email": user["email"], 
        "scans_count": user.get("scans_count", 0),
        "created_at": user.get("created_at", ""),
        "tier": user.get("tier", "free"),
        "tier_info": tier,
        "usage": {
            "scans_used": scans_used,
            "scans_limit": tier["scans_per_month"],
            "watchlist_count": watchlist_count,
            "watchlist_limit": tier["watchlist_items"]
        },
        "onboarding_completed": user.get("onboarding_completed", False)
    }

@api_router.post("/auth/complete-onboarding")
async def complete_onboarding(user=Depends(get_current_user)):
    await db.users.update_one({"id": user["id"]}, {"$set": {"onboarding_completed": True}})
    return {"success": True}

# --- Domain Check ---
@api_router.post("/tools/domain-check")
async def domain_check(data: DomainCheckRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    results = []
    for raw_domain in data.domains[:20]:
        domain = normalize_domain(raw_domain)
        if not domain:
            continue
        result = {"domain": domain, "status": "unknown", "dns": False, "ssl": False, "http": False, "details": {}}
        try:
            assert_public_hostname(domain)
        except ValueError as exc:
            result["status"] = "blocked"
            result["details"]["error"] = str(exc)
            results.append(result)
            continue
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
                async with session.get(f"https://{domain}") as resp:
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
@api_router.post("/tools/email-verify")
async def email_verify(data: EmailVerifyRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    results = []
    for raw_email in data.emails[:50]:
        email = normalize_email(raw_email)
        if not email:
            continue
        result = {"email": email, "valid_format": False, "mx_records": False, "disposable": False, "free_provider": False, "score": 0, "risk": "unknown"}
        if is_valid_email(email):
            result["valid_format"] = True
            result["score"] += 30
        else:
            result["risk"] = "high"
            results.append(result)
            continue
        domain = email.split("@")[1]
        if is_disposable_email(email):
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
        result["free_provider"] = is_free_email_provider(email)
        result["risk"] = email_risk_from_score(result["score"])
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
    await check_usage_limit(user)
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    LlmChat = UserMessage = None
    if api_key:
        try:
            LlmChat, UserMessage = load_llm_client()
        except ImportError:
            api_key = None
    if not api_key:
        raise HTTPException(status_code=503, detail="AI service not configured")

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
    await check_usage_limit(user)
    username = data.username.strip().lstrip("@")
    if not re.fullmatch(r"[A-Za-z0-9._-]{1,64}", username):
        raise HTTPException(status_code=400, detail="Username contains invalid characters")
    results = []

    async def check_platform(platform, url_template):
        url = url_template.format(username=username)
        try:
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=8), headers=headers) as session:
                async with session.get(url, allow_redirects=True) as resp:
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
    await check_usage_limit(user)
    url = require_public_url(data.url)
    parsed = urlparse(url)
    domain = parsed.hostname or parsed.path.split("/")[0]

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
            async with session.get(url) as resp:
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
    await check_usage_limit(user)
    url = require_public_url(data.url)
    parsed = urlparse(url)
    domain = parsed.hostname or parsed.path.split("/")[0]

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
            async with session.get(url) as resp:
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

# --- Crypto Address Checker ---
@api_router.post("/tools/crypto-check")
async def crypto_address_check(data: CryptoAddressRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    LlmChat = UserMessage = None
    if api_key:
        try:
            LlmChat, UserMessage = load_llm_client()
        except ImportError:
            api_key = None
    
    address = data.address.strip()
    detected_chain = detect_crypto_chain(address)
    
    if data.chain != "auto" and data.chain:
        detected_chain = data.chain.lower()
    
    result = {
        "address": address,
        "chain": detected_chain or "unknown",
        "valid_format": detected_chain is not None,
        "explorer_url": crypto_explorer_url(detected_chain, address),
        "risk_assessment": {},
        "ai_analysis": None
    }
    
    # Fetch blockchain data if valid
    if detected_chain and detected_chain in ["ethereum", "bitcoin"]:
        try:
            if detected_chain == "ethereum":
                async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
                    # Use public Etherscan API (limited)
                    async with session.get(f"https://api.etherscan.io/api?module=account&action=balance&address={address}&tag=latest") as resp:
                        if resp.status == 200:
                            data_resp = await resp.json()
                            if data_resp.get("status") == "1":
                                balance_wei = int(data_resp.get("result", 0))
                                result["balance"] = balance_wei / 1e18
                                result["balance_formatted"] = f"{result['balance']:.6f} ETH"
                    # Get transaction count
                    async with session.get(f"https://api.etherscan.io/api?module=account&action=txlist&address={address}&startblock=0&endblock=99999999&page=1&offset=10&sort=desc") as resp:
                        if resp.status == 200:
                            tx_data = await resp.json()
                            if tx_data.get("status") == "1":
                                result["recent_transactions"] = len(tx_data.get("result", []))
                                result["has_activity"] = result["recent_transactions"] > 0
        except Exception:
            result["blockchain_error"] = "Blockchain lookup failed"
    
    # AI Risk Analysis
    if api_key and detected_chain:
        try:
            chat = LlmChat(
                api_key=api_key,
                session_id=f"crypto-{uuid.uuid4()}",
                system_message="""You are a cryptocurrency security expert. Analyze the given address and respond ONLY with valid JSON:
{
    "risk_level": "low|medium|high|critical",
    "risk_score": <0-100>,
    "red_flags": ["flag1", "flag2"],
    "green_flags": ["flag1", "flag2"],
    "wallet_type_guess": "personal|exchange|contract|mixer|unknown",
    "recommendations": ["rec1", "rec2"],
    "summary": "brief analysis"
}"""
            ).with_model("openai", "gpt-5.2")
            
            context = f"Chain: {detected_chain}, Address: {address}"
            if result.get("balance"):
                context += f", Balance: {result.get('balance_formatted')}"
            if result.get("recent_transactions"):
                context += f", Recent TX: {result.get('recent_transactions')}"
            
            message = UserMessage(text=f"Analyze this crypto address for risks:\n{context}")
            response = await chat.send_message(message)
            
            json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response, re.DOTALL)
            if json_match:
                result["ai_analysis"] = json.loads(json_match.group())
        except Exception:
            result["ai_error"] = "AI analysis unavailable"
    
    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "crypto_check",
        "input": {"address": address, "chain": detected_chain},
        "results": result, "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Social Media Authenticity Checker ---
@api_router.post("/tools/social-authenticity")
async def social_authenticity_check(data: SocialAuthenticityRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    LlmChat = UserMessage = None
    if api_key:
        try:
            LlmChat, UserMessage = load_llm_client()
        except ImportError:
            api_key = None
    
    profile_url = require_public_url(data.profile_url)
    platform = data.platform
    
    # Auto-detect platform
    if platform == "auto":
        platform = detect_social_platform(profile_url)
    
    result = {
        "profile_url": profile_url,
        "platform": platform,
        "accessible": False,
        "metrics": {},
        "authenticity_score": 0,
        "bot_indicators": [],
        "genuine_indicators": [],
        "ai_analysis": None
    }
    
    # Try to fetch profile data
    try:
        headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"}
        async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15), headers=headers) as session:
            async with session.get(profile_url) as resp:
                result["accessible"] = resp.status == 200
                if resp.status == 200:
                    body = await resp.text()
                    result["page_length"] = len(body)
                    
                    # Extract basic metrics from page content
                    follower_patterns = [
                        r'(\d+(?:,\d+)*(?:\.\d+)?[KMB]?)\s*(?:followers|Followers)',
                        r'followers["\s:]+(\d+(?:,\d+)*)',
                    ]
                    for pattern in follower_patterns:
                        match = re.search(pattern, body, re.IGNORECASE)
                        if match:
                            result["metrics"]["followers_text"] = match.group(1)
                            break
    except Exception:
        result["fetch_error"] = "Profile page could not be fetched"
    
    # AI Authenticity Analysis
    if api_key:
        try:
            chat = LlmChat(
                api_key=api_key,
                session_id=f"authenticity-{uuid.uuid4()}",
                system_message="""You are a social media authenticity expert specializing in detecting fake accounts and bot followers. Analyze the profile and respond ONLY with valid JSON:
{
    "authenticity_score": <0-100>,
    "bot_likelihood": <0-100>,
    "fake_follower_estimate": "<percentage estimate>",
    "bot_indicators": ["indicator1", "indicator2"],
    "genuine_indicators": ["indicator1", "indicator2"],
    "engagement_quality": "poor|low|moderate|good|excellent",
    "account_age_estimate": "new|young|established|veteran",
    "red_flags": ["flag1", "flag2"],
    "recommendations": ["rec1", "rec2"],
    "verdict": "likely_authentic|suspicious|likely_fake",
    "summary": "brief analysis"
}"""
            ).with_model("openai", "gpt-5.2")
            
            message = UserMessage(text=f"Analyze this social media profile for authenticity and bot followers:\nPlatform: {platform}\nURL: {profile_url}\nAccessible: {result['accessible']}\nMetrics found: {result.get('metrics', {})}")
            response = await chat.send_message(message)
            
            json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response, re.DOTALL)
            if json_match:
                ai_result = json.loads(json_match.group())
                result["ai_analysis"] = ai_result
                result["authenticity_score"] = ai_result.get("authenticity_score", 50)
                result["bot_indicators"] = ai_result.get("bot_indicators", [])
                result["genuine_indicators"] = ai_result.get("genuine_indicators", [])
        except Exception:
            result["ai_error"] = "AI analysis unavailable"
    
    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "social_authenticity",
        "input": {"profile_url": profile_url, "platform": platform},
        "results": result, "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Commerce Price Checker ---
@api_router.post("/tools/price-check")
async def price_check(data: PriceCheckRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    LlmChat = UserMessage = None
    if api_key:
        try:
            LlmChat, UserMessage = load_llm_client()
        except ImportError:
            api_key = None
    
    product_name = data.product_name.strip()
    category = data.category
    
    result = {
        "product": product_name,
        "category": category,
        "price_data": [],
        "price_range": {},
        "best_deal": None,
        "market_analysis": None
    }
    
    # Search multiple platforms for price data
    platforms_to_check = [
        {"name": "Amazon", "search_url": f"https://www.amazon.com/s?k={product_name.replace(' ', '+')}", "domain": "amazon.com"},
        {"name": "eBay", "search_url": f"https://www.ebay.com/sch/i.html?_nkw={product_name.replace(' ', '+')}", "domain": "ebay.com"},
        {"name": "Walmart", "search_url": f"https://www.walmart.com/search?q={product_name.replace(' ', '+')}", "domain": "walmart.com"},
        {"name": "AliExpress", "search_url": f"https://www.aliexpress.com/wholesale?SearchText={product_name.replace(' ', '+')}", "domain": "aliexpress.com"},
    ]
    
    async def check_platform(platform):
        try:
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10), headers=headers) as session:
                async with session.get(platform["search_url"]) as resp:
                    if resp.status == 200:
                        body = await resp.text()
                        # Extract prices from HTML
                        price_patterns = [
                            r'\$(\d+(?:,\d+)?(?:\.\d{2})?)',
                            r'(\d+(?:,\d+)?(?:\.\d{2})?)\s*USD',
                        ]
                        prices = []
                        for pattern in price_patterns:
                            matches = re.findall(pattern, body)
                            for m in matches[:5]:
                                try:
                                    price = float(m.replace(',', ''))
                                    if 0.01 < price < 100000:  # Reasonable price range
                                        prices.append(price)
                                except ValueError:
                                    pass
                        
                        if prices:
                            return {
                                "platform": platform["name"],
                                "search_url": platform["search_url"],
                                "min_price": min(prices),
                                "max_price": max(prices),
                                "avg_price": sum(prices) / len(prices),
                                "sample_count": len(prices),
                                "accessible": True
                            }
                        return {"platform": platform["name"], "search_url": platform["search_url"], "accessible": True, "no_prices_found": True}
        except Exception:
            return {"platform": platform["name"], "search_url": platform["search_url"], "accessible": False, "error": "Platform lookup failed"}
    
    tasks = [check_platform(p) for p in platforms_to_check]
    price_results = await asyncio.gather(*tasks)
    result["price_data"] = [p for p in price_results if p]
    
    # Calculate overall price range
    all_prices = []
    for p in result["price_data"]:
        if p.get("min_price"):
            all_prices.append(p["min_price"])
        if p.get("max_price"):
            all_prices.append(p["max_price"])
    
    if all_prices:
        result["price_range"] = {
            "min": min(all_prices),
            "max": max(all_prices),
            "avg": sum(all_prices) / len(all_prices)
        }
        
        # Find best deal
        best = min((p for p in result["price_data"] if p.get("min_price")), key=lambda x: x["min_price"], default=None)
        if best:
            result["best_deal"] = {"platform": best["platform"], "price": best["min_price"], "url": best["search_url"]}
    
    # AI Market Analysis
    if api_key:
        try:
            chat = LlmChat(
                api_key=api_key,
                session_id=f"price-{uuid.uuid4()}",
                system_message="""You are an e-commerce pricing expert. Analyze the product and price data, then respond ONLY with valid JSON:
{
    "fair_price_estimate": "<price range>",
    "market_trend": "rising|stable|falling",
    "buy_recommendation": "buy_now|wait|avoid",
    "price_insights": ["insight1", "insight2"],
    "negotiation_tips": ["tip1", "tip2"],
    "alternatives_to_consider": ["alt1", "alt2"],
    "best_time_to_buy": "suggestion",
    "summary": "brief market analysis"
}"""
            ).with_model("openai", "gpt-5.2")
            
            context = f"Product: {product_name}\nCategory: {category or 'General'}\nPrice Range Found: ${result['price_range'].get('min', 'N/A')} - ${result['price_range'].get('max', 'N/A')}\nPlatforms checked: {len(result['price_data'])}"
            message = UserMessage(text=f"Provide market analysis for this product:\n{context}")
            response = await chat.send_message(message)
            
            json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response, re.DOTALL)
            if json_match:
                result["market_analysis"] = json.loads(json_match.group())
        except Exception:
            result["ai_error"] = "AI analysis unavailable"
    
    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "price_check",
        "input": {"product": product_name, "category": category},
        "results": result, "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Supplier Directory Scanner ---
SUPPLIER_DIRECTORIES = {
    "alibaba": {"name": "Alibaba", "url": "https://www.alibaba.com/trade/search?SearchText={}", "trust_base": 70},
    "dhgate": {"name": "DHgate", "url": "https://www.dhgate.com/wholesale/search.do?searchkey={}", "trust_base": 60},
    "made_in_china": {"name": "Made-in-China", "url": "https://www.made-in-china.com/products-search/hot-china-products/{}.html", "trust_base": 65},
    "global_sources": {"name": "Global Sources", "url": "https://www.globalsources.com/searchList/products?keyWord={}", "trust_base": 75},
    "thomasnet": {"name": "ThomasNet", "url": "https://www.thomasnet.com/nsearch.html?cov=NA&what={}", "trust_base": 85},
}

@api_router.post("/tools/supplier-directory")
async def supplier_directory_scan(data: SupplierDirectoryRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    LlmChat = UserMessage = None
    if api_key:
        try:
            LlmChat, UserMessage = load_llm_client()
        except ImportError:
            api_key = None
    
    supplier_name = data.supplier_name.strip()
    target_platform = data.platform
    
    result = {
        "supplier": supplier_name,
        "directories_checked": [],
        "found_on": [],
        "trust_analysis": {},
        "verification_tips": [],
        "ai_assessment": None
    }
    
    async def check_directory(key, directory):
        search_url = directory["url"].format(supplier_name.replace(' ', '+'))
        try:
            headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=12), headers=headers) as session:
                async with session.get(search_url, allow_redirects=True) as resp:
                    found = False
                    details = {}
                    if resp.status == 200:
                        body = (await resp.text()).lower()
                        # Check if supplier name appears in results
                        if supplier_name.lower() in body:
                            found = True
                            # Look for verification badges
                            if any(term in body for term in ["verified", "gold supplier", "assessed", "audited"]):
                                details["verified_badge"] = True
                            if any(term in body for term in ["years", "since", "established"]):
                                details["established"] = True
                    
                    return {
                        "directory": directory["name"],
                        "search_url": search_url,
                        "found": found,
                        "accessible": resp.status == 200,
                        "trust_base": directory["trust_base"],
                        "details": details
                    }
        except Exception:
            return {
                "directory": directory["name"],
                "search_url": search_url,
                "found": False,
                "accessible": False,
                "error": "Directory lookup failed"
            }
    
    directories_to_check = SUPPLIER_DIRECTORIES
    if target_platform and target_platform.lower() in SUPPLIER_DIRECTORIES:
        directories_to_check = {target_platform.lower(): SUPPLIER_DIRECTORIES[target_platform.lower()]}
    
    tasks = [check_directory(k, v) for k, v in directories_to_check.items()]
    directory_results = await asyncio.gather(*tasks)
    
    result["directories_checked"] = directory_results
    result["found_on"] = [d for d in directory_results if d.get("found")]
    
    # Calculate trust score
    if result["found_on"]:
        trust_scores = [d.get("trust_base", 50) for d in result["found_on"]]
        result["trust_analysis"] = {
            "presence_score": min(100, len(result["found_on"]) * 20),
            "avg_platform_trust": sum(trust_scores) / len(trust_scores),
            "verified_on": sum(1 for d in result["found_on"] if d.get("details", {}).get("verified_badge")),
            "overall_trust": min(100, (sum(trust_scores) / len(trust_scores)) + (len(result["found_on"]) * 5))
        }
    
    # AI Assessment
    if api_key:
        try:
            chat = LlmChat(
                api_key=api_key,
                session_id=f"supplier-{uuid.uuid4()}",
                system_message="""You are a B2B supplier verification expert. Analyze the supplier data and respond ONLY with valid JSON:
{
    "legitimacy_score": <0-100>,
    "risk_level": "low|medium|high|critical",
    "red_flags": ["flag1", "flag2"],
    "positive_signals": ["signal1", "signal2"],
    "verification_steps": ["step1", "step2"],
    "communication_tips": ["tip1", "tip2"],
    "payment_recommendations": ["rec1", "rec2"],
    "verdict": "recommended|proceed_with_caution|avoid",
    "summary": "brief assessment"
}"""
            ).with_model("openai", "gpt-5.2")
            
            context = f"Supplier: {supplier_name}\nFound on {len(result['found_on'])} directories\nDirectories: {[d['directory'] for d in result['found_on']]}\nVerified badges: {result.get('trust_analysis', {}).get('verified_on', 0)}"
            message = UserMessage(text=f"Assess this supplier's legitimacy:\n{context}")
            response = await chat.send_message(message)
            
            json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response, re.DOTALL)
            if json_match:
                result["ai_assessment"] = json.loads(json_match.group())
        except Exception:
            result["ai_error"] = "AI analysis unavailable"
    
    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "supplier_directory",
        "input": {"supplier": supplier_name, "platform": target_platform},
        "results": result, "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Dark Web Dashboard Tools ---
# Known scam databases and suspicious patterns
KNOWN_SCAM_DOMAINS = {
    "phishing": ["secure-login-", "account-verify-", "paypal-secure", "amazon-verify", "bank-security"],
    "crypto_scam": ["bitcoin-doubler", "eth-giveaway", "crypto-airdrop", "wallet-recovery"],
    "fake_shop": ["cheap-luxury", "replica-", "discount-brand", "outlet-store"],
    "malware": ["free-download", "crack-", "keygen-", "warez"],
}

CLEARWEB_SUSPICIOUS_FORUMS = [
    {"name": "Nulled.to", "type": "hacking_forum", "risk": "high", "known_for": "Account dumps, cracking tools"},
    {"name": "Cracked.io", "type": "cracking_forum", "risk": "high", "known_for": "Credential stuffing, account sales"},
    {"name": "RaidForums (successor sites)", "type": "data_breach", "risk": "critical", "known_for": "Data leaks, PII sales"},
    {"name": "Hackforums", "type": "hacking_community", "risk": "high", "known_for": "Malware, botnets, tutorials"},
    {"name": "OGUsers", "type": "account_trading", "risk": "high", "known_for": "Social media account theft"},
    {"name": "Telegram Channels", "type": "various", "risk": "medium-high", "known_for": "Carding, fraud services"},
    {"name": "Discord Servers", "type": "various", "risk": "medium", "known_for": "Account sales, boosting"},
]

DARK_WEB_TIPS = [
    {"category": "Email Security", "tip": "Use HaveIBeenPwned.com to check if your email was in data breaches", "priority": "high"},
    {"category": "Password Safety", "tip": "Never reuse passwords. Use a password manager with 16+ character random passwords", "priority": "critical"},
    {"category": "Crypto Scams", "tip": "No legitimate entity will ask you to send crypto to 'verify' or 'double' your funds", "priority": "critical"},
    {"category": "Phishing", "tip": "Always check the URL bar. Scammers use lookalike domains (paypa1.com vs paypal.com)", "priority": "high"},
    {"category": "Data Breaches", "tip": "Enable 2FA on all accounts. SMS 2FA is better than nothing, but authenticator apps are safer", "priority": "high"},
    {"category": "Identity Theft", "tip": "Freeze your credit reports at all 3 bureaus. It's free and prevents unauthorized accounts", "priority": "medium"},
    {"category": "Social Engineering", "tip": "Be suspicious of urgent requests. Scammers create artificial time pressure", "priority": "high"},
    {"category": "Marketplace Safety", "tip": "Use escrow services for high-value transactions. Never pay via gift cards or wire transfers", "priority": "high"},
]

# Logic.IQ does not ingest a live breach feed. Keep this list empty rather than
# showing invented incidents as if they were current intelligence.
RECENT_BREACH_DATA = []

@api_router.post("/tools/darkweb-check")
async def darkweb_check(data: DarkWebCheckRequest, user=Depends(get_current_user)):
    await check_usage_limit(user)
    api_key = os.environ.get("EMERGENT_LLM_KEY")
    LlmChat = UserMessage = None
    if api_key:
        try:
            LlmChat, UserMessage = load_llm_client()
        except ImportError:
            api_key = None
    
    query = data.query.strip()
    check_type = data.check_type
    
    result = {
        "query": query,
        "check_type": check_type,
        "threat_level": "unknown",
        "threat_score": 0,
        "findings": [],
        "scam_indicators": [],
        "legitimate_indicators": [],
        "recommendations": [],
        "related_threats": [],
        "ai_analysis": None
    }
    
    # URL Check
    if check_type == "url":
        url = require_public_url(query)
        parsed = urlparse(url)
        domain = parsed.hostname or parsed.path.split("/")[0]
        
        # Check against known scam patterns
        for scam_type, patterns in KNOWN_SCAM_DOMAINS.items():
            for pattern in patterns:
                if pattern in domain.lower():
                    result["scam_indicators"].append(f"Domain matches known {scam_type} pattern: {pattern}")
                    result["threat_score"] += 25
        
        # Check for suspicious TLDs
        suspicious_tlds = [".xyz", ".top", ".pw", ".cc", ".tk", ".ml", ".ga", ".cf", ".gq"]
        if any(domain.endswith(tld) for tld in suspicious_tlds):
            result["scam_indicators"].append("Uses high-risk TLD commonly associated with scams")
            result["threat_score"] += 15
        
        # Check domain age and SSL
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
                async with session.get(f"https://{domain}") as resp:
                    result["site_accessible"] = resp.status == 200
                    if resp.status == 200:
                        result["legitimate_indicators"].append("Site is accessible")
        except Exception:
            result["site_accessible"] = False
            result["scam_indicators"].append("Site is not accessible or blocking requests")
            result["threat_score"] += 10
        
        # SSL check
        try:
            ctx = ssl.create_default_context()
            with ctx.wrap_socket(socket.socket(), server_hostname=domain) as s:
                s.settimeout(5)
                s.connect((domain, 443))
                result["has_ssl"] = True
                result["legitimate_indicators"].append("Has valid SSL certificate")
        except Exception:
            result["has_ssl"] = False
            result["scam_indicators"].append("No valid SSL certificate")
            result["threat_score"] += 20
    
    # Email Check
    elif check_type == "email":
        email_domain = query.split("@")[-1] if "@" in query else query
        
        # Check for disposable email domains
        disposable_indicators = ["tempmail", "throwaway", "guerrilla", "10minute", "mailinator"]
        if any(ind in email_domain.lower() for ind in disposable_indicators):
            result["scam_indicators"].append("Uses disposable email service")
            result["threat_score"] += 30
        
        result["findings"].append({
            "type": "email_analysis",
            "domain": email_domain,
            "recommendation": "Check HaveIBeenPwned.com for breach status"
        })
    
    # Username Check
    elif check_type == "username":
        result["findings"].append({
            "type": "username_search",
            "note": "Username may be exposed in credential dumps",
            "recommendation": "Search for this username on breach databases"
        })
    
    # Domain Check
    elif check_type == "domain":
        domain = query.replace("http://", "").replace("https://", "").split("/")[0]
        
        # Check if domain is associated with known bad actors
        for forum in CLEARWEB_SUSPICIOUS_FORUMS:
            if forum["name"].lower().replace(" ", "") in domain.lower().replace(" ", ""):
                result["scam_indicators"].append(f"Domain associated with {forum['name']} - {forum['known_for']}")
                result["threat_score"] += 40
    
    result["threat_level"] = threat_level_from_score(result["threat_score"])
    
    # Add related threats info
    result["related_threats"] = CLEARWEB_SUSPICIOUS_FORUMS[:3]
    
    # AI Deep Analysis
    if api_key:
        try:
            chat = LlmChat(
                api_key=api_key,
                session_id=f"darkweb-{uuid.uuid4()}",
                system_message="""You are a cybersecurity and dark web intelligence expert. Analyze the query for potential threats and respond ONLY with valid JSON:
{
    "threat_assessment": "safe|suspicious|dangerous|critical",
    "confidence": <0-100>,
    "threat_categories": ["category1", "category2"],
    "known_associations": ["association1", "association2"],
    "historical_incidents": ["incident1", "incident2"],
    "protection_steps": ["step1", "step2", "step3"],
    "monitoring_recommendations": ["rec1", "rec2"],
    "resources_to_check": ["resource1", "resource2"],
    "summary": "detailed threat analysis"
}"""
            ).with_model("openai", "gpt-5.2")
            
            context = f"Query: {query}\nType: {check_type}\nInitial threat score: {result['threat_score']}\nScam indicators found: {result['scam_indicators']}\nLegitimate indicators: {result['legitimate_indicators']}"
            message = UserMessage(text=f"Perform deep threat analysis on this {check_type}:\n{context}")
            response = await chat.send_message(message)
            
            json_match = re.search(r'\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}', response, re.DOTALL)
            if json_match:
                result["ai_analysis"] = json.loads(json_match.group())
        except Exception:
            result["ai_error"] = "AI analysis unavailable"
    
    scan_id = str(uuid.uuid4())
    scan = {
        "id": scan_id, "user_id": user["id"], "type": "darkweb_check",
        "input": {"query": query, "check_type": check_type},
        "results": result, "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.scans.insert_one(scan)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"scans_count": 1}})
    return {"scan_id": scan_id, "results": result}

# --- Dark Web Dashboard Data Endpoints ---
@api_router.get("/darkweb/tips")
async def get_darkweb_tips(user=Depends(get_current_user)):
    return {"tips": DARK_WEB_TIPS, "total": len(DARK_WEB_TIPS)}

@api_router.get("/darkweb/recent-breaches")
async def get_recent_breaches(user=Depends(get_current_user)):
    return {
        "breaches": RECENT_BREACH_DATA,
        "total": len(RECENT_BREACH_DATA),
        "note": "Logic.IQ does not currently ingest a live breach feed. Use Have I Been Pwned for breach lookups.",
    }

@api_router.get("/darkweb/suspicious-forums")
async def get_suspicious_forums(user=Depends(get_current_user)):
    return {"forums": CLEARWEB_SUSPICIOUS_FORUMS, "total": len(CLEARWEB_SUSPICIOUS_FORUMS)}

@api_router.get("/darkweb/stats")
async def get_darkweb_stats(user=Depends(get_current_user)):
    # Get user's darkweb scan stats
    darkweb_scans = await db.scans.count_documents({"user_id": user["id"], "type": "darkweb_check"})
    
    # Calculate threat distribution from user's scans
    pipeline = [
        {"$match": {"user_id": user["id"], "type": "darkweb_check"}},
        {"$group": {"_id": "$results.threat_level", "count": {"$sum": 1}}}
    ]
    threat_dist = {}
    async for doc in db.scans.aggregate(pipeline):
        if doc["_id"]:
            threat_dist[doc["_id"]] = doc["count"]
    
    return {
        "total_scans": darkweb_scans,
        "threat_distribution": threat_dist,
        "tips_count": len(DARK_WEB_TIPS),
        "known_forums": len(CLEARWEB_SUSPICIOUS_FORUMS),
        "recent_breaches": len(RECENT_BREACH_DATA),
        "breach_feed": "unavailable",
    }

# ============================================================
# MARKETABILITY FEATURES
# ============================================================

# --- Watchlist / Monitoring ---
@api_router.post("/watchlist")
async def add_to_watchlist(data: WatchlistItem, user=Depends(get_current_user)):
    tier = await get_user_tier(user)
    
    # Check watchlist limit
    current_count = await db.watchlist.count_documents({"user_id": user["id"]})
    if tier["watchlist_items"] != -1 and current_count >= tier["watchlist_items"]:
        raise HTTPException(
            status_code=429, 
            detail=f"Watchlist limit reached ({tier['watchlist_items']} items). Upgrade to add more."
        )
    
    # Check if already watching
    existing = await db.watchlist.find_one({
        "user_id": user["id"], 
        "item_type": data.item_type, 
        "value": data.value.lower()
    })
    if existing:
        raise HTTPException(status_code=400, detail="Item already in watchlist")
    
    item_id = str(uuid.uuid4())
    watchlist_item = {
        "id": item_id,
        "user_id": user["id"],
        "item_type": data.item_type,
        "value": data.value.lower(),
        "name": data.name or data.value,
        "alert_on_change": data.alert_on_change,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_checked": None,
        "last_status": None,
        "alerts": []
    }
    await db.watchlist.insert_one(watchlist_item)
    
    return {"id": item_id, "message": "Added to watchlist"}

@api_router.get("/watchlist")
async def get_watchlist(user=Depends(get_current_user)):
    items = await db.watchlist.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(100)
    tier = await get_user_tier(user)
    return {
        "items": items,
        "count": len(items),
        "limit": tier["watchlist_items"]
    }

@api_router.get("/watchlist/{item_id}")
async def get_watchlist_item(item_id: str, user=Depends(get_current_user)):
    item = await db.watchlist.find_one({"id": item_id, "user_id": user["id"]}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    return item

@api_router.patch("/watchlist/{item_id}")
async def update_watchlist_item(item_id: str, data: WatchlistUpdateRequest, user=Depends(get_current_user)):
    update_data = {}
    if data.name is not None:
        update_data["name"] = data.name
    if data.alert_on_change is not None:
        update_data["alert_on_change"] = data.alert_on_change
    
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.watchlist.update_one(
        {"id": item_id, "user_id": user["id"]},
        {"$set": update_data}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    
    return {"success": True}

@api_router.delete("/watchlist/{item_id}")
async def delete_watchlist_item(item_id: str, user=Depends(get_current_user)):
    result = await db.watchlist.delete_one({"id": item_id, "user_id": user["id"]})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    return {"success": True}

@api_router.post("/watchlist/{item_id}/check")
async def check_watchlist_item(item_id: str, user=Depends(get_current_user)):
    """Run a scan on a watchlist item"""
    item = await db.watchlist.find_one({"id": item_id, "user_id": user["id"]}, {"_id": 0})
    if not item:
        raise HTTPException(status_code=404, detail="Watchlist item not found")
    
    # Check usage limit
    await check_usage_limit(user)
    
    # Run appropriate scan based on type
    result = None
    if item["item_type"] == "domain":
        # Simple domain check
        domain = require_public_hostname(item["value"])
        result = {"domain": domain, "status": "unknown", "dns": False, "ssl": False}
        try:
            socket.gethostbyname(domain)
            result["dns"] = True
            result["status"] = "active"
        except Exception:
            result["status"] = "inactive"
    
    elif item["item_type"] == "crypto":
        # Quick crypto check
        address = item["value"]
        chain = detect_crypto_chain(address)
        result = {"address": address, "valid": chain is not None, "chain": chain or "unknown"}
    
    elif item["item_type"] == "url":
        # URL safety check
        url = require_public_url(item["value"])
        result = {"url": url, "accessible": False}
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=10)) as session:
                async with session.get(url) as resp:
                    result["accessible"] = resp.status == 200
                    result["status_code"] = resp.status
        except Exception:
            pass
    
    # Update watchlist item
    await db.watchlist.update_one(
        {"id": item_id},
        {
            "$set": {
                "last_checked": datetime.now(timezone.utc).isoformat(),
                "last_status": result
            }
        }
    )
    
    return {"item_id": item_id, "result": result}

# --- API Keys Management ---
@api_router.post("/api-keys")
async def create_api_key(data: APIKeyRequest, user=Depends(get_current_user)):
    tier = await get_user_tier(user)
    if not tier["api_access"]:
        raise HTTPException(status_code=403, detail="API access requires Pro or Enterprise plan")
    
    # Limit to 5 API keys per user
    existing_count = await db.api_keys.count_documents({"user_id": user["id"], "active": True})
    if existing_count >= 5:
        raise HTTPException(status_code=400, detail="Maximum 5 API keys allowed")
    
    key_id = str(uuid.uuid4())
    api_key = generate_api_key()
    
    key_doc = {
        "id": key_id,
        "user_id": user["id"],
        "name": data.name,
        "key_hash": hash_api_key(api_key),
        "key_preview": api_key_preview(api_key),
        "active": True,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_used": None
    }
    await db.api_keys.insert_one(key_doc)
    
    # Return full key only once
    return {"id": key_id, "name": data.name, "key": api_key, "created_at": key_doc["created_at"]}

@api_router.get("/api-keys")
async def list_api_keys(user=Depends(get_current_user)):
    tier = await get_user_tier(user)
    if not tier["api_access"]:
        raise HTTPException(status_code=403, detail="API access requires Pro or Enterprise plan")
    
    keys = await db.api_keys.find(
        {"user_id": user["id"], "active": True},
        {"_id": 0, "key_hash": 0}
    ).to_list(10)
    
    return {"keys": keys}

@api_router.delete("/api-keys/{key_id}")
async def revoke_api_key(key_id: str, user=Depends(get_current_user)):
    result = await db.api_keys.update_one(
        {"id": key_id, "user_id": user["id"]},
        {"$set": {"active": False, "revoked_at": datetime.now(timezone.utc).isoformat()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="API key not found")
    return {"success": True}

# --- Usage & Billing ---
@api_router.get("/usage")
async def get_usage(user=Depends(get_current_user)):
    tier = await get_user_tier(user)
    now = datetime.now(timezone.utc)
    month_key = now.strftime("%Y-%m")
    
    usage = await db.usage.find_one({"user_id": user["id"], "month": month_key}, {"_id": 0})
    scans_used = usage.get("scans", 0) if usage else 0
    
    # Get history for last 6 months
    history = []
    for i in range(6):
        past_date = now - timedelta(days=30*i)
        past_key = past_date.strftime("%Y-%m")
        past_usage = await db.usage.find_one({"user_id": user["id"], "month": past_key}, {"_id": 0})
        history.append({
            "month": past_key,
            "scans": past_usage.get("scans", 0) if past_usage else 0
        })
    
    # Get watchlist count
    watchlist_count = await db.watchlist.count_documents({"user_id": user["id"]})
    
    return {
        "current_month": month_key,
        "scans_used": scans_used,
        "scans_limit": tier["scans_per_month"],
        "scans_remaining": max(0, tier["scans_per_month"] - scans_used) if tier["scans_per_month"] != -1 else -1,
        "watchlist_count": watchlist_count,
        "watchlist_limit": tier["watchlist_items"],
        "tier": tier["name"],
        "history": history
    }

@api_router.get("/tiers")
async def get_tiers():
    """Public endpoint - no auth required"""
    return {"tiers": TIERS}

# --- PDF Report Generation ---
@api_router.get("/scans/{scan_id}/report")
async def generate_scan_report(scan_id: str, user=Depends(get_current_user)):
    tier = await get_user_tier(user)
    if not tier["pdf_reports"]:
        raise HTTPException(status_code=403, detail="PDF reports require Pro or Enterprise plan")
    
    scan = await db.scans.find_one({"id": scan_id, "user_id": user["id"]}, {"_id": 0})
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found")
    
    # Generate HTML report
    report_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-8">
        <title>Logic.IQ Scan Report</title>
        <style>
            body {{ font-family: 'Segoe UI', Arial, sans-serif; margin: 40px; color: #333; }}
            .header {{ border-bottom: 3px solid #00F0FF; padding-bottom: 20px; margin-bottom: 30px; }}
            .logo {{ font-size: 28px; font-weight: bold; color: #02040A; }}
            .logo span {{ color: #00F0FF; }}
            .meta {{ color: #666; font-size: 12px; margin-top: 10px; }}
            .section {{ margin-bottom: 30px; }}
            .section-title {{ font-size: 18px; font-weight: 600; color: #02040A; margin-bottom: 15px; border-left: 4px solid #00F0FF; padding-left: 12px; }}
            .result-box {{ background: #f8f9fa; border-radius: 8px; padding: 20px; margin-bottom: 15px; }}
            .label {{ font-size: 11px; text-transform: uppercase; color: #666; margin-bottom: 5px; }}
            .value {{ font-size: 16px; font-weight: 500; }}
            .badge {{ display: inline-block; padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: 600; }}
            .badge-success {{ background: #d4edda; color: #155724; }}
            .badge-warning {{ background: #fff3cd; color: #856404; }}
            .badge-danger {{ background: #f8d7da; color: #721c24; }}
            .list {{ margin: 0; padding-left: 20px; }}
            .list li {{ margin-bottom: 8px; }}
            .footer {{ margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 11px; color: #999; text-align: center; }}
        </style>
    </head>
    <body>
        <div class="header">
            <div class="logo">Logic<span>.IQ</span></div>
            <div class="meta">
                Scan Report | Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}<br>
                Scan ID: {scan_id} | Type: {scan['type'].replace('_', ' ').title()}
            </div>
        </div>
        
        <div class="section">
            <div class="section-title">Scan Input</div>
            <div class="result-box">
                <pre style="margin: 0; white-space: pre-wrap;">{html.escape(json.dumps(scan.get('input', {}), indent=2))}</pre>
            </div>
        </div>
        
        <div class="section">
            <div class="section-title">Results</div>
            <div class="result-box">
                <pre style="margin: 0; white-space: pre-wrap;">{html.escape(json.dumps(scan.get('results', {}), indent=2))}</pre>
            </div>
        </div>
        
        <div class="footer">
            This report was generated by Logic.IQ - AI-Powered Intelligence Toolkit<br>
            &copy; {datetime.now().year} Logic.IQ. All rights reserved.
        </div>
    </body>
    </html>
    """
    
    return StreamingResponse(
        io.BytesIO(report_html.encode()),
        media_type="text/html",
        headers={"Content-Disposition": f"attachment; filename=logiciq-report-{scan_id[:8]}.html"}
    )

# --- Community Scam Reports ---
@api_router.post("/reports/scam")
async def report_scam(data: ReportScamRequest, user=Depends(get_current_user)):
    report_id = str(uuid.uuid4())
    report = {
        "id": report_id,
        "user_id": user["id"],
        "url": data.url.lower(),
        "scam_type": data.scam_type,
        "description": data.description,
        "evidence_urls": data.evidence_urls or [],
        "status": "pending",  # pending, verified, rejected
        "created_at": datetime.now(timezone.utc).isoformat(),
        "votes": 0
    }
    await db.scam_reports.insert_one(report)
    return {"id": report_id, "message": "Thank you for reporting. Our team will review this."}

@api_router.get("/reports/scam/check")
async def check_scam_reports(url: str = Query(...), user=Depends(get_current_user)):
    """Check if a URL has been reported as scam"""
    url_lower = url.lower()
    domain = urlparse(url_lower if url_lower.startswith("http") else f"https://{url_lower}").netloc
    
    # Check exact URL match
    url_reports = await db.scam_reports.find(
        {"url": {"$regex": f".*{re.escape(domain)}.*"}, "status": "verified"},
        {"_id": 0}
    ).to_list(10)
    
    return {
        "url": url,
        "domain": domain,
        "reports_found": len(url_reports),
        "is_reported": len(url_reports) > 0,
        "reports": url_reports[:5]
    }

@api_router.get("/reports/scam/recent")
async def get_recent_scam_reports(user=Depends(get_current_user)):
    """Get recently verified scam reports"""
    reports = await db.scam_reports.find(
        {"status": "verified"},
        {"_id": 0, "user_id": 0}
    ).sort("created_at", -1).to_list(20)
    return {"reports": reports}

# --- Feedback System ---
@api_router.post("/feedback")
async def submit_feedback(data: FeedbackRequest, user=Depends(get_current_user)):
    feedback_id = str(uuid.uuid4())
    feedback = {
        "id": feedback_id,
        "user_id": user["id"],
        "scan_id": data.scan_id,
        "rating": data.rating,
        "comment": data.comment,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.feedback.insert_one(feedback)
    return {"success": True, "message": "Thank you for your feedback!"}

# --- Real-time Threat Feed (Community + Curated) ---
@api_router.get("/threat-feed")
async def get_threat_feed(user=Depends(get_current_user)):
    """Get real-time threat feed combining curated + community data"""
    
    # Recent verified scam reports
    community_reports = await db.scam_reports.find(
        {"status": "verified"},
        {"_id": 0, "user_id": 0}
    ).sort("created_at", -1).to_list(10)
    
    # Combine with curated data
    feed_items = []
    
    # Add recent breaches
    for breach in RECENT_BREACH_DATA[:3]:
        feed_items.append({
            "type": "breach",
            "severity": "high",
            "title": f"Data Breach: {breach['entity']}",
            "description": f"{breach['records']} records exposed ({breach['data_exposed']})",
            "date": breach["date"],
            "source": "curated"
        })
    
    # Add community reports
    for report in community_reports[:5]:
        feed_items.append({
            "type": "scam_report",
            "severity": "medium",
            "title": f"Reported Scam: {report.get('scam_type', 'unknown').replace('_', ' ').title()}",
            "description": report.get("description", "")[:200] or f"URL: {report['url']}",
            "date": report.get("created_at", ""),
            "source": "community"
        })
    
    # Add tips as low severity items
    for tip in DARK_WEB_TIPS[:2]:
        feed_items.append({
            "type": "tip",
            "severity": "info",
            "title": f"Security Tip: {tip['category']}",
            "description": tip["tip"],
            "source": "curated"
        })
    
    return {"feed": feed_items, "updated_at": datetime.now(timezone.utc).isoformat()}

# --- Leaderboard / Gamification ---
@api_router.get("/leaderboard")
async def get_leaderboard(user=Depends(get_current_user)):
    """Get top contributors (scam reporters)"""
    pipeline = [
        {"$match": {"status": "verified"}},
        {"$group": {"_id": "$user_id", "reports": {"$sum": 1}}},
        {"$sort": {"reports": -1}},
        {"$limit": 10}
    ]
    
    top_reporters = []
    async for doc in db.scam_reports.aggregate(pipeline):
        reporter = await db.users.find_one({"id": doc["_id"]}, {"_id": 0, "name": 1})
        if reporter:
            top_reporters.append({
                "name": reporter.get("name", "Anonymous")[:2] + "***",
                "reports": doc["reports"]
            })
    
    # Get user's rank
    user_reports = await db.scam_reports.count_documents({"user_id": user["id"], "status": "verified"})
    
    return {
        "top_reporters": top_reporters,
        "your_reports": user_reports,
        "badges": get_user_badges(user_reports)
    }

def get_user_badges(report_count: int) -> List[dict]:
    badges = []
    if report_count >= 1:
        badges.append({"name": "First Report", "icon": "🛡️", "description": "Submitted your first scam report"})
    if report_count >= 5:
        badges.append({"name": "Watchdog", "icon": "🐕", "description": "5+ verified reports"})
    if report_count >= 25:
        badges.append({"name": "Guardian", "icon": "⚔️", "description": "25+ verified reports"})
    if report_count >= 100:
        badges.append({"name": "Legend", "icon": "🏆", "description": "100+ verified reports"})
    return badges

app.include_router(api_router)
cors_origins = [origin.strip() for origin in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if origin.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_credentials=cors_origins != ["*"],
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
