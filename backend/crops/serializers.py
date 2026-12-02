from rest_framework import serializers

from farms.models import Farm
from .models import Crop


class CropSerializer(serializers.ModelSerializer):
    farm_name = serializers.CharField(source="farm.name", read_only=True)
    status = serializers.SerializerMethodField()

    class Meta:
        model = Crop
        fields = [
            "id",
            "farm",
            "farm_name",
            "name",
            "season",
            "sowing_date",
            "expected_harvest_date",
            "actual_harvest_date",
            "quantity_produced",
            "measurement_unit",
            "notes",
            "status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_status(self, obj):
        return "Harvested" if obj.actual_harvest_date else "Growing"

    def validate_farm(self, farm):
        request = self.context.get("request")
        if request and farm.farmer.user_id != request.user.id:
            raise serializers.ValidationError("You can only add crops to your own farms.")
        return farm

    def validate_quantity_produced(self, value):
        if value is not None and value < 0:
            raise serializers.ValidationError("Quantity produced cannot be negative.")
        return value

    def validate(self, attrs):
        sowing = attrs.get("sowing_date") or getattr(self.instance, "sowing_date", None)
        expected = attrs.get("expected_harvest_date") or getattr(
            self.instance, "expected_harvest_date", None
        )
        actual = attrs.get("actual_harvest_date")
        if actual is None and "actual_harvest_date" not in attrs and self.instance:
            actual = self.instance.actual_harvest_date

        if sowing and expected and expected < sowing:
            raise serializers.ValidationError(
                {"expected_harvest_date": "Expected harvest date cannot be before sowing date."}
            )
        if sowing and actual and actual < sowing:
            raise serializers.ValidationError(
                {"actual_harvest_date": "Actual harvest date cannot be before sowing date."}
            )
        return attrs
