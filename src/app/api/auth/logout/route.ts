import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hashSessionToken, SESSION_COOKIE } from "@/lib/auth/session";
import { clearSessionCookie } from "@/lib/auth/cookies";

export async function POST(): Promise<Response> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;

  if (token) {
    const tokenHash = hashSessionToken(token);
    await prisma.session.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  await clearSessionCookie();
  return new Response(null, { status: 204 });
}
