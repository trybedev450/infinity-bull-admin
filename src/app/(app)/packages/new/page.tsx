import { PageHeader } from "@/components/page";
import { requireAdmin } from "@/server/session";
import { PackageForm } from "../package-form";

export default async function NewPackagePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader title="New package" description="Add its schedule templates after saving." back={{ href: "/packages", label: "Packages" }} />
      <PackageForm />
    </>
  );
}
