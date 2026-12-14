"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { features } from "@/lib/features";
import { isAdmin } from "@/lib/roles";
import * as builder from "@/server/builder";

export type SaveResult =
  { ok: true; shareCode: string; created: boolean } | { ok: false; error: string };

/** The signed-in customer, or null. Never trust an id sent by the browser. */
async function builderUser() {
  if (!features.packBuilder) return null;
  const session = await auth();
  return session?.user?.role === "CUSTOMER" ? session.user.id : null;
}

export async function saveConfigAction(spec: unknown): Promise<SaveResult> {
  const userId = await builderUser();
  if (!userId) return { ok: false, error: "Log in with a customer account to save packs." };
  try {
    const r = await builder.saveConfig(userId, spec);
    revalidatePath("/account/pack-configs");
    return { ok: true, ...r };
  } catch (e) {
    if (e instanceof builder.BuilderError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function deleteConfigAction(id: string) {
  const userId = await builderUser();
  if (!userId) return;
  await builder.deleteConfig(userId, String(id));
  revalidatePath("/account/pack-configs");
}

// ───────── Admin (every action re-checks the role; NFR-04)

export type AdminState = { ok?: string; error?: string } | undefined;

async function runAdmin(
  fn: (actorId: string) => Promise<unknown>,
  done: string,
): Promise<AdminState> {
  const session = await auth();
  if (!features.packBuilder || !session?.user?.id || !isAdmin(session.user.role))
    return { error: "Not allowed." };
  try {
    await fn(session.user.id);
    revalidatePath("/", "layout");
    return { ok: done };
  } catch (e) {
    if (e instanceof builder.BuilderError) return { error: e.message };
    throw e;
  }
}

/** Empty fields become NaN, which validation rejects (rather than silently meaning 0). */
const num = (v: FormDataEntryValue | null) =>
  typeof v === "string" && v.trim() !== "" ? Number(v) : Number.NaN;

export async function updatePricingAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  // Field names are dotted paths into the pricing object, e.g. "casing.ABS".
  const input: Record<string, unknown> = {};
  for (const [name, value] of form.entries()) {
    if (name.startsWith("$")) continue; // fields React adds to server-action forms
    const [key, sub] = name.split(".") as [string, string?];
    if (sub) input[key] = { ...(input[key] as object), [sub]: num(value) };
    else input[key] = num(value);
  }
  return runAdmin((actor) => builder.updatePricing(actor, input), "Price inputs saved.");
}

export async function saveCellAction(_prev: AdminState, form: FormData): Promise<AdminState> {
  const text = (k: string) => String(form.get(k) ?? "");
  const input = {
    code: text("code"),
    name: text("name"),
    chemistry: text("chemistry"),
    prismatic: form.get("prismatic") === "on",
    nominalV: num(form.get("nominalV")),
    capacityAh: num(form.get("capacityAh")),
    maxA: num(form.get("maxA")),
    weightG: num(form.get("weightG")),
    costRupees: num(form.get("costRupees")),
    widthMm: num(form.get("widthMm")),
    depthMm: num(form.get("depthMm")),
    heightMm: num(form.get("heightMm")),
    isActive: form.get("isActive") === "on",
  };
  const id = text("id") || undefined;
  return runAdmin((actor) => builder.saveCell(actor, input, id), `Saved ${input.name}.`);
}
