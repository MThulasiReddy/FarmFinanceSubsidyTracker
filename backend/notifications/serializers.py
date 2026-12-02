from rest_framework import serializers

from .models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    type_label = serializers.CharField(source="get_notification_type_display", read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "notification_type",
            "type_label",
            "title",
            "message",
            "is_read",
            "related_model",
            "related_id",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "notification_type",
            "type_label",
            "title",
            "message",
            "related_model",
            "related_id",
            "created_at",
        ]


class AdminSendNotificationSerializer(serializers.Serializer):
    """Allows administrators to send a general notice to a specific farmer or all farmers."""

    user_id = serializers.IntegerField(required=False, allow_null=True)
    title = serializers.CharField(max_length=180)
    message = serializers.CharField()
