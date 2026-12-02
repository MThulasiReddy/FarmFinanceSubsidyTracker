from decimal import Decimal
from rest_framework import serializers

from .models import Loan, LoanRepayment
from .services import compute_total_payable


class LoanRepaymentSerializer(serializers.ModelSerializer):
    loan_lender = serializers.CharField(source="loan.lender_name", read_only=True)

    class Meta:
        model = LoanRepayment
        fields = [
            "id",
            "loan",
            "loan_lender",
            "amount",
            "payment_date",
            "payment_method",
            "reference_number",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Repayment amount must be greater than zero.")
        return value

    def validate_loan(self, loan):
        request = self.context.get("request")
        if request and loan.farmer.user_id != request.user.id:
            raise serializers.ValidationError("You can only record repayments for your own loans.")
        return loan

    def validate(self, attrs):
        loan = attrs.get("loan") or getattr(self.instance, "loan", None)
        amount = attrs.get("amount") or getattr(self.instance, "amount", None)
        if loan and amount:
            existing_credit = self.instance.amount if self.instance else Decimal("0.00")
            allowed_max = loan.outstanding_balance + existing_credit
            if allowed_max <= Decimal("0.00"):
                raise serializers.ValidationError("This loan is already fully repaid.")
            if amount > allowed_max + Decimal("0.01"):
                raise serializers.ValidationError(
                    {
                        "amount": f"Repayment exceeds remaining outstanding balance (₹{allowed_max:.2f})."
                    }
                )
        return attrs


class LoanSerializer(serializers.ModelSerializer):
    farm_name = serializers.CharField(source="farm.name", read_only=True, default=None)
    frequency_label = serializers.CharField(
        source="get_repayment_frequency_display", read_only=True
    )
    total_interest = serializers.SerializerMethodField()
    total_payable = serializers.SerializerMethodField()
    repayments_count = serializers.IntegerField(source="repayments.count", read_only=True)

    class Meta:
        model = Loan
        fields = [
            "id",
            "farm",
            "farm_name",
            "lender_name",
            "loan_purpose",
            "principal_amount",
            "interest_rate",
            "start_date",
            "due_date",
            "next_due_date",
            "repayment_frequency",
            "frequency_label",
            "installment_amount",
            "total_repaid",
            "outstanding_balance",
            "total_interest",
            "total_payable",
            "repayments_count",
            "status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "total_repaid",
            "outstanding_balance",
            "next_due_date",
            "status",
            "created_at",
            "updated_at",
        ]

    def get_total_interest(self, obj):
        interest, _ = compute_total_payable(obj)
        return float(interest)

    def get_total_payable(self, obj):
        _, total = compute_total_payable(obj)
        return float(total)

    def validate_principal_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Principal amount must be greater than zero.")
        return value

    def validate_interest_rate(self, value):
        if value < Decimal("0.00") or value > Decimal("100.00"):
            raise serializers.ValidationError("Interest rate must be between 0% and 100%.")
        return value

    def validate_farm(self, farm):
        request = self.context.get("request")
        if farm and request and farm.farmer.user_id != request.user.id:
            raise serializers.ValidationError("You can only link loans to your own farms.")
        return farm

    def validate(self, attrs):
        start_date = attrs.get("start_date") or getattr(self.instance, "start_date", None)
        due_date = attrs.get("due_date") or getattr(self.instance, "due_date", None)
        if start_date and due_date and due_date <= start_date:
            raise serializers.ValidationError(
                {"due_date": "Loan due date must be after the start date."}
            )
        installment = attrs.get("installment_amount")
        if installment is not None and installment < Decimal("0.00"):
            raise serializers.ValidationError(
                {"installment_amount": "Installment amount cannot be negative."}
            )
        return attrs
