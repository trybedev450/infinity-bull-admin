import { PageHeader } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { requireAdmin } from "@/server/session";
import { getSettings } from "@/server/settings";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  await requireAdmin();
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Settings" description="Package values and schedules are configured on the Packages screen." />
      <Card>
        <CardContent>
          <SettingsForm {...settings} />
        </CardContent>
      </Card>
    </>
  );
}
