import Image from "next/image";
import { cn } from "@/lib/utils";

/** Fixed-ratio product image (1:1 for cards, SPEC §10.3). Illustrations are SVG, so no optimiser. */
export function ProductImage({
  src,
  alt,
  className,
  priority,
  sizes = "(min-width:1280px) 25vw, (min-width:640px) 33vw, 50vw",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <div className={cn("relative aspect-square w-full overflow-hidden bg-primary-100", className)}>
      {src && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={src.endsWith(".svg")}
          className="object-contain"
        />
      )}
    </div>
  );
}
