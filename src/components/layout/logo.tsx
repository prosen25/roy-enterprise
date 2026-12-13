import Link from "next/link";
import { BatteryCharging } from "lucide-react";

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className="flex items-center gap-2 font-heading text-lg font-bold"
      aria-label="Roy Enterprise home"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-accent text-primary-700">
        <BatteryCharging className="h-5 w-5" aria-hidden />
      </span>
      <span className={light ? "text-white" : "text-primary-700"}>Roy Enterprise</span>
    </Link>
  );
}
