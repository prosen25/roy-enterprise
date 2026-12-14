"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import {
  fieldErrors,
  passwordChangeSchema,
  profileSchema,
  reviewSchema,
} from "@/lib/validation/orders";
import { createReview } from "@/server/reviews";
import { customerId } from "@/server/session";

export type AccountState =
  { ok?: boolean; message?: string; fieldErrors?: Record<string, string> } | undefined;

const SIGN_IN = { ok: false, message: "Please log in again." };

export async function updateProfileAction(
  _p: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const userId = await customerId();
  if (!userId) return SIGN_IN;
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name, phone: parsed.data.phone ?? null },
  });
  revalidatePath("/account", "layout");
  return { ok: true, message: "Profile saved" };
}

export async function changePasswordAction(
  _p: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const userId = await customerId();
  if (!userId) return SIGN_IN;
  const parsed = passwordChangeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  // Demo accounts are shared by everyone who tries the prototype.
  const { DEMO_ACCOUNTS } = await import("@/lib/demo-accounts");
  if (DEMO_ACCOUNTS.some((a) => a.email === user.email))
    return { ok: false, message: "The password of a demo account cannot be changed." };
  if (!(await bcrypt.compare(parsed.data.currentPassword, user.passwordHash)))
    return { fieldErrors: { currentPassword: "That is not your current password." } };
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(parsed.data.newPassword, 10) },
  });
  return { ok: true, message: "Password changed" };
}

export async function updatePreferencesAction(
  _p: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const userId = await customerId();
  if (!userId) return SIGN_IN;
  await prisma.user.update({
    where: { id: userId },
    data: {
      notifyEmail: formData.get("notifyEmail") === "on",
      notifySms: formData.get("notifySms") === "on",
      notifyWhatsapp: formData.get("notifyWhatsapp") === "on",
    },
  });
  revalidatePath("/account/profile");
  return { ok: true, message: "Preferences saved" };
}

export async function markAllReadAction() {
  const userId = await customerId();
  if (!userId) return;
  await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  revalidatePath("/", "layout");
}

export async function createReviewAction(
  _p: AccountState,
  formData: FormData,
): Promise<AccountState> {
  const userId = await customerId();
  if (!userId) return SIGN_IN;
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const productId = String(formData.get("productId") ?? "");
  try {
    await createReview(userId, productId, parsed.data);
  } catch {
    return { ok: false, message: "You can review a product once, after it is delivered." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Thank you for your review" };
}
