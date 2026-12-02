from decimal import Decimal
from django.db.models import Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone

from crops.models import Crop
from farms.models import Farm
from .models import Transaction


def _to_decimal(val):
    return val if val is not None else Decimal("0.00")


def _month_shift(year, month, offset):
    total_months = year * 12 + (month - 1) + offset
    new_year = total_months // 12
    new_month = (total_months % 12) + 1
    return new_year, new_month


def compute_farmer_financial_summary(farmer_profile, start_date=None, end_date=None, farm_id=None):
    """
    Deterministic decimal calculation of farmer income, expenses, net profit,
    monthly trends, category breakdown, farm-wise summary, and crop profitability.
    """
    qs = Transaction.objects.filter(farmer=farmer_profile)
    if start_date:
        qs = qs.filter(transaction_date__gte=start_date)
    if end_date:
        qs = qs.filter(transaction_date__lte=end_date)
    if farm_id:
        qs = qs.filter(farm_id=farm_id)

    totals = qs.aggregate(
        total_income=Sum("amount", filter=models_q_income()),
        total_expense=Sum("amount", filter=models_q_expense()),
    )
    total_income = _to_decimal(totals["total_income"])
    total_expense = _to_decimal(totals["total_expense"])
    net_profit = total_income - total_expense

    # Current and previous calendar month comparison
    today = timezone.localdate()
    curr_year, curr_month = today.year, today.month
    prev_year, prev_month = _month_shift(curr_year, curr_month, -1)

    all_tx = Transaction.objects.filter(farmer=farmer_profile)
    curr_agg = all_tx.filter(
        transaction_date__year=curr_year, transaction_date__month=curr_month
    ).aggregate(
        income=Sum("amount", filter=models_q_income()),
        expense=Sum("amount", filter=models_q_expense()),
    )
    prev_agg = all_tx.filter(
        transaction_date__year=prev_year, transaction_date__month=prev_month
    ).aggregate(
        income=Sum("amount", filter=models_q_income()),
        expense=Sum("amount", filter=models_q_expense()),
    )

    current_month_income = _to_decimal(curr_agg["income"])
    current_month_expense = _to_decimal(curr_agg["expense"])
    previous_month_income = _to_decimal(prev_agg["income"])
    previous_month_expense = _to_decimal(prev_agg["expense"])

    # Monthly trend for last 6 months (inclusive of current month)
    start_year, start_month = _month_shift(curr_year, curr_month, -5)
    six_months_start = today.replace(year=start_year, month=start_month, day=1)
    monthly_qs = (
        qs.filter(transaction_date__gte=six_months_start)
        .annotate(month=TruncMonth("transaction_date"))
        .values("month", "transaction_type")
        .annotate(total=Sum("amount"))
        .order_by("month")
    )

    monthly_map = {}
    for offset in range(-5, 1):
        y, m = _month_shift(curr_year, curr_month, offset)
        key = f"{y:04d}-{m:02d}"
        label = today.replace(year=y, month=m, day=1).strftime("%b %Y")
        monthly_map[key] = {
            "month_key": key,
            "month": label,
            "income": Decimal("0.00"),
            "expense": Decimal("0.00"),
            "net_profit": Decimal("0.00"),
        }

    for row in monthly_qs:
        m_date = row["month"]
        if not m_date:
            continue
        key = m_date.strftime("%Y-%m")
        if key in monthly_map:
            if row["transaction_type"] == Transaction.TransactionType.INCOME:
                monthly_map[key]["income"] += _to_decimal(row["total"])
            else:
                monthly_map[key]["expense"] += _to_decimal(row["total"])

    monthly_trends = []
    for key in sorted(monthly_map.keys()):
        item = monthly_map[key]
        item["net_profit"] = item["income"] - item["expense"]
        monthly_trends.append(
            {
                "month": item["month"],
                "month_key": item["month_key"],
                "income": float(item["income"]),
                "expense": float(item["expense"]),
                "net_profit": float(item["net_profit"]),
            }
        )

    # Category breakdowns
    category_labels = dict(Transaction.Category.choices)
    expense_by_category = [
        {
            "category": row["category"],
            "label": category_labels.get(row["category"], row["category"]),
            "total": float(_to_decimal(row["total"])),
        }
        for row in qs.filter(transaction_type=Transaction.TransactionType.EXPENSE)
        .values("category")
        .annotate(total=Sum("amount"))
        .order_by("-total")
    ]
    income_by_category = [
        {
            "category": row["category"],
            "label": category_labels.get(row["category"], row["category"]),
            "total": float(_to_decimal(row["total"])),
        }
        for row in qs.filter(transaction_type=Transaction.TransactionType.INCOME)
        .values("category")
        .annotate(total=Sum("amount"))
        .order_by("-total")
    ]

    # Farm-wise summary
    farm_rows = []
    for farm in Farm.objects.filter(farmer=farmer_profile):
        f_agg = qs.filter(farm=farm).aggregate(
            income=Sum("amount", filter=models_q_income()),
            expense=Sum("amount", filter=models_q_expense()),
        )
        f_inc = _to_decimal(f_agg["income"])
        f_exp = _to_decimal(f_agg["expense"])
        farm_rows.append(
            {
                "farm_id": farm.id,
                "farm_name": farm.name,
                "area_acres": float(farm.area_acres),
                "income": float(f_inc),
                "expense": float(f_exp),
                "net_profit": float(f_inc - f_exp),
            }
        )

    # Crop-wise profitability
    crop_rows = []
    for crop in Crop.objects.select_related("farm").filter(farm__farmer=farmer_profile):
        c_agg = qs.filter(crop=crop).aggregate(
            income=Sum("amount", filter=models_q_income()),
            expense=Sum("amount", filter=models_q_expense()),
        )
        c_inc = _to_decimal(c_agg["income"])
        c_exp = _to_decimal(c_agg["expense"])
        if c_inc > 0 or c_exp > 0:
            crop_rows.append(
                {
                    "crop_id": crop.id,
                    "crop_name": crop.name,
                    "farm_name": crop.farm.name,
                    "season": crop.season,
                    "income": float(c_inc),
                    "expense": float(c_exp),
                    "net_profit": float(c_inc - c_exp),
                }
            )

    return {
        "total_income": float(total_income),
        "total_expenses": float(total_expense),
        "net_profit": float(net_profit),
        "current_month": {
            "label": today.strftime("%B %Y"),
            "income": float(current_month_income),
            "expenses": float(current_month_expense),
            "net_profit": float(current_month_income - current_month_expense),
        },
        "previous_month": {
            "label": today.replace(year=prev_year, month=prev_month, day=1).strftime("%B %Y"),
            "income": float(previous_month_income),
            "expenses": float(previous_month_expense),
            "net_profit": float(previous_month_income - previous_month_expense),
        },
        "monthly_trends": monthly_trends,
        "expense_by_category": expense_by_category,
        "income_by_category": income_by_category,
        "farm_breakdown": farm_rows,
        "crop_profitability": crop_rows,
    }


def models_q_income():
    from django.db.models import Q
    return Q(transaction_type=Transaction.TransactionType.INCOME)


def models_q_expense():
    from django.db.models import Q
    return Q(transaction_type=Transaction.TransactionType.EXPENSE)
