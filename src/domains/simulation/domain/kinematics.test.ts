import { describe, expect, it } from "vitest";
import {
  distanceAt,
  footprintDistance,
  minGap,
  pathLength,
  poseAt,
  timelineFor,
  type Actor,
} from "./kinematics";

const straight: Actor = {
  id: "ego",
  type: "car",
  path: [
    [0, 0],
    [0, -100],
  ],
  keys: [
    [0, 0],
    [4, 40],
  ],
};

describe("paths", () => {
  it("measures a polyline", () => {
    expect(
      pathLength([
        [0, 0],
        [3, -4],
        [3, -10],
      ]),
    ).toBe(11);
  });

  it("places an actor along its path, heading where it goes", () => {
    const pose = poseAt(straight, 2);
    expect(pose.x).toBe(0);
    expect(pose.z).toBeCloseTo(-20);
    expect(pose.heading).toBeCloseTo(0); // facing -z
  });

  it("turns at a corner", () => {
    const turning: Actor = {
      ...straight,
      path: [
        [0, 0],
        [0, -10],
        [10, -10],
      ],
      keys: [
        [0, 0],
        [2, 15],
      ],
    };
    const pose = poseAt(turning, 2);
    expect(pose.x).toBeCloseTo(5);
    expect(pose.z).toBeCloseTo(-10);
    expect(pose.heading).toBeCloseTo(-Math.PI / 2); // facing +x
  });
});

describe("distanceAt", () => {
  it("interpolates between keyframes and holds before and after", () => {
    const keys: [number, number][] = [
      [1, 0],
      [3, 20],
    ];
    expect(distanceAt(keys, 0)).toBe(0);
    expect(distanceAt(keys, 2)).toBe(10);
    expect(distanceAt(keys, 10)).toBe(20);
  });
});

describe("timelineFor", () => {
  it("keeps the shared approach and switches to the choice after the decision", () => {
    const keys = timelineFor(straight.keys, [[6, 40]], 4);
    expect(keys).toEqual([
      [0, 0],
      [4, 40],
      [6, 40],
    ]);
  });
});

describe("footprintDistance", () => {
  const carAt = (x: number, z: number, heading = 0) => ({
    type: "car" as const,
    pose: { x, z, heading },
  });

  it("measures the gap between two cars one behind the other", () => {
    expect(footprintDistance(carAt(0, 0), carAt(0, -10))).toBeCloseTo(
      10 - 4.45,
    );
  });

  it("is zero when the footprints overlap, even if the centres are apart", () => {
    expect(footprintDistance(carAt(0, 0), carAt(0, -3))).toBe(0);
    expect(footprintDistance(carAt(0, 0), carAt(1.5, -1, Math.PI / 2))).toBe(0);
  });

  it("measures side by side clearance", () => {
    expect(
      footprintDistance(carAt(0, 0), {
        type: "cyclist",
        pose: { x: 1.5, z: 0, heading: 0 },
      }),
    ).toBeCloseTo(1.5 - 0.925 - 0.3);
  });
});

describe("minGap", () => {
  it("gives the smallest distance between two actors over a time span", () => {
    const walker: Actor = {
      id: "p",
      type: "pedestrian",
      path: [
        [-5, -40],
        [5, -40],
      ],
      keys: [
        [0, 0],
        [4, 5],
      ],
    };
    expect(minGap(straight, walker, 0, 4, 0.05)).toBeCloseTo(0, 0);
  });
});
