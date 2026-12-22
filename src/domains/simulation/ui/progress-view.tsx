"use client";

import { useTranslations } from "next-intl";
import { THEMES, type Theme } from "@/domains/contenus/domain/themes";
import { Link } from "@/i18n/navigation";
import {
  MASTERY_THRESHOLD,
  badges,
  levelOf,
  mapStages,
  masteryByTheme,
  points,
} from "../domain/progress";
import {
  READY_EXAMS,
  readiness,
} from "@/domains/entrainement/domain/readiness";
import {
  setPref,
  useExams,
  usePrefs,
  useProgress,
  type Prefs,
} from "./progress-store";

/** F31, F32: theme map, points, level, badges and independent switches. */
export function ProgressView({ country }: { country: string }) {
  const t = useTranslations("progress");
  const tt = useTranslations("themes");
  const entries = useProgress(country);
  const prefs = usePrefs();
  const exams = useExams(country);
  const mastery = masteryByTheme(entries);
  const stages = mapStages(THEMES, mastery);
  const total = points(entries);
  const level = levelOf(total);
  const earned = badges(entries, mastery);
  const percent = Math.round(MASTERY_THRESHOLD * 100);

  const switches: { name: Exclude<keyof Prefs, "at">; label: string }[] = [
    { name: "game", label: t("settingGame") },
    { name: "sounds", label: t("settingSounds") },
    { name: "animations", label: t("settingAnimations") },
  ];

  const ready = readiness(THEMES, mastery, exams);

  return (
    <div>
      <section
        aria-labelledby="readiness"
        className="mb-10 rounded-xl border border-line p-5"
      >
        <h2 id="readiness" className="text-xl font-semibold">
          {t("readinessTitle")}
        </h2>
        <p className="mt-2 text-4xl font-semibold tabular-nums">
          {t("readinessPercent", { percent: ready.percent })}
        </p>
        <p className="mt-1 text-lg">
          {ready.ready ? t("readinessReady") : t("readinessNotYet")}
        </p>
        <ul className="mt-3 text-muted">
          <li>
            {t("readinessThemes", {
              count: ready.themesMastered,
              total: ready.themesTotal,
            })}
          </li>
          <li>
            {t("readinessExams", {
              count: ready.examsPassed,
              needed: READY_EXAMS,
            })}
          </li>
        </ul>
        <h3 className="mt-4 font-semibold">{t("readinessMethodTitle")}</h3>
        <p className="mt-1 text-sm text-muted">
          {t("readinessMethod", { percent, exams: READY_EXAMS })}
        </p>
      </section>

      {prefs.game ? (
        <section aria-labelledby="level" className="rounded-xl bg-surface p-5">
          <h2 id="level" className="text-2xl font-semibold">
            {t("level", { level: level.level })}
          </h2>
          <p className="mt-1 text-lg">{t("points", { count: total })}</p>
          <div
            role="progressbar"
            aria-label={t("nextLevel", { into: level.into, next: level.next })}
            aria-valuemin={0}
            aria-valuemax={level.next}
            aria-valuenow={level.into}
            className="mt-3 h-2 overflow-hidden rounded-full bg-line"
          >
            <div
              className={`h-full bg-accent ${prefs.animations ? "motion-safe:transition-[width] motion-safe:duration-500" : ""}`}
              style={{ width: `${(level.into / level.next) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-muted">
            {t("nextLevel", { into: level.into, next: level.next })}
          </p>
          <p className="mt-3 text-sm text-muted">{t("howPoints")}</p>
        </section>
      ) : (
        <p className="rounded-xl bg-surface p-5">{t("gameOff")}</p>
      )}

      <section aria-labelledby="map" className="mt-10">
        <h2 id="map" className="text-xl font-semibold">
          {prefs.game ? t("mapTitle") : t("masteryTitle")}
        </h2>
        {prefs.game && (
          <p className="mt-1 text-muted">{t("mapRule", { percent })}</p>
        )}
        <ol className="mt-4 divide-y divide-line border-y border-line">
          {stages.map((s, i) => {
            const state = prefs.game ? s.state : null;
            const value =
              s.mastery.ratio === null
                ? t("masteryUnknown", { count: s.mastery.answered })
                : t("masteryValue", {
                    percent: Math.round(s.mastery.ratio * 100),
                    count: s.mastery.answered,
                  });
            return (
              <li
                key={s.theme}
                className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-2 py-3"
              >
                <span>
                  <span className="block text-lg font-medium">
                    {prefs.game && (
                      <span className="mr-2 text-muted tabular-nums">
                        {i + 1}.
                      </span>
                    )}
                    {tt(s.theme as Theme)}
                  </span>
                  <span className="block text-muted">
                    {state && `${t(`stage_${state}`)} · `}
                    {value}
                  </span>
                </span>
                {state !== "locked" && (
                  <Link
                    href={`/${country}/practice/${s.theme}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 underline underline-offset-4"
                  >
                    {t("practiceStage")}
                    <span className="sr-only"> – {tt(s.theme as Theme)}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {prefs.game && (
        <section aria-labelledby="badges" className="mt-10">
          <h2 id="badges" className="text-xl font-semibold">
            {t("badgesTitle")}
          </h2>
          {earned.length === 0 ? (
            <p className="mt-2 text-muted">{t("noBadges")}</p>
          ) : (
            <ul className="mt-3 list-disc pl-6">
              {earned.map((b) => {
                const [kind, value] = b.split(":") as [string, string];
                return (
                  <li key={b} className="py-1">
                    {kind === "theme"
                      ? t("badgeTheme", {
                          theme: tt(value as Theme),
                        })
                      : t("badgeDays", { count: Number(value) })}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="settings" className="mt-10">
        <h2 id="settings" className="text-xl font-semibold">
          {t("settingsTitle")}
        </h2>
        <ul className="mt-3">
          {switches.map((s) => (
            <li key={s.name}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  role="switch"
                  checked={prefs[s.name]}
                  onChange={(e) => setPref(s.name, e.target.checked)}
                  className="size-5 shrink-0 accent-[var(--accent)]"
                />
                <span>{s.label}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">{t("settingsNote")}</p>
      </section>
    </div>
  );
}
