/** Primary navigation. Entries for later phases are added as their pages ship (feature-flagged). */
export const NAV_LINKS = [
  { href: "/", label: "Home", wideOnly: true },
  { href: "/battery-finder", label: "Battery Finder", wideOnly: false },
  { href: "/calculators", label: "Calculators", wideOnly: false },
  { href: "/about", label: "About", wideOnly: true },
  { href: "/certifications", label: "Certifications", wideOnly: true },
  { href: "/contact", label: "Contact", wideOnly: true },
] as const;
