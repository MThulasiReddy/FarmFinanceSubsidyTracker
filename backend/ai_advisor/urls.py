from django.urls import path

from .views import AIChatView, AIConversationHistoryView, AIInsightsView

urlpatterns = [
    path("insights/", AIInsightsView.as_view(), name="ai-insights"),
    path("chat/", AIChatView.as_view(), name="ai-chat"),
    path("history/", AIConversationHistoryView.as_view(), name="ai-history"),
]
