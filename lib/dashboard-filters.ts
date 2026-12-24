import type { DashboardDataset, MetricKey } from "../types/dashboard";

export type DashboardFilters = {
  regionId: string;
  comparisonRegionIds: string[];
  metric: MetricKey;
  startYear: number;
  endYear: number;
  view: "values" | "indexed";
};
export class InvalidFilterError extends Error {}
const metrics = new Set(["medianRent", "medianHomeValue", "medianIncome", "vacancyRate", "affordabilityPressure"]);

// One parser keeps shared URLs and exports aligned; never trust query-string values.
export function parseDashboardFilters(params: URLSearchParams, dataset: DashboardDataset): DashboardFilters {
  for (const key of ["metro", "compare", "metric", "from", "to", "view"]) {
    if (params.getAll(key).length > 1) throw new InvalidFilterError("Filter parameters must not be repeated.");
  }
  const years = [...new Set(dataset.observations.map((record) => new Date(record.date).getUTCFullYear()))].sort((a, b) => a - b);
  const ids = new Set(dataset.regions.map((region) => region.id));
  const regionId = params.get("metro") ?? dataset.regions[0]?.id ?? "";
  const comparisonRegionIds = params.has("compare") ? params.get("compare")!.split(",") : dataset.regions.slice(0, 2).map((region) => region.id);
  const metric = params.get("metric") ?? "medianRent";
  const year = (key: string, fallback: number) => {
    const raw = params.get(key);
    if (raw !== null && !/^\d{4}$/.test(raw)) throw new InvalidFilterError("Years must be four-digit values in the dataset.");
    const value = raw === null ? fallback : Number(raw);
    if (!years.includes(value)) throw new InvalidFilterError("Selected year is not available.");
    return value;
  };
  const startYear = year("from", years[0]);
  const endYear = year("to", years.at(-1)!);
  const view = params.get("view") ?? "values";
  if (!ids.has(regionId) || comparisonRegionIds.length < 1 || comparisonRegionIds.length > 2 ||
      new Set(comparisonRegionIds).size !== comparisonRegionIds.length || comparisonRegionIds.some((id) => !ids.has(id))) {
    throw new InvalidFilterError("Choose one or two different metros from the dataset.");
  }
  if (!metrics.has(metric) || (view !== "values" && view !== "indexed") || startYear > endYear) {
    throw new InvalidFilterError("Invalid metric, chart view or year range.");
  }
  return { regionId, comparisonRegionIds, metric: metric as MetricKey, startYear, endYear, view };
}

// Stable parameter order makes a copied link reproduce the exact comparison.
export function serializeFilters(filters: DashboardFilters) {
  return new URLSearchParams({
    metro: filters.regionId, compare: filters.comparisonRegionIds.join(","), metric: filters.metric,
    from: String(filters.startYear), to: String(filters.endYear), view: filters.view
  });
}
