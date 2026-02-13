"""
Test suite for Logic.IQ Marketability Features
- Subscription tiers (Free/Pro/Enterprise)
- Usage tracking & limits
- Watchlist monitoring
- API key management
- Community scam reports
- Threat feed
- Leaderboard/gamification
"""

import pytest
import requests
import os
import time
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestTiers:
    """Test subscription tier endpoints"""
    
    def test_get_tiers_public(self):
        """GET /api/tiers - Returns all subscription tier info (public endpoint)"""
        response = requests.get(f"{BASE_URL}/api/tiers")
        assert response.status_code == 200
        
        data = response.json()
        assert "tiers" in data
        tiers = data["tiers"]
        
        # Verify all three tiers exist
        assert "free" in tiers
        assert "pro" in tiers
        assert "enterprise" in tiers
        
        # Verify free tier limits
        free = tiers["free"]
        assert free["name"] == "Free"
        assert free["scans_per_month"] == 25
        assert free["watchlist_items"] == 5
        assert free["api_access"] == False
        assert free["price"] == 0
        
        # Verify pro tier
        pro = tiers["pro"]
        assert pro["name"] == "Pro"
        assert pro["scans_per_month"] == 500
        assert pro["watchlist_items"] == 50
        assert pro["api_access"] == True
        assert pro["price"] == 19
        
        # Verify enterprise tier
        enterprise = tiers["enterprise"]
        assert enterprise["name"] == "Enterprise"
        assert enterprise["scans_per_month"] == -1  # Unlimited
        assert enterprise["watchlist_items"] == -1  # Unlimited
        assert enterprise["api_access"] == True
        assert enterprise["price"] == 99
        
        print("✓ GET /api/tiers - All tier info returned correctly")


class TestAuthAndUsage:
    """Test authentication and usage tracking"""
    
    @pytest.fixture(scope="class")
    def test_user(self):
        """Create a test user and return credentials"""
        timestamp = int(time.time())
        email = f"test_market_{timestamp}@logiciq.test"
        password = "TestPass123!"
        name = f"Test User {timestamp}"
        
        # Register user
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": name,
            "email": email,
            "password": password
        })
        
        if response.status_code == 400:  # Email already exists
            # Try login instead
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": password
            })
        
        assert response.status_code in [200, 201], f"Auth failed: {response.text}"
        data = response.json()
        
        return {
            "token": data["token"],
            "user": data["user"],
            "email": email,
            "password": password
        }
    
    def test_get_usage(self, test_user):
        """GET /api/usage - Returns user's monthly usage stats"""
        headers = {"Authorization": f"Bearer {test_user['token']}"}
        response = requests.get(f"{BASE_URL}/api/usage", headers=headers)
        
        assert response.status_code == 200
        data = response.json()
        
        # Verify usage structure
        assert "current_month" in data
        assert "scans_used" in data
        assert "scans_limit" in data
        assert "watchlist_count" in data
        assert "watchlist_limit" in data
        assert "tier" in data
        assert "history" in data
        
        # Free tier should have 25 scans limit
        assert data["scans_limit"] == 25
        assert data["watchlist_limit"] == 5
        assert data["tier"] == "Free"
        
        # History should have 6 months
        assert len(data["history"]) == 6
        
        print(f"✓ GET /api/usage - Usage stats returned: {data['scans_used']}/{data['scans_limit']} scans")
    
    def test_usage_requires_auth(self):
        """GET /api/usage - Requires authentication"""
        response = requests.get(f"{BASE_URL}/api/usage")
        assert response.status_code in [401, 403]
        print("✓ GET /api/usage - Correctly requires authentication")


class TestWatchlist:
    """Test watchlist CRUD operations"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Create a test user and return auth headers"""
        timestamp = int(time.time())
        email = f"test_watchlist_{timestamp}@logiciq.test"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": f"Watchlist Test {timestamp}",
            "email": email,
            "password": "TestPass123!"
        })
        
        if response.status_code == 400:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": "TestPass123!"
            })
        
        assert response.status_code in [200, 201]
        token = response.json()["token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_empty_watchlist(self, auth_headers):
        """GET /api/watchlist - Get user's watchlist items (initially empty)"""
        response = requests.get(f"{BASE_URL}/api/watchlist", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "items" in data
        assert "count" in data
        assert "limit" in data
        assert data["limit"] == 5  # Free tier limit
        
        print(f"✓ GET /api/watchlist - Returned {data['count']} items (limit: {data['limit']})")
    
    def test_add_domain_to_watchlist(self, auth_headers):
        """POST /api/watchlist - Add domain to watchlist"""
        response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "domain",
            "value": "example.com",
            "name": "Example Domain",
            "alert_on_change": True
        })
        
        assert response.status_code == 200
        data = response.json()
        
        assert "id" in data
        assert "message" in data
        
        print(f"✓ POST /api/watchlist - Domain added with ID: {data['id']}")
        return data["id"]
    
    def test_add_email_to_watchlist(self, auth_headers):
        """POST /api/watchlist - Add email to watchlist"""
        response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "email",
            "value": "test@example.com",
            "alert_on_change": True
        })
        
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        
        print(f"✓ POST /api/watchlist - Email added with ID: {data['id']}")
        return data["id"]
    
    def test_add_crypto_to_watchlist(self, auth_headers):
        """POST /api/watchlist - Add crypto address to watchlist"""
        response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "crypto",
            "value": "0x742d35Cc6634C0532925a3b844Bc9e7595f5bE1a",
            "name": "Test ETH Wallet",
            "alert_on_change": True
        })
        
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        
        print(f"✓ POST /api/watchlist - Crypto address added with ID: {data['id']}")
        return data["id"]
    
    def test_add_url_to_watchlist(self, auth_headers):
        """POST /api/watchlist - Add URL to watchlist"""
        response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "url",
            "value": "https://google.com",
            "name": "Google Homepage",
            "alert_on_change": False
        })
        
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        
        print(f"✓ POST /api/watchlist - URL added with ID: {data['id']}")
        return data["id"]
    
    def test_get_watchlist_with_items(self, auth_headers):
        """GET /api/watchlist - Verify items were added"""
        response = requests.get(f"{BASE_URL}/api/watchlist", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        
        assert data["count"] >= 1
        assert len(data["items"]) >= 1
        
        # Verify item structure
        item = data["items"][0]
        assert "id" in item
        assert "item_type" in item
        assert "value" in item
        assert "name" in item
        assert "alert_on_change" in item
        
        print(f"✓ GET /api/watchlist - Found {data['count']} items")
    
    def test_check_watchlist_item(self, auth_headers):
        """POST /api/watchlist/{id}/check - Run check on watchlist item"""
        # First get an item
        response = requests.get(f"{BASE_URL}/api/watchlist", headers=auth_headers)
        items = response.json()["items"]
        
        if len(items) == 0:
            pytest.skip("No watchlist items to check")
        
        item_id = items[0]["id"]
        
        # Run check
        response = requests.post(f"{BASE_URL}/api/watchlist/{item_id}/check", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "item_id" in data
        assert "result" in data
        
        print(f"✓ POST /api/watchlist/{item_id}/check - Check completed: {data['result']}")
    
    def test_delete_watchlist_item(self, auth_headers):
        """DELETE /api/watchlist/{id} - Remove watchlist item"""
        # First add an item to delete
        add_response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "domain",
            "value": f"delete-test-{int(time.time())}.com",
            "alert_on_change": False
        })
        
        if add_response.status_code != 200:
            pytest.skip("Could not add item to delete")
        
        item_id = add_response.json()["id"]
        
        # Delete the item
        response = requests.delete(f"{BASE_URL}/api/watchlist/{item_id}", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        assert data["success"] == True
        
        # Verify deletion
        get_response = requests.get(f"{BASE_URL}/api/watchlist/{item_id}", headers=auth_headers)
        assert get_response.status_code == 404
        
        print(f"✓ DELETE /api/watchlist/{item_id} - Item removed successfully")
    
    def test_watchlist_duplicate_prevention(self, auth_headers):
        """POST /api/watchlist - Prevent duplicate items"""
        # First, try to add an item that already exists from previous tests
        # Use example.com which was added in test_add_domain_to_watchlist
        response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "domain",
            "value": "example.com"
        })
        
        # Should either be 400 (duplicate) or 429 (limit reached)
        # Both indicate the system is working correctly
        assert response.status_code in [400, 429], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 400:
            assert "already in watchlist" in response.json()["detail"].lower()
            print("✓ POST /api/watchlist - Duplicate prevention working (400 returned)")
        else:
            print("✓ POST /api/watchlist - Watchlist limit reached (429 returned) - duplicate test skipped")
    
    def test_watchlist_requires_auth(self):
        """Watchlist endpoints require authentication"""
        response = requests.get(f"{BASE_URL}/api/watchlist")
        assert response.status_code in [401, 403]
        
        response = requests.post(f"{BASE_URL}/api/watchlist", json={"item_type": "domain", "value": "test.com"})
        assert response.status_code in [401, 403]
        
        print("✓ Watchlist endpoints correctly require authentication")


class TestScamReports:
    """Test community scam reporting"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Create a test user and return auth headers"""
        timestamp = int(time.time())
        email = f"test_reports_{timestamp}@logiciq.test"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": f"Reports Test {timestamp}",
            "email": email,
            "password": "TestPass123!"
        })
        
        if response.status_code == 400:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": "TestPass123!"
            })
        
        assert response.status_code in [200, 201]
        token = response.json()["token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_submit_scam_report(self, auth_headers):
        """POST /api/reports/scam - Submit a scam report"""
        response = requests.post(f"{BASE_URL}/api/reports/scam", headers=auth_headers, json={
            "url": f"https://scam-site-{int(time.time())}.com",
            "scam_type": "phishing",
            "description": "This is a test phishing report"
        })
        
        assert response.status_code == 200
        data = response.json()
        
        assert "id" in data
        assert "message" in data
        
        print(f"✓ POST /api/reports/scam - Report submitted with ID: {data['id']}")
    
    def test_submit_crypto_scam_report(self, auth_headers):
        """POST /api/reports/scam - Submit crypto scam report"""
        response = requests.post(f"{BASE_URL}/api/reports/scam", headers=auth_headers, json={
            "url": f"https://fake-crypto-{int(time.time())}.com",
            "scam_type": "crypto_scam",
            "description": "Fake crypto exchange stealing funds"
        })
        
        assert response.status_code == 200
        data = response.json()
        assert "id" in data
        
        print(f"✓ POST /api/reports/scam - Crypto scam report submitted")
    
    def test_get_recent_scam_reports(self, auth_headers):
        """GET /api/reports/scam/recent - Get recent verified scam reports"""
        response = requests.get(f"{BASE_URL}/api/reports/scam/recent", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "reports" in data
        assert isinstance(data["reports"], list)
        
        # Reports may be empty if none are verified yet
        print(f"✓ GET /api/reports/scam/recent - Found {len(data['reports'])} verified reports")
    
    def test_scam_reports_require_auth(self):
        """Scam report endpoints require authentication"""
        response = requests.post(f"{BASE_URL}/api/reports/scam", json={
            "url": "https://test.com",
            "scam_type": "phishing"
        })
        assert response.status_code in [401, 403]
        
        response = requests.get(f"{BASE_URL}/api/reports/scam/recent")
        assert response.status_code in [401, 403]
        
        print("✓ Scam report endpoints correctly require authentication")


class TestThreatFeed:
    """Test threat feed endpoint"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Create a test user and return auth headers"""
        timestamp = int(time.time())
        email = f"test_feed_{timestamp}@logiciq.test"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": f"Feed Test {timestamp}",
            "email": email,
            "password": "TestPass123!"
        })
        
        if response.status_code == 400:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": "TestPass123!"
            })
        
        assert response.status_code in [200, 201]
        token = response.json()["token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_threat_feed(self, auth_headers):
        """GET /api/threat-feed - Get real-time threat feed"""
        response = requests.get(f"{BASE_URL}/api/threat-feed", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "feed" in data
        assert "updated_at" in data
        assert isinstance(data["feed"], list)
        
        # Feed should have items (breaches, tips, etc.)
        if len(data["feed"]) > 0:
            item = data["feed"][0]
            assert "type" in item
            assert "severity" in item
            assert "title" in item
            assert "description" in item
            assert "source" in item
        
        print(f"✓ GET /api/threat-feed - Found {len(data['feed'])} feed items")
    
    def test_threat_feed_requires_auth(self):
        """GET /api/threat-feed - Requires authentication"""
        response = requests.get(f"{BASE_URL}/api/threat-feed")
        assert response.status_code in [401, 403]
        print("✓ GET /api/threat-feed - Correctly requires authentication")


class TestLeaderboard:
    """Test leaderboard/gamification"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Create a test user and return auth headers"""
        timestamp = int(time.time())
        email = f"test_leader_{timestamp}@logiciq.test"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": f"Leader Test {timestamp}",
            "email": email,
            "password": "TestPass123!"
        })
        
        if response.status_code == 400:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": "TestPass123!"
            })
        
        assert response.status_code in [200, 201]
        token = response.json()["token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_get_leaderboard(self, auth_headers):
        """GET /api/leaderboard - Get top reporters and badges"""
        response = requests.get(f"{BASE_URL}/api/leaderboard", headers=auth_headers)
        
        assert response.status_code == 200
        data = response.json()
        
        assert "top_reporters" in data
        assert "your_reports" in data
        assert "badges" in data
        
        assert isinstance(data["top_reporters"], list)
        assert isinstance(data["badges"], list)
        assert isinstance(data["your_reports"], int)
        
        print(f"✓ GET /api/leaderboard - Your reports: {data['your_reports']}, Top reporters: {len(data['top_reporters'])}")
    
    def test_leaderboard_requires_auth(self):
        """GET /api/leaderboard - Requires authentication"""
        response = requests.get(f"{BASE_URL}/api/leaderboard")
        assert response.status_code in [401, 403]
        print("✓ GET /api/leaderboard - Correctly requires authentication")


class TestAPIKeyManagement:
    """Test API key management (Pro+ feature)"""
    
    @pytest.fixture(scope="class")
    def free_user_headers(self):
        """Create a free tier test user"""
        timestamp = int(time.time())
        email = f"test_apikey_free_{timestamp}@logiciq.test"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": f"API Key Free Test {timestamp}",
            "email": email,
            "password": "TestPass123!"
        })
        
        if response.status_code == 400:
            response = requests.post(f"{BASE_URL}/api/auth/login", json={
                "email": email,
                "password": "TestPass123!"
            })
        
        assert response.status_code in [200, 201]
        token = response.json()["token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_api_keys_blocked_for_free_tier(self, free_user_headers):
        """POST /api/api-keys - Should be blocked for free tier"""
        response = requests.post(f"{BASE_URL}/api/api-keys", headers=free_user_headers, json={
            "name": "Test Key"
        })
        
        assert response.status_code == 403
        assert "Pro" in response.json()["detail"] or "Enterprise" in response.json()["detail"]
        
        print("✓ POST /api/api-keys - Correctly blocked for free tier users")
    
    def test_list_api_keys_blocked_for_free_tier(self, free_user_headers):
        """GET /api/api-keys - Should be blocked for free tier"""
        response = requests.get(f"{BASE_URL}/api/api-keys", headers=free_user_headers)
        
        assert response.status_code == 403
        
        print("✓ GET /api/api-keys - Correctly blocked for free tier users")


class TestWatchlistLimits:
    """Test watchlist limits for free tier"""
    
    @pytest.fixture(scope="class")
    def auth_headers(self):
        """Create a fresh test user for limit testing"""
        timestamp = int(time.time())
        email = f"test_limits_{timestamp}@logiciq.test"
        
        response = requests.post(f"{BASE_URL}/api/auth/register", json={
            "name": f"Limits Test {timestamp}",
            "email": email,
            "password": "TestPass123!"
        })
        
        assert response.status_code in [200, 201]
        token = response.json()["token"]
        return {"Authorization": f"Bearer {token}"}
    
    def test_free_tier_watchlist_limit(self, auth_headers):
        """Test that free tier is limited to 5 watchlist items"""
        # Add 5 items (should succeed)
        for i in range(5):
            response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
                "item_type": "domain",
                "value": f"limit-test-{i}-{int(time.time())}.com"
            })
            assert response.status_code == 200, f"Failed to add item {i+1}: {response.text}"
        
        # Try to add 6th item (should fail)
        response = requests.post(f"{BASE_URL}/api/watchlist", headers=auth_headers, json={
            "item_type": "domain",
            "value": f"limit-test-6-{int(time.time())}.com"
        })
        
        assert response.status_code == 429
        assert "limit" in response.json()["detail"].lower()
        
        print("✓ Free tier watchlist limit (5 items) enforced correctly")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
