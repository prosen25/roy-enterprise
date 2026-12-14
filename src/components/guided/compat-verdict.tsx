import { CircleCheck, CircleX, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CompatResult } from "@/lib/battery-math";

const STYLE = {
  ok: { icon: CircleCheck, label: "Compatible", colour: "text-primary-600" },
  warn: { icon: TriangleAlert, label: "Compatible with a caution", colour: "text-amber-700" },
  no: { icon: CircleX, label: "Not compatible", colour: "text-danger" },
} as const;

export function CompatVerdict({ result }: { result: CompatResult }) {
  const { icon: Icon, label, colour } = STYLE[result.status];
  return (
    <p className="flex gap-2 text-sm" data-status={result.status}>
      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", colour)} aria-hidden />
      <span>
        <strong className={colour}>{label}.</strong> {result.reason}
      </span>
    </p>
  );
}
