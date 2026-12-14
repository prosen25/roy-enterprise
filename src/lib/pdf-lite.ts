/** Tiny PDF writer (Helvetica text only) for the prototype's downloadable documents. */
export type PdfLine = {
  text?: string;
  /** Table rows: text placed at fixed x positions (page width 595). */
  cells?: { x: number; text: string }[];
  size?: number;
  bold?: boolean;
  gap?: number;
};

const esc = (s: string) =>
  // Standard fonts are WinAnsi: replace anything outside Latin-1 so the PDF stays valid.
  s
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/₹/g, "Rs ")
    .replace(/₂/g, "2")
    .replace(/[^\x20-\x7e\xa0-\xff]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");

export function buildPdf(lines: PdfLine[], watermark?: string): Buffer {
  const mark = watermark
    ? `BT /F2 ${Math.min(40, Math.floor(950 / watermark.length))} Tf 0.85 g 0.707 0.707 -0.707 0.707 110 180 Tm (${esc(watermark)}) Tj ET 0 g`
    : null;
  const pages: string[][] = [];
  let ops: string[] = [];
  let y = 0;
  const newPage = () => {
    ops = mark ? [mark] : [];
    pages.push(ops);
    y = 790;
  };
  newPage();
  for (const l of lines) {
    const size = l.size ?? 11;
    const step = size + (l.gap ?? 6);
    if (y - step < 50) newPage();
    y -= step;
    const font = l.bold ? "F2" : "F1";
    for (const cell of l.cells ?? [{ x: 50, text: l.text ?? "" }]) {
      ops.push(`BT /${font} ${size} Tf ${cell.x} ${y} Td (${esc(cell.text)}) Tj ET`);
    }
  }

  // Objects: 1 catalog, 2 page tree, 3-4 fonts, then a page and its content stream per page.
  const pageId = (i: number) => 5 + i * 2;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
  pages.forEach((page, i) => {
    const content = page.join("\n");
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${pageId(i) + 1} 0 R /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> >>`,
      `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    );
  });

  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (const off of offsets) out += `${String(off).padStart(10, "0")} 00000 n \n`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, "latin1");
}
