from rest_framework import serializers

from .models import FarmerProfile


class FarmerProfileSerializer(serializers.ModelSerializer):
    user_id = serializers.IntegerField(source="user.id", read_only=True)
    full_name = serializers.CharField(source="user.full_name", required=False)
    email = serializers.EmailField(source="user.email", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    is_active = serializers.BooleanField(source="user.is_active", read_only=True)
    farms_count = serializers.IntegerField(source="farms.count", read_only=True)

    class Meta:
        model = FarmerProfile
        fields = [
            "id",
            "user_id",
            "email",
            "username",
            "full_name",
            "is_active",
            "phone",
            "address",
            "state",
            "district",
            "total_land_acres",
            "farmer_category",
            "primary_crops",
            "farms_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_total_land_acres(self, value):
        if value < 0:
            raise serializers.ValidationError("Total land area cannot be negative.")
        return value

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", None)
        if user_data and "full_name" in user_data:
            instance.user.full_name = user_data["full_name"].strip()
            instance.user.save(update_fields=["full_name", "updated_at"])
        return super().update(instance, validated_data)
