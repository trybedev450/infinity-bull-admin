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
import { memberStatusLabel } from "@/lib/labels";
import { requireAdmin } from "@/server/session";

export default async function MembersPage({ searchParams }: PageProps<"/members">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q");
  const status = param(sp, "status");
  const country = param(sp, "country");
  const page = pageParam(sp);

  const where: Prisma.MemberWhereInput = {
    ...(q && {
      OR: [
        { fullName: { contains: q, mode: "insensitive" } },
        { membershipId: { contains: q, mode: "insensitive" } },
      ],
    }),
    ...(status && status in memberStatusLabel && { status: status as keyof typeof memberStatusLabel }),
    ...(country && { country: { equals: country, mode: "insensitive" } }),
  };
  const [members, total, countries] = await Promise.all([
    db.member.findMany({
      where,
      orderBy: [{ idYear: "desc" }, { idSeq: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { referrer: { select: { fullName: true, membershipId: true } }, _count: { select: { purchases: true } } },
    }),
    db.member.count({ where }),
    db.member.findMany({ distinct: ["country"], select: { country: true }, orderBy: { country: "asc" } }),
  ]);

  return (
    <>
      <PageHeader
        title="Members"
        actions={
          <Button asChild>
            <Link href="/members/new"><Plus /> Register member</Link>
          </Button>
        }
      />
      <FilterBar action="/members">
        <Input name="q" defaultValue={q} placeholder="Name or Membership ID" className="w-64" />
        <NativeSelect name="status" defaultValue={status ?? ""} className="w-40">
          <option value="">All statuses</option>
          {Object.entries(memberStatusLabel).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </NativeSelect>
        <NativeSelect name="country" defaultValue={country ?? ""} className="w-44">
          <option value="">All countries</option>
          {countries.map((c) => <option key={c.country} value={c.country}>{c.country}</option>)}
        </NativeSelect>
      </FilterBar>
      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Membership ID</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Location</TableHead>
                <TableHead>Referred by</TableHead>
                <TableHead className="text-right">Purchases</TableHead>
                <TableHead>Registered</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.length === 0 && <EmptyRow colSpan={7}>No members match these filters.</EmptyRow>}
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-mono text-xs">
                    <Link href={`/members/${m.id}`} className="hover:underline">{m.membershipId}</Link>
                  </TableCell>
                  <TableCell className="font-medium">
                    <Link href={`/members/${m.id}`} className="hover:underline">{m.fullName}</Link>
                  </TableCell>
                  <TableCell>{m.state}, {m.country}</TableCell>
                  <TableCell className="text-muted-foreground">{m.referrer ? `${m.referrer.fullName} · ${m.referrer.membershipId}` : "—"}</TableCell>
                  <TableCell className="text-right">{m._count.purchases}</TableCell>
                  <TableCell>{formatDate(m.registeredAt)}</TableCell>
                  <TableCell><StatusBadge status={memberStatusLabel[m.status]} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Pagination page={page} total={total} basePath="/members" params={{ q, status, country }} />
    </>
  );
}
