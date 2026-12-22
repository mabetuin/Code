import type { SceneDefinition } from "../../src/domains/simulation/domain/scene";

/** Frame plan shared by the renderer and the encoder. */
export const WIDTH = 854;
export const HEIGHT = 480;
export const FPS = 24;
/** Seconds of approach replayed before the decision in the other-angle clip. */
export const ALT_LEAD = 2.5;

export type ClipPlan = {
  name: string;
  choiceId: string | null;
  camera: "driver" | "alt";
  start: number;
  end: number;
};

export function planClips(def: SceneDefinition): ClipPlan[] {
  const clips: ClipPlan[] = [
    {
      name: "approach",
      choiceId: null,
      camera: "driver",
      start: 0,
      end: def.decisionAt,
    },
  ];
  for (const c of def.choices) {
    const end = def.decisionAt + c.duration;
    clips.push({
      name: `${c.id}.consequence`,
      choiceId: c.id,
      camera: "driver",
      start: def.decisionAt,
      end,
    });
    clips.push({
      name: `${c.id}.alt`,
      choiceId: c.id,
      camera: "alt",
      start: Math.max(0, def.decisionAt - ALT_LEAD),
      end,
    });
  }
  return clips;
}

export function frameCount(clip: ClipPlan): number {
  return Math.round((clip.end - clip.start) * FPS);
}

/** Output folder of a scene: common scenes under "common", national ones under their country. */
export function sceneDir(country: string | null, slug: string): string {
  return `${country ?? "common"}/${slug}`;
}
