from django.db import models

from farmers.models import FarmerProfile


class AIConversationHistory(models.Model):
    """Stores farmer <-> AI advisor conversation turns for continuity."""

    class Role(models.TextChoices):
        USER = "user", "User"
        ASSISTANT = "assistant", "Assistant"

    farmer = models.ForeignKey(
        FarmerProfile,
        on_delete=models.CASCADE,
        related_name="ai_conversations",
        db_index=True,
    )
    role = models.CharField(max_length=15, choices=Role.choices)
    message = models.TextField()
    financial_context_snapshot = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["created_at"]

    def __str__(self):
        return f"{self.farmer.user.full_name} [{self.role}] @ {self.created_at:%Y-%m-%d %H:%M}"
