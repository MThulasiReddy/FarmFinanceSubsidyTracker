from rest_framework import serializers

from .models import Transaction


class TransactionSerializer(serializers.ModelSerializer):
    farm_name = serializers.CharField(source="farm.name", read_only=True, default=None)
    crop_name = serializers.CharField(source="crop.name", read_only=True, default=None)
    category_label = serializers.CharField(source="get_category_display", read_only=True)

    class Meta:
        model = Transaction
        fields = [
            "id",
            "farm",
            "farm_name",
            "crop",
            "crop_name",
            "transaction_type",
            "category",
            "category_label",
            "amount",
            "transaction_date",
            "description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Amount must be greater than zero.")
        return value

    def validate_farm(self, farm):
        request = self.context.get("request")
        if farm and request and farm.farmer.user_id != request.user.id:
            raise serializers.ValidationError("You can only link transactions to your own farms.")
        return farm

    def validate_crop(self, crop):
        request = self.context.get("request")
        if crop and request and crop.farm.farmer.user_id != request.user.id:
            raise serializers.ValidationError("You can only link transactions to your own crops.")
        return crop

    def validate(self, attrs):
        tx_type = attrs.get("transaction_type") or getattr(self.instance, "transaction_type", None)
        category = attrs.get("category") or getattr(self.instance, "category", None)
        farm = attrs.get("farm", getattr(self.instance, "farm", None))
        crop = attrs.get("crop", getattr(self.instance, "crop", None))

        if tx_type == Transaction.TransactionType.INCOME and category not in Transaction.INCOME_CATEGORIES:
            raise serializers.ValidationError(
                {"category": "Selected category is not valid for an income transaction."}
            )
        if tx_type == Transaction.TransactionType.EXPENSE and category not in Transaction.EXPENSE_CATEGORIES:
            raise serializers.ValidationError(
                {"category": "Selected category is not valid for an expense transaction."}
            )

        if crop and farm and crop.farm_id != farm.id:
            raise serializers.ValidationError(
                {"crop": "Selected crop does not belong to the selected farm."}
            )
        if crop and not farm:
            attrs["farm"] = crop.farm
        return attrs
