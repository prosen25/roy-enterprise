/** Mock payment methods and their availability (BR-PAY). B2B methods arrive in P6. */
export const PAYMENT_METHODS = ["UPI", "CARD", "NETBANKING", "WALLET", "EMI", "COD"] as const;
export type PaymentMethodCode = (typeof PAYMENT_METHODS)[number];

/** Includes bank transfer, which only business accounts (P6) can choose. */
export const PAYMENT_LABELS: Record<PaymentMethodCode | "BANK_TRANSFER", string> = {
  BANK_TRANSFER: "Bank transfer",
  UPI: "UPI",
  CARD: "Credit / debit card",
  NETBANKING: "Net banking",
  WALLET: "Wallet",
  EMI: "EMI",
  COD: "Cash on Delivery",
};

export const EMI_MIN_TOTAL = 3000;
const EMI_ANNUAL_RATE = 0.14;

export type PaymentOption = {
  method: PaymentMethodCode;
  label: string;
  available: boolean;
  /** Why it is unavailable. */
  reason?: string;
};

export function paymentOptions(input: {
  total: number;
  codAllowed: boolean;
  codLimit: number;
  /** Custom packs are built to order, so no Cash on Delivery (BR-PAY). */
  hasBuilderItems?: boolean;
}): PaymentOption[] {
  return PAYMENT_METHODS.map((method) => {
    let reason: string | undefined;
    if (method === "EMI" && input.total < EMI_MIN_TOTAL)
      reason = `Available on orders of ₹${EMI_MIN_TOTAL.toLocaleString("en-IN")} and above.`;
    if (method === "COD") {
      if (input.hasBuilderItems) reason = "Not available for custom-built packs.";
      else if (input.total > input.codLimit)
        reason = `Available up to ₹${input.codLimit.toLocaleString("en-IN")}.`;
      else if (!input.codAllowed) reason = "Not available for this PIN code.";
    }
    return { method, label: PAYMENT_LABELS[method], available: !reason, reason };
  });
}

export const isMethodAvailable = (method: string, input: Parameters<typeof paymentOptions>[0]) =>
  paymentOptions(input).some((o) => o.method === method && o.available);

/** Informational 3/6/9/12-month plan at a mock 14% a year. */
export function emiPlan(total: number) {
  const r = EMI_ANNUAL_RATE / 12;
  return [3, 6, 9, 12].map((months) => {
    const monthly = Math.ceil((total * r) / (1 - (1 + r) ** -months));
    return { months, monthly };
  });
}
