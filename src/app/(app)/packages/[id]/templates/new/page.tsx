import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { db } from "@/lib/db";
import { today, toDateString } from "@/lib/dates";
import { requireAdmin } from "@/server/session";
import { TemplateForm } from "../../../template-form";

export default async function NewTemplatePage({ params }: PageProps<"/packages/[id]/templates/new">) {
  await requireAdmin();
  const { id } = await params;
  const pkg = await db.package.findUnique({ where: { id } });
  if (!pkg) notFound();
  return (
    <>
      <PageHeader title="New schedule template" description={pkg.name} back={{ href: `/packages/${pkg.id}`, label: pkg.name }} />
      <TemplateForm packageId={pkg.id} today={toDateString(today())} />
    </>
  );
}
