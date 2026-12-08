import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Expand Business — Loyalty & Rewards",
  description: "Customer loyalty wallet, check-in, feedback and referrals",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="mx-auto min-h-screen max-w-md bg-slate-50 antialiased">
        {children}
      </body>
    </html>
  );
}
