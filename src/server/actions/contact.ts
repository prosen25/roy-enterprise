"use server";

import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validation/auth";

export type ContactState = { ok?: boolean; fieldErrors?: Record<string, string> } | undefined;

export async function contactAction(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? undefined,
    message: formData.get("message"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { fieldErrors };
  }
  await prisma.enquiry.create({ data: { type: "CONTACT", ...parsed.data } });
  return { ok: true };
}
