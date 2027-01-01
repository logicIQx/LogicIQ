"""Pure helpers for validation, scoring, and request safety.

These functions do not talk to MongoDB or external APIs, so they can be
unit-tested without a running server.
"""

from __future__ import annotations

import hashlib
import ipaddress
import re
import socket
from typing import Optional
from urllib.parse import urlparse

MIN_PASSWORD_LENGTH = 8

EMAIL_PATTERN = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")

DISPOSABLE_DOMAINS = {
    "tempmail.com",
    "throwaway.email",
    "guerrillamail.com",
    "mailinator.com",
    "yopmail.com",
    "sharklasers.com",
    "dispostable.com",
    "trashmail.com",
    "10minutemail.com",
    "guerrillamailblock.com",
}

FREE_EMAIL_PROVIDERS = {
    "gmail.com",
    "yahoo.com",
    "hotmail.com",
    "outlook.com",
    "aol.com",
    "icloud.com",
    "mail.com",
    "protonmail.com",
    "zoho.com",
}

CRYPTO_PATTERNS = {
    "bitcoin": re.compile(r"^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$"),
    "ethereum": re.compile(r"^0x[a-fA-F0-9]{40}$"),
    "solana": re.compile(r"^[1-9A-HJ-NP-Za-km-z]{32,44}$"),
    "litecoin": re.compile(r"^[LM3][a-km-zA-HJ-NP-Z1-9]{26,33}$"),
    "dogecoin": re.compile(r"^D[5-9A-HJ-NP-U][1-9A-HJ-NP-Za-km-z]{32}$"),
    "tron": re.compile(r"^T[a-zA-Z0-9]{33}$"),
    "ripple": re.compile(r"^r[0-9a-zA-Z]{24,34}$"),
}

BLOCKCHAIN_EXPLORERS = {
    "bitcoin": "https://blockchair.com/bitcoin/address/{}",
    "ethereum": "https://etherscan.io/address/{}",
    "solana": "https://solscan.io/account/{}",
    "litecoin": "https://blockchair.com/litecoin/address/{}",
    "tron": "https://tronscan.org/#/address/{}",
}

BLOCKED_HOSTNAMES = {
    "localhost",
    "localhost.localdomain",
    "metadata.google.internal",
    "metadata.google.com",
}


def normalize_email(email: str) -> str:
    return (email or "").strip().lower()


def is_valid_email(email: str) -> bool:
    return bool(EMAIL_PATTERN.match(normalize_email(email)))


def email_domain(email: str) -> str:
    normalized = normalize_email(email)
    if "@" not in normalized:
        return ""
    return normalized.split("@", 1)[1]


def is_disposable_email(email: str) -> bool:
    return email_domain(email) in DISPOSABLE_DOMAINS


def is_free_email_provider(email: str) -> bool:
    return email_domain(email) in FREE_EMAIL_PROVIDERS


def email_risk_from_score(score: int) -> str:
    if score >= 80:
        return "low"
    if score >= 50:
        return "medium"
    return "high"


def normalize_domain(value: str) -> str:
    domain = (value or "").strip().lower()
    domain = domain.replace("https://", "").replace("http://", "")
    domain = domain.split("/")[0]
    domain = domain.split("?")[0]
    if domain.startswith("www."):
        domain = domain[4:]
    return domain.split(":")[0]


def detect_crypto_chain(address: str) -> Optional[str]:
    candidate = (address or "").strip()
    for chain, pattern in CRYPTO_PATTERNS.items():
        if pattern.match(candidate):
            return chain
    return None


def crypto_explorer_url(chain: Optional[str], address: str) -> Optional[str]:
    if not chain:
        return None
    template = BLOCKCHAIN_EXPLORERS.get(chain)
    if not template:
        return None
    return template.format(address)


def threat_level_from_score(score: int) -> str:
    if score >= 70:
        return "critical"
    if score >= 50:
        return "high"
    if score >= 25:
        return "medium"
    return "low"


def detect_social_platform(profile_url: str) -> str:
    url = (profile_url or "").lower()
    mapping = (
        ("twitter.com", "twitter"),
        ("x.com", "twitter"),
        ("instagram.com", "instagram"),
        ("tiktok.com", "tiktok"),
        ("youtube.com", "youtube"),
        ("linkedin.com", "linkedin"),
        ("facebook.com", "facebook"),
    )
    for needle, platform in mapping:
        if needle in url:
            return platform
    return "unknown"


def hash_api_key(api_key: str) -> str:
    return hashlib.sha256(api_key.encode("utf-8")).hexdigest()


def api_key_preview(api_key: str) -> str:
    if len(api_key) < 12:
        return api_key[:4] + "..."
    return f"{api_key[:8]}...{api_key[-4:]}"


def is_blocked_ip(value: str) -> bool:
    try:
        addr = ipaddress.ip_address(value)
    except ValueError:
        return True
    return bool(
        addr.is_private
        or addr.is_loopback
        or addr.is_link_local
        or addr.is_multicast
        or addr.is_reserved
        or addr.is_unspecified
    )


def hostname_from_target(value: str) -> str:
    raw = (value or "").strip()
    if not raw:
        return ""
    parsed = urlparse(raw if "://" in raw else f"https://{raw}")
    host = parsed.hostname or parsed.path.split("/")[0]
    return (host or "").strip(".").lower()


def assert_public_hostname(hostname: str) -> None:
    host = (hostname or "").strip(".").lower()
    if not host:
        raise ValueError("A hostname is required")
    if host in BLOCKED_HOSTNAMES or host.endswith(".localhost") or host.endswith(".local"):
        raise ValueError("Target host is not allowed")

    try:
        ipaddress.ip_address(host)
        if is_blocked_ip(host):
            raise ValueError("Target host is not allowed")
        return
    except ValueError as exc:
        if str(exc) == "Target host is not allowed":
            raise

    try:
        results = socket.getaddrinfo(host, None)
    except socket.gaierror as exc:
        raise ValueError("Target host could not be resolved") from exc

    if not results:
        raise ValueError("Target host could not be resolved")

    for result in results:
        ip = result[4][0]
        if is_blocked_ip(ip):
            raise ValueError("Target host resolves to a private or reserved address")


def assert_public_http_url(value: str) -> str:
    raw = (value or "").strip()
    if not raw:
        raise ValueError("A URL is required")
    url = raw if raw.startswith(("http://", "https://")) else f"https://{raw}"
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        raise ValueError("Only http and https URLs are allowed")
    if parsed.username or parsed.password:
        raise ValueError("URLs with embedded credentials are not allowed")
    host = parsed.hostname
    if not host:
        raise ValueError("URL is missing a hostname")
    assert_public_hostname(host)
    return url
