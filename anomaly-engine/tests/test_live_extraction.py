"""Tests for historical live telemetry extraction."""

import pytest

from evaluation.live.extract_telemetry import (
    build_queries,
    build_window_ends,
    build_row,
    extract_telemetry,
    parse_timestamp,
    summarize,
    write_dataset,
)


def measurements(**overrides):
    values = {
        "request_rate": 2.0,
        "error_rate": 0.0,
        "avg_latency": 0.01,
        "p95_latency": 0.025,
        "timeout_count": 0.0,
        "timeout_raw": 0.0,
        "service_up": 1.0,
        "scrape_samples": 6.0,
        "window_min_up": 1.0,
    }

    values.update(overrides)

    return values


def test_query_names():
    queries = build_queries("payment-service")

    assert len(queries) == 9
    assert "request_rate" in queries
    assert "timeout_raw" in queries


def test_health_probes_excluded():
    queries = build_queries("payment-service")

    assert 'http_route!~"/health.*"' in (
        queries["request_rate"]
    )


def test_timeout_attributed_to_callee():
    queries = build_queries("payment-service")

    assert 'peer_service="payment-service"' in (
        queries["timeout_count"]
    )

    assert 'outcome="timeout"' in (
        queries["timeout_count"]
    )


def test_invalid_service():
    with pytest.raises(ValueError):
        build_queries("unknown-service")


def test_non_overlapping_windows():
    assert build_window_ends(0, 90) == [
        30, 60, 90
    ]


def test_partial_windows_excluded():
    assert build_window_ends(5, 95) == [
        60, 90
    ]


def test_short_range():
    assert build_window_ends(0, 20) == []


def test_invalid_range():
    with pytest.raises(ValueError):
        build_window_ends(90, 30)


def test_excessive_range():
    with pytest.raises(ValueError):
        build_window_ends(0, 86401)


def test_timezone_required():
    with pytest.raises(ValueError):
        parse_timestamp("2026-12-09T18:00:00")


def test_complete_row():
    row = build_row(
        "payment-service",
        30,
        measurements(),
    )

    assert row["quality"] == "complete"
    assert row["eligible_for_scoring"] is True


def test_missing_request_rate():
    row = build_row(
        "payment-service",
        30,
        measurements(request_rate=None),
    )

    assert row["quality"] == "missing_features"
    assert row["request_rate"] is None
    assert not row["eligible_for_scoring"]


def test_unavailable_service():
    row = build_row(
        "payment-service",
        30,
        measurements(service_up=0),
    )

    assert row["quality"] == "unavailable"
    assert not row["eligible_for_scoring"]


def test_availability_transition():
    row = build_row(
        "payment-service",
        30,
        measurements(window_min_up=0),
    )

    assert row["quality"] == (
        "availability_transition"
    )


def test_insufficient_scrapes():
    row = build_row(
        "payment-service",
        30,
        measurements(scrape_samples=3),
    )

    assert row["quality"] == (
        "incomplete_telemetry"
    )


def test_missing_availability():
    row = build_row(
        "payment-service",
        30,
        measurements(service_up=None),
    )

    assert not row["eligible_for_scoring"]


def test_idle_service():
    row = build_row(
        "payment-service",
        30,
        measurements(
            request_rate=0,
            avg_latency=None,
            p95_latency=None,
        ),
    )

    assert row["avg_latency"] == 0
    assert row["p95_latency"] == 0


def test_timeout_fallback():
    row = build_row(
        "payment-service",
        30,
        measurements(timeout_raw=None),
    )

    assert row["timeout_count"] == 0
    assert not row["timeout_observed"]
    assert row["quality"] == "timeout_fallback"
    assert not row["eligible_for_scoring"]


def test_invalid_error_ratio():
    row = build_row(
        "payment-service",
        30,
        measurements(error_rate=1.5),
    )

    assert row["error_rate"] is None
    assert not row["eligible_for_scoring"]


def test_negative_feature():
    row = build_row(
        "payment-service",
        30,
        measurements(avg_latency=-1),
    )

    assert row["avg_latency"] is None


def test_nan_feature():
    row = build_row(
        "payment-service",
        30,
        measurements(avg_latency=float("nan")),
    )

    assert row["avg_latency"] is None


def test_extraction_with_mock_queries():
    def fake_query(query, start, end):
        return {
            timestamp: 1.0
            for timestamp in range(start, end + 1, 30)
        }

    rows = extract_telemetry(
        start=0,
        end=90,
        services=["payment-service"],
        query_fn=fake_query,
    )

    assert len(rows) == 3


def test_summary():
    rows = [
        build_row(
            "payment-service",
            30,
            measurements(),
        ),
        build_row(
            "payment-service",
            60,
            measurements(service_up=0),
        ),
    ]

    summary = summarize(rows)

    assert summary["total_rows"] == 2
    assert summary["eligible_for_scoring"] == 1
    assert summary["quality_counts"]["unavailable"] == 1


def test_dataset_output(tmp_path):
    rows = [
        build_row(
            "payment-service",
            30,
            measurements(),
        )
    ]

    output = tmp_path / "dataset"

    write_dataset(rows, output)

    assert (output / "feature_windows.json").exists()
    assert (output / "feature_windows.csv").exists()
    assert (output / "extraction_summary.json").exists()


def test_existing_dataset_not_overwritten(tmp_path):
    rows = [
        build_row(
            "payment-service",
            30,
            measurements(),
        )
    ]

    with pytest.raises(FileExistsError):
        write_dataset(rows, tmp_path)
