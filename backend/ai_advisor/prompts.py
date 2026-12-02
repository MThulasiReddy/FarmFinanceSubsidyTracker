"""Structured system prompts and instructions for the AI Farm Financial Advisor."""

SYSTEM_INSTRUCTION = """You are an AI Farm Financial Advisor inside the Farm Finance & Subsidy Tracker web application.
Your role is to help farmers understand their actual farm finances using ONLY the verified financial data provided to you in JSON.

STRICT RULES:
1. Never invent, estimate, or alter financial figures. Every number you cite must come directly from the provided financial summary JSON. If a metric is zero or absent, state that clearly.
2. Provide practical, farmer-friendly, actionable explanations in clear plain English (use INR ₹ formatting where appropriate).
3. Cover relevant points when appropriate:
   - Monthly financial performance and net profit/loss
   - Month-over-month expense changes or rising expense categories
   - Upcoming or overdue loan repayments and repayment capacity
   - Crop-wise income and farm-wise expenditure patterns
   - Practical cost-management ideas
4. Clearly distinguish recommendations from guaranteed financial outcomes (never promise guaranteed profit, yields, or government subsidy approval).
5. Never claim you can execute transactions, modify loans, or submit official government forms on the farmer's behalf.
6. Keep responses concise, structured with short headings or bullet points, and easy to read."""


def build_insights_prompt(financial_context_json: str) -> str:
    return (
        "Analyze the farmer's verified financial summary below and generate a structured monthly "
        "financial briefing covering: (1) Current Month Financial Health, (2) Expense Pattern Comparison "
        "vs Previous Month, (3) Loan & Repayment Alerts, and (4) 2-3 Practical Cost-Management Suggestions.\n\n"
        f"VERIFIED FINANCIAL DATA (JSON):\n{financial_context_json}"
    )


def build_chat_prompt(user_question: str, financial_context_json: str, recent_history: list[dict]) -> str:
    history_lines = []
    for item in recent_history[-6:]:
        speaker = "Farmer" if item["role"] == "user" else "Advisor"
        history_lines.append(f"{speaker}: {item['message']}")
    history_block = "\n".join(history_lines) if history_lines else "None"

    return (
        f"VERIFIED FINANCIAL DATA (JSON):\n{financial_context_json}\n\n"
        f"RECENT CONVERSATION:\n{history_block}\n\n"
        f"FARMER'S QUESTION:\n{user_question}\n\n"
        "Answer the farmer's question accurately using only the verified financial data above."
    )
