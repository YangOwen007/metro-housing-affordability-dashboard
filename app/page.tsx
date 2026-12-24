import { DashboardShell } from "@/components/dashboard-shell";
import { getDashboardDataset } from "@/lib/dashboard-repository";
import { InvalidFilterError, parseDashboardFilters } from "@/lib/dashboard-filters";

// Read at request time so deployments do not freeze database results during build.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// The page stays thin so the data contract and UI logic are easier to read separately.
export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const dataset = await getDashboardDataset();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") query.set(key, value);
    else if (Array.isArray(value)) query.set(key, "invalid-duplicate-parameter");
  }
  try {
    return <DashboardShell dataset={dataset} initialFilters={parseDashboardFilters(query, dataset)} />;
  } catch (error) {
    if (!(error instanceof InvalidFilterError)) throw error;
    // A malformed shared link should offer recovery rather than a server failure.
    return <DashboardShell dataset={dataset} initialFilters={parseDashboardFilters(new URLSearchParams(), dataset)} filterWarning="The link contained invalid filters. Showing the default comparison." />;
  }
}
