"use client";

import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/** F25: on every public page, a way to report an error about it. */
export function ReportLink() {
  const t = useTranslations("footer");
  const path = usePathname();
  if (/^\/[a-z]{2}\/report(\/|$)/.test(path)) return null;
  return (
    <Link
      href={{ pathname: "/report", query: { page: path } }}
      className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
    >
      {t("report")}
    </Link>
  );
}
