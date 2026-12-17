import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { EmptyRow, PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { activeStatusLabel, unitLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAdmin } from "@/server/session";
import { PackageForm } from "../package-form";

export default async function PackagePage({ params }: PageProps<"/packages/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const pkg = await db.package.findUnique({
    where: { id },
    include: { templates: { orderBy: [{ level: "asc" }, { status: "asc" }, { createdAt: "desc" }] } },
  });
  if (!pkg) notFound();
  return (
    <>
      <PageHeader title={pkg.name} back={{ href: "/packages", label: "Packages" }} />
      <Card className="mb-6">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Schedule templates</CardTitle>
          <Button size="sm" asChild><Link href={`/packages/${pkg.id}/templates/new`}><Plus /> Add template</Link></Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Level</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Entry amount</TableHead>
                <TableHead>Rule</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pkg.templates.length === 0 && <EmptyRow colSpan={5}>No templates. Purchases of this package cannot generate entries until a Level 1 template is active.</EmptyRow>}
              {pkg.templates.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>Level {t.level}</TableCell>
                  <TableCell className="font-medium"><Link href={`/packages/${pkg.id}/templates/${t.id}`} className="hover:underline">{t.name}</Link></TableCell>
                  <TableCell className="text-right tabular-nums">{formatMoney(t.entryAmount, t.currency)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {t.totalEntries} entries, first {t.startOffsetValue} {unitLabel[t.startOffsetUnit]} after confirmation, then every {t.intervalValue} {unitLabel[t.intervalUnit]}
                  </TableCell>
                  <TableCell><StatusBadge status={activeStatusLabel[t.status]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Package details</CardTitle></CardHeader>
        <CardContent>
          <PackageForm
            pkg={{
              id: pkg.id, name: pkg.name, description: pkg.description, value: pkg.value.toFixed(2),
              status: pkg.status, eligibilityNotes: pkg.eligibilityNotes, remarks: pkg.remarks,
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}
