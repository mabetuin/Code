"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { primaryButton } from "@/design/components/page";
import type { ClientScene } from "./load-scenes";
import { ScenePlayer, type SceneMode } from "./scene-player";

/** F33: seconds to decide in challenge mode (a game setting, not a rule). */
export const CHALLENGE_SECONDS = 10;

/** Mode choice and scene list; the player opens full screen. */
export function ScenesHome({
  scenes,
  country,
  examSeconds,
  demo,
}: {
  scenes: readonly ClientScene[];
  country: string;
  examSeconds: number | null;
  demo: boolean;
}) {
  const t = useTranslations("scenes");
  const [mode, setMode] = useState<SceneMode>("discovery");
  const [text, setText] = useState(false);
  const [playing, setPlaying] = useState<readonly ClientScene[] | null>(null);

  if (scenes.length === 0) {
    return (
      <p role="status" className="rounded-xl bg-surface p-6 text-lg">
        {t("empty")}
      </p>
    );
  }

  const modes: { id: SceneMode; label: string; hint: string }[] = [
    {
      id: "discovery",
      label: t("modeDiscovery"),
      hint: t("modeDiscoveryHint"),
    },
    {
      id: "challenge",
      label: t("modeChallenge"),
      hint: t("modeChallengeHint", { seconds: CHALLENGE_SECONDS }),
    },
    {
      id: "exam",
      label: t("modeExam"),
      hint:
        examSeconds === null
          ? t("modeExamHintNoTime")
          : t("modeExamHint", { seconds: examSeconds }),
    },
  ];

  return (
    <div>
      <fieldset>
        <legend className="text-xl font-semibold">{t("modeLabel")}</legend>
        <div className="mt-3 divide-y divide-line border-y border-line">
          {modes.map((m) => (
            <label
              key={m.id}
              className="flex min-h-14 cursor-pointer items-start gap-3 px-2 py-3 hover:bg-surface"
            >
              <input
                type="radio"
                name="mode"
                value={m.id}
                checked={mode === m.id}
                onChange={() => setMode(m.id)}
                className="mt-1 size-5 shrink-0 accent-[var(--accent)]"
              />
              <span>
                <span className="block text-lg font-medium">{m.label}</span>
                <span className="block text-muted">{m.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="mt-6 flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={text}
          onChange={(e) => setText(e.target.checked)}
          className="size-5 shrink-0 accent-[var(--accent)]"
        />
        <span>{t("textVersionChoice")}</span>
      </label>

      <p className="mt-6">
        <button
          type="button"
          className={primaryButton}
          onClick={() => setPlaying(scenes)}
        >
          {t("start", { count: scenes.length })}
        </button>
      </p>

      <h2 className="mt-12 text-xl font-semibold">{t("listTitle")}</h2>
      <ul className="mt-4 divide-y divide-line border-y border-line">
        {scenes.map((s) => (
          <li key={s.id}>
            {mode === "exam" ? (
              <p
                className="flex min-h-14 items-center px-2 py-3 text-lg"
                lang={s.locale}
              >
                {s.title}
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setPlaying([s])}
                className="flex min-h-14 w-full flex-col justify-center px-2 py-3 text-left hover:bg-surface"
              >
                <span lang={s.locale} className="text-lg font-medium">
                  {s.title}
                </span>
                <span className="text-muted">{t("playOne")}</span>
              </button>
            )}
          </li>
        ))}
      </ul>

      {playing && (
        <ScenePlayer
          scenes={playing}
          mode={mode}
          country={country}
          decisionSeconds={
            mode === "challenge" ? CHALLENGE_SECONDS : examSeconds
          }
          startInText={text}
          demo={demo}
          onExit={() => setPlaying(null)}
        />
      )}
    </div>
  );
}
