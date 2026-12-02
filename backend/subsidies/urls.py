from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import GovernmentSchemeViewSet

router = DefaultRouter()
router.register("", GovernmentSchemeViewSet, basename="subsidies")

urlpatterns = [
    path("", include(router.urls)),
]
