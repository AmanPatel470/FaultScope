import pytest

from blast_radius.live_evaluation import (
    compare_services,
    classify_impact,
    evaluate_experiment,
)


def stage(rate=2, error=0, latency=0.01, timeout=0, down=False):
    return {
        "request_rate": rate,
        "error_rate": error,
        "avg_latency": latency,
        "timeout_count": timeout,
        "unavailable": down,
    }


def test_perfect_prediction():
    result = compare_services(
        {"a", "b"}, {"a", "b"}, {"a", "b", "c"}
    )
    assert result["precision"] == 1
    assert result["recall"] == 1
    assert result["f1"] == 1
    assert result["jaccard"] == 1


def test_partial_prediction():
    result = compare_services(
        {"a", "b"}, {"a", "c"}, {"a", "b", "c"}
    )
    assert result["tp"] == 1
    assert result["fp"] == 1
    assert result["fn"] == 1
    assert result["f1"] == 0.5


def test_unknown_not_counted_as_false_positive():
    result = compare_services(
        {"a"}, set(), {"a", "b"}, {"a"}
    )
    assert result["fp"] == 0
    assert result["coverage"] == 0.5


def test_invalid_service():
    with pytest.raises(ValueError):
        compare_services({"x"}, set(), {"a"})


def test_error_increase():
    result = classify_impact(stage(), stage(error=0.5))
    assert "error_rate_increase" in result["impact_reasons"]


def test_latency_degradation():
    result = classify_impact(stage(), stage(latency=0.5))
    assert "latency_degradation" in result["impact_reasons"]


def test_minor_latency_change():
    result = classify_impact(stage(), stage(latency=0.015))
    assert result["status"] == "not_impacted"


def test_timeout_increase():
    result = classify_impact(stage(), stage(timeout=5))
    assert "timeout_increase" in result["impact_reasons"]


def test_availability_loss():
    result = classify_impact(stage(), stage(down=True))
    assert "availability_loss" in result["impact_reasons"]


def test_throughput_is_secondary():
    result = classify_impact(stage(), stage(rate=0.1))
    assert result["status"] == "not_impacted"
    assert "throughput_reduction" in result["secondary_effects"]


def test_missing_telemetry():
    result = classify_impact(stage(), stage(latency=None))
    assert result["status"] == "unknown"


def test_existing_topology_prediction():
    result = evaluate_experiment([])
    assert result["comparison"]["predicted"] == [
        "api-gateway", "order-service"
    ]
    assert result["comparison"]["coverage"] == 0
