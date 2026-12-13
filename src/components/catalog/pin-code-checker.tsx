"use client";

import { useId, useState, useTransition } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkPin } from "@/server/actions/catalog";
import type { PinResult } from "@/lib/catalog/delivery";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

/** Delivery check on the product page (BR-SHP: serviceability + estimated date only). */
export function PinCodeChecker({ productId }: { productId: string }) {
  const id = useId();
  const [pin, setPin] = useState("");
  const [result, setResult] = useState<PinResult | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => setResult(await checkPin(pin, productId)));
  }

  return (
    <form onSubmit={submit} className="space-y-2" aria-label="Check delivery">
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium">
        <MapPin className="h-4 w-4 text-primary-600" aria-hidden /> Check delivery
      </label>
      <div className="flex gap-2">
        <Input
          id={id}
          name="pincode"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Enter 6-digit PIN code"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          className="max-w-[12rem]"
        />
        <Button type="submit" variant="secondary" loading={pending}>
          Check
        </Button>
      </div>
      <div aria-live="polite" className="min-h-5 text-sm" data-testid="pin-result">
        {result?.status === "invalid" && (
          <p className="text-danger">Enter a valid 6-digit PIN code.</p>
        )}
        {result?.status === "not-serviceable" && (
          <p className="font-medium text-danger">Sorry, we don&apos;t deliver here yet.</p>
        )}
        {result?.status === "hazmat-blocked" && (
          <p className="font-medium text-danger">
            Cannot ship to this PIN (lithium battery restrictions). Deliverable items such as
            chargers, BMS and accessories can still be ordered.
          </p>
        )}
        {result?.status === "ok" && (
          <p className="text-primary-700">
            Delivers to <strong>{result.city}</strong>, {result.state} by{" "}
            <strong>{fmtDate(result.etaDate)}</strong>.
            {!result.codAllowed && (
              <span className="text-neutral-500"> Cash on delivery is not available here.</span>
            )}
          </p>
        )}
      </div>
    </form>
  );
}
