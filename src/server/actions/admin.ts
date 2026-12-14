"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isAdmin } from "@/lib/roles";
import { AdminError } from "@/server/admin/audit";
import * as products from "@/server/admin/products";
import * as store from "@/server/admin/store";

export type FormState = { ok?: string; error?: string; redirect?: string } | undefined;

/** Every action re-checks the role (NFR-04). */
async function run(
  fn: (actorId: string) => Promise<string | { ok: string; redirect: string }>,
): Promise<FormState> {
  const session = await auth();
  if (!session?.user?.id || !isAdmin(session.user.role)) return { error: "Not allowed." };
  try {
    const result = await fn(session.user.id);
    revalidatePath("/", "layout");
    return typeof result === "string" ? { ok: result } : result;
  } catch (e) {
    if (e instanceof AdminError) return { error: e.message };
    throw e;
  }
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const flag = (f: FormData, k: string) => f.get(k) === "on";
/** Blank is null; anything that is not a number is NaN, which validation rejects. */
const num = (f: FormData, k: string) => (str(f, k) === "" ? null : Number(str(f, k)));
/** For required numbers, blank is an error rather than zero. */
const req = (f: FormData, k: string) => num(f, k) ?? Number.NaN;
const list = (s: string) =>
  s
    .split(/[\n,]/)
    .map((x) => x.trim())
    .filter(Boolean);
/** Pairs from two repeated fields, skipping rows left completely blank. */
const rows = (f: FormData, a: string, b: string) => {
  const second = f.getAll(b).map(String);
  return f
    .getAll(a)
    .map((v, i) => [String(v).trim(), (second[i] ?? "").trim()] as const)
    .filter(([x, y]) => x || y);
};

// ───────── Products and inventory

export async function saveProductAction(_: FormState, f: FormData) {
  const input = {
    name: str(f, "name"),
    sku: str(f, "sku"),
    categoryId: str(f, "categoryId"),
    variantGroup: str(f, "variantGroup"),
    applications: f.getAll("applications").map(String),
    shortDescription: str(f, "shortDescription"),
    description: str(f, "description"),
    images: f.getAll("images").map(String),
    documents: rows(f, "docLabel", "docPath").map(([label, path]) => ({ label, path })),
    price: req(f, "price"),
    mrp: req(f, "mrp"),
    priceOnRequest: flag(f, "priceOnRequest"),
    stock: req(f, "stock"),
    lowStockThreshold: req(f, "lowStockThreshold"),
    warrantyMonths: req(f, "warrantyMonths"),
    isFeatured: flag(f, "isFeatured"),
    isNew: flag(f, "isNew"),
    isHazmat: flag(f, "isHazmat"),
    serialized: flag(f, "serialized"),
    isActive: flag(f, "isActive"),
    chemistry: str(f, "chemistry") || null,
    cellFormat: str(f, "cellFormat") || null,
    nominalVoltage: num(f, "nominalVoltage"),
    capacityAh: num(f, "capacityAh"),
    energyWh: num(f, "energyWh"),
    configuration: str(f, "configuration"),
    seriesCount: num(f, "seriesCount"),
    contDischargeA: num(f, "contDischargeA"),
    peakDischargeA: num(f, "peakDischargeA"),
    cycleLife: num(f, "cycleLife"),
    weightKg: num(f, "weightKg"),
    lengthMm: num(f, "lengthMm"),
    widthMm: num(f, "widthMm"),
    heightMm: num(f, "heightMm"),
    connector: str(f, "connector"),
    bmsIncluded: str(f, "bmsIncluded") === "" ? null : str(f, "bmsIncluded") === "yes",
    bmsType: str(f, "bmsType") || null,
    tempMinC: num(f, "tempMinC"),
    tempMaxC: num(f, "tempMaxC"),
    certifications: list(str(f, "certifications")),
    chargerOutputV: num(f, "chargerOutputV"),
    chargerCurrentA: num(f, "chargerCurrentA"),
    controllerMaxA: num(f, "controllerMaxA"),
    motorPowerW: num(f, "motorPowerW"),
    tiers: rows(f, "tierQty", "tierPct").map(([q, p]) => ({
      minQty: Number(q),
      discountPct: Number(p),
    })),
  };
  const id = str(f, "id") || undefined;
  return run(async (actor) => {
    const saved = await products.saveProduct(actor, input, id);
    if (id) return "Product saved.";
    return { ok: "Product created.", redirect: `/admin/products/${saved.id}` };
  });
}

export async function bulkProductsAction(_: FormState, f: FormData) {
  const active = f.get("active") === "true";
  return run(async (actor) => {
    const n = await products.setActive(actor, f.getAll("ids").map(String), active);
    return `${n} product${n === 1 ? "" : "s"} ${active ? "activated" : "deactivated"}.`;
  });
}

export async function setStockAction(_: FormState, f: FormData) {
  return run(async (actor) => {
    const sent = await products.setStock(actor, str(f, "id"), req(f, "stock"));
    return sent ? `Saved. ${sent} waiting customer${sent === 1 ? "" : "s"} told.` : "Saved.";
  });
}

// ───────── Categories, coupons, reviews, enquiries, settings

export async function saveCategoryAction(_: FormState, f: FormData) {
  const input = {
    slug: str(f, "slug"),
    name: str(f, "name"),
    description: str(f, "description"),
    icon: str(f, "icon"),
    sortOrder: req(f, "sortOrder"),
    gstRatePct: req(f, "gstRatePct"),
    isActive: flag(f, "isActive"),
  };
  return run(async (actor) => {
    await store.saveCategory(actor, input, str(f, "id") || undefined);
    return "Category saved.";
  });
}

export async function deleteCategoryAction(_: FormState, f: FormData) {
  return run(async (actor) => {
    await store.deleteCategory(actor, str(f, "id"));
    return "Category deleted.";
  });
}

export async function saveCouponAction(_: FormState, f: FormData) {
  const input = {
    code: str(f, "code"),
    type: str(f, "type"),
    value: req(f, "value"),
    maxDiscount: num(f, "maxDiscount"),
    minOrder: num(f, "minOrder"),
    validFrom: str(f, "validFrom"),
    validTo: str(f, "validTo"),
    usageLimit: num(f, "usageLimit"),
    perUserLimit: req(f, "perUserLimit"),
    isActive: flag(f, "isActive"),
    b2bOnly: flag(f, "b2bOnly"),
    firstOrderOnly: flag(f, "firstOrderOnly"),
    categorySlug: str(f, "categorySlug") || null,
  };
  return run(async (actor) => {
    const c = await store.saveCoupon(actor, input, str(f, "id") || undefined);
    return `Coupon ${c.code} saved.`;
  });
}

export async function deleteCouponAction(_: FormState, f: FormData) {
  return run(async (actor) => {
    await store.deleteCoupon(actor, str(f, "id"));
    return "Coupon deleted.";
  });
}

export async function reviewVisibilityAction(_: FormState, f: FormData) {
  const hidden = f.get("hidden") === "true";
  return run(async (actor) => {
    await store.setReviewHidden(actor, str(f, "id"), hidden);
    return hidden ? "Review hidden." : "Review shown.";
  });
}

export async function enquiryStatusAction(_: FormState, f: FormData) {
  return run(async (actor) => {
    await store.setEnquiryStatus(actor, str(f, "id"), str(f, "status"));
    return "Status updated.";
  });
}

export async function deleteEnquiryAction(_: FormState, f: FormData) {
  return run(async (actor) => {
    await store.deleteEnquiry(actor, str(f, "id"));
    return "Enquiry deleted.";
  });
}

export async function saveSettingsAction(_: FormState, f: FormData) {
  const input = {
    flatShippingFee: req(f, "flatShippingFee"),
    hazmatFee: req(f, "hazmatFee"),
    freeShippingThreshold: req(f, "freeShippingThreshold"),
    codLimit: req(f, "codLimit"),
    companyState: str(f, "companyState"),
    defaultGstRatePct: req(f, "defaultGstRatePct"),
    categoryGst: Object.fromEntries(
      [...f.keys()]
        .filter((k) => k.startsWith("gst:"))
        .map((k) => [k.slice(4), req(f, k)] as const),
    ),
  };
  return run(async (actor) => {
    await store.saveSettings(actor, input);
    return "Settings saved.";
  });
}
