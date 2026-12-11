from __future__ import annotations

import math
from collections import defaultdict
from datetime import datetime

import numpy as np

from anomaly_engine.features import FEATURE_NAMES, WINDOW_SECONDS
from anomaly_engine.baseline import RollingBaselineDetector
from anomaly_engine.calibration import calibrate_threshold


POLICIES = {
    "strict": "strict_eligible",
    "deployment_compatible": "compatible_eligible",
}


def parse_time(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def raw_features(rows):
    return np.asarray(
        [[row[name] for name in FEATURE_NAMES] for row in rows],
        dtype=float,
    )


def group_rows(rows):
    groups = defaultdict(list)
    seen = set()

    for row in rows:
        end = parse_time(row["window_end"])
        key = (row["service"], end)

        if key in seen:
            raise ValueError(f"Duplicate window: {key}")

        seen.add(key)
        groups[row["service"]].append(row)

    for service in groups:
        groups[service].sort(
            key=lambda r: parse_time(r["window_end"])
        )

    return groups


def score_isolation(rows, detector, policy="deployment_compatible"):
    eligibility = POLICIES[policy]
    output = []

    for service, windows in group_rows(rows).items():
        eligible = [
            row for row in windows
            if row.get(eligibility) is True
        ]

        predictions = {}

        if eligible:
            scores, alerts = detector.predict(
                service, raw_features(eligible)
            )

            for row, score, alert in zip(eligible, scores, alerts):
                predictions[row["window_end"]] = (
                    float(score), bool(alert)
                )

        for row in windows:
            score, alert = predictions.get(
                row["window_end"], (None, None)
            )

            output.append({
                **row,
                "detector": "isolation_forest",
                "score": score,
                "alert": alert,
                "threshold": float(detector.thresholds[service]),
                "scoring_reason": (
                    "scored" if score is not None
                    else "ineligible_telemetry"
                ),
            })

    return output


def continuous_segments(windows, eligibility):
    segment = []

    for row in windows:
        if row.get(eligibility) is not True:
            if segment:
                yield segment
                segment = []
            continue

        if segment:
            previous = segment[-1]

            gap = (
                parse_time(row["window_end"])
                - parse_time(previous["window_end"])
            ).total_seconds()

            same_experiment = (
                row.get("experiment_id")
                == previous.get("experiment_id")
            )

            if gap != WINDOW_SECONDS or not same_experiment:
                yield segment
                segment = []

        segment.append(row)

    if segment:
        yield segment


def score_baseline(
    rows, detectors, thresholds,
    policy="deployment_compatible"
):
    eligibility = POLICIES[policy]
    output = []

    for service, windows in group_rows(rows).items():
        predictions = {}

        for segment in continuous_segments(windows, eligibility):
            scores = detectors[service].score(
                raw_features(segment)
            )

            for row, score in zip(segment, scores):
                if math.isfinite(score):
                    predictions[row["window_end"]] = float(score)

        threshold = float(thresholds[service])

        for row in windows:
            score = predictions.get(row["window_end"])

            if row.get(eligibility) is not True:
                reason = "ineligible_telemetry"
            elif score is None:
                reason = "insufficient_continuous_history"
            else:
                reason = "scored"

            output.append({
                **row,
                "detector": "rolling_baseline",
                "score": score,
                "alert": score > threshold if score is not None else None,
                "threshold": threshold,
                "scoring_reason": reason,
            })

    return output


def fit_baselines(
    train_frames,
    calibration_frames,
    target_fpr=0.01,
    *,
    history_frames=None,
):
    detectors = {}
    thresholds = {}

    for service, train in train_frames.items():
        calibration = calibration_frames[service]

        history = (
            history_frames[service]
            if history_frames is not None
            else None
        )

        frames = [train, calibration]

        if history is not None:
            frames.append(history)

        for frame in frames:
            if "label" in frame and frame["label"].astype(bool).any():
                raise ValueError(
                    "Fault labels in normal fitting data"
                )

        train_raw = raw_features(
            train.to_dict("records")
        )

        calibration_raw = raw_features(
            calibration.to_dict("records")
        )

        detector = RollingBaselineDetector(
            window=120,
            floor_fraction=0.5,
        ).fit(train_raw)

        if history is not None:
            history_raw = raw_features(
                history.to_dict("records")
            )

            if len(history_raw) < detector.window:
                raise ValueError(
                    "Insufficient calibration history"
                )

            combined = np.concatenate(
                [
                    history_raw[-detector.window:],
                    calibration_raw,
                ],
                axis=0,
            )

            scores = detector.score(combined)[
                detector.window:
            ]

        else:
            scores = detector.score(calibration_raw)

        thresholds[service] = calibrate_threshold(
            scores,
            target_fpr,
        )

        detectors[service] = detector

    return detectors, thresholds


def matched_scoring_rows(first, second):
    def index(rows):
        result = {}

        for row in rows:
            key = (
                row["experiment_id"],
                row["service"],
                parse_time(row["window_end"]),
            )

            if key in result:
                raise ValueError(f"Duplicate prediction: {key}")

            result[key] = row

        return result

    left = index(first)
    right = index(second)

    if set(left) != set(right):
        raise ValueError("Detector datasets do not match")

    matched_left = []
    matched_right = []

    for key in sorted(left):
        a, b = left[key], right[key]

        if a.get("ground_truth") != b.get("ground_truth"):
            raise ValueError("Ground truth mismatch")

        if (
            isinstance(a.get("alert"), bool)
            and isinstance(b.get("alert"), bool)
        ):
            matched_left.append(a)
            matched_right.append(b)

    return matched_left, matched_right
