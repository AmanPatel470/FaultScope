from __future__ import annotations

from collections import defaultdict
from datetime import datetime


def ratio(numerator, denominator):
    return numerator / denominator if denominator else None


def window_metrics(rows):
    labeled = [
        row for row in rows
        if row.get("ground_truth") in (0, 1)
    ]

    scored = [
        row for row in labeled
        if isinstance(row.get("alert"), bool)
    ]

    tp = sum(r["ground_truth"] == 1 and r["alert"] for r in scored)
    fp = sum(r["ground_truth"] == 0 and r["alert"] for r in scored)
    tn = sum(r["ground_truth"] == 0 and not r["alert"] for r in scored)
    fn = sum(r["ground_truth"] == 1 and not r["alert"] for r in scored)

    positives = sum(r["ground_truth"] == 1 for r in labeled)
    negatives = sum(r["ground_truth"] == 0 for r in labeled)

    return {
        "labeled_windows": len(labeled),
        "scored_windows": len(scored),
        "unscored_windows": len(labeled) - len(scored),
        "coverage": ratio(len(scored), len(labeled)),
        "positive_coverage": ratio(tp + fn, positives),
        "negative_coverage": ratio(tn + fp, negatives),
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "precision": ratio(tp, tp + fp),
        "recall": ratio(tp, tp + fn),
        "f1": ratio(2 * tp, 2 * tp + fp + fn),
        "false_positive_rate": ratio(fp, fp + tn),
    }


def parse_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def event_metrics(rows, event_starts):
    grouped = defaultdict(list)

    for row in rows:
        if row.get("ground_truth") == 1:
            key = (
                row["experiment_id"],
                row["service"],
                row["fault_type"],
            )
            grouped[key].append(row)

    events = []

    for key, windows in sorted(grouped.items()):
        experiment_id, service, fault_type = key

        scored = [
            r for r in windows
            if isinstance(r.get("alert"), bool)
        ]

        alerts = sorted(
            (r for r in scored if r["alert"]),
            key=lambda r: parse_time(r["window_end"]),
        )

        detected = bool(alerts)
        evaluable = bool(scored)
        delay = None

        if detected:
            onset = parse_time(event_starts[experiment_id])
            first_alert = parse_time(alerts[0]["window_end"])
            delay = (first_alert - onset).total_seconds()

            if delay < 0:
                raise ValueError("Alert precedes fault onset")

        events.append({
            "experiment_id": experiment_id,
            "service": service,
            "fault_type": fault_type,
            "positive_windows": len(windows),
            "scored_windows": len(scored),
            "evaluable": evaluable,
            "detected": detected,
            "status": (
                "detected" if detected else
                "missed" if evaluable else
                "unscorable"
            ),
            "detection_delay_seconds": delay,
        })

    detected_count = sum(e["detected"] for e in events)
    evaluable_count = sum(e["evaluable"] for e in events)

    delays = [
        e["detection_delay_seconds"]
        for e in events if e["detected"]
    ]

    return {
        "total_events": len(events),
        "evaluable_events": evaluable_count,
        "detected_events": detected_count,
        "missed_events": evaluable_count - detected_count,
        "unscorable_events": len(events) - evaluable_count,
        "event_coverage": ratio(evaluable_count, len(events)),
        "event_recall": ratio(detected_count, evaluable_count),
        "all_event_detection_rate": ratio(detected_count, len(events)),
        "mean_detection_delay_seconds": ratio(sum(delays), len(delays)),
        "events": events,
    }


def evaluate(rows, event_starts):
    fault_types = sorted({
        row["fault_type"] for row in rows
        if row.get("fault_type")
    })

    return {
        "window_metrics": window_metrics(rows),
        "event_metrics": event_metrics(rows, event_starts),
        "by_fault_type": {
            fault: {
                "window_metrics": window_metrics([
                    r for r in rows if r.get("fault_type") == fault
                ]),
                "event_metrics": event_metrics([
                    r for r in rows if r.get("fault_type") == fault
                ], event_starts),
            }
            for fault in fault_types
        },
    }
