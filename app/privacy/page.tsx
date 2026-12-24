import type { Metadata } from "next";
import { LegalPage } from "@/components/legal-page";

export const metadata: Metadata = { title: "Privacy | Metro Housing Affordability Dashboard" };

// Describe observed app behavior separately from hosting practices still to be verified.
export default function PrivacyPage() {
  return <LegalPage title="Privacy notice">
    <h2>Dashboard data and controls</h2>
    <p>The dashboard displays public, aggregate Census ACS statistics. It has no accounts, uploads,
      advertising or application analytics. Metro, metric and year selections stay in page memory;
      the app does not save them in cookies, local storage, or a visitor database. Selections also appear
      in the URL to support sharing; requested URLs, including these filters, may appear in hosting logs.</p>
    <h2>Hosting and request information</h2>
    <p>A hosting provider may process IP addresses, browser or device information, requested URLs,
      timestamps and security logs to deliver and protect the website. The application does not
      deliberately add these details to its housing database or application logs.</p>
    <p><strong>Before public deployment:</strong> Vercel is the intended host, but an actual deployment,
      provider log-retention period, cookie behavior and any international processing arrangements
      have not been verified. These details must be checked and this notice finalized before release.
      No particular retention period or deletion guarantee is claimed here.</p>
    <h2>Other services</h2>
    <p>Census requests run in a separate data-refresh process, not in your browser. Census receives
      that process&apos;s network request and API key. An optional database stores aggregate housing
      statistics and import records, not visitor profiles. This app has no runtime AI service.
      GitHub separately handles visits to its repository under its own privacy statement.</p>
    <h2>Cookies and tracking</h2>
    <p>The application sets no analytics or advertising cookies. Hosting, preview-protection or security
      features may behave differently; production behavior must be verified. Any future nonessential
      tracking requires a new assessment and updated disclosures before activation.</p>
    <h2>Messages, retention and requests</h2>
    <p>If you email the operator, your email address and message are used to handle your request.
      Messages should be retained only as needed to respond or meet applicable obligations. The
      mailbox provider may process these messages under its own terms. There is no dashboard
      account or stored filter history to delete. You may request access, correction or deletion
      of personal information the operator holds; applicable rights and exceptions depend on law.</p>
    <h2>Children and changes</h2>
    <p>The project is for a general audience and is not directed to children under 13. It does not
      knowingly solicit children&apos;s personal information. Contact the operator if you believe such
      information was received. Material changes to data handling will be described in this notice.</p>
  </LegalPage>;
}
