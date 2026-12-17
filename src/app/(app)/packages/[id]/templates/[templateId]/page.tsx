import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { db } from "@/lib/db";
import { today, toDateString } from "@/lib/dates";
import { requireAdmin } from "@/server/session";
import { TemplateForm } from "../../../template-form";

export default async function EditTemplatePage({ params }: PageProps<"/packages/[id]/templates/[templateId]">) {
  await requireAdmin();
  const { id, templateId } = await params;
  const t = await db.scheduleTemplate.findFirst({ where: { id: templateId, packageId: id }, include: { package: true } });
  if (!t) notFound();
  return (
    <>
      <PageHeader
        title={t.name}
        description={`${t.package.name} · Level ${t.level}. Changes apply to future confirmations only.`}
        back={{ href: `/packages/${id}`, label: t.package.name }}
      />
      <TemplateForm
        packageId={id}
        today={toDateString(today())}
        template={{
          id: t.id, level: t.level, name: t.name, entryAmount: t.entryAmount.toFixed(2),
          startOffsetValue: t.startOffsetValue, startOffsetUnit: t.startOffsetUnit, intervalValue: t.intervalValue,
          intervalUnit: t.intervalUnit, totalEntries: t.totalEntries, status: t.status,
          eligibilityNotes: t.eligibilityNotes, remarks: t.remarks,
        }}
      />
    </>
  );
}
