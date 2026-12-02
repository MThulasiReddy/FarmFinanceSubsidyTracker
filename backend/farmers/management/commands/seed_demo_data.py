from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from accounts.models import User
from crops.models import Crop
from farmers.models import FarmerProfile
from farms.models import Farm
from loans.models import Loan, LoanRepayment
from loans.services import recalculate_loan_state
from notifications.services import sync_farmer_notifications
from subsidies.models import GovernmentScheme, SubsidyApplication
from transactions.models import Transaction


class Command(BaseCommand):
    help = "Populate realistic development demo data (idempotent, never run with production credentials)."

    @transaction.atomic
    def handle(self, *args, **options):
        today = timezone.localdate()

        # 1. Create Demo Admin
        admin_user, created_admin = User.objects.get_or_create(
            email="admin@farmtracker.demo",
            defaults={
                "username": "demo_admin",
                "full_name": "Priya Nair (Admin)",
                "role": User.Role.ADMIN,
                "is_staff": True,
                "is_superuser": True,
            },
        )
        if created_admin:
            admin_user.set_password("AdminDemo@123")
            admin_user.save()

        # 2. Create Demo Farmer
        farmer_user, created_farmer = User.objects.get_or_create(
            email="ramesh@farmtracker.demo",
            defaults={
                "username": "ramesh_kumar",
                "full_name": "Ramesh Kumar",
                "role": User.Role.FARMER,
            },
        )
        if created_farmer:
            farmer_user.set_password("FarmerDemo@123")
            farmer_user.save()

        profile, _ = FarmerProfile.objects.get_or_create(
            user=farmer_user,
            defaults={
                "phone": "+91 98765 43210",
                "address": "Plot 14, Green Valley Road, Barabanki",
                "state": "Uttar Pradesh",
                "district": "Barabanki",
                "total_land_acres": Decimal("4.50"),
                "farmer_category": FarmerProfile.FarmerCategory.SMALL,
                "primary_crops": "Wheat, Paddy, Mustard",
            },
        )

        # 3. Farms
        farm1, _ = Farm.objects.get_or_create(
            farmer=profile,
            name="North Canal Plot",
            defaults={
                "location": "Barabanki North Sector",
                "area_acres": Decimal("2.75"),
                "soil_type": Farm.SoilType.ALLUVIAL,
                "irrigation_source": "Canal + Borewell",
            },
        )
        farm2, _ = Farm.objects.get_or_create(
            farmer=profile,
            name="East Orchard & Mustard Field",
            defaults={
                "location": "Barabanki East Village",
                "area_acres": Decimal("1.75"),
                "soil_type": Farm.SoilType.LOAMY,
                "irrigation_source": "Drip Irrigation",
            },
        )

        # 4. Crops
        wheat, _ = Crop.objects.get_or_create(
            farm=farm1,
            name="Wheat (HD-2967)",
            sowing_date=today - timedelta(days=95),
            defaults={
                "season": Crop.Season.RABI,
                "expected_harvest_date": today + timedelta(days=35),
                "notes": "Winter rabi sowing with zero-till drill.",
            },
        )
        paddy, _ = Crop.objects.get_or_create(
            farm=farm1,
            name="Basmati Paddy",
            sowing_date=today - timedelta(days=190),
            defaults={
                "season": Crop.Season.KHARIF,
                "expected_harvest_date": today - timedelta(days=60),
                "actual_harvest_date": today - timedelta(days=55),
                "quantity_produced": Decimal("38.50"),
                "measurement_unit": Crop.Unit.QUINTAL,
                "notes": "Harvested and sold at Mandi.",
            },
        )
        mustard, _ = Crop.objects.get_or_create(
            farm=farm2,
            name="Yellow Mustard",
            sowing_date=today - timedelta(days=70),
            defaults={
                "season": Crop.Season.RABI,
                "expected_harvest_date": today + timedelta(days=45),
                "notes": "Low-water oilseed crop.",
            },
        )

        # 5. Transactions (only seed if farmer has none)
        if not Transaction.objects.filter(farmer=profile).exists():
            tx_seed = [
                (farm1, paddy, Transaction.TransactionType.INCOME, Transaction.Category.CROP_SALES, Decimal("88500.00"), today - timedelta(days=52), "Basmati paddy harvest sale (38.5 quintals)"),
                (farm1, paddy, Transaction.TransactionType.EXPENSE, Transaction.Category.LABOUR, Decimal("14500.00"), today - timedelta(days=58), "Harvesting and threshing labour"),
                (farm1, wheat, Transaction.TransactionType.EXPENSE, Transaction.Category.SEEDS, Decimal("6200.00"), today - timedelta(days=92), "Certified wheat seed bags"),
                (farm1, wheat, Transaction.TransactionType.EXPENSE, Transaction.Category.FERTILIZERS, Decimal("7800.00"), today - timedelta(days=42), "DAP and Urea application"),
                (farm2, mustard, Transaction.TransactionType.EXPENSE, Transaction.Category.SEEDS, Decimal("2400.00"), today - timedelta(days=68), "Mustard seeds & soil treatment"),
                (farm2, mustard, Transaction.TransactionType.EXPENSE, Transaction.Category.IRRIGATION, Decimal("3100.00"), today - timedelta(days=25), "Drip irrigation maintenance & diesel"),
                (farm1, wheat, Transaction.TransactionType.INCOME, Transaction.Category.OTHER_INCOME, Decimal("24000.00"), today - timedelta(days=8), "Wheat straw & advance fodder buyer contract"),
                (farm1, wheat, Transaction.TransactionType.EXPENSE, Transaction.Category.PESTICIDES, Decimal("4500.00"), today - timedelta(days=5), "Aphid & rust preventive spray"),
                (farm2, mustard, Transaction.TransactionType.EXPENSE, Transaction.Category.EQUIPMENT, Decimal("6500.00"), today - timedelta(days=3), "Sprayer pump repair & tools"),
                (farm1, None, Transaction.TransactionType.INCOME, Transaction.Category.GOVERNMENT_BENEFITS, Decimal("6000.00"), today - timedelta(days=18), "PM-KISAN installment credit"),
            ]
            for farm_obj, crop_obj, tx_type, cat, amt, tx_date, desc in tx_seed:
                Transaction.objects.create(
                    farmer=profile,
                    farm=farm_obj,
                    crop=crop_obj,
                    transaction_type=tx_type,
                    category=cat,
                    amount=amt,
                    transaction_date=tx_date,
                    description=desc,
                )

        # 6. Loans & Repayments
        if not Loan.objects.filter(farmer=profile).exists():
            kcc_loan = Loan.objects.create(
                farmer=profile,
                farm=farm1,
                lender_name="State Bank of India (KCC)",
                loan_purpose="Rabi seeds, fertilizer, and irrigation working capital",
                principal_amount=Decimal("60000.00"),
                interest_rate=Decimal("7.00"),
                start_date=today - timedelta(days=115),
                due_date=today + timedelta(days=250),
                repayment_frequency=Loan.Frequency.QUARTERLY,
            )
            recalculate_loan_state(kcc_loan)
            LoanRepayment.objects.create(
                loan=kcc_loan,
                amount=Decimal("16000.00"),
                payment_date=today - timedelta(days=25),
                payment_method=LoanRepayment.PaymentMethod.UPI,
                reference_number="UPI-8829104",
                notes="First quarterly installment",
            )
            recalculate_loan_state(kcc_loan)

            equip_loan = Loan.objects.create(
                farmer=profile,
                farm=farm2,
                lender_name="Gramin Cooperative Bank",
                loan_purpose="Drip irrigation kit and sprayer equipment",
                principal_amount=Decimal("36000.00"),
                interest_rate=Decimal("9.50"),
                start_date=today - timedelta(days=28),
                due_date=today + timedelta(days=337),
                repayment_frequency=Loan.Frequency.MONTHLY,
            )
            recalculate_loan_state(equip_loan)

        # 7. Government Schemes
        scheme1, _ = GovernmentScheme.objects.get_or_create(
            scheme_code="PMKSY-DRIP-2026",
            defaults={
                "name": "Pradhan Mantri Krishi Sinchayee Yojana (Micro Irrigation)",
                "description": "Financial assistance up to 55% for small and marginal farmers installing drip or sprinkler irrigation systems.",
                "eligibility_criteria": "Small and marginal farmers with up to 5 acres of cultivable land and valid land ownership records.",
                "target_states": "",
                "eligible_categories": "marginal,small",
                "min_land_acres": Decimal("0.50"),
                "max_land_acres": Decimal("5.00"),
                "max_benefit_amount": Decimal("45000.00"),
                "required_documents": "Aadhaar Card, Land Passbook (Khatauni), Bank Passbook, Irrigation Vendor Quote",
                "open_date": today - timedelta(days=30),
                "close_date": today + timedelta(days=10),
                "official_link": "https://pmksy.gov.in/",
                "is_active": True,
            },
        )
        scheme2, _ = GovernmentScheme.objects.get_or_create(
            scheme_code="UP-SOLAR-PUMP-2026",
            defaults={
                "name": "State Solar Irrigation Pump Subsidy",
                "description": "Subsidized 3HP solar water pumps for reducing diesel irrigation expenses.",
                "eligibility_criteria": "Registered farmers in Uttar Pradesh or Bihar with minimum 1 acre landholding.",
                "target_states": "Uttar Pradesh, Bihar",
                "eligible_categories": "marginal,small,semi_medium",
                "min_land_acres": Decimal("1.00"),
                "max_land_acres": Decimal("10.00"),
                "max_benefit_amount": Decimal("75000.00"),
                "required_documents": "Aadhaar Card, State Farmer Registry ID, Land Record, Bank Mandate",
                "open_date": today - timedelta(days=15),
                "close_date": today + timedelta(days=60),
                "official_link": "https://agriculture.up.gov.in/",
                "is_active": True,
            },
        )
        GovernmentScheme.objects.get_or_create(
            scheme_code="SMAM-MECH-2026",
            defaults={
                "name": "Sub-Mission on Agricultural Mechanization (SMAM)",
                "description": "Support for purchasing power tillers, seed drills, and chaff cutters.",
                "eligibility_criteria": "All farmer categories with valid land records.",
                "target_states": "",
                "eligible_categories": "",
                "min_land_acres": Decimal("0.50"),
                "max_land_acres": None,
                "max_benefit_amount": Decimal("50000.00"),
                "required_documents": "Aadhaar Card, Land Document, Machinery Proforma Invoice",
                "open_date": today - timedelta(days=20),
                "close_date": today + timedelta(days=45),
                "official_link": "https://agrimachinery.nic.in/",
                "is_active": True,
            },
        )

        # 8. Sample Subsidy Application
        if not SubsidyApplication.objects.filter(farmer=profile).exists():
            SubsidyApplication.objects.create(
                farmer=profile,
                scheme=scheme1,
                farm=farm2,
                status=SubsidyApplication.Status.UNDER_REVIEW,
                requested_amount=Decimal("28000.00"),
                farmer_notes="Applying for drip lateral expansion on East Mustard Field.",
                submitted_documents="Aadhaar, Khatauni Land Record, Bank Passbook, Drip Quote",
                admin_remarks="Documents verified; awaiting field inspection.",
            )

        sync_farmer_notifications(profile)
        self.stdout.write(
            self.style.SUCCESS(
                "Seeded demo data: Farmer (ramesh@farmtracker.demo / FarmerDemo@123) "
                "and Admin (admin@farmtracker.demo / AdminDemo@123)."
            )
        )
