"""Fetch or replay Census snapshots, validate the full grid, and publish a data artifact.

Only the Python standard library is required. Offline replay and check mode make
the transformation reproducible in CI without credentials or network access.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent.parent
CONFIG = json.loads((ROOT / "data/pipeline-config.json").read_text(encoding="utf-8"))
ACS_YEARS = CONFIG["years"]
ACS_VARIABLES = {
    "median_rent": "B25064_001E", "median_home_value": "B25077_001E",
    "median_income": "B19013_001E", "total_units": "B25002_001E", "vacant_units": "B25002_003E",
}
GEOGRAPHY = "metropolitan statistical area/micropolitan statistical area"


def load_local_env(project_root: Path) -> None:
    """Shell values win, then .env.local, then .env; never print credentials."""
    for name in [".env.local", ".env"]:
        file = project_root / name
        if file.exists():
            for line in file.read_text(encoding="utf-8").splitlines():
                if line.strip() and not line.lstrip().startswith("#") and "=" in line:
                    key, value = line.split("=", 1)
                    os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def fetch_json(url: str, attempts: int = 3) -> Any:
    """Retry transient failures with a bounded timeout; redact URLs containing API keys."""
    for attempt in range(attempts):
        try:
            with urlopen(url, timeout=30) as response:
                return json.loads(response.read().decode("utf-8"))
        except HTTPError as error:
            if error.code not in {429, 500, 502, 503, 504}:
                raise RuntimeError("ACS rejected the request; check credentials, variables and vintage.") from None
        except (URLError, TimeoutError):
            pass
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise RuntimeError("ACS returned invalid JSON; check credentials and dataset availability.") from None
        if attempt + 1 < attempts:
            time.sleep(2 ** attempt)
    raise RuntimeError("ACS request failed after bounded retries; no data was published.")


def build_acs_url(year: int, cbsa_code: str = "*", api_key: str | None = None) -> str:
    """One projected query per year replaces one request per metro/year."""
    query = {"get": ",".join(["NAME", *ACS_VARIABLES.values()]), "for": f"{GEOGRAPHY}:{cbsa_code}"}
    if api_key:
        query["key"] = api_key
    return f"https://api.census.gov/data/{year}/acs/acs1?{urlencode(query)}"


def parse_census_value(raw_value: str) -> float:
    """Reject ACS suppression sentinels, missing values, booleans and nonfinite numbers."""
    try:
        if isinstance(raw_value, bool):
            raise ValueError()
        value = float(raw_value)
    except (ValueError, TypeError):
        raise ValueError("Missing or non-numeric ACS value") from None
    if not math.isfinite(value) or value < 0:
        raise ValueError("Missing, suppressed, or invalid ACS value")
    return value


def build_affordability_pressure(median_rent: float, median_income: float) -> float:
    """Compute a ratio of medians; this is not measured renter cost burden."""
    if median_income <= 0:
        raise ValueError("Median income must be positive")
    return round(median_rent * 1200 / median_income, 2)


def select_rows(response: Any, metros: list[dict]) -> list[dict]:
    """Convert the API table into source records, rejecting duplicate/missing CBSAs."""
    if not isinstance(response, list) or len(response) < 2 or not isinstance(response[0], list):
        raise ValueError("Expected an ACS header and data rows")
    headers = response[0]
    required = {"NAME", GEOGRAPHY, *ACS_VARIABLES.values()}
    if len(headers) != len(set(headers)) or not required.issubset(headers):
        raise ValueError("ACS response has missing or duplicate columns")
    tracked = {metro["cbsaCode"] for metro in metros}
    found = {}
    for values in response[1:]:
        row = dict(zip(headers, values, strict=True))
        code = row[GEOGRAPHY]
        if code in tracked:
            if code in found:
                raise ValueError("Duplicate tracked CBSA in ACS response")
            found[code] = row
    if set(found) != tracked:
        raise ValueError("ACS response is missing a tracked CBSA")
    return [found[metro["cbsaCode"]] for metro in metros]


def normalize(snapshots: dict[int, list[dict]], metros: list[dict], years: list[int]) -> tuple[list, dict]:
    """Pure transformation shared by live refresh and offline replay."""
    observations = []
    if not years or years != sorted(set(years)) or any(type(year) is not int or year < 2005 for year in years):
        raise ValueError("Years must be unique, ascending ACS vintages")
    if len({metro["id"] for metro in metros}) != len(metros) or len({metro["cbsaCode"] for metro in metros}) != len(metros):
        raise ValueError("Duplicate metro configuration")
    for year in years:
        rows = snapshots.get(year, [])
        if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
            raise ValueError("Invalid raw snapshot records")
        by_code = {}
        for row in rows:
            code = row.get(GEOGRAPHY)
            if code in by_code:
                raise ValueError("Duplicate metro/year source record")
            by_code[code] = row
        if set(by_code) != {metro["cbsaCode"] for metro in metros}:
            raise ValueError(f"Incomplete source coverage for {year}")
        for metro in metros:
            row = by_code[metro["cbsaCode"]]
            values = {name: parse_census_value(row.get(code)) for name, code in ACS_VARIABLES.items()}
            if values["total_units"] <= 0 or values["vacant_units"] > values["total_units"]:
                raise ValueError("Invalid ACS housing unit counts")
            observations.append({
                "regionId": metro["id"], "date": f"{year}-01-01T00:00:00.000Z",
                "medianRent": values["median_rent"], "medianHomeValue": values["median_home_value"],
                "medianIncome": values["median_income"],
                "vacancyRate": round(values["vacant_units"] / values["total_units"] * 100, 2),
                "affordabilityPressure": build_affordability_pressure(values["median_rent"], values["median_income"]),
            })
    expected = len(metros) * len(years)
    if not observations or len(observations) != expected:
        raise ValueError("Empty or incomplete dataset")
    quality = {
        "schemaVersion": 1, "regions": len(metros), "years": years,
        "observations": len(observations), "expectedObservations": expected, "coveragePercent": 100,
        "checks": {"completeMetroYearGrid": True, "uniqueKeys": True, "finiteNonnegativeMetrics": True,
                   "positiveIncomeAndHousingUnits": True, "validVacancyCounts": True},
        "interpretation": "Completeness and validity checks do not establish survey accuracy or statistical significance.",
    }
    return observations, quality


def publish_json(file: Path, value: Any) -> None:
    """Atomically replace each artifact only after all input records validate."""
    file.parent.mkdir(parents=True, exist_ok=True)
    temporary = file.with_suffix(".json.tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n", encoding="utf-8")
    temporary.replace(file)


def run(*, offline: bool, check: bool, root: Path = ROOT) -> None:
    """Replay is credential-free; check mode never writes or accesses the network."""
    config = json.loads((root / "data/pipeline-config.json").read_text(encoding="utf-8"))
    years, metros = config["years"], config["metros"]
    raw = root / "data/raw/acs"
    processed = root / "data/processed/housing_dashboard_sample.json"
    report = root / "data/processed/quality_report.json"
    api_key = None
    if not offline:
        load_local_env(root)
        api_key = os.getenv("CENSUS_API_KEY")
        if not api_key:
            raise RuntimeError("CENSUS_API_KEY is required for live refresh; use --offline to replay saved data.")
    snapshots = {}
    for year in years:
        file = raw / f"acs_metro_snapshot_{year}.json"
        snapshots[year] = json.loads(file.read_text(encoding="utf-8")) if offline else select_rows(fetch_json(build_acs_url(year, "*", api_key)), metros)
    observations, quality = normalize(snapshots, metros, years)
    previous = json.loads(processed.read_text(encoding="utf-8")) if processed.exists() else {}
    regions = [{**metro, "populationLabel": "Metro area"} for metro in metros]
    dataset = {
        "updatedAt": previous.get("updatedAt") if previous.get("observations") == observations and previous.get("regions") == regions else datetime.now(timezone.utc).isoformat(),
        "source": f"U.S. Census ACS 1-year estimates ({min(years)}-{max(years)} metro snapshots)",
        "regions": regions, "observations": observations, "insights": [],
    }
    if check:
        if previous != dataset or not report.exists() or json.loads(report.read_text(encoding="utf-8")) != quality:
            raise ValueError("Processed artifacts differ from raw replay; run pnpm data:replay and review the diff.")
        print(f"PASS offline replay: {len(metros)} metros, {len(years)} years, {len(observations)} observations; no writes.")
        return
    if not offline:
        for year, rows in snapshots.items():
            publish_json(raw / f"acs_metro_snapshot_{year}.json", rows)
    publish_json(processed, dataset)
    publish_json(report, quality)
    print(f"Published {len(observations)} validated observations ({len(metros)} metros x {len(years)} years).")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="Rebuild only from saved raw snapshots")
    parser.add_argument("--check", action="store_true", help="Verify exact offline reproduction without writes")
    args = parser.parse_args()
    try:
        run(offline=args.offline or args.check, check=args.check)
    except (RuntimeError, ValueError, OSError) as error:
        # The fetch layer redacts credentials before errors reach this boundary.
        parser.exit(1, f"Pipeline failed: {error}\n")


if __name__ == "__main__":
    main()
