import { redirect } from "next/navigation";
import { resolveSecurityContext } from "@/lib/security-context";

export default async function RootPage() {
  const ctx = await resolveSecurityContext();
  redirect(ctx ? "/overview" : "/login");
}
