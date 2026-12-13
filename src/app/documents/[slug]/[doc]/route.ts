import { prisma } from "@/lib/prisma";
import { buildPdf, type PdfLine } from "@/lib/pdf-lite";
import { CELL_FORMAT_LABEL, CHEMISTRY_LABEL } from "@/lib/catalog/taxonomy";

export const dynamic = "force-dynamic";

const TITLES: Record<string, string> = {
  datasheet: "Product datasheet",
  safety: "Safety data sheet",
  manual: "User manual",
};

/** Generated placeholder documents for the Downloads tab (prototype). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string; doc: string }> },
) {
  const { slug, doc } = await params;
  const title = TITLES[doc];
  if (!title) return new Response("Not found", { status: 404 });
  const p = await prisma.product.findFirst({
    where: { slug, isActive: true, category: { isActive: true } },
    include: { category: true },
  });
  if (!p) return new Response("Not found", { status: 404 });

  const spec: [string, string | null][] = [
    ["SKU", p.sku],
    ["Category", p.category.name],
    ["Chemistry", p.chemistry ? (CHEMISTRY_LABEL[p.chemistry] ?? p.chemistry) : null],
    ["Cell format", p.cellFormat ? (CELL_FORMAT_LABEL[p.cellFormat] ?? p.cellFormat) : null],
    ["Nominal voltage", p.nominalVoltage ? `${Number(p.nominalVoltage)} V` : null],
    ["Capacity", p.capacityAh ? `${Number(p.capacityAh)} Ah` : null],
    ["Energy", p.energyWh ? `${p.energyWh} Wh` : null],
    ["Configuration", p.configuration],
    ["Continuous discharge", p.contDischargeA ? `${p.contDischargeA} A` : null],
    ["Peak discharge", p.peakDischargeA ? `${p.peakDischargeA} A` : null],
    ["Cycle life", p.cycleLife ? `${p.cycleLife} cycles` : null],
    ["Weight", p.weightKg ? `${Number(p.weightKg)} kg` : null],
    ["Connector", p.connector],
    ["Certifications", p.certifications.join(", ") || null],
    ["Warranty", `${p.warrantyMonths} months`],
  ];
  const lines: PdfLine[] = [
    { text: "Roy Enterprise", size: 12, bold: true },
    { text: `${title}: ${p.name}`, size: 18, bold: true, gap: 14 },
    ...spec.filter(([, v]) => v).map(([k, v]) => ({ text: `${k}: ${v}` })),
  ];
  if (doc === "safety" || p.isHazmat) {
    lines.push(
      { text: "Safety", size: 14, bold: true, gap: 16 },
      { text: "Charge only with a matching charger. Do not crush, puncture or short-circuit." },
      { text: "Store in a cool, dry place. Transport as UN 3480/3481 dangerous goods." },
    );
  }
  lines.push({
    text: "Prototype document with sample content. Not for engineering use.",
    size: 9,
    gap: 24,
  });
  const pdf = buildPdf(lines, "PROTOTYPE");
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${slug}-${doc}.pdf"`,
    },
  });
}
