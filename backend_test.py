#!/usr/bin/env python3

import requests
import sys
import json
from datetime import datetime
import uuid

class CNHFacilAPITester:
    def __init__(self, base_url="https://driver-learning-hub.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.user_token = None
        self.test_user_id = None
        self.admin_user_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []
        
        # Test credentials from requirements
        self.admin_email = "danielpedroribeirodasilva@gmail.com"
        self.admin_password = "admin123"
        self.test_user_email = "teste@cnhfacil.com"
        self.test_user_password = "teste123"

    def log_test(self, name, success, details=""):
        """Log test result"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            self.failed_tests.append({"name": name, "details": details})
            print(f"❌ {name} - {details}")
        
        if details and success:
            print(f"   ℹ️  {details}")

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=30)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=30)
            
            success = response.status_code == expected_status
            response_data = {}
            
            try:
                response_data = response.json()
            except:
                response_data = {"text": response.text}
            
            return success, response.status_code, response_data
            
        except Exception as e:
            return False, 0, {"error": str(e)}

    def test_api_health(self):
        """Test if API is accessible"""
        success, status, data = self.make_request('GET', '')
        self.log_test(
            "API Health Check", 
            success, 
            f"Status: {status}, Response: {data.get('message', 'No message')}"
        )
        return success

    def test_seed_data(self):
        """Test seeding default data"""
        success, status, data = self.make_request('POST', 'seed')
        # Seed might return 200 even if already seeded
        success = status in [200, 201]
        self.log_test(
            "Seed Default Data", 
            success, 
            f"Status: {status}, Message: {data.get('message', 'Unknown')}"
        )
        return success

    def test_user_registration(self):
        """Test user registration flow"""
        # Generate unique test user
        timestamp = datetime.now().strftime("%H%M%S")
        test_data = {
            "name": f"Test User {timestamp}",
            "cpf": f"123456789{timestamp[-2:]}",
            "email": f"test{timestamp}@cnhfacil.com",
            "phone": f"11999{timestamp}",
            "password": "test123456",
            "accepted_terms": True
        }
        
        success, status, data = self.make_request('POST', 'auth/register', test_data, expected_status=200)
        
        if success and 'token' in data and 'user' in data:
            self.user_token = data['token']
            self.test_user_id = data['user']['id']
            self.log_test(
                "User Registration", 
                True, 
                f"User created: {data['user']['name']}, ID: {self.test_user_id}"
            )
        else:
            self.log_test(
                "User Registration", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Unknown error')}"
            )
        
        return success

    def test_admin_registration(self):
        """Test admin user registration with fixed email"""
        admin_data = {
            "name": "Admin CNH Facil",
            "cpf": "12345678901",
            "email": self.admin_email,
            "phone": "11999999999",
            "password": self.admin_password,
            "accepted_terms": True
        }
        
        success, status, data = self.make_request('POST', 'auth/register', admin_data)
        
        if success and 'token' in data and 'user' in data:
            self.admin_token = data['token']
            self.admin_user_id = data['user']['id']
            is_admin = data['user'].get('is_admin', False)
            self.log_test(
                "Admin Registration", 
                True, 
                f"Admin created: {data['user']['name']}, Is Admin: {is_admin}"
            )
        else:
            # Admin might already exist, try login
            self.log_test(
                "Admin Registration", 
                False, 
                f"Status: {status}, trying login instead - {data.get('detail', 'Unknown')}"
            )
        
        return success

    def test_admin_login(self):
        """Test admin login"""
        login_data = {
            "email": self.admin_email,
            "password": self.admin_password
        }
        
        success, status, data = self.make_request('POST', 'auth/login', login_data)
        
        if success and 'token' in data and 'user' in data:
            self.admin_token = data['token']
            self.admin_user_id = data['user']['id']
            is_admin = data['user'].get('is_admin', False)
            self.log_test(
                "Admin Login", 
                True, 
                f"Admin logged in: {data['user']['name']}, Is Admin: {is_admin}"
            )
        else:
            self.log_test(
                "Admin Login", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Login failed')}"
            )
        
        return success

    def test_user_login(self):
        """Test regular user login"""
        login_data = {
            "email": self.test_user_email,
            "password": self.test_user_password
        }
        
        success, status, data = self.make_request('POST', 'auth/login', login_data)
        
        if success and 'token' in data and 'user' in data:
            self.user_token = data['token']
            self.test_user_id = data['user']['id']
            self.log_test(
                "User Login", 
                True, 
                f"User logged in: {data['user']['name']}"
            )
        else:
            self.log_test(
                "User Login", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Login failed')}"
            )
        
        return success

    def test_profile_selection(self):
        """Test profile type selection"""
        if not self.user_token:
            self.log_test("Profile Selection", False, "No user token available")
            return False
        
        profile_data = {"user_type": "client"}
        success, status, data = self.make_request(
            'POST', 'profile/select-type', profile_data, self.user_token
        )
        
        self.log_test(
            "Profile Selection", 
            success, 
            f"Status: {status}, Selected: {profile_data['user_type']}"
        )
        return success

    def test_get_plans(self):
        """Test getting available plans"""
        success, status, data = self.make_request('GET', 'plans')
        
        if success and isinstance(data, list):
            plan_count = len(data)
            plan_types = [p.get('user_type') for p in data]
            self.log_test(
                "Get Plans", 
                True, 
                f"Found {plan_count} plans: {', '.join(plan_types)}"
            )
        else:
            self.log_test(
                "Get Plans", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'No plans found')}"
            )
        
        return success

    def test_create_payment(self):
        """Test creating a PIX payment"""
        if not self.user_token:
            self.log_test("Create Payment", False, "No user token available")
            return False
        
        # First get available plans
        success, status, plans_data = self.make_request('GET', 'plans')
        if not success or not plans_data:
            self.log_test("Create Payment", False, "No plans available")
            return False
        
        # Use first plan
        plan_id = plans_data[0]['id']
        payment_data = {"plan_id": plan_id}
        
        success, status, data = self.make_request(
            'POST', 'payments/create', payment_data, self.user_token
        )
        
        if success and 'payment_id' in data:
            payment_id = data['payment_id']
            has_pix = 'pix_qr_code_base64' in data or 'pix_copy_paste' in data
            self.log_test(
                "Create Payment", 
                True, 
                f"Payment created: {payment_id}, PIX data: {has_pix}"
            )
            
            # Test payment simulation
            self.test_simulate_payment(payment_id)
        else:
            self.log_test(
                "Create Payment", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Payment creation failed')}"
            )
        
        return success

    def test_simulate_payment(self, payment_id):
        """Test simulating payment approval"""
        if not self.user_token:
            return False
        
        success, status, data = self.make_request(
            'POST', f'payments/{payment_id}/simulate-approval', {}, self.user_token
        )
        
        self.log_test(
            "Simulate Payment Approval", 
            success, 
            f"Status: {status}, Message: {data.get('message', 'Unknown')}"
        )
        return success

    def test_get_providers(self):
        """Test getting providers (instructors/schools)"""
        if not self.user_token:
            self.log_test("Get Providers", False, "No user token available")
            return False
        
        success, status, data = self.make_request('GET', 'providers', token=self.user_token)
        
        if success and isinstance(data, list):
            provider_count = len(data)
            self.log_test(
                "Get Providers", 
                True, 
                f"Found {provider_count} providers"
            )
        else:
            self.log_test(
                "Get Providers", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'No providers found')}"
            )
        
        return success

    def test_admin_stats(self):
        """Test admin statistics endpoint"""
        if not self.admin_token:
            self.log_test("Admin Stats", False, "No admin token available")
            return False
        
        success, status, data = self.make_request('GET', 'admin/stats', token=self.admin_token)
        
        if success and 'users' in data:
            total_users = data['users'].get('total', 0)
            total_revenue = data.get('revenue', {}).get('total', 0)
            self.log_test(
                "Admin Stats", 
                True, 
                f"Users: {total_users}, Revenue: R$ {total_revenue}"
            )
        else:
            self.log_test(
                "Admin Stats", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Stats unavailable')}"
            )
        
        return success

    def test_admin_users(self):
        """Test admin users management"""
        if not self.admin_token:
            self.log_test("Admin Users", False, "No admin token available")
            return False
        
        success, status, data = self.make_request('GET', 'admin/users', token=self.admin_token)
        
        if success and 'users' in data:
            user_count = len(data['users'])
            total = data.get('total', 0)
            self.log_test(
                "Admin Users", 
                True, 
                f"Retrieved {user_count} users (total: {total})"
            )
        else:
            self.log_test(
                "Admin Users", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Users unavailable')}"
            )
        
        return success

    def test_admin_payments(self):
        """Test admin payments management"""
        if not self.admin_token:
            self.log_test("Admin Payments", False, "No admin token available")
            return False
        
        success, status, data = self.make_request('GET', 'admin/payments', token=self.admin_token)
        
        if success and 'payments' in data:
            payment_count = len(data['payments'])
            stats = data.get('stats', {})
            total_revenue = stats.get('total_revenue', 0)
            self.log_test(
                "Admin Payments", 
                True, 
                f"Retrieved {payment_count} payments, Revenue: R$ {total_revenue}"
            )
        else:
            self.log_test(
                "Admin Payments", 
                False, 
                f"Status: {status}, Error: {data.get('detail', 'Payments unavailable')}"
            )
        
        return success

    def run_all_tests(self):
        """Run comprehensive test suite"""
        print("🚀 Starting CNH FÁCIL API Tests")
        print(f"🔗 Testing against: {self.base_url}")
        print("=" * 60)
        
        # Basic connectivity
        if not self.test_api_health():
            print("❌ API is not accessible, stopping tests")
            return False
        
        # Seed data
        self.test_seed_data()
        
        # Authentication tests
        self.test_user_registration()
        self.test_admin_registration()
        
        # If registration failed, try login
        if not self.admin_token:
            self.test_admin_login()
        
        if not self.user_token:
            self.test_user_login()
        
        # Core functionality
        self.test_profile_selection()
        self.test_get_plans()
        self.test_create_payment()
        self.test_get_providers()
        
        # Admin functionality
        self.test_admin_stats()
        self.test_admin_users()
        self.test_admin_payments()
        
        # Print summary
        print("=" * 60)
        print(f"📊 Test Results: {self.tests_passed}/{self.tests_run} passed")
        
        if self.failed_tests:
            print("\n❌ Failed Tests:")
            for test in self.failed_tests:
                print(f"   • {test['name']}: {test['details']}")
        
        success_rate = (self.tests_passed / self.tests_run * 100) if self.tests_run > 0 else 0
        print(f"✨ Success Rate: {success_rate:.1f}%")
        
        return success_rate >= 80  # Consider 80%+ as successful

def main():
    tester = CNHFacilAPITester()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())