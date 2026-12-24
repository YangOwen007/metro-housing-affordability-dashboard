import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { censusNotice } from "@/lib/legal";

export const metadata: Metadata = { title: "Licenses and attribution | Metro Housing Affordability Dashboard" };

// Serve license texts alongside the browser code, not just in the source repository.
export default function LegalNoticePage() {
  return <LegalPage title="Licenses and attribution">
    <h2>Original project work</h2>
    <p>Copyright (c) 2026 Owen Yang. Original code and documentation are available under the
      <a href="/legal/project-license.txt"> MIT license</a>. This does not relicense dependencies
      or claim ownership of Census data.</p>
    <h2>Dependency notices</h2>
    <p><a href="/legal/third-party-notices.txt">Read or download the third-party copyright and license texts.</a>
      These notices are generated from installed locked dependencies for the build platform,
      including bundled license files. They include development tools as well as runtime code.</p>
    <p>Server-only native libraries may have additional distribution obligations. These notices
      do not replace corresponding-source or relinking requirements if native binaries or
      containers are distributed. Regenerate and review notices when dependencies or build platforms change.</p>
    <h2>Census data</h2>
    <p>{censusNotice} Source: U.S. Census Bureau, ACS 1-year estimates, 2021-2025.
      <a href="https://www.census.gov/data/developers/about/terms-of-service.html"> Census API terms</a>.</p>
    <p>Metro labels are shorthand for complete CBSA areas. Ratios, comparisons, rounding and insights
      are project calculations; see <a href="/legal/data-sources.txt">data provenance and methodology</a>.</p>
    <h2>Screenshot and fonts</h2>
    <p>The repository screenshot was captured from this dashboard using public aggregate data.
      No third-party logos, photographs or media are included. Georgia and Times New Roman are
      requested as system fonts; their font files are not distributed by this project.</p>
  </LegalPage>;
}
