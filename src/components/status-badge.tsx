import { cn } from "@/lib/utils";

// One colour per meaning, used everywhere a status appears (PRD §18.5 "consistent status indicators").
const tones: Record<string, string> = {
  // good
  Active: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Confirmed: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  Paid: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  // attention
  Due: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  "Pending Confirmation": "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  "On Hold": "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  // problem
  Overdue: "bg-red-500/10 text-red-700 dark:text-red-400",
  Suspended: "bg-red-500/10 text-red-700 dark:text-red-400",
  // neutral
  Upcoming: "bg-sky-500/10 text-sky-700 dark:text-sky-400",
  Draft: "bg-violet-500/10 text-violet-700 dark:text-violet-400",
  Inactive: "bg-muted text-muted-foreground",
  Cancelled: "bg-muted text-muted-foreground line-through",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap", tones[status] ?? "bg-muted text-muted-foreground", className)}>
      {status}
    </span>
  );
}
