import { prisma } from "@/lib/db";
import { generateSessionToken, hashSessionToken, SESSION_TTL_MS } from "@/lib/auth/session";

/** Creates a Session row and returns the raw token to set as the cookie. */
export async function createSession(userId: string, workspaceId: string): Promise<string> {
  const token = generateSessionToken();
  await prisma.session.create({
    data: {
      userId,
      workspaceId,
      tokenHash: hashSessionToken(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return token;
}
