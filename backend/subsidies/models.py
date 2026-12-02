from django.conf import settings
from django.db import models

from farmers.models import FarmerProfile
from farms.models import Farm


class GovernmentScheme(models.Model):
    """Government agricultural subsidy or support scheme managed internally."""

    name = models.CharField(max_length=200)
    scheme_code = models.CharField(max_length=50, unique=True)
    description = models.TextField()
    eligibility_criteria = models.TextField()
    target_states = models.CharField(
        max_length=255,
        blank=True,
        help_text="Comma-separated states (leave blank for All India).",
    )
    eligible_categories = models.CharField(
        max_length=150,
        blank=True,
        help_text="Comma-separated farmer categories e.g. marginal,small (blank for all).",
    )
    min_land_acres = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )
    max_land_acres = models.DecimalField(
        max_digits=8, decimal_places=2, null=True, blank=True
    )
    max_benefit_amount = models.DecimalField(max_digits=12, decimal_places=2)
    required_documents = models.TextField(
        help_text="Comma-separated or line-separated list of required documents."
    )
    open_date = models.DateField(db_index=True)
    close_date = models.DateField(db_index=True)
    official_link = models.URLField(blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_active", "close_date", "name"]

    def __str__(self):
        return f"{self.name} ({self.scheme_code})"


class SubsidyApplication(models.Model):
    """Internal tracking record for a farmer's subsidy application."""

    class Status(models.TextChoices):
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under Review"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        DISBURSED = "disbursed", "Disbursed"

    farmer = models.ForeignKey(
        FarmerProfile,
        on_delete=models.CASCADE,
        related_name="subsidy_applications",
        db_index=True,
    )
    scheme = models.ForeignKey(
        GovernmentScheme,
        on_delete=models.CASCADE,
        related_name="applications",
        db_index=True,
    )
    farm = models.ForeignKey(
        Farm,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="subsidy_applications",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.SUBMITTED,
        db_index=True,
    )
    requested_amount = models.DecimalField(max_digits=12, decimal_places=2)
    approved_amount = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    farmer_notes = models.TextField(blank=True)
    submitted_documents = models.TextField(
        blank=True, help_text="Documents declared/attached by the farmer."
    )
    admin_remarks = models.TextField(blank=True)
    applied_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_subsidy_applications",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-applied_at"]

    def __str__(self):
        return f"{self.farmer.user.full_name} -> {self.scheme.scheme_code} [{self.status}]"
