# Portfolio and interview notes

These statements describe implemented functionality, not user adoption or production scale. Use only wording you can explain and verify yourself.

## Short project description

Metro Housing Affordability Dashboard compares Census ACS rent, income, home value and vacancy estimates for 12 U.S. metros across 2021-2025. A Python ingestion pipeline validates raw snapshots, supports exact offline replay, and optionally imports into PostgreSQL. A Next.js interface offers indexed comparisons, rent-versus-income growth analysis, shareable filters and CSV exports.

## Resume bullet options

- Built a TypeScript/Next.js dashboard for 60 annual Census ACS observations across 12 metros, with indexed charts, validated shareable filters and CSV export.
- Developed a Python ingestion pipeline with batch API requests, bounded retries, complete-grid validation and credential-free offline replay checked in CI.
- Modeled PostgreSQL time-series records with unique metro/date constraints and transactional Prisma imports; verified SQL window-function growth analysis against independent calculations.

Pick two bullets that fit the role. Do not add a deployment URL, performance improvement, users served or a testing-coverage percentage unless you have separately verified it.

## Five-minute demo

1. Open the dashboard in file mode. Explain the question and the annual/aggregate limits before interpreting a ranking.
2. Compare two metros in actual and indexed modes. Show the growth-gap table and explain percentage points.
3. Copy a comparison URL and export its data. Show that invalid export filters return 400.
4. Run offline replay/check without a Census key. Open raw/processed records and the quality report.
5. Show the relational schema, transactional importer, SQL query and corresponding database test. Finish with one limitation and what you would measure before changing the architecture.

## Skills with evidence

| Skill | Evidence |
| --- | --- |
| Python/data ingestion | `scripts/fetch_housing_data.py` and offline/failure-path tests |
| SQL and relational modeling | `prisma/schema.prisma`, `sql/annual_growth.sql`, isolated DB integration test |
| TypeScript/API design | shared filters, CSV serializer and input validation |
| Testing and reproducibility | Node/Python tests, raw replay equality, production smoke workflow |
| Product and analytical judgment | actual/indexed views, unit-correct growth gap, explicit survey limitations |
| Responsible AI-assisted development | ability to explain, test and revise generated code rather than attributing unverified outcomes to yourself |
