import Link from "next/link";
import type { ReactNode } from "react";
import { legalContact } from "@/lib/legal";

// Legal pages reuse the dashboard's visual language and provide a clear route back.
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className="page-shell legal-shell">
    <Link href="/">Back to dashboard</Link>
    <article className="panel-card legal-copy">
      <h1>{title}</h1>
      <p className="legal-date">Updated October 15, 2026. Operator: Owen Yang.</p>
      {children}
      <h2>Contact</h2>
      <p>For privacy, accessibility, attribution or legal questions, email <a href={`mailto:${legalContact}`}>{legalContact}</a>.
        Please do not send sensitive information through public GitHub issues.</p>
    </article>
  </main>;
}
