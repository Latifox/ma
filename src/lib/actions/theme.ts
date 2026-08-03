"use server";

import { cookies } from "next/headers";
import { THEME_COOKIE, isTheme } from "@/lib/theme";

export async function toggleThemeAction(): Promise<void> {
  const cookieStore = await cookies();
  const current = cookieStore.get(THEME_COOKIE)?.value;
  const next = isTheme(current) && current === "dark" ? "light" : "dark";
  cookieStore.set(THEME_COOKIE, next, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}
