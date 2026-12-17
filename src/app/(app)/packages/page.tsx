import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyRow, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { activeStatusLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/session";

export default async function PackagesPage() {
  await requireAdmin();
  const packages = await db.package.findMany({
    orderBy: { name: "asc" },
    include: {
      templates: { where: { status: "ACTIVE" }, select: { level: true }, orderBy: { level: "asc" } },
      _count: { select: { purchases: true } },
    },
  });
  return (
    <>
      <PageHeader
        title="Packages"
        description="Package values and schedules are entered here; nothing is hard-coded."
        actions={<Button asChild><Link href="/packages/new"><Plus /> New package</Link></Button>}
      />
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Package</TableHead>
                <TableHead className="text-right">Value</TableHead>
                <TableHead>Active schedules</TableHead>
                <TableHead className="text-right">Purchases</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {packages.length === 0 && <EmptyRow colSpan={5}>No packages yet. Create the first one.</EmptyRow>}
              {packages.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium"><Link href={`/packages/${p.id}`} className="hover:underline">{p.name}</Link></TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(p.value, p.currency)}</TableCell>
                  <TableCell>{p.templates.length ? p.templates.map((t) => `Level ${t.level}`).join(", ") : <span className="text-amber-600">None</span>}</TableCell>
                  <TableCell className="text-right">{p._count.purchases}</TableCell>
                  <TableCell><StatusBadge status={activeStatusLabel[p.status]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
