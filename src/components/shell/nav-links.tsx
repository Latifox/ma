"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ShieldAlert, FileCode2, Plug } from "lucide-react";

export const NAV_ITEMS = [
  { href: "/overview", label: "Overview", Icon: LayoutDashboard },
  { href: "/incidents", label: "Incidents", Icon: ShieldAlert },
  { href: "/rules", label: "Detection rules", Icon: FileCode2 },
  { href: "/integrations", label: "Integrations", Icon: Plug },
] as const;

export function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1" aria-label="Primary">
      {NAV_ITEMS.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname?.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none ${
              active
                ? "bg-brand-primary/10 text-brand-primary"
                : "text-text-secondary hover:bg-surface-raised hover:text-text-primary"
            }`}
          >
            <Icon size={20} aria-hidden />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
