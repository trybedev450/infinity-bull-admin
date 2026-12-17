import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { SubmitButton } from "@/components/form";
import { DetailList, EmptyRow, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, today, toDateString } from "@/lib/dates";
import { purchaseStatusLabel, unitLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import type { ScheduleSnapshot } from "@/server/purchases";
import { statusChangeEffects } from "@/server/purchases";
import { requireAdmin } from "@/server/session";
import { entryStatusResolver } from "@/server/status";
import { activateDraftsAction, generateDraftsAction } from "../actions";
import { DetailsForm, StatusPanel } from "./panels";

export default async function PurchasePage({ params }: PageProps<"/purchases/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const p = await db.packagePurchase.findUnique({
    where: { id },
    include: {
      member: { select: { id: true, fullName: true, membershipId: true } },
      package: { select: { id: true, name: true } },
      entries: { orderBy: [{ level: "asc" }, { entryNo: "asc" }] },
    },
  });
  if (!p) notFound();
  const [effects, statusOf, auditRows] = await Promise.all([
    statusChangeEffects(p.id),
    entryStatusResolver(),
    db.auditLog.findMany({ where: { recordType: "purchase", recordId: p.id }, include: { admin: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  const snap = p.scheduleSnapshot as unknown as ScheduleSnapshot | null;
  const drafts = p.entries.filter((e) => e.state === "DRAFT");
  const active = p.entries.filter((e) => e.state !== "DRAFT");
  const canGenerate = p.status === "CONFIRMED" && active.length === 0;
  const totals = active.reduce(
    (t, e) => {
      t.scheduled += Number(e.scheduledAmount);
      if (e.state === "PAID") t.paid += Number(e.recordedAmount ?? e.scheduledAmount);
      return t;
    },
    { scheduled: 0, paid: 0 },
  );

  return (
    <>
      <PageHeader
        title={<span className="font-mono">{p.purchaseRef}</span>}
        description={
          <>
            <Link href={`/members/${p.member.id}`} className="underline">{p.member.fullName}</Link> · {p.member.membershipId} · {p.package.name}
          </>
        }
        back={{ href: "/purchases", label: "Package Purchases" }}
        actions={<StatusBadge status={purchaseStatusLabel[p.status]} className="h-7 px-3 text-sm" />}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Purchase</CardTitle></CardHeader>
          <CardContent className="grid gap-6">
            <DetailList
              items={[
                ["Package", <Link key="p" href={`/packages/${p.package.id}`} className="underline">{p.package.name}</Link>],
                ["Package value", formatMoney(p.packageValue, p.currency)],
                ["Confirmation date", formatDate(p.confirmationDate)],
                ["Recorded", formatDateTime(p.createdAt)],
                ["Last updated", formatDateTime(p.updatedAt)],
                [
                  "Schedule (copy)",
                  snap
                    ? `${snap.name}: ${snap.totalEntries} × ${formatMoney(snap.entryAmount, snap.currency)}, first ${snap.startOffsetValue} ${unitLabel[snap.startOffsetUnit]} after confirmation, then every ${snap.intervalValue} ${unitLabel[snap.intervalUnit]}`
                    : "Not yet taken (set when the purchase is confirmed)",
                ],
              ]}
            />
            {p.status !== "CANCELLED" && (
              <DetailsForm
                id={p.id}
                packageValue={p.packageValue.toFixed(2)}
                confirmationDate={p.confirmationDate && toDateString(p.confirmationDate)}
                remarks={p.remarks}
                canEditDate={active.length > 0}
              />
            )}
            {p.status === "CANCELLED" && p.remarks && <p className="text-sm">Remarks: {p.remarks}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
            <CardDescription>Statuses are changed by an admin only. Paid entries are never changed by a status change.</CardDescription>
          </CardHeader>
          <CardContent>
            <StatusPanel key={p.updatedAt.toISOString()} id={p.id} status={p.status} hasDate={!!p.confirmationDate} effects={effects} today={toDateString(today())} />
          </CardContent>
        </Card>
      </div>

      {(drafts.length > 0 || canGenerate) && (
        <Card className="mt-6 border-violet-500/40">
          <CardHeader>
            <CardTitle>Review Draft entries ({drafts.length})</CardTitle>
            <CardDescription>
              Drafts are not tracked yet. Check the dates and amounts, then activate them. To correct the confirmation date, enter it and regenerate.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <div className="flex flex-wrap items-end gap-6">
              <ActionForm action={generateDraftsAction} className="flex-1">
                <input type="hidden" name="id" value={p.id} />
                <div className="flex items-end gap-2">
                  <label className="grid gap-1.5 text-sm">
                    Confirmation date
                    <Input name="confirmationDate" type="date" defaultValue={p.confirmationDate ? toDateString(p.confirmationDate) : ""} className="w-44" />
                  </label>
                  <SubmitButton variant="outline">{drafts.length ? "Regenerate drafts" : "Generate drafts"}</SubmitButton>
                </div>
              </ActionForm>
              {drafts.length > 0 && (
                <ActionForm action={activateDraftsAction}>
                  <input type="hidden" name="id" value={p.id} />
                  <SubmitButton>Activate {drafts.length} entries</SubmitButton>
                </ActionForm>
              )}
            </div>
            {drafts.length > 0 && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Entry</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>Scheduled date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {drafts.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono text-xs">{e.entryRef}</TableCell>
                      <TableCell>Level {e.level}</TableCell>
                      <TableCell>{formatDate(e.scheduledDate)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatMoney(e.scheduledAmount, e.currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Schedule entries ({active.length})</CardTitle>
          {active.length > 0 && (
            <CardDescription>
              Scheduled {formatMoney(totals.scheduled)} · Recorded as paid {formatMoney(totals.paid)}
            </CardDescription>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entry</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead className="text-right">Scheduled amount</TableHead>
                <TableHead className="text-right">Recorded amount</TableHead>
                <TableHead>Paid on</TableHead>
                <TableHead>Payment reference</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {active.length === 0 && <EmptyRow colSpan={7}>No active entries.</EmptyRow>}
              {active.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono text-xs"><Link href={`/schedule/${e.id}`} className="hover:underline">{e.entryRef}</Link></TableCell>
                  <TableCell>{formatDate(e.scheduledDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(e.scheduledAmount, e.currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(e.recordedAmount, e.currency)}</TableCell>
                  <TableCell>{formatDate(e.paidDate)}</TableCell>
                  <TableCell>{e.paymentRef || "—"}</TableCell>
                  <TableCell><StatusBadge status={statusOf(e)} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle>History</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableBody>
              {auditRows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="w-44 text-muted-foreground">{formatDateTime(a.createdAt)}</TableCell>
                  <TableCell className="w-48">{a.action.replace("purchase.", "").replaceAll("_", " ")}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.previousValue ? <span>{JSON.stringify(a.previousValue)} → </span> : null}
                    {a.newValue ? JSON.stringify(a.newValue) : null}
                    {a.remarks && <div>{a.remarks}</div>}
                  </TableCell>
                  <TableCell className="w-36 text-right">{a.admin?.name ?? "System"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
