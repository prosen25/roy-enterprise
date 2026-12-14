/** Small building blocks shared by the admin pages. No client code. */
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const panel = "rounded-lg border border-border bg-white p-5 shadow-card";
export const control = "h-10 w-full rounded-md border border-border bg-white px-3 text-sm";
export const PAGE_SIZE = 50;

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl">{title}</h1>
        {description && <p className="text-sm text-neutral-500">{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function TextField({
  label,
  className,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn("block text-sm font-medium", className)}>
      {label}
      <Input className="mt-1" {...input} />
    </label>
  );
}

export function SelectField({
  label,
  className,
  options,
  ...select
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: readonly (readonly [value: string, label: string])[];
}) {
  return (
    <label className={cn("block text-sm font-medium", className)}>
      {label}
      <select className={cn(control, "mt-1")} {...select}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CheckField({
  label,
  ...input
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" className="h-4 w-4 accent-primary-600" {...input} />
      {label}
    </label>
  );
}

/** A GET form of filters: the choices live in the address, so they can be shared and reloaded. */
export function Filters({ children }: { children: React.ReactNode }) {
  return (
    <form method="get" className={cn(panel, "flex flex-wrap items-end gap-3 p-4")} role="search">
      {children}
      <Button type="submit" variant="secondary">
        Apply
      </Button>
    </form>
  );
}

/** Scrolls sideways rather than squashing on narrow screens. */
export function Table({
  head,
  children,
  label,
}: {
  head: React.ReactNode[];
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white shadow-card">
      <table className="w-full text-sm" aria-label={label}>
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase text-neutral-500">
            {head.map((h, i) => (
              <th key={i} scope="col" className="px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border [&_td]:px-3 [&_td]:py-2 [&_td]:align-top">
          {children}
        </tbody>
      </table>
    </div>
  );
}

export const pageNumber = (v: string | undefined) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 1;
};

export function Pager({
  page,
  total,
  params,
}: {
  page: number;
  total: number;
  params?: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params ?? {})) if (v) q.set(k, v);
    q.set("page", String(p));
    return `?${q}`;
  };
  return (
    <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
      <span className="text-neutral-500">
        {total} in total · page {page} of {pages}
      </span>
      {page > 1 && (
        <Link href={href(page - 1)} className="font-semibold text-primary-600 underline">
          Previous
        </Link>
      )}
      {page < pages && (
        <Link href={href(page + 1)} className="font-semibold text-primary-600 underline">
          Next
        </Link>
      )}
    </nav>
  );
}
