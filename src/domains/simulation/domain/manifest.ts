import { z } from "zod";

/**
 * manifest.json of a rendered scene (public/scenes/<country|common>/<slug>/).
 * Written by tools/scene-renderer, read by the player. A 3D studio may replace
 * the files as long as this manifest stays valid (docs/SCENES.md).
 */
export const MANIFEST_FORMAT = 1;
/** N13: at most 8 MB per scene, all files included. */
export const SCENE_BUDGET_BYTES = 8 * 1024 * 1024;

const clipSchema = z.object({
  webm: z.string().regex(/^[a-z0-9.-]+\.webm$/),
  mp4: z.string().regex(/^[a-z0-9.-]+\.mp4$/),
  /** Scene time of the clip's first frame, in seconds. */
  start: z.number().min(0),
  duration: z.number().positive(),
});

export const sceneManifestSchema = z.object({
  format: z.literal(MANIFEST_FORMAT),
  slug: z.string(),
  country: z.string().nullable(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  fps: z.number().positive(),
  decisionAt: z.number().positive(),
  poster: z.string().regex(/^[a-z0-9.-]+\.(jpg|webp|png)$/),
  approach: clipSchema,
  choices: z.record(
    z.string(),
    z.object({ consequence: clipSchema, alt: clipSchema }),
  ),
});

export type SceneManifest = z.infer<typeof sceneManifestSchema>;
export type SceneClip = z.infer<typeof clipSchema>;
