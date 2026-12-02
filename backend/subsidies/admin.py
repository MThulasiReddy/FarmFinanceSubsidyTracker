from django.contrib import admin

from .models import GovernmentScheme, SubsidyApplication


@admin.register(GovernmentScheme)
class GovernmentSchemeAdmin(admin.ModelAdmin):
    list_display = ("name", "scheme_code", "max_benefit_amount", "open_date", "close_date", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "scheme_code")


@admin.register(SubsidyApplication)
class SubsidyApplicationAdmin(admin.ModelAdmin):
    list_display = ("farmer", "scheme", "status", "requested_amount", "approved_amount", "applied_at")
    list_filter = ("status",)
