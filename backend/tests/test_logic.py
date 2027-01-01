import pytest

from logic import (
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


def test_normalize_email_trims_and_lowercases():
    assert normalize_email("  Ada@Example.COM ") == "ada@example.com"


def test_valid_email_accepts_common_addresses():
    assert is_valid_email("user@example.com")
    assert not is_valid_email("not-an-email")
    assert not is_valid_email("missing-domain@")


def test_disposable_and_free_providers():
    assert is_disposable_email("temp@mailinator.com")
    assert not is_disposable_email("person@company.com")
    assert is_free_email_provider("person@gmail.com")
    assert not is_free_email_provider("person@company.com")


def test_email_risk_thresholds():
    assert email_risk_from_score(90) == "low"
    assert email_risk_from_score(50) == "medium"
    assert email_risk_from_score(15) == "high"


def test_normalize_domain_strips_scheme_path_and_www():
    assert normalize_domain("https://www.Example.com/login") == "example.com"
    assert normalize_domain("http://github.com:443/path") == "github.com"


def test_detect_crypto_chain_for_known_formats():
    assert detect_crypto_chain("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045") == "ethereum"
    assert detect_crypto_chain("1BoatSLRHtKNngkdXEeobR76b53LETtpyT") == "bitcoin"
    assert detect_crypto_chain("not-a-wallet") is None


def test_crypto_explorer_url():
    address = "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045"
    assert crypto_explorer_url("ethereum", address) == f"https://etherscan.io/address/{address}"
    assert crypto_explorer_url("unknown", address) is None


def test_threat_level_from_score():
    assert threat_level_from_score(10) == "low"
    assert threat_level_from_score(25) == "medium"
    assert threat_level_from_score(50) == "high"
    assert threat_level_from_score(70) == "critical"


def test_detect_social_platform():
    assert detect_social_platform("https://x.com/openai") == "twitter"
    assert detect_social_platform("https://www.instagram.com/natgeo") == "instagram"
    assert detect_social_platform("https://example.com/user") == "unknown"


def test_api_key_hash_and_preview():
    key = "liq_abcdefghijklmnopqrstuvwxyz1234"
    digest = hash_api_key(key)
    assert digest == hash_api_key(key)
    assert digest != key
    assert api_key_preview(key).startswith("liq_abcd")
    assert api_key_preview(key).endswith("1234")


def test_ssrf_blocks_localhost_and_private_literals():
    with pytest.raises(ValueError):
        assert_public_hostname("localhost")
    with pytest.raises(ValueError):
        assert_public_hostname("127.0.0.1")
    with pytest.raises(ValueError):
        assert_public_hostname("10.0.0.8")
    with pytest.raises(ValueError):
        assert_public_http_url("http://192.168.1.20/admin")
    with pytest.raises(ValueError):
        assert_public_http_url("file:///etc/passwd")


def test_public_url_normalizes_scheme(monkeypatch):
    monkeypatch.setattr(
        "logic.socket.getaddrinfo",
        lambda host, _: [(None, None, None, None, ("1.1.1.1", 0))],
    )
    url = assert_public_http_url("example.com")
    assert url.startswith("https://example.com")
