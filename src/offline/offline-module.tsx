"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import type { z } from "zod";
import { moduleResponse } from "@/api/contract";
import { primaryButton, secondaryButton } from "@/design/components/page";
import {
  downloadModule,
  getModule,
  offlineSupported,
  removeModule,
  videoBytes,
  type ModuleRecord,
  type Progress,
} from "./module-store";
import { moduleId } from "./pages";

type Manifest = z.infer<typeof moduleResponse>;
type State =
  | { kind: "loading" }
  | { kind: "unsupported" }
  | { kind: "ready"; record: ModuleRecord | null; manifest: Manifest | null }
  | { kind: "downloading"; progress: Progress; manifest: Manifest }
  | { kind: "error"; manifest: Manifest | null; record: ModuleRecord | null };

/** F08: download one country in one language, see it, update it, remove it. */
export function OfflineModule({
  country,
  locale,
}: {
  country: string;
  locale: string;
}) {
  const t = useTranslations("offline");
  const format = useFormatter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [withVideos, setWithVideos] = useState(true);
  const id = moduleId(country, locale);
  const size = (bytes: number) =>
    t("size", {
      mb: format.number(bytes / 1_000_000, { maximumFractionDigits: 1 }),
    });

  useEffect(() => {
    if (!offlineSupported()) {
      queueMicrotask(() => setState({ kind: "unsupported" }));
      return;
    }
    let cancelled = false;
    void (async () => {
      const record = await getModule(id).catch(() => null);
      let manifest: Manifest | null = null;
      try {
        const r = await fetch(`/api/v1/modules/${country}?locale=${locale}`);
        if (r.ok) manifest = moduleResponse.parse(await r.json());
      } catch {
        manifest = null; // offline: only the record is shown
      }
      if (!cancelled) setState({ kind: "ready", record, manifest });
    })();
    return () => {
      cancelled = true;
    };
  }, [id, country, locale]);

  if (state.kind === "loading") return <p role="status">{t("loading")}</p>;
  if (state.kind === "unsupported") return <p>{t("unsupported")}</p>;

  const manifest = state.manifest;
  const record = state.kind === "downloading" ? null : state.record;

  async function download(m: Manifest) {
    setState({
      kind: "downloading",
      progress: { done: 0, total: 1 },
      manifest: m,
    });
    try {
      const saved = await downloadModule(m, {
        withVideos,
        onProgress: (progress) =>
          setState({ kind: "downloading", progress, manifest: m }),
      });
      setState({ kind: "ready", record: saved, manifest: m });
    } catch {
      setState({ kind: "error", manifest: m, record: await getModule(id) });
    }
  }

  async function remove() {
    await removeModule(id);
    setState({ kind: "ready", record: null, manifest });
  }

  if (state.kind === "downloading") {
    const { done, total } = state.progress;
    return (
      <div role="status">
        <p className="text-lg">{t("downloading", { done, total })}</p>
        <div
          role="progressbar"
          aria-label={t("downloadingLabel")}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={done}
          className="mt-3 h-2 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full bg-accent"
            style={{ width: `${(done / Math.max(total, 1)) * 100}%` }}
          />
        </div>
      </div>
    );
  }

  const videos = manifest ? videoBytes(manifest) : 0;

  return (
    <div>
      {record ? (
        <div role="status" className="rounded-xl bg-surface p-5">
          <p className="text-lg font-medium">
            {t("ready", {
              date: format.dateTime(new Date(record.downloadedAt), {
                dateStyle: "long",
                timeStyle: "short",
              }),
            })}
          </p>
          <p className="mt-1 text-muted">
            {size(record.bytes)} ·{" "}
            {record.withVideos ? t("withVideos") : t("withoutVideos")}
          </p>
        </div>
      ) : (
        <p className="text-muted">{t("notDownloaded")}</p>
      )}

      {state.kind === "error" && (
        <p role="alert" className="mt-4 rounded-lg border border-line p-3">
          {t("error")}
        </p>
      )}

      {manifest ? (
        <div className="mt-6">
          {videos > 0 && (
            <label className="flex min-h-12 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={withVideos}
                onChange={(e) => setWithVideos(e.target.checked)}
                className="size-5 shrink-0 accent-[var(--accent)]"
              />
              <span>{t("includeVideos", { size: size(videos) })}</span>
            </label>
          )}
          <p className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={record ? secondaryButton : primaryButton}
              onClick={() => download(manifest)}
            >
              {record ? t("update") : t("download")}
            </button>
            {record && (
              <button
                type="button"
                className={secondaryButton}
                onClick={remove}
              >
                {t("remove")}
              </button>
            )}
          </p>
        </div>
      ) : (
        <p className="mt-4 text-muted">{t("offlineNow")}</p>
      )}
    </div>
  );
}
