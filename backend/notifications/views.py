from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from accounts.models import User
from accounts.permissions import IsAdminRole
from farmers.models import FarmerProfile
from .models import Notification
from .serializers import AdminSendNotificationSerializer, NotificationSerializer
from .services import sync_farmer_notifications


class NotificationViewSet(viewsets.ReadOnlyModelViewSet):
    """In-app notifications scoped to the authenticated user."""

    serializer_class = NotificationSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(user=self.request.user)

    def list(self, request, *args, **kwargs):
        if request.user.is_farmer:
            profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
            sync_farmer_notifications(profile)
        return super().list(request, *args, **kwargs)

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        if request.user.is_farmer:
            profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
            sync_farmer_notifications(profile)
        count = self.get_queryset().filter(is_read=False).count()
        return Response({"unread_count": count}, status=status.HTTP_200_OK)

    @action(detail=True, methods=["patch", "post"], url_path="mark-read")
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        if not notification.is_read:
            notification.is_read = True
            notification.save(update_fields=["is_read", "updated_at"])
        return Response(NotificationSerializer(notification).data, status=status.HTTP_200_OK)

    @action(detail=False, methods=["post"], url_path="mark-all-read")
    def mark_all_read(self, request):
        updated = self.get_queryset().filter(is_read=False).update(is_read=True)
        return Response({"marked_read": updated}, status=status.HTTP_200_OK)

    @action(detail=False, methods=["post"], url_path="send", permission_classes=[IsAdminRole])
    def send_notice(self, request):
        serializer = AdminSendNotificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user_id = serializer.validated_data.get("user_id")
        title = serializer.validated_data["title"].strip()
        message = serializer.validated_data["message"].strip()

        if user_id:
            target_users = User.objects.filter(id=user_id, role=User.Role.FARMER, is_active=True)
            if not target_users.exists():
                return Response(
                    {"detail": "Target farmer account not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )
        else:
            target_users = User.objects.filter(role=User.Role.FARMER, is_active=True)

        notifications = [
            Notification(
                user=target,
                notification_type=Notification.NotificationType.GENERAL,
                title=title,
                message=message,
            )
            for target in target_users
        ]
        Notification.objects.bulk_create(notifications)
        return Response(
            {"sent_count": len(notifications)}, status=status.HTTP_201_CREATED
        )
