# Metro Housing Affordability Dashboard

**Where is rent growing faster than income?** Compare annual Census ACS estimates across 12 U.S. metros, inspect the rent-minus-income growth gap, and download the records behind a comparison.

The committed dataset contains **60 observations: 12 metros x 5 vintages (2021-2025)**. It is small enough to inspect end to end. There is no claim of production usage, large-scale processing or statistically significant city rankings.

## Try it locally

Requires Node.js 22 or 24 and pnpm 10.17.1. Python 3.12+ is needed for pipeline replay/tests, not the dashboard server. No API key or database is needed for the default file mode.

```sh
git clone https://github.com/YangOwen007/metro-housing-affordability-dashboard.git
cd metro-housing-affordability-dashboard
pnpm install --frozen-lockfile
pnpm db:generate
pnpm notices:generate
pnpm dev
```

Open [localhost:3000](http://localhost:3000). Example shared comparison: [Seattle vs. Boston, indexed income, 2022-2025](http://localhost:3000/?metro=seattle-wa&compare=seattle-wa,boston-ma&metric=medianIncome&from=2022&to=2025&view=indexed).

If an existing `.env.local` selects a database, use `DATA_SOURCE_MODE=file` for the standalone demo. In PowerShell: `$env:DATA_SOURCE_MODE='file'`. On macOS/Linux: `export DATA_SOURCE_MODE=file`.

## What works

- Compare one or two metros with actual-value or indexed charts, configurable years and five metrics.
- Rank the tracked metros by rent growth minus income growth, with percentage-point units and matching endpoints.
- Share the exact selection in a URL and export every selected year's metrics as CSV.
- Fetch projected ACS data in five batch requests, reject malformed/incomplete records, and preserve selected raw snapshots.
- Rebuild processed data and its quality report offline; CI fails if replay does not match the committed artifacts.
- Optionally import into PostgreSQL with migrations, unique metro/date constraints and transactional upserts.
- Execute SQL window-function analysis and cross-check results in an isolated database integration test.

## Data flow and design

```text
Reviewed metro/year config -> Census API (one request per year)
                                      |
                             selected raw snapshots
                                      |
                       Python normalization + coverage checks
                                      |
                     processed JSON + quality report
                         |                    |
                   file repository     transactional Prisma import
                         |                    |
                         |          PostgreSQL + refresh audit records
                         +--------------------+
                                      |
                       Next.js page / JSON API / CSV export
                                      |
                    validated URL filters -> charts and tables
```

Next.js 15, React 19, TypeScript and Recharts form the frontend. Python uses the standard library. PostgreSQL/Prisma provide optional relational storage. File mode makes review reproducible; strict database mode fails visibly instead of hiding a database failure. There are no accounts, private uploads or runtime AI features.

Read [the engineering walkthrough](docs/ENGINEERING.md) for the rationale, failure paths, SQL explanation and tradeoffs. [Portfolio notes](docs/PORTFOLIO.md) contain a five-minute demo and factual resume bullet options.

## Reproduce the pipeline

```sh
pnpm data:check   # exact replay, no credentials/network/writes
pnpm data:replay  # rebuild processed artifacts from saved raw data
pnpm data:refresh # fetch current values for the configured vintages; key required
```

`python` must be on PATH. Windows users can substitute `py -3 scripts/fetch_housing_data.py --check`. Configure scope in [data/pipeline-config.json](data/pipeline-config.json). A new vintage requires a deliberate config review. All source records validate before publication; each output replacement is atomic, not the whole set of files. Timeouts and bounded retries cover transient request failures. API keys are never printed.

The [quality report](data/processed/quality_report.json) covers complete metro/year coverage, unique keys, finite nonnegative metrics, positive denominators and valid vacancy counts. Completeness is not a claim of statistical accuracy.

## Optional PostgreSQL

Copy `.env.example` to `.env.local` and set `DATABASE_URL` for a **new, empty** database:

```sh
pnpm db:generate
pnpm db:migrate
pnpm db:import
pnpm test:database
```

Set `DATA_SOURCE_MODE=database` and restart. Repeated imports update existing region/date observations; failures roll back the data transaction. Tests create and remove a separate temporary schema, leaving application tables untouched. [sql/annual_growth.sql](sql/annual_growth.sql) demonstrates joins, LAG, year-adjacency checks and division guards.

Existing databases created with `db:push` need the reviewed baseline procedure in [DEPLOYMENT.md](docs/DEPLOYMENT.md). Imports do not remove rows absent from the artifact. The GitHub refresh workflow commits data files; it does not update hosted databases.

| Environment variable | Required for |
| --- | --- |
| `DATA_SOURCE_MODE` | Optional: defaults to `file`; `database` is strict, explicit `auto` permits fallback |
| `DATABASE_URL` | Database reads, migrations and imports |
| `CENSUS_API_KEY` | Live refresh only; never frontend access |

Shell values override `.env.local`, which overrides `.env` in project scripts. Never commit env files or use `NEXT_PUBLIC_*` for secrets.

## Verification

```sh
pnpm lint
pnpm typecheck
pnpm test
python -m unittest discover -s tests -p 'test_*.py' -v
pnpm data:check
pnpm test:database # optional local PostgreSQL; supplied by CI
pnpm security:scan
pnpm audit --audit-level high
pnpm build
pnpm start
```

Tests cover storage policy, runtime validation, UTC filtering, shared URLs, CSV formula neutralization, indexed growth, incomplete inputs, offline tampering detection, licensing artifacts and database/SQL behavior. CI runs these checks plus production HTTP/CSV smoke tests. The audit had zero advisories in the December 23, 2026 local check; that is time-specific, not a security guarantee. Targeted overrides cross some upstream ranges; [maintenance notes](docs/ENGINEERING.md#dependency-maintenance) explain their verification and limits. Recharts 2 and ESLint 9 still emit support warnings.

## Data interpretation

This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.

| Metric | ACS variable / calculation |
| --- | --- |
| Median monthly gross rent | B25064_001E |
| Median owner-occupied home value | B25077_001E |
| Median income for all households | B19013_001E |
| Total housing vacancy | B25002_003E / B25002_001E x 100 |
| Rent / income ratio | Median gross rent x 12 / median household income x 100 |

City/state labels are shorthand for full metropolitan areas. The comparison set is illustrative, not nationally representative; boundaries may change across vintages. Dollars are nominal; inflation adjustments and margins of error are absent. The rent/income ratio is not measured individual renter burden. Total vacancy is not rental listing inventory. Growth-gap rankings are descriptive, not causal or statistically tested. See [DATA_SOURCES.md](DATA_SOURCES.md) for provenance and formulas.

## Deployment, privacy and license

No public demo is configured. The documented initial path is Vercel in file mode; hosting/account setup and real preview verification remain required. Hosted PostgreSQL additionally requires credentials, migrations, imports, pooling, backups and restore verification. Follow [the deployment guide](docs/DEPLOYMENT.md).

The app has no application analytics or visitor profiles. Shared filters appear in URLs and can enter host request logs. Hosting cookies, log retention and processor settings must be verified before publishing; see [PRIVACY.md](PRIVACY.md) and [TERMS.md](TERMS.md). Legal/privacy contact: [yangowen.projects@gmail.com](mailto:yangowen.projects@gmail.com).

Copyright (c) 2026 Owen Yang. Original contributions are [MIT licensed](LICENSE). Census data and dependencies retain separate legal status/licenses. `pnpm build` generates accompanying notices served through `/legal`; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Native binary/container distribution needs its own source/relinking compliance review.
