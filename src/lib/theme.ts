export const THEME_COOKIE = "mx_theme";
export type Theme = "dark" | "light";

export function isTheme(value: string | undefined): value is Theme {
  return value === "dark" || value === "light";
}
