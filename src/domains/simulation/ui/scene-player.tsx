"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { PILOT_TIME_ZONE, isoDateIn } from "@/domains/regles/domain/dates";
import {
  sceneManifestSchema,
  type SceneClip,
  type SceneManifest,
} from "../domain/manifest";
import { points as pointsOf } from "../domain/progress";
import type { ClientScene } from "./load-scenes";
import { recordProgress, usePrefs, useProgress } from "./progress-store";
import { cues } from "./sounds";

export type SceneMode = "discovery" | "challenge" | "exam";

type Phase = "approach" | "decide" | "consequence" | "explain" | "replay";
type Answer = { choiceId: string | null; correct: boolean };

const panelButton =
  "inline-flex min-h-12 items-center rounded-lg px-4 text-left font-medium";

/**
 * F28–F30, F33: plays a scene series full screen. Approach, stop at the
 * decision, consequence, rule, then a slow-motion or other-angle review.
 * Keyboard (1–4, Escape), touch (large buttons) and a text version with
 * speech synthesis. Exam mode: no correction, sound or point before the end.
 */
export function ScenePlayer({
  scenes,
  mode,
  country,
  decisionSeconds,
  startInText,
  demo,
  onExit,
}: {
  scenes: readonly ClientScene[];
  mode: SceneMode;
  country: string;
  decisionSeconds: number | null;
  startInText: boolean;
  demo: boolean;
  onExit: () => void;
}) {
  const t = useTranslations("scenes");
  const prefs = usePrefs();
  const progress = useProgress(country);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>(
    startInText ? "decide" : "approach",
  );
  const [textMode, setTextMode] = useState(startInText);
  const [manifests, setManifests] = useState<
    Record<string, SceneManifest | "missing">
  >({});
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  /** Clip on screen; it stays, frozen on its last frame, during the explanation. */
  const [shown, setShown] = useState<
    "approach" | "consequence" | "slow" | "alt"
  >("approach");
  const [run, setRun] = useState(0);
  const play = (clip: "consequence" | "slow" | "alt") => {
    setShown(clip);
    setRun((r) => r + 1);
  };
  const [elapsed, setElapsed] = useState(0);
  const [gained, setGained] = useState(0);
  const [done, setDone] = useState(false);
  const firstChoice = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);

  const scene = scenes[index] as ClientScene;
  const manifest = manifests[scene.base];
  const video = !textMode && manifest !== undefined && manifest !== "missing";
  const answer = answers[scene.id];
  const playGame = prefs.game && mode !== "exam";
  const playSounds = prefs.sounds && mode !== "exam";
  const timed = mode !== "discovery" && decisionSeconds !== null;

  // Manifests of the rendered files (public/scenes/…/manifest.json).
  useEffect(() => {
    let cancelled = false;
    for (const s of scenes) {
      fetch(`${s.base}/manifest.json`)
        .then((r) =>
          r.ok ? r.json() : Promise.reject(new Error(String(r.status))),
        )
        .then((json: unknown) => sceneManifestSchema.parse(json))
        .then(
          (m) => !cancelled && setManifests((all) => ({ ...all, [s.base]: m })),
          () =>
            !cancelled &&
            setManifests((all) => ({ ...all, [s.base]: "missing" })),
        );
    }
    return () => {
      cancelled = true;
    };
  }, [scenes]);

  // No scrolling of the page behind the scene.
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
      window.speechSynthesis?.cancel();
    };
  }, []);

  const decide = phase === "decide" && !done;

  const choose = (choiceId: string | null) => {
    const choice = scene.choices.find((c) => c.id === choiceId);
    const correct = choice?.correct ?? false;
    setAnswers((a) => ({ ...a, [scene.id]: { choiceId, correct } }));
    const entry = { id: scene.id, theme: scene.theme, correct };
    const before = pointsOf(progress);
    const date = isoDateIn(PILOT_TIME_ZONE, new Date());
    const after = pointsOf([
      ...progress,
      { itemId: scene.id, theme: scene.theme, correct, date, source: "scene" },
    ]);
    recordProgress(country, mode === "exam" ? "exam" : "scene", [entry]);
    setGained(mode === "exam" ? 0 : Math.max(0, after - before));
    window.speechSynthesis?.cancel();
    if (playSounds) (correct ? cues.right : cues.wrong)();
    if (mode === "exam") {
      next();
      return;
    }
    if (video && choiceId) {
      play("consequence");
      setPhase("consequence");
    } else setPhase("explain");
  };

  const next = () => {
    window.speechSynthesis?.cancel();
    if (index + 1 >= scenes.length) {
      setDone(true);
      return;
    }
    setIndex(index + 1);
    setElapsed(0);
    setShown("approach");
    setPhase(textMode ? "decide" : "approach");
  };

  // Latest handlers, for the timer callback.
  const latest = useRef({ choose, playSounds });
  useEffect(() => {
    latest.current = { choose, playSounds };
  });

  // Decision timer (challenge and exam modes): no answer when time is up.
  useEffect(() => {
    if (!decide || !timed || decisionSeconds === null) return;
    let spent = 0;
    const id = window.setInterval(() => {
      spent += 0.25;
      setElapsed(spent);
      const left = decisionSeconds - spent;
      if (left <= 0) {
        window.clearInterval(id);
        latest.current.choose(null);
      } else if (
        left <= 3 &&
        Number.isInteger(left) &&
        latest.current.playSounds
      ) {
        cues.tick();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [decide, timed, decisionSeconds, index]);
  const remaining = timed
    ? Math.max(0, Math.ceil((decisionSeconds ?? 0) - elapsed))
    : null;

  // Focus the first choice at the decision, the panel afterwards.
  useEffect(() => {
    if (decide) firstChoice.current?.focus();
    else if (phase === "explain" || done) panel.current?.focus();
  }, [decide, phase, done, index]);

  // Keyboard: 1–4 choose, Escape leaves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onExit();
        return;
      }
      if (!decide) return;
      const n = Number(e.key);
      const choice = Number.isInteger(n) ? scene.choices[n - 1] : undefined;
      if (choice) {
        e.preventDefault();
        choose(choice.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const clip: SceneClip | null = (() => {
    if (!video) return null;
    if (shown === "approach") return manifest.approach;
    const id = answer?.choiceId ?? scene.choices.find((c) => c.correct)?.id;
    const clips = id ? manifest.choices[id] : undefined;
    if (!clips) return null;
    return shown === "alt" ? clips.alt : clips.consequence;
  })();
  const rate = shown === "slow" ? 0.5 : 1;

  const onEnded = () => {
    if (phase === "approach") {
      setElapsed(0);
      setPhase("decide");
    } else if (phase === "consequence" || phase === "replay")
      setPhase("explain");
  };

  const listen = () => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const parts = [
      scene.situation,
      scene.question,
      ...scene.choices.map((c, i) => `${i + 1}. ${c.text}`),
    ];
    for (const part of parts) {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = scene.locale;
      synth.speak(u);
    }
  };

  const rightChoice = scene.choices.find((c) => c.correct);
  const chosen = scene.choices.find((c) => c.id === answer?.choiceId);
  const total = scenes.length;
  const correctCount = scenes.filter((s) => answers[s.id]?.correct).length;
  const transition = prefs.animations
    ? "motion-safe:transition-opacity motion-safe:duration-300"
    : "";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={scene.title}
      className={`fixed inset-0 z-50 flex flex-col ${textMode || done ? "bg-bg text-fg" : "bg-[#000] text-[#fff]"}`}
    >
      <div className="flex min-h-12 items-center justify-between gap-3 px-3 py-1 text-sm">
        <span>
          {done ? t("summaryTitle") : t("sceneOf", { n: index + 1, total })}
          {demo && <span className="ml-3 opacity-80">{t("demo")}</span>}
        </span>
        <span className="flex items-center gap-2">
          {remaining !== null && decide && (
            <span
              role="timer"
              aria-label={t("timeLeftLabel")}
              className="min-w-12 rounded-md bg-accent px-2 py-1 text-center font-semibold text-on-accent tabular-nums"
            >
              {t("seconds", { count: remaining })}
            </span>
          )}
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg px-3 underline-offset-4 hover:underline"
          >
            {t("quit")}
          </button>
        </span>
      </div>

      {done ? (
        <Summary
          scenes={scenes}
          answers={answers}
          correctCount={correctCount}
          panelRef={panel}
          onExit={onExit}
        />
      ) : (
        <>
          <div className="relative min-h-0 flex-1">
            {clip && manifest !== undefined && manifest !== "missing" ? (
              <video
                ref={player}
                key={`${scene.base}/${shown}/${run}`}
                className="h-full w-full object-contain"
                aria-label={t("videoLabel", { title: scene.title })}
                aria-describedby="scene-situation"
                poster={
                  shown === "approach"
                    ? `${scene.base}/${manifest.poster}`
                    : undefined
                }
                autoPlay
                muted
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  e.currentTarget.defaultPlaybackRate = rate;
                  e.currentTarget.playbackRate = rate;
                  // Decision reached before the video loaded: show its last frame.
                  if (phase === "decide" && shown === "approach") {
                    e.currentTarget.pause();
                    e.currentTarget.currentTime = e.currentTarget.duration;
                  }
                }}
                onEnded={onEnded}
              >
                <source src={`${scene.base}/${clip.webm}`} type="video/webm" />
                <source src={`${scene.base}/${clip.mp4}`} type="video/mp4" />
              </video>
            ) : !textMode && manifest === undefined ? (
              <p role="status" className="p-6">
                {t("loading")}
              </p>
            ) : null}
            {!textMode && manifest === "missing" && (
              <p role="status" className="absolute inset-x-0 top-0 p-4">
                {t("noVideo")}{" "}
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    setTextMode(true);
                    setPhase("decide");
                  }}
                >
                  {t("textVersion")}
                </button>
              </p>
            )}
            <p
              id="scene-situation"
              lang={scene.locale}
              className={
                textMode ? "mx-auto max-w-3xl px-5 pt-4 text-lg" : "sr-only"
              }
            >
              {scene.situation}
            </p>
          </div>

          <div
            ref={panel}
            tabIndex={-1}
            aria-live="polite"
            className={`max-h-[60vh] overflow-y-auto px-4 pt-3 pb-5 ${textMode ? "" : "bg-[rgb(0_0_0/0.85)]"} ${transition}`}
          >
            <div className="mx-auto max-w-3xl">
              {(phase === "approach" ||
                phase === "consequence" ||
                phase === "replay") && (
                <p className="flex flex-wrap items-center gap-3">
                  <span lang={scene.locale} className="font-semibold">
                    {scene.title}
                  </span>
                  {phase === "approach" && (
                    <button
                      type="button"
                      className="min-h-11 underline underline-offset-4"
                      onClick={() => {
                        // Show the decision frame: the end of the approach clip.
                        const v = player.current;
                        if (v) {
                          v.pause();
                          if (Number.isFinite(v.duration))
                            v.currentTime = v.duration;
                        }
                        setElapsed(0);
                        setPhase("decide");
                      }}
                    >
                      {t("skipToDecision")}
                    </button>
                  )}
                </p>
              )}

              {decide && (
                <div>
                  <h2 lang={scene.locale} className="text-xl font-semibold">
                    {scene.question}
                  </h2>
                  <ul className="mt-3 grid gap-2">
                    {scene.choices.map((c, i) => (
                      <li key={c.id}>
                        <button
                          ref={i === 0 ? firstChoice : undefined}
                          type="button"
                          onClick={() => choose(c.id)}
                          className={`${panelButton} w-full justify-start border ${textMode ? "border-line hover:bg-surface" : "border-[rgb(255_255_255/0.45)] hover:bg-[rgb(255_255_255/0.1)]"}`}
                        >
                          <span
                            aria-hidden="true"
                            className="mr-3 tabular-nums opacity-70"
                          >
                            {i + 1}
                          </span>
                          <span lang={scene.locale}>{c.text}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm opacity-80">
                    <span>
                      {t("keyboardHint", { count: scene.choices.length })}
                    </span>
                    <button
                      type="button"
                      onClick={listen}
                      className="min-h-11 underline underline-offset-4"
                    >
                      {t("listen")}
                    </button>
                    {!textMode && (
                      <button
                        type="button"
                        onClick={() => setTextMode(true)}
                        className="min-h-11 underline underline-offset-4"
                      >
                        {t("textVersion")}
                      </button>
                    )}
                  </p>
                </div>
              )}

              {phase === "explain" && (
                <div>
                  <p role="status" className="text-xl font-semibold">
                    {answer?.correct
                      ? t("correct")
                      : answer?.choiceId
                        ? t("incorrect")
                        : t("timeUp")}
                    {playGame && gained > 0 && (
                      <span className="ml-3 text-base font-medium opacity-90">
                        {t("pointsEarned", { count: gained })}
                      </span>
                    )}
                  </p>
                  {chosen && (
                    <p lang={scene.locale} className="mt-2">
                      {scene.consequences[chosen.id]}
                    </p>
                  )}
                  {!answer?.correct && rightChoice && (
                    <p className="mt-2">
                      <span className="font-medium">{t("rightChoice")}</span>{" "}
                      {rightChoice.text}
                    </p>
                  )}
                  <p lang={scene.locale} className="mt-3">
                    {scene.explanation}
                  </p>
                  {scene.sources.length > 0 && (
                    <p className="mt-2 text-sm opacity-80">
                      {t("sources")}{" "}
                      {scene.sources.map((s) => (
                        <a
                          key={s.url}
                          href={s.url}
                          className="underline"
                          target="_blank"
                          rel="noreferrer"
                        >
                          {s.ref}
                        </a>
                      ))}
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {video && (
                      <>
                        <button
                          type="button"
                          className={`${panelButton} border border-current`}
                          onClick={() => {
                            play("slow");
                            setPhase("replay");
                          }}
                        >
                          {t("slowMotion")}
                        </button>
                        <button
                          type="button"
                          className={`${panelButton} border border-current`}
                          onClick={() => {
                            play("alt");
                            setPhase("replay");
                          }}
                        >
                          {t("otherAngle")}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className={`${panelButton} bg-accent font-semibold text-on-accent`}
                      onClick={next}
                    >
                      {index + 1 >= total ? t("finish") : t("next")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Summary({
  scenes,
  answers,
  correctCount,
  panelRef,
  onExit,
}: {
  scenes: readonly ClientScene[];
  answers: Record<string, Answer>;
  correctCount: number;
  panelRef: React.RefObject<HTMLDivElement | null>;
  onExit: () => void;
}) {
  const t = useTranslations("scenes");
  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      className="min-h-0 flex-1 overflow-y-auto px-5 pb-10"
    >
      <div className="mx-auto max-w-3xl">
        <h2 className="mt-4 text-2xl font-semibold">
          {t("summaryScore", { correct: correctCount, total: scenes.length })}
        </h2>
        <ol className="mt-6 divide-y divide-line border-y border-line">
          {scenes.map((s) => {
            const a = answers[s.id];
            const chosen = s.choices.find((c) => c.id === a?.choiceId);
            const right = s.choices.find((c) => c.correct);
            return (
              <li key={s.id} className="py-4">
                <p className="font-semibold">
                  <span lang={s.locale}>{s.title}</span> ·{" "}
                  {a?.correct
                    ? t("correct")
                    : a?.choiceId
                      ? t("incorrect")
                      : t("timeUp")}
                </p>
                {chosen && (
                  <p className="mt-1">
                    <span className="font-medium">{t("yourChoice")}</span>{" "}
                    <span lang={s.locale}>
                      {chosen.text}. {s.consequences[chosen.id]}
                    </span>
                  </p>
                )}
                {!a?.correct && right && (
                  <p className="mt-1">
                    <span className="font-medium">{t("rightChoice")}</span>{" "}
                    <span lang={s.locale}>{right.text}</span>
                  </p>
                )}
                <p lang={s.locale} className="mt-1 text-muted">
                  {s.explanation}
                </p>
              </li>
            );
          })}
        </ol>
        <p className="mt-6">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-12 items-center justify-center rounded-lg bg-accent px-5 text-lg font-semibold text-on-accent"
          >
            {t("backToList")}
          </button>
        </p>
      </div>
    </div>
  );
}
