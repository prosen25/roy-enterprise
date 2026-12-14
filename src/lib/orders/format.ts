/** Numbering (SPEC §4.8) and money / date formatting used by orders and invoices. */
export const formatOrderNo = (date: Date, n: number) =>
  `RE-${date.getFullYear()}-${String(n).padStart(6, "0")}`;

const ALNUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const randomFrom = (chars: string, length: number) =>
  Array.from(globalThis.crypto.getRandomValues(new Uint32Array(length)), (v) =>
    chars.charAt(v % chars.length),
  ).join("");

export const paymentRef = () => `PAY-${randomFrom(ALNUM, 8)}`;
export const awbNumber = () => `RE${randomFrom("0123456789", 10)}`;

export const formatPaise = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);

export const formatDate = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

export const formatDateTime = (d: Date | string) =>
  new Date(d).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function underThousand(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const tail =
    r < 20 ? ONES[r]! : [TENS[Math.floor(r / 10)], ONES[r % 10]].filter(Boolean).join(" ");
  return [h ? `${ONES[h]} Hundred` : "", tail].filter(Boolean).join(" ");
}

function words(n: number): string {
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  if (crore) parts.push(`${words(crore)} Crore`);
  const lakh = Math.floor(n / 100_000) % 100;
  if (lakh) parts.push(`${underThousand(lakh)} Lakh`);
  const thousand = Math.floor(n / 1000) % 100;
  if (thousand) parts.push(`${underThousand(thousand)} Thousand`);
  if (n % 1000) parts.push(underThousand(n % 1000));
  return parts.join(" ");
}

/** Indian numbering system, for the invoice total. */
export const amountInWords = (rupees: number) =>
  `Rupees ${rupees === 0 ? "Zero" : words(Math.round(rupees))} Only`;
