from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AdminFarmerViewSet, MyFarmerProfileView

router = DefaultRouter()
router.register("", AdminFarmerViewSet, basename="admin-farmers")

urlpatterns = [
    path("me/", MyFarmerProfileView.as_view(), name="farmer-profile-me"),
    path("", include(router.urls)),
]
