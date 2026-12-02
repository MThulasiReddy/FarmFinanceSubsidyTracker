from django.contrib import admin

from .models import Transaction


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ("farmer", "transaction_type", "category", "amount", "transaction_date", "farm")
    list_filter = ("transaction_type", "category", "transaction_date")
    search_fields = ("description", "farmer__user__full_name")
