"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { registerSchema, loginSchema } from "@/lib/validation/auth";
import { safeCallbackUrl } from "@/lib/safe-redirect";
import { claimGuestCart } from "@/server/session";

export type FormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

async function startSession(email: string, password: string, callbackUrl?: string | null) {
  try {
    await signIn("credentials", { email, password, redirect: false });
  } catch (e) {
    if (e instanceof AuthError) return { error: "Incorrect email or password." };
    throw e;
  }
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
  if (user?.role === "CUSTOMER") await claimGuestCart(user.id);
  const home = user?.role === "ADMIN" ? "/admin" : "/account";
  redirect(user?.role === "ADMIN" ? home : safeCallbackUrl(callbackUrl, home));
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: "Enter your email and password." };
  return startSession(
    parsed.data.email,
    parsed.data.password,
    formData.get("callbackUrl") as string | null,
  );
}

export async function registerAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    phone: formData.get("phone") ?? undefined,
    marketingConsent: formData.get("marketingConsent") === "on",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] ??= issue.message;
    }
    return { fieldErrors };
  }
  const { name, email, password, phone, marketingConsent } = parsed.data;
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { fieldErrors: { email: "An account with this email already exists." } };

  await prisma.user.create({
    data: {
      name,
      email,
      phone,
      marketingConsent,
      role: "CUSTOMER", // ADMIN is seeded only (SPEC §1.1)
      passwordHash: await bcrypt.hash(password, 10),
    },
  });
  return startSession(email, password, formData.get("callbackUrl") as string | null);
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}

/** "Try a demo account" picker (SPEC §1.3). Only whitelisted demo emails are accepted. */
export async function demoLoginAction(formData: FormData) {
  const { DEMO_ACCOUNTS, DEMO_PASSWORD } = await import("@/lib/demo-accounts");
  const email = String(formData.get("email") ?? "");
  if (!DEMO_ACCOUNTS.some((a) => a.email === email)) redirect("/login");
  const res = await startSession(
    email,
    DEMO_PASSWORD,
    formData.get("callbackUrl") as string | null,
  );
  if (res?.error) redirect("/login?error=demo");
}
