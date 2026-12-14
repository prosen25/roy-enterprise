import { paymentRef } from "@/lib/orders/format";
import type { PaymentMethodCode } from "@/lib/orders/payment-methods";

export type PaymentOutcome = "success" | "failure";

/** Stable interface so a real gateway could be plugged in later (PLAN §2.2). */
export interface PaymentProvider {
  charge(input: {
    orderNo: string;
    amount: number;
    method: PaymentMethodCode;
    /** Mock only: the button the user pressed. */
    simulate: PaymentOutcome;
  }): Promise<{ ok: boolean; ref: string }>;
  refund(input: { orderNo: string; amount: number }): Promise<{ ref: string }>;
}

export const paymentProvider: PaymentProvider = {
  async charge({ simulate }) {
    return { ok: simulate === "success", ref: paymentRef() };
  },
  async refund() {
    return { ref: paymentRef() };
  },
};
