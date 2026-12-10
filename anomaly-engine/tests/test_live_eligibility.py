import pytest

from evaluation.live.eligibility import (
    evaluate_eligibility,
    annotate_rows,
    summarize_eligibility,
)


def make_row(**overrides):
    row = {
        "service": "payment-service",
        "request_rate": 2.0,
        "error_rate": 0.0,
        "avg_latency": 0.01,
        "p95_latency": 0.025,
        "timeout_count": 0.0,
        "timeout_observed": True,
        "service_up": 1.0,
        "window_min_up": 1.0,
        "scrape_samples": 6.0,
    }

    row.update(overrides)
    return row


def test_strict_complete():
    result = evaluate_eligibility(make_row())
    assert result["eligible"]


def test_compatible_complete():
    result = evaluate_eligibility(
        make_row(), "deployment_compatible"
    )
    assert result["eligible"]


def test_invalid_policy():
    with pytest.raises(ValueError):
        evaluate_eligibility(make_row(), "unknown")


def test_strict_timeout_fallback():
    result = evaluate_eligibility(
        make_row(timeout_observed=False)
    )
    assert not result["eligible"]
    assert result["reason"] == "timeout_not_observed"


def test_compatible_timeout_fallback():
    result = evaluate_eligibility(
        make_row(timeout_observed=False),
        "deployment_compatible",
    )
    assert result["eligible"]
    assert result["reason"] == "accepted_timeout_fallback"


def test_invalid_timeout_fallback():
    result = evaluate_eligibility(
        make_row(
            timeout_observed=False,
            timeout_count=3,
        ),
        "deployment_compatible",
    )
    assert not result["eligible"]


@pytest.mark.parametrize(
    "policy",
    ["strict", "deployment_compatible"],
)
def test_unavailable_service(policy):
    result = evaluate_eligibility(
        make_row(service_up=0), policy
    )
    assert not result["eligible"]
    assert result["reason"] == "service_unavailable"


def test_availability_transition():
    result = evaluate_eligibility(
        make_row(window_min_up=0)
    )
    assert not result["eligible"]


def test_missing_availability():
    result = evaluate_eligibility(
        make_row(service_up=None)
    )
    assert not result["eligible"]


def test_missing_window_availability():
    result = evaluate_eligibility(
        make_row(window_min_up=None)
    )
    assert not result["eligible"]


def test_insufficient_scrapes():
    result = evaluate_eligibility(
        make_row(scrape_samples=3)
    )
    assert not result["eligible"]


def test_missing_scrapes():
    result = evaluate_eligibility(
        make_row(scrape_samples=None)
    )
    assert not result["eligible"]


def test_missing_feature():
    result = evaluate_eligibility(
        make_row(avg_latency=None)
    )
    assert not result["eligible"]


def test_negative_feature():
    result = evaluate_eligibility(
        make_row(avg_latency=-1)
    )
    assert not result["eligible"]


def test_nan_feature():
    result = evaluate_eligibility(
        make_row(avg_latency=float("nan"))
    )
    assert not result["eligible"]


def test_infinite_feature():
    result = evaluate_eligibility(
        make_row(p95_latency=float("inf"))
    )
    assert not result["eligible"]


def test_invalid_error_ratio():
    result = evaluate_eligibility(
        make_row(error_rate=1.5)
    )
    assert not result["eligible"]


def test_zero_traffic():
    result = evaluate_eligibility(
        make_row(
            request_rate=0,
            avg_latency=0,
            p95_latency=0,
        )
    )
    assert result["eligible"]


def test_annotation_preserves_source():
    row = make_row()
    original = dict(row)

    annotated = annotate_rows([row])

    assert row == original
    assert annotated[0]["strict_eligible"]
    assert annotated[0]["compatible_eligible"]


def test_summary():
    rows = [
        make_row(),
        make_row(timeout_observed=False),
        make_row(service_up=0),
    ]

    summary = summarize_eligibility(rows)

    assert summary["total_rows"] == 3

    assert (
        summary["policies"]["strict"]["eligible_rows"]
        == 1
    )

    assert (
        summary["policies"]["deployment_compatible"]
        ["eligible_rows"] == 2
    )


def test_empty_summary():
    summary = summarize_eligibility([])

    assert summary["total_rows"] == 0
    assert summary["policies"]["strict"]["coverage"] is None
