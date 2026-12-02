from rest_framework import serializers

from .models import Farm


class FarmSerializer(serializers.ModelSerializer):
    crops_count = serializers.IntegerField(source="crops.count", read_only=True)

    class Meta:
        model = Farm
        fields = [
            "id",
            "name",
            "location",
            "area_acres",
            "soil_type",
            "irrigation_source",
            "crops_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate_area_acres(self, value):
        if value <= 0:
            raise serializers.ValidationError("Farm area must be greater than zero.")
        return value

    def validate_name(self, value):
        cleaned = value.strip()
        request = self.context.get("request")
        if request and hasattr(request.user, "farmer_profile"):
            qs = Farm.objects.filter(
                farmer=request.user.farmer_profile, name__iexact=cleaned
            )
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError("You already have a farm with this name.")
        return cleaned
