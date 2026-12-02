from django.db.models import Sum
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.permissions import IsFarmerRole
from farmers.models import FarmerProfile
from .models import Loan, LoanRepayment
from .serializers import LoanRepaymentSerializer, LoanSerializer
from .services import recalculate_loan_state


class LoanViewSet(viewsets.ModelViewSet):
    """CRUD and summary endpoints for agricultural loans isolated to the authenticated farmer."""

    serializer_class = LoanSerializer
    permission_classes = [IsFarmerRole]

    def get_queryset(self):
        qs = Loan.objects.select_related("farm").filter(farmer__user=self.request.user)
        status_filter = self.request.query_params.get("status")
        if status_filter:
            qs = qs.filter(status=status_filter)
        return qs

    def perform_create(self, serializer):
        profile, _ = FarmerProfile.objects.get_or_create(user=self.request.user)
        loan = serializer.save(farmer=profile)
        recalculate_loan_state(loan)

    def perform_update(self, serializer):
        loan = serializer.save()
        recalculate_loan_state(loan)

    @action(detail=False, methods=["get"], url_path="summary")
    def summary(self, request):
        qs = self.get_queryset()
        agg = qs.aggregate(
            total_principal=Sum("principal_amount"),
            total_repaid=Sum("total_repaid"),
            total_outstanding=Sum("outstanding_balance"),
        )
        return Response(
            {
                "total_loans": qs.count(),
                "active_loans": qs.filter(status=Loan.Status.ACTIVE).count(),
                "overdue_loans": qs.filter(status=Loan.Status.OVERDUE).count(),
                "completed_loans": qs.filter(status=Loan.Status.COMPLETED).count(),
                "total_principal": float(agg["total_principal"] or 0),
                "total_repaid": float(agg["total_repaid"] or 0),
                "total_outstanding": float(agg["total_outstanding"] or 0),
            },
            status=status.HTTP_200_OK,
        )


class LoanRepaymentViewSet(viewsets.ModelViewSet):
    """CRUD endpoints for loan repayments that automatically update parent loan balances."""

    serializer_class = LoanRepaymentSerializer
    permission_classes = [IsFarmerRole]

    def get_queryset(self):
        qs = LoanRepayment.objects.select_related("loan").filter(
            loan__farmer__user=self.request.user
        )
        loan_id = self.request.query_params.get("loan")
        if loan_id:
            qs = qs.filter(loan_id=loan_id)
        return qs

    def perform_create(self, serializer):
        repayment = serializer.save()
        recalculate_loan_state(repayment.loan)

    def perform_update(self, serializer):
        repayment = serializer.save()
        recalculate_loan_state(repayment.loan)

    def perform_destroy(self, instance):
        loan = instance.loan
        instance.delete()
        recalculate_loan_state(loan)
