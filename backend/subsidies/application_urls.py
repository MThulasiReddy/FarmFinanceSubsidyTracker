from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import SubsidyApplicationViewSet

router = DefaultRouter()
router.register("", SubsidyApplicationViewSet, basename="subsidy-applications")

urlpatterns = [
    path("", include(router.urls)),
]
