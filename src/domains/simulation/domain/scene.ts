import { z } from "zod";
import { minClearance, timelineFor, type Actor } from "./kinematics";

/**
 * Declarative scene (F28, F29): setting, weather, time of day, road users,
 * country signage, decision moment, choices and their consequences. Texts
 * live in the scene's content versions; this is the language-free part,
 * read by the offline renderer (tools/scene-renderer) and validated here.
 * Format documented for 3D studios in docs/SCENES.md.
 */
const vec2 = z.tuple([z.number(), z.number()]);
const key = z.tuple([z.number().min(0), z.number().min(0)]);
const id = z.string().regex(/^[a-z][a-z0-9-]*$/);

const keysSchema = z
  .array(key)
  .min(1)
  .refine(
    (keys) =>
      keys.every(
        (k, i) =>
          i === 0 ||
          (k[0] > (keys[i - 1] as [number, number])[0] &&
            k[1] >= (keys[i - 1] as [number, number])[1]),
      ),
    {
      message:
        "images clés : temps strictement croissants, distances croissantes",
    },
  );

export const ACTOR_TYPES = [
  "car",
  "truck",
  "pedestrian",
  "child",
  "cyclist",
  "ball",
] as const;
export const SCENE_SIGNS = [
  "stop",
  "give-way",
  "speed-limit",
  "no-overtaking",
  "priority-road",
  "pedestrian-crossing",
] as const;

const actorSchema = z.object({
  id,
  type: z.enum(ACTOR_TYPES),
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
  path: z.array(vec2).min(2),
  keys: keysSchema,
});

export const sceneDefinitionSchema = z
  .object({
    environment: z.enum(["urban", "rural", "motorway"]),
    /** Crossing road at z = junctionZ when present. */
    junctionZ: z.number().optional(),
    lanesPerDirection: z.number().int().min(1).max(3).default(1),
    /** Urban only: the strip beside the right lane is a cycle lane instead of parking. */
    cycleLane: z.boolean().default(false),
    time: z.enum(["day", "dusk", "night"]),
    weather: z.enum(["clear", "rain", "fog"]),
    /** Displayed in the driver view; a scenario setting, not a rule value. */
    egoSpeedKmh: z.number().int().min(0).max(150),
    decisionAt: z.number().positive(),
    ego: actorSchema,
    actors: z.array(actorSchema),
    parked: z
      .array(
        z.object({
          x: z.number(),
          z: z.number(),
          color: z.string().optional(),
        }),
      )
      .default([]),
    signs: z
      .array(
        z.object({
          kind: z.enum(SCENE_SIGNS),
          x: z.number(),
          z: z.number(),
          /** For speed-limit signs: the rule giving the number shown (rule 5). */
          ruleKey: z
            .string()
            .regex(/^[a-z0-9_.]+$/)
            .optional(),
        }),
      )
      .default([]),
    markings: z
      .array(
        z.object({
          kind: z.enum(["zebra", "stop-line", "give-way-line"]),
          z: z.number(),
          x: z.number().default(0),
        }),
      )
      .default([]),
    choices: z
      .array(
        z.object({
          id,
          correct: z.boolean(),
          /** Seconds of consequence shown after the decision. */
          duration: z.number().positive().max(6),
          ego: keysSchema.optional(),
          actors: z.record(z.string(), keysSchema).default({}),
        }),
      )
      .min(2)
      .max(4),
    altCamera: z.object({
      kind: z.enum(["pedestrian", "aerial"]),
      /** When true, position and lookAt are offsets from the ego car's position. */
      follow: z.boolean().default(false),
      position: z.tuple([z.number(), z.number(), z.number()]),
      lookAt: z.tuple([z.number(), z.number(), z.number()]),
    }),
  })
  .superRefine((s, ctx) => {
    const ids = [s.ego.id, ...s.actors.map((a) => a.id)];
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({
        code: "custom",
        message: "identifiants d'usagers en double",
      });
    if (!s.choices.some((c) => c.correct))
      ctx.addIssue({
        code: "custom",
        path: ["choices"],
        message: "aucun bon choix",
      });
    for (const c of s.choices) {
      for (const actorId of Object.keys(c.actors)) {
        if (!s.actors.some((a) => a.id === actorId)) {
          ctx.addIssue({
            code: "custom",
            path: ["choices", c.id],
            message: `usager inconnu : ${actorId}`,
          });
        }
      }
    }
    for (const sign of s.signs) {
      if (sign.kind === "speed-limit" && !sign.ruleKey) {
        ctx.addIssue({
          code: "custom",
          path: ["signs"],
          message:
            "un panneau de vitesse tire son chiffre d'une règle (ruleKey)",
        });
      }
    }
  });

export type SceneDefinition = z.infer<typeof sceneDefinitionSchema>;
export type SceneChoice = SceneDefinition["choices"][number];

/** The scene's actors as they move for a given choice (approach + consequence). */
export function actorsFor(
  scene: SceneDefinition,
  choice: SceneChoice | null,
): { ego: Actor; others: Actor[] } {
  const ego = {
    ...scene.ego,
    keys: timelineFor(scene.ego.keys, choice?.ego, scene.decisionAt),
  };
  const others = scene.actors.map((a) => ({
    ...a,
    keys: timelineFor(a.keys, choice?.actors[a.id], scene.decisionAt),
  }));
  return { ego, others };
}

/** End of the clip for a choice. */
export function endOf(
  scene: SceneDefinition,
  choice: SceneChoice | null,
): number {
  return scene.decisionAt + (choice?.duration ?? 0);
}

/**
 * Safety of the scenario itself, measured between footprints: the right
 * choice keeps a real margin; no choice shows a collision (crashes are evoked
 * without shocking images, F34).
 */
export function closestApproach(
  scene: SceneDefinition,
  choice: SceneChoice,
): number {
  const { ego, others } = actorsFor(scene, choice);
  const end = endOf(scene, choice);
  return Math.min(Infinity, ...others.map((o) => minClearance(ego, o, 0, end)));
}

/** Metres between footprints. */
export const SAFE_MARGIN = 1.0;
export const NO_CONTACT = 0.3;
