import pytest

from evaluation.live.metrics import (
    ratio,
    window_metrics,
    event_metrics,
    evaluate,
)


def row(label, alert, experiment="exp-1", fault="latency",
        end="2026-12-10T12:00:30Z"):
    return {
        "ground_truth": label,
        "alert": alert,
        "experiment_id": experiment,
        "service": "payment-service",
        "fault_type": fault,
        "window_end": end,
    }


STARTS = {
    "exp-1": "2026-12-10T12:00:00Z",
    "exp-2": "2026-12-10T12:00:00Z",
}


def test_ratio():
    assert ratio(1, 2) == 0.5
    assert ratio(0, 0) is None


def test_confusion_matrix():
    result = window_metrics([
        row(1, True),
        row(1, False),
        row(0, True),
        row(0, False),
    ])

    for key in ("tp", "fp", "tn", "fn"):
        assert result[key] == 1

    assert result["precision"] == 0.5
    assert result["recall"] == 0.5
    assert result["f1"] == 0.5
    assert result["false_positive_rate"] == 0.5


def test_unlabeled_windows_are_excluded():
    result = window_metrics([
        row(None, True),
        row(0, False),
    ])

    assert result["labeled_windows"] == 1
    assert result["fp"] == 0


def test_unscored_positive_is_not_true_negative():
    result = window_metrics([
        row(1, None),
        row(0, False),
    ])

    assert result["unscored_windows"] == 1
    assert result["positive_coverage"] == 0
    assert result["coverage"] == 0.5
    assert result["recall"] is None


def test_empty_metrics():
    result = window_metrics([])

    assert result["coverage"] is None
    assert result["precision"] is None
    assert result["recall"] is None
    assert result["f1"] is None


def test_perfect_detection():
    result = window_metrics([
        row(1, True),
        row(0, False),
    ])

    assert result["precision"] == 1
    assert result["recall"] == 1
    assert result["f1"] == 1
    assert result["false_positive_rate"] == 0


def test_missed_detection():
    result = window_metrics([row(1, False)])

    assert result["recall"] == 0
    assert result["f1"] == 0


def test_event_detected():
    result = event_metrics([row(1, True)], STARTS)

    assert result["detected_events"] == 1
    assert result["event_recall"] == 1
    assert result["mean_detection_delay_seconds"] == 30


def test_event_missed():
    result = event_metrics([row(1, False)], STARTS)

    assert result["missed_events"] == 1
    assert result["event_recall"] == 0


def test_unscorable_crash():
    result = event_metrics([
        row(1, None, fault="crash")
    ], STARTS)

    assert result["unscorable_events"] == 1
    assert result["missed_events"] == 0
    assert result["event_recall"] is None
    assert result["all_event_detection_rate"] == 0


def test_first_alert_determines_delay():
    result = event_metrics([
        row(1, True, end="2026-12-10T12:01:00Z"),
        row(1, True, end="2026-12-10T12:00:30Z"),
    ], STARTS)

    assert result["total_events"] == 1
    assert result["mean_detection_delay_seconds"] == 30


def test_multiple_events():
    result = event_metrics([
        row(1, True),
        row(1, False, experiment="exp-2"),
    ], STARTS)

    assert result["total_events"] == 2
    assert result["event_recall"] == 0.5


def test_negative_delay_rejected():
    with pytest.raises(ValueError):
        event_metrics([
            row(1, True, end="2026-12-10T11:59:30Z")
        ], STARTS)


def test_fault_breakdown():
    result = evaluate([
        row(1, True),
        row(1, None, experiment="exp-2", fault="crash"),
    ], STARTS)

    assert result["by_fault_type"]["latency"]["event_metrics"]["event_recall"] == 1
    assert result["by_fault_type"]["crash"]["event_metrics"]["unscorable_events"] == 1


def test_empty_events():
    result = event_metrics([], STARTS)

    assert result["total_events"] == 0
    assert result["event_recall"] is None
