import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { poseAt } from "./kinematics";

/** Half the horizontal field of view of the rendered driver camera (48° vertical, 16:9), with margin. */
const DRIVER_HALF_FOV = (33 * Math.PI) / 180;
import {
  NO_CONTACT,
  SAFE_MARGIN,
  closestApproach,
  sceneDefinitionSchema,
} from "./scene";

const base = {
  environment: "urban",
  time: "day",
  weather: "clear",
  egoSpeedKmh: 30,
  decisionAt: 3,
  ego: {
    id: "ego",
    type: "car",
    path: [
      [0, 0],
      [0, -80],
    ],
    keys: [
      [0, 0],
      [3, 25],
    ],
  },
  actors: [
    {
      id: "walker",
      type: "pedestrian",
      path: [
        [-6, -40],
        [6, -40],
      ],
      keys: [
        [0, 0],
        [3, 2],
      ],
    },
  ],
  choices: [
    { id: "stop", correct: true, duration: 3, ego: [[6, 32]] },
    {
      id: "go",
      correct: false,
      duration: 3,
      ego: [[6, 50]],
      actors: { walker: [[6, 2]] },
    },
  ],
  altCamera: {
    kind: "pedestrian",
    position: [-5, 1.6, -40],
    lookAt: [0, 1, -20],
  },
};

describe("scene definition", () => {
  it("accepts a well-formed scene", () => {
    expect(sceneDefinitionSchema.parse(base).choices).toHaveLength(2);
  });

  it("refuses keyframes going back in time", () => {
    expect(() =>
      sceneDefinitionSchema.parse({
        ...base,
        ego: {
          ...base.ego,
          keys: [
            [3, 10],
            [1, 20],
          ],
        },
      }),
    ).toThrow(/images clés/);
  });

  it("refuses a speed-limit sign without a rule key (rule 5)", () => {
    expect(() =>
      sceneDefinitionSchema.parse({
        ...base,
        signs: [{ kind: "speed-limit", x: 4, z: -10 }],
      }),
    ).toThrow(/règle/);
  });

  it("refuses a scene without any right choice, or a choice moving an unknown actor", () => {
    expect(() =>
      sceneDefinitionSchema.parse({
        ...base,
        choices: base.choices.map((c) => ({ ...c, correct: false })),
      }),
    ).toThrow(/aucun bon choix/);
    expect(() =>
      sceneDefinitionSchema.parse({
        ...base,
        choices: [
          ...base.choices,
          { id: "x", correct: false, duration: 2, actors: { ghost: [[5, 1]] } },
        ],
      }),
    ).toThrow(/inconnu/);
  });

  it("measures how close the ego car comes to others for a choice", () => {
    const scene = sceneDefinitionSchema.parse(base);
    expect(closestApproach(scene, scene.choices[0]!)).toBeGreaterThan(
      SAFE_MARGIN,
    );
  });
});

describe("the demonstration scenes", () => {
  const dir = "content/scenes";
  const files = readdirSync(dir).filter((f) => f.endsWith(".yaml"));

  it("are eight: four common, two French, two German", () => {
    const countries = files.map(
      (f) =>
        (
          parse(readFileSync(`${dir}/${f}`, "utf8")) as {
            country: string | null;
          }
        ).country,
    );
    expect(countries.filter((c) => c === null)).toHaveLength(4);
    expect(countries.filter((c) => c === "fr")).toHaveLength(2);
    expect(countries.filter((c) => c === "de")).toHaveLength(2);
  });

  for (const file of files) {
    it(`${file}: at the decision, a road user is in the driver's field of view`, () => {
      const raw = parse(readFileSync(`${dir}/${file}`, "utf8")) as {
        definition: unknown;
      };
      const scene = sceneDefinitionSchema.parse(raw.definition);
      const ego = poseAt(scene.ego, scene.decisionAt);
      const visible = scene.actors.filter((a) => {
        const p = poseAt(a, scene.decisionAt);
        const dx = p.x - ego.x;
        const dz = p.z - ego.z;
        // Angle from the driving direction (heading 0 = towards -z).
        const angle = Math.atan2(-dx, -dz) - ego.heading;
        const off = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
        return off < DRIVER_HALF_FOV && Math.hypot(dx, dz) < 120;
      });
      expect(visible.map((a) => a.id)).not.toEqual([]);
    });

    it(`${file}: the right choice keeps a margin and no choice shows a collision`, () => {
      const raw = parse(readFileSync(`${dir}/${file}`, "utf8")) as {
        definition: unknown;
      };
      const scene = sceneDefinitionSchema.parse(raw.definition);
      for (const choice of scene.choices) {
        const gap = closestApproach(scene, choice);
        expect(gap, choice.id).toBeGreaterThan(
          choice.correct ? SAFE_MARGIN : NO_CONTACT,
        );
      }
    });
  }
});
