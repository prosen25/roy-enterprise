import Link from "next/link";
import { BatteryCharging, ShieldCheck, Recycle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BatteryLevel } from "@/components/ui/battery-level";

export default function HomePage() {
  return (
    <>
      <section className="bg-primary-100">
        <div className="container grid gap-8 py-14 md:grid-cols-2 md:items-center">
          <div className="space-y-5">
            <h1 className="text-4xl md:text-5xl">
              Power that&apos;s built to last — and to be recycled.
            </h1>
            <p className="max-w-prose text-lg text-neutral-900">
              Lithium batteries, chargers and BMS for EVs, solar and home backup. This is the
              application shell; the catalogue arrives in the next phase.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/login">Try a demo account</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/about">About Roy Enterprise</Link>
              </Button>
            </div>
          </div>
          <div className="flex justify-center">
            <BatteryLevel value={80} className="scale-[3]" label="Illustrative battery level 80%" />
          </div>
        </div>
      </section>
      <section className="container py-12">
        <ul className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: BatteryCharging,
              title: "Right battery, first time",
              text: "Guided selling arrives in a later phase.",
            },
            {
              icon: ShieldCheck,
              title: "Certified and warrantied",
              text: "BIS, UN 38.3 and IEC 62133 tested packs.",
            },
            {
              icon: Recycle,
              title: "Take-back programme",
              text: "Recycle old batteries and earn Green Credits.",
            },
          ].map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Card className="h-full">
                <CardHeader>
                  <Icon className="h-6 w-6 text-primary-600" aria-hidden />
                  <CardTitle>{title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-neutral-900">{text}</CardContent>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
