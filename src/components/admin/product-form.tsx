"use client";

import { useState } from "react";
import Image from "next/image";
import { AdminForm } from "@/components/admin/admin-form";
import { CheckField, control, panel, SelectField, TextField } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  APPLICATION_META,
  APPLICATIONS,
  BMS_TYPE_LABEL,
  CELL_FORMAT_LABEL,
  CHEMISTRY_LABEL,
} from "@/lib/catalog/taxonomy";
import { saveProductAction } from "@/server/actions/admin";

/** The stored product as plain values; missing for a new product. */
export type ProductValues = {
  id: string;
  applications: string[];
  images: string[];
  documents: { label: string; path: string }[];
  tiers: { minQty: number; discountPct: number }[];
  certifications: string[];
  [field: string]: unknown;
};

const NUMBERS: Record<string, string> = {
  nominalVoltage: "Nominal voltage (V)",
  capacityAh: "Capacity (Ah)",
  energyWh: "Energy (Wh, blank = V × Ah)",
  seriesCount: "Series cells (S)",
  contDischargeA: "Continuous discharge (A)",
  peakDischargeA: "Peak discharge (A)",
  cycleLife: "Cycle life",
  chargerOutputV: "Charger output (V)",
  chargerCurrentA: "Charger current (A)",
  controllerMaxA: "Controller max current (A)",
  motorPowerW: "Motor power (W)",
  weightKg: "Weight (kg)",
  lengthMm: "Length (mm)",
  widthMm: "Width (mm)",
  heightMm: "Height (mm)",
  tempMinC: "Min temperature (°C)",
  tempMaxC: "Max temperature (°C)",
};

const SIZE = ["weightKg", "lengthMm", "widthMm", "heightMm"];
const TEMPS = ["tempMinC", "tempMaxC"];
const PACK = [
  "chemistry",
  "nominalVoltage",
  "capacityAh",
  "energyWh",
  "configuration",
  "seriesCount",
  "contDischargeA",
  "peakDischargeA",
  "cycleLife",
  "connector",
  "bmsIncluded",
  "bmsType",
  ...SIZE,
  ...TEMPS,
];

/** Which attributes make sense for a category. Categories not listed show everything. */
const FIELDS: Record<string, string[]> = {
  "li-ion-cells": [
    "chemistry",
    "cellFormat",
    "nominalVoltage",
    "capacityAh",
    "energyWh",
    "contDischargeA",
    "peakDischargeA",
    "cycleLife",
    ...SIZE,
    ...TEMPS,
  ],
  "ev-battery-packs": PACK,
  "energy-storage": PACK,
  "specialty-portable": PACK,
  "bms-electronics": ["chemistry", "seriesCount", "contDischargeA", "bmsType", ...SIZE],
  chargers: ["chemistry", "chargerOutputV", "chargerCurrentA", "connector", ...SIZE],
  "ev-components": ["nominalVoltage", "controllerMaxA", "motorPowerW", "connector", ...SIZE],
  "accessories-diy": ["cellFormat", "connector", ...SIZE],
};
const ALL_FIELDS = ["chemistry", "cellFormat", ...PACK.slice(1), ...Object.keys(NUMBERS)];

const choices = (labels: Record<string, string>) =>
  [["", "—"], ...Object.entries(labels)] as [string, string][];

export function ProductForm({
  product,
  categories,
  images,
}: {
  product?: ProductValues;
  categories: { id: string; slug: string; name: string }[];
  images: string[];
}) {
  const [categoryId, setCategoryId] = useState(product ? String(product.categoryId) : "");
  const slug = categories.find((c) => c.id === categoryId)?.slug ?? "";
  const value = (name: string) => {
    const v = product?.[name];
    return v === null || v === undefined ? "" : String(v);
  };
  // A value already stored is always shown, so saving can never silently clear it.
  const shown = new Set([
    ...(categoryId ? (FIELDS[slug] ?? ALL_FIELDS) : []),
    ...ALL_FIELDS.filter((f) => value(f) !== ""),
  ]);

  const tiers = product?.tiers ?? [
    { minQty: 10, discountPct: 5 },
    { minQty: 50, discountPct: 10 },
  ];
  const documents = product?.documents ?? [];
  // Chosen images first, so their order survives a save.
  const chosen = product?.images ?? [];
  const library = [...chosen, ...images.filter((i) => !chosen.includes(i))];
  const flag = (name: string, label: string, fallback = false) => (
    <CheckField
      name={name}
      label={label}
      defaultChecked={product ? product[name] === true : fallback}
    />
  );
  const text = (
    name: string,
    label: string,
    extra?: React.InputHTMLAttributes<HTMLInputElement>,
  ) => <TextField name={name} label={label} defaultValue={value(name)} {...extra} />;
  const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";

  return (
    <AdminForm action={saveProductAction} className="space-y-4" label="Product">
      <input type="hidden" name="id" value={product?.id ?? ""} />

      <section className={panel}>
        <h2 className="mb-3 text-lg">General</h2>
        <div className={grid}>
          {text("name", "Name", { required: true })}
          {text("sku", "SKU", { required: true })}
          <SelectField
            label="Category"
            name="categoryId"
            required
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            options={[["", "Choose…"], ...categories.map((c) => [c.id, c.name] as const)]}
          />
          {text("variantGroup", "Variant group")}
          {text("warrantyMonths", "Warranty (months)", {
            type: "number",
            required: true,
            ...(product ? {} : { defaultValue: "12" }),
          })}
        </div>
        <div className="mt-3 space-y-3">
          {text("shortDescription", "Short description", { required: true })}
          <label className="block text-sm font-medium">
            Description (Markdown)
            <textarea
              name="description"
              required
              rows={6}
              defaultValue={value("description")}
              className={`${control} mt-1 h-auto py-2`}
            />
          </label>
          <fieldset>
            <legend className="mb-1 text-sm font-medium">Applications</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {APPLICATIONS.map((a) => (
                <CheckField
                  key={a}
                  name="applications"
                  value={a}
                  label={APPLICATION_META[a].label}
                  defaultChecked={product?.applications.includes(a)}
                />
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className={panel}>
        <h2 className="mb-3 text-lg">Price and stock</h2>
        <div className={grid}>
          {text("price", "Price incl. GST (₹)", { type: "number", min: 0, required: true })}
          {text("mrp", "MRP (₹)", { type: "number", min: 0, required: true })}
          {text("stock", "Stock", {
            type: "number",
            min: 0,
            required: true,
            ...(product ? {} : { defaultValue: "0" }),
          })}
          {text("lowStockThreshold", "Low-stock threshold", {
            type: "number",
            min: 0,
            required: true,
            ...(product ? {} : { defaultValue: "5" }),
          })}
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1 text-sm font-medium">
            Quantity discounts (blank rows are ignored)
          </legend>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <Input
                type="number"
                name="tierQty"
                aria-label={`Tier ${i + 1} from quantity`}
                placeholder="From qty"
                className="w-32"
                defaultValue={tiers[i]?.minQty ?? ""}
              />
              <Input
                type="number"
                name="tierPct"
                aria-label={`Tier ${i + 1} discount percent`}
                placeholder="% off"
                className="w-32"
                defaultValue={tiers[i]?.discountPct ?? ""}
              />
            </div>
          ))}
        </fieldset>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
          {flag("isActive", "Active (shown in the shop)", true)}
          {flag("priceOnRequest", "Price on request")}
          {flag("isFeatured", "Featured")}
          {flag("isNew", "New")}
          {flag("isHazmat", "Hazardous goods (lithium)")}
          {flag("serialized", "Serial numbers")}
        </div>
      </section>

      <section className={panel}>
        <h2 className="mb-3 text-lg">Specifications</h2>
        {!categoryId && <p className="mb-3 text-sm text-neutral-500">Choose a category first.</p>}
        <div className={grid}>
          {shown.has("chemistry") && (
            <SelectField
              label="Chemistry"
              name="chemistry"
              defaultValue={value("chemistry")}
              options={choices(CHEMISTRY_LABEL)}
            />
          )}
          {shown.has("cellFormat") && (
            <SelectField
              label="Cell format"
              name="cellFormat"
              defaultValue={value("cellFormat")}
              options={choices(CELL_FORMAT_LABEL)}
            />
          )}
          {Object.entries(NUMBERS)
            .filter(([name]) => shown.has(name))
            .map(([name, label]) => (
              <TextField
                key={name}
                name={name}
                label={label}
                type="number"
                step="any"
                defaultValue={value(name)}
              />
            ))}
          {shown.has("configuration") && text("configuration", "Configuration (e.g. 13S6P)")}
          {shown.has("connector") && text("connector", "Connector")}
          {shown.has("bmsIncluded") && (
            <SelectField
              label="BMS included"
              name="bmsIncluded"
              defaultValue={value("bmsIncluded") && (product?.bmsIncluded ? "yes" : "no")}
              options={[
                ["", "—"],
                ["yes", "Yes"],
                ["no", "No"],
              ]}
            />
          )}
          {shown.has("bmsType") && (
            <SelectField
              label="BMS type"
              name="bmsType"
              defaultValue={value("bmsType")}
              options={choices(BMS_TYPE_LABEL)}
            />
          )}
          <TextField
            name="certifications"
            label="Certifications (comma separated)"
            defaultValue={product?.certifications.join(", ") ?? ""}
          />
        </div>
      </section>

      <section className={panel}>
        <h2 className="mb-3 text-lg">Images and documents</h2>
        <fieldset>
          <legend className="mb-1 text-sm font-medium">Pick 1 to 3 images</legend>
          <div className="grid max-h-64 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
            {library.map((src) => {
              const name = src
                .split("/")
                .pop()!
                .replace(/\.\w+$/, "");
              return (
                <label
                  key={src}
                  className="cursor-pointer rounded-md border border-border p-1 text-center text-xs has-[:checked]:border-primary-600 has-[:checked]:bg-primary-100"
                >
                  <Image src={src} alt="" width={96} height={96} unoptimized className="mx-auto" />
                  <input
                    type="checkbox"
                    name="images"
                    value={src}
                    defaultChecked={chosen.includes(src)}
                    className="mr-1 accent-primary-600"
                  />
                  {name}
                </label>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="mt-4">
          <legend className="mb-1 text-sm font-medium">Documents (label and site path)</legend>
          {Array.from({ length: Math.min(6, documents.length + 2) }, (_, i) => (
            <div key={i} className="mb-2 flex gap-2">
              <Input
                name="docLabel"
                aria-label={`Document ${i + 1} label`}
                className="w-56"
                defaultValue={documents[i]?.label ?? ""}
              />
              <Input
                name="docPath"
                aria-label={`Document ${i + 1} path`}
                placeholder="/documents/…"
                defaultValue={documents[i]?.path ?? ""}
              />
            </div>
          ))}
        </fieldset>
      </section>

      <Button type="submit">{product ? "Save product" : "Create product"}</Button>
    </AdminForm>
  );
}
