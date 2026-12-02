from decimal import Decimal
from django.utils import timezone
from rest_framework import serializers

from .models import GovernmentScheme, SubsidyApplication
from .services import evaluate_scheme_eligibility


class GovernmentSchemeSerializer(serializers.ModelSerializer):
    is_open = serializers.SerializerMethodField()
    eligibility = serializers.SerializerMethodField()

    class Meta:
        model = GovernmentScheme
        fields = [
            "id",
            "name",
            "scheme_code",
            "description",
            "eligibility_criteria",
            "target_states",
            "eligible_categories",
            "min_land_acres",
            "max_land_acres",
            "max_benefit_amount",
            "required_documents",
            "open_date",
            "close_date",
            "official_link",
            "is_active",
            "is_open",
            "eligibility",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_is_open(self, obj):
        today = timezone.localdate()
        return bool(obj.is_active and obj.open_date <= today <= obj.close_date)

    def get_eligibility(self, obj):
        request = self.context.get("request")
        if not request or not request.user.is_authenticated or not request.user.is_farmer:
            return None
        profile = getattr(request.user, "farmer_profile", None)
        if not profile:
            return None
        return evaluate_scheme_eligibility(obj, profile)

    def validate_max_benefit_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Maximum benefit amount must be greater than zero.")
        return value

    def validate(self, attrs):
        open_date = attrs.get("open_date") or getattr(self.instance, "open_date", None)
        close_date = attrs.get("close_date") or getattr(self.instance, "close_date", None)
        min_land = attrs.get("min_land_acres", getattr(self.instance, "min_land_acres", None))
        max_land = attrs.get("max_land_acres", getattr(self.instance, "max_land_acres", None))

        if open_date and close_date and close_date < open_date:
            raise serializers.ValidationError(
                {"close_date": "Closing date cannot be earlier than opening date."}
            )
        if min_land is not None and min_land < 0:
            raise serializers.ValidationError({"min_land_acres": "Minimum land cannot be negative."})
        if max_land is not None and max_land < 0:
            raise serializers.ValidationError({"max_land_acres": "Maximum land cannot be negative."})
        if min_land is not None and max_land is not None and max_land < min_land:
            raise serializers.ValidationError(
                {"max_land_acres": "Maximum land cannot be less than minimum land."}
            )
        return attrs


class SubsidyApplicationSerializer(serializers.ModelSerializer):
    scheme_name = serializers.CharField(source="scheme.name", read_only=True)
    scheme_code = serializers.CharField(source="scheme.scheme_code", read_only=True)
    max_benefit_amount = serializers.DecimalField(
        source="scheme.max_benefit_amount", max_digits=12, decimal_places=2, read_only=True
    )
    farm_name = serializers.CharField(source="farm.name", read_only=True, default=None)
    farmer_name = serializers.CharField(source="farmer.user.full_name", read_only=True)
    farmer_email = serializers.EmailField(source="farmer.user.email", read_only=True)
    farmer_state = serializers.CharField(source="farmer.state", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    reviewed_by_name = serializers.CharField(
        source="reviewed_by.full_name", read_only=True, default=None
    )

    class Meta:
        model = SubsidyApplication
        fields = [
            "id",
            "scheme",
            "scheme_name",
            "scheme_code",
            "max_benefit_amount",
            "farm",
            "farm_name",
            "farmer_name",
            "farmer_email",
            "farmer_state",
            "status",
            "status_label",
            "requested_amount",
            "approved_amount",
            "farmer_notes",
            "submitted_documents",
            "admin_remarks",
            "applied_at",
            "reviewed_at",
            "reviewed_by_name",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "approved_amount",
            "admin_remarks",
            "applied_at",
            "reviewed_at",
            "reviewed_by_name",
            "created_at",
            "updated_at",
        ]

    def validate_requested_amount(self, value):
        if value <= Decimal("0.00"):
            raise serializers.ValidationError("Requested amount must be greater than zero.")
        return value

    def validate_farm(self, farm):
        request = self.context.get("request")
        if farm and request and request.user.is_farmer and farm.farmer.user_id != request.user.id:
            raise serializers.ValidationError("You can only link your own farms.")
        return farm

    def validate(self, attrs):
        scheme = attrs.get("scheme") or getattr(self.instance, "scheme", None)
        requested_amount = attrs.get("requested_amount") or getattr(
            self.instance, "requested_amount", None
        )
        request = self.context.get("request")

        if scheme and not self.instance:
            today = timezone.localdate()
            if not scheme.is_active or today < scheme.open_date or today > scheme.close_date:
                raise serializers.ValidationError(
                    {"scheme": "Applications are not currently open for this scheme."}
                )
            if request and hasattr(request.user, "farmer_profile"):
                existing_open = SubsidyApplication.objects.filter(
                    farmer=request.user.farmer_profile,
                    scheme=scheme,
                    status__in=[
                        SubsidyApplication.Status.SUBMITTED,
                        SubsidyApplication.Status.UNDER_REVIEW,
                        SubsidyApplication.Status.APPROVED,
                    ],
                ).exists()
                if existing_open:
                    raise serializers.ValidationError(
                        {"scheme": "You already have an active application for this scheme."}
                    )

        if scheme and requested_amount and requested_amount > scheme.max_benefit_amount:
            raise serializers.ValidationError(
                {
                    "requested_amount": f"Requested amount cannot exceed the scheme maximum of ₹{scheme.max_benefit_amount}."
                }
            )
        return attrs


class SubsidyApplicationReviewSerializer(serializers.Serializer):
    """Administrator-only payload for reviewing and updating subsidy application status."""

    status = serializers.ChoiceField(choices=SubsidyApplication.Status.choices)
    approved_amount = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True
    )
    admin_remarks = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs):
        status_val = attrs["status"]
        approved_amt = attrs.get("approved_amount")
        application = self.context["application"]

        if status_val in (
            SubsidyApplication.Status.APPROVED,
            SubsidyApplication.Status.DISBURSED,
        ):
            if approved_amt is None:
                attrs["approved_amount"] = application.approved_amount or application.requested_amount
            elif approved_amt <= Decimal("0.00"):
                raise serializers.ValidationError(
                    {"approved_amount": "Approved amount must be greater than zero."}
                )
            elif approved_amt > application.scheme.max_benefit_amount:
                raise serializers.ValidationError(
                    {
                        "approved_amount": f"Cannot exceed scheme limit of ₹{application.scheme.max_benefit_amount}."
                    }
                )
        return attrs
