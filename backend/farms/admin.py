from django.contrib import admin

from .models import Farm


@admin.register(Farm)
class FarmAdmin(admin.ModelAdmin):
    list_display = ("name", "farmer", "location", "area_acres", "soil_type")
    search_fields = ("name", "location", "farmer__user__full_name")
