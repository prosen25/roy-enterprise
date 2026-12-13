import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import { demoLoginAction } from "@/server/actions/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}) {
  const { callbackUrl, error } = await searchParams;
  const session = await auth();
  if (session?.user) redirect(session.user.role === "ADMIN" ? "/admin" : "/account");

  return (
    <div className="container grid gap-8 py-12 md:grid-cols-2">
      <Card>
        <CardHeader>
          <h1 className="text-2xl">Log in</h1>
        </CardHeader>
        <CardContent className="space-y-4">
          {error === "demo" && (
            <p role="alert" className="text-sm font-medium text-danger">
              Demo account unavailable. Has the database been seeded?
            </p>
          )}
          <LoginForm callbackUrl={callbackUrl} />
          <p className="text-sm">
            New here?{" "}
            <Link className="font-semibold text-primary-600 underline" href="/register">
              Create an account
            </Link>
          </p>
          <p className="text-xs text-neutral-500">Forgot password? Prototype: contact admin.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Try a demo account</CardTitle>
          <p className="text-sm text-neutral-500">
            One click, no typing. All demo accounts use the same fictional data.
          </p>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {DEMO_ACCOUNTS.map((a) => (
              <li key={a.email}>
                <form action={demoLoginAction}>
                  <input type="hidden" name="email" value={a.email} />
                  <input type="hidden" name="callbackUrl" value={callbackUrl ?? ""} />
                  <Button
                    type="submit"
                    variant="ghost"
                    className="h-auto w-full justify-between border border-border py-2"
                    data-testid={`demo-${a.email}`}
                  >
                    <span className="text-left">
                      <span className="block">{a.name}</span>
                      <span className="block text-xs font-normal text-neutral-500">
                        {a.email} · {a.persona}
                      </span>
                    </span>
                    <Badge variant={a.role === "ADMIN" ? "accent" : "default"}>{a.role}</Badge>
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
