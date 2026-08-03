import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { resolveSecurityContext } from "@/lib/security-context";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const ctx = await resolveSecurityContext();
  if (ctx) redirect("/overview");

  return (
    <div className="flex min-h-full flex-1 items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex items-center justify-center gap-2 text-lg font-semibold text-text-primary">
          <ShieldCheck size={24} className="text-brand-primary" aria-hidden />
          Maxpertise
        </div>
        {children}
      </div>
    </div>
  );
}
