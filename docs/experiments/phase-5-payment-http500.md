
# Phase 5 — Payment Service HTTP 500 Experiment

## Experiment metadata

- Date: December 9, 2026
- Experiment ID: 3db95117-f1b9-4a33-a02f-1d9232a269ba
- Target: payment-service
- Fault type: HTTP 500
- Environment: Local live microservices
- Telemetry: Prometheus and OpenTelemetry
- Detector: Isolation Forest
- Workload: Direct payment requests
- Target workload rate: 2 requests per second
- Workload seed: Not configured
- Normal stage: 60 seconds
- Fault stage: 60 seconds
- Recovery stage: 60 seconds
- Automatic fault expiration: 70 seconds

## Objective

Validate controlled HTTP 500 injection, automatic safety
limits, application recovery, persistent evidence collection
and live anomaly detection behaviour.

## HTTP results

| Stage    | Requests | HTTP 201 | HTTP 500 | Mean latency |
| -------- | -------: | -------: | -------: | -----------: |
| Normal   |      118 |      118 |        0 |      8.67 ms |
| Fault    |      119 |        0 |      119 |      4.43 ms |
| Recovery |      118 |      118 |        0 |      4.57 ms |

Total requests: 355

All 355 requests matched their expected stage-specific
responses. Injected failures also matched the expected
CHAOS_INJECTED_FAILURE error code.

The experiment passed its HTTP validation criteria.

## Recovery

- Cleanup verified: true
- Activation uncertainty: false
- Remaining active fault: none
- Recovery time: 23.42 ms

Recovery time is measured from cleanup initiation to the
first successful payment response. It does not represent
process restart time or full-system recovery.

## Live anomaly detection observations

| Stage    | Observations | Score    | Threshold | Prediction |
| -------- | ------------ | -------- | --------- | ---------- |
| Normal   | 2            | 0.684212 | 0.640399  | Anomalous  |
| Fault    | 2            | 0.733975 | 0.640399  | Anomalous  |
| Recovery | 2            | 0.684212 | 0.640399  | Anomalous  |

The anomaly score increased during the injected failure
and returned to its previous level after recovery.

However, the existing synthetic-trained model also
classified normal and recovery traffic as anomalous.

A likely contributing factor is distribution shift
between synthetic training data and the live workload.

## Preliminary diagnostic metrics

Based on the six stage-labelled observations:

- True positives: 2
- False positives: 4
- True negatives: 0
- False negatives: 0
- Precision: 33.33%
- Recall: 100%
- F1-score: 50%
- False positive rate: 100%

These observations are insufficient for a statistically
valid evaluation. Telemetry windows may overlap.

The results must not be interpreted as general model
accuracy or compared directly with the Phase 4 benchmark.

## Evidence collection

The runner generated:

- metadata.json
- requests.jsonl
- events.jsonl
- anomaly.jsonl
- prometheus.json
- summary.json

All 355 request records were persisted.

Prometheus returned series for request rate, error
throughput, p95 latency and service availability without
reported query errors.

Raw experiment evidence is stored locally under
chaos-simulator/results/ and excluded from Git.

## Limitations

- Only one experiment was performed.
- Only Payment Service was directly exercised.
- The workload was not seeded.
- Anomaly observations were sparse and potentially overlapping.
- No downstream blast radius was evaluated.
- No live rolling baseline comparison was performed.
- Prometheus query success does not establish complete
  telemetry coverage.
- The errorRate Prometheus query represents errors per
  second, not an error fraction.

## Conclusion

Controlled HTTP 500 injection and payment recovery were
successfully demonstrated in the live local environment.

The experiment also exposed false positives in the
synthetic-trained anomaly detector.

Future evaluation will use reproducible workloads,
separate live calibration and test datasets, multiple
fault scenarios and comparison against the rolling
statistical baseline.
