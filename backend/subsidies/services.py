from decimal import Decimal
from django.db.models import Sum
from django.utils import timezone

from farms.models import Farm


ELIGIBILITY_DISCLAIMER = (
    "Rule-based eligibility guidance only. This platform tracks schemes internally "
    "and is not connected to an official government portal; eligibility suggestions do "
    "not guarantee government approval."
)


def evaluate_scheme_eligibility(scheme, farmer_profile) -> dict:
    """
    Evaluate a farmer's profile against stored scheme criteria using explicit rules.
    Returns structured checks, status label, and mandatory disclaimer.
    """
    today = timezone.localdate()
    reasons = []
    passed = True
    profile_incomplete = False

    if not scheme.is_active:
        passed = False
        reasons.append("Scheme is currently marked inactive.")
    elif today < scheme.open_date:
        passed = False
        reasons.append(f"Applications open on {scheme.open_date.isoformat()}.")
    elif today > scheme.close_date:
        passed = False
        reasons.append(f"Application window closed on {scheme.close_date.isoformat()}.")
    else:
        reasons.append(f"Scheme is open until {scheme.close_date.isoformat()}.")

    # Determine effective landholding from profile or sum of registered farms
    land_acres = farmer_profile.total_land_acres or Decimal("0.00")
    if land_acres <= Decimal("0.00"):
        farms_sum = Farm.objects.filter(farmer=farmer_profile).aggregate(
            total=Sum("area_acres")
        )["total"]
        if farms_sum:
            land_acres = farms_sum

    if scheme.min_land_acres is not None:
        if land_acres <= Decimal("0.00"):
            profile_incomplete = True
            passed = False
            reasons.append("Update your total landholding in your profile to check minimum land criteria.")
        elif land_acres < scheme.min_land_acres:
            passed = False
            reasons.append(
                f"Requires at least {scheme.min_land_acres} acres (your recorded land: {land_acres} acres)."
            )
        else:
            reasons.append(f"Meets minimum land requirement ({scheme.min_land_acres} acres).")

    if scheme.max_land_acres is not None:
        if land_acres > scheme.max_land_acres:
            passed = False
            reasons.append(
                f"Exceeds maximum land limit of {scheme.max_land_acres} acres (recorded: {land_acres} acres)."
            )
        else:
            reasons.append(f"Within maximum land limit ({scheme.max_land_acres} acres).")

    target_states = [s.strip().lower() for s in scheme.target_states.split(",") if s.strip()]
    if target_states:
        farmer_state = (farmer_profile.state or "").strip().lower()
        if not farmer_state:
            profile_incomplete = True
            passed = False
            reasons.append(f"Add your state in Profile to verify state eligibility ({scheme.target_states}).")
        elif farmer_state not in target_states:
            passed = False
            reasons.append(
                f"Restricted to {scheme.target_states} (your state: {farmer_profile.state})."
            )
        else:
            reasons.append(f"State '{farmer_profile.state}' matches scheme coverage.")
    else:
        reasons.append("Open across all states.")

    allowed_cats = [c.strip().lower() for c in scheme.eligible_categories.split(",") if c.strip()]
    if allowed_cats:
        farmer_cat = (farmer_profile.farmer_category or "").strip().lower()
        if farmer_cat not in allowed_cats:
            passed = False
            reasons.append(
                f"Eligible farmer categories: {scheme.eligible_categories} (your category: {farmer_profile.get_farmer_category_display()})."
            )
        else:
            reasons.append(f"Farmer category '{farmer_profile.get_farmer_category_display()}' is eligible.")

    if not scheme.is_active or today > scheme.close_date:
        status_label = "Closed"
    elif profile_incomplete and passed is False:
        status_label = "Profile Incomplete"
    elif passed:
        status_label = "Likely Eligible"
    else:
        status_label = "Not Eligible"

    return {
        "eligible": passed,
        "status_label": status_label,
        "reasons": reasons,
        "disclaimer": ELIGIBILITY_DISCLAIMER,
    }
