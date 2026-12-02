from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsFarmerRole
from farmers.models import FarmerProfile
from .models import AIConversationHistory
from .serializers import AIChatRequestSerializer, AIConversationHistorySerializer
from .services import (
    AIAdvisorError,
    AI_DISCLAIMER,
    answer_financial_question,
    build_sanitized_financial_context,
    generate_monthly_insights,
)


class AIInsightsView(APIView):
    """Generate a structured monthly AI financial briefing from the farmer's real records."""

    permission_classes = [IsFarmerRole]

    def get(self, request):
        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        try:
            result = generate_monthly_insights(profile)
            return Response(result, status=status.HTTP_200_OK)
        except AIAdvisorError as exc:
            # Always include computed Python financial summary so the UI still shows real metrics
            summary = build_sanitized_financial_context(profile)
            return Response(
                {
                    "detail": exc.message,
                    "code": exc.code,
                    "financial_summary": summary,
                    "disclaimer": AI_DISCLAIMER,
                },
                status=exc.status_code,
            )


class AIChatView(APIView):
    """Answer natural-language financial questions grounded in the farmer's PostgreSQL data."""

    permission_classes = [IsFarmerRole]

    def post(self, request):
        serializer = AIChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        question = serializer.validated_data["question"]

        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        recent = list(
            AIConversationHistory.objects.filter(farmer=profile)
            .order_by("-created_at")[:6]
            .values("role", "message")
        )
        recent.reverse()

        try:
            result = answer_financial_question(profile, question, recent)
        except AIAdvisorError as exc:
            return Response(
                {
                    "detail": exc.message,
                    "code": exc.code,
                    "disclaimer": AI_DISCLAIMER,
                },
                status=exc.status_code,
            )

        user_msg = AIConversationHistory.objects.create(
            farmer=profile,
            role=AIConversationHistory.Role.USER,
            message=question,
        )
        assistant_msg = AIConversationHistory.objects.create(
            farmer=profile,
            role=AIConversationHistory.Role.ASSISTANT,
            message=result["answer"],
            financial_context_snapshot=result["financial_summary"],
        )

        return Response(
            {
                "question_id": user_msg.id,
                "answer_id": assistant_msg.id,
                "answer": result["answer"],
                "financial_summary": result["financial_summary"],
                "disclaimer": result["disclaimer"],
            },
            status=status.HTTP_200_OK,
        )


class AIConversationHistoryView(APIView):
    """Retrieve or clear the authenticated farmer's AI chat history."""

    permission_classes = [IsFarmerRole]

    def get(self, request):
        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        messages = AIConversationHistory.objects.filter(farmer=profile).order_by("created_at")[:50]
        summary = build_sanitized_financial_context(profile)
        return Response(
            {
                "messages": AIConversationHistorySerializer(messages, many=True).data,
                "financial_summary": summary,
                "disclaimer": AI_DISCLAIMER,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request):
        profile, _ = FarmerProfile.objects.get_or_create(user=request.user)
        deleted, _ = AIConversationHistory.objects.filter(farmer=profile).delete()
        return Response({"deleted_count": deleted}, status=status.HTTP_200_OK)
