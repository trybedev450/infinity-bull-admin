import Link from "next/link";
import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { memberStatusLabel, purchaseStatusLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { SHOWN_STATUSES, countByShownStatus } from "@/server/entry-queries";
import { requireAdmin } from "@/server/session";

function Stat({ label, value, href }: { label: React.ReactNode; value: React.ReactNode; href?: string }) {
  const body = (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
  return href ? <Link href={href} className="block rounded hover:bg-muted/60">{body}</Link> : body;
}

export default async function DashboardPage() {
  await requireAdmin();
  const [members, memberStatus, recent, byCountry, purchaseStatus, byPackage, multi, entries, paid, outstanding, drafts] = await Promise.all([
    db.member.count(),
    db.member.groupBy({ by: ["status"], _count: true }),
    db.member.findMany({ orderBy: { registeredAt: "desc" }, take: 5, select: { id: true, fullName: true, membershipId: true, registeredAt: true } }),
    db.member.groupBy({ by: ["country"], _count: true, orderBy: { _count: { country: "desc" } }, take: 5 }),
    db.packagePurchase.groupBy({ by: ["status"], _count: true }),
    db.packagePurchase.groupBy({ by: ["packageId"], _count: true, orderBy: { _count: { packageId: "desc" } }, take: 5 }),
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM (SELECT "memberId" FROM "package_purchases" GROUP BY "memberId" HAVING COUNT(*) > 1) t`,
    countByShownStatus(),
    db.scheduleEntry.aggregate({ where: { state: "PAID" }, _sum: { recordedAmount: true } }),
    db.scheduleEntry.aggregate({ where: { state: { in: ["OPEN", "ON_HOLD"] } }, _sum: { scheduledAmount: true } }),
    db.scheduleEntry.groupBy({ by: ["purchaseId"], where: { state: "DRAFT" } }),
  ]);
  const pkgNames = new Map(
    (await db.package.findMany({ where: { id: { in: byPackage.map((p) => p.packageId) } }, select: { id: true, name: true } })).map((p) => [p.id, p.name]),
  );
  const memberCount = (s: string) => memberStatus.find((m) => m.status === s)?._count ?? 0;
  const purchaseCount = (s: string) => purchaseStatus.find((p) => p.status === s)?._count ?? 0;
  const totalPurchases = purchaseStatus.reduce((n, p) => n + p._count, 0);

  return (
    <>
      <PageHeader title="Dashboard" />
      {drafts.length > 0 && (
        <Link href="/purchases" className="mb-6 block rounded-lg border border-violet-500/40 bg-violet-500/5 px-4 py-3 text-sm">
          {drafts.length} {drafts.length === 1 ? "purchase has" : "purchases have"} Draft entries waiting for review and activation.
        </Link>
      )}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Members · {members}</CardTitle></CardHeader>
          <CardContent>
            {Object.entries(memberStatusLabel).map(([k, l]) => (
              <Stat key={k} label={<StatusBadge status={l} />} value={memberCount(k)} href={`/members?status=${k}`} />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Package purchases · {totalPurchases}</CardTitle></CardHeader>
          <CardContent>
            {Object.entries(purchaseStatusLabel).map(([k, l]) => (
              <Stat key={k} label={<StatusBadge status={l} />} value={purchaseCount(k)} href={`/purchases?status=${k}`} />
            ))}
            <Stat label="Members with more than one purchase" value={Number(multi[0]?.n ?? 0)} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Schedule entries</CardTitle></CardHeader>
          <CardContent>
            {SHOWN_STATUSES.map((s) => (
              <Stat key={s} label={<StatusBadge status={s} />} value={entries[s]} href={`/schedule?status=${encodeURIComponent(s)}`} />
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Recorded amounts</CardTitle></CardHeader>
          <CardContent>
            <Stat label="Recorded as paid" value={formatMoney(paid._sum.recordedAmount ?? 0)} />
            <Stat label="Scheduled, not yet paid (Open or On Hold)" value={formatMoney(outstanding._sum.scheduledAmount ?? 0)} />
            <p className="mt-2 text-xs text-muted-foreground">Figures are administrative records entered by admins.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Purchases by package</CardTitle></CardHeader>
          <CardContent>
            {byPackage.length === 0 && <p className="text-sm text-muted-foreground">No purchases yet.</p>}
            {byPackage.map((p) => <Stat key={p.packageId} label={pkgNames.get(p.packageId)} value={p._count} href={`/purchases?packageId=${p.packageId}`} />)}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Registrations by country</CardTitle></CardHeader>
          <CardContent>
            {byCountry.length === 0 && <p className="text-sm text-muted-foreground">No members yet.</p>}
            {byCountry.map((c) => <Stat key={c.country} label={c.country} value={c._count} href={`/members?country=${encodeURIComponent(c.country)}`} />)}
          </CardContent>
        </Card>
        <Card className="md:col-span-2 xl:col-span-3">
          <CardHeader><CardTitle>Recent registrations</CardTitle></CardHeader>
          <CardContent>
            {recent.length === 0 && <p className="text-sm text-muted-foreground">No members yet.</p>}
            {recent.map((m) => (
              <Stat
                key={m.id}
                href={`/members/${m.id}`}
                label={<span className="text-foreground">{m.fullName} <span className="text-muted-foreground">· {m.membershipId}</span></span>}
                value={formatDate(m.registeredAt)}
              />
            ))}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
