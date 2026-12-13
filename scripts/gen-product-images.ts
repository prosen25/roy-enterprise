/**
 * Generates the placeholder product illustrations in public/products (24 shapes × 3 views).
 * Output is committed; re-run only to change the artwork: `pnpm tsx scripts/gen-product-images.ts`.
 */
import { mkdirSync, writeFileSync } from "node:fs";

const C = {
  forest: "#14532D",
  emerald: "#15803D",
  leaf: "#22C55E",
  mint: "#DCFCE7",
  lime: "#A3E635",
  ink: "#111827",
  steel: "#CBD5CF",
  steelDark: "#8A9A92",
};

type Shape = (c: typeof C) => string;

const label = (x: number, y: number, w: number, h: number, text = "ROY") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${C.leaf}"/>` +
  `<text x="${x + w / 2}" y="${y + h / 2 + 6}" font-family="Arial,sans-serif" font-weight="700" font-size="${Math.min(h * 0.55, 22)}" text-anchor="middle" fill="${C.forest}">${text}</text>`;

const leds = (x: number, y: number, n: number, gap = 14) =>
  Array.from(
    { length: n },
    (_, i) =>
      `<circle cx="${x + i * gap}" cy="${y}" r="4" fill="${i < n - 1 ? C.lime : C.steelDark}"/>`,
  ).join("");

const cells = (x: number, y: number, cols: number, rows: number, d: number) =>
  Array.from({ length: cols * rows }, (_, i) => {
    const cx = x + (i % cols) * (d + 4) + d / 2;
    const cy = y + Math.floor(i / cols) * (d + 4) + d / 2;
    return `<circle cx="${cx}" cy="${cy}" r="${d / 2}" fill="${C.forest}" opacity=".35"/>`;
  }).join("");

const SHAPES: Record<string, Shape> = {
  "cell-cyl": () =>
    `<rect x="165" y="80" width="70" height="250" rx="10" fill="${C.emerald}"/>` +
    `<rect x="185" y="68" width="30" height="16" rx="3" fill="${C.steel}"/>` +
    `<rect x="165" y="150" width="70" height="120" fill="${C.forest}"/>` +
    `<text x="200" y="215" font-family="Arial,sans-serif" font-weight="700" font-size="20" text-anchor="middle" fill="${C.lime}">Li-ion</text>`,
  "cell-prism": () =>
    `<rect x="120" y="110" width="160" height="210" rx="12" fill="${C.steel}"/>` +
    `<rect x="120" y="160" width="160" height="110" fill="${C.emerald}"/>` +
    `<rect x="150" y="90" width="24" height="24" rx="4" fill="${C.steelDark}"/><rect x="226" y="90" width="24" height="24" rx="4" fill="${C.steelDark}"/>` +
    label(140, 190, 120, 50, "LFP"),
  "cell-pouch": () =>
    `<rect x="110" y="130" width="180" height="170" rx="10" fill="${C.steel}"/>` +
    `<rect x="110" y="160" width="180" height="110" fill="${C.emerald}"/>` +
    `<rect x="150" y="104" width="34" height="30" fill="${C.steelDark}"/><rect x="216" y="104" width="34" height="30" fill="${C.steelDark}"/>` +
    label(150, 195, 100, 40, "LiPo"),
  "pack-bottle": () =>
    `<rect x="50" y="160" width="300" height="80" rx="40" fill="${C.forest}"/>` +
    `<rect x="70" y="175" width="190" height="50" rx="25" fill="${C.emerald}"/>` +
    label(95, 186, 110, 28) +
    `<circle cx="310" cy="200" r="16" fill="${C.steel}"/><rect x="306" y="188" width="8" height="14" rx="2" fill="${C.ink}"/>` +
    leds(215, 200, 3, 12),
  "pack-box": () =>
    `<rect x="70" y="120" width="260" height="170" rx="16" fill="${C.forest}"/>` +
    `<rect x="84" y="134" width="232" height="142" rx="10" fill="${C.emerald}"/>` +
    cells(98, 146, 10, 3, 20) +
    label(120, 232, 100, 30) +
    leds(250, 247, 4) +
    `<rect x="330" y="180" width="26" height="40" rx="4" fill="${C.ink}"/>`,
  "pack-large": () =>
    `<rect x="50" y="110" width="300" height="200" rx="14" fill="${C.forest}"/>` +
    `<rect x="64" y="124" width="272" height="172" rx="8" fill="${C.emerald}"/>` +
    cells(78, 138, 11, 4, 20) +
    `<rect x="150" y="92" width="100" height="22" rx="11" fill="none" stroke="${C.steelDark}" stroke-width="8"/>` +
    label(80, 248, 110, 34) +
    leds(240, 265, 5) +
    `<rect x="330" y="190" width="30" height="50" rx="4" fill="${C.ink}"/>`,
  "ess-box": () =>
    `<rect x="70" y="140" width="260" height="170" rx="12" fill="${C.forest}"/>` +
    `<rect x="84" y="154" width="232" height="142" rx="8" fill="${C.emerald}"/>` +
    `<circle cx="120" cy="130" r="14" fill="${C.ink}"/><circle cx="280" cy="130" r="14" fill="#B91C1C"/>` +
    label(110, 200, 130, 40) +
    leds(255, 220, 4) +
    `<rect x="110" y="256" width="180" height="10" rx="5" fill="${C.mint}" opacity=".6"/>`,
  "ess-wall": () =>
    `<rect x="115" y="50" width="170" height="300" rx="14" fill="${C.forest}"/>` +
    `<rect x="127" y="62" width="146" height="276" rx="8" fill="${C.emerald}"/>` +
    label(147, 100, 106, 40) +
    Array.from(
      { length: 5 },
      (_, i) =>
        `<rect x="150" y="${170 + i * 24}" width="100" height="14" rx="3" fill="${i < 4 ? C.lime : C.steelDark}"/>`,
    ).join("") +
    `<circle cx="160" cy="310" r="8" fill="${C.ink}"/><circle cx="200" cy="310" r="8" fill="${C.ink}"/><circle cx="240" cy="310" r="8" fill="${C.ink}"/>`,
  "ess-rack": () =>
    `<rect x="30" y="150" width="340" height="100" rx="6" fill="${C.steel}"/>` +
    `<rect x="46" y="162" width="308" height="76" rx="4" fill="${C.forest}"/>` +
    `<circle cx="38" cy="170" r="4" fill="${C.steelDark}"/><circle cx="38" cy="230" r="4" fill="${C.steelDark}"/><circle cx="362" cy="170" r="4" fill="${C.steelDark}"/><circle cx="362" cy="230" r="4" fill="${C.steelDark}"/>` +
    label(62, 180, 90, 34) +
    leds(190, 197, 5) +
    `<rect x="62" y="222" width="276" height="8" rx="4" fill="${C.emerald}"/>`,
  "ess-cabinet": () =>
    `<rect x="100" y="40" width="200" height="320" rx="8" fill="${C.steel}"/>` +
    `<rect x="112" y="52" width="176" height="296" rx="4" fill="${C.forest}"/>` +
    `<line x1="200" y1="52" x2="200" y2="348" stroke="${C.emerald}" stroke-width="3"/>` +
    Array.from(
      { length: 6 },
      (_, i) =>
        `<rect x="124" y="${300 - i * 8}" width="64" height="3" fill="${C.mint}" opacity=".5"/>`,
    ).join("") +
    label(124, 80, 64, 28, "ROY") +
    `<rect x="214" y="190" width="10" height="40" rx="4" fill="${C.lime}"/>` +
    leds(220, 80, 3),
  "lipo-pack": () =>
    `<rect x="70" y="140" width="260" height="120" rx="14" fill="${C.ink}"/>` +
    `<rect x="84" y="152" width="232" height="96" rx="8" fill="${C.emerald}"/>` +
    label(110, 180, 120, 40, "6S LiPo") +
    `<path d="M330 190 Q370 190 370 230" stroke="${C.ink}" stroke-width="6" fill="none"/><path d="M330 214 Q362 214 362 244" stroke="#B91C1C" stroke-width="6" fill="none"/>` +
    `<rect x="352" y="238" width="30" height="20" rx="3" fill="${C.lime}"/>`,
  "power-station": () =>
    `<rect x="70" y="120" width="260" height="190" rx="22" fill="${C.forest}"/>` +
    `<rect x="140" y="92" width="120" height="34" rx="17" fill="none" stroke="${C.steelDark}" stroke-width="10"/>` +
    `<rect x="95" y="145" width="110" height="46" rx="6" fill="${C.ink}"/>` +
    `<text x="150" y="177" font-family="Arial,sans-serif" font-weight="700" font-size="24" text-anchor="middle" fill="${C.lime}">87%</text>` +
    label(225, 150, 80, 36) +
    `<circle cx="120" cy="250" r="16" fill="${C.ink}"/><circle cx="170" cy="250" r="16" fill="${C.ink}"/><rect x="215" y="236" width="90" height="28" rx="6" fill="${C.emerald}"/>`,
  "power-bank": () =>
    `<rect x="130" y="60" width="140" height="280" rx="22" fill="${C.forest}"/>` +
    `<rect x="144" y="76" width="112" height="248" rx="14" fill="${C.emerald}"/>` +
    label(155, 120, 90, 36) +
    `<rect x="170" y="310" width="60" height="12" rx="4" fill="${C.ink}"/>` +
    leds(170, 200, 4, 20),
  "bms-board": () =>
    `<rect x="60" y="130" width="280" height="150" rx="8" fill="${C.emerald}"/>` +
    `<rect x="60" y="130" width="280" height="150" rx="8" fill="none" stroke="${C.forest}" stroke-width="4"/>` +
    Array.from(
      { length: 8 },
      (_, i) => `<rect x="${80 + i * 30}" y="150" width="20" height="34" rx="2" fill="${C.ink}"/>`,
    ).join("") +
    `<rect x="120" y="210" width="80" height="50" rx="4" fill="${C.ink}"/><rect x="220" y="215" width="60" height="40" rx="4" fill="${C.steel}"/>` +
    `<path d="M70 280 v30 M110 280 v30 M150 280 v30" stroke="${C.steelDark}" stroke-width="5"/>`,
  meter: () =>
    `<rect x="90" y="150" width="220" height="100" rx="14" fill="${C.forest}"/>` +
    `<rect x="104" y="164" width="192" height="72" rx="8" fill="${C.ink}"/>` +
    Array.from(
      { length: 8 },
      (_, i) =>
        `<rect x="${116 + i * 22}" y="180" width="16" height="40" rx="3" fill="${i < 6 ? C.lime : C.steelDark}"/>`,
    ).join(""),
  charger: () =>
    `<rect x="100" y="110" width="200" height="170" rx="14" fill="${C.forest}"/>` +
    Array.from(
      { length: 6 },
      (_, i) =>
        `<rect x="116" y="${126 + i * 12}" width="168" height="5" rx="2" fill="${C.emerald}"/>`,
    ).join("") +
    label(120, 214, 100, 36) +
    `<circle cx="262" cy="232" r="9" fill="${C.lime}"/>` +
    `<path d="M100 220 Q50 220 50 280 Q50 330 110 330" stroke="${C.ink}" stroke-width="8" fill="none"/>` +
    `<path d="M300 200 Q350 200 350 260" stroke="${C.ink}" stroke-width="8" fill="none"/><rect x="334" y="256" width="32" height="22" rx="4" fill="${C.steelDark}"/>`,
  motor: () =>
    `<circle cx="200" cy="200" r="130" fill="${C.ink}"/><circle cx="200" cy="200" r="110" fill="${C.forest}"/>` +
    `<circle cx="200" cy="200" r="52" fill="${C.emerald}"/><circle cx="200" cy="200" r="16" fill="${C.steel}"/>` +
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return `<line x1="${200 + Math.cos(a) * 52}" y1="${200 + Math.sin(a) * 52}" x2="${200 + Math.cos(a) * 108}" y2="${200 + Math.sin(a) * 108}" stroke="${C.steel}" stroke-width="3"/>`;
    }).join("") +
    `<path d="M200 316 q0 40 -40 50" stroke="${C.ink}" stroke-width="6" fill="none"/>`,
  controller: () =>
    `<rect x="100" y="140" width="200" height="120" rx="10" fill="${C.forest}"/>` +
    Array.from(
      { length: 7 },
      (_, i) =>
        `<rect x="${116 + i * 26}" y="152" width="14" height="96" rx="3" fill="${C.emerald}"/>`,
    ).join("") +
    label(130, 190, 70, 30) +
    `<path d="M100 170 Q40 170 40 120" stroke="#B91C1C" stroke-width="7" fill="none"/><path d="M100 200 Q50 200 50 250" stroke="${C.ink}" stroke-width="7" fill="none"/>` +
    `<path d="M300 170 Q360 170 360 120" stroke="${C.lime}" stroke-width="7" fill="none"/><path d="M300 200 Q350 200 350 260" stroke="${C.steelDark}" stroke-width="7" fill="none"/>`,
  nickel: () =>
    Array.from(
      { length: 5 },
      (_, i) =>
        `<rect x="${90 + i * 4}" y="${110 + i * 40}" width="220" height="22" rx="3" fill="${i % 2 ? C.steel : C.steelDark}"/>`,
    ).join("") +
    `<circle cx="310" cy="200" r="60" fill="none" stroke="${C.steel}" stroke-width="14"/><circle cx="310" cy="200" r="32" fill="${C.mint}"/>`,
  holder: () =>
    `<rect x="70" y="120" width="260" height="160" rx="10" fill="${C.ink}"/>` +
    Array.from(
      { length: 12 },
      (_, i) =>
        `<circle cx="${100 + (i % 6) * 40}" cy="${160 + Math.floor(i / 6) * 70}" r="17" fill="${C.steel}"/><circle cx="${100 + (i % 6) * 40}" cy="${160 + Math.floor(i / 6) * 70}" r="9" fill="${C.emerald}"/>`,
    ).join(""),
  ring: () =>
    Array.from(
      { length: 6 },
      (_, i) =>
        `<circle cx="${120 + (i % 3) * 80}" cy="${150 + Math.floor(i / 3) * 100}" r="30" fill="${C.mint}" stroke="${C.emerald}" stroke-width="4"/><circle cx="${120 + (i % 3) * 80}" cy="${150 + Math.floor(i / 3) * 100}" r="12" fill="#fff"/>`,
    ).join(""),
  connector: () =>
    `<rect x="60" y="150" width="110" height="100" rx="10" fill="${C.lime}"/><rect x="230" y="150" width="110" height="100" rx="10" fill="${C.forest}"/>` +
    `<circle cx="100" cy="200" r="14" fill="${C.steelDark}"/><circle cx="140" cy="200" r="14" fill="${C.steelDark}"/>` +
    `<circle cx="270" cy="200" r="14" fill="${C.steel}"/><circle cx="310" cy="200" r="14" fill="${C.steel}"/>` +
    `<path d="M60 200 H30 M340 200 H370" stroke="${C.ink}" stroke-width="10"/>`,
  heatshrink: () =>
    `<rect x="70" y="140" width="260" height="120" rx="6" fill="${C.emerald}" opacity=".85"/>` +
    Array.from(
      { length: 9 },
      (_, i) =>
        `<line x1="${90 + i * 28}" y1="140" x2="${90 + i * 28}" y2="260" stroke="${C.forest}" stroke-width="2"/>`,
    ).join("") +
    label(150, 180, 100, 40),
  wire: () =>
    `<path d="M40 230 C100 130 160 330 220 220 S330 140 370 210" stroke="#B91C1C" stroke-width="16" fill="none" stroke-linecap="round"/>` +
    `<path d="M40 266 C100 166 160 366 220 256 S330 176 370 246" stroke="${C.ink}" stroke-width="16" fill="none" stroke-linecap="round"/>`,
};

const VIEWS = [
  {
    caption: "Front view",
    bg: (id: string) => `<rect width="400" height="400" fill="url(#${id})"/>`,
  },
  {
    caption: "Angle view",
    bg: () =>
      `<rect width="400" height="400" fill="${C.mint}"/><circle cx="200" cy="200" r="170" fill="#fff" opacity=".75"/>`,
  },
  {
    caption: "Detail",
    bg: () =>
      `<rect width="400" height="400" fill="${C.forest}"/><circle cx="330" cy="70" r="90" fill="${C.emerald}" opacity=".5"/>`,
  },
];

mkdirSync("public/products", { recursive: true });
let n = 0;
for (const [name, draw] of Object.entries(SHAPES)) {
  VIEWS.forEach((v, i) => {
    const id = `g${i}`;
    const dark = i === 2;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${name} illustration">` +
      `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.mint}"/><stop offset="1" stop-color="#F8FAF7"/></linearGradient></defs>` +
      v.bg(id) +
      `<g transform="${i === 1 ? "rotate(-6 200 200) scale(.92) translate(16 16)" : i === 2 ? "translate(0 0)" : ""}">${draw(C)}</g>` +
      `<text x="200" y="384" font-family="Arial,sans-serif" font-size="13" text-anchor="middle" fill="${dark ? C.mint : C.forest}" opacity=".8">${v.caption}</text>` +
      `</svg>`;
    writeFileSync(`public/products/${name}-${i + 1}.svg`, svg);
    n++;
  });
}
console.log(`Wrote ${n} images`);
