import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Mint pill with a Lucide icon + value, e.g. ⚡ 48 V (SPEC §10.2). */
export function SpecChip({
  icon: Icon,
  value,
  label,
  className,
}: {
  icon: LucideIcon;
  value: string;
  label?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-1.5 rounded-full bg-primary-100 px-2.5 py-1 text-xs font-semibold text-primary-700",
        className,
      )}
      title={label}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {label && <span className="sr-only">{label}: </span>}
      {value}
    </span>
  );
}
