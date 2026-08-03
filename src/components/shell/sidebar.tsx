import { ShieldCheck } from "lucide-react";
import { NavLinks } from "@/components/shell/nav-links";

export function Sidebar() {
  return (
    <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-border-default bg-surface p-4 md:flex">
      <div className="flex items-center gap-2 px-2 pt-2 text-sm font-semibold text-text-primary">
        <ShieldCheck size={20} className="text-brand-primary" aria-hidden />
        Maxpertise
      </div>
      <NavLinks />
    </aside>
  );
}
