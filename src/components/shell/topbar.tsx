import { LogOut } from "lucide-react";
import { MobileNav } from "@/components/shell/mobile-nav";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { logoutAction } from "@/lib/actions/logout";
import type { Theme } from "@/lib/theme";

export function Topbar({
  theme,
  workspaceName,
  userDisplayName,
  roleName,
}: {
  theme: Theme;
  workspaceName: string;
  userDisplayName: string;
  roleName: string;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-border-default bg-surface px-4 py-3 md:px-6">
      <div className="flex items-center gap-3">
        <MobileNav />
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-semibold text-text-primary">{workspaceName}</span>
          <span className="text-xs text-text-secondary">{userDisplayName} &middot; {roleName}</span>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <ThemeToggle theme={theme} />
        <form action={logoutAction}>
          <button
            type="submit"
            aria-label="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-md text-text-secondary hover:bg-surface-raised hover:text-text-primary"
          >
            <LogOut size={18} aria-hidden />
          </button>
        </form>
      </div>
    </header>
  );
}
