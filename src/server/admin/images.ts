import { readdir } from "node:fs/promises";
import path from "node:path";

/** The image library under `/public/products` (no uploads in the prototype, NFR-07). */
export async function imageLibrary(): Promise<string[]> {
  const files = await readdir(path.join(process.cwd(), "public", "products"));
  return files
    .filter((f) => /\.(svg|png|jpe?g|webp)$/i.test(f))
    .sort()
    .map((f) => `/products/${f}`);
}
