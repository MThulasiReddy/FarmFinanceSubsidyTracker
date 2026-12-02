from datetime import timedelta
from decimal import Decimal
from unittest.mock import MagicMock, patch

from django.test import override_settings
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from farmers.models import FarmerProfile
from farms.models import Farm
from loans.models import Loan
from notifications.models import Notification
from subsidies.models import GovernmentScheme, SubsidyApplication


class FarmFinanceBackendTests(APITestCase):
    def setUp(self):
        self.today = timezone.localdate()

        self.farmer_a = User.objects.create_user(
            email="farmer_a@example.com",
            username="farmer_a",
            full_name="Farmer A",
            password="StrongPassword123!",
            role=User.Role.FARMER,
        )
        self.profile_a = FarmerProfile.objects.create(
            user=self.farmer_a,
            state="Uttar Pradesh",
            district="Barabanki",
            total_land_acres=Decimal("3.50"),
            farmer_category=FarmerProfile.FarmerCategory.SMALL,
        )

        self.farmer_b = User.objects.create_user(
            email="farmer_b@example.com",
            username="farmer_b",
            full_name="Farmer B",
            password="StrongPassword123!",
            role=User.Role.FARMER,
        )
        self.profile_b = FarmerProfile.objects.create(
            user=self.farmer_b,
            state="Maharashtra",
            district="Pune",
            total_land_acres=Decimal("12.00"),
            farmer_category=FarmerProfile.FarmerCategory.MEDIUM,
        )

        self.admin_user = User.objects.create_user(
            email="admin@example.com",
            username="admin_user",
            full_name="Admin User",
            password="AdminPassword123!",
            role=User.Role.ADMIN,
            is_staff=True,
        )

    def _auth_as(self, email, password):
        res = self.client.post(
            "/api/auth/login/",
            {"email": email, "password": password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        token = res.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        return res.data

    def test_registration_and_login_flow(self):
        res = self.client.post(
            "/api/auth/register/",
            {
                "email": "newfarmer@example.com",
                "full_name": "New Farmer",
                "password": "SafePassword@2026",
                "confirm_password": "SafePassword@2026",
                "state": "Punjab",
                "district": "Ludhiana",
                "total_land_acres": "4.00",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["user"]["role"], "farmer")
        self.assertIn("access", res.data)

        # Login with registered credentials
        login_res = self.client.post(
            "/api/auth/login/",
            {"email": "newfarmer@example.com", "password": "SafePassword@2026"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)

        # Verify 4-character common/numeric passwords succeed, while <4 chars fail
        short_res = self.client.post(
            "/api/auth/register/",
            {
                "email": "shortpw@example.com",
                "full_name": "Short Pw",
                "password": "123",
                "confirm_password": "123",
            },
            format="json",
        )
        self.assertEqual(short_res.status_code, status.HTTP_400_BAD_REQUEST)

        simple_res = self.client.post(
            "/api/auth/register/",
            {
                "email": "simplepw@example.com",
                "full_name": "Simple Pw",
                "password": "1234",
                "confirm_password": "1234",
            },
            format="json",
        )
        self.assertEqual(simple_res.status_code, status.HTTP_201_CREATED)

    def test_farmer_data_isolation_across_modules(self):
        farm_b = Farm.objects.create(
            farmer=self.profile_b,
            name="Secret Farm B",
            location="Pune",
            area_acres=Decimal("5.00"),
        )
        loan_b = Loan.objects.create(
            farmer=self.profile_b,
            farm=farm_b,
            lender_name="Bank B",
            principal_amount=Decimal("20000.00"),
            interest_rate=Decimal("8.00"),
            start_date=self.today - timedelta(days=10),
            due_date=self.today + timedelta(days=90),
            repayment_frequency=Loan.Frequency.MONTHLY,
            outstanding_balance=Decimal("20000.00"),
        )

        self._auth_as("farmer_a@example.com", "StrongPassword123!")

        # Farmer A cannot see or fetch Farmer B's farm
        self.assertEqual(self.client.get("/api/farms/").data["count"], 0)
        self.assertEqual(
            self.client.get(f"/api/farms/{farm_b.id}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        # Farmer A cannot add a crop to Farmer B's farm
        crop_res = self.client.post(
            "/api/crops/",
            {
                "farm": farm_b.id,
                "name": "Wheat",
                "sowing_date": str(self.today),
                "expected_harvest_date": str(self.today + timedelta(days=90)),
            },
            format="json",
        )
        self.assertEqual(crop_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Farmer A cannot record repayment on Farmer B's loan
        rep_res = self.client.post(
            "/api/repayments/",
            {
                "loan": loan_b.id,
                "amount": "1000.00",
                "payment_date": str(self.today),
            },
            format="json",
        )
        self.assertEqual(rep_res.status_code, status.HTTP_400_BAD_REQUEST)

        # Farmer A cannot access admin overview
        self.assertEqual(
            self.client.get("/api/reports/admin-overview/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_farms_crops_and_financial_calculations(self):
        self._auth_as("farmer_a@example.com", "StrongPassword123!")

        farm_res = self.client.post(
            "/api/farms/",
            {
                "name": "River Plot",
                "location": "Barabanki",
                "area_acres": "2.50",
                "soil_type": "alluvial",
            },
            format="json",
        )
        self.assertEqual(farm_res.status_code, status.HTTP_201_CREATED)
        farm_id = farm_res.data["id"]

        crop_res = self.client.post(
            "/api/crops/",
            {
                "farm": farm_id,
                "name": "Paddy",
                "season": "kharif",
                "sowing_date": str(self.today - timedelta(days=120)),
                "expected_harvest_date": str(self.today - timedelta(days=10)),
                "actual_harvest_date": str(self.today - timedelta(days=5)),
                "quantity_produced": "25.50",
                "measurement_unit": "quintal",
            },
            format="json",
        )
        self.assertEqual(crop_res.status_code, status.HTTP_201_CREATED)
        crop_id = crop_res.data["id"]

        # Record income and expenses
        self.client.post(
            "/api/transactions/",
            {
                "farm": farm_id,
                "crop": crop_id,
                "transaction_type": "income",
                "category": "crop_sales",
                "amount": "55000.25",
                "transaction_date": str(self.today),
                "description": "Paddy sale",
            },
            format="json",
        )
        self.client.post(
            "/api/transactions/",
            {
                "farm": farm_id,
                "crop": crop_id,
                "transaction_type": "expense",
                "category": "fertilizers",
                "amount": "12500.10",
                "transaction_date": str(self.today),
                "description": "Fertilizers",
            },
            format="json",
        )

        report_res = self.client.get("/api/reports/summary/")
        self.assertEqual(report_res.status_code, status.HTTP_200_OK)
        self.assertAlmostEqual(report_res.data["total_income"], 55000.25, places=2)
        self.assertAlmostEqual(report_res.data["total_expenses"], 12500.10, places=2)
        self.assertAlmostEqual(report_res.data["net_profit"], 42500.15, places=2)
        self.assertEqual(len(report_res.data["crop_profitability"]), 1)

    def test_loan_balance_and_repayment_tracking(self):
        self._auth_as("farmer_a@example.com", "StrongPassword123!")

        loan_res = self.client.post(
            "/api/loans/",
            {
                "lender_name": "SBI Agri",
                "loan_purpose": "Seeds",
                "principal_amount": "10000.00",
                "interest_rate": "10.00",
                "start_date": str(self.today - timedelta(days=5)),
                "due_date": str(self.today + timedelta(days=360)),
                "repayment_frequency": "quarterly",
            },
            format="json",
        )
        self.assertEqual(loan_res.status_code, status.HTTP_201_CREATED)
        loan_id = loan_res.data["id"]
        total_payable = Decimal(str(loan_res.data["total_payable"]))
        self.assertGreater(total_payable, Decimal("10000.00"))
        self.assertEqual(loan_res.data["status"], "active")

        # Partial repayment
        rep1 = self.client.post(
            "/api/repayments/",
            {
                "loan": loan_id,
                "amount": "3000.00",
                "payment_date": str(self.today),
                "payment_method": "upi",
            },
            format="json",
        )
        self.assertEqual(rep1.status_code, status.HTTP_201_CREATED)

        updated_loan = self.client.get(f"/api/loans/{loan_id}/").data
        self.assertAlmostEqual(float(updated_loan["total_repaid"]), 3000.00, places=2)
        self.assertAlmostEqual(
            float(updated_loan["outstanding_balance"]),
            float(total_payable - Decimal("3000.00")),
            places=2,
        )

        # Pay off remaining balance
        remaining = updated_loan["outstanding_balance"]
        rep2 = self.client.post(
            "/api/repayments/",
            {
                "loan": loan_id,
                "amount": str(remaining),
                "payment_date": str(self.today),
                "payment_method": "bank_transfer",
            },
            format="json",
        )
        self.assertEqual(rep2.status_code, status.HTTP_201_CREATED)
        completed_loan = self.client.get(f"/api/loans/{loan_id}/").data
        self.assertEqual(completed_loan["status"], "completed")
        self.assertAlmostEqual(float(completed_loan["outstanding_balance"]), 0.00, places=2)

    def test_subsidy_eligibility_application_review_and_notifications(self):
        scheme = GovernmentScheme.objects.create(
            name="UP Small Farmer Drip Scheme",
            scheme_code="UP-DRIP-TEST",
            description="Drip irrigation subsidy",
            eligibility_criteria="Small farmers in UP up to 5 acres",
            target_states="Uttar Pradesh",
            eligible_categories="marginal,small",
            min_land_acres=Decimal("1.00"),
            max_land_acres=Decimal("5.00"),
            max_benefit_amount=Decimal("25000.00"),
            required_documents="Aadhaar, Land Record",
            open_date=self.today - timedelta(days=5),
            close_date=self.today + timedelta(days=7),
            is_active=True,
        )

        # Farmer A (UP, 3.5 acres, small) should be likely eligible
        self._auth_as("farmer_a@example.com", "StrongPassword123!")
        elig_a = self.client.get(f"/api/subsidies/{scheme.id}/check-eligibility/")
        self.assertEqual(elig_a.status_code, status.HTTP_200_OK)
        self.assertTrue(elig_a.data["eligible"])
        self.assertIn("not guarantee government approval", elig_a.data["disclaimer"])

        # Farmer A submits application
        app_res = self.client.post(
            "/api/subsidy-applications/",
            {
                "scheme": scheme.id,
                "requested_amount": "20000.00",
                "farmer_notes": "Need drip kit",
                "submitted_documents": "Aadhaar, Khatauni",
            },
            format="json",
        )
        self.assertEqual(app_res.status_code, status.HTTP_201_CREATED)
        app_id = app_res.data["id"]

        # Farmer A cannot self-approve
        review_attempt = self.client.patch(
            f"/api/subsidy-applications/{app_id}/review/",
            {"status": "approved"},
            format="json",
        )
        self.assertEqual(review_attempt.status_code, status.HTTP_403_FORBIDDEN)

        # Farmer B (Maharashtra, 12 acres, medium) should not be eligible
        self._auth_as("farmer_b@example.com", "StrongPassword123!")
        elig_b = self.client.get(f"/api/subsidies/{scheme.id}/check-eligibility/")
        self.assertFalse(elig_b.data["eligible"])

        # Admin reviews and approves Farmer A's application
        self._auth_as("admin@example.com", "AdminPassword123!")
        admin_review = self.client.patch(
            f"/api/subsidy-applications/{app_id}/review/",
            {
                "status": "approved",
                "approved_amount": "18500.00",
                "admin_remarks": "Verified land records.",
            },
            format="json",
        )
        self.assertEqual(admin_review.status_code, status.HTTP_200_OK)
        self.assertEqual(admin_review.data["status"], "approved")

        # Farmer A receives notification + closing scheme notification
        self._auth_as("farmer_a@example.com", "StrongPassword123!")
        notif_res = self.client.get("/api/notifications/")
        self.assertEqual(notif_res.status_code, status.HTTP_200_OK)
        types = {n["notification_type"] for n in notif_res.data["results"]}
        self.assertIn("application_status", types)
        self.assertIn("subsidy_deadline", types)

    @override_settings(GEMINI_API_KEY="")
    def test_ai_advisor_handles_missing_api_key_gracefully(self):
        self._auth_as("farmer_a@example.com", "StrongPassword123!")
        res = self.client.get("/api/ai-advisor/insights/")
        self.assertEqual(res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(res.data["code"], "gemini_not_configured")
        self.assertIn("financial_summary", res.data)

    @override_settings(GEMINI_API_KEY="fake-test-key", GEMINI_MODEL="gemini-3.5-flash-lite")
    @patch("ai_advisor.services.genai.Client")
    def test_ai_advisor_chat_sanitization_and_persistence(self, mock_client_cls):
        mock_client = MagicMock()
        mock_response = MagicMock()
        mock_response.text = "Your net profit this month is ₹0.00 based on your recorded ledger."
        mock_client.models.generate_content.return_value = mock_response
        mock_client_cls.return_value = mock_client

        self._auth_as("farmer_a@example.com", "StrongPassword123!")
        res = self.client.post(
            "/api/ai-advisor/chat/",
            {"question": "How is my financial condition this month?"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("net profit", res.data["answer"])
        self.assertIn("disclaimer", res.data)

        # Ensure sensitive PII (email/password) was NOT sent to Gemini prompt
        call_kwargs = mock_client.models.generate_content.call_args.kwargs
        sent_contents = call_kwargs["contents"]
        self.assertNotIn("farmer_a@example.com", sent_contents)
        self.assertNotIn("StrongPassword123", sent_contents)

        # Verify persisted history
        hist_res = self.client.get("/api/ai-advisor/history/")
        self.assertEqual(hist_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(hist_res.data["messages"]), 2)

        # Clear history
        del_res = self.client.delete("/api/ai-advisor/history/")
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertEqual(del_res.data["deleted_count"], 2)

    @override_settings(GEMINI_API_KEY="fake-test-key", GEMINI_MODEL="gemini-3.5-flash-lite")
    @patch("ai_advisor.services.genai.Client")
    def test_ai_advisor_insights_and_invalid_response_handling(self, mock_client_cls):
        mock_client = MagicMock()
        mock_response = MagicMock()
        mock_response.text = "   "
        mock_client.models.generate_content.return_value = mock_response
        mock_client_cls.return_value = mock_client

        self._auth_as("farmer_a@example.com", "StrongPassword123!")
        res_bad = self.client.get("/api/ai-advisor/insights/")
        self.assertEqual(res_bad.status_code, status.HTTP_502_BAD_GATEWAY)
        self.assertEqual(res_bad.data["code"], "gemini_invalid_response")

        mock_response.text = "Monthly Summary: Income ₹0.00, Expenses ₹0.00. Keep recording transactions."
        res_ok = self.client.get("/api/ai-advisor/insights/")
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertIn("Monthly Summary", res_ok.data["advice"])

    def test_admin_overview_and_notification_broadcast(self):
        self._auth_as("admin@example.com", "AdminPassword123!")
        overview = self.client.get("/api/reports/admin-overview/")
        self.assertEqual(overview.status_code, status.HTTP_200_OK)
        self.assertEqual(overview.data["total_farmers"], 2)

        send_res = self.client.post(
            "/api/notifications/send/",
            {"title": "Kharif Advisory", "message": "Update your farm records."},
            format="json",
        )
        self.assertEqual(send_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(send_res.data["sent_count"], 2)

        self._auth_as("farmer_b@example.com", "StrongPassword123!")
        unread = self.client.get("/api/notifications/unread-count/")
        self.assertEqual(unread.data["unread_count"], 1)
        mark_all = self.client.post("/api/notifications/mark-all-read/")
        self.assertEqual(mark_all.data["marked_read"], 1)

