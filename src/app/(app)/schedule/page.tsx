import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { FilterBar } from "@/components/filter-bar";
import { NativeSelect } from "@/components/form";
import { EmptyRow, PageHeader } from "@/components/page";
import { PAGE_SIZE, Pagination, pageParam, param } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDate, parseDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { SHOWN_STATUSES, countByShownStatus, isTrackedStatus, whereShownStatus } from "@/server/entry-queries";
import { requireAdmin } from "@/server/session";
import { entryStatusResolver } from "@/server/status";

function safeDate(v: string | undefined) {
  try {
    return v ? parseDate(v) : undefined;
  } catch {
    return undefined;
  }
}

export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = param(sp, "status");
  const q = param(sp, "q");
  const level = param(sp, "level");
  const packageId = param(sp, "packageId");
  const from = param(sp, "from");
  const to = param(sp, "to");
  const page = pageParam(sp);

  const filters: Prisma.ScheduleEntryWhereInput = {
    ...(q && {
      OR: [
        { entryRef: { contains: q, mode: "insensitive" } },
        { member: { fullName: { contains: q, mode: "insensitive" } } },
        { member: { membershipId: { contains: q, mode: "insensitive" } } },
      ],
    }),
    ...(level && { level: Number(level) }),
    ...(packageId && { purchase: { packageId } }),
    ...((from || to) && { scheduledDate: { ...(safeDate(from) && { gte: safeDate(from) }), ...(safeDate(to) && { lte: safeDate(to) }) } }),
  };
  const where: Prisma.ScheduleEntryWhereInput = { AND: [await whereShownStatus(isTrackedStatus(status) ? status : undefined), filters] };

  const [entries, total, counts, packages, statusOf] = await Promise.all([
    db.scheduleEntry.findMany({
      where,
      orderBy: [{ scheduledDate: "asc" }, { entryRef: "asc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        member: { select: { id: true, fullName: true, membershipId: true } },
        purchase: { select: { id: true, purchaseRef: true, package: { select: { name: true } } } },
      },
    }),
    db.scheduleEntry.count({ where }),
    countByShownStatus(filters),
    db.package.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    entryStatusResolver(),
  ]);
  const keep = { q, level, packageId, from, to };
  const link = (s?: string) => {
    const p = new URLSearchParams(Object.entries({ ...keep, status: s }).filter((e): e is [string, string] => !!e[1]));
    return `/schedule${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Schedule Tracking" description="Open entries are shown as Upcoming, Due or Overdue from today's date. Only an admin can mark an entry Paid." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href={link()} className={cn("rounded-full border px-3 py-1 text-sm", !status && "border-foreground bg-foreground text-background")}>
          All
        </Link>
        {SHOWN_STATUSES.map((s) => (
          <Link key={s} href={link(s)} className={cn("flex items-center gap-2 rounded-full border px-3 py-1 text-sm", status === s && "border-foreground")}>
            <StatusBadge status={s} /> <span className="tabular-nums">{counts[s]}</span>
          </Link>
        ))}
      </div>
      <FilterBar action="/schedule">
        {status && <input type="hidden" name="status" value={status} />}
        <Input name="q" defaultValue={q} placeholder="Entry, member name or ID" className="w-56" />
        <NativeSelect name="level" defaultValue={level ?? ""} className="w-32">
          <option value="">All levels</option>
          <option value="1">Level 1</option>
          <option value="2">Level 2</option>
          <option value="3">Level 3</option>
        </NativeSelect>
        <NativeSelect name="packageId" defaultValue={packageId ?? ""} className="w-40">
          <option value="">All packages</option>
          {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
        <label className="grid gap-1 text-xs text-muted-foreground">From<Input name="from" type="date" defaultValue={from} className="w-40" /></label>
        <label className="grid gap-1 text-xs text-muted-foreground">To<Input name="to" type="date" defaultValue={to} className="w-40" /></label>
      </FilterBar>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entry</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Package</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead className="text-right">Scheduled amount</TableHead>
                <TableHead className="text-right">Recorded</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.length === 0 && <EmptyRow colSpan={7}>No entries match these filters.</EmptyRow>}
              {entries.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono text-xs"><Link href={`/schedule/${e.id}`} className="hover:underline">{e.entryRef}</Link></TableCell>
                  <TableCell><Link href={`/members/${e.member.id}`} className="hover:underline">{e.member.fullName}</Link> <span className="text-xs text-muted-foreground">{e.member.membershipId}</span></TableCell>
                  <TableCell>{e.purchase.package.name}</TableCell>
                  <TableCell>{formatDate(e.scheduledDate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(e.scheduledAmount, e.currency)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(e.recordedAmount, e.currency)}</TableCell>
                  <TableCell>
                    <Link href={`/schedule/${e.id}`}><StatusBadge status={statusOf(e)} /></Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} total={total} basePath="/schedule" params={{ ...keep, status }} />
    </>
  );
}
