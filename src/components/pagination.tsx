import Link from "next/link";
import { Button } from "@/components/ui/button";

export const PAGE_SIZE = 25;

/** Prev/next links that keep the current filters in the URL. */
export function Pagination({ page, total, basePath, params }: {
  page: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => !!e[1]));
    if (p > 1) sp.set("page", String(p));
    else sp.delete("page");
    const s = sp.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
      <span>{total.toLocaleString()} {total === 1 ? "record" : "records"}</span>
      <div className="flex items-center gap-2">
        <span>Page {page} of {pages}</span>
        <Button variant="outline" size="sm" asChild disabled={page <= 1}>
          {page > 1 ? <Link href={href(page - 1)}>Previous</Link> : <span aria-disabled>Previous</span>}
        </Button>
        <Button variant="outline" size="sm" asChild disabled={page >= pages}>
          {page < pages ? <Link href={href(page + 1)}>Next</Link> : <span aria-disabled>Next</span>}
        </Button>
      </div>
    </div>
  );
}

/** Reads a string search param. */
export function param(sp: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = sp[key];
  return typeof v === "string" && v.trim() !== "" ? v.trim() : undefined;
}

export function pageParam(sp: Record<string, string | string[] | undefined>): number {
  const n = Number(param(sp, "page") ?? 1);
  return Number.isInteger(n) && n > 0 ? n : 1;
}
