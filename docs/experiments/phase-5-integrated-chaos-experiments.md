# Phase 5 â€” Integrated Live Chaos Experiments

## 1. Objective

Evaluate how controlled faults in Payment Service propagate through the FaultScope microservice architecture under reproducible gateway workloads.

The experiments measure request outcomes, response latency, concurrency saturation, service-level telemetry, anomaly observations and recovery after fault removal.

## 2. Experimental Configuration

Both experiments used the same seeded workload configuration:

| Parameter | Value |
| --- | --- |
| Target service | payment-service |
| Workload seed | 42 |
| Request rate | 2 requests/second |
| Stage duration | 60 seconds |
| Experiment stages | Normal, fault, recovery |
| Planned requests per stage | 120 |
| Planned requests per experiment | 360 |
| Maximum concurrency | 8 |
| Client request timeout | 10000 ms |
| Fault expiration | 80000 ms |
| Anomaly observation interval | 15000 ms |
| Prometheus query step | 5 seconds |

Workload SHA-256:

`abe212ee187a7945dbbd86553880db1134a38d02c1ee756e613654f4c82f1581`

The identical workload hash establishes reproducibility of the planned request sequence, not identical runtime outcomes or application state.

## 3. Experiment Identification

### Latency experiment

- Experiment ID: `26c98dbc-2be2-49a7-926c-5bd2d99dee2a`
- Fault type: latency
- Injected delay: 500 ms
- Environment: local development microservices with live monitoring

### Timeout experiment

- Experiment ID: `13446e2c-37f2-4f02-a440-dea7680c60b3`
- Fault type: timeout
- Injected delay: 3000 ms
- Started: 2026-12-09T17:19:40.502Z
- Ended: 2026-12-09T17:22:45.014Z

The timeout fault introduces a controlled delay exceeding the configured downstream request timeout rather than directly generating an HTTP 504 response.

## 4. Workload Results

| Fault-stage metric | Latency | Timeout |
| --- | ---: | ---: |
| Planned requests | 120 | 120 |
| Recorded outcomes | 120 | 120 |
| Successful responses | 120 | 7 |
| Successful orders | 98 | 0 |
| HTTP 504 responses | 0 | 87 |
| Skipped requests | 0 | 26 |
| Planned success rate | 100% | 5.83% |
| Mean response latency | 423.36 ms | 4584.11 ms |
| P95 response latency | 521.70 ms | 5013.83 ms |
| Peak concurrency | 2 | 8 |
| First successful recovery order | 23.21 ms | 16.44 ms |
| Cleanup verified | Yes | Yes |

The timeout experiment recorded 15 concurrency-limit skips and 11 unavailable order-reference skips.

Both experiments recorded every planned request outcome, including requests intentionally skipped by the workload executor.

## 5. Service-Level Latency Analysis

Prometheus samples were grouped by experiment stage. The first 30 seconds of each stage were excluded to reduce contamination from trailing metric windows.

The following values represent arithmetic means of sampled latency measurements, expressed in milliseconds.

Latency experiment

| Service | Normal | Fault | Recovery |
| --- | ---: | ---: | ---: |
| api-gateway | 8.9127 | 410.1901 | 8.3417 |
| auth-service | 0.7795 | 0.7256 | 0.7324 |
| inventory-service | 0.7042 | 0.7209 | 0.6497 |
| notification-service | 0.8532 | 0.9276 | 0.8279 |
| order-service | 5.1418 | 403.2359 | 4.7670 |
| payment-service | 0.9063 | 463.4901 | 0.9416 |

Payment, Order and Gateway experienced substantial latency increases while the other services maintained relatively stable response latency.

No HTTP 5xx errors were observed in the analyzed windows.

Timeout experiment

| Service | Normal | Fault | Recovery |
| --- | ---: | ---: | ---: |
| api-gateway | 7.8184 | 4501.9338 | 7.6160 |
| auth-service | 0.7092 | 0.7014 | 0.7169 |
| inventory-service | 0.6532 | 0.6995 | 0.6225 |
| notification-service | 0.8327 | 0.6579 | 0.8296 |
| order-service | 4.5617 | 4497.8076 | 4.4134 |
| payment-service | 0.8878 | 0.8268 | 0.8800 |

The mean sampled HTTP 5xx ratios were 91.0021% for Gateway and 90.9825% for Order Service during the timeout fault.

Payment Service's completed-response latency remained low despite the injected fault. Requests abandoned before response completion may not contribute to the HTTP duration histogram.

Its reduced completion rate and increased active request count provide complementary evidence of operational impairment.

## 6. Throughput and Concurrency Impact

Timeout experiment completed request rates:

| Service | Normal | Fault | Recovery |
| --- | ---: | ---: | ---: |
| api-gateway | 2.0000 | 1.5467 | 2.0000 |
| auth-service | 2.0000 | 1.5467 | 2.0000 |
| inventory-service | 1.7133 | 2.9400 | 1.7200 |
| notification-service | 1.7267 | 0.1333 | 1.7133 |
| order-service | 2.0000 | 1.5400 | 2.0000 |
| payment-service | 1.7200 | 0.1333 | 1.7267 |

Mean sampled active requests during the timeout fault:

- API Gateway: 7.1667
- Order Service: 7.0000
- Payment Service: 6.5000

The increased inventory traffic is consistent with compensating operations. Reduced notification traffic is consistent with unsuccessful order creation.

These interpretations require operation-level evidence before transactional correctness can be established.

## 7. Observed Dependency Impact

The experiments demonstrate two distinct degradation patterns.

The latency fault propagated performance degradation from Payment Service to Order Service and API Gateway without preventing successful order creation.

The timeout fault produced functional failures, reduced completed throughput, concurrency saturation and secondary workload changes.

Observed impact categories:

- Direct injected fault: Payment Service.
- Upstream operational degradation: Order Service and API Gateway.
- Secondary workload changes: Auth, Inventory and Notification.

These observations provide evidence for subsequent blast radius evaluation. They do not independently establish prediction accuracy.

## 8. Live Anomaly Observations

Across the two integrated experiments, 150 service-level anomaly observations were collected.

The final timeout-stage snapshot contained the following predictions:

| Service | Anomaly score | Threshold | Prediction |
| --- | ---: | ---: | --- |
| api-gateway | 0.748347 | 0.623117 | Anomalous |
| auth-service | 0.672579 | 0.634829 | Anomalous |
| order-service | 0.770624 | 0.632305 | Anomalous |
| payment-service | 0.745746 | 0.640399 | Anomalous |
| inventory-service | 0.616391 | 0.647892 | Normal |
| notification-service | 0.675645 | 0.639047 | Anomalous |

Payment, Order and Gateway were flagged during the observed functional degradation.

Auth and Notification were also flagged, potentially reflecting workload changes or differences between the synthetic training distribution and the live environment.

Anomaly scores measure unusual behavior. They are not failure probabilities or predictions of future failures.

The observations use potentially overlapping 30-second feature windows. They are diagnostic evidence rather than independent statistical benchmark samples.

Formal precision, recall, F1, false-positive rate, event recall and detection-delay comparisons remain pending.

## 9. Recovery and Safety

Both integrated experiments completed with verified fault cleanup.

The timeout experiment restored all 120 recovery-stage requests to successful responses, including 98 successful order creations.

All six microservice Prometheus targets remained scrapeable in the analyzed windows.

The recovery measurement represents elapsed time from fault cleanup initiation to the first successful order response. It does not establish complete system-wide recovery or transactional consistency.

After completing both experiments, Payment Service was restarted with chaos injection disabled.

Verification:

- Payment health endpoint returned status `ok`.
- Internal chaos status endpoint returned HTTP 404.

## 10. Persistent Evidence

Each integrated experiment produces eight evidence files:

- `metadata.json`
- `experiment-plan.json`
- `preflight.json`
- `events.jsonl`
- `requests.jsonl`
- `anomalies.jsonl`
- `prometheus.json`
- `summary.json`

Generated experiment evidence is stored under `chaos-simulator/results/`, which is excluded from version control.

The experiment scripts, tests,
