/** Before/after comparison for the audit log (SPEC §7.12). */
export type Change = { field: string; before: string; after: string };

const show = (v: unknown): string => {
  if (v === undefined || v === null || v === "") return "—";
  if (typeof v !== "object") return String(v);
  // Key order must not make two equal objects look different.
  return JSON.stringify(v, (_, x: unknown) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  );
};

const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Fields that differ, in name order. A missing side means everything was added or removed. */
export function diffFields(before: unknown, after: unknown): Change[] {
  const a = asRecord(before);
  const b = asRecord(after);
  return [...new Set([...Object.keys(a), ...Object.keys(b)])]
    .sort()
    .map((field) => ({ field, before: show(a[field]), after: show(b[field]) }))
    .filter((c) => c.before !== c.after);
}
