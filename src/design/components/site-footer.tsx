import { getTranslations } from "next-intl/server";
import { ThemeSwitcher } from "@/design/components/theme-switcher";
import type { Theme } from "@/design/theme";
import { ReportLink } from "@/domains/editorial/ui/report-link";

export async function SiteFooter({ theme }: { theme: Theme }) {
  const t = await getTranslations("footer");
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-3xl flex-col gap-6 px-5 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex max-w-prose flex-col gap-2">
          <p className="text-sm text-muted">{t("disclaimer")}</p>
          <ReportLink />
        </div>
        <ThemeSwitcher current={theme} />
      </div>
    </footer>
  );
}
