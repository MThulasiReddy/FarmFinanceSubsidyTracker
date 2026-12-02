from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CropViewSet

router = DefaultRouter()
router.register("", CropViewSet, basename="crops")

urlpatterns = [
    path("", include(router.urls)),
]
