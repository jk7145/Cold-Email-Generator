import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Proofr — cold outreach, done honestly",
  description:
    "A cold-emailing tool for Indian startup internships: build your background, rank real founders, draft grounded emails, track outreach.",
};

const NAV = [
  { href: "/background", label: "Background", hint: "1" },
  { href: "/people", label: "People", hint: "2" },
  { href: "/profile", label: "Profile", hint: "3" },
  { href: "/email", label: "Email", hint: "4" },
  { href: "/outreach", label: "Outreach", hint: "5" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">
        <div className="flex min-h-screen">
          <aside className="w-56 shrink-0 border-r border-slate-200 bg-white p-4">
            <Link href="/" className="mb-6 block">
              <span className="text-xl font-bold tracking-tight text-emerald-700">proofr</span>
              <span className="block text-xs text-slate-500">honest cold outreach</span>
            </Link>
            <nav className="space-y-1">
              {NAV.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-slate-100 text-[10px] text-slate-500">
                    {n.hint}
                  </span>
                  {n.label}
                </Link>
              ))}
            </nav>
            <p className="mt-8 rounded-md bg-amber-50 p-3 text-[11px] leading-4 text-amber-800">
              Emails are only ever sent to your own TEST_RECIPIENT. Real
              outreach is disabled by design.
            </p>
          </aside>
          <main className="min-w-0 flex-1 p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
