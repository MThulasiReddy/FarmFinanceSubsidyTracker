from django.conf import settings
from django.db import models


class Notification(models.Model):
    """In-app notification for loan alerts, subsidy deadlines, and application updates."""

    class NotificationType(models.TextChoices):
        LOAN_DUE = "loan_due", "Upcoming Loan Repayment"
        LOAN_OVERDUE = "loan_overdue", "Overdue Loan Installment"
        SUBSIDY_DEADLINE = "subsidy_deadline", "Subsidy Closing Soon"
        APPLICATION_STATUS = "application_status", "Application Status Update"
        GENERAL = "general", "General Notice"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notifications",
        db_index=True,
    )
    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices,
        default=NotificationType.GENERAL,
        db_index=True,
    )
    title = models.CharField(max_length=180)
    message = models.TextField()
    is_read = models.BooleanField(default=False, db_index=True)
    related_model = models.CharField(max_length=60, blank=True)
    related_id = models.PositiveIntegerField(null=True, blank=True)
    alert_key = models.CharField(
        max_length=120,
        null=True,
        blank=True,
        help_text="Idempotency key to avoid duplicate automated alerts.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "alert_key"],
                condition=models.Q(alert_key__isnull=False),
                name="unique_user_alert_key",
            )
        ]

    def __str__(self):
        return f"[{self.notification_type}] {self.title} -> {self.user.email}"
