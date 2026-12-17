import { PageHeader } from "@/components/page";
import { requireAdmin } from "@/server/session";
import { MemberForm } from "../member-form";

export default async function NewMemberPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="Register member"
        description="The Membership ID is issued automatically when you save."
        back={{ href: "/members", label: "Members" }}
      />
      <MemberForm />
    </>
  );
}
