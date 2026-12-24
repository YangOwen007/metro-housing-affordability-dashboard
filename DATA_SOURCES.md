# Data sources and methodology

This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.

Source: U.S. Census Bureau, American Community Survey (ACS), 1-year estimates, 2021-2025. API documentation: https://www.census.gov/data/developers/data-sets/acs-1year.html

The raw snapshots in `data/raw/acs` are aggregate metropolitan-area API responses. `scripts/fetch_housing_data.py` produces `data/processed/housing_dashboard_sample.json` after numeric validation, rounding and derived calculations. No individual respondent or household records are included. Do not use these data to identify respondents or combine them with other sources for re-identification.

## Geographic scope

The exact 12-metro comparison set and five vintages are versioned in `data/pipeline-config.json`: Austin, Miami, San Diego, Seattle, Atlanta, Boston, Chicago, Dallas, Denver, Los Angeles, New York and Washington. Short city/state labels refer to entire metropolitan areas, not municipal boundaries or all states included in a CBSA. The set is illustrative, not a nationally representative sample. Census metro names/boundaries may differ by vintage.

## Variables and transformations

| Display | Source / calculation |
| --- | --- |
| Median monthly gross rent | B25064_001E |
| Median owner-occupied home value | B25077_001E |
| Median income for all households | B19013_001E |
| Total housing vacancy | B25002_003E / B25002_001E x 100 |
| Rent / income ratio | B25064_001E x 12 / B19013_001E x 100 |

Derived ratios, comparisons, rounding and written interpretations are project calculations, not Census Bureau conclusions. A ratio of medians is not individual renter cost burden. Total vacancy includes seasonal and other vacancies, not just available rentals. Dollar amounts are nominal; no inflation adjustment or margins of error are included. Rankings do not imply statistical significance. January 1 dates identify annual records, not monthly observations. `updatedAt` is artifact/import metadata, not a Census publication date.

## Use and rights

Federal government works are generally not subject to U.S. copyright protection under 17 USC 105; that does not waive API terms, confidentiality restrictions or trademark rules, and is not a blanket rule for third-party material. The project's MIT license does not claim exclusive rights over Census estimates. This repository includes numerical aggregate data, not Census logos or website photographs.

The API terms permit statistical display/analysis and prohibit misleading source attribution and re-identification. The refresh process makes one keyed, projected metro query per year (five requests, six fields), then retains only configured CBSAs. Visitor browsers do not call Census. The pipeline does not scrape websites. Review current service limits before expanding the pipeline; do not circumvent limits or access controls.

## Reproduction and data quality

`pnpm data:replay` rebuilds the normalized artifact and quality report from committed raw snapshots, without a key or network access. `pnpm data:check` independently recomputes both and fails if they differ, without writing files. Checks reject duplicate source keys, missing configured metros/years, negative suppression sentinels, nonfinite values, nonpositive denominators and impossible vacancy counts. The quality report records completeness checks, not survey accuracy. The grid is 12 metros x 5 years = 60 observations.

The growth-gap table subtracts the percentage growth of median household income from the percentage growth of median rent over matching endpoints. Its unit is percentage points. The indexed chart divides each series by its first selected value and multiplies by 100. Neither calculation is an inflation-adjusted or statistically tested causal measure. The annual SQL query in `sql/annual_growth.sql` uses LAG to compare adjacent years and returns NULL across missing years.

- API terms: https://www.census.gov/data/developers/about/terms-of-service.html
- Query guidance: https://www.census.gov/data/developers/guidance/api-user-guide.Query_Limits.html
- Federal works: https://www.copyright.gov/title17/92chap1.html#105

The figures are estimates for general information, not financial, investment, legal or individualized housing advice. Accuracy, completeness and continuous availability are not guaranteed. Report corrections or attribution questions to yangowen.projects@gmail.com.
