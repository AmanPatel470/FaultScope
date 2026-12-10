"""Extract historical live telemetry using Phase 4 feature definitions."""

from __future__ import annotations

import argparse
import json
import math
import csv

from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

from anomaly_engine.features import (
    FEATURE_NAMES,
    SERVICES,
    WINDOW_SECONDS,
)


PROMETHEUS_URL = "http://127.0.0.1:9090"

SERVER = "http_server_request_duration_seconds"
CLIENT = "http_client_request_duration_seconds"

MAX_RANGE_SECONDS = 86400


def build_queries(service: str) -> dict[str, str]:
    """Preserve the existing backend feature definitions."""

    if service not in SERVICES:
        raise ValueError(f"Unknown service: {service}")

    selector = (
        f'job="{service}",'
        'http_route!~"/health.*"'
    )

    window = f"{WINDOW_SECONDS}s"

    requests = (
        f"sum(rate({SERVER}_count"
        f"{{{selector}}}[{window}]))"
    )

    return {
        "request_rate": requests,

        "error_rate": (
            f"(sum(rate({SERVER}_count"
            f'{{{selector},http_response_status_code=~"5.."}}'
            f"[{window}])) / {requests}) or vector(0)"
        ),

        "avg_latency": (
            f"sum(rate({SERVER}_sum"
            f"{{{selector}}}[{window}])) / {requests}"
        ),

        "p95_latency": (
            "histogram_quantile(0.95, "
            f"sum by (le) (rate({SERVER}_bucket"
            f"{{{selector}}}[{window}])))"
        ),

        "timeout_count": (
            f"sum(increase({CLIENT}_count"
            f'{{peer_service="{service}",outcome="timeout"}}'
            f"[{window}])) or vector(0)"
        ),

        "service_up": f'up{{job="{service}"}}',

        # Additional evidence to distinguish observed
        # timeout measurements from zero fallback.
        "timeout_raw": (
            f"sum(increase({CLIENT}_count"
            f'{{peer_service="{service}",outcome="timeout"}}'
            f"[{window}]))"
        ),

        "scrape_samples": (
            f'count_over_time(up{{job="{service}"}}'
            f"[{window}])"
        ),

        "window_min_up": (
            f'min_over_time(up{{job="{service}"}}'
            f"[{window}])"
        ),
    }


def parse_timestamp(value: str) -> float:
    """Parse a timezone-aware ISO timestamp."""

    timestamp = datetime.fromisoformat(
        value.replace("Z", "+00:00")
    )

    if timestamp.tzinfo is None:
        raise ValueError("Timestamp must include timezone")

    return timestamp.timestamp()


def iso_timestamp(value: float) -> str:
    return datetime.fromtimestamp(
        value,
        tz=timezone.utc,
    ).isoformat()


def build_window_ends(
    start: float,
    end: float,
) -> list[int]:
    """Return complete, UTC-aligned 30-second windows."""

    if not math.isfinite(start) or not math.isfinite(end):
        raise ValueError("Invalid timestamp")

    if end <= start:
        raise ValueError("End must be after start")

    if end - start > MAX_RANGE_SECONDS:
        raise ValueError("Maximum extraction range is 24 hours")

    first_start = (
        math.ceil(start / WINDOW_SECONDS)
        * WINDOW_SECONDS
    )

    first_end = first_start + WINDOW_SECONDS

    last_end = (
        math.floor(end / WINDOW_SECONDS)
        * WINDOW_SECONDS
    )

    return list(
        range(
            first_end,
            last_end + 1,
            WINDOW_SECONDS,
        )
    )


def query_range(
    query: str,
    start: int,
    end: int,
) -> dict[int, float | None]:
    """Retrieve a single Prometheus range-query series."""

    params = urlencode({
        "query": query,
        "start": start,
        "end": end,
        "step": WINDOW_SECONDS,
    })

    url = (
        f"{PROMETHEUS_URL}/api/v1/query_range?"
        f"{params}"
    )

    with urlopen(url, timeout=20) as response:
        payload = json.load(response)

    if payload.get("status") != "success":
        raise RuntimeError(
            f"Prometheus query failed: {query}"
        )

    if payload.get("warnings"):
        raise RuntimeError(
            f"Prometheus query warnings: {payload['warnings']}"
        )

    data = payload["data"]

    if data.get("resultType") != "matrix":
        raise ValueError("Expected matrix result")

    series = data["result"]

    if not series:
        return {}

    if len(series) != 1:
        raise ValueError(
            f"Expected one series, received {len(series)}"
        )

    samples = {}

    for timestamp, value in series[0]["values"]:
        timestamp = float(timestamp)

        if not timestamp.is_integer():
            raise ValueError("Unexpected fractional timestamp")

        key = int(timestamp)

        if key in samples:
            raise ValueError("Duplicate sample timestamp")

        if (
            key < start
            or key > end
            or (key - start) % WINDOW_SECONDS != 0
        ):
            raise ValueError("Unexpected sample timestamp")

        number = float(value)

        samples[key] = (
            number if math.isfinite(number) else None
        )

    return samples


def clean_nonnegative(value):
    """Keep missing or invalid values separate from zero."""

    if value is None:
        return None

    if not math.isfinite(value) or value < 0:
        return None

    return float(value)


def build_row(
    service: str,
    window_end: int,
    measurements: dict,
) -> dict:
    """Construct one feature window with quality metadata."""

    row = {
        "service": service,
        "window_start": iso_timestamp(
            window_end - WINDOW_SECONDS
        ),
        "window_end": iso_timestamp(window_end),
        "window_seconds": WINDOW_SECONDS,
    }

    for name in FEATURE_NAMES:
        row[name] = clean_nonnegative(
            measurements.get(name)
        )

    row["service_up"] = measurements.get("service_up")

    row["scrape_samples"] = measurements.get(
        "scrape_samples"
    )

    row["window_min_up"] = measurements.get(
        "window_min_up"
    )

    row["timeout_raw"] = clean_nonnegative(
        measurements.get("timeout_raw")
    )

    row["timeout_observed"] = (
        row["timeout_raw"] is not None
    )

    # Preserve the original Phase 4 zero-traffic
    # convention only when zero traffic was observed.
    if row["request_rate"] == 0:
        for name in (
            "error_rate",
            "avg_latency",
            "p95_latency",
        ):
            if row[name] is None:
                row[name] = 0.0

    if (
        row["error_rate"] is not None
        and row["error_rate"] > 1
    ):
        row["error_rate"] = None

    row["missing_features"] = [
        name
        for name in FEATURE_NAMES
        if row[name] is None
    ]

    # A healthy 30-second window normally contains
    # six scrape samples at five-second intervals.
    sufficient_scrapes = (
        row["scrape_samples"] is not None
        and row["scrape_samples"] >= 6
    )

    if row["service_up"] == 0:
        row["quality"] = "unavailable"

    elif row["window_min_up"] == 0:
        row["quality"] = "availability_transition"

    elif (
        row["service_up"] != 1
        or row["window_min_up"] != 1
        or not sufficient_scrapes
    ):
        row["quality"] = "incomplete_telemetry"

    elif row["missing_features"]:
        row["quality"] = "missing_features"

    elif not row["timeout_observed"]:
        row["quality"] = "timeout_fallback"

    else:
        row["quality"] = "complete"

    row["feature_complete"] = (
        len(row["missing_features"]) == 0
    )

    row["eligible_for_scoring"] = (
        row["quality"] == "complete"
    )

    return row


def extract_telemetry(
    start: float,
    end: float,
    services=SERVICES,
    query_fn=query_range,
) -> list[dict]:
    """Extract non-overlapping windows for each service."""

    window_ends = build_window_ends(start, end)

    if not window_ends:
        raise ValueError(
            "Range contains no complete 30-second windows"
        )

    rows = []

    for service in services:

        queries = build_queries(service)

        results = {}

        for name, query in queries.items():
            results[name] = query_fn(
                query,
                window_ends[0],
                window_ends[-1],
            )

        for window_end in window_ends:

            measurements = {
                name: samples.get(window_end)
                for name, samples in results.items()
            }

            rows.append(
                build_row(
                    service,
                    window_end,
                    measurements,
                )
            )

    return sorted(
        rows,
        key=lambda row: (
            row["window_end"],
            row["service"],
        ),
    )


def summarize(rows: list[dict]) -> dict:
    """Summarize extraction coverage and data quality."""

    quality_counts = {}

    for row in rows:
        quality = row["quality"]

        quality_counts[quality] = (
            quality_counts.get(quality, 0) + 1
        )

    return {
        "total_rows": len(rows),
        "services": sorted({
            row["service"] for row in rows
        }),
        "window_seconds": WINDOW_SECONDS,
        "quality_counts": quality_counts,
        "feature_complete_rows": sum(
            row["feature_complete"]
            for row in rows
        ),
        "eligible_for_scoring": sum(
            row["eligible_for_scoring"]
            for row in rows
        ),
        "timeout_fallback_rows": sum(
            not row["timeout_observed"]
            for row in rows
        ),
    }


def write_dataset(
    rows: list[dict],
    output: Path,
) -> None:
    """Persist extracted features without changing raw evidence."""

    if not rows:
        raise ValueError("Cannot write an empty dataset")

    output.mkdir(parents=True, exist_ok=False)

    json_path = output / "feature_windows.json"

    json_path.write_text(
        json.dumps(
            rows,
            indent=2,
            allow_nan=False,
        ) + "\n",
        encoding="utf-8",
    )

    csv_path = output / "feature_windows.csv"

    with csv_path.open(
        "w",
        newline="",
        encoding="utf-8",
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=list(rows[0]),
        )

        writer.writeheader()

        for row in rows:
            csv_row = dict(row)

            csv_row["missing_features"] = ",".join(
                row["missing_features"]
            )

            writer.writerow(csv_row)

    summary_path = output / "extraction_summary.json"

    summary_path.write_text(
        json.dumps(
            summarize(rows),
            indent=2,
        ) + "\n",
        encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser(
        description="Extract historical live telemetry"
    )

    parser.add_argument("--start", required=True)
    parser.add_argument("--end", required=True)
    parser.add_argument("--output", required=True)

    args = parser.parse_args()

    start = parse_timestamp(args.start)
    end = parse_timestamp(args.end)

    output = Path(args.output)

    if output.exists():
        parser.error(
            "Output directory already exists"
        )

    rows = extract_telemetry(start, end)

    write_dataset(rows, output)

    print(
        json.dumps(
            summarize(rows),
            indent=2,
        )
    )

    print(f"\nDataset saved to: {output.resolve()}")


if __name__ == "__main__":
    main()
