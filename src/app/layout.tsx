import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Drafting Instruction Tracker",
  description: "An assistant for legislative drafters that extracts, tracks, and reconciles drafting instructions.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-[var(--border)] bg-[var(--navy)] text-parchment">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <a href="/" className="flex items-baseline gap-2">
              <span className="font-serif text-xl tracking-tight">Drafting Instruction Tracker</span>
              <span className="text-xs uppercase tracking-widest text-[#c9b98a]">for legislative counsel</span>
            </a>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
      </body>
    </html>
  );
}
