import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { Nav, NavLinks } from "@/components/nav";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/server/session";
import { signOut } from "../(auth)/actions";

async function CurrentAdmin() {
  const admin = await requireAdmin();
  return (
    <div className="flex items-center justify-between gap-2 border-t pt-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">{admin.name}</div>
        <div className="truncate text-xs text-muted-foreground">{admin.email}</div>
      </div>
      <form action={signOut}>
        <Button variant="ghost" size="icon-sm" title="Sign out" aria-label="Sign out">
          <LogOut />
        </Button>
      </form>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col gap-6 border-r bg-muted/30 p-3">
        <div className="px-2.5 pt-2">
          <div className="font-semibold tracking-tight">Infinity Bull</div>
          <div className="text-xs text-muted-foreground">Admin</div>
        </div>
        <div className="flex-1">
          <Suspense fallback={<NavLinks pathname="" />}>
            <Nav />
          </Suspense>
        </div>
        <Suspense fallback={<div className="h-12" />}>
          <CurrentAdmin />
        </Suspense>
      </aside>
      <main className="min-w-0 flex-1 px-8 py-8">
        <div className="mx-auto max-w-6xl">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>{children}</Suspense>
        </div>
      </main>
    </div>
  );
}
