import { getTranslations } from "next-intl/server";
import { setTheme } from "@/design/theme-actions";
import { THEMES, type Theme } from "@/design/theme";

/** Works without JavaScript: a plain form posting to a server action. */
export async function ThemeSwitcher({ current }: { current: Theme }) {
  const t = await getTranslations("theme");
  return (
    <form action={setTheme} className="flex flex-wrap items-center gap-2">
      <span id="theme-label" className="text-sm text-muted">
        {t("label")}
      </span>
      <div role="group" aria-labelledby="theme-label" className="flex gap-1">
        {THEMES.map((theme) => (
          <button
            key={theme}
            type="submit"
            name="theme"
            value={theme}
            aria-pressed={current === theme}
            className="min-h-11 min-w-11 rounded-lg border border-line px-3 text-sm hover:bg-surface aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent"
          >
            {t(theme)}
          </button>
        ))}
      </div>
    </form>
  );
}
