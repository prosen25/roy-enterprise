"use client";

import { useActionState, useEffect, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type { FormState } from "@/server/actions/admin";

/**
 * A form for an admin server action, with its result shown underneath. Submitted by hand so that
 * React does not clear what was typed when the server rejects it.
 */
export function AdminForm({
  action,
  children,
  className,
  label,
  confirm,
  resetOnSuccess,
}: {
  action: (state: FormState, data: FormData) => Promise<FormState>;
  children: React.ReactNode;
  className?: string;
  /** Accessible name. */
  label?: string;
  /** Asked before submitting. */
  confirm?: string;
  resetOnSuccess?: boolean;
}) {
  const [state, dispatch, busy] = useActionState(action, undefined);
  const [, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (state?.redirect) router.push(state.redirect);
    else if (state?.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess, router]);

  return (
    <form
      ref={form}
      aria-label={label}
      aria-busy={busy}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy || (confirm && !window.confirm(confirm))) return;
        const submitter = (e.nativeEvent as SubmitEvent).submitter;
        const data = new FormData(e.currentTarget, submitter);
        start(() => dispatch(data));
      }}
    >
      {children}
      <p aria-live="polite" className={cn("text-sm font-medium", !state && "sr-only")}>
        {state?.error && <span className="text-danger">{state.error}</span>}
        {state?.ok && <span className="text-primary-700">{state.ok}</span>}
      </p>
    </form>
  );
}
