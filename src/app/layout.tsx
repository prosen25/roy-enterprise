import type { Metadata, Viewport } from "next";
// Fonts are bundled from npm so the build never depends on Google Fonts.
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Toaster } from "@/components/ui/toast";
import { CompareTray } from "@/components/catalog/compare-tray";
import { CartProvider } from "@/components/cart/cart-provider";
import { auth } from "@/auth";
import { features } from "@/lib/features";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? process.env.AUTH_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Roy Enterprise — Lithium batteries", template: "%s | Roy Enterprise" },
  description: "Lithium batteries, chargers and BMS for EVs, solar and backup power. Prototype.",
  robots: { index: false, follow: false }, // prototype deployment: noindex
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14532D" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const canShop = features.cart && (await auth())?.user?.role !== "ADMIN";
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <Header />
        <CartProvider enabled={canShop}>
          <main id="main" className="flex-1">
            {children}
          </main>
        </CartProvider>
        <Footer />
        <CompareTray />
        <Toaster />
      </body>
    </html>
  );
}
