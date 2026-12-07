import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Reelo Clone — Merchant Portal",
  description: "Customer loyalty, CRM & marketing automation platform",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
