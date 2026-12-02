from django.urls import path

from .views import AdminPlatformStatsView, FarmerFinancialReportView

urlpatterns = [
    path("summary/", FarmerFinancialReportView.as_view(), name="reports-summary"),
    path("admin-overview/", AdminPlatformStatsView.as_view(), name="reports-admin-overview"),
]
