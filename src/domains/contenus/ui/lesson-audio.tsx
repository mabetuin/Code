"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type Labels = {
  listen: string;
  pause: string;
  resume: string;
  stop: string;
  captions: string;
  help: string;
};

const noop = () => () => {};
const speechAvailable = () => "speechSynthesis" in window;

/**
 * F03 audio: reads the lesson with the device's speech synthesis, showing the
 * sentence being read as captions. Hidden where speech synthesis is missing;
 * the full text stays on the page as the transcript.
 */
export function LessonAudio({
  lang,
  sentences,
  labels,
}: {
  lang: string;
  sentences: readonly string[];
  labels: Labels;
}) {
  const supported = useSyncExternalStore(noop, speechAvailable, () => false);
  const [state, setState] = useState<"idle" | "playing" | "paused">("idle");
  const [current, setCurrent] = useState(-1);

  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  if (!supported) return null;

  const play = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    sentences.forEach((sentence, i) => {
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.lang = lang;
      utterance.onstart = () => setCurrent(i);
      if (i === sentences.length - 1) {
        utterance.onend = () => {
          setState("idle");
          setCurrent(-1);
        };
      }
      synth.speak(utterance);
    });
    setState("playing");
  };

  const button =
    "inline-flex min-h-11 items-center rounded-lg border border-line px-4 font-medium hover:bg-surface";

  return (
    <div className="mt-6 rounded-xl bg-surface p-4">
      <div className="flex flex-wrap gap-2">
        {state === "idle" && (
          <button type="button" onClick={play} className={button}>
            {labels.listen}
          </button>
        )}
        {state === "playing" && (
          <button
            type="button"
            onClick={() => {
              window.speechSynthesis.pause();
              setState("paused");
            }}
            className={button}
          >
            {labels.pause}
          </button>
        )}
        {state === "paused" && (
          <button
            type="button"
            onClick={() => {
              window.speechSynthesis.resume();
              setState("playing");
            }}
            className={button}
          >
            {labels.resume}
          </button>
        )}
        {state !== "idle" && (
          <button
            type="button"
            onClick={() => {
              window.speechSynthesis.cancel();
              setState("idle");
              setCurrent(-1);
            }}
            className={button}
          >
            {labels.stop}
          </button>
        )}
      </div>
      <p className="mt-2 text-sm text-muted">{labels.help}</p>
      {current >= 0 && (
        <p
          lang={lang}
          aria-label={labels.captions}
          className="mt-3 rounded-lg bg-fg px-3 py-2 text-bg"
        >
          {sentences[current]}
        </p>
      )}
    </div>
  );
}
