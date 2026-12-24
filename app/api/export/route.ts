import { getDashboardDataset } from "@/lib/dashboard-repository";
import { InvalidFilterError, parseDashboardFilters } from "@/lib/dashboard-filters";
import { exportDashboardCsv } from "@/lib/dashboard-csv";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Read-only export shares data-source policy and filter validation with the page.
export async function GET(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const dataset = await getDashboardDataset();
    const filters = parseDashboardFilters(new URL(request.url).searchParams, dataset);
    return new Response(exportDashboardCsv(dataset, filters), { headers: {
      ...headers, "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="metro-housing-${filters.startYear}-${filters.endYear}.csv"`
    } });
  } catch (error) {
    if (error instanceof InvalidFilterError) return Response.json({ error: error.message }, { status: 400, headers });
    return Response.json({ error: "Dashboard data unavailable." }, { status: 503, headers });
  }
}
