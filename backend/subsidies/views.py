from django.db.models import Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts.permissions import IsAdminRole, IsFarmerOrAdmin, IsFarmerRole
from farmers.models import FarmerProfile
from notifications.models import Notification
from .models import GovernmentScheme, SubsidyApplication
from .serializers import (
    GovernmentSchemeSerializer,
    SubsidyApplicationReviewSerializer,
    SubsidyApplicationSerializer,
)
from .services import evaluate_scheme_eligibility


class GovernmentSchemeViewSet(viewsets.ModelViewSet):
    """
    Government subsidy schemes:
    - Farmers and Admins can list/retrieve and check rule-based eligibility.
    - Only Administrators can create, edit, or delete schemes.
    """

    serializer_class = GovernmentSchemeSerializer

    def get_permissions(self):
        if self.action in ("create", "update", "partial_update", "destroy"):
            return [IsAdminRole()]
        return [permissions.IsAuthenticated()]

    def get_queryset(self):
        qs = GovernmentScheme.objects.all()
        if self.request.user.is_farmer:
            only_active = self.request.query_params.get("active", "true").lower()
            if only_active in ("true", "1"):
                qs = qs.filter(is_active=True)

        search = self.request.query_params.get("search", "").strip()
        state = self.request.query_params.get("state", "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(scheme_code__icontains=search)
                | Q(description__icontains=search)
            )
        if state:
            qs = qs.filter(Q(target_states__icontains=state) | Q(target_states=""))
        return qs

    @action(detail=True, methods=["get"], url_path="check-eligibility", permission_classes=[IsFarmerRole])
    def check_eligibility(self, request, pk=None):
        scheme = self.get_object()
        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        result = evaluate_scheme_eligibility(scheme, profile)
        return Response(
            {"scheme_id": scheme.id, "scheme_name": scheme.name, **result},
            status=status.HTTP_200_OK,
        )


class SubsidyApplicationViewSet(viewsets.ModelViewSet):
    """
    Subsidy application tracking:
    - Farmers can submit applications and view/withdraw only their own.
    - Admins can view all applications and update status via `/review/`.
    """

    serializer_class = SubsidyApplicationSerializer
    permission_classes = [IsFarmerOrAdmin]

    def get_queryset(self):
        qs = SubsidyApplication.objects.select_related(
            "scheme", "farm", "farmer__user", "reviewed_by"
        )
        if self.request.user.is_farmer:
            qs = qs.filter(farmer__user=self.request.user)
        status_filter = self.request.query_params.get("status")
        scheme_id = self.request.query_params.get("scheme")
        search = self.request.query_params.get("search", "").strip()

        if status_filter:
            qs = qs.filter(status=status_filter)
        if scheme_id:
            qs = qs.filter(scheme_id=scheme_id)
        if search:
            qs = qs.filter(
                Q(scheme__name__icontains=search)
                | Q(farmer__user__full_name__icontains=search)
                | Q(scheme__scheme_code__icontains=search)
            )
        return qs

    def perform_create(self, serializer):
        if not self.request.user.is_farmer:
            raise PermissionDenied("Only farmer accounts can submit subsidy applications.")
        profile, _ = FarmerProfile.objects.get_or_create(user=self.request.user)
        serializer.save(farmer=profile, status=SubsidyApplication.Status.SUBMITTED)

    def perform_destroy(self, instance):
        if self.request.user.is_farmer:
            if instance.farmer.user_id != self.request.user.id:
                raise PermissionDenied("You cannot delete another farmer's application.")
            if instance.status != SubsidyApplication.Status.SUBMITTED:
                raise PermissionDenied("Only pending submitted applications can be withdrawn.")
        instance.delete()

    @action(detail=True, methods=["patch", "post"], url_path="review", permission_classes=[IsAdminRole])
    def review(self, request, pk=None):
        application = self.get_object()
        serializer = SubsidyApplicationReviewSerializer(
            data=request.data, context={"application": application}
        )
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data["status"]
        approved_amount = serializer.validated_data.get("approved_amount")
        admin_remarks = serializer.validated_data.get("admin_remarks", "")

        application.status = new_status
        if approved_amount is not None:
            application.approved_amount = approved_amount
        elif new_status == SubsidyApplication.Status.REJECTED:
            application.approved_amount = None
        application.admin_remarks = admin_remarks
        application.reviewed_at = timezone.now()
        application.reviewed_by = request.user
        application.save()

        # Notify the farmer in-app about the status update
        Notification.objects.create(
            user=application.farmer.user,
            notification_type=Notification.NotificationType.APPLICATION_STATUS,
            title=f"Subsidy Application {application.get_status_display()}",
            message=(
                f"Your application for '{application.scheme.name}' is now "
                f"{application.get_status_display()}."
                + (f" Remarks: {admin_remarks}" if admin_remarks else "")
            ),
            related_model="SubsidyApplication",
            related_id=application.id,
        )

        return Response(
            SubsidyApplicationSerializer(application, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )
