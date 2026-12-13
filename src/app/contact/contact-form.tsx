"use client";

import { useActionState, useEffect, useRef } from "react";
import { contactAction } from "@/server/actions/contact";
import { Field, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export function ContactForm() {
  const [state, action, pending] = useActionState(contactAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      toast.success("Thanks — we have received your message.");
      ref.current?.reset();
    }
  }, [state]);
  const e = state?.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="space-y-4" noValidate>
      {state?.ok && (
        <p
          role="status"
          className="rounded-md bg-primary-100 p-3 text-sm font-medium text-primary-700"
        >
          Thanks — we have received your message and will reply soon.
        </p>
      )}
      <Field id="name" label="Name" required autoComplete="name" error={e.name} />
      <Field id="email" label="Email" type="email" required autoComplete="email" error={e.email} />
      <Field
        id="phone"
        label="Mobile number (optional)"
        type="tel"
        autoComplete="tel-national"
        error={e.phone}
      />
      <div>
        <Label htmlFor="message">
          Message
          <span className="text-danger" aria-hidden>
            {" "}
            *
          </span>
        </Label>
        <textarea
          id="message"
          name="message"
          rows={5}
          required
          aria-invalid={e.message ? true : undefined}
          aria-describedby={e.message ? "message-error" : undefined}
          className="w-full rounded-md border border-border bg-white px-3 py-2 text-sm aria-[invalid=true]:border-danger"
        />
        {e.message && (
          <p id="message-error" role="alert" className="mt-1 text-xs font-medium text-danger">
            {e.message}
          </p>
        )}
      </div>
      <Button type="submit" loading={pending}>
        Send message
      </Button>
    </form>
  );
}
