# Phase 5.4 — Reproducible Live Workload Generation

## 1. Objective

Implement and validate a deterministic workload generation system capable of producing reproducible HTTP traffic through the FaultScope API Gateway while maintaining bounded concurrency, cancellation support, complete request accounting and persistent experiment evidence.

## 2. Implementation

The workload system consists of four components:

- `chaos-simulator/lib/seeded-workload.js`: deterministic workload planning, seeded random number generation, inventory demand estimation and SHA-256 workload fingerprinting.
- `chaos-simulator/lib/workload-executor.js`: scheduled request execution, concurrency limits, timeout handling, cancellation and outcome accounting.
- `chaos-simulator/lib/gateway-client.js`: local-only HTTP communication, Gateway authentication, order creation, order retrieval and service health checks.
- `chaos-simulator/experiments/seeded-gateway-workload.js`: command-line experiment runner, persistent evidence collection and latency summaries.

The original load generator remains unchanged.

## 3. Safety Controls

- Only loopback Gateway destinations are permitted.
- HTTP redirects are prohibited.
- Request rates, workload duration and total request counts are bounded.
- Maximum concurrency and request timeouts are configurable within enforced limits.
- Missed scheduling deadlines do not trigger unrestricted catch-up traffic.
- Authentication tokens are excluded from experiment evidence.
- Cancellation stops future dispatch and signals active HTTP requests.
- Inventory confirmation is required before live execution.
- Unavailable order references are recorded as skipped requests rather than fabricated HTTP failures.

## 4. Automated Validation

| Test suite | Passed |
| --- | ---: |
| Fault controller | 15 |
| Fault middleware | 16 |
| Fault control handler | 15 |
| Seeded workload planner | 23 |
| Workload executor | 19 |
| Gateway HTTP client | 18 |
| Total | 106 |

All 106 chaos simulator tests passed with zero failures.

The cumulative number of distinct tests verified across previous project phases and the current phase is 516. This does not represent a single full-project regression execution.

## 5. Experimental Configuration

Two live experiments were conducted on December 9, 2026, using the same deterministic workload configuration.

| Parameter | Value |
| --- | --- |
| Workload version | 1 |
| Seed | 42 |
| Request rate | 2 requests/second |
| Duration | 60 seconds |
| Planned requests | 120 |
| Planned order creations | 98 |
| Planned order lookups | 13 |
| Planned health checks | 9 |
| Maximum concurrency | 8 |
| Request timeout | 10000 ms |
| Maximum scheduling lag | 100 ms |
| Inventory stock multiplier | 10 |
| Intentional fault injection | None |

The planned inventory demand per experiment was 67 units of p-100 and 81 units of p-200.

## 6. Experiment Identification

### Experiment A

- ID: `f0d9a7f9-44e2-4c07-af0c-ff90cc067b8c`
- Start: `2026-12-09T14:07:56.908Z`
- End: `2026-12-09T14:08:56.935Z`
- Classification: Completed workload with uncontrolled transient dependency failures.

### Experiment B

- ID: `24291082-1bdb-4441-be02-bdb8eeec5483`
- Start: `2026-12-09T14:09:58.640Z`
- End: `2026-12-09T14:10:58.663Z`
- Classification: Completed workload with all planned requests successful.

## 7. Live Results

| Metric | Experiment A | Experiment B |
| --- | ---: | ---: |
| Planned requests | 120 | 120 |
| Recorded requests | 120 | 120 |
| Dispatched requests | 119 | 120 |
| HTTP responses | 119 | 120 |
| HTTP 200 | 20 | 22 |
| HTTP 201 | 87 | 98 |
| HTTP 502 | 11 | 0 |
| HTTP 503 | 1 | 0 |
| Transport errors | 0 | 0 |
| Client timeouts | 0 | 0 |
| Cancelled requests | 0 | 0 |
| Skipped requests | 1 | 0 |
| Peak concurrency | 1 | 1 |
| Planned-request success rate | 89.17% | 100% |
| Completed | Yes | Yes |

Experiment A successfully completed 87 order creations, 12 order lookups and eight health checks.

Experiment B successfully completed all 98 order creations, 13 order lookups and nine health checks.

## 8. Latency Results

Latency measurements include all received HTTP responses, including unsuccessful HTTP responses.

| Metric | Experiment A | Experiment B |
| --- | ---: | ---: |
| Response samples | 119 | 120 |
| Mean latency | 33.15 ms | 25.93 ms |
| P50 latency | 26.05 ms | 25.83 ms |
| P95 latency | 39.45 ms | 34.43 ms |
| P99 latency | 473.87 ms | 83.33 ms |

Experiment B exhibited lower observed mean and tail latency. These differences are descriptive observations and cannot be attributed to a code optimization or controlled experimental intervention.

## 9. Unexpected Dependency Failure

Experiment A recorded 11 consecutive order creation failures with HTTP 502 and error code `DEPENDENCY_FAILURE`.

The failed order requests were request IDs 1 through 11, beginning at scheduled offsets of zero through five seconds.

Request 12, scheduled at 5.5 seconds, was skipped because its referenced order was unavailable.

Request 20, scheduled at 9.5 seconds, returned HTTP 503 with Gateway health status `degraded`.

No additional HTTP failures were recorded after this health check.

The exact failing dependency was not identified because the recorded response evidence did not contain sufficient upstream diagnostic information.

The incident was not intentionally injected and therefore must not be treated as a controlled fault experiment or clean normal baseline.

An earlier workload invocation also failed during Gateway authentication with a fetch error. No planned workload requests were dispatched during that attempt. Subsequent Gateway health and authentication checks succeeded.

## 10. Reproducibility Verification

Both experiments generated the same internal workload fingerprint:

`abe212ee187a7945dbbd86553880db1134a38d02c1ee756e613654f4c82f1581`

The independently persisted workload-plan files also produced identical SHA-256 hashes:

`63738072C88AF413BFC39E20811093DA08EB0674F81636B91112E614EF9C3F63`

The saved files therefore matched at the byte level.

Identical seeds and workload parameters produced identical planned request schedules, operation selections, product quantities and order reference selections.

Actual dispatched traffic differed by one request because Experiment A contained an unavailable order reference.

## 11. Persistent Evidence

Each experiment produced four evidence files.

| File | Experiment A bytes | Experiment B bytes |
| --- | ---: | ---: |
| metadata.json | 420 | 420 |
| requests.jsonl | 52894 | 53132 |
| summary.json | 1286 | 1154 |
| workload-plan.json | 24433 | 24433 |

Both request evidence files contained exactly 120 JSONL records.

Generated evidence is stored locally under `chaos-simulator/results/`, which is excluded from version control.

## 12. Inventory Verification

| Product | Initial stock | Final stock | Net reduction |
| --- | ---: | ---: | ---: |
| p-100 | 500 | 374 | 126 |
| p-200 | 1000 | 845 | 155 |
| p-300 | 50 | 50 | 0 |

The stock multiplier was configured through a temporary environment variable without modifying the permanent environment file.

The Inventory Service was restarted before the experiments, resetting its local in-memory inventory state.

## 13. Reproduction Commands

Run from the repository root.

Dry-run workload planning:

```powershell
node .\chaos-simulator\experiments\seeded-gateway-workload.js --seed 42 --rps 2 --duration 60 --dry-run
```

Live workload execution, after verifying sufficient local inventory:

```powershell
node .\chaos-simulator\experiments\seeded-gateway-workload.js --seed 42 --rps 2 --duration 60 --concurrency 8 --confirm-inventory
```

Run all chaos simulator tests:

```powershell
$testFiles = Get-ChildItem .\chaos-simulator\test\ -Filter "*.test.js" -File
node --test $testFiles.FullName
```

## 14. Limitations

- Identical workload plans do not guarantee identical system responses or actual dispatched traffic.
- Experiment A cannot be used as a clean normal baseline.
- The exact root cause of the uncontrolled dependency failure remains unknown.
- Experiment B started with different accumulated service and inventory state.
- Both live experiments reached a peak concurrency of one; concurrency saturation was validated through automated tests rather than these live runs.
- Inventory confirmation is a manual acknowledgement rather than an automated stock verification.
- The executor retains results in memory and copies previous results for each dispatched request, which may introduce scaling overhead for large workloads.
- The current experiments do not establish statistical performance reproducibility.
- Live anomaly detection accuracy and blast radius accuracy are not evaluated in this phase.

## 15. Conclusion

Phase 5.4 successfully validated deterministic workload planning, live API Gateway integration, complete request accounting and persistent experiment evidence.

Two independently executed workloads generated identical workload fingerprints and identical persisted workload-plan files.

Experiment A demonstrated the system's ability to preserve unexpected HTTP failures and unavailable order references without losing request accounting.

Experiment B demonstrated successful execution of all 120 planned requests.

The seeded workload infrastructure provides the foundation for subsequent controlled latency, timeout, crash recovery, anomaly detection and blast radius experiments.
