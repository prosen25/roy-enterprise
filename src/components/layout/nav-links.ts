/** Primary navigation. Entries for later phases are added as their pages ship (feature-flagged). */
export const NAV_LINKS = [
  { href: "/", label: "Home", wideOnly: true },
  { href: "/battery-finder", label: "Battery Finder", wideOnly: false },
  { href: "/calculators", label: "Calculators", wideOnly: false },
  { href: "/about", label: "About", wideOnly: true },
  { href: "/certifications", label: "Certifications", wideOnly: true },
  { href: "/contact", label: "Contact", wideOnly: true },
] as const;

type NavLink = { href: string; label: string; wideOnly: boolean };

/** Left out of the desktop header when the Builder is on; the logo and footer still link to them. */
export const CROWDED_OUT: readonly string[] = ["/", "/certifications"];

/** With the Pack Builder on, it takes Calculators' place in the narrower desktop header. */
export function navLinks(packBuilder: boolean): NavLink[] {
  if (!packBuilder) return [...NAV_LINKS];
  return NAV_LINKS.flatMap((l): NavLink[] =>
    l.href === "/calculators"
      ? [
          { href: "/pack-builder", label: "Pack Builder", wideOnly: false },
          { ...l, wideOnly: true },
        ]
      : [l],
  );
}
