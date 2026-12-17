import Link from "next/link";
import { Plus } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { FilterBar } from "@/components/filter-bar";
import { NativeSelect } from "@/components/form";
import { EmptyRow, PageHeader } from "@/components/page";
import { PAGE_SIZE, Pagination, pageParam, param } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { purchaseStatusLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/session";

export default async function PurchasesPage({ searchParams }: PageProps<"/purchases">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q");
  const status = param(sp, "status");
  const packageId = param(sp, "packageId");
  const page = pageParam(sp);

  const where: Prisma.PackagePurchaseWhereInput = {
    ...(q && {
      OR: [
        { purchaseRef: { contains: q, mode: "insensitive" } },
        { member: { fullName: { contains: q, mode: "insensitive" } } },
        { member: { membershipId: { contains: q, mode: "insensitive" } } },
      ],
    }),
    ...(status && status in purchaseStatusLabel && { status: status as keyof typeof purchaseStatusLabel }),
    ...(packageId && { packageId }),
  };
  const [purchases, total, packages] = await Promise.all([
    db.packagePurchase.findMany({
      where,
      orderBy: [{ refYear: "desc" }, { refSeq: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        member: { select: { id: true, fullName: true, membershipId: true } },
        package: { select: { name: true } },
        _count: { select: { entries: { where: { state: "DRAFT" } } } },
      },
    }),
    db.packagePurchase.count({ where }),
    db.package.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  return (
    <>
      <PageHeader title="Package Purchases" actions={<Button asChild><Link href="/purchases/new"><Plus /> Record purchase</Link></Button>} />
      <FilterBar action="/purchases">
        <Input name="q" defaultValue={q} placeholder="Reference, member name or ID" className="w-64" />
        <NativeSelect name="status" defaultValue={status ?? ""} className="w-48">
          <option value="">All statuses</option>
          {Object.entries(purchaseStatusLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </NativeSelect>
        <NativeSelect name="packageId" defaultValue={packageId ?? ""} className="w-44">
          <option value="">All packages</option>
          {packages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </NativeSelect>
      </FilterBar>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Member</TableHead>
                <TableHead>Package</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Confirmed on</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchases.length === 0 && <EmptyRow colSpan={6}>No purchases match these filters.</EmptyRow>}
              {purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs"><Link href={`/purchases/${p.id}`} className="hover:underline">{p.purchaseRef}</Link></TableCell>
                  <TableCell><Link href={`/members/${p.member.id}`} className="hover:underline">{p.member.fullName}</Link> <span className="text-xs text-muted-foreground">{p.member.membershipId}</span></TableCell>
                  <TableCell>{p.package.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(p.packageValue, p.currency)}</TableCell>
                  <TableCell>{formatDate(p.confirmationDate)}</TableCell>
                  <TableCell className="flex items-center gap-1.5">
                    <StatusBadge status={purchaseStatusLabel[p.status]} />
                    {p._count.entries > 0 && <StatusBadge status="Draft" />}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} total={total} basePath="/purchases" params={{ q, status, packageId }} />
    </>
  );
}
