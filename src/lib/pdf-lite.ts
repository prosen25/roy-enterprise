/** Tiny single-page PDF writer (Helvetica text only) for the prototype's downloadable documents. */
export type PdfLine = { text: string; size?: number; bold?: boolean; gap?: number };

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
  let y = 790;
  const ops: string[] = [];
  if (watermark) {
    ops.push(`BT /F2 40 Tf 0.85 g 0.866 0.5 -0.5 0.866 110 250 Tm (${esc(watermark)}) Tj ET 0 g`);
  }
  for (const l of lines) {
    const size = l.size ?? 11;
    y -= size + (l.gap ?? 6);
    if (y < 50) break;
    ops.push(`BT /${l.bold ? "F2" : "F1"} ${size} Tf 50 ${y} Td (${esc(l.text)}) Tj ET`);
  }
  const content = ops.join("\n");
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    `<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  ];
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
