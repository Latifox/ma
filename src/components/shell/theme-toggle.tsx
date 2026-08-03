import { Moon, Sun } from "lucide-react";
import { toggleThemeAction } from "@/lib/actions/theme";
import type { Theme } from "@/lib/theme";

export function ThemeToggle({ theme }: { theme: Theme }) {
  return (
    <form action={toggleThemeAction}>
      <button
        type="submit"
        aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        className="flex h-9 w-9 items-center justify-center rounded-md text-text-secondary hover:bg-surface-raised hover:text-text-primary"
      >
        {theme === "dark" ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
      </button>
    </form>
  );
}
