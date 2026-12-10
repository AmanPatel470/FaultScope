from __future__ import annotations

from statistics import median

from blast_radius.graph_builder import load_graph
from blast_radius.impact_analyzer import analyze_failure
from blast_radius.risk_scoring import score_failure


def ratio(a, b):
    return a / b if b else None


def compare_services(predicted, observed, universe, unknown=()):
    predicted = set(predicted)
    observed = set(observed)
    universe = set(universe)
    unknown = set(unknown)

    if not (predicted | observed | unknown) <= universe:
        raise ValueError("Unknown service in evaluation")

    if observed & unknown:
        raise ValueError("Observed and unknown services overlap")

    eligible = universe - unknown
    p = predicted & eligible
    o = observed & eligible

    tp = p & o
    fp = p - o
    fn = o - p
    tn = eligible - (p | o)

    return {
        "predicted": sorted(predicted),
        "observed": sorted(observed),
        "unknown": sorted(unknown),
        "true_positives": sorted(tp),
        "false_positives": sorted(fp),
        "false_negatives": sorted(fn),
        "true_negatives": sorted(tn),
        "tp": len(tp),
        "fp": len(fp),
        "fn": len(fn),
        "tn": len(tn),
        "precision": ratio(len(tp), len(tp) + len(fp)),
        "recall": ratio(len(tp), len(tp) + len(fn)),
        "f1": ratio(2 * len(tp), 2 * len(tp) + len(fp) + len(fn)),
        "jaccard": ratio(len(tp), len(p | o)),
        "coverage": ratio(len(eligible), len(universe)),
    }


def summarize_stage(rows):
    result = {}

    for feature in (
        "request_rate",
        "error_rate",
        "avg_latency",
        "p95_latency",
        "timeout_count",
    ):
        values = [
            r[feature] for r in rows
            if r.get("compatible_eligible") is True
            and r.get(feature) is not None
        ]

        result[feature] = median(values) if values else None

    result["unavailable"] = any(
        r.get("service_up") == 0
        or r.get("window_min_up") == 0
        for r in rows
    )

    result["windows"] = len(rows)
    return result


def classify_impact(normal, fault):
    reasons = []
    secondary = []

    if fault["unavailable"]:
        reasons.append("availability_loss")

    n_error = normal["error_rate"]
    f_error = fault["error_rate"]

    if n_error is not None and f_error is not None:
        if f_error - n_error >= 0.05:
            reasons.append("error_rate_increase")

    n_latency = normal["avg_latency"]
    f_latency = fault["avg_latency"]

    if n_latency is not None and f_latency is not None:
        if f_latency >= 2 * n_latency and f_latency - n_latency >= 0.05:
            reasons.append("latency_degradation")

    n_timeout = normal["timeout_count"]
    f_timeout = fault["timeout_count"]

    if n_timeout is not None and f_timeout is not None:
        if f_timeout - n_timeout >= 1:
            reasons.append("timeout_increase")

    n_rate = normal["request_rate"]
    f_rate = fault["request_rate"]

    if n_rate is not None and f_rate is not None and n_rate > 0:
        change = (f_rate - n_rate) / n_rate

        if change <= -0.30:
            secondary.append("throughput_reduction")
        elif change >= 0.30:
            secondary.append("throughput_increase")

    complete = all(
        stage[feature] is not None
        for stage in (normal, fault)
        for feature in (
            "error_rate",
            "avg_latency",
            "timeout_count",
        )
    )

    status = (
        "impacted" if reasons else
        "not_impacted" if complete else
        "unknown"
    )

    return {
        "status": status,
        "impact_reasons": reasons,
        "secondary_effects": secondary,
    }


def evaluate_experiment(rows, target="payment-service", graph=None):
    graph = load_graph() if graph is None else graph

    analysis = analyze_failure(graph, target)
    risk = score_failure(graph, target, analysis=analysis)

    predicted = {item.service for item in analysis.affected}
    universe = set(graph.nodes) - {target}

    observed = set()
    unknown = set()
    details = {}

    for service in sorted(graph.nodes):
        normal = summarize_stage([
            r for r in rows
            if r["service"] == service and r["stage"] == "normal"
        ])

        fault = summarize_stage([
            r for r in rows
            if r["service"] == service and r["stage"] == "fault"
        ])

        impact = classify_impact(normal, fault)

        details[service] = {
            "normal": normal,
            "fault": fault,
            **impact,
        }

        if service == target:
            continue

        if impact["status"] == "impacted":
            observed.add(service)
        elif impact["status"] == "unknown":
            unknown.add(service)

    return {
        "target_service": target,
        "prediction": analysis.to_dict(),
        "heuristic_risk": risk.to_dict(),
        "comparison": compare_services(
            predicted, observed, universe, unknown
        ),
        "service_details": details,
    }
