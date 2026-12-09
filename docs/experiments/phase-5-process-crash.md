# Phase 5 — Controlled Process Crash and Recovery

## Objective

Validate FaultScope against an actual microservice process failure using a reproducible gateway workload, controlled process termination, automatic restart, live telemetry collection, and business-level recovery measurements.

## Implementation

The crash experiment introduces four main components:

- `process-supervisor.js`: Manages the lifecycle of an owned child process, including startup, termination, restart, health verification, and cleanup.
- `crash-controller.js`: Coordinates controlled downtime and bounded recovery attempts.
- `crash-experiment-runner.js`: Executes deterministic normal, fault, and recovery workload stages.
- `run-crash-experiment.js`: Integrates process supervision, gateway traffic, Prometheus telemetry, anomaly monitoring, and persistent experimental evidence.

The executable requires explicit crash and inventory confirmation. Windows TCP listener ownership verification prevents the experiment from accepting an unrelated process as its supervised service.

## Experimental configuration

| Parameter | Value |
| --- | --- |
| Experiment ID | df964039-8ae1-40ee-acc2-d34a2d953841 |
| Date | 2026-12-09 |
| Target | payment-service |
| Fault type | Process crash |
| Platform | Windows |
| Workload seed | 42 |
| Request rate | 2 requests/second |
| Stage duration | 60 seconds |
| Requested downtime | 75 seconds |
| Planned requests | 360 |
| Maximum concurrency | 8 |
| Client request timeout | 10 seconds |
| Anomaly observation interval | 15 seconds |
| Prometheus query step | 5 seconds |

Workload SHA-256:

`abe212ee187a7945dbbd86553880db1134a38d02c1ee756e613654f4c82f1581`

The same deterministic workload plan was used for the normal, fault, and recovery stages and matches the previous integrated latency and timeout experiments.

## Live workload results

| Metric | Normal | Fault | Recovery |
| --- | --- | --- | --- |
| Planned requests | 120 | 120 | 120 |
| Recorded outcomes | 120 | 120 | 120 |
| Dispatched requests | 120 | 107 | 120 |
| Successful responses | 120 | 0 | 120 |
| Successful orders | 98 | 0 | 98 |
| HTTP 502 | 0 | 98 | 0 |
| HTTP 503 | 0 | 9 | 0 |
| Skipped requests | 0 | 13 | 0 |
| Client timeouts | 0 | 0 | 0 |
| Mean latency (ms) | 18.81 | 402.85 | 18.99 |
| P50 latency (ms) | 19.17 | 431.76 | 18.76 |
| P95 latency (ms) | 23.94 | 496.04 | 26.68 |
| P99 latency (ms) | 32.89 | 511.48 | 53.83 |
| Planned success rate | 100% | 0% | 100% |

All 360 planned request outcomes were recorded. Thirteen fault-stage requests were skipped because their referenced order creation requests had failed.

The fault-stage mean response latency increased approximately 21.4 times relative to the normal stage.

## Process recovery

| Metric | Observed value |
| --- | --- |
| Requested downtime | 75.000 seconds |
| Intentional downtime | 75.012 seconds |
| Actual downtime until verified recovery | 78.980 seconds |
| Automatic restart duration | 3.967 seconds |
| Recovery attempts | 1 |
| Recovery errors | 0 |
| First successful recovery-stage order | 55.50 ms after recovery workload began |
| Crash to first successful recovery order | Approximately 81.79 seconds |

The Payment Service process was terminated using SIGKILL and automatically restarted. The recovered process passed health and ownership verification.

All 98 planned order creation requests succeeded during the recovery stage.

The supervised process was deliberately stopped during final experiment cleanup. Restoring the regular Payment Service is a separate operational step.

## Live telemetry

The experiment collected:

- 360 recorded workload outcomes.
- 14 anomaly monitoring snapshots.
- 84 successful anomaly API observations.
- Zero failed anomaly API observations.
- Two transition snapshots.
- Eight successful Prometheus range queries.
- Zero failed or empty Prometheus metric queries.

Successful telemetry collection does not independently establish complete metric coverage or correct anomaly classification.

## Anomaly detection observations

The following values were observed in a late fault-stage snapshot:

| Service | Score | Threshold | Classification |
| --- | --- | --- | --- |
| api-gateway | 0.748347 | 0.623117 | Anomalous |
| auth-service | 0.672579 | 0.634829 | Anomalous |
| order-service | 0.770624 | 0.632305 | Anomalous |
| payment-service | N/A | N/A | No data |
| inventory-service | 0.591998 | 0.647892 | Normal |
| notification-service | 0.675645 | 0.639047 | Anomalous |

The Payment Service initially produced an anomalous score using recent request metrics. Subsequent observations returned `no_data` after recent request metrics became unavailable.

This demonstrates a limitation of feature-based anomaly detection during complete process unavailability. Missing feature windows must not be interpreted as normal predictions or zero anomaly scores.

Availability monitoring using Prometheus `up` should complement behavioural anomaly detection.

## Observed failure propagation

The Payment Service process failure prevented successful order creation.

The Order Service and API Gateway exhibited error rates of 100% in later sampled fault windows.

Notification Service request throughput dropped to zero in later observations. Inventory and Auth continued processing requests.

Auth was classified as anomalous despite continuing to serve requests. Inventory was classified as normal, although its request throughput changed.

Anomalous behaviour, direct process unavailability, and downstream business failure are distinct outcomes.

These observations are preliminary evidence for subsequent predicted-versus-observed blast radius evaluation.

## Comparison with previous live experiments

| Fault | Fault-stage success rate | Mean fault response latency |
| --- | --- | --- |
| HTTP 500 | 0% | 4.43 ms |
| Latency injection | 100% | 423.36 ms |
| Timeout injection | 5.83% | 4584.11 ms |
| Process crash | 0% | 402.85 ms |

The HTTP 500 experiment used direct Payment Service traffic. The other experiments used deterministic gateway workloads. Direct-service and gateway latency measurements should not be treated as equivalent.

## Evidence artifacts

The executable writes experiment metadata, workload plans, process lifecycle events, request outcomes, anomaly observations, Prometheus telemetry, process logs, and a final summary into a UUID-specific local results directory.

Raw experimental evidence is excluded from Git. The report records measured results without presenting generated or synthetic values as live evidence.

## Validation

The chaos simulator regression suite passed 277 tests before live execution.

The live experiment completed successfully with verified process termination, automatic restart, complete workload accounting, and successful cleanup.

The cumulative distinct test count across development phases is 687. This is not a claim that all 687 tests were executed together in a single regression run.

## Independent Prometheus availability verification

Prometheus independently confirmed Payment Service unavailability during the controlled process crash.

| Monitoring target | Total samples | Up samples | Down samples |
| --- | --- | --- | --- |
| api-gateway | 43 | 43 | 0 |
| auth-service | 43 | 43 | 0 |
| order-service | 43 | 43 | 0 |
| payment-service | 43 | 27 | 16 |
| inventory-service | 43 | 43 | 0 |
| notification-service | 43 | 43 | 0 |
| prometheus | 43 | 43 | 0 |

Payment Service was available in 62.79% of the collected samples and unavailable in 37.21%.

The 16 down samples at five-second query intervals are consistent with the independently measured process downtime of 78.980 seconds.

All other monitoring targets remained scrape-accessible throughout the sampled experiment period.

This demonstrates that process availability and successful business operations are distinct: Order Service and API Gateway remained available while experiencing propagated request failures.

Following experiment cleanup, the regular Payment Service was restarted successfully. Gateway health verification confirmed that all five downstream microservices were operational.

## Limitations

- The experiment represents one controlled local crash run.
- Automatic recovery cannot be guaranteed if the experiment supervisor itself is forcibly terminated.
- Payment Service uses in-memory state; process recovery does not establish persistence or restoration of previous payment records.
- Anomaly observations use overlapping trailing windows and are not independent benchmark samples.
- Missing anomaly features require explicit handling.
- The deployed Isolation Forest model was trained on synthetic normal workloads.
- The calibrated target false-positive rate is not a measured live false-positive rate.
- Formal anomaly detection accuracy and blast radius accuracy are evaluated separately.

## Conclusion

FaultScope successfully executed a controlled Payment Service process crash, maintained deterministic workload accounting, automatically restarted the failed service, and restored successful order processing.

The experiment also identified the need to combine service availability monitoring with feature-based anomaly detection and to distinguish direct service failure from propagated behavioural changes.
