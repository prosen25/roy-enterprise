"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { saveAddressAction, type AddressView } from "@/server/actions/checkout";

/** New address (checkout step 1 and /account/addresses). */
export function AddressForm({ onSaved }: { onSaved?: (a: AddressView) => void }) {
  const [state, action, pending] = useActionState(saveAddressAction, undefined);
  const e = state?.fieldErrors ?? {};
  const form = useRef<HTMLFormElement>(null);
  const saved = useRef(onSaved);
  saved.current = onSaved;

  useEffect(() => {
    if (state?.ok && state.address) {
      form.current?.reset();
      saved.current?.(state.address);
    }
  }, [state]);

  return (
    <form
      ref={form}
      // React resets uncontrolled fields after a form action, which would wipe the input on errors.
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-3 sm:grid-cols-2"
      noValidate
      aria-label="New address"
    >
      <Field id="label" label="Label" placeholder="Home" required error={e.label} />
      <Field id="name" label="Recipient name" autoComplete="name" required error={e.name} />
      <Field id="phone" label="Mobile number" inputMode="numeric" required error={e.phone} />
      <Field id="pincode" label="PIN code" inputMode="numeric" required error={e.pincode} />
      <div className="sm:col-span-2">
        <Field id="line1" label="Address line 1" required error={e.line1} />
      </div>
      <div className="sm:col-span-2">
        <Field id="line2" label="Address line 2 (optional)" error={e.line2} />
      </div>
      <Field id="city" label="City" required error={e.city} />
      <Field id="state" label="State" required error={e.state} />
      <Field id="gstin" label="GSTIN (optional)" error={e.gstin} />
      <div className="flex items-end">
        <Button type="submit" variant="secondary" loading={pending}>
          Save address
        </Button>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm font-medium text-danger sm:col-span-2">
          {state.error}
        </p>
      )}
    </form>
  );
}
