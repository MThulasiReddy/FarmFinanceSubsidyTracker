from django.conf import settings
from django.db import models


class FarmerProfile(models.Model):
    """Profile and landholding details linked 1-to-1 with a farmer user account."""

    class FarmerCategory(models.TextChoices):
        MARGINAL = "marginal", "Marginal (< 2.5 acres)"
        SMALL = "small", "Small (2.5 - 5 acres)"
        SEMI_MEDIUM = "semi_medium", "Semi-Medium (5 - 10 acres)"
        MEDIUM = "medium", "Medium (10 - 25 acres)"
        LARGE = "large", "Large (> 25 acres)"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="farmer_profile",
    )
    phone = models.CharField(max_length=20, blank=True)
    address = models.TextField(blank=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    total_land_acres = models.DecimalField(max_digits=8, decimal_places=2, default=0)
    farmer_category = models.CharField(
        max_length=20,
        choices=FarmerCategory.choices,
        default=FarmerCategory.SMALL,
    )
    primary_crops = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user.full_name} ({self.district}, {self.state})"
