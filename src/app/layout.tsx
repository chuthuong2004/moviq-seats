import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Seats",
  description: "Small events with limited seats and an automatic waitlist.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">
        <div className="mx-auto max-w-2xl px-4 py-8">
          <nav className="mb-8">
            <Link href="/" className="text-lg font-semibold tracking-tight">
              Seats
            </Link>
          </nav>
          {children}
        </div>
      </body>
    </html>
  );
}
