-- Annual rent-minus-income growth in percentage points, using ordered window functions.
-- Missing prior years yield NULL instead of being mislabeled as a one-year change.
WITH history AS (
  SELECT
    r.id AS region_id,
    r.name AS metro,
    EXTRACT(YEAR FROM o."observationDate")::integer AS year,
    o."medianRent" AS rent,
    o."medianIncome" AS income,
    LAG(o."medianRent") OVER metro_year AS previous_rent,
    LAG(o."medianIncome") OVER metro_year AS previous_income,
    LAG(EXTRACT(YEAR FROM o."observationDate")::integer) OVER metro_year AS previous_year
  FROM "MetricObservation" o
  JOIN "Region" r ON r.id = o."regionId"
  WINDOW metro_year AS (PARTITION BY r.id ORDER BY o."observationDate")
)
SELECT region_id, metro, year,
  CASE WHEN year = previous_year + 1 THEN (rent / NULLIF(previous_rent, 0) - 1) * 100 END AS rent_growth_percent,
  CASE WHEN year = previous_year + 1 THEN (income / NULLIF(previous_income, 0) - 1) * 100 END AS income_growth_percent,
  CASE WHEN year = previous_year + 1 THEN
    ((rent / NULLIF(previous_rent, 0)) - (income / NULLIF(previous_income, 0))) * 100
  END AS growth_gap_pp
FROM history
ORDER BY region_id, year;
