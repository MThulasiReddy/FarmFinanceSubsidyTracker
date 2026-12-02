from django.db.models import Q
from rest_framework import generics, viewsets

from accounts.permissions import IsAdminRole, IsFarmerRole
from .models import FarmerProfile
from .serializers import FarmerProfileSerializer


class MyFarmerProfileView(generics.RetrieveUpdateAPIView):
    """Allows the authenticated farmer to view and edit their own profile."""

    serializer_class = FarmerProfileSerializer
    permission_classes = [IsFarmerRole]

    def get_object(self):
        profile, _ = FarmerProfile.objects.get_or_create(user=self.request.user)
        return profile


class AdminFarmerViewSet(viewsets.ReadOnlyModelViewSet):
    """Allows administrators to inspect farmer records with search and state filtering."""

    serializer_class = FarmerProfileSerializer
    permission_classes = [IsAdminRole]

    def get_queryset(self):
        qs = FarmerProfile.objects.select_related("user").all()
        search = self.request.query_params.get("search", "").strip()
        state = self.request.query_params.get("state", "").strip()
        if search:
            qs = qs.filter(
                Q(user__full_name__icontains=search)
                | Q(user__email__icontains=search)
                | Q(district__icontains=search)
                | Q(phone__icontains=search)
            )
        if state:
            qs = qs.filter(state__iexact=state)
        return qs
