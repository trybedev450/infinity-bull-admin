import { PageHeader } from "@/components/page";
import { param } from "@/components/pagination";
import { db } from "@/lib/db";
import { today, toDateString } from "@/lib/dates";
import { requireAdmin } from "@/server/session";
import { PurchaseForm } from "./purchase-form";

export default async function NewPurchasePage({ searchParams }: PageProps<"/purchases/new">) {
  await requireAdmin();
  const memberId = param(await searchParams, "memberId");
  const [member, packages] = await Promise.all([
    memberId ? db.member.findUnique({ where: { id: memberId }, select: { id: true, fullName: true, membershipId: true } }) : null,
    db.package.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      include: { templates: { where: { level: 1, status: "ACTIVE" }, select: { id: true } } },
    }),
  ]);
  return (
    <>
      <PageHeader
        title="Record purchase"
        description="Each purchase is tracked on its own. A member can hold any number of purchases."
        back={member ? { href: `/members/${member.id}`, label: member.fullName } : { href: "/purchases", label: "Package Purchases" }}
      />
      <PurchaseForm
        member={member}
        today={toDateString(today())}
        packages={packages.map((p) => ({ id: p.id, name: p.name, value: p.value.toFixed(2), hasSchedule: p.templates.length > 0 }))}
      />
    </>
  );
}
