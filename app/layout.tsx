import type { Metadata } from "next";
import "./globals.css";

// Central metadata keeps the portfolio project presentation polished from day one.
export const metadata: Metadata = {
  title: "Metro Housing Affordability | Rent vs. Income",
  description:
    "Compare 2021-2025 Census ACS estimates across 12 U.S. metros. Explore rent versus income growth, indexed trends, and downloadable data."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
