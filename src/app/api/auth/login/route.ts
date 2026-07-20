import { z } from "zod";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/create-session";
import { setSessionCookie } from "@/lib/auth/cookies";
import { Problems } from "@/lib/api/problem";

const bodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});

// Phase 1 has no cross-workspace switcher yet (see User.defaultWorkspaceId
// comment in the schema) — login always scopes the new session to the
// caller's default workspace.
export async function POST(req: NextRequest): Promise<Response> {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Problems.validation(parsed.error.flatten().fieldErrors as Record<string, string[]>);
  }
  const { email, password } = parsed.data;

  // Deliberately identical error for "no such user" and "wrong password" so
  // the endpoint doesn't reveal which emails have accounts.
  const invalidCredentials = () => Problems.unauthenticated("Invalid email or password.");

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return invalidCredentials();

  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) return invalidCredentials();

  if (!user.defaultWorkspaceId) {
    return Problems.conflict("This account has no workspace to sign in to.");
  }

  const token = await createSession(user.id, user.defaultWorkspaceId);
  await setSessionCookie(token);

  return Response.json({
    user: { id: user.id, email: user.email, displayName: user.displayName },
  });
}
