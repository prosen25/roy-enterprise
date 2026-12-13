import type { NextAuthConfig } from "next-auth";
import { guardPath } from "@/lib/roles";

/** Edge-safe config (no Prisma / bcrypt) shared by middleware and the full Auth.js instance. */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt" },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const decision = guardPath(request.nextUrl.pathname, auth?.user?.role);
      if (!decision) return true;
      return Response.redirect(new URL(decision.redirect, request.nextUrl));
    },
    jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.uid = user.id;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.role = token.role as "CUSTOMER" | "ADMIN";
        session.user.id = token.uid as string;
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
