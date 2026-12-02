from django.contrib import admin

from .models import FarmerProfile


@admin.register(FarmerProfile)
class FarmerProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "state", "district", "total_land_acres", "farmer_category")
    search_fields = ("user__full_name", "user__email", "state", "district")
