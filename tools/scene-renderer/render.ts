/**
 * Renders every scene of content/scenes to JPEG frames, in headless Chromium
 * with software WebGL (SwiftShader). Run inside the official Playwright image
 * by `make scenes`; the encoder (encode.ts) then makes WebM and MP4 files.
 *   node .scene-build/render.mjs [slug…]
 */
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { parse } from "yaml";
import { sceneDefinitionSchema } from "../../src/domains/simulation/domain/scene";
import { FPS, HEIGHT, WIDTH, frameCount, planClips, sceneDir } from "./clips";

const FRAMES = ".scene-frames";
const args = process.argv.slice(2);
/** --preview: only the poster and one frame of each other-angle clip, to tune a scene quickly. */
const preview = args.includes("--preview");
const only = args.filter((a) => !a.startsWith("--"));

type SceneFile = { slug: string; country: string | null; definition: unknown };

async function main() {
  const files = readdirSync("content/scenes").filter((f) =>
    f.endsWith(".yaml"),
  );
  const browser = await chromium.launch({
    args: [
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
    ],
  });
  for (const file of files) {
    const raw = parse(
      readFileSync(join("content/scenes", file), "utf8"),
    ) as SceneFile;
    if (only.length > 0 && !only.includes(raw.slug)) continue;
    const def = sceneDefinitionSchema.parse(raw.definition);
    const dir = join(FRAMES, sceneDir(raw.country, raw.slug));
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });

    const page = await browser.newPage({
      viewport: { width: WIDTH, height: HEIGHT },
    });
    page.on("pageerror", (e) => console.error(`[${raw.slug}] ${e.message}`));
    await page.setContent(
      '<!doctype html><body style="margin:0;background:#000"><canvas id="c"></canvas></body>',
    );
    await page.addScriptTag({ path: ".scene-build/page.js" });
    await page.evaluate(([d, w, h]) => window.setupScene(d, w, h), [
      def,
      WIDTH,
      HEIGHT,
    ] as const);

    const started = Date.now();
    const clips = planClips(def);
    for (const clip of clips) {
      const out = join(dir, clip.name);
      mkdirSync(out, { recursive: true });
      const n = frameCount(clip);
      if (preview && clip.camera === "driver") continue;
      for (
        let i = preview ? Math.floor(n * 0.6) : 0;
        i < (preview ? Math.floor(n * 0.6) + 1 : n);
        i++
      ) {
        const t = clip.start + i / FPS;
        const url = await page.evaluate(
          ([c, cam, time]) => window.renderAt(c, cam, time),
          [clip.choiceId, clip.camera, t] as const,
        );
        writeFileSync(
          join(out, `${String(i).padStart(4, "0")}.jpg`),
          Buffer.from(url.split(",")[1] ?? "", "base64"),
        );
      }
    }
    const poster = await page.evaluate(
      (t) => window.renderAt(null, "driver", t),
      def.decisionAt,
    );
    writeFileSync(
      join(dir, "poster.jpg"),
      Buffer.from(poster.split(",")[1] ?? "", "base64"),
    );
    if (!preview)
      writeFileSync(
        join(dir, "plan.json"),
        JSON.stringify(
          {
            slug: raw.slug,
            country: raw.country,
            decisionAt: def.decisionAt,
            clips,
          },
          null,
          2,
        ),
      );
    await page.close();
    const frames = clips.reduce((sum, c) => sum + frameCount(c), 0);
    console.info(
      `${sceneDir(raw.country, raw.slug)} : ${frames} images en ${((Date.now() - started) / 1000).toFixed(0)} s`,
    );
  }
  await browser.close();
}

main().catch((e: unknown) => {
  console.error(e);
  process.exit(1);
});
