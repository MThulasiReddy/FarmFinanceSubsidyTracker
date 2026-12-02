"""Root URL configuration for Farm Finance & Subsidy Tracker API."""
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def health_check(_request):
    return JsonResponse({"status": "ok", "service": "farm-finance-tracker-api"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/health/", health_check, name="health-check"),
    path("api/auth/", include("accounts.urls")),
    path("api/farmers/", include("farmers.urls")),
    path("api/farms/", include("farms.urls")),
    path("api/crops/", include("crops.urls")),
    path("api/transactions/", include("transactions.urls")),
    path("api/loans/", include("loans.urls")),
    path("api/repayments/", include("loans.repayment_urls")),
    path("api/subsidies/", include("subsidies.urls")),
    path("api/subsidy-applications/", include("subsidies.application_urls")),
    path("api/notifications/", include("notifications.urls")),
    path("api/reports/", include("transactions.report_urls")),
    path("api/ai-advisor/", include("ai_advisor.urls")),
]
