import requests
import sys
import json
from datetime import datetime

class LogicIQAPITester:
    def __init__(self, base_url="https://scan-multi-tool.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.token = None
        self.user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failures = []

    def log_result(self, test_name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {test_name} - PASSED")
        else:
            print(f"❌ {test_name} - FAILED: {details}")
            self.failures.append(f"{test_name}: {details}")

    def make_request(self, method, endpoint, data=None, expected_status=200):
        """Make API request with error handling"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if self.token:
            headers['Authorization'] = f'Bearer {self.token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")

            success = response.status_code == expected_status
            response_data = {}
            
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}

            return success, response.status_code, response_data

        except requests.RequestException as e:
            return False, 0, {"error": str(e)}

    def test_auth_register(self):
        """Test user registration"""
        test_user_data = {
            "name": f"Test User {datetime.now().strftime('%H%M%S')}",
            "email": f"test_{datetime.now().strftime('%H%M%S')}@example.com",
            "password": "TestPass123!"
        }
        
        success, status, response = self.make_request('POST', 'auth/register', test_user_data, 200)
        
        if success and 'token' in response and 'user' in response:
            self.token = response['token']
            self.user_id = response['user']['id']
            self.log_result("User Registration", True)
            return True
        else:
            self.log_result("User Registration", False, f"Status: {status}, Response: {response}")
            return False

    def test_auth_login(self):
        """Test user login with existing credentials"""
        if not hasattr(self, '_login_creds'):
            # Use the same credentials from registration
            self.log_result("User Login", False, "No login credentials available (registration must succeed first)")
            return False
            
        login_data = {
            "email": self._login_creds['email'],
            "password": self._login_creds['password']
        }
        
        success, status, response = self.make_request('POST', 'auth/login', login_data, 200)
        
        if success and 'token' in response:
            self.log_result("User Login", True)
            return True
        else:
            self.log_result("User Login", False, f"Status: {status}, Response: {response}")
            return False

    def test_auth_me(self):
        """Test getting current user info"""
        if not self.token:
            self.log_result("Get Current User", False, "No auth token available")
            return False
            
        success, status, response = self.make_request('GET', 'auth/me', expected_status=200)
        
        if success and 'id' in response and 'name' in response:
            self.log_result("Get Current User", True)
            return True
        else:
            self.log_result("Get Current User", False, f"Status: {status}, Response: {response}")
            return False

    def test_domain_checker(self):
        """Test domain checking tool"""
        if not self.token:
            self.log_result("Domain Checker", False, "No auth token available")
            return False
            
        test_data = {"domains": ["google.com", "github.com"]}
        success, status, response = self.make_request('POST', 'tools/domain-check', test_data, 200)
        
        if success and 'results' in response and 'scan_id' in response:
            results = response['results']
            if len(results) == 2 and all('domain' in r for r in results):
                self.log_result("Domain Checker", True)
                return True
        
        self.log_result("Domain Checker", False, f"Status: {status}, Response: {response}")
        return False

    def test_email_verifier(self):
        """Test email verification tool"""
        if not self.token:
            self.log_result("Email Verifier", False, "No auth token available")
            return False
            
        test_data = {"emails": ["test@gmail.com", "invalid-email"]}
        success, status, response = self.make_request('POST', 'tools/email-verify', test_data, 200)
        
        if success and 'results' in response and 'scan_id' in response:
            results = response['results']
            if len(results) == 2 and all('email' in r for r in results):
                self.log_result("Email Verifier", True)
                return True
        
        self.log_result("Email Verifier", False, f"Status: {status}, Response: {response}")
        return False

    def test_plagiarism_checker(self):
        """Test plagiarism checker with GPT-5.2"""
        if not self.token:
            self.log_result("Plagiarism Checker", False, "No auth token available")
            return False
            
        test_data = {"text": "This is a sample text for plagiarism testing. It contains more than ten words to meet the minimum requirement for analysis."}
        success, status, response = self.make_request('POST', 'tools/plagiarism-check', test_data, 200)
        
        if success and 'results' in response and 'scan_id' in response:
            results = response['results']
            if 'ai_score' in results and 'originality_score' in results:
                self.log_result("Plagiarism Checker", True)
                return True
        
        self.log_result("Plagiarism Checker", False, f"Status: {status}, Response: {response}")
        return False

    def test_social_scanner(self):
        """Test social media scanner"""
        if not self.token:
            self.log_result("Social Scanner", False, "No auth token available")
            return False
            
        test_data = {"username": "github"}
        success, status, response = self.make_request('POST', 'tools/social-scan', test_data, 200)
        
        if success and 'results' in response and 'scan_id' in response:
            results = response['results']
            if 'profiles' in results and 'found_count' in results:
                self.log_result("Social Scanner", True)
                return True
        
        self.log_result("Social Scanner", False, f"Status: {status}, Response: {response}")
        return False

    def test_ecommerce_scanner(self):
        """Test e-commerce supplier scanner"""
        if not self.token:
            self.log_result("E-commerce Scanner", False, "No auth token available")
            return False
            
        test_data = {"url": "amazon.com"}
        success, status, response = self.make_request('POST', 'tools/ecommerce-scan', test_data, 200)
        
        if success and 'results' in response and 'scan_id' in response:
            results = response['results']
            if 'trust_score' in results and 'checks' in results:
                self.log_result("E-commerce Scanner", True)
                return True
        
        self.log_result("E-commerce Scanner", False, f"Status: {status}, Response: {response}")
        return False

    def test_website_safety(self):
        """Test website safety scanner"""
        if not self.token:
            self.log_result("Website Safety", False, "No auth token available")
            return False
            
        test_data = {"url": "google.com"}
        success, status, response = self.make_request('POST', 'tools/website-safety', test_data, 200)
        
        if success and 'results' in response and 'scan_id' in response:
            results = response['results']
            if 'safety_score' in results and 'overall_rating' in results:
                self.log_result("Website Safety", True)
                return True
        
        self.log_result("Website Safety", False, f"Status: {status}, Response: {response}")
        return False

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        if not self.token:
            self.log_result("Dashboard Stats", False, "No auth token available")
            return False
            
        success, status, response = self.make_request('GET', 'dashboard/stats', expected_status=200)
        
        if success and 'total_scans' in response:
            self.log_result("Dashboard Stats", True)
            return True
        else:
            self.log_result("Dashboard Stats", False, f"Status: {status}, Response: {response}")
            return False

    def test_scan_history(self):
        """Test scan history retrieval"""
        if not self.token:
            self.log_result("Scan History", False, "No auth token available")
            return False
            
        success, status, response = self.make_request('GET', 'scans/history', expected_status=200)
        
        if success and 'scans' in response:
            self.log_result("Scan History", True)
            return True
        else:
            self.log_result("Scan History", False, f"Status: {status}, Response: {response}")
            return False

    def run_all_tests(self):
        """Run comprehensive API test suite"""
        print("🚀 Starting Logic.IQ API Test Suite")
        print(f"🎯 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Auth tests (critical - must pass for other tests)
        if not self.test_auth_register():
            print("\n❌ CRITICAL: Registration failed - stopping tests")
            return self.get_results()
            
        if not self.test_auth_me():
            print("\n❌ CRITICAL: Auth verification failed - stopping tests") 
            return self.get_results()
        
        # Tool tests (can continue even if some fail)
        self.test_domain_checker()
        self.test_email_verifier()
        self.test_plagiarism_checker()
        self.test_social_scanner()
        self.test_ecommerce_scanner()
        self.test_website_safety()
        
        # Dashboard and history tests
        self.test_dashboard_stats()
        self.test_scan_history()
        
        return self.get_results()

    def get_results(self):
        """Get test results summary"""
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        
        print("\n" + "=" * 60)
        print(f"📊 TEST RESULTS SUMMARY")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {success_rate:.1f}%")
        
        if self.failures:
            print(f"\n❌ FAILURES ({len(self.failures)}):")
            for failure in self.failures:
                print(f"  - {failure}")
        
        if success_rate >= 80:
            print(f"\n✅ OVERALL: GOOD - API is working well")
        elif success_rate >= 50:
            print(f"\n⚠️  OVERALL: NEEDS ATTENTION - Several issues found")  
        else:
            print(f"\n❌ OVERALL: CRITICAL - Major issues found")
            
        return {
            "success_rate": success_rate,
            "tests_run": self.tests_run,
            "tests_passed": self.tests_passed,
            "failures": self.failures
        }

def main():
    """Main test execution"""
    tester = LogicIQAPITester()
    results = tester.run_all_tests()
    
    # Return appropriate exit code
    return 0 if results["success_rate"] >= 80 else 1

if __name__ == "__main__":
    sys.exit(main())