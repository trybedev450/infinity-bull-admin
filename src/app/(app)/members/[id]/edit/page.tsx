import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/session";
import { MemberForm } from "../../member-form";

export default async function EditMemberPage({ params }: PageProps<"/members/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const m = await db.member.findUnique({
    where: { id },
    include: { referrer: { select: { id: true, fullName: true, membershipId: true } } },
  });
  if (!m) notFound();
  return (
    <>
      <PageHeader title={`Edit ${m.fullName}`} description={m.membershipId} back={{ href: `/members/${m.id}`, label: "Profile" }} />
      <MemberForm
        member={{
          id: m.id, membershipId: m.membershipId, fullName: m.fullName, state: m.state, country: m.country,
          walletAddress: m.walletAddress, walletName: m.walletName, status: m.status, remarks: m.remarks, referrer: m.referrer,
        }}
      />
    </>
  );
}
