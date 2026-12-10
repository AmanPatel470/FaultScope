"""Explicit eligibility policies for live anomaly evaluation."""

from __future__ import annotations

import math
from collections import Counter

from anomaly_engine.features import FEATURE_NAMES


POLICIES = (
    "strict",
    "deployment_compatible",
)


def evaluate_eligibility(
    row: dict,
    policy: str = "strict",
) -> dict:
    """Determine whether a feature window can be scored."""

    if policy not in POLICIES:
        raise ValueError(f"Unknown policy: {policy}")

    def result(eligible, reason):
        return {
            "policy": policy,
            "eligible": eligible,
            "reason": reason,
        }

    if row.get("service_up") == 0:
        return result(False, "service_unavailable")

    if row.get("window_min_up") == 0:
        return result(False, "availability_transition")

    if row.get("service_up") != 1:
        return result(False, "missing_availability")

    if row.get("window_min_up") != 1:
        return result(False, "missing_availability")

    scrapes = row.get("scrape_samples")

    if (
        not isinstance(scrapes, (int, float))
        or not math.isfinite(scrapes)
        or scrapes < 6
    ):
        return result(False, "insufficient_scrapes")

    for feature in FEATURE_NAMES:

        value = row.get(feature)

        if (
            not isinstance(value, (int, float))
            or isinstance(value, bool)
            or not math.isfinite(value)
            or value < 0
        ):
            return result(
                False,
                f"invalid_feature:{feature}",
            )

    if row["error_rate"] > 1:
        return result(False, "invalid_error_rate")

    if row.get("timeout_observed") is not True:

        if policy == "strict":
            return result(
                False,
                "timeout_not_observed",
            )

        if row["timeout_count"] != 0:
            return result(
                False,
                "invalid_timeout_fallback",
            )

        return result(
            True,
            "accepted_timeout_fallback",
        )

    return result(True, "complete")


def annotate_rows(
    rows: list[dict],
) -> list[dict]:
    """Attach both policies without modifying source rows."""

    annotated = []

    for row in rows:

        strict = evaluate_eligibility(
            row,
            "strict",
        )

        compatible = evaluate_eligibility(
            row,
            "deployment_compatible",
        )

        annotated.append({
            **row,
            "strict_eligible": strict["eligible"],
            "strict_reason": strict["reason"],
            "compatible_eligible": compatible["eligible"],
            "compatible_reason": compatible["reason"],
        })

    return annotated


def summarize_eligibility(
    rows: list[dict],
) -> dict:
    """Report evaluation coverage for both policies."""

    annotated = annotate_rows(rows)

    total = len(annotated)

    summary = {
        "total_rows": total,
        "policies": {},
    }

    for policy, prefix in (
        ("strict", "strict"),
        ("deployment_compatible", "compatible"),
    ):

        eligible = sum(
            row[f"{prefix}_eligible"]
            for row in annotated
        )

        reasons = Counter(
            row[f"{prefix}_reason"]
            for row in annotated
        )

        summary["policies"][policy] = {
            "eligible_rows": eligible,
            "excluded_rows": total - eligible,
            "coverage": eligible / total if total else None,
            "reason_counts": dict(reasons),
        }

    return summary
