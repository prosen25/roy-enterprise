"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/roles";
import { PAYMENT_METHODS, type PaymentMethodCode } from "@/lib/orders/payment-methods";
import { estimateDelivery } from "@/lib/catalog/delivery";
import { addressSchema, fieldErrors } from "@/lib/validation/orders";
import { addressSelect } from "@/server/address";
import { PACK_LEAD_DAYS } from "@/lib/battery-math/pack";
import { writeAudit } from "@/server/admin/audit";
import { describePack, findCart, isPackItem, pricingFor } from "@/server/cart";
import * as orders from "@/server/orders/service";
import { customerId } from "@/server/session";

const SIGN_IN = "Please log in again to continue.";

export type AddressView = {
  id: string;
  label: string;
  name: string;
  phone: string;
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  pincode: string;
  gstin: string | null;
  isDefault: boolean;
};

export type AddressState =
  | { ok?: true; address?: AddressView; fieldErrors?: Record<string, string>; error?: string }
  | undefined;

export async function saveAddressAction(
  _prev: AddressState,
  formData: FormData,
): Promise<AddressState> {
  const userId = await customerId();
  if (!userId) return { error: SIGN_IN };
  const parsed = addressSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const isFirst = (await prisma.address.count({ where: { userId } })) === 0;
  const address = await prisma.address.create({
    data: { ...parsed.data, userId, isDefault: isFirst },
    select: addressSelect,
  });
  revalidatePath("/account/addresses");
  return { ok: true, address };
}

export async function deleteAddressAction(id: string) {
  const userId = await customerId();
  if (!userId) return;
  await prisma.address.deleteMany({ where: { id, userId } });
  revalidatePath("/account/addresses");
}

export async function setDefaultAddressAction(id: string) {
  const userId = await customerId();
  if (!userId) return;
  if (!(await prisma.address.findFirst({ where: { id, userId } }))) return;
  await prisma.$transaction([
    prisma.address.updateMany({ where: { userId }, data: { isDefault: false } }),
    prisma.address.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath("/account/addresses");
}

export type DeliveryResult =
  | {
      ok: true;
      city: string;
      etaDate: string;
      codAllowed: boolean;
      lines: { name: string; blocked: boolean; etaDate: string }[];
    }
  | { ok: false; error: string };

export async function deliveryAction(addressId: string): Promise<DeliveryResult> {
  const userId = await customerId();
  if (!userId) return { ok: false, error: SIGN_IN };
  const address = await prisma.address.findFirst({ where: { id: addressId, userId } });
  if (!address) return { ok: false, error: "Choose a delivery address." };
  const pin = await prisma.pinCode.findUnique({ where: { pincode: address.pincode } });
  if (!pin?.serviceable)
    return { ok: false, error: `Sorry, we don't deliver to ${address.pincode} yet.` };
  const cart = await findCart({ userId });
  const items = cart?.items ?? [];
  const pricing = await pricingFor(items);
  const now = new Date();
  const eta = (buildDays: number) => estimateDelivery(now, pin.etaDays + buildDays).toISOString();
  return {
    ok: true,
    city: pin.city,
    // The whole order arrives with its slowest line.
    etaDate: eta(items.some(isPackItem) ? PACK_LEAD_DAYS : 0),
    codAllowed: pin.codAllowed,
    lines: items.map((i) =>
      isPackItem(i)
        ? {
            name: describePack(i, pricing!).name,
            blocked: !pin.hazmatAllowed,
            etaDate: eta(PACK_LEAD_DAYS),
          }
        : {
            name: i.product!.name,
            blocked: i.product!.isHazmat && !pin.hazmatAllowed,
            etaDate: eta(0),
          },
    ),
  };
}

export type CheckoutResult = { ok: true; url: string } | { ok: false; error: string };

const isMethod = (m: string): m is PaymentMethodCode =>
  (PAYMENT_METHODS as readonly string[]).includes(m);

async function run(fn: (userId: string) => Promise<string>): Promise<CheckoutResult> {
  const userId = await customerId();
  if (!userId) return { ok: false, error: SIGN_IN };
  try {
    const url = await fn(userId);
    revalidatePath("/", "layout");
    return { ok: true, url };
  } catch (e) {
    if (e instanceof orders.OrderError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function placeOrderAction(addressId: string, method: string) {
  return run(async (userId) => {
    if (!isMethod(method)) throw new orders.OrderError("Choose a payment method.");
    const o = await orders.placeOrder({ userId, addressId, method });
    return o.method === "COD" ? `/order/${o.orderNo}/confirmation` : `/checkout/payment/${o.id}`;
  });
}

export async function payAction(orderId: string, simulate: "success" | "failure") {
  return run(async (userId) => {
    const r = await orders.completePayment({
      orderId,
      userId,
      simulate: simulate === "success" ? "success" : "failure",
    });
    if (r.ok) return `/order/${r.orderNo}/confirmation`;
    return `/checkout/payment/${orderId}?failed=1`;
  });
}

export async function changeMethodAction(orderId: string, method: string) {
  return run(async (userId) => {
    if (!isMethod(method)) throw new orders.OrderError("Choose a payment method.");
    const r = await orders.changePaymentMethod({ orderId, userId, method });
    return r.confirmed ? `/order/${r.orderNo}/confirmation` : `/checkout/payment/${orderId}`;
  });
}

export async function cancelOrderAction(orderId: string, reason: string) {
  return run(async (userId) => {
    const r = await orders.cancelOrder({ orderId, reason, by: { userId } });
    return `/account/orders/${r.orderNo}`;
  });
}

// ───────── Admin (every action re-checks the role; NFR-04)

async function runAdmin(
  fn: (actorId: string) => Promise<unknown>,
): Promise<{ ok: boolean; error?: string }> {
  const session = await auth();
  if (!session?.user?.id || !isAdmin(session.user.role))
    return { ok: false, error: "Not allowed." };
  try {
    await fn(session.user.id);
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    if (e instanceof orders.OrderError) return { ok: false, error: e.message };
    throw e;
  }
}

/** Order changes go in the audit log with the status before and after. */
async function audited(
  actorId: string,
  orderId: string,
  action: string,
  change: () => Promise<unknown>,
) {
  const status = () =>
    prisma.order.findUnique({ where: { id: orderId }, select: { status: true } });
  const before = await status();
  await change();
  await writeAudit(prisma, actorId, {
    action,
    entity: "Order",
    entityId: orderId,
    before,
    after: await status(),
  });
}

export async function advanceOrderAction(orderId: string) {
  return runAdmin((actor) =>
    audited(actor, orderId, "ADVANCE", () => orders.advanceOrder(orderId)),
  );
}

export async function simulateDeliveryAction(orderId: string) {
  return runAdmin((actor) =>
    audited(actor, orderId, "SIMULATE_DELIVERY", () => orders.simulateDelivery(orderId)),
  );
}

export async function adminCancelAction(orderId: string, reason: string) {
  return runAdmin((actor) =>
    audited(actor, orderId, "CANCEL", () => orders.cancelOrder({ orderId, reason, by: "ADMIN" })),
  );
}

export async function markPaidAction(orderId: string) {
  return runAdmin((actor) => orders.markBankTransferPaid(orderId, actor));
}
