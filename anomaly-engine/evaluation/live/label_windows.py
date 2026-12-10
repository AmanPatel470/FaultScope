"""Independent ground-truth labeling for live experiments."""

from __future__ import annotations

from collections import Counter
from datetime import datetime

from anomaly_engine.features import SERVICES, WINDOW_SECONDS


VALID_STAGES = (
    "normal",
    "fault",
    "recovery",
)

VALID_FAULTS = (
    "http_500",
    "latency",
    "timeout",
    "crash",
)


def parse_time(value: str) -> datetime:
    timestamp = datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )

    if timestamp.tzinfo is None:
        raise ValueError("Timestamp must include timezone")

    return timestamp


def validate_intervals(intervals: list[dict]) -> list[dict]:
    """Validate chronological, non-overlapping stage intervals."""

    if len(intervals) != 3:
        raise ValueError("Exactly three stages are required")

    parsed = []

    for expected, interval in zip(VALID_STAGES, intervals):

        if interval["stage"] != expected:
            raise ValueError("Invalid stage order")

        start = parse_time(interval["start"])
        end = parse_time(interval["end"])

        if end <= start:
            raise ValueError("Invalid stage duration")

        if parsed and start < parsed[-1]["end"]:
            raise ValueError("Stage intervals overlap")

        parsed.append({
            "stage": expected,
            "start": start,
            "end": end,
        })

    return parsed


def label_window(
    row: dict,
    intervals: list[dict],
    experiment_id: str,
    fault_type: str,
    target_service: str,
) -> dict:
    """Label a window using independent experiment boundaries."""

    if fault_type not in VALID_FAULTS:
        raise ValueError("Unknown fault type")

    if target_service not in SERVICES:
        raise ValueError("Unknown target service")

    if row["service"] not in SERVICES:
        raise ValueError("Unknown row service")

    if not experiment_id:
        raise ValueError("Experiment ID required")

    parsed = validate_intervals(intervals)

    start = parse_time(row["window_start"])
    end = parse_time(row["window_end"])

    if (end - start).total_seconds() != WINDOW_SECONDS:
        raise ValueError("Invalid feature window duration")

    stage = "outside"

    for interval in parsed:

        if (
            start >= interval["start"]
            and end <= interval["end"]
        ):
            stage = interval["stage"]
            break

    if stage == "outside":

        overlaps = any(
            start < interval["end"]
            and end > interval["start"]
            for interval in parsed
        )

        if overlaps:
            stage = "transition"

    direct_target = row["service"] == target_service

    ground_truth = None
    label_reason = "outside_experiment"

    if stage == "normal":
        ground_truth = 0
        label_reason = "normal_stage"

    elif stage == "fault":

        if direct_target:
            ground_truth = 1
            label_reason = "direct_fault_exposure"

        else:
            label_reason = "propagation_not_established"

    elif stage == "recovery":
        label_reason = "recovery_not_assumed_normal"

    elif stage == "transition":
        label_reason = "stage_boundary_overlap"

    return {
        **row,
        "experiment_id": experiment_id,
        "fault_type": fault_type,
        "target_service": target_service,
        "stage": stage,
        "direct_target": direct_target,
        "ground_truth": ground_truth,
        "label_reason": label_reason,
        "strict_evaluable": (
            ground_truth is not None
            and row.get("strict_eligible") is True
        ),
        "compatible_evaluable": (
            ground_truth is not None
            and row.get("compatible_eligible") is True
        ),
    }


def label_dataset(
    rows: list[dict],
    intervals: list[dict],
    experiment_id: str,
    fault_type: str,
    target_service: str = "payment-service",
) -> list[dict]:
    """Label all windows without modifying the source dataset."""

    validate_intervals(intervals)

    seen = set()
    labeled = []

    for row in rows:

        key = (
            row["service"],
            parse_time(row["window_end"]),
        )

        if key in seen:
            raise ValueError("Duplicate service window")

        seen.add(key)

        labeled.append(
            label_window(
                row,
                intervals,
                experiment_id,
                fault_type,
                target_service,
            )
        )

    return labeled


def summarize_labels(rows: list[dict]) -> dict:
    """Report label distribution and evaluation coverage."""

    return {
        "total_rows": len(rows),
        "stage_counts": dict(
            Counter(row["stage"] for row in rows)
        ),
        "label_reason_counts": dict(
            Counter(row["label_reason"] for row in rows)
        ),
        "normal_rows": sum(
            row["ground_truth"] == 0 for row in rows
        ),
        "fault_rows": sum(
            row["ground_truth"] == 1 for row in rows
        ),
        "unlabeled_rows": sum(
            row["ground_truth"] is None for row in rows
        ),
        "strict_evaluable_rows": sum(
            row["strict_evaluable"] for row in rows
        ),
        "compatible_evaluable_rows": sum(
            row["compatible_evaluable"] for row in rows
        ),
        "compatible_positive_rows": sum(
            row["compatible_evaluable"]
            and row["ground_truth"] == 1
            for row in rows
        ),
    }
