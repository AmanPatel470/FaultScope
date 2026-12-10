# Phase 5 - Live Blast Radius Evaluation

## Objective

Compare dependency graph predictions against observed
service degradation during controlled live fault experiments.

## Methodology

- Target: payment-service.
- Faults: latency, timeout and controlled process crash.
- Prediction: existing Phase 3 dependency graph.
- Telemetry: non-overlapping 30-second windows.
- Compare fully contained normal and fault windows.
- Exclude the injected service from propagation accuracy.
- Report missing evidence separately.

## Impact Criteria

- Availability loss.
- Error rate increase of at least 5 percentage points.
- Average latency at least doubled with a 50ms absolute increase.
- Timeout count increase of at least one.
- Throughput changes of at least 30% reported separately.

## Results

| Experiment | TP | TN | FP | FN | F1 | Jaccard |
|---|---:|---:|---:|---:|---:|---:|
| Latency | 2 | 3 | 0 | 0 | 1.0 | 1.0 |
| Timeout | 2 | 3 | 0 | 0 | 1.0 | 1.0 |
| Crash | 2 | 3 | 0 | 0 | 1.0 | 1.0 |
| Combined | 6 | 9 | 0 | 0 | 1.0 | 1.0 |

The predicted affected services were order-service and
api-gateway in all three experiments.

Both exhibited primary degradation under the selected
criteria in every experiment.

Inventory and notification exhibited secondary throughput
changes during timeout and crash experiments.

## Validation

- 12 new evaluation tests passed.
- 103 total blast radius regression tests passed.
- Implementation commit: 8eedb62.

## Limitations

- Only three experiments targeting one service.
- Short observation windows.
- Exploratory thresholds selected after initial experiments.
- Missing timeout series may be represented by fallback zeros.
- Results do not establish general production accuracy.
- Heuristic risk scores are not calibrated probabilities.
- Secondary throughput effects are excluded from primary
  propagation accuracy.
- Reported coverage uses deployment-compatible telemetry.

## Conclusion

The existing dependency graph correctly identified primary
failure propagation in these three controlled experiments.
Broader validation requires additional fault targets,
workload intensities and repeated independent experiments.
