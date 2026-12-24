# Engineering walkthrough

## Product question

Where has median rent grown faster than median household income? The dashboard compares a deliberately chosen set of 12 metros over 2021-2025, not a national sample. Its 60 records are annual survey estimates. A small, reproducible dataset is enough to inspect the full engineering path; it is not evidence of large-scale processing.

## Follow one record

1. `data/pipeline-config.json` selects the CBSA codes and vintages. `build_acs_url` in `scripts/fetch_housing_data.py` requests only needed fields, once per year.
2. `select_rows` validates columns and tracked geography coverage. Raw selected records are saved under `data/raw/acs` with their original Census field names.
3. Pure `normalize` rejects invalid/suppressed numbers and derives total vacancy and the rent/income ratio. It checks a complete metro/year grid before publishing any data.
4. Offline replay executes that same transformation from committed snapshots. CI checks exact artifact/report equality, so a manually edited processed value fails even when it looks plausible.
5. The optional Prisma importer validates again, then upserts inside one transaction using unique `(regionId, observationDate)` keys. A successful RefreshRun commits with the observations. Repeated imports update rather than duplicate records.
6. The Next repository chooses file, strict database, or explicit fallback mode. Pages and exports share it. Database mode never silently falls back.
7. URL parameters are parsed at a separate boundary. The chart, CSV endpoint and shared link use the same contract. Invalid API parameters return 400; invalid page links recover visibly to defaults.

## Important decisions and tradeoffs

| Decision | Why | Tradeoff |
| --- | --- | --- |
| File mode by default | Reviewer can run the UI without services or credentials | Artifact changes require a redeploy |
| Optional PostgreSQL | Exercises relational constraints, migrations, transactions and SQL | Production imports/backups are still operator responsibilities |
| Python standard library | Replay and CI need no Python package installation | Transformation code is more explicit than a pandas notebook |
| One batch request per year | Five requests replace 60 metro/year calls | More untracked metros are fetched, then excluded from saved snapshots |
| Fixed reviewed vintages | Prevents silent changes in geographic/time scope | New ACS releases require a deliberate config update |
| No forecasting | Five annual points do not justify an impressive-looking predictive model | Focus is descriptive analysis rather than AI branding |
| No accounts or saved profiles | Public data comparisons do not need identity storage | Saved comparisons use a URL, not server persistence |
| Separate validation and analytics | Ingested JSON is untrusted; UI types do not validate it | Checks exist in both Python and JavaScript and need parity tests |

## Calculations to explain

- Rent/income ratio = median monthly gross rent x 12 / median income for all households x 100. It is a ratio of different populations' medians, not a measured renter burden distribution.
- Growth gap = rent percentage growth minus income percentage growth. A 20% rent increase and 10% income increase yields +10 percentage points, not a 10% change in burden.
- An indexed series starts at 100. A value of 125 means 25% growth relative to the first selected observation. Actual-value mode answers a different question: absolute levels.
- `sql/annual_growth.sql` uses a join and LAG partitioned by metro. It checks year adjacency and avoids dividing by zero. The isolated database test executes it and compares every result against independent arithmetic.

## Reliability and limitations

Requests have 30-second timeouts and at most three attempts for transient errors. Invalid credentials/queries fail without retries; error text does not expose the keyed URL. Every source record validates before output writes begin. Individual file replacements are atomic, but raw plus processed files are not one filesystem transaction. CI replay catches inconsistent artifacts; a disk failure during publication still needs recovery.

The grid is intentionally small. Database reads currently load the whole dataset; no claim of database scalability, benchmark speedup or real users is made. As scope grows, add query-side filtering and pagination based on measured needs, rather than caching or distributed infrastructure for a 60-row problem.

Dollar amounts are nominal and margins of error are absent. Metro boundaries can change between ACS vintages. A selected city/state label is shorthand for its full CBSA, and the comparison set is not representative of all U.S. households. Runtime health is not a guarantee of fresh data, statistical accuracy or cloud configuration.

## Dependency maintenance

December 23, 2026 updates keep Next.js on the 15.x line while addressing the registry audit. `pnpm-workspace.yaml` documents targeted transitive overrides. Sharp, minimatch, brace-expansion and deepmerge-ts overrides cross their previous declared dependency ranges; build/lint/Prisma generation/migration/import tests cover this project's current workflows, not every upstream API. Reassess these overrides when upgrading the parent framework/tooling; do not quietly remove the audit gate. Recharts 2 and ESLint 9 still emit support warnings and deserve separate migration work.

The generated license bundle is rebuilt from the actual installed dependencies. Public deployment still needs hosting/account setup and final privacy settings; native binary/container distribution needs its own license review. No new deployment or published CI result is claimed by local tests.

## Interview practice

Walk through one raw 2025 Austin record, find its normalized result, and explain the two derived metrics. Run `pnpm data:check`, then explain what it detects that schema validation alone cannot. Explain what happens if a database import fails halfway. Compare a 400 export request with a 503 storage failure. Explain why a shared query string is validated on the server rather than trusted from TypeScript controls.

Use AI assistance honestly: describe the design choices and tests you reviewed, explain the code yourself, and avoid claiming every line was written unaided. Do not claim production usage, large-scale throughput, or deployment until there is evidence.
