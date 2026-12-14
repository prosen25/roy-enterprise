import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requireCartFeature, requireCustomer } from "@/server/session";
import { ProfileForms } from "./profile-forms";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  requireCartFeature();
  const { id } = await requireCustomer("/account/profile");
  const user = await prisma.user.findUniqueOrThrow({
    where: { id },
    select: {
      name: true,
      email: true,
      phone: true,
      notifyEmail: true,
      notifySms: true,
      notifyWhatsapp: true,
    },
  });
  return (
    <div className="container max-w-2xl space-y-6 py-10">
      <h1 className="text-3xl">Profile</h1>
      <ProfileForms user={user} />
    </div>
  );
}
