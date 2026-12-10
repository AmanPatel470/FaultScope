import pytest

from evaluation.live.label_windows import (
    parse_time,
    validate_intervals,
    label_window,
    label_dataset,
    summarize_labels,
)


INTERVALS = [
    {
        "stage": "normal",
        "start": "2026-12-09T18:00:00Z",
        "end": "2026-12-09T18:01:00Z",
    },
    {
        "stage": "fault",
        "start": "2026-12-09T18:01:00Z",
        "end": "2026-12-09T18:02:00Z",
    },
    {
        "stage": "recovery",
        "start": "2026-12-09T18:02:00Z",
        "end": "2026-12-09T18:03:00Z",
    },
]


def make_row(
    start="2026-12-09T18:00:00Z",
    end="2026-12-09T18:00:30Z",
    service="payment-service",
    **overrides,
):
    row = {
        "service": service,
        "window_start": start,
        "window_end": end,
        "strict_eligible": True,
        "compatible_eligible": True,
    }

    row.update(overrides)
    return row


def label(row):
    return label_window(
        row,
        INTERVALS,
        "test-experiment",
        "crash",
        "payment-service",
    )


def test_valid_intervals():
    assert len(validate_intervals(INTERVALS)) == 3


def test_timezone_required():
    with pytest.raises(ValueError):
        parse_time("2026-12-09T18:00:00")


def test_missing_stage():
    with pytest.raises(ValueError):
        validate_intervals(INTERVALS[:2])


def test_invalid_stage_order():
    with pytest.raises(ValueError):
        validate_intervals(list(reversed(INTERVALS)))


def test_overlapping_stages():
    intervals = [dict(item) for item in INTERVALS]
    intervals[1]["start"] = "2026-12-09T18:00:45Z"

    with pytest.raises(ValueError):
        validate_intervals(intervals)


def test_invalid_stage_duration():
    intervals = [dict(item) for item in INTERVALS]
    intervals[0]["end"] = intervals[0]["start"]

    with pytest.raises(ValueError):
        validate_intervals(intervals)


def test_normal_window():
    result = label(make_row())
    assert result["stage"] == "normal"
    assert result["ground_truth"] == 0


def test_direct_fault_window():
    result = label(make_row(
        "2026-12-09T18:01:00Z",
        "2026-12-09T18:01:30Z",
    ))

    assert result["stage"] == "fault"
    assert result["ground_truth"] == 1


def test_non_target_fault_window():
    result = label(make_row(
        "2026-12-09T18:01:00Z",
        "2026-12-09T18:01:30Z",
        service="order-service",
    ))

    assert result["ground_truth"] is None
    assert not result["compatible_evaluable"]


def test_recovery_not_assumed_normal():
    result = label(make_row(
        "2026-12-09T18:02:00Z",
        "2026-12-09T18:02:30Z",
    ))

    assert result["stage"] == "recovery"
    assert result["ground_truth"] is None


def test_boundary_overlap():
    result = label(make_row(
        "2026-12-09T18:00:45Z",
        "2026-12-09T18:01:15Z",
    ))

    assert result["stage"] == "transition"
    assert result["ground_truth"] is None


def test_exact_boundary():
    result = label(make_row(
        "2026-12-09T18:00:30Z",
        "2026-12-09T18:01:00Z",
    ))

    assert result["stage"] == "normal"


def test_outside_experiment():
    result = label(make_row(
        "2026-12-09T17:59:00Z",
        "2026-12-09T17:59:30Z",
    ))

    assert result["stage"] == "outside"
    assert result["ground_truth"] is None


def test_invalid_window_duration():
    with pytest.raises(ValueError):
        label(make_row(
            "2026-12-09T18:00:00Z",
            "2026-12-09T18:00:15Z",
        ))


def test_unavailable_fault_retains_label():
    result = label(make_row(
        "2026-12-09T18:01:00Z",
        "2026-12-09T18:01:30Z",
        strict_eligible=False,
        compatible_eligible=False,
    ))

    assert result["ground_truth"] == 1
    assert not result["strict_evaluable"]
    assert not result["compatible_evaluable"]


def test_compatible_only():
    result = label(make_row(
        strict_eligible=False,
        compatible_eligible=True,
    ))

    assert not result["strict_evaluable"]
    assert result["compatible_evaluable"]


def test_source_preserved():
    row = make_row()
    original = dict(row)
    label(row)
    assert row == original


def test_invalid_fault_type():
    with pytest.raises(ValueError):
        label_window(
            make_row(),
            INTERVALS,
            "experiment",
            "unknown",
            "payment-service",
        )


def test_invalid_target_service():
    with pytest.raises(ValueError):
        label_window(
            make_row(),
            INTERVALS,
            "experiment",
            "crash",
            "unknown",
        )


def test_duplicate_windows():
    row = make_row()

    with pytest.raises(ValueError):
        label_dataset(
            [row, row],
            INTERVALS,
            "experiment",
            "crash",
        )


def test_dataset_summary():
    rows = [
        make_row(),
        make_row(
            "2026-12-09T18:01:00Z",
            "2026-12-09T18:01:30Z",
        ),
        make_row(
            "2026-12-09T18:02:00Z",
            "2026-12-09T18:02:30Z",
        ),
    ]

    labeled = label_dataset(
        rows,
        INTERVALS,
        "experiment",
        "crash",
    )

    summary = summarize_labels(labeled)

    assert summary["total_rows"] == 3
    assert summary["normal_rows"] == 1
    assert summary["fault_rows"] == 1
    assert summary["unlabeled_rows"] == 1
    assert summary["compatible_evaluable_rows"] == 2


def test_empty_summary():
    summary = summarize_labels([])
    assert summary["total_rows"] == 0
    assert summary["fault_rows"] == 0
