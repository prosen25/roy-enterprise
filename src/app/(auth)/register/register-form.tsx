"use client";

import { useActionState } from "react";
import { registerAction } from "@/server/actions/auth";
import { Field } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function RegisterForm({ callbackUrl }: { callbackUrl?: string }) {
  const [state, action, pending] = useActionState(registerAction, undefined);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
      <Field id="name" label="Full name" autoComplete="name" required error={e.name} />
      <Field id="email" label="Email" type="email" autoComplete="email" required error={e.email} />
      <Field
        id="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        required
        error={e.password}
        hint="At least 8 characters, including 1 number."
      />
      <Field
        id="phone"
        label="Mobile number (optional)"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        error={e.phone}
        hint="10-digit Indian mobile number."
      />
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          name="marketingConsent"
          className="mt-1 h-4 w-4 accent-primary-600"
        />
        <span>Send me news and offers (optional).</span>
      </label>
      {state?.error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.error}
        </p>
      )}
      <Button type="submit" loading={pending} className="w-full">
        Create account
      </Button>
    </form>
  );
}
