from rest_framework import serializers

from .models import AIConversationHistory


class AIChatRequestSerializer(serializers.Serializer):
    question = serializers.CharField(min_length=2, max_length=1000)

    def validate_question(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Please enter a question for the AI advisor.")
        return cleaned


class AIConversationHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = AIConversationHistory
        fields = ["id", "role", "message", "created_at"]
        read_only_fields = fields
