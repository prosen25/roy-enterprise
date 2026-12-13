import type { Metadata } from "next";
import { notFound } from "next/navigation";

const PAGES: Record<string, string> = {
  terms: "Terms and conditions",
  privacy: "Privacy policy",
  shipping: "Shipping policy",
  returns: "Returns policy",
  warranty: "Warranty policy",
  "battery-safety": "Battery safety",
};

export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(PAGES).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return { title: PAGES[slug] ?? "Legal" };
}

export default async function LegalPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const title = PAGES[slug];
  if (!title) notFound();
  return (
    <article className="container max-w-3xl space-y-4 py-12">
      <h1 className="text-3xl">{title}</h1>
      <p>
        Placeholder text for the prototype. Lorem ipsum dolor sit amet, consectetur adipiscing elit.
        This page has no legal effect.
      </p>
    </article>
  );
}
