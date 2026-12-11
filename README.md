# FaultScope – API Failure Prediction & Blast Radius Analyzer

![Project Status](https://img.shields.io/badge/Status-In%20Development-orange)
![Node.js](https://img.shields.io/badge/Node.js-Express-green)
![Python](https://img.shields.io/badge/Python-FastAPI-blue)
![Machine Learning](https://img.shields.io/badge/ML-Scikit--learn-orange)
![Monitoring](https://img.shields.io/badge/Monitoring-Prometheus-red)
![Graph Analysis](https://img.shields.io/badge/Graph-NetworkX-purple)
![Tests](https://img.shields.io/badge/Chaos%20Tests-106%20Passed-brightgreen)

FaultScope is a microservice reliability, observability and failure analysis platform designed to detect abnormal API behavior, analyze service dependencies, estimate incident blast radius and simulate controlled service failures.

The project combines distributed microservices, real-time telemetry, machine learning, graph-based dependency analysis and chaos engineering to explore how failures originate, propagate and recover within distributed systems.

Unlike a traditional monitoring application that only displays system metrics, FaultScope aims to connect anomaly detection with dependency-aware impact analysis and reproducible failure experiments.

## Table of Contents

- [Problem Statement](#problem-statement)
- [Project Objectives](#project-objectives)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Microservices](#microservices)
- [Technology Stack](#technology-stack)
- [Monitoring and Observability](#monitoring-and-observability)
- [Blast Radius Engine](#blast-radius-engine)
- [Anomaly Detection Engine](#anomaly-detection-engine)
- [Chaos Engineering](#chaos-engineering)
- [Experimental Results](#experimental-results)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Testing](#testing)
- [Development Roadmap](#development-roadmap)
- [Current Limitations](#current-limitations)
- [Documentation](#documentation)
- [Author](#author)
- [License](#license)

## Problem Statement

Modern applications increasingly rely on distributed microservice architectures. While microservices improve scalability, maintainability and deployment flexibility, they also introduce complex service dependencies.

A failure in one service can affect multiple downstream operations and dependent services, resulting in cascading failures, increased latency, unsuccessful transactions and reduced system availability.

Traditional monitoring tools provide valuable metrics but often require engineers to manually correlate abnormal behavior with service dependencies and incident impact.

FaultScope explores an integrated approach to:

- Detect abnormal service behavior using telemetry.
- Identify potentially affected dependent services.
- Estimate the blast radius of service failures.
- Simulate controlled failures in a local environment.
- Measure system behavior before, during and after incidents.
- Evaluate detection methods using reproducible experiments.

## Project Objectives

- Build a realistic distributed microservice environment.
- Collect service-level performance and availability metrics.
- Detect anomalies using machine learning and statistical methods.
- Represent microservice dependencies as directed graphs.
- Estimate direct and indirect failure propagation.
- Introduce controlled faults with bounded safety mechanisms.
- Generate deterministic and reproducible workloads.
- Preserve experimental evidence for quantitative evaluation.
- Develop a centralized reliability monitoring dashboard.

## Key Features

| Feature | Status |
| --- | --- |
| Distributed microservice architecture | Implemented |
| API Gateway and request routing | Implemented |
| JWT-based authentication | Implemented |
| Order orchestration | Implemented |
| Payment and inventory management | Implemented |
| Notification Service | Implemented |
| Request timeouts and retries | Implemented |
| Health monitoring | Implemented |
| OpenTelemetry instrumentation | Implemented |
| Prometheus metrics collection | Implemented |
| Grafana monitoring dashboards | Implemented |
| Graph-based blast radius analysis | Implemented |
| Isolation Forest anomaly detection | Implemented |
| Rolling statistical anomaly detection | Implemented |
| Synthetic anomaly detection benchmark | Implemented |
| Controlled HTTP 500 injection | Live validated |
| Controlled latency injection | Implemented |
| Controlled timeout injection | Implemented |
| Deterministic workload generation | Live validated |
| Persistent experiment evidence | Implemented |
| Controlled crash and recovery experiments | Planned |
| Live anomaly detection benchmark | Planned |
| Observed blast radius evaluation | Planned |
| Interactive React dashboard | Planned |
| Complete containerized deployment | Planned |

## System Architecture

FaultScope consists of four major architectural layers:

1. Distributed application services.
2. Monitoring and telemetry infrastructure.
3. Anomaly detection and dependency analysis engines.
4. Chaos engineering and experiment infrastructure.

```mermaid
flowchart TD
    U[Client or Workload Generator]
    G[API Gateway]

    U --> G

    G --> A[Auth Service]
    G --> O[Order Service]

    O --> I[Inventory Service]
    O --> P[Payment Service]
    O --> N[Notification Service]

    G -. Telemetry .-> PR[Prometheus]
    A -. Telemetry .-> PR
    O -. Telemetry .-> PR
    I -. Telemetry .-> PR
    P -. Telemetry .-> PR
    N -. Telemetry .-> PR

    PR --> GF[Grafana]
    PR --> ML[Anomaly Detection Engine]

    DEP[Service Dependency Graph] --> BR[Blast Radius Engine]

    ML --> B[Backend Control Plane]
    BR --> B

    B -. Planned Integration .-> UI[React Dashboard]

    C[Chaos Simulator] --> P
    C --> E[Experiment Evidence]
    U --> E
```

### Application Layer

The application layer represents a distributed order-processing system containing six independently running microservices.

The API Gateway acts as the central entry point, while the Order Service coordinates inventory reservation, payment processing and notifications.

### Observability Layer

OpenTelemetry instruments application requests and exposes metrics for collection by Prometheus.

Grafana provides visualization of service availability, request rates, errors and latency.

### Intelligence Layer

The Anomaly Detection Engine analyzes service telemetry using Isolation Forest.

The Blast Radius Engine uses directed dependency graphs to estimate the potential impact of service failures.

### Experiment Layer

The Chaos Simulator introduces bounded failures and generates reproducible workloads to evaluate system reliability and recovery behavior.

## Microservices

| Service | Port | Responsibility |
| --- | ---: | --- |
| API Gateway | 3000 | Request routing, authentication enforcement and aggregated health checks |
| Auth Service | 3001 | User authentication and JWT verification |
| Order Service | 3002 | Order orchestration and dependency coordination |
| Payment Service | 3003 | Payment processing and idempotency |
| Inventory Service | 3004 | Product availability, reservation and release |
| Notification Service | 3005 | Notification processing |

### API Gateway

The API Gateway provides a unified entry point for clients interacting with the distributed application.

Responsibilities:

- Route requests to appropriate microservices.
- Enforce authentication for protected endpoints.
- Propagate request identifiers.
- Aggregate service health information.
- Handle upstream communication failures.
- Prevent public access to internal chaos management endpoints.

### Auth Service

The Auth Service manages application authentication using JSON Web Tokens.

Responsibilities:

- Validate user credentials.
- Generate signed JWT tokens.
- Verify authentication tokens.
- Provide service health information.

### Order Service

The Order Service coordinates the distributed order-processing workflow.

Responsibilities:

- Validate incoming order requests.
- Reserve inventory.
- Initiate payment processing.
- Coordinate notifications.
- Handle dependency failures.
- Apply request timeouts and bounded retries.
- Execute inventory compensation when appropriate.

### Payment Service

The Payment Service processes payments for orders.

Responsibilities:

- Validate payment requests.
- Approve or decline transactions.
- Prevent duplicate payment processing using idempotency.
- Expose payment status.
- Support controlled development-only fault injection.

### Inventory Service

The Inventory Service manages product availability.

Responsibilities:

- Maintain product stock.
- Reserve inventory for orders.
- Release inventory when required.
- Prevent reservations exceeding available stock.
- Support configurable stock initialization for controlled experiments.

### Notification Service

The Notification Service represents notification processing within the distributed application.

It provides an additional service dependency for studying distributed communication and failure propagation.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Microservices | Node.js, Express.js |
| Backend control plane | Node.js, Express.js |
| Authentication | JSON Web Tokens |
| Machine learning | Python, Scikit-learn |
| Python APIs | FastAPI, Uvicorn |
| Data processing | NumPy, Pandas, SciPy |
| Model persistence | Joblib |
| Graph analysis | NetworkX |
| Instrumentation | OpenTelemetry |
| Metrics collection | Prometheus |
| Visualization | Grafana |
| Chaos engineering | Node.js, HTTP fault injection |
| Testing | Node.js Test Runner, Pytest |
| Infrastructure | Docker, Docker Compose |
| Development automation | PowerShell, npm |
| Planned frontend | React.js, Vite, Tailwind CSS |
| Planned persistent database | PostgreSQL |
| Version control | Git, GitHub |

## Monitoring and Observability

FaultScope uses OpenTelemetry, Prometheus and Grafana to collect and visualize microservice behavior.

### OpenTelemetry

Application services are instrumented to expose HTTP request metrics, including:

- Request duration.
- Request counts.
- HTTP response status codes.
- Active requests.
- HTTP methods and route information.

### Prometheus

Prometheus collects time-series metrics from instrumented microservices.

The monitoring environment uses a five-second scrape interval.

| Component | Port |
| --- | ---: |
| Prometheus | 9090 |
| Grafana | 3030 |
| Service metrics exporters | 9470–9475 |

### Grafana

Grafana provides monitoring dashboards for observing:

- Service availability.
- Request throughput.
- HTTP error behavior.
- Average response latency.
- Tail latency.
- Active requests.
- Changes in system behavior during failures.

### Anomaly Detection Features

The anomaly detection pipeline processes five primary features:

| Feature | Description |
| --- | --- |
| Request rate | Number of requests per second |
| Error rate | Proportion of unsuccessful requests |
| Average latency | Mean request duration |
| P95 latency | 95th-percentile request duration |
| Timeout count | Observed timeout-related activity |

The anomaly detection methodology uses 30-second feature windows.

## Blast Radius Engine

The Blast Radius Engine estimates the potential impact of a failure using service dependency relationships.

It is implemented using Python, FastAPI and NetworkX.

### Dependency Graph

Each microservice is represented as a graph node.

Directed edges represent service dependencies.

```mermaid
graph LR
    G[API Gateway] --> A[Auth Service]
    G --> O[Order Service]
    O --> P[Payment Service]
    O --> I[Inventory Service]
    O --> N[Notification Service]
```

The graph contains six service nodes and five dependency relationships.

### Failure Propagation

When a service becomes unavailable or experiences abnormal behavior, the engine analyzes dependency relationships to identify potentially affected services.

For example, a Payment Service failure may affect:

1. Order Service operations that depend on payment processing.
2. API Gateway requests that depend on successful order completion.
3. Client-facing order creation workflows.

The engine estimates potential dependency-based impact rather than assuming every connected service necessarily fails.

### Capabilities

- Directed dependency graph representation.
- Direct and indirect dependency traversal.
- Dependency-aware impact analysis.
- Potentially affected service identification.
- Blast radius estimation through a dedicated API.

Predicted blast radius was compared against observed service impact during three controlled Payment Service experiments involving latency, timeout and process crashes.

## Anomaly Detection Engine

The Anomaly Detection Engine identifies abnormal microservice behavior using machine learning and statistical analysis.

It is implemented using Python, FastAPI and Scikit-learn.

### Isolation Forest

Isolation Forest is an unsupervised anomaly detection algorithm that identifies unusual observations by measuring how easily they can be isolated within randomized decision trees.

FaultScope uses Isolation Forest to analyze service-level telemetry features.

The current model uses:

- Five telemetry features.
- Log-transformed feature values.
- 200 isolation trees.
- Service-specific anomaly thresholds.
- Separate threshold calibration.
- A persisted trained model.

The initial training dataset contains 51,840 synthetic normal feature windows across six microservices.

Anomaly scores are compared against service-specific thresholds to identify abnormal behavior.

An anomaly score is not a calibrated probability of failure.

### Rolling Statistical Baseline

A rolling statistical detector provides a comparison against the machine learning approach.

It uses historical feature windows, rolling medians and median absolute deviation to identify deviations from recent normal behavior.

The baseline uses a rolling history of 120 windows, corresponding to approximately 60 minutes of observations.

### Detection Workflow

```mermaid
flowchart LR
    A[Microservice Metrics] --> B[Prometheus]
    B --> C[Feature Extraction]
    C --> D[Feature Transformation]
    D --> E[Isolation Forest]
    E --> F[Anomaly Score]
    F --> G{Threshold Exceeded?}
    G -->|Yes| H[Anomalous]
    G -->|No| I[Normal]
```

### Benchmark Methodology

The synthetic benchmark uses:

- Chronologically separated training, calibration and testing data.
- Normal training and calibration windows.
- Mixed normal and anomalous testing windows.
- Twenty independent evaluation seeds.
- Multiple target false-positive rates.
- Window-level and event-level evaluation.
- Paired statistical comparisons between detectors.

Evaluation metrics include:

- Precision.
- Recall.
- F1-score.
- False-positive rate.
- Event detection recall.
- Missed events.
- Detection delay.

## Chaos Engineering

The Chaos Simulator introduces controlled failures to evaluate how the distributed application behaves under abnormal conditions.

The objective is to study system reliability using bounded, observable and reproducible experiments.

### Fault Types

| Fault | Description | Status |
| --- | --- | --- |
| HTTP 500 | Return controlled internal server errors | Live validated |
| Latency | Introduce artificial request processing delays | Live validated |
| Timeout | Delay processing beyond dependency timeout limits | Live validated |
| Service crash | Controlled local service termination | Live validated |
| Service recovery | Restart and measure restored availability | Live validated |

The current fault injection implementation targets Payment Service operations.

### Safety Mechanisms

Fault injection is protected by multiple safety controls:

- Disabled by default.
- Restricted to development environments.
- Loopback-only management access.
- Token-protected management endpoints.
- Maximum fault duration of 120 seconds.
- Maximum artificial delay of 10 seconds.
- Maximum of 32 concurrently delayed requests.
- Prevention of overlapping active faults.
- Automatic fault expiration.
- Manual fault cleanup.
- Cancellation of pending artificial delays.
- Protection against disconnected client requests.
- Isolation of management endpoints from application request metrics.
- API Gateway blocking of internal chaos endpoints.

These controls are designed for authorized local development experiments, not production fault injection.

### Experiment Lifecycle

```mermaid
flowchart LR
    A[Environment Preparation] --> B[Normal Stage]
    B --> C[Activate Controlled Fault]
    C --> D[Fault Stage]
    D --> E[Clear Fault]
    E --> F[Recovery Stage]
    F --> G[Collect Evidence]
    G --> H[Evaluate Results]
```

### Reproducible Workload Generation

FaultScope includes a deterministic workload generation system that produces repeatable request schedules using seeded random number generation.

The workload system supports:

- Configurable request rates.
- Configurable experiment duration.
- Deterministic operation selection.
- Deterministic product and quantity selection.
- SHA-256 workload fingerprinting.
- Inventory demand estimation.
- Bounded concurrent execution.
- Request timeout handling.
- Cancellation support.
- Complete request outcome accounting.
- Persistent experiment evidence.
- Proactive JWT renewal during extended workloads.
- Shared token renewal for concurrent requests.

The workload generator sends authenticated requests through the real API Gateway.

Supported operations include:

- Order creation.
- Order retrieval.
- Aggregated service health checks.

When a referenced order was not successfully created, the corresponding lookup is recorded as skipped instead of generating a fabricated HTTP response.

### Experiment Evidence

Generated experiment evidence is stored under:

```text
chaos-simulator/results/
```

Each seeded workload experiment produces:

```text
results/
└── experiment-id/
    ├── metadata.json
    ├── workload-plan.json
    ├── requests.jsonl
    └── summary.json
```

Controlled fault experiments may additionally produce event logs, anomaly observations and Prometheus query results.

Generated experiment artifacts are excluded from version control.

## Experimental Results

The following results distinguish synthetic model evaluation from actual live microservice experiments.

### Synthetic Anomaly Detection Benchmark

The Phase 4 benchmark compared Isolation Forest against a rolling statistical baseline across 20 synthetic evaluation seeds.

Results at a target false-positive rate of 1%:

| Metric | Isolation Forest | Rolling Baseline |
| --- | ---: | ---: |
| Precision | 73.7% | 87.2% |
| Recall | 52.3% | 77.1% |
| F1-score | 61.1% | 81.8% |
| Observed false-positive rate | 1.0% | 0.6% |
| Event detection recall | 87.8% | 88.7% |
| Mean missed events | 8.8 | 8.2 |
| Mean detection delay | 55.1 s | 25.0 s |

The rolling statistical baseline achieved stronger window-level results in this synthetic benchmark.

The event detection recall difference was not statistically significant under the evaluated methodology.

These results do not represent production performance or validated live detection accuracy.

### Live HTTP 500 Fault Experiment

A controlled HTTP 500 experiment was conducted against the running Payment Service.

The experiment contained three approximately 60-second stages.

| Stage | Requests | Expected HTTP status | Observed result |
| --- | ---: | ---: | --- |
| Normal | 118 | 201 | 118 successful |
| Fault | 119 | 500 | 119 controlled failures |
| Recovery | 118 | 201 | 118 successful |

Results:

- Total recorded requests: 355.
- Expected response behavior: 355/355.
- Controlled HTTP 500 responses: 119.
- Fault cleanup verified.
- First successful recovery request observed approximately 23.42 ms after cleanup initiation.

The recovery measurement represents the first successful direct Payment Service request, not complete distributed-system recovery.

The anomaly detector identified abnormal behavior during the fault stage but also flagged the sampled normal and recovery windows. This indicates a potential synthetic-to-live distribution mismatch that requires further evaluation.

### Live Seeded Workload Experiments

Two independent experiments were executed through the API Gateway using the same seed and workload configuration.

| Parameter | Value |
| --- | --- |
| Seed | 42 |
| Request rate | 2 requests/second |
| Duration | 60 seconds |
| Planned requests per experiment | 120 |
| Planned order creations | 98 |
| Planned order lookups | 13 |
| Planned health checks | 9 |
| Maximum concurrency | 8 |

Both experiments generated identical workload fingerprints and byte-identical persisted workload plans.

#### Request Outcomes

| Metric | Experiment A | Experiment B |
| --- | ---: | ---: |
| Planned requests | 120 | 120 |
| Recorded requests | 120 | 120 |
| Dispatched requests | 119 | 120 |
| HTTP 200 | 20 | 22 |
| HTTP 201 | 87 | 98 |
| HTTP 502 | 11 | 0 |
| HTTP 503 | 1 | 0 |
| Skipped requests | 1 | 0 |
| Client timeouts | 0 | 0 |
| Transport errors | 0 | 0 |
| Planned-request success rate | 89.17% | 100% |

Experiment A encountered uncontrolled transient dependency failures during its initial requests.

Experiment B successfully completed all 120 planned requests.

Both experiments preserved complete request outcome accounting.

#### Latency Measurements

| Metric | Experiment A | Experiment B |
| --- | ---: | ---: |
| Mean latency | 33.15 ms | 25.93 ms |
| P50 latency | 26.05 ms | 25.83 ms |
| P95 latency | 39.45 ms | 34.43 ms |
| P99 latency | 473.87 ms | 83.33 ms |

Latency measurements include all received HTTP responses.

The differences are descriptive observations and should not be interpreted as performance improvements caused by a code optimization.

### Live Blast Radius Validation

Three controlled Payment Service experiments compared
predicted dependency impact against observed telemetry.

| Experiment | Predicted affected services | Observed affected services |
| --- | --- | --- |
| Latency | Gateway, Order | Gateway, Order |
| Timeout | Gateway, Order | Gateway, Order |
| Process crash | Gateway, Order | Gateway, Order |

Across the three experiments:

- True positives: 6.
- True negatives: 9.
- False positives: 0.
- False negatives: 0.
- Precision, recall and F1-score: 100% on the evaluated cases.

The directly targeted Payment Service is excluded from
these propagation comparisons.

These results are limited to one fault target, three
experiments and retrospectively selected impact criteria.
They do not establish general blast radius prediction accuracy.

See the [Live Blast Radius Evaluation](docs/experiments/phase-5-blast-radius-evaluation.md).

### Extended Live Anomaly Evaluation

A 90-minute seeded workload generated 10,800 recorded
request outcomes through the real API Gateway.

| Metric | Result |
| --- | ---: |
| Recorded outcomes | 10800 |
| Dispatched requests | 10740 |
| Successful responses | 7563 |
| HTTP 401 responses | 3177 |
| Skipped requests | 60 |

The experiment exposed JWT expiration after approximately
60 minutes. The workload client was subsequently updated
with proactive token renewal and concurrency protection.

#### Normal Telemetry

The pre-expiration period contained 714 eligible normal
windows under the deployment-compatible policy.

| Metric | Isolation Forest |
| --- | ---: |
| Scored windows | 714 |
| False positives | 595 |
| True negatives | 119 |
| False-positive rate | 83.33% |

The observed false-positive rate demonstrates poor
synthetic-to-live transfer under this workload.

#### Authentication Disruption

| Metric | Isolation Forest | Rolling baseline |
| --- | ---: | ---: |
| Matched positive windows | 236 | 236 |
| True positives | 177 | 234 |
| False negatives | 59 | 2 |
| Recall | 75.00% | 99.15% |
| Impacted services detected | 3/4 | 4/4 |

The rolling baseline detected downstream inventory traffic
loss that Isolation Forest missed.

This was an unplanned authentication disruption, not a
controlled payment fault. Labels represent traffic
disruption rather than independently verified failures.

The comparison contains only matched positive windows.
It cannot establish overall precision or false-positive
performance. No live retraining was performed.

See the [Extended Live Anomaly Evaluation](docs/experiments/phase-5-live-anomaly-evaluation.md).

### Validation Summary

| Validation area | Result |
| --- | --- |
| Chaos simulator automated tests | 285/285 passed |
| Cumulative distinct tests verified | 810 |
| Live direct-payment request records | 355 |
| Live seeded workload request records | 240 |
| Combined initial HTTP 500 and seeded workload records | 595 |
| Deterministic workload hash verification | Passed |
| Persisted workload file equality | Passed |
| Controlled HTTP 500 cleanup | Verified |
| Healthy seeded workload execution | 120/120 successful |

The cumulative test count represents distinct tests verified across development phases, not a single full-project regression execution.

## Project Structure

```text
FaultScope/
├── frontend/                       # Planned React monitoring dashboard
├── backend/                        # Backend control plane
├── services/
│   ├── api-gateway/
│   ├── auth-service/
│   ├── order-service/
│   ├── payment-service/
│   ├── inventory-service/
│   └── notification-service/
├── anomaly-engine/                 # ML-based anomaly detection
├── blast-radius-engine/            # Graph-based dependency analysis
├── monitoring/
│   ├── prometheus/
│   └── grafana/
├── chaos-simulator/
│   ├── lib/
│   │   ├── fault-controller.js
│   │   ├── fault-middleware.js
│   │   ├── fault-control-handler.js
│   │   ├── seeded-workload.js
│   │   ├── workload-executor.js
│   │   └── gateway-client.js
│   ├── experiments/
│   │   ├── payment-http500-smoke.js
│   │   └── seeded-gateway-workload.js
│   ├── test/
│   └── load-generator.js
├── database/                       # Planned persistent storage
├── configs/
├── scripts/
│   ├── start-all.ps1
│   ├── start-anomaly-engine.ps1
│   ├── start-blast-radius.ps1
│   └── test-all.ps1
├── tests/                          # Integration and end-to-end tests
├── docs/
│   └── experiments/
├── docker-compose.yml
├── package.json
├── .gitignore
├── LICENSE
└── README.md
```

## Getting Started

### Prerequisites

The current development environment uses:

- Node.js 22.
- npm.
- Python 3.13.
- Git.
- Docker Desktop.
- Docker Compose.
- Windows PowerShell.

### 1. Clone the Repository

```powershell
git clone https://github.com/AmanPatel470/FaultScope.git
cd FaultScope
```

To access the current chaos engineering development branch:

```powershell
git checkout phase-5-chaos-engineering
```

### 2. Install Node.js Dependencies

From the repository root:

```powershell
$services = @(
    "api-gateway",
    "auth-service",
    "order-service",
    "payment-service",
    "inventory-service",
    "notification-service"
)

foreach ($service in $services) {
    Push-Location "services/$service"
    npm ci
    Pop-Location
}

Push-Location backend
npm ci
Pop-Location
```

### 3. Configure Environment Variables

Create local environment files using the provided `.env.example` files where available.

Review the service configuration before starting the application.

Do not commit:

- Authentication secrets.
- Chaos management tokens.
- Grafana passwords.
- Local environment files.

Chaos injection should remain disabled during ordinary application execution.

### 4. Install Anomaly Engine Dependencies

```powershell
cd anomaly-engine

py -3.13 -m venv .venv

.\.venv\Scripts\python.exe -m pip install -r requirements.lock.txt

.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt

cd ..
```

### 5. Install Blast Radius Engine Dependencies

```powershell
cd blast-radius-engine

py -3.13 -m venv .venv

.\.venv\Scripts\python.exe -m pip install -r requirements.lock.txt

.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt

cd ..
```

### 6. Start the Microservices

From the repository root:

```powershell
$env:CHAOS_ENABLED = "false"

.\scripts\start-all.ps1
```

### 7. Start the Monitoring Infrastructure

Ensure Docker Desktop is running.

Configure the monitoring environment file before starting the containers.

```powershell
cd monitoring

docker compose up -d

docker compose ps

cd ..
```

### 8. Start the Analysis Engines

```powershell
.\scripts\start-anomaly-engine.ps1
```

```powershell
.\scripts\start-blast-radius.ps1
```

### 9. Start the Backend Control Plane

Open a separate terminal:

```powershell
cd backend
npm run dev
```

### 10. Verify Service Availability

```powershell
Invoke-RestMethod http://localhost:3000/health/services
```

All application services should report an available status.

## Application Endpoints

| Component | Local URL |
| --- | --- |
| API Gateway | <http://localhost:3000> |

| Auth Service | <http://localhost:3001> |

| Order Service | <http://localhost:3002> |
| Payment Service | <http://localhost:3003> |
| Inventory Service | <http://localhost:3004> |
| Notification Service | <http://localhost:3005> |
| Backend Control Plane | <http://localhost:4000> |
| Anomaly Detection Engine | <http://localhost:8001> |
| Blast Radius Engine | <http://localhost:8002> |
| Prometheus | <http://localhost:9090> |
| Grafana | <http://localhost:3030> |

### Gateway API Examples

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Gateway health |
| GET | `/health/services` | Aggregated service health |
| POST | `/api/auth/login` | Authenticate a user |
| POST | `/api/orders` | Create an authenticated order |
| GET | `/api/orders/:id` | Retrieve an authenticated order |

### Authenticate

```powershell
$body = @{
    username = "alice"
    password = "alice-pass"
} | ConvertTo-Json

$login = Invoke-RestMethod `
    -Uri "http://localhost:3000/api/auth/login" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

These credentials belong to the local development demonstration environment.

### Create an Order

```powershell
$headers = @{
    Authorization = "Bearer $($login.token)"
}

$order = @{
    items = @(
        @{
            productId = "p-100"
            quantity = 1
        }
    )
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
    -Uri "http://localhost:3000/api/orders" `
    -Method Post `
    -Headers $headers `
    -ContentType "application/json" `
    -Body $order
```

## Running Workload Experiments

### Generate a Deterministic Workload Plan

The dry-run mode generates a workload schedule without sending HTTP requests.

```powershell
node .\chaos-simulator\experiments\seeded-gateway-workload.js --seed 42 --rps 2 --duration 60 --dry-run
```

### Check Available Inventory

```powershell
Invoke-RestMethod http://localhost:3004/inventory
```

Ensure sufficient inventory is available for the planned workload.

### Execute a Live Workload

```powershell
node .\chaos-simulator\experiments\seeded-gateway-workload.js --seed 42 --rps 2 --duration 60 --concurrency 8 --confirm-inventory
```

The experiment generates a unique experiment ID and stores its evidence under `chaos-simulator/results/`.

The inventory confirmation flag is a manual acknowledgement and does not automatically verify stock availability.

### Supported Workload Options

| Option | Purpose | Default |
| --- | --- | --- |
| `--seed` | Deterministic random seed | 42 |
| `--rps` | Planned requests per second | 2 |
| `--duration` | Workload duration in seconds | 60 |
| `--concurrency` | Maximum concurrent requests | 8 |
| `--request-timeout` | Request timeout in milliseconds | 10000 |
| `--gateway` | Local Gateway base URL | <http://127.0.0.1:3000> |
| `--dry-run` | Generate plan without HTTP traffic | Disabled |
| `--confirm-inventory` | Confirm sufficient inventory | Disabled |

### Original Load Generator

The original non-deterministic load generator remains available:

```powershell
node .\chaos-simulator\load-generator.js --rps 2 --duration 30
```

The seeded workload generator is recommended for reproducibility-focused experiments.

## Testing

FaultScope includes unit, integration and end-to-end tests covering application behavior, telemetry, dependency analysis, anomaly detection and chaos engineering.

### Microservice and Backend Tests

```powershell
.\scripts\test-all.ps1
```

### Chaos Simulator Tests

```powershell
$testFiles = Get-ChildItem .\chaos-simulator\test\ -Filter "*.test.js" -File

node --test $testFiles.FullName
```

### Latest Regression Results

| Test suite | Passed |
| --- | ---: |
| Microservices | 125 |
| Backend control plane | 36 |
| Chaos simulator | 285 |
| Anomaly engine | 230 |
| Blast radius engine | 103 |
| End-to-end tests | 31 |
| **Total** | **810** |

All listed tests passed across separate regression runs.
This is not a single unified test execution.

### Anomaly Engine Tests

```powershell
cd anomaly-engine

.\.venv\Scripts\python.exe -m pytest

cd ..
```

### Blast Radius Engine Tests

```powershell
cd blast-radius-engine

.\.venv\Scripts\python.exe -m pytest

cd ..
```

### End-to-End Tests

From the repository root:

```powershell
npm run test:e2e
```

```powershell
npm run test:e2e:phase3
```

```powershell
npm run test:e2e:phase4
```

## Development Roadmap

### Phase 1 — Microservices Foundation

- [x] API Gateway.
- [x] Authentication Service.
- [x] Order Service.
- [x] Payment Service.
- [x] Inventory Service.
- [x] Notification Service.
- [x] Distributed service communication.
- [x] Request timeouts and retries.
- [x] Integration and end-to-end testing.

### Phase 2 — Monitoring and Observability

- [x] OpenTelemetry instrumentation.
- [x] Prometheus metrics collection.
- [x] Grafana dashboards.
- [x] Service health monitoring.
- [x] HTTP request metrics.
- [x] Monitoring infrastructure configuration.

### Phase 3 — Blast Radius Engine

- [x] Directed service dependency graph.
- [x] NetworkX-based graph analysis.
- [x] Dependency traversal.
- [x] Potential impact estimation.
- [x] FastAPI analysis endpoints.
- [x] Backend integration.
- [x] Automated testing.

### Phase 4 — ML-Based Anomaly Detection

- [x] Synthetic telemetry dataset generation.
- [x] Feature extraction.
- [x] Isolation Forest training.
- [x] Service-specific threshold calibration.
- [x] Rolling statistical baseline.
- [x] Multi-seed synthetic evaluation.
- [x] Model persistence.
- [x] Live telemetry integration.
- [x] Anomaly detection API.
- [x] Automated testing.

### Phase 5 — Chaos Engineering Simulator

Implementation complete, with exploratory live validation and documented research limitations.

- [x] Chaos engineering architecture.
- [x] Controlled fault injection infrastructure.
- [x] Fault management safety controls.
- [x] Automatic expiration and cleanup.
- [x] Live HTTP 500 experiment.
- [x] Deterministic workload generation.
- [x] Bounded workload execution.
- [x] Persistent experiment evidence.
- [x] Live workload reproducibility validation.
- [x] Live latency injection experiments.
- [x] Live timeout injection experiments.
- [x] Controlled service crash and recovery.
- [x] Automated multi-stage experiment orchestration.
- [x] Exploratory live anomaly detector evaluation.
- [ ] Independent live-trained and calibrated benchmark.
- [x] Predicted versus observed blast radius evaluation.
- [x] Phase 5 regression testing.

### Integrated Live Chaos Experiments

FaultScope includes a reproducible multi-stage chaos experiment runner that executes normal, fault and recovery workloads through the API Gateway.

Implemented capabilities:

- Deterministic seeded workload generation.
- Bounded workload concurrency and request timeouts.
- Authenticated, loopback-only fault management.
- Controlled HTTP 500, latency and timeout injection.
- Automatic fault expiration and verified cleanup.
- Live Prometheus telemetry collection.
- Service-level Isolation Forest anomaly observations.
- Persistent experiment metadata and labeled request outcomes.
- Recovery measurements following fault removal.

#### Live Experiment Results

| Metric | 500 ms latency fault | 3000 ms timeout fault |
| --- | ---: | ---: |
| Fault-stage planned requests | 120 | 120 |
| Successful responses | 120 | 7 |
| HTTP 504 responses | 0 | 87 |
| Mean response latency | 423.36 ms | 4584.11 ms |
| P95 response latency | 521.70 ms | 5013.83 ms |
| Recovery-stage success rate | 100% | 100% |
| Fault cleanup verified | Yes | Yes |

Both integrated experiments used the same seeded workload and collectively recorded 720 planned request outcomes, 150 live anomaly observations and 16 successful Prometheus range queries.

The experiments demonstrated latency propagation, downstream timeout failures, concurrency saturation and recovery after controlled fault removal.

These are live experimental observations, not formal statistical validation of anomaly detection or blast radius prediction accuracy.

See the [Integrated Chaos Experiment Report](docs/experiments/phase-5-integrated-chaos-experiments.md) for methodology, service-level results and limitations.

### Controlled Process Crash and Automatic Recovery

FaultScope supports controlled local Payment Service process termination, bounded downtime, automatic restart, health verification, and recovery workload validation.

The crash experiment uses deterministic seeded gateway traffic and collects process lifecycle events, individual request outcomes, Prometheus telemetry, anomaly observations, and service logs.

#### Live experiment results

| Metric | Result |
| --- | --- |
| Recorded workload outcomes | 360/360 |
| Normal success rate | 100% |
| Crash-stage success rate | 0% |
| Recovery success rate | 100% |
| Intentional downtime | 75.012 seconds |
| Actual downtime | 78.980 seconds |
| Automatic restart duration | 3.967 seconds |
| Restart attempts | 1 |
| Live anomaly observations | 84 |
| Successful Prometheus queries | 8 |

The experiment demonstrated automatic process recovery and restoration of business operations. Complete service unavailability can produce missing anomaly features, requiring availability monitoring alongside Isolation Forest.

#### Run a dry run

```powershell
node .\chaos-simulator\experiments\run-crash-experiment.js --dry-run
```

#### Run a controlled crash experiment

Windows local development only. Stop the existing Payment Service before executing the experiment. Keep the remaining infrastructure running.

```powershell
node .\chaos-simulator\experiments\run-crash-experiment.js --confirm-crash --confirm-inventory
```

Restore the regular Payment Service after experiment cleanup.

See [Controlled Process Crash and Recovery](docs/experiments/phase-5-process-crash.md) for experimental results, methodology, and limitations.

### Phase 6 — React Monitoring Dashboard

- [ ] Interactive service dependency visualization.
- [ ] Service health overview.
- [ ] Real-time performance metrics.
- [ ] Anomaly alerts.
- [ ] Blast radius visualization.
- [ ] Experiment history.
- [ ] Incident investigation interface.

### Phase 7 — Deployment and Final Validation

- [ ] Persistent PostgreSQL integration.
- [ ] Complete service containerization.
- [ ] Unified Docker Compose deployment.
- [ ] Continuous integration improvements.
- [ ] Comprehensive regression testing.
- [ ] Deployment documentation.
- [ ] Final project release.

## Current Limitations

FaultScope is an actively developed experimental reliability platform.

Current limitations include:

- Application services currently rely on local in-memory state for core demonstration workflows.
- PostgreSQL persistence is not yet integrated into the complete application.
- The anomaly detection model was initially trained using synthetic telemetry.
- Synthetic anomaly detection results do not establish live or production accuracy.
- Live observations indicate a potential distribution mismatch between synthetic training data and real workloads.
- The current anomaly detector identifies abnormal behavior rather than providing a validated forecast of future failures.
- Blast radius validation covers three local experiments targeting Payment Service. Broader multi-service validation remains outstanding.
- Fault injection currently targets the Payment Service.
- Identical workload plans do not guarantee identical system responses.
- Large workload executions may introduce memory and result-copying overhead.
- The current live workload experiments do not establish statistical performance reproducibility.
- The synthetic-trained Isolation Forest produced an 83.33% false-positive rate on eligible normal live windows.
- Strict live telemetry eligibility remains limited by missing timeout series.
- The rolling baseline requires 120 continuous historical windows.
- Independent live training and calibration remain outstanding.
- Automatic JWT renewal has automated test coverage but requires live verification.
- Calibration history continuity must be verified by the caller.
- Automatic crash recovery depends on the experiment supervisor remaining active.
- Complete application containerization and the interactive React dashboard remain under development.

These limitations are intentionally documented to distinguish validated functionality from planned capabilities.

## Documentation

Detailed experimental reports are available in the documentation directory.

| Document | Description |
| --- | --- |
| [Phase 5 — Payment HTTP 500 Experiment](docs/experiments/phase-5-payment-http500.md) | Controlled fault injection, recovery behavior and live anomaly observations |
| [Phase 5 — Reproducible Workload Generation](docs/experiments/phase-5-seeded-workload.md) | Deterministic workloads, live execution results and reproducibility verification |

| [Integrated Chaos Experiments](docs/experiments/phase-5-integrated-chaos-experiments.md) | Live latency, timeout and recovery experiments |
| [Controlled Process Crash](docs/experiments/phase-5-process-crash.md) | Process termination, automatic restart and recovery |
| [Live Blast Radius Evaluation](docs/experiments/phase-5-blast-radius-evaluation.md) | Predicted versus observed dependency impact |
| [Extended Live Anomaly Evaluation](docs/experiments/phase-5-live-anomaly-evaluation.md) | Live detector comparison, JWT expiration and model limitations |

Additional design documentation, benchmark methodology and experimental analysis are maintained under `docs/`.

## Security and Responsible Usage

FaultScope is intended for educational, research and authorized local development environments.

The chaos engineering functionality must only be used against infrastructure that the operator owns or is explicitly authorized to test.

Fault injection is disabled by default and protected by local-access restrictions, authentication and bounded execution controls.

Do not enable experimental fault injection against production systems.

## Author

Amaan Patel

GitHub: [AmanPatel470](https://github.com/AmanPatel470)

FaultScope is an independent engineering project exploring distributed systems, backend development, observability, machine learning, reliability engineering and chaos experimentation.

## License

The final project license is pending confirmation. Refer to the repository's `LICENSE` file for the currently applicable terms.
