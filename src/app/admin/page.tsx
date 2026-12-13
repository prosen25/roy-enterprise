import type { Metadata } from "next";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Admin dashboard" };

export default function AdminDashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl">Admin dashboard</h1>
      <EmptyState
        title="Nothing to show yet"
        description="Orders, stock and queues will appear here once those modules are built."
      />
    </div>
  );
}
