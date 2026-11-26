import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MEP-Calc SNI | Engineering Calculation Suite",
  description:
    "Aplikasi web perhitungan rekayasa dasar MEP (Mechanical, Electrical, Plumbing) gedung sesuai Standar Nasional Indonesia (SNI).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen font-sans blueprint-grid">{children}</body>
    </html>
  );
}
