import { z } from "zod";
import { PHONE_REGEX, passwordSchema } from "@/lib/validation/auth";
import { PIN_REGEX } from "@/lib/catalog/delivery";

export const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const text = (min: number, max: number, message: string) =>
  z.string().trim().min(min, message).max(max, `Keep this under ${max} characters.`);

export const addressSchema = z.object({
  label: text(1, 30, "Enter a label, for example Home."),
  name: text(2, 80, "Enter the recipient's name."),
  phone: z.string().trim().regex(PHONE_REGEX, "Enter a 10-digit Indian mobile number."),
  line1: text(3, 120, "Enter the address."),
  line2: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => v || undefined),
  city: text(2, 60, "Enter the city."),
  state: text(2, 60, "Enter the state."),
  pincode: z.string().trim().regex(PIN_REGEX, "Enter a valid 6-digit PIN code."),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .transform((v) => v || undefined)
    .refine((v) => v === undefined || GSTIN_REGEX.test(v), "Enter a valid 15-character GSTIN."),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating.").max(5),
  title: text(3, 100, "Give your review a short title."),
  body: text(10, 2000, "Write at least 10 characters."),
});

export const profileSchema = z.object({
  name: text(2, 80, "Enter your name."),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => v || undefined)
    .refine(
      (v) => v === undefined || PHONE_REGEX.test(v),
      "Enter a 10-digit Indian mobile number.",
    ),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password."),
  newPassword: passwordSchema,
});

/** First message per field, for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}
