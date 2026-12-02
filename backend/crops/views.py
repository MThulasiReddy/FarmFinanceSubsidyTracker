from rest_framework import viewsets

from accounts.permissions import IsFarmerRole
from .models import Crop
from .serializers import CropSerializer


class CropViewSet(viewsets.ModelViewSet):
    """CRUD endpoints for crops owned by the authenticated farmer."""

    serializer_class = CropSerializer
    permission_classes = [IsFarmerRole]

    def get_queryset(self):
        qs = Crop.objects.select_related("farm").filter(
            farm__farmer__user=self.request.user
        )
        farm_id = self.request.query_params.get("farm")
        season = self.request.query_params.get("season")
        search = self.request.query_params.get("search", "").strip()
        if farm_id:
            qs = qs.filter(farm_id=farm_id)
        if season:
            qs = qs.filter(season=season)
        if search:
            qs = qs.filter(name__icontains=search)
        return qs
