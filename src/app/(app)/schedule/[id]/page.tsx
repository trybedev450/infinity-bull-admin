import Link from "next/link";
import { notFound } from "next/navigation";
import { DetailList, EmptyRow, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, today, toDateString } from "@/lib/dates";
import { entryStateLabel, purchaseStatusLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/session";
import { entryStatusResolver } from "@/server/status";
import { EntryForm } from "./entry-form";

export default async function EntryPage({ params }: PageProps<"/schedule/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const e = await db.scheduleEntry.findUnique({
    where: { id },
    include: {
      member: { select: { id: true, fullName: true, membershipId: true } },
      purchase: { select: { id: true, purchaseRef: true, status: true, package: { select: { name: true } } } },
      history: { include: { admin: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!e) notFound();
  const statusOf = await entryStatusResolver();
  const editable = e.state !== "DRAFT" && e.purchase.status !== "CANCELLED";

  return (
    <>
      <PageHeader
        title={<span className="font-mono">{e.entryRef}</span>}
        description={<><Link href={`/members/${e.member.id}`} className="underline">{e.member.fullName}</Link> · {e.member.membershipId}</>}
        back={{ href: "/schedule", label: "Schedule Tracking" }}
        actions={<StatusBadge status={statusOf(e)} className="h-7 px-3 text-sm" />}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Entry</CardTitle></CardHeader>
          <CardContent>
            <DetailList
              items={[
                ["Purchase", <Link key="p" href={`/purchases/${e.purchase.id}`} className="underline">{e.purchase.purchaseRef} · {e.purchase.package.name}</Link>],
                ["Purchase status", purchaseStatusLabel[e.purchase.status]],
                ["Level / entry", `Level ${e.level}, entry ${e.entryNo}`],
                ["Scheduled date", formatDate(e.scheduledDate)],
                ["Scheduled amount", formatMoney(e.scheduledAmount, e.currency)],
                ["Recorded amount", formatMoney(e.recordedAmount, e.currency)],
                ["Actual payment date", formatDate(e.paidDate)],
                ["Payment reference", e.paymentRef || "—"],
                ["Remarks", e.remarks || "—"],
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Update payment record</CardTitle></CardHeader>
          <CardContent>
            {editable ? (
              <EntryForm
                today={toDateString(today())}
                entry={{
                  id: e.id, state: e.state, remarks: e.remarks, paymentRef: e.paymentRef,
                  paidDate: e.paidDate && toDateString(e.paidDate),
                  recordedAmount: e.recordedAmount?.toFixed(2) ?? null,
                  scheduledAmount: e.scheduledAmount.toFixed(2),
                }}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {e.state === "DRAFT" ? "Draft entries are activated from the purchase page." : "This entry belongs to a cancelled purchase and is read-only."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>Change history</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Change</TableHead>
                <TableHead>Paid on</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Remarks</TableHead>
                <TableHead>By</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {e.history.length === 0 && <EmptyRow colSpan={7}>No changes yet.</EmptyRow>}
              {e.history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="text-muted-foreground">{formatDateTime(h.createdAt)}</TableCell>
                  <TableCell>{h.fromState ? `${entryStateLabel[h.fromState]} → ` : ""}{entryStateLabel[h.toState]}</TableCell>
                  <TableCell>{formatDate(h.paidDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(h.recordedAmount, e.currency)}</TableCell>
                  <TableCell>{h.paymentRef || "—"}</TableCell>
                  <TableCell className="max-w-60 truncate">{h.remarks || "—"}</TableCell>
                  <TableCell>{h.admin?.name ?? "System"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
