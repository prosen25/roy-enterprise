import { buildPdf, type PdfLine } from "@/lib/pdf-lite";
import { amountInWords, formatDate } from "@/lib/orders/format";
import { includedGst, splitGst, type StoreSettings } from "@/lib/orders/pricing";
import type { OrderWithDetails, ShippingAddress } from "@/server/orders/service";

export const INVOICE_WATERMARK = "PROTOTYPE - NOT A TAX INVOICE";
/** Lithium-ion batteries (FR-ORD-02). */
const HSN = "8507";

const money = (paise: number) => (paise / 100).toFixed(2);

export function invoiceLines(order: OrderWithDetails, settings: StoreSettings): PdfLine[] {
  const addr = order.shippingAddress as ShippingAddress;
  const interState = splitGst(1, addr.state, settings.companyState).igstPaise > 0;

  type Row = {
    hsn: string;
    name: string;
    qty: number;
    rate: number;
    taxablePaise: number;
    gstPaise: number;
  };
  const rows: (Row & { amount: number })[] = order.items.map((i) => {
    const amount = i.lineTotal - i.couponShare;
    return {
      hsn: HSN,
      name: i.name,
      qty: i.qty,
      rate: i.gstRatePct,
      amount,
      ...includedGst(amount, i.gstRatePct),
    };
  });
  const fees = order.shippingFee + order.hazmatFee;
  if (fees > 0)
    rows.push({
      hsn: "-",
      name: order.hazmatFee ? "Shipping and hazmat handling" : "Shipping",
      qty: 1,
      rate: settings.defaultGstRatePct,
      amount: fees,
      ...includedGst(fees, settings.defaultGstRatePct),
    });

  const row = (cells: string[], bold = false): PdfLine => ({
    cells: [50, 270, 305, 340, 420, 490].map((x, i) => ({ x, text: cells[i] ?? "" })),
    size: 9,
    bold,
    gap: 5,
  });
  const gst = splitGst(order.gstPaise, addr.state, settings.companyState);
  const total = (label: string, value: string, bold = false): PdfLine => ({
    cells: [
      { x: 340, text: label },
      { x: 490, text: value },
    ],
    size: 10,
    bold,
    gap: 5,
  });

  return [
    { text: "Invoice", size: 20, bold: true },
    { text: "Roy Enterprise", size: 12, bold: true, gap: 12 },
    { text: `12 Green Park Road, ${settings.companyState}, India (fictional address)`, size: 9 },
    { text: "GSTIN: 00AAAAA0000A1Z0 (placeholder)", size: 9 },
    { text: `Invoice / order no: ${order.orderNo}`, gap: 14 },
    { text: `Date: ${formatDate(order.confirmedAt ?? order.createdAt)}` },
    { text: "Bill and ship to", bold: true, gap: 14 },
    { text: `${addr.name}, ${addr.phone}` },
    { text: [addr.line1, addr.line2].filter(Boolean).join(", ") },
    { text: `${addr.city}, ${addr.state} ${addr.pincode}` },
    ...(order.billingGstin ? [{ text: `Buyer GSTIN: ${order.billingGstin}` }] : []),
    { ...row(["Item", "HSN", "Qty", "Taxable (Rs)", "GST %", "Amount (Rs)"], true), gap: 18 },
    ...rows.map((r) =>
      row([
        r.name.length > 44 ? `${r.name.slice(0, 43)}...` : r.name,
        r.hsn,
        String(r.qty),
        money(r.taxablePaise),
        `${r.rate}%`,
        money(r.amount * 100),
      ]),
    ),
    { ...total("Taxable value", money(order.taxablePaise)), gap: 16 },
    ...(interState
      ? [total("IGST", money(gst.igstPaise))]
      : [total("CGST", money(gst.cgstPaise)), total("SGST", money(gst.sgstPaise))]),
    total("Total (Rs)", money(order.total * 100), true),
    { text: amountInWords(order.total), size: 10, gap: 16 },
    ...(order.couponCode
      ? [
          {
            text: `Coupon ${order.couponCode} discount of Rs ${order.couponDiscount} included above.`,
            size: 9,
          },
        ]
      : []),
    { text: "Computer-generated prototype document. No signature required.", size: 9, gap: 20 },
  ];
}

export const buildInvoice = (order: OrderWithDetails, settings: StoreSettings) =>
  buildPdf(invoiceLines(order, settings), INVOICE_WATERMARK);
