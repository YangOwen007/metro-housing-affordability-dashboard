import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";
import { censusNotice, estimatesNotice } from "@/lib/legal";

export const metadata: Metadata = { title: "Use and data disclaimer | Metro Housing Affordability Dashboard" };

// This informational notice avoids inventing account or upload contract terms.
export default function TermsPage() {
  return <LegalPage title="Use and data disclaimer">
    <h2>Information and limitations</h2>
    <p>{estimatesNotice} ACS values are survey estimates for metropolitan areas, not individual
      properties. Dollars are nominal; the dashboard omits inflation adjustments and margins of
      error. Rankings do not establish statistical significance.</p>
    <p>The annualized median-rent / median-household-income ratio is a ratio of medians. It does not
      measure an individual renter&apos;s cost burden. Total housing vacancy includes seasonal and
      other vacancies; it does not measure available rental listings.</p>
    <h2>Source and affiliation</h2>
    <p>{censusNotice} Calculated ratios, comparisons and written interpretations are this project&apos;s
      work and are not Census Bureau conclusions. Do not use Census data to identify respondents.</p>
    <h2>Availability and warranty</h2>
    <p>The dashboard and estimates are provided as is and as available, without a promise of
      completeness, accuracy, continuous availability or suitability for a particular purpose,
      to the extent permitted by applicable law. Nothing here excludes rights or liability
      that applicable law does not allow to be excluded.</p>
    <h2>Software and third-party rights</h2>
    <p>The MIT license applies to Owen Yang&apos;s original project code and documentation. Census data,
      dependencies and third-party material retain their separate legal status and licenses.
      See <a href="/legal">licenses and attribution</a> for the accompanying notices.</p>
    <p>There are no accounts, content uploads, purchases or public profiles in this app. This notice
      does not introduce subscription, arbitration or user-content licensing terms.</p>
  </LegalPage>;
}
