/**
 * Spec-aware search parsing (FR-SRCH-02/03): spec tokens become filters; the remaining words
 * are matched as text (trigram similarity on the server).
 */
import type { Filters } from "@/lib/catalog/filters";

/** Nominal-voltage classes: a "48v" search means any pack in the 48 V system class (AC: 48–51.2 V). */
const VOLTAGE_CLASSES: Record<number, number[]> = {
  12: [12, 12.8],
  24: [24, 25.6],
  36: [36, 37],
  48: [48, 51.2],
  60: [60, 64],
  72: [72, 76.8],
};
export function voltageClass(v: number): number[] {
  return VOLTAGE_CLASSES[v] ?? [v];
}

export type ParsedQuery = {
  /** Words left over for text matching. */
  text: string[];
  /** Filters implied by spec tokens and synonyms. */
  filters: Partial<Filters>;
  /** One chip per consumed token; `raw` is the text to remove from q to drop it. */
  chips: { label: string; raw: string }[];
};

const PHRASES: { re: RegExp; apply: (f: Partial<Filters>) => void; label: string }[] = [
  {
    re: /\binverter\s+batter(?:y|ies)\b/i,
    label: "Inverter backup",
    apply: (f) => addTo(f, "application", ["INVERTER"]),
  },
  {
    re: /\be[\s-]?bikes?\b/i,
    label: "E-cycle / E-scooter",
    apply: (f) => addTo(f, "application", ["E_CYCLE", "E_SCOOTER"]),
  },
  {
    re: /\be[\s-]?rickshaws?\b/i,
    label: "E-rickshaw",
    apply: (f) => addTo(f, "application", ["E_RICKSHAW"]),
  },
  {
    re: /\brickshaws?\b/i,
    label: "E-rickshaw",
    apply: (f) => addTo(f, "application", ["E_RICKSHAW"]),
  },
];

function addTo(
  f: Partial<Filters>,
  key: "application" | "chemistry" | "cellFormat" | "voltage",
  vals: (string | number)[],
) {
  const cur = ((f[key] as (string | number)[] | undefined) ?? []).slice();
  for (const v of vals) if (!cur.includes(v)) cur.push(v);
  (f as Record<string, unknown>)[key] = cur;
}

const num = (s: string) => Number(s);
const fmt = (n: number) => String(Number(n.toFixed(2)));

export function parseSearchQuery(q: string): ParsedQuery {
  const filters: Partial<Filters> = {};
  const chips: ParsedQuery["chips"] = [];
  let rest = q.trim();

  for (const p of PHRASES) {
    const m = rest.match(p.re);
    if (m) {
      p.apply(filters);
      chips.push({ label: p.label, raw: m[0] });
      rest = rest.replace(m[0], " ");
    }
  }

  const text: string[] = [];
  for (const raw of rest.split(/\s+/).filter(Boolean)) {
    const t = raw.toLowerCase();
    let m: RegExpMatchArray | null;
    if ((m = t.match(/^(\d+(?:\.\d+)?)v$/))) {
      addTo(filters, "voltage", voltageClass(num(m[1] ?? "")));
      chips.push({ label: `${fmt(num(m[1] ?? ""))} V`, raw });
    } else if ((m = t.match(/^(\d+(?:\.\d+)?)ah$/))) {
      filters.capacityMin = Math.max(filters.capacityMin ?? 0, num(m[1] ?? ""));
      chips.push({ label: `≥ ${fmt(num(m[1] ?? ""))} Ah`, raw });
    } else if ((m = t.match(/^(\d+(?:\.\d+)?)kwh$/))) {
      filters.energyMin = Math.max(filters.energyMin ?? 0, Math.round(num(m[1] ?? "") * 1000));
      chips.push({ label: `≥ ${fmt(num(m[1] ?? ""))} kWh`, raw });
    } else if ((m = t.match(/^(\d+)wh$/))) {
      filters.energyMin = Math.max(filters.energyMin ?? 0, num(m[1] ?? ""));
      chips.push({ label: `≥ ${m[1] ?? ""} Wh`, raw });
    } else if (t === "lfp" || t === "lifepo4") {
      addTo(filters, "chemistry", ["LFP"]);
      chips.push({ label: "LFP", raw });
    } else if (t === "nmc") {
      addTo(filters, "chemistry", ["NMC"]);
      chips.push({ label: "NMC", raw });
    } else if (t === "lto") {
      addTo(filters, "chemistry", ["LTO"]);
      chips.push({ label: "LTO", raw });
    } else if (t === "lipo") {
      addTo(filters, "chemistry", ["LIPO"]);
      chips.push({ label: "LiPo", raw });
    } else if (/^(18650|21700|26650|32700)$/.test(t)) {
      addTo(filters, "cellFormat", [`C${t}`]);
      chips.push({ label: t, raw });
    } else if (t === "bms") {
      filters.bms = true;
      chips.push({ label: "BMS included", raw });
    } else if (t === "smart") {
      filters.smartBms = true;
      chips.push({ label: "Smart BMS", raw });
    } else {
      text.push(raw);
    }
  }
  return { text, filters, chips };
}

/** q with one token removed (used by the chip "×" links). */
export function removeFromQuery(q: string, raw: string): string {
  return q.replace(raw, " ").replace(/\s+/g, " ").trim();
}
