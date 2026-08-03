import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { resolveSecurityContext } from "@/lib/security-context";
import { prisma, withTenant } from "@/lib/db";
import { SYSTEM_ROLES } from "@/lib/permissions";
import { THEME_COOKIE, isTheme } from "@/lib/theme";
import { Sidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await resolveSecurityContext();
  if (!ctx) redirect("/login");

  const [workspace, user, cookieStore] = await Promise.all([
    withTenant(ctx.tenantId, (db) => db.workspace.findUnique({ where: { id: ctx.workspaceId } })),
    prisma.user.findUnique({ where: { id: ctx.userId } }),
    cookies(),
  ]);
  if (!workspace || !user) redirect("/login");

  const themeCookie = cookieStore.get(THEME_COOKIE)?.value;
  const theme = isTheme(themeCookie) ? themeCookie : "dark";
  const roleName = SYSTEM_ROLES[ctx.role.key]?.name ?? ctx.role.key;

  return (
    <div className="flex min-h-full flex-1">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          theme={theme}
          workspaceName={workspace.name}
          userDisplayName={user.displayName}
          roleName={roleName}
        />
        <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
      </div>
    </div>
  );
}
