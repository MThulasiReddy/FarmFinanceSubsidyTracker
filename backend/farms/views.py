from rest_framework import viewsets

from accounts.permissions import IsFarmerRole
from farmers.models import FarmerProfile
from .models import Farm
from .serializers import FarmSerializer


class FarmViewSet(viewsets.ModelViewSet):
    """CRUD endpoints for farms strictly isolated to the authenticated farmer."""

    serializer_class = FarmSerializer
    permission_classes = [IsFarmerRole]

    def get_queryset(self):
        return Farm.objects.filter(farmer__user=self.request.user)

    def perform_create(self, serializer):
        profile, _ = FarmerProfile.objects.get_or_create(user=self.request.user)
        serializer.save(farmer=profile)
