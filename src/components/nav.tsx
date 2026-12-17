"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarClock, LayoutDashboard, Package, Settings, ShoppingBag, UserCog, Users } from "lucide-react";
import { cn } from "@/lib/utils";

// Phase 1 navigation (PRD §4). Referral Network, Achievements, Bonus Tracking, Cards,
// Reports and Audit Logs are added in Phases 2 and 3.
const items = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/members", label: "Members", icon: Users },
  { href: "/packages", label: "Packages", icon: Package },
  { href: "/purchases", label: "Package Purchases", icon: ShoppingBag },
  { href: "/schedule", label: "Schedule Tracking", icon: CalendarClock },
  { href: "/settings", label: "Settings", icon: Settings },
  { href: "/admins", label: "Admin Users", icon: UserCog },
];

export function Nav() {
  return <NavLinks pathname={usePathname()} />;
}

export function NavLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="grid gap-0.5">
      {items.map(({ href, label, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              active && "bg-muted font-medium text-foreground",
            )}
          >
            <Icon className="size-4" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
