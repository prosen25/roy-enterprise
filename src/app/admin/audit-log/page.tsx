import type { Metadata } from "next";
import {
  Filters,
  PAGE_SIZE,
  PageHeader,
  pageNumber,
  Pager,
  SelectField,
  Table,
} from "@/components/admin/ui";
import { diffFields } from "@/lib/admin/diff";
import { formatDateTime } from "@/lib/orders/format";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Audit log — Admin" };

export default async function AuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ entity?: string; page?: string }>;
}) {
  const { entity, page: p } = await searchParams;
  const where = entity ? { entity } : {};
  const page = pageNumber(p);
  const [entries, total, entities] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { actor: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ distinct: ["entity"], select: { entity: true } }),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" description="Every change made in the admin console." />
      <Filters>
        <SelectField
          label="Record type"
          name="entity"
          defaultValue={entity ?? ""}
          options={[
            ["", "All"],
            ...entities
              .map((e) => e.entity)
              .sort()
              .map((e) => [e, e] as const),
          ]}
        />
      </Filters>
      <Table label="Audit log" head={["Time", "Who", "Action", "Record", "Changes"]}>
        {entries.map((e) => {
          const changes = diffFields(e.before, e.after);
          return (
            <tr key={e.id} data-testid="audit-entry">
              <td className="whitespace-nowrap">{formatDateTime(e.createdAt)}</td>
              <td>{e.actor.name}</td>
              <td>{e.action}</td>
              <td>
                {e.entity}
                <span className="block max-w-[10rem] truncate text-xs text-neutral-500">
                  {e.entityId}
                </span>
              </td>
              <td>
                <details>
                  <summary className="cursor-pointer text-primary-600">
                    {changes.length === 0
                      ? "No field changes"
                      : `${changes.length} field${changes.length === 1 ? "" : "s"}: ${changes
                          .slice(0, 3)
                          .map((c) => c.field)
                          .join(", ")}${changes.length > 3 ? "…" : ""}`}
                  </summary>
                  <dl className="mt-2 max-w-md space-y-1 text-xs">
                    {changes.map((c) => (
                      <div key={c.field}>
                        <dt className="font-semibold">{c.field}</dt>
                        <dd className="break-words">
                          <span className="text-neutral-500">{c.before.slice(0, 300)}</span> →{" "}
                          <span>{c.after.slice(0, 300)}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
              </td>
            </tr>
          );
        })}
      </Table>
      <Pager page={page} total={total} params={{ entity }} />
    </div>
  );
}
