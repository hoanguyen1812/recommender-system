"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

import { cn } from "@/lib/utils";
import { isActive, navigationFor } from "@/lib/navigation";
import { useRole } from "@/lib/user-data/role-store";
import { UI_COPY } from "@/content/ui";

interface NavListProps {
  pathname: string | null;
  onNavigate?: () => void;
}

function NavList({ pathname, onNavigate }: NavListProps) {
  const navigation = navigationFor(useRole());
  return (
    <nav aria-label={UI_COPY.navigation.main} className="flex flex-col gap-6">
      {navigation.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className="px-3 text-label tracking-wide text-muted-foreground uppercase">{group.label}</p>
          {group.items.map((item) => {
            const active = pathname !== null && isActive(item.href, pathname);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                data-touch-target
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-control font-medium transition-colors",
                  "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  active && "bg-sidebar-accent text-sidebar-accent-foreground",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function ActiveNavList({ onNavigate }: { onNavigate?: () => void }) {
  return <NavList pathname={usePathname()} onNavigate={onNavigate} />;
}

export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavList pathname={null} onNavigate={onNavigate} />}>
      <ActiveNavList onNavigate={onNavigate} />
    </Suspense>
  );
}
