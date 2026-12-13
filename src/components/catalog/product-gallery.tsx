"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { ProductImage } from "@/components/catalog/product-image";

export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [i, setI] = useState(0);
  const list = images.length ? images : [null];
  return (
    <div className="space-y-3">
      <ProductImage
        src={list[i]}
        alt={`${name} — image ${i + 1} of ${list.length}`}
        className="rounded-lg border border-border"
        priority
        sizes="(min-width:1024px) 50vw, 100vw"
      />
      {list.length > 1 && (
        <ul className="flex gap-2" aria-label="Product images">
          {list.map((src, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => setI(idx)}
                aria-label={`Show image ${idx + 1}`}
                aria-current={idx === i}
                className={cn(
                  "block w-16 overflow-hidden rounded-md border-2",
                  idx === i ? "border-primary-600" : "border-border",
                )}
              >
                <ProductImage src={src} alt="" sizes="64px" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
