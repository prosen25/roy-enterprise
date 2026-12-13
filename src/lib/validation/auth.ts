import { z } from "zod";
import { validatePassword } from "@/lib/password";

export const PHONE_REGEX = /^[6-9]\d{9}$/;

export const passwordSchema = z.string().superRefine((val, ctx) => {
  const r = validatePassword(val);
  if (!r.ok) ctx.addIssue({ code: "custom", message: r.error ?? "Invalid password" });
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: passwordSchema,
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine(
      (v) => v === undefined || PHONE_REGEX.test(v),
      "Enter a 10-digit Indian mobile number.",
    ),
  marketingConsent: z.boolean().default(false),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .refine(
      (v) => v === undefined || PHONE_REGEX.test(v),
      "Enter a 10-digit Indian mobile number.",
    ),
  message: z.string().trim().min(10, "Please write at least 10 characters.").max(2000),
});
