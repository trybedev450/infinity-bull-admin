import { Suspense } from "react";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 p-6">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="text-xl font-semibold tracking-tight">Infinity Bull</div>
          <div className="text-sm text-muted-foreground">Admin</div>
        </div>
        <Suspense>{children}</Suspense>
      </div>
    </main>
  );
}
