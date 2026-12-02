import json
import logging
from decimal import Decimal

from django.conf import settings
from django.db.models import Sum
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from crops.models import Crop
from loans.models import Loan, LoanRepayment
from subsidies.models import SubsidyApplication
from transactions.services import compute_farmer_financial_summary
from .prompts import SYSTEM_INSTRUCTION, build_chat_prompt, build_insights_prompt

logger = logging.getLogger(__name__)

AI_DISCLAIMER = (
    "Advisory Notice: These insights are generated from your recorded Farm Finance data "
    "for informational guidance only and do not guarantee future financial outcomes or subsidy approvals."
)


class AIAdvisorError(Exception):
    """Domain error raised when Gemini AI is unconfigured, rate-limited, or returns invalid output."""

    def __init__(self, message: str, status_code: int = 503, code: str = "ai_unavailable"):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code


def _json_default(value):
    if isinstance(value, Decimal):
        return float(value)
    return str(value)


def build_sanitized_financial_context(farmer_profile) -> dict:
    """
    Assemble a strictly sanitized, non-PII financial context computed in Python
    directly from PostgreSQL records. Never includes passwords, tokens, email, or phone.
    """
    financials = compute_farmer_financial_summary(farmer_profile)

    loans_qs = Loan.objects.filter(farmer=farmer_profile)
    outstanding_total = loans_qs.aggregate(total=Sum("outstanding_balance"))["total"] or Decimal("0.00")

    upcoming_repayments = [
        {
            "lender": loan.lender_name,
            "purpose": loan.loan_purpose or "Agricultural loan",
            "repayment_frequency": loan.get_repayment_frequency_display(),
            "installment_amount": float(loan.installment_amount or 0),
            "outstanding_balance": float(loan.outstanding_balance),
            "next_due_date": loan.next_due_date.isoformat() if loan.next_due_date else None,
            "status": loan.status,
        }
        for loan in loans_qs.exclude(status=Loan.Status.COMPLETED).order_by("next_due_date")[:6]
    ]

    recent_repayment_history = [
        {
            "lender": rep.loan.lender_name,
            "amount": float(rep.amount),
            "payment_date": rep.payment_date.isoformat(),
            "method": rep.get_payment_method_display(),
        }
        for rep in LoanRepayment.objects.select_related("loan")
        .filter(loan__farmer=farmer_profile)
        .order_by("-payment_date")[:6]
    ]

    subsidies_received = (
        SubsidyApplication.objects.filter(
            farmer=farmer_profile, status=SubsidyApplication.Status.DISBURSED
        ).aggregate(total=Sum("approved_amount"))["total"]
        or Decimal("0.00")
    )
    active_applications_count = SubsidyApplication.objects.filter(
        farmer=farmer_profile,
        status__in=[
            SubsidyApplication.Status.SUBMITTED,
            SubsidyApplication.Status.UNDER_REVIEW,
            SubsidyApplication.Status.APPROVED,
        ],
    ).count()

    crops_planted = [
        {
            "crop_name": c.name,
            "farm_name": c.farm.name,
            "season": c.get_season_display(),
            "sowing_date": c.sowing_date.isoformat(),
            "expected_harvest_date": c.expected_harvest_date.isoformat(),
            "status": "Harvested" if c.actual_harvest_date else "Growing",
            "quantity_produced": (
                f"{c.quantity_produced} {c.measurement_unit}" if c.quantity_produced else None
            ),
        }
        for c in Crop.objects.select_related("farm").filter(farm__farmer=farmer_profile)[:15]
    ]

    return {
        "currency": "INR",
        "farmer_context": {
            "state": farmer_profile.state or "Unspecified",
            "farmer_category": farmer_profile.get_farmer_category_display(),
            "total_land_acres": float(farmer_profile.total_land_acres or 0),
        },
        "overall_totals": {
            "total_income": financials["total_income"],
            "total_expenses": financials["total_expenses"],
            "net_profit": financials["net_profit"],
        },
        "current_month": financials["current_month"],
        "previous_month": financials["previous_month"],
        "monthly_trends_last_6_months": financials["monthly_trends"],
        "expense_by_category": financials["expense_by_category"],
        "income_by_category": financials["income_by_category"],
        "farm_wise_expenditure_and_income": financials["farm_breakdown"],
        "crops_planted": crops_planted,
        "crop_wise_profitability": financials["crop_profitability"],
        "loans_and_repayments": {
            "total_outstanding_loan_balance": float(outstanding_total),
            "upcoming_or_overdue_loans": upcoming_repayments,
            "recent_repayment_history": recent_repayment_history,
        },
        "subsidies": {
            "total_subsidies_disbursed": float(subsidies_received),
            "pending_or_approved_applications_count": active_applications_count,
        },
    }


def _call_gemini(prompt: str) -> str:
    """Invoke the official Google GenAI SDK and validate the returned response."""
    api_key = settings.GEMINI_API_KEY
    if not api_key or api_key == "your_api_key_here":
        raise AIAdvisorError(
            "Google Gemini API key is not configured on the backend. "
            "Add GEMINI_API_KEY in backend/.env to enable AI financial insights.",
            status_code=503,
            code="gemini_not_configured",
        )

    model_name = settings.GEMINI_MODEL or "gemini-3.5-flash-lite"
    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=model_name,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_INSTRUCTION,
                temperature=0.3,
                max_output_tokens=2048,
            ),
        )
    except genai_errors.APIError as exc:
        logger.warning("Gemini API error: %s", exc)
        if getattr(exc, "code", None) == 429:
            raise AIAdvisorError(
                "Gemini API rate limit reached. Please wait a moment and try again.",
                status_code=429,
                code="gemini_rate_limited",
            ) from exc
        raise AIAdvisorError(
            "Unable to reach the Gemini AI service right now. Please try again later.",
            status_code=502,
            code="gemini_api_error",
        ) from exc
    except Exception as exc:
        logger.exception("Unexpected error communicating with Gemini AI")
        raise AIAdvisorError(
            "An unexpected error occurred while generating AI insights.",
            status_code=502,
            code="gemini_unexpected_error",
        ) from exc

    text = (getattr(response, "text", None) or "").strip()
    if not text or len(text) < 15:
        raise AIAdvisorError(
            "The AI model returned an empty or incomplete response. Please try again.",
            status_code=502,
            code="gemini_invalid_response",
        )
    if len(text) > 6000:
        text = text[:6000].rstrip() + "..."
    return text


def generate_monthly_insights(farmer_profile) -> dict:
    context = build_sanitized_financial_context(farmer_profile)
    context_json = json.dumps(context, default=_json_default, indent=2)
    prompt = build_insights_prompt(context_json)
    advice = _call_gemini(prompt)
    return {
        "advice": advice,
        "financial_summary": context,
        "disclaimer": AI_DISCLAIMER,
    }


def answer_financial_question(farmer_profile, question: str, recent_history: list[dict]) -> dict:
    context = build_sanitized_financial_context(farmer_profile)
    context_json = json.dumps(context, default=_json_default, indent=2)
    prompt = build_chat_prompt(question, context_json, recent_history)
    answer = _call_gemini(prompt)
    return {
        "answer": answer,
        "financial_summary": context,
        "disclaimer": AI_DISCLAIMER,
    }
