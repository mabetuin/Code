import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  return (
    <main
      id="contenu"
      tabIndex={-1}
      className="mx-auto w-full max-w-3xl px-5 pt-10 pb-16 sm:pt-16"
    >
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <p className="mt-4 text-lg text-muted">{t("body")}</p>
      <p className="mt-10">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-lg bg-accent px-4 font-medium text-on-accent"
        >
          {t("home")}
        </Link>
      </p>
    </main>
  );
}
