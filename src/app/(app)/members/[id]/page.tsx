import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, UserRound } from "lucide-react";
import { DetailList, EmptyRow, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { memberStatusLabel, purchaseStatusLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/session";
import { entryStatusResolver } from "@/server/status";

export default async function MemberPage({ params }: PageProps<"/members/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const m = await db.member.findUnique({
    where: { id },
    include: {
      referrer: { select: { id: true, fullName: true, membershipId: true } },
      referrals: { select: { id: true, fullName: true, membershipId: true, status: true, registeredAt: true }, orderBy: { registeredAt: "asc" } },
      purchases: { include: { package: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      entries: {
        where: { state: { not: "DRAFT" } },
        include: { purchase: { select: { purchaseRef: true } } },
        orderBy: [{ scheduledDate: "asc" }, { entryNo: "asc" }],
      },
    },
  });
  if (!m) notFound();
  const statusOf = await entryStatusResolver();

  return (
    <>
      <PageHeader
        title={m.fullName}
        description={<span className="font-mono">{m.membershipId}</span>}
        back={{ href: "/members", label: "Members" }}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={`/members/${m.id}/edit`}><Pencil /> Edit</Link>
            </Button>
            <Button asChild>
              <Link href={`/purchases/new?memberId=${m.id}`}><Plus /> Record purchase</Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 pt-2">
            {m.photoKey ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/photos/${m.photoKey}`} alt={m.fullName} className="size-40 rounded-xl object-cover" />
            ) : (
              <div className="flex size-40 items-center justify-center rounded-xl bg-muted"><UserRound className="size-16 text-muted-foreground" /></div>
            )}
            <StatusBadge status={memberStatusLabel[m.status]} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Details</CardTitle></CardHeader>
          <CardContent>
            <DetailList
              items={[
                ["Membership ID", <span key="id" className="font-mono">{m.membershipId}</span>],
                ["Registered", formatDate(m.registeredAt)],
                ["Location", `${m.state}, ${m.country}`],
                ["Referred by", m.referrer ? <Link key="ref" href={`/members/${m.referrer.id}`} className="underline">{m.referrer.fullName} · {m.referrer.membershipId}</Link> : "—"],
                ["Wallet name", m.walletName || "—"],
                ["Wallet address", m.walletAddress ? <span key="w" className="font-mono text-xs">{m.walletAddress}</span> : "—"],
                ["Remarks", m.remarks || "—"],
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader><CardTitle>Package purchases ({m.purchases.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Package</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Confirmed on</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {m.purchases.length === 0 && <EmptyRow colSpan={5}>No purchases yet.</EmptyRow>}
              {m.purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs"><Link href={`/purchases/${p.id}`} className="hover:underline">{p.purchaseRef}</Link></TableCell>
                  <TableCell>{p.package.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(p.packageValue, p.currency)}</TableCell>
                  <TableCell>{formatDate(p.confirmationDate)}</TableCell>
                  <TableCell><StatusBadge status={purchaseStatusLabel[p.status]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader><CardTitle>Schedule entries and payments ({m.entries.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Entry</TableHead>
                <TableHead>Scheduled</TableHead>
                <TableHead className="text-right">Scheduled amount</TableHead>
                <TableHead className="text-right">Recorded amount</TableHead>
                <TableHead>Paid on</TableHead>
                <TableHead>Reference</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {m.entries.length === 0 && <EmptyRow colSpan={7}>No active schedule entries.</EmptyRow>}
              {m.entries.map((e) => (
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
        <CardHeader><CardTitle>Direct referrals ({m.referrals.length})</CardTitle></CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableBody>
              {m.referrals.length === 0 && <EmptyRow colSpan={4}>No members list this member as their referrer.</EmptyRow>}
              {m.referrals.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">{r.membershipId}</TableCell>
                  <TableCell><Link href={`/members/${r.id}`} className="hover:underline">{r.fullName}</Link></TableCell>
                  <TableCell>{formatDate(r.registeredAt)}</TableCell>
                  <TableCell><StatusBadge status={memberStatusLabel[r.status]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
