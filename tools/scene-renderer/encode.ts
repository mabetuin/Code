/**
 * Encodes the rendered frames into WebM (VP9) and MP4 (H.264) clips, writes
 * public/scenes/<country|common>/<slug>/ with its manifest.json, and refuses a
 * scene over budget (N13). Runs on the host, with ffmpeg.
 *   node .scene-build/encode.mjs
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import {
  FPS,
  HEIGHT,
  WIDTH,
  frameCount,
  sceneDir,
  type ClipPlan,
} from "./clips";
import {
  MANIFEST_FORMAT,
  SCENE_BUDGET_BYTES,
  type SceneManifest,
} from "../../src/domains/simulation/domain/manifest";

const FRAMES = ".scene-frames";
const OUT = "public/scenes";

type Plan = {
  slug: string;
  country: string | null;
  decisionAt: number;
  clips: ClipPlan[];
};

function ffmpeg(args: string[]) {
  execFileSync(
    "ffmpeg",
    ["-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdio: "inherit" },
  );
}

/** Quality ladder: the best (lowest) level whose files fit the budget is kept. */
const LADDER = [
  { vp9: 38, x264: 26 },
  { vp9: 42, x264: 29 },
  { vp9: 46, x264: 32 },
] as const;

function encode(frames: string, out: string, level: (typeof LADDER)[number]) {
  const input = ["-framerate", String(FPS), "-i", join(frames, "%04d.jpg")];
  ffmpeg([
    ...input,
    "-c:v",
    "libvpx-vp9",
    "-b:v",
    "0",
    "-crf",
    String(level.vp9),
    "-row-mt",
    "1",
    "-deadline",
    "good",
    "-cpu-used",
    "2",
    "-pix_fmt",
    "yuv420p",
    "-an",
    `${out}.webm`,
  ]);
  ffmpeg([
    ...input,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    String(level.x264),
    "-profile:v",
    "main",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-an",
    `${out}.mp4`,
  ]);
}

const plans: Plan[] = [];
for (const group of existsSync(FRAMES) ? readdirSync(FRAMES) : []) {
  for (const slug of readdirSync(join(FRAMES, group))) {
    const file = join(FRAMES, group, slug, "plan.json");
    if (existsSync(file))
      plans.push(JSON.parse(readFileSync(file, "utf8")) as Plan);
  }
}
if (plans.length === 0) {
  console.error(
    "Aucune image à encoder : lancer d'abord le rendu (make scenes).",
  );
  process.exit(1);
}

/** Encodes a scene at one quality level; returns its total size in bytes. */
function encodeScene(plan: Plan, level: (typeof LADDER)[number]): number {
  const rel = sceneDir(plan.country, plan.slug);
  const src = join(FRAMES, rel);
  const dest = join(OUT, rel);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  copyFileSync(join(src, "poster.jpg"), join(dest, "poster.jpg"));

  const clip = (c: ClipPlan) => {
    encode(join(src, c.name), join(dest, c.name), level);
    return {
      webm: `${c.name}.webm`,
      mp4: `${c.name}.mp4`,
      start: c.start,
      duration: frameCount(c) / FPS,
    };
  };
  const [approach, ...rest] = plan.clips;
  if (!approach) throw new Error(`${rel} : aucun plan`);
  const choices: SceneManifest["choices"] = {};
  for (const c of rest) {
    const [id, kind] = c.name.split(".") as [string, "consequence" | "alt"];
    const entry = clip(c);
    choices[id] = {
      ...(choices[id] ?? { consequence: entry, alt: entry }),
      [kind]: entry,
    };
  }
  const manifest: SceneManifest = {
    format: MANIFEST_FORMAT,
    slug: plan.slug,
    country: plan.country,
    width: WIDTH,
    height: HEIGHT,
    fps: FPS,
    decisionAt: plan.decisionAt,
    poster: "poster.jpg",
    approach: clip(approach),
    choices,
  };
  writeFileSync(
    join(dest, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  return readdirSync(dest).reduce(
    (sum, f) => sum + statSync(join(dest, f)).size,
    0,
  );
}

let overBudget = false;
for (const plan of plans) {
  const rel = sceneDir(plan.country, plan.slug);
  let bytes = Infinity;
  let used = 0;
  for (const [i, level] of LADDER.entries()) {
    bytes = encodeScene(plan, level);
    used = i;
    if (bytes <= SCENE_BUDGET_BYTES) break;
  }
  const mb = (bytes / 1024 / 1024).toFixed(2);
  if (bytes > SCENE_BUDGET_BYTES) {
    overBudget = true;
    console.error(`${rel} : ${mb} Mo, au-delà du budget de 8 Mo (N13)`);
  } else {
    console.info(
      `${rel} : ${mb} Mo (qualité ${used + 1} sur ${LADDER.length})`,
    );
  }
}
if (overBudget) process.exit(1);
