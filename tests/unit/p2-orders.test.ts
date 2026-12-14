import { describe, expect, it } from "vitest";
import {
  canAdminCancel,
  canCustomerCancel,
  canTransition,
  hasInvoice,
  nextFulfilmentStatus,
  ORDER_STATUSES,
} from "@/lib/orders/state";
import { amountInWords, awbNumber, formatOrderNo, paymentRef } from "@/lib/orders/format";
import { addressSchema } from "@/lib/validation/orders";
import { buildPdf } from "@/lib/pdf-lite";

describe("order state machine (SPEC §5.1)", () => {
  it("advances one step at a time", () => {
    expect(nextFulfilmentStatus("CONFIRMED")).toBe("PACKED");
    expect(nextFulfilmentStatus("OUT_FOR_DELIVERY")).toBe("DELIVERED");
    for (const s of ["PENDING_PAYMENT", "PAYMENT_FAILED", "DELIVERED", "CANCELLED"] as const)
      expect(nextFulfilmentStatus(s)).toBeNull();
  });
  it("guards illegal transitions", () => {
    expect(canTransition("PENDING_PAYMENT", "SHIPPED")).toBe(false);
    expect(canTransition("PAYMENT_FAILED", "CONFIRMED")).toBe(true);
    for (const to of ORDER_STATUSES) {
      expect(canTransition("DELIVERED", to)).toBe(false);
      expect(canTransition("CANCELLED", to)).toBe(false);
    }
  });
  it("lets customers cancel before packing and admins until shipping", () => {
    expect(canCustomerCancel("CONFIRMED")).toBe(true);
    expect(canCustomerCancel("PACKED")).toBe(false);
    expect(canAdminCancel("PACKED")).toBe(true);
    expect(canAdminCancel("SHIPPED")).toBe(false);
  });
  it("offers an invoice from CONFIRMED onwards", () => {
    expect(hasInvoice("PENDING_PAYMENT")).toBe(false);
    expect(hasInvoice("DELIVERED")).toBe(true);
    expect(hasInvoice("CANCELLED")).toBe(false);
  });
});

describe("numbering (SPEC §4.8)", () => {
  it("formats order numbers, payment references and AWBs", () => {
    expect(formatOrderNo(new Date(2026, 5, 1), 123)).toBe("RE-2026-000123");
    expect(paymentRef()).toMatch(/^PAY-[A-Z0-9]{8}$/);
    expect(awbNumber()).toMatch(/^RE\d{10}$/);
  });
  it("writes totals in Indian words", () => {
    expect(amountInWords(0)).toBe("Rupees Zero Only");
    expect(amountInWords(129999)).toBe(
      "Rupees One Lakh Twenty Nine Thousand Nine Hundred Ninety Nine Only",
    );
    expect(amountInWords(20500015)).toBe("Rupees Two Crore Five Lakh Fifteen Only");
  });
});

describe("address validation (FR-CHK-01)", () => {
  const base = {
    label: "Home",
    name: "Ravi",
    phone: "9876543210",
    line1: "1 Road",
    city: "Mumbai",
    state: "Maharashtra",
    pincode: "400001",
  };
  it("accepts an optional GSTIN and normalises its case", () => {
    expect(addressSchema.safeParse(base).success).toBe(true);
    const r = addressSchema.safeParse({ ...base, gstin: "27abcde1234f1z5" });
    expect(r.success && r.data.gstin).toBe("27ABCDE1234F1Z5");
  });
  it("rejects a malformed GSTIN, phone or PIN", () => {
    for (const bad of [{ gstin: "123" }, { phone: "12345" }, { pincode: "0123" }])
      expect(addressSchema.safeParse({ ...base, ...bad }).success).toBe(false);
  });
});

describe("pdf", () => {
  it("flows long documents onto further pages", () => {
    const pdf = buildPdf(
      Array.from({ length: 100 }, (_, i) => ({ text: `Line ${i}` })),
      "PROTOTYPE",
    ).toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toMatch(/\/Count 3/);
    expect(pdf).toContain("(Line 99)");
  });
});
