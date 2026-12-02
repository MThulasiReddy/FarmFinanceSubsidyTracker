from django.db import models

from farms.models import Farm


class Crop(models.Model):
    """Represents a crop cultivated on a specific farm."""

    class Season(models.TextChoices):
        KHARIF = "kharif", "Kharif"
        RABI = "rabi", "Rabi"
        ZAID = "zaid", "Zaid"
        PERENNIAL = "perennial", "Perennial"

    class Unit(models.TextChoices):
        KG = "kg", "Kilograms (kg)"
        QUINTAL = "quintal", "Quintals"
        TON = "ton", "Metric Tons"

    farm = models.ForeignKey(
        Farm,
        on_delete=models.CASCADE,
        related_name="crops",
        db_index=True,
    )
    name = models.CharField(max_length=120, db_index=True)
    season = models.CharField(
        max_length=20,
        choices=Season.choices,
        default=Season.KHARIF,
    )
    sowing_date = models.DateField(db_index=True)
    expected_harvest_date = models.DateField()
    actual_harvest_date = models.DateField(null=True, blank=True)
    quantity_produced = models.DecimalField(
        max_digits=10, decimal_places=2, null=True, blank=True
    )
    measurement_unit = models.CharField(
        max_length=20,
        choices=Unit.choices,
        default=Unit.QUINTAL,
    )
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-sowing_date", "-created_at"]

    def __str__(self):
        return f"{self.name} — {self.farm.name}"
