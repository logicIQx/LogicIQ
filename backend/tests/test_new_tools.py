"""
Backend API Tests for Logic.IQ New Tools
Tests: Crypto Checker, Social Authenticity, Price Checker, Supplier Directory, Dark Web Dashboard
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestAuth:
    """Authentication tests - register and login to get token"""
    
    @pytest.fixture(scope="class")
    def test_user(self):
        """Create a test user for all tests"""
        timestamp = int(time.time())
        return {
            "name": f"Test User {timestamp}",
            "email": f"test_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
    
    def test_register_user(self, test_user):
        """Register a new test user"""
        response = requests.post(f"{BASE_URL}/api/auth/register", json=test_user)
        print(f"Register response: {response.status_code} - {response.text[:200]}")
        assert response.status_code in [200, 201, 400]  # 400 if user exists
        
    def test_login_user(self, test_user):
        """Login and get token"""
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": test_user["email"],
            "password": test_user["password"]
        })
        print(f"Login response: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            assert "token" in data
            return data["token"]
        return None


class TestCryptoChecker:
    """Crypto Address Checker API Tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        timestamp = int(time.time())
        user = {
            "name": f"Crypto Test {timestamp}",
            "email": f"crypto_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
        # Register
        requests.post(f"{BASE_URL}/api/auth/register", json=user)
        # Login
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": user["email"],
            "password": user["password"]
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Could not get auth token")
    
    def test_crypto_check_ethereum_address(self, auth_token):
        """Test crypto check with valid Ethereum address"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        # Using Vitalik's public address for testing
        payload = {
            "address": "0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045",
            "chain": "auto"
        }
        response = requests.post(f"{BASE_URL}/api/tools/crypto-check", json=payload, headers=headers, timeout=60)
        print(f"Crypto check ETH response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "scan_id" in data
        assert "results" in data
        results = data["results"]
        assert results["chain"] == "ethereum"
        assert results["valid_format"] == True
        assert "explorer_url" in results
        print(f"ETH Address analysis: chain={results['chain']}, valid={results['valid_format']}")
    
    def test_crypto_check_bitcoin_address(self, auth_token):
        """Test crypto check with valid Bitcoin address"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "address": "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
            "chain": "auto"
        }
        response = requests.post(f"{BASE_URL}/api/tools/crypto-check", json=payload, headers=headers, timeout=60)
        print(f"Crypto check BTC response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        results = data["results"]
        assert results["chain"] == "bitcoin"
        assert results["valid_format"] == True
        print(f"BTC Address analysis: chain={results['chain']}, valid={results['valid_format']}")
    
    def test_crypto_check_invalid_address(self, auth_token):
        """Test crypto check with invalid address"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "address": "invalid_address_12345",
            "chain": "auto"
        }
        response = requests.post(f"{BASE_URL}/api/tools/crypto-check", json=payload, headers=headers, timeout=60)
        print(f"Crypto check invalid response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        results = data["results"]
        assert results["valid_format"] == False
        print(f"Invalid address handled correctly: valid={results['valid_format']}")


class TestSocialAuthenticity:
    """Social Media Authenticity (Bot Detector) API Tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        timestamp = int(time.time())
        user = {
            "name": f"Social Test {timestamp}",
            "email": f"social_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
        requests.post(f"{BASE_URL}/api/auth/register", json=user)
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": user["email"],
            "password": user["password"]
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Could not get auth token")
    
    def test_social_authenticity_twitter(self, auth_token):
        """Test social authenticity check with Twitter profile"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "profile_url": "https://twitter.com/elonmusk",
            "platform": "auto"
        }
        response = requests.post(f"{BASE_URL}/api/tools/social-authenticity", json=payload, headers=headers, timeout=60)
        print(f"Social authenticity response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "scan_id" in data
        assert "results" in data
        results = data["results"]
        assert results["platform"] == "twitter"
        assert "authenticity_score" in results
        print(f"Twitter profile analysis: platform={results['platform']}, score={results.get('authenticity_score', 'N/A')}")
    
    def test_social_authenticity_instagram(self, auth_token):
        """Test social authenticity check with Instagram profile"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "profile_url": "https://instagram.com/instagram",
            "platform": "auto"
        }
        response = requests.post(f"{BASE_URL}/api/tools/social-authenticity", json=payload, headers=headers, timeout=60)
        print(f"Social authenticity IG response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        results = data["results"]
        assert results["platform"] == "instagram"
        print(f"Instagram profile analysis: platform={results['platform']}")


class TestPriceChecker:
    """Commerce Price Checker API Tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        timestamp = int(time.time())
        user = {
            "name": f"Price Test {timestamp}",
            "email": f"price_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
        requests.post(f"{BASE_URL}/api/auth/register", json=user)
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": user["email"],
            "password": user["password"]
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Could not get auth token")
    
    def test_price_check_product(self, auth_token):
        """Test price check with a product name"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "product_name": "iPhone 15 Pro",
            "category": "electronics"
        }
        response = requests.post(f"{BASE_URL}/api/tools/price-check", json=payload, headers=headers, timeout=60)
        print(f"Price check response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "scan_id" in data
        assert "results" in data
        results = data["results"]
        assert results["product"] == "iPhone 15 Pro"
        assert "price_data" in results
        assert isinstance(results["price_data"], list)
        print(f"Price check: product={results['product']}, platforms_checked={len(results['price_data'])}")


class TestSupplierDirectory:
    """Supplier Directory Scanner API Tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        timestamp = int(time.time())
        user = {
            "name": f"Supplier Test {timestamp}",
            "email": f"supplier_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
        requests.post(f"{BASE_URL}/api/auth/register", json=user)
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": user["email"],
            "password": user["password"]
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Could not get auth token")
    
    def test_supplier_directory_scan(self, auth_token):
        """Test supplier directory scan"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "supplier_name": "Foxconn",
            "platform": None
        }
        response = requests.post(f"{BASE_URL}/api/tools/supplier-directory", json=payload, headers=headers, timeout=60)
        print(f"Supplier directory response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "scan_id" in data
        assert "results" in data
        results = data["results"]
        assert results["supplier"] == "Foxconn"
        assert "directories_checked" in results
        print(f"Supplier scan: supplier={results['supplier']}, directories_checked={len(results['directories_checked'])}")


class TestDarkWebCheck:
    """Dark Web Threat Scanner API Tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        timestamp = int(time.time())
        user = {
            "name": f"DarkWeb Test {timestamp}",
            "email": f"darkweb_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
        requests.post(f"{BASE_URL}/api/auth/register", json=user)
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": user["email"],
            "password": user["password"]
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Could not get auth token")
    
    def test_darkweb_check_url(self, auth_token):
        """Test dark web check with URL"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "query": "https://example.com",
            "check_type": "url"
        }
        response = requests.post(f"{BASE_URL}/api/tools/darkweb-check", json=payload, headers=headers, timeout=60)
        print(f"Dark web URL check response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "scan_id" in data
        assert "results" in data
        results = data["results"]
        assert results["check_type"] == "url"
        assert "threat_level" in results
        assert "threat_score" in results
        print(f"Dark web URL check: threat_level={results['threat_level']}, score={results['threat_score']}")
    
    def test_darkweb_check_email(self, auth_token):
        """Test dark web check with email"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        payload = {
            "query": "test@example.com",
            "check_type": "email"
        }
        response = requests.post(f"{BASE_URL}/api/tools/darkweb-check", json=payload, headers=headers, timeout=60)
        print(f"Dark web email check response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        results = data["results"]
        assert results["check_type"] == "email"
        assert "threat_level" in results
        print(f"Dark web email check: threat_level={results['threat_level']}")


class TestDarkWebDashboardEndpoints:
    """Dark Web Dashboard Data Endpoints Tests"""
    
    @pytest.fixture(scope="class")
    def auth_token(self):
        """Get auth token for tests"""
        timestamp = int(time.time())
        user = {
            "name": f"Dashboard Test {timestamp}",
            "email": f"dashboard_{timestamp}@logiciq.test",
            "password": "TestPass123!"
        }
        requests.post(f"{BASE_URL}/api/auth/register", json=user)
        response = requests.post(f"{BASE_URL}/api/auth/login", json={
            "email": user["email"],
            "password": user["password"]
        })
        if response.status_code == 200:
            return response.json().get("token")
        pytest.skip("Could not get auth token")
    
    def test_darkweb_tips_endpoint(self, auth_token):
        """Test GET /api/darkweb/tips"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/darkweb/tips", headers=headers)
        print(f"Dark web tips response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "tips" in data
        assert isinstance(data["tips"], list)
        assert len(data["tips"]) > 0
        # Verify tip structure
        tip = data["tips"][0]
        assert "category" in tip
        assert "tip" in tip
        assert "priority" in tip
        print(f"Tips endpoint: {len(data['tips'])} tips returned")
    
    def test_darkweb_recent_breaches_endpoint(self, auth_token):
        """Test GET /api/darkweb/recent-breaches"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/darkweb/recent-breaches", headers=headers)
        print(f"Dark web breaches response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "breaches" in data
        assert isinstance(data["breaches"], list)
        assert len(data["breaches"]) > 0
        # Verify breach structure
        breach = data["breaches"][0]
        assert "date" in breach
        assert "entity" in breach
        assert "records" in breach
        assert "data_exposed" in breach
        print(f"Breaches endpoint: {len(data['breaches'])} breaches returned")
    
    def test_darkweb_suspicious_forums_endpoint(self, auth_token):
        """Test GET /api/darkweb/suspicious-forums"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/darkweb/suspicious-forums", headers=headers)
        print(f"Dark web forums response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "forums" in data
        assert isinstance(data["forums"], list)
        assert len(data["forums"]) > 0
        # Verify forum structure
        forum = data["forums"][0]
        assert "name" in forum
        assert "type" in forum
        assert "risk" in forum
        assert "known_for" in forum
        print(f"Forums endpoint: {len(data['forums'])} forums returned")
    
    def test_darkweb_stats_endpoint(self, auth_token):
        """Test GET /api/darkweb/stats"""
        headers = {"Authorization": f"Bearer {auth_token}"}
        response = requests.get(f"{BASE_URL}/api/darkweb/stats", headers=headers)
        print(f"Dark web stats response: {response.status_code}")
        assert response.status_code == 200
        
        data = response.json()
        assert "total_scans" in data
        assert "tips_count" in data
        assert "known_forums" in data
        assert "recent_breaches" in data
        print(f"Stats endpoint: total_scans={data['total_scans']}, tips={data['tips_count']}, forums={data['known_forums']}")


class TestUnauthorizedAccess:
    """Test that endpoints require authentication"""
    
    def test_crypto_check_requires_auth(self):
        """Test crypto check without auth token"""
        payload = {"address": "0x123", "chain": "auto"}
        response = requests.post(f"{BASE_URL}/api/tools/crypto-check", json=payload)
        assert response.status_code in [401, 403]
        print(f"Crypto check auth required: {response.status_code}")
    
    def test_darkweb_tips_requires_auth(self):
        """Test darkweb tips without auth token"""
        response = requests.get(f"{BASE_URL}/api/darkweb/tips")
        assert response.status_code in [401, 403]
        print(f"Darkweb tips auth required: {response.status_code}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
