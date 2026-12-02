from django.contrib import admin

from .models import AIConversationHistory


@admin.register(AIConversationHistory)
class AIConversationHistoryAdmin(admin.ModelAdmin):
    list_display = ("farmer", "role", "created_at")
    list_filter = ("role",)
