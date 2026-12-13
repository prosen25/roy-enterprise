import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Lime Volt is a background only, never a text colour on light backgrounds (SPEC §10.1).
const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
  {
    variants: {
      variant: {
        default: "bg-primary-100 text-primary-700",
        accent: "bg-accent text-neutral-900",
        solid: "bg-primary-600 text-white",
        warning: "bg-amber-100 text-amber-900",
        danger: "bg-red-100 text-red-800",
        neutral: "bg-gray-100 text-neutral-900",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
