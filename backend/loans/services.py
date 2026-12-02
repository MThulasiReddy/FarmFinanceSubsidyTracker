import calendar
from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Sum
from django.utils import timezone

from .models import Loan


FREQUENCY_MONTHS = {
    Loan.Frequency.MONTHLY: 1,
    Loan.Frequency.QUARTERLY: 3,
    Loan.Frequency.HALF_YEARLY: 6,
    Loan.Frequency.YEARLY: 12,
}


def _add_months(source_date: date, months: int) -> date:
    month = source_date.month - 1 + months
    year = source_date.year + month // 12
    month = month % 12 + 1
    day = min(source_date.day, calendar.monthrange(year, month)[1])
    return date(year, month, day)


def compute_total_payable(loan: Loan) -> tuple[Decimal, Decimal]:
    """
    Calculate total simple interest and total payable amount over the loan tenure.
    Assumption: Simple annual interest pro-rated by actual tenure days / 365.
    """
    tenure_days = max(1, (loan.due_date - loan.start_date).days)
    interest = (
        loan.principal_amount
        * (loan.interest_rate / Decimal("100"))
        * Decimal(tenure_days)
        / Decimal("365")
    ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return interest, (loan.principal_amount + interest)


def estimate_periods(loan: Loan) -> int:
    if loan.repayment_frequency == Loan.Frequency.LUMP_SUM:
        return 1
    tenure_days = max(1, (loan.due_date - loan.start_date).days)
    step_months = FREQUENCY_MONTHS.get(loan.repayment_frequency, 1)
    approx_days = step_months * 30
    return max(1, round(tenure_days / approx_days))


def recalculate_loan_state(loan: Loan, save: bool = True) -> Loan:
    """Recompute installment_amount (if unset), total_repaid, outstanding_balance, next_due_date, and status."""
    _, total_payable = compute_total_payable(loan)
    periods = estimate_periods(loan)

    if not loan.installment_amount or loan.installment_amount <= Decimal("0.00"):
        loan.installment_amount = (total_payable / Decimal(periods)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )

    repaid_agg = loan.repayments.aggregate(total=Sum("amount"))["total"]
    total_repaid = repaid_agg if repaid_agg is not None else Decimal("0.00")
    outstanding = max(Decimal("0.00"), total_payable - total_repaid)

    loan.total_repaid = total_repaid
    loan.outstanding_balance = outstanding

    today = timezone.localdate()
    if outstanding <= Decimal("0.00"):
        loan.status = Loan.Status.COMPLETED
        loan.next_due_date = None
    else:
        if loan.repayment_frequency == Loan.Frequency.LUMP_SUM:
            next_due = loan.due_date
        else:
            step_months = FREQUENCY_MONTHS.get(loan.repayment_frequency, 1)
            paid_periods = (
                int(total_repaid // loan.installment_amount)
                if loan.installment_amount > Decimal("0.00")
                else 0
            )
            candidate_due = _add_months(loan.start_date, step_months * (paid_periods + 1))
            next_due = min(candidate_due, loan.due_date)

        loan.next_due_date = next_due
        if today > loan.due_date or (next_due and today > next_due):
            loan.status = Loan.Status.OVERDUE
        else:
            loan.status = Loan.Status.ACTIVE

    if save:
        loan.save(
            update_fields=[
                "installment_amount",
                "total_repaid",
                "outstanding_balance",
                "next_due_date",
                "status",
                "updated_at",
            ]
        )
    return loan
