from decimal import Decimal

from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from farmers.models import FarmerProfile
from .models import User


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "username",
            "full_name",
            "role",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "email", "role", "is_active", "created_at", "updated_at"]


class RegisterSerializer(serializers.Serializer):
    """Registers a new farmer user along with their FarmerProfile."""

    email = serializers.EmailField()
    username = serializers.CharField(max_length=150, required=False, allow_blank=True)
    full_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, min_length=4)
    confirm_password = serializers.CharField(write_only=True, min_length=4)

    # Optional initial profile fields
    phone = serializers.CharField(max_length=20, required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")
    state = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    district = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    total_land_acres = serializers.DecimalField(
        max_digits=8, decimal_places=2, required=False, default=Decimal("0.00")
    )
    farmer_category = serializers.ChoiceField(
        choices=FarmerProfile.FarmerCategory.choices,
        required=False,
        default=FarmerProfile.FarmerCategory.SMALL,
    )
    primary_crops = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["password"])

        username = (attrs.get("username") or "").strip()
        if not username:
            base = attrs["email"].split("@")[0][:120]
            candidate = base
            counter = 1
            while User.objects.filter(username__iexact=candidate).exists():
                candidate = f"{base}{counter}"
                counter += 1
            attrs["username"] = candidate
        elif User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError({"username": "This username is already taken."})

        if attrs.get("total_land_acres") is not None and attrs["total_land_acres"] < 0:
            raise serializers.ValidationError({"total_land_acres": "Land area cannot be negative."})
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        user = User.objects.create_user(
            email=validated_data["email"],
            username=validated_data["username"],
            full_name=validated_data["full_name"].strip(),
            password=validated_data["password"],
            role=User.Role.FARMER,
        )
        FarmerProfile.objects.create(
            user=user,
            phone=validated_data.get("phone", "").strip(),
            address=validated_data.get("address", "").strip(),
            state=validated_data.get("state", "").strip(),
            district=validated_data.get("district", "").strip(),
            total_land_acres=validated_data.get("total_land_acres", Decimal("0.00")),
            farmer_category=validated_data.get(
                "farmer_category", FarmerProfile.FarmerCategory.SMALL
            ),
            primary_crops=validated_data.get("primary_crops", "").strip(),
        )
        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        email = attrs["email"].strip().lower()
        password = attrs["password"]
        user = authenticate(username=email, password=password)
        if not user:
            raise serializers.ValidationError("Invalid email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is disabled.")

        refresh = RefreshToken.for_user(user)
        return {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": UserSerializer(user).data,
        }


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=4)
    confirm_password = serializers.CharField(write_only=True, min_length=4)

    def validate_current_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "New passwords do not match."})
        validate_password(attrs["new_password"], self.context["request"].user)
        return attrs
