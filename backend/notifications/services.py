from datetime import timedelta
from django.utils import timezone

from loans.models import Loan
from loans.services import recalculate_loan_state
from subsidies.models import GovernmentScheme
from .models import Notification


def sync_farmer_notifications(farmer_profile) -> int:
    """
    Generate idempotent in-app notifications for:
    - Overdue loan installments
    - Upcoming loan installments due within 7 days
    - Active government schemes closing within 14 days
    Returns the number of newly created notifications.
    """
    today = timezone.localdate()
    created_count = 0
    user = farmer_profile.user

    # 1. Loan due and overdue checks
    active_loans = Loan.objects.filter(farmer=farmer_profile).exclude(
        status=Loan.Status.COMPLETED
    )
    for loan in active_loans:
        # Refresh status against today's date
        recalculate_loan_state(loan)
        if loan.status == Loan.Status.COMPLETED or not loan.next_due_date:
            continue

        due_str = loan.next_due_date.isoformat()
        if loan.next_due_date < today:
            key = f"loan-overdue-{loan.id}-{due_str}"
            _, created = Notification.objects.get_or_create(
                user=user,
                alert_key=key,
                defaults={
                    "notification_type": Notification.NotificationType.LOAN_OVERDUE,
                    "title": f"Overdue Loan Payment: {loan.lender_name}",
                    "message": (
                        f"Your installment of ₹{loan.installment_amount} for {loan.lender_name} "
                        f"was due on {due_str}. Outstanding balance: ₹{loan.outstanding_balance}."
                    ),
                    "related_model": "Loan",
                    "related_id": loan.id,
                },
            )
            if created:
                created_count += 1
        elif loan.next_due_date <= today + timedelta(days=7):
            key = f"loan-due-{loan.id}-{due_str}"
            _, created = Notification.objects.get_or_create(
                user=user,
                alert_key=key,
                defaults={
                    "notification_type": Notification.NotificationType.LOAN_DUE,
                    "title": f"Upcoming Loan Installment: {loan.lender_name}",
                    "message": (
                        f"Installment of ₹{loan.installment_amount} for {loan.lender_name} "
                        f"is due on {due_str}."
                    ),
                    "related_model": "Loan",
                    "related_id": loan.id,
                },
            )
            if created:
                created_count += 1

    # 2. Subsidy closing within 14 days
    closing_soon = GovernmentScheme.objects.filter(
        is_active=True,
        open_date__lte=today,
        close_date__gte=today,
        close_date__lte=today + timedelta(days=14),
    )
    for scheme in closing_soon:
        key = f"subsidy-closing-{scheme.id}-{scheme.close_date.isoformat()}"
        _, created = Notification.objects.get_or_create(
            user=user,
            alert_key=key,
            defaults={
                "notification_type": Notification.NotificationType.SUBSIDY_DEADLINE,
                "title": f"Subsidy Closing Soon: {scheme.name}",
                "message": (
                    f"Applications for {scheme.name} ({scheme.scheme_code}) close on "
                    f"{scheme.close_date.isoformat()}. Max benefit: ₹{scheme.max_benefit_amount}."
                ),
                "related_model": "GovernmentScheme",
                "related_id": scheme.id,
            },
        )
        if created:
            created_count += 1

    return created_count
