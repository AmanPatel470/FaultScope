from datetime import datetime, timedelta, timezone

import numpy as np
import pytest

from anomaly_engine.features import FEATURE_NAMES
from anomaly_engine.baseline import RollingBaselineDetector
from evaluation.live.detectors import (
    group_rows,
    continuous_segments,
    score_isolation,
    score_baseline,
    matched_scoring_rows,
)


SERVICE = "payment-service"


def row(index, eligible=True, experiment="exp-1"):
    end = datetime(2026, 12, 10, tzinfo=timezone.utc)
    end += timedelta(seconds=30 * index)

    return {
        **{name: 0.0 for name in FEATURE_NAMES},
        "service": SERVICE,
        "experiment_id": experiment,
        "window_end": end.isoformat(),
        "compatible_eligible": eligible,
        "strict_eligible": eligible,
        "ground_truth": 0,
    }


class FakeIsolation:
    thresholds = {SERVICE: 0.6}

    def predict(self, service, features):
        return (
            np.full(len(features), 0.7),
            np.full(len(features), True),
        )


def test_isolation_scoring():
    result = score_isolation(
        [row(1), row(2, False)],
        FakeIsolation(),
    )

    assert result[0]["alert"] is True
    assert result[1]["alert"] is None


def test_duplicate_windows_rejected():
    with pytest.raises(ValueError):
        group_rows([row(1), row(1)])


def test_missing_window_breaks_history():
    segments = list(continuous_segments(
        [row(1), row(2), row(4)],
        "compatible_eligible",
    ))

    assert [len(s) for s in segments] == [2, 1]


def test_ineligible_window_breaks_history():
    segments = list(continuous_segments(
        [row(1), row(2, False), row(3)],
        "compatible_eligible",
    ))

    assert [len(s) for s in segments] == [1, 1]


def test_experiment_boundary_breaks_history():
    segments = list(continuous_segments(
        [row(1), row(2, experiment="exp-2")],
        "compatible_eligible",
    ))

    assert [len(s) for s in segments] == [1, 1]


def test_baseline_requires_120_previous_windows():
    detector = RollingBaselineDetector(window=120)
    detector.fit(np.zeros((150, 5)))

    result = score_baseline(
        [row(i) for i in range(121)],
        {SERVICE: detector},
        {SERVICE: 1.0},
    )

    assert all(r["alert"] is None for r in result[:120])
    assert result[120]["alert"] is False


def test_baseline_gap_resets_history():
    detector = RollingBaselineDetector(window=120)
    detector.fit(np.zeros((150, 5)))

    result = score_baseline(
        [row(i) for i in range(120)] + [row(121)],
        {SERVICE: detector},
        {SERVICE: 1.0},
    )

    assert all(r["alert"] is None for r in result)


def test_matched_scoring():
    first = [
        {**row(1), "alert": True},
        {**row(2), "alert": False},
    ]

    second = [
        {**row(1), "alert": False},
        {**row(2), "alert": None},
    ]

    a, b = matched_scoring_rows(first, second)

    assert len(a) == len(b) == 1
    assert a[0]["alert"] is True
    assert b[0]["alert"] is False


def test_mismatched_datasets_rejected():
    with pytest.raises(ValueError):
        matched_scoring_rows([row(1)], [row(2)])


def test_mismatched_labels_rejected():
    with pytest.raises(ValueError):
        matched_scoring_rows(
            [row(1)],
            [{**row(1), "ground_truth": 1}],
        )


def test_calibration_preserves_supplied_history():
    import pandas as pd

    from evaluation.live.detectors import fit_baselines

    train = pd.DataFrame(
        np.zeros((150, 5)),
        columns=FEATURE_NAMES,
    )

    history = pd.DataFrame(
        np.zeros((120, 5)),
        columns=FEATURE_NAMES,
    )

    calibration = pd.DataFrame(
        np.zeros((100, 5)),
        columns=FEATURE_NAMES,
    )

    detectors, thresholds = fit_baselines(
        {SERVICE: train},
        {SERVICE: calibration},
        history_frames={SERVICE: history},
    )

    assert SERVICE in detectors
    assert thresholds[SERVICE] == 0.0


def test_calibration_rejects_insufficient_history():
    import pandas as pd

    from evaluation.live.detectors import fit_baselines

    train = pd.DataFrame(
        np.zeros((150, 5)),
        columns=FEATURE_NAMES,
    )

    history = train.iloc[:119]
    calibration = train.iloc[:100]

    with pytest.raises(
        ValueError,
        match="Insufficient calibration history",
    ):
        fit_baselines(
            {SERVICE: train},
            {SERVICE: calibration},
            history_frames={SERVICE: history},
        )


def test_calibration_rejects_faults_in_history():
    import pandas as pd

    from evaluation.live.detectors import fit_baselines

    train = pd.DataFrame(
        np.zeros((150, 5)),
        columns=FEATURE_NAMES,
    )

    history = train.iloc[:120].copy()
    history["label"] = 1

    with pytest.raises(
        ValueError,
        match="Fault labels",
    ):
        fit_baselines(
            {SERVICE: train},
            {SERVICE: train},
            history_frames={SERVICE: history},
        )
