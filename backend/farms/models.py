from django.db import models

from farmers.models import FarmerProfile


class Farm(models.Model):
    """Represents an agricultural plot owned by a farmer."""

    class SoilType(models.TextChoices):
        ALLUVIAL = "alluvial", "Alluvial"
        BLACK = "black", "Black (Regur)"
        RED = "red", "Red"
        LATERITE = "laterite", "Laterite"
        LOAMY = "loamy", "Loamy"
        SANDY = "sandy", "Sandy"
        CLAY = "clay", "Clay"
        OTHER = "other", "Other"

    farmer = models.ForeignKey(
        FarmerProfile,
        on_delete=models.CASCADE,
        related_name="farms",
        db_index=True,
    )
    name = models.CharField(max_length=120)
    location = models.CharField(max_length=200)
    area_acres = models.DecimalField(max_digits=8, decimal_places=2)
    soil_type = models.CharField(
        max_length=20,
        choices=SoilType.choices,
        default=SoilType.LOAMY,
    )
    irrigation_source = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = ("farmer", "name")

    def __str__(self):
        return f"{self.name} ({self.area_acres} acres)"
