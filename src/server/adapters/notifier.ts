import type { Prisma } from "@prisma/client";

export type Message = { type: string; title: string; body: string; link?: string };

/** FR-NTF: nothing leaves the app; the channels that would have been used are recorded. */
export interface Notifier {
  notify(db: Prisma.TransactionClient, userId: string, message: Message): Promise<void>;
}

export const notifier: Notifier = {
  async notify(db, userId, message) {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { notifyEmail: true, notifySms: true, notifyWhatsapp: true },
    });
    if (!user) return;
    const channelsSimulated = [
      user.notifyEmail && "EMAIL",
      user.notifySms && "SMS",
      user.notifyWhatsapp && "WHATSAPP",
    ].filter((c): c is string => !!c);
    await db.notification.create({ data: { userId, ...message, channelsSimulated } });
  },
};
