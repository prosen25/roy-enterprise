import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = { title: "Create account" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const { callbackUrl } = await searchParams;
  const session = await auth();
  if (session?.user) redirect("/account");
  return (
    <div className="container max-w-lg py-12">
      <Card>
        <CardHeader>
          <h1 className="text-2xl">Create your account</h1>
          <p className="text-sm text-neutral-500">Prototype: please use fictional details only.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <RegisterForm callbackUrl={callbackUrl} />
          <p className="text-sm">
            Already registered?{" "}
            <Link className="font-semibold text-primary-600 underline" href="/login">
              Log in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
