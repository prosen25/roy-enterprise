import type { Metadata } from "next";
import { TrackForm } from "./track-form";
import { requireCartFeature } from "@/server/session";

export const metadata: Metadata = { title: "Track an order" };

/** FR-ORD-06. */
export default function TrackPage() {
  requireCartFeature();
  return (
    <div className="container max-w-lg space-y-6 py-10">
      <h1 className="text-3xl">Track an order</h1>
      <TrackForm />
    </div>
  );
}
