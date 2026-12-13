import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";

export const metadata: Metadata = { title: "Certifications" };

const CERTS = [
  ["BIS IS 16046", "Safety of secondary lithium cells and batteries"],
  ["UN 38.3", "Transport testing for lithium batteries"],
  ["IEC 62133", "Safety requirements for portable sealed secondary cells"],
  ["AIS-156", "Safety requirements for L-category EV traction batteries"],
] as const;

export default function CertificationsPage() {
  return (
    <div className="container max-w-3xl space-y-6 py-12">
      <h1 className="text-3xl">Certifications</h1>
      <p className="text-sm text-neutral-500">
        Placeholder content for the prototype — no real certificates are held.
      </p>
      <ul className="space-y-3">
        {CERTS.map(([name, desc]) => (
          <li
            key={name}
            className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-white p-4"
          >
            <Badge>{name}</Badge>
            <span className="text-sm">{desc}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
