from django.db.models import Count, Q, Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole, IsFarmerRole
from crops.models import Crop
from farmers.models import FarmerProfile
from farmers.serializers import FarmerProfileSerializer
from farms.models import Farm
from loans.models import Loan
from notifications.services import sync_farmer_notifications
from subsidies.models import GovernmentScheme, SubsidyApplication
from .models import Transaction
from .serializers import TransactionSerializer
from .services import compute_farmer_financial_summary


class TransactionViewSet(viewsets.ModelViewSet):
    """CRUD and filtering endpoints for farmer income and expense transactions."""

    serializer_class = TransactionSerializer
    permission_classes = [IsFarmerRole]

    def get_queryset(self):
        qs = Transaction.objects.select_related("farm", "crop").filter(
            farmer__user=self.request.user
        )
        tx_type = self.request.query_params.get("transaction_type")
        category = self.request.query_params.get("category")
        farm_id = self.request.query_params.get("farm")
        crop_id = self.request.query_params.get("crop")
        start_date = self.request.query_params.get("start_date")
        end_date = self.request.query_params.get("end_date")
        search = self.request.query_params.get("search", "").strip()

        if tx_type:
            qs = qs.filter(transaction_type=tx_type)
        if category:
            qs = qs.filter(category=category)
        if farm_id:
            qs = qs.filter(farm_id=farm_id)
        if crop_id:
            qs = qs.filter(crop_id=crop_id)
        if start_date:
            qs = qs.filter(transaction_date__gte=start_date)
        if end_date:
            qs = qs.filter(transaction_date__lte=end_date)
        if search:
            qs = qs.filter(
                Q(description__icontains=search)
                | Q(farm__name__icontains=search)
                | Q(crop__name__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        profile, _ = FarmerProfile.objects.get_or_create(user=self.request.user)
        serializer.save(farmer=profile)

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        data = compute_farmer_financial_summary(
            profile,
            start_date=request.query_params.get("start_date"),
            end_date=request.query_params.get("end_date"),
            farm_id=request.query_params.get("farm"),
        )
        return Response(data, status=status.HTTP_200_OK)


class FarmerFinancialReportView(APIView):
    """Comprehensive financial report & dashboard metrics for the authenticated farmer."""

    permission_classes = [IsFarmerRole]

    def get(self, request):
        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        # Keep loan & subsidy alerts synchronized when the farmer opens reports/dashboard
        sync_farmer_notifications(profile)

        financials = compute_farmer_financial_summary(
            profile,
            start_date=request.query_params.get("start_date"),
            end_date=request.query_params.get("end_date"),
            farm_id=request.query_params.get("farm"),
        )

        loans_qs = Loan.objects.filter(farmer=profile)
        loan_agg = loans_qs.aggregate(
            total_outstanding=Sum("outstanding_balance"),
            total_repaid=Sum("total_repaid"),
        )
        subsidies_agg = SubsidyApplication.objects.filter(
            farmer=profile, status=SubsidyApplication.Status.DISBURSED
        ).aggregate(total_disbursed=Sum("approved_amount"))

        upcoming_loans = list(
            loans_qs.exclude(status=Loan.Status.COMPLETED)
            .order_by("next_due_date")[:5]
            .values(
                "id",
                "lender_name",
                "loan_purpose",
                "installment_amount",
                "outstanding_balance",
                "next_due_date",
                "status",
            )
        )

        recent_transactions = TransactionSerializer(
            Transaction.objects.select_related("farm", "crop")
            .filter(farmer=profile)[:6],
            many=True,
        ).data

        return Response(
            {
                **financials,
                "outstanding_loans": float(loan_agg["total_outstanding"] or 0),
                "total_loan_repaid": float(loan_agg["total_repaid"] or 0),
                "subsidies_received": float(subsidies_agg["total_disbursed"] or 0),
                "farms_count": Farm.objects.filter(farmer=profile).count(),
                "crops_count": Crop.objects.filter(farm__farmer=profile).count(),
                "upcoming_repayments": upcoming_loans,
                "recent_transactions": recent_transactions,
            },
            status=status.HTTP_200_OK,
        )


class AdminPlatformStatsView(APIView):
    """Platform-wide statistics for the administrator dashboard."""

    permission_classes = [IsAdminRole]

    def get(self, _request):
        app_counts = SubsidyApplication.objects.aggregate(
            total=Count("id"),
            submitted=Count("id", filter=Q(status=SubsidyApplication.Status.SUBMITTED)),
            under_review=Count("id", filter=Q(status=SubsidyApplication.Status.UNDER_REVIEW)),
            approved=Count("id", filter=Q(status=SubsidyApplication.Status.APPROVED)),
            rejected=Count("id", filter=Q(status=SubsidyApplication.Status.REJECTED)),
            disbursed=Count("id", filter=Q(status=SubsidyApplication.Status.DISBURSED)),
        )
        pending_count = (app_counts["submitted"] or 0) + (app_counts["under_review"] or 0)
        recent_farmers = FarmerProfileSerializer(
            FarmerProfile.objects.select_related("user").order_by("-created_at")[:5],
            many=True,
        ).data

        return Response(
            {
                "total_farmers": FarmerProfile.objects.count(),
                "total_farms": Farm.objects.count(),
                "total_schemes": GovernmentScheme.objects.count(),
                "active_schemes": GovernmentScheme.objects.filter(is_active=True).count(),
                "total_applications": app_counts["total"] or 0,
                "pending_applications": pending_count,
                "approved_applications": (app_counts["approved"] or 0) + (app_counts["disbursed"] or 0),
                "disbursed_applications": app_counts["disbursed"] or 0,
                "rejected_applications": app_counts["rejected"] or 0,
                "recent_farmers": recent_farmers,
            },
            status=status.HTTP_200_OK,
        )
