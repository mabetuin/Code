import { getTranslations } from "next-intl/server";
import { getEnv } from "@/env";

/** Visible everywhere outside production: nothing here is validated yet. */
export async function DemoBanner() {
  if (getEnv().APP_ENV === "production") return null;
  const t = await getTranslations("banner");
  return (
    <p
      data-testid="demo-banner"
      className="bg-warn-bg px-4 py-2 text-center text-sm font-medium text-warn-fg"
    >
      {t("demo")}
    </p>
  );
}
