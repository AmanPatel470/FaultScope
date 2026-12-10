# Phase 5 - Extended Live Anomaly Evaluation

## Objective

Evaluate the existing synthetic-trained Isolation Forest
and rolling median/MAD baseline using live service telemetry
without modifying their original thresholds.

## Extended workload

- Experiment: 07564bbd-ba26-4fc6-b762-6e32ee17c4de
- Seed: 101
- Duration: 90 minutes
- Request rate: 2 requests/second
- Planned and recorded outcomes: 10800
- Dispatched requests: 10740
- Successful responses: 7563
- Unauthorized responses: 3177
- Skipped requests: 60

## Authentication disruption

The first unauthorized response occurred at request 7201,
exactly 3600 seconds after workload execution began.

JWT expiration prevented authenticated business requests
from reaching downstream services.

The workload client was updated to renew tokens proactively,
with shared concurrent renewal and cancellation handling.

Fix commit: cb7c509

All 277 existing chaos simulator tests and eight dedicated
token renewal tests passed in separate test runs.

Live token renewal has not yet been verified.

## Normal telemetry evaluation

The pre-expiration period contained 714 eligible normal
windows under the deployment-compatible policy.

Isolation Forest results:

- Scored windows: 714
- False positives: 595
- True negatives: 119
- False-positive rate: 83.33%
- Coverage: 100%

Five services produced alerts on every normal window.
Inventory produced no false alerts.

The previous 15-minute normal experiment also produced
an 83.33% false-positive rate.

These findings indicate poor transfer of the original
synthetic-calibrated model to the tested live workload.

## Continuous authentication disruption evaluation

Total extracted windows: 1074

Ground truth:

- Normal windows: 714
- Downstream disruption windows: 236
- Unlabeled windows: 124

Gateway and Auth were deliberately left unlabeled during
the disruption. Transition windows were excluded.

### Matched positive-window comparison

| Metric | Isolation Forest | Rolling baseline |
|---|---:|---:|
| Scored positive windows | 236 | 236 |
| True positives | 177 | 234 |
| False negatives | 59 | 2 |
| Recall | 75.00% | 99.15% |
| F1 | 85.71% | 99.57% |
| Impacted services detected | 3/4 | 4/4 |

First positive alert window ended 53.538 seconds after
the disruption began for detected services.

The rolling baseline detected inventory traffic loss,
which Isolation Forest missed entirely.

## Limitations

- Authentication expiration was an unplanned disruption,
  not a controlled payment fault.
- Labels represent downstream traffic disruption rather
  than independently verified service failures.
- All extracted windows required timeout fallback.
- Strict telemetry eligibility was zero.
- The rolling baseline requires 120 historical windows.
- No normal windows were scored by the rolling baseline.
- Matched precision and F1 are based only on positive
  windows and cannot establish overall detector quality.
- Baseline false-positive rate remains undefined.
- Isolation Forest was already alerting before expiration.
- Alert delay is measured retrospectively using window
  end timestamps, not online alert delivery.
- No live retraining or recalibration was performed.
- A complete live-trained, independently calibrated
  benchmark remains outstanding.

## Conclusion

The extended experiment exposed both a workload-client
authentication limitation and poor synthetic-to-live
model transfer.

The rolling baseline showed stronger sensitivity to
the observed downstream traffic disruption.

These results are exploratory live validation and do
not establish production-grade anomaly detection accuracy.
