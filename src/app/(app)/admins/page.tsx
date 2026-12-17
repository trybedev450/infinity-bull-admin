import { PageHeader } from "@/components/page";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { requireAdmin } from "@/server/session";
import { sendAdminReset, toggleAdmin } from "./actions";
import { AddAdminForm } from "./add-admin-form";

export default async function AdminsPage() {
  const me = await requireAdmin();
  const admins = await db.user.findMany({ orderBy: { createdAt: "asc" } });
  return (
    <>
      <PageHeader title="Admin Users" description="Every admin has full access. Deactivated admins cannot sign in." />
      <Card className="mb-6">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last sign-in</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {admins.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.name}{a.id === me.id && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</TableCell>
                  <TableCell>{a.email}</TableCell>
                  <TableCell><StatusBadge status={a.isActive ? "Active" : "Inactive"} /></TableCell>
                  <TableCell>{formatDateTime(a.lastLoginAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <form action={sendAdminReset}>
                        <input type="hidden" name="id" value={a.id} />
                        <Button variant="outline" size="sm">Send password reset</Button>
                      </form>
                      {a.id !== me.id && (
                        <form action={toggleAdmin}>
                          <input type="hidden" name="id" value={a.id} />
                          <input type="hidden" name="active" value={String(!a.isActive)} />
                          <Button variant={a.isActive ? "destructive" : "outline"} size="sm">
                            {a.isActive ? "Deactivate" : "Reactivate"}
                          </Button>
                        </form>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Add admin</CardTitle>
        </CardHeader>
        <CardContent>
          <AddAdminForm />
        </CardContent>
      </Card>
    </>
  );
}
