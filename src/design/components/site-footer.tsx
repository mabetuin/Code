import { getTranslations } from "next-intl/server";
import { ThemeSwitcher } from "@/design/components/theme-switcher";
import type { Theme } from "@/design/theme";

export async function SiteFooter({ theme }: { theme: Theme }) {
  const t = await getTranslations("footer");
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-prose text-sm text-muted">{t("disclaimer")}</p>
        <ThemeSwitcher current={theme} />
      </div>
    </footer>
  );
}
