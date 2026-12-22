"use client";

import type { z } from "zod";
import type { moduleResponse } from "@/api/contract";
import { assetsIn } from "./pages";

/**
 * F08 in the browser: the files of a module go to the Cache API (read by the
 * service worker, public/sw.js); the list of downloaded modules goes to
 * IndexedDB. Nothing personal is stored here: pages are the same for everyone.
 */
type Manifest = z.infer<typeof moduleResponse>;

export type ModuleRecord = {
  id: string;
  country: string;
  locale: string;
  downloadedAt: string;
  bytes: number;
  files: number;
  withVideos: boolean;
};

const DB_NAME = "code-route";
const STORE = "modules";
export const cacheName = (id: string) => `module:${id}`;

export function offlineSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "caches" in window &&
    "indexedDB" in window
  );
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function getModule(id: string): Promise<ModuleRecord | null> {
  const found = await withStore<ModuleRecord | undefined>("readonly", (s) =>
    s.get(id),
  );
  return found ?? null;
}

/** The format this browser plays, as the <video> element would choose it. */
export function videoFormat(): "webm" | "mp4" {
  const probe = document.createElement("video");
  return probe.canPlayType("video/webm") ? "webm" : "mp4";
}

export function videoBytes(manifest: Manifest): number {
  const format = videoFormat();
  return manifest.videos.reduce((sum, v) => sum + v[format].bytes, 0);
}

export type Progress = { done: number; total: number };

/** Downloads every page and file of the module, then records it. */
export async function downloadModule(
  manifest: Manifest,
  options: { withVideos: boolean; onProgress: (p: Progress) => void },
): Promise<ModuleRecord> {
  await navigator.serviceWorker.ready;
  const cache = await caches.open(cacheName(manifest.id));
  const format = videoFormat();
  const queue = [
    ...manifest.pages,
    ...manifest.files.map((f) => f.url),
    ...(options.withVideos ? manifest.videos.map((v) => v[format].url) : []),
  ];
  const seen = new Set<string>();
  let bytes = 0;
  let done = 0;

  while (queue.length > 0) {
    const url = queue.shift() as string;
    if (seen.has(url)) continue;
    seen.add(url);
    const response = await fetch(url, { credentials: "same-origin" });
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    const blob = await response.clone().blob();
    bytes += blob.size;
    await cache.put(url, response);
    const type = blob.type;
    if (type.includes("text/html") || type.includes("text/css")) {
      for (const asset of assetsIn(await blob.text()))
        if (!seen.has(asset)) queue.push(asset);
    }
    done += 1;
    options.onProgress({ done, total: done + queue.length });
  }

  const record: ModuleRecord = {
    id: manifest.id,
    country: manifest.country,
    locale: manifest.locale,
    downloadedAt: new Date().toISOString(),
    bytes,
    files: seen.size,
    withVideos: options.withVideos,
  };
  await withStore("readwrite", (s) => s.put(record));
  return record;
}

export async function removeModule(id: string): Promise<void> {
  await caches.delete(cacheName(id));
  await withStore("readwrite", (s) => s.delete(id));
}
