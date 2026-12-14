import Link from "next/link";
import { features } from "@/lib/features";
import { Logo } from "@/components/layout/logo";
import { PrototypeBanner } from "@/components/layout/prototype-banner";

const LEGAL = [
  ["terms", "Terms"],
  ["privacy", "Privacy"],
  ["shipping", "Shipping"],
  ["returns", "Returns"],
  ["warranty", "Warranty"],
  ["battery-safety", "Battery safety"],
] as const;

export function Footer() {
  return (
    <footer className="mt-16 bg-primary-700 text-white">
      <div className="container grid gap-8 py-10 md:grid-cols-3">
        <div className="space-y-3">
          <Logo light />
          <p className="max-w-xs text-sm text-white/80">
            Lithium batteries, chargers and BMS for EVs, solar and backup power.
          </p>
        </div>
        <nav aria-label="Company">
          <h2 className="mb-3 text-sm uppercase tracking-wide text-white/80">Company</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <Link className="hover:underline" href="/about">
                About us
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/certifications">
                Certifications
              </Link>
            </li>
            <li>
              <Link className="hover:underline" href="/contact">
                Contact
              </Link>
            </li>
            {features.cart && (
              <li>
                <Link className="hover:underline" href="/support/track">
                  Track an order
                </Link>
              </li>
            )}
          </ul>
        </nav>
        <nav aria-label="Legal">
          <h2 className="mb-3 text-sm uppercase tracking-wide text-white/80">Legal</h2>
          <ul className="space-y-2 text-sm">
            {LEGAL.map(([slug, label]) => (
              <li key={slug}>
                <Link className="hover:underline" href={`/legal/${slug}`}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <PrototypeBanner />
    </footer>
  );
}
