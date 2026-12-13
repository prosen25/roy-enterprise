import type { Metadata } from "next";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact us" };

export default function ContactPage() {
  return (
    <div className="container max-w-xl space-y-6 py-12">
      <h1 className="text-3xl">Contact us</h1>
      <p className="text-sm text-neutral-500">
        Prototype: messages are saved for the admin team; nothing is emailed.
      </p>
      <ContactForm />
    </div>
  );
}
