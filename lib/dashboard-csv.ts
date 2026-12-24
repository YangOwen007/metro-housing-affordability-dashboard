import type { DashboardDataset } from "../types/dashboard";
import type { DashboardFilters } from "./dashboard-filters";

// Quote every cell and neutralize spreadsheet formulas in externally sourced labels.
export function csvCell(value: string | number) {
  const text = typeof value === "number" ? String(value) : /^[\s]*[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${text.replaceAll('"', '""')}"`;
}

export function exportDashboardCsv(dataset: DashboardDataset, filters: DashboardFilters) {
  const regions = new Map(dataset.regions.map((region) => [region.id, region]));
  const rows: Array<Array<string | number>> = [[
    "metro", "cbsa_code", "year", "median_monthly_gross_rent_usd", "median_home_value_usd",
    "median_household_income_usd", "total_vacancy_percent", "annual_rent_income_ratio_percent"
  ]];
  // Export all metrics and all selected years, not just the latest table snapshot.
  const records = dataset.observations.filter((record) => {
    const year = new Date(record.date).getUTCFullYear();
    return filters.comparisonRegionIds.includes(record.regionId) && year >= filters.startYear && year <= filters.endYear;
  }).sort((a, b) => a.regionId.localeCompare(b.regionId) || a.date.localeCompare(b.date));
  for (const record of records) {
    const region = regions.get(record.regionId)!;
    rows.push([region.name, region.cbsaCode, new Date(record.date).getUTCFullYear(), record.medianRent,
      record.medianHomeValue, record.medianIncome, record.vacancyRate, record.affordabilityPressure]);
  }
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
