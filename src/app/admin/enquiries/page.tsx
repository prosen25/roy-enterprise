import type { Metadata } from "next";
import type { EnquiryStatus } from "@prisma/client";
import { AdminForm } from "@/components/admin/admin-form";
import {
  control,
  Filters,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pager,
  panel,
  SelectField,
} from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/status-chip";
import { formatDateTime } from "@/lib/orders/format";
import { prisma } from "@/lib/prisma";
import { deleteEnquiryAction, enquiryStatusAction } from "@/server/actions/admin";

export const metadata: Metadata = { title: "Enquiries — Admin" };

const STATUSES: [EnquiryStatus, string][] = [
  ["NEW", "New"],
  ["IN_PROGRESS", "In progress"],
  ["CLOSED", "Closed"],
];

export default async function AdminEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const status = STATUSES.find(([s]) => s === sp.status)?.[0];
  const where = status ? { status } : {};
  const page = pageNumber(sp.page);
  const [enquiries, total] = await Promise.all([
    prisma.enquiry.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.enquiry.count({ where }),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="Enquiries" description="Contact form, dealer and call-back requests." />
      <Filters>
        <SelectField
          label="Status"
          name="status"
          defaultValue={status ?? ""}
          options={[["", "Any"], ...STATUSES]}
        />
      </Filters>
      <ul className="space-y-3">
        {enquiries.map((e) => (
          <li key={e.id} className={`${panel} space-y-2 text-sm`} data-testid="enquiry">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              {e.name} <StatusChip status={e.status} />
              <span className="font-normal text-neutral-500">
                {e.type.toLowerCase()} · {formatDateTime(e.createdAt)}
              </span>
            </p>
            <p className="text-neutral-500">
              {[e.email, e.phone, e.company].filter(Boolean).join(" · ")}
            </p>
            <p className="whitespace-pre-wrap break-words">{e.message}</p>
            <div className="flex flex-wrap items-start gap-4">
              <AdminForm action={enquiryStatusAction} className="flex gap-2">
                <input type="hidden" name="id" value={e.id} />
                <select
                  name="status"
                  defaultValue={e.status}
                  aria-label={`Status of enquiry from ${e.name}`}
                  className={`${control} w-40`}
                >
                  {STATUSES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <Button type="submit" variant="secondary">
                  Update
                </Button>
              </AdminForm>
              <AdminForm action={deleteEnquiryAction} confirm="Delete this enquiry?">
                <input type="hidden" name="id" value={e.id} />
                <Button type="submit" variant="link">
                  Delete
                </Button>
              </AdminForm>
            </div>
          </li>
        ))}
      </ul>
      <Pager page={page} total={total} params={{ status }} />
    </div>
  );
}
