/** Delivery estimate: today + etaDays, skipping Sundays (BR-SHP). */
export function estimateDelivery(from: Date, etaDays: number): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  let remaining = Math.max(0, Math.floor(etaDays));
  while (remaining > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0) remaining--; // 0 = Sunday
  }
  // A delivery that would land on a Sunday moves to Monday.
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return d;
}

export type PinResult =
  | { status: "invalid" }
  | { status: "not-serviceable" }
  | { status: "hazmat-blocked"; city: string; state: string }
  | { status: "ok"; city: string; state: string; etaDate: string; codAllowed: boolean };

export const PIN_REGEX = /^[1-9]\d{5}$/;

/** Decide serviceability from a PinCode row (or null) and whether the product is hazmat. */
export function evaluatePin(
  row: {
    city: string;
    state: string;
    serviceable: boolean;
    hazmatAllowed: boolean;
    codAllowed: boolean;
    etaDays: number;
  } | null,
  isHazmat: boolean,
  today: Date = new Date(),
): PinResult {
  if (!row || !row.serviceable) return { status: "not-serviceable" };
  if (isHazmat && !row.hazmatAllowed) {
    return { status: "hazmat-blocked", city: row.city, state: row.state };
  }
  return {
    status: "ok",
    city: row.city,
    state: row.state,
    etaDate: estimateDelivery(today, row.etaDays).toISOString(),
    codAllowed: row.codAllowed,
  };
}
