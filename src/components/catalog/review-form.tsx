"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import { createReviewAction } from "@/server/actions/account";

/** FR-CAT-09: shown to verified buyers who have not reviewed this product yet. */
export function ReviewForm({ productId }: { productId: string }) {
  const [state, action, pending] = useActionState(createReviewAction, undefined);
  const e = state?.fieldErrors ?? {};
  if (state?.ok)
    return (
      <p role="status" className="text-sm font-semibold text-primary-700">
        {state.message}
      </p>
    );
  return (
    <form
      className="max-w-lg space-y-3 rounded-lg border border-border bg-white p-4"
      aria-label="Write a review"
      noValidate
      onSubmit={(ev) => {
        ev.preventDefault();
        const data = new FormData(ev.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <h3 className="text-base">Write a review</h3>
      <input type="hidden" name="productId" value={productId} />
      <label className="block text-sm font-medium">
        Rating
        <select
          name="rating"
          defaultValue=""
          className="mt-1 block h-10 w-full rounded-md border border-border bg-white px-3"
        >
          <option value="" disabled>
            Choose a rating
          </option>
          {[5, 4, 3, 2, 1].map((n) => (
            <option key={n} value={n}>
              {n} star{n === 1 ? "" : "s"}
            </option>
          ))}
        </select>
        {e.rating && <span className="text-xs text-danger">{e.rating}</span>}
      </label>
      <Field id="title" label="Review title" error={e.title} />
      <label className="block text-sm font-medium">
        Your review
        <textarea
          name="body"
          rows={4}
          className="mt-1 block w-full rounded-md border border-border bg-white p-3"
        />
        {e.body && <span className="text-xs text-danger">{e.body}</span>}
      </label>
      {state?.message && (
        <p role="alert" className="text-sm font-medium text-danger">
          {state.message}
        </p>
      )}
      <Button type="submit" loading={pending}>
        Submit review
      </Button>
    </form>
  );
}
