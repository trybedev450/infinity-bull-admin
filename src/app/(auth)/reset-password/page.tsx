import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ResetForm } from "./reset-form";

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose a new password</CardTitle>
      </CardHeader>
      <CardContent>
        {token && !sp.error ? (
          <ResetForm token={token} />
        ) : (
          <p className="text-sm">
            This reset link is invalid or has expired.{" "}
            <Link href="/forgot-password" className="underline">Request a new one</Link>.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
