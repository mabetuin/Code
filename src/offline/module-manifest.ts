import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { z } from "zod";
import type { moduleResponse } from "@/api/contract";
import type { Database } from "@/db/client";
import { listContents } from "@/domains/contenus/infra/contents-repository";
import type { CountryCode } from "@/domains/regles/domain/countries";
import { sceneManifestSchema } from "@/domains/simulation/domain/manifest";
import { listScenes } from "@/domains/simulation/infra/scenes-repository";
import type { AppEnv } from "@/env";
import type { Locale } from "@/i18n/routing";
import { moduleId, modulePages } from "./pages";

type ModuleManifest = z.infer<typeof moduleResponse>;
type File = { url: string; bytes: number };

const PUBLIC_DIR = path.join(process.cwd(), "public");

async function fileOf(url: string): Promise<File | null> {
  try {
    const s = await stat(path.join(PUBLIC_DIR, ...url.split("/")));
    return { url, bytes: s.size };
  } catch {
    return null; // not rendered yet: the player shows the text version
  }
}

/** F08: what a module holds, with the size of each file to download. */
export async function buildModuleManifest(
  db: Database,
  country: CountryCode,
  locale: Locale,
  appEnv: AppEnv,
): Promise<ModuleManifest> {
  const [common, national, scenes] = await Promise.all([
    listContents(db, { kind: "lesson", countryCode: null }, locale, appEnv),
    listContents(db, { kind: "lesson", countryCode: country }, locale, appEnv),
    listScenes(db, country, locale, appEnv),
  ]);
  const files: File[] = [];
  const videos: ModuleManifest["videos"] = [];
  for (const scene of scenes) {
    const base = `/scenes/${scene.countryCode ?? "common"}/${scene.slug}`;
    const manifestFile = await fileOf(`${base}/manifest.json`);
    if (!manifestFile) continue;
    files.push(manifestFile);
    const manifest = sceneManifestSchema.parse(
      JSON.parse(
        await readFile(
          path.join(PUBLIC_DIR, ...`${base}/manifest.json`.split("/")),
          "utf8",
        ),
      ),
    );
    const poster = await fileOf(`${base}/${manifest.poster}`);
    if (poster) files.push(poster);
    const clips = [
      manifest.approach,
      ...Object.values(manifest.choices).flatMap((c) => [c.consequence, c.alt]),
    ];
    for (const clip of clips) {
      const [webm, mp4] = await Promise.all([
        fileOf(`${base}/${clip.webm}`),
        fileOf(`${base}/${clip.mp4}`),
      ]);
      if (webm && mp4) videos.push({ webm, mp4 });
    }
  }
  return {
    id: moduleId(country, locale),
    country,
    locale,
    pages: modulePages(locale, country, {
      national: national.map((l) => l.item.slug),
      common: common.map((l) => l.item.slug),
    }),
    files,
    videos,
  };
}
