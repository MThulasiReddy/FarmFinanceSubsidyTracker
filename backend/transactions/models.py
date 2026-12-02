from django.db import models

from crops.models import Crop
from farmers.models import FarmerProfile
from farms.models import Farm


class Transaction(models.Model):
    """Unified income and expense ledger for a farmer."""

    class TransactionType(models.TextChoices):
        INCOME = "income", "Income"
        EXPENSE = "expense", "Expense"

    class Category(models.TextChoices):
        # Expense categories
        SEEDS = "seeds", "Seeds"
        FERTILIZERS = "fertilizers", "Fertilizers"
        PESTICIDES = "pesticides", "Pesticides"
        LABOUR = "labour", "Labour"
        IRRIGATION = "irrigation", "Irrigation"
        EQUIPMENT = "equipment", "Equipment"
        TRANSPORTATION = "transportation", "Transportation"
        OTHER_EXPENSE = "other", "Other"
        # Income categories
        CROP_SALES = "crop_sales", "Crop sales"
        GOVERNMENT_BENEFITS = "government_benefits", "Government benefits"
        OTHER_INCOME = "other_farm_income", "Other farm income"

    INCOME_CATEGORIES = {
        Category.CROP_SALES,
        Category.GOVERNMENT_BENEFITS,
        Category.OTHER_INCOME,
    }
    EXPENSE_CATEGORIES = {
        Category.SEEDS,
        Category.FERTILIZERS,
        Category.PESTICIDES,
        Category.LABOUR,
        Category.IRRIGATION,
        Category.EQUIPMENT,
        Category.TRANSPORTATION,
        Category.OTHER_EXPENSE,
    }

    farmer = models.ForeignKey(
        FarmerProfile,
        on_delete=models.CASCADE,
        related_name="transactions",
        db_index=True,
    )
    farm = models.ForeignKey(
        Farm,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="transactions",
        db_index=True,
    )
    crop = models.ForeignKey(
        Crop,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="transactions",
        db_index=True,
    )
    transaction_type = models.CharField(
        max_length=10,
        choices=TransactionType.choices,
        db_index=True,
    )
    category = models.CharField(
        max_length=30,
        choices=Category.choices,
        db_index=True,
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction_date = models.DateField(db_index=True)
    description = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-transaction_date", "-created_at"]
        indexes = [
            models.Index(fields=["farmer", "transaction_date"]),
            models.Index(fields=["farmer", "transaction_type"]),
        ]

    def __str__(self):
        return f"{self.transaction_type.upper()} ₹{self.amount} ({self.get_category_display()})"
