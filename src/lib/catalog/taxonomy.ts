/** Labels and navigation for the catalogue (SPEC §3.2, §6.1). Shared by server and client code. */

export const APPLICATIONS = [
  "E_CYCLE",
  "E_SCOOTER",
  "E_RICKSHAW",
  "GOLF_CART",
  "SOLAR",
  "INVERTER",
  "DRONE",
  "ROBOTICS",
  "PORTABLE",
  "TELECOM_UPS",
  "MEDICAL",
  "DIY",
] as const;
export type ApplicationKey = (typeof APPLICATIONS)[number];

export const APPLICATION_META: Record<
  ApplicationKey,
  { label: string; slug: string; blurb: string }
> = {
  E_CYCLE: {
    label: "E-cycle",
    slug: "e-cycle",
    blurb: "Packs and chargers for electric bicycles.",
  },
  E_SCOOTER: {
    label: "E-scooter",
    slug: "e-scooter",
    blurb: "Long-life packs for electric scooters and motorcycles.",
  },
  E_RICKSHAW: {
    label: "E-rickshaw",
    slug: "e-rickshaw",
    blurb: "High-capacity LFP packs for passenger and cargo e-rickshaws.",
  },
  GOLF_CART: {
    label: "Golf cart",
    slug: "golf-cart",
    blurb: "Deep-cycle packs for golf carts and utility vehicles.",
  },
  SOLAR: {
    label: "Solar",
    slug: "solar",
    blurb: "Storage batteries for rooftop and off-grid solar.",
  },
  INVERTER: {
    label: "Inverter backup",
    slug: "inverter",
    blurb: "Drop-in lithium replacements for lead-acid inverter batteries.",
  },
  DRONE: { label: "Drone", slug: "drone", blurb: "High-discharge LiPo packs for drones and RC." },
  ROBOTICS: {
    label: "Robotics",
    slug: "robotics",
    blurb: "Packs for AGVs, robots and automation.",
  },
  PORTABLE: {
    label: "Portable power",
    slug: "portable",
    blurb: "Power stations, banks and compact cells.",
  },
  TELECOM_UPS: {
    label: "Telecom / UPS",
    slug: "telecom-ups",
    blurb: "48 V rack and cabinet batteries for telecom and UPS.",
  },
  MEDICAL: {
    label: "Medical",
    slug: "medical",
    blurb: "Reliable backup power for medical equipment.",
  },
  DIY: {
    label: "DIY builders",
    slug: "diy",
    blurb: "Cells, BMS and accessories to build your own pack.",
  },
};

export function applicationFromSlug(slug: string): ApplicationKey | null {
  return APPLICATIONS.find((a) => APPLICATION_META[a].slug === slug) ?? null;
}

export const CHEMISTRY_LABEL: Record<string, string> = {
  NMC: "NMC (Li-ion)",
  LFP: "LFP (LiFePO₄)",
  LTO: "LTO",
  LCO: "LCO",
  LIPO: "LiPo",
};
export const CHEMISTRY_SHORT: Record<string, string> = {
  NMC: "NMC",
  LFP: "LFP",
  LTO: "LTO",
  LCO: "LCO",
  LIPO: "LiPo",
};

export const CELL_FORMAT_LABEL: Record<string, string> = {
  C18650: "18650",
  C21700: "21700",
  C26650: "26650",
  C32700: "32700",
  PRISMATIC: "Prismatic",
  POUCH: "Pouch",
};

export const BMS_TYPE_LABEL: Record<string, string> = {
  STANDARD: "Standard",
  SMART_BT: "Smart (Bluetooth)",
};

export type CategoryNav = {
  slug: string;
  name: string;
  /** Sub-links shown in the mega-menu: label + filter query. */
  links: { label: string; query: string }[];
};

/** The 8 visible categories, in menu order. Refurbished (Phase 2) is seeded hidden. */
export const CATEGORY_NAV: CategoryNav[] = [
  {
    slug: "li-ion-cells",
    name: "Li-ion cells",
    links: [
      { label: "18650 cells", query: "cellFormat=C18650" },
      { label: "21700 cells", query: "cellFormat=C21700" },
      { label: "LFP prismatic cells", query: "chemistry=LFP&cellFormat=PRISMATIC" },
    ],
  },
  {
    slug: "ev-battery-packs",
    name: "EV battery packs",
    links: [
      { label: "E-cycle & e-scooter packs", query: "application=E_CYCLE&application=E_SCOOTER" },
      { label: "E-rickshaw packs", query: "application=E_RICKSHAW" },
      { label: "LFP packs", query: "chemistry=LFP" },
    ],
  },
  {
    slug: "energy-storage",
    name: "Energy storage",
    links: [
      { label: "Inverter batteries", query: "application=INVERTER" },
      { label: "Solar storage", query: "application=SOLAR" },
      { label: "Wall & rack mount", query: "voltage=51.2" },
    ],
  },
  {
    slug: "specialty-portable",
    name: "Specialty & portable",
    links: [
      { label: "Drone packs", query: "application=DRONE" },
      { label: "Portable power", query: "application=PORTABLE" },
      { label: "Telecom batteries", query: "application=TELECOM_UPS" },
    ],
  },
  {
    slug: "bms-electronics",
    name: "BMS & electronics",
    links: [
      { label: "Smart Bluetooth BMS", query: "smartBms=1" },
      { label: "LFP BMS", query: "chemistry=LFP" },
    ],
  },
  {
    slug: "chargers",
    name: "Chargers",
    links: [
      { label: "LFP chargers", query: "chemistry=LFP" },
      { label: "NMC chargers", query: "chemistry=NMC" },
    ],
  },
  {
    slug: "ev-components",
    name: "EV components",
    links: [
      { label: "Controllers", query: "q=controller" },
      { label: "Motor kits", query: "q=motor" },
    ],
  },
  {
    slug: "accessories-diy",
    name: "Accessories & DIY",
    links: [
      { label: "Nickel strip & holders", query: "q=nickel" },
      { label: "Connectors & wire", query: "q=connector" },
    ],
  },
];

export const SORT_OPTIONS = [
  { value: "relevance", label: "Relevance" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "capacity-desc", label: "Capacity: high to low" },
  { value: "newest", label: "Newest" },
  { value: "rating", label: "Top rated" },
] as const;
export type SortKey = (typeof SORT_OPTIONS)[number]["value"];
