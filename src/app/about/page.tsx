import type { Metadata } from "next";

export const metadata: Metadata = { title: "About us" };

export default function AboutPage() {
  return (
    <article className="container max-w-3xl space-y-4 py-12">
      <h1 className="text-3xl">About Roy Enterprise</h1>
      <p>
        Roy Enterprise supplies lithium battery packs, chargers and battery management systems for
        electric vehicles, solar storage and home backup.
      </p>
      <p>
        This site is a prototype. All products, prices, people and companies shown are fictional
        demo data.
      </p>
    </article>
  );
}
