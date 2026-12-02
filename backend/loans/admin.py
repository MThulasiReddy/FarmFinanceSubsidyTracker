from django.contrib import admin

from .models import Loan, LoanRepayment


@admin.register(Loan)
class LoanAdmin(admin.ModelAdmin):
    list_display = ("lender_name", "farmer", "principal_amount", "outstanding_balance", "status", "next_due_date")
    list_filter = ("status", "repayment_frequency")


@admin.register(LoanRepayment)
class LoanRepaymentAdmin(admin.ModelAdmin):
    list_display = ("loan", "amount", "payment_date", "payment_method")
