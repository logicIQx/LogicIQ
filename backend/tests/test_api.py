def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_tiers_are_public(client):
    response = client.get("/api/tiers")
    assert response.status_code == 200
    tiers = response.json()["tiers"]
    assert tiers["free"]["scans_per_month"] == 25
    assert tiers["pro"]["api_access"] is True
    assert tiers["enterprise"]["price"] == 99


def test_register_rejects_short_password(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Short", "email": "short@example.com", "password": "123"},
    )
    assert response.status_code == 400


def test_register_login_and_me(client):
    email = "login-flow@example.com"
    register = client.post(
        "/api/auth/register",
        json={"name": "Login Flow", "email": email, "password": "TestPass123!"},
    )
    assert register.status_code == 200
    token = register.json()["token"]

    login = client.post("/api/auth/login", json={"email": email, "password": "TestPass123!"})
    assert login.status_code == 200
    assert "token" in login.json()

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == email
    assert me.json()["created_at"]
    assert "password" not in me.json()


def test_protected_route_requires_auth(client):
    response = client.get("/api/usage")
    assert response.status_code in {401, 403}


def test_email_verify_flags_invalid_and_disposable(client, auth_headers):
    response = client.post(
        "/api/tools/email-verify",
        json={"emails": ["not-an-email", "temp@mailinator.com"]},
        headers=auth_headers,
    )
    assert response.status_code == 200
    results = {item["email"]: item for item in response.json()["results"]}
    assert results["not-an-email"]["valid_format"] is False
    assert results["temp@mailinator.com"]["disposable"] is True
    assert results["temp@mailinator.com"]["risk"] == "high"


def test_crypto_check_detects_ethereum_format(client, auth_headers):
    response = client.post(
        "/api/tools/crypto-check",
        json={"address": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045", "chain": "auto"},
        headers=auth_headers,
    )
    assert response.status_code == 200
    results = response.json()["results"]
    assert results["chain"] == "ethereum"
    assert results["valid_format"] is True


def test_domain_check_blocks_localhost(client, auth_headers):
    response = client.post(
        "/api/tools/domain-check",
        json={"domains": ["localhost"]},
        headers=auth_headers,
    )
    assert response.status_code == 200
    result = response.json()["results"][0]
    assert result["status"] == "blocked"


def test_website_safety_rejects_private_url(client, auth_headers):
    response = client.post(
        "/api/tools/website-safety",
        json={"url": "http://127.0.0.1"},
        headers=auth_headers,
    )
    assert response.status_code == 400


def test_watchlist_add_and_list(client, auth_headers):
    created = client.post(
        "/api/watchlist",
        json={"item_type": "domain", "value": "example.com", "name": "Example"},
        headers=auth_headers,
    )
    assert created.status_code == 200

    listed = client.get("/api/watchlist", headers=auth_headers)
    assert listed.status_code == 200
    values = [item["value"] for item in listed.json()["items"]]
    assert "example.com" in values


def test_darkweb_breach_feed_is_honest(client, auth_headers):
    response = client.get("/api/darkweb/recent-breaches", headers=auth_headers)
    assert response.status_code == 200
    payload = response.json()
    assert payload["breaches"] == []
    assert "Have I Been Pwned" in payload["note"]
