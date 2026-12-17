import Link from "next/link";
import { Button } from "@/components/ui/button";

/** A GET form: filters live in the URL, so they survive reloads and can be bookmarked. */
export function FilterBar({ action, children }: { action: string; children: React.ReactNode }) {
  return (
    <form action={action} className="mb-4 flex flex-wrap items-end gap-3">
      {children}
      <Button type="submit" variant="secondary">Apply</Button>
      <Button variant="ghost" asChild>
        <Link href={action}>Clear</Link>
      </Button>
    </form>
  );
}
