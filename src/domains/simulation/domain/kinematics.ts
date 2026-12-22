/**
 * Scene motion, shared by the offline renderer and the tests. World axes:
 * x to the right, z towards the viewer; the ego car usually drives towards -z.
 * A motion is a polyline path plus keyframes [time s, distance along path m],
 * linearly interpolated. Pure functions, no Three.js.
 */
export type Vec2 = [number, number];
export type Key = [number, number];

export type ActorType =
  "car" | "truck" | "pedestrian" | "child" | "cyclist" | "ball";

export type Actor = {
  id: string;
  type: ActorType;
  path: Vec2[];
  keys: Key[];
  color?: string;
};

export type Pose = { x: number; z: number; heading: number };

function segmentLength(a: Vec2, b: Vec2): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

export function pathLength(path: readonly Vec2[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++)
    total += segmentLength(path[i - 1] as Vec2, path[i] as Vec2);
  return total;
}

/** Heading as a rotation around the vertical axis, 0 = facing -z. */
function headingOf(a: Vec2, b: Vec2): number {
  return Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
}

export function pointAt(path: readonly Vec2[], s: number): Pose {
  let remaining = Math.max(0, s);
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Vec2;
    const b = path[i] as Vec2;
    const len = segmentLength(a, b);
    if (remaining <= len || i === path.length - 1) {
      const f = len === 0 ? 0 : Math.min(1, remaining / len);
      return {
        x: a[0] + (b[0] - a[0]) * f,
        z: a[1] + (b[1] - a[1]) * f,
        heading: headingOf(a, b),
      };
    }
    remaining -= len;
  }
  const only = path[0] as Vec2;
  return { x: only[0], z: only[1], heading: 0 };
}

export function distanceAt(keys: readonly Key[], t: number): number {
  const first = keys[0] as Key;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1] as Key;
    const b = keys[i] as Key;
    if (t <= b[0]) return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]);
  }
  return (keys[keys.length - 1] as Key)[1];
}

export function poseAt(actor: Actor, t: number): Pose {
  return pointAt(actor.path, distanceAt(actor.keys, t));
}

/** Approach keyframes up to the decision, then the choice's own keyframes. */
export function timelineFor(
  base: readonly Key[],
  choice: readonly Key[] | undefined,
  decisionAt: number,
): Key[] {
  const before = base.filter(([t]) => t <= decisionAt);
  const after = choice ?? base.filter(([t]) => t > decisionAt);
  return [...before, ...after.filter(([t]) => t > decisionAt)];
}

/** Smallest centre-to-centre distance between two actors over [from, to]. */
export function minGap(
  a: Actor,
  b: Actor,
  from: number,
  to: number,
  step = 0.05,
): number {
  let best = Infinity;
  for (let t = from; t <= to + 1e-9; t += step) {
    const pa = poseAt(a, t);
    const pb = poseAt(b, t);
    best = Math.min(best, Math.hypot(pa.x - pb.x, pa.z - pb.z));
  }
  return best;
}

/** Ground footprint [width, length] of each road user, in metres. */
export const FOOTPRINT: Record<ActorType, [number, number]> = {
  car: [1.85, 4.45],
  truck: [2.5, 11],
  pedestrian: [0.5, 0.4],
  child: [0.4, 0.3],
  cyclist: [0.6, 1.8],
  ball: [0.22, 0.22],
};

function corners(type: ActorType, p: Pose): Vec2[] {
  const [w, l] = FOOTPRINT[type];
  const sin = Math.sin(p.heading);
  const cos = Math.cos(p.heading);
  // Local x to the right, local z backwards; heading rotates around the vertical axis.
  return (
    [
      [-w / 2, -l / 2],
      [w / 2, -l / 2],
      [w / 2, l / 2],
      [-w / 2, l / 2],
    ] as Vec2[]
  ).map(([x, z]) => [p.x + x * cos + z * sin, p.z - x * sin + z * cos]);
}

function overlaps(a: Vec2[], b: Vec2[]): boolean {
  for (const poly of [a, b]) {
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i] as Vec2;
      const q = poly[(i + 1) % poly.length] as Vec2;
      const axis: Vec2 = [q[1] - p[1], p[0] - q[0]];
      const project = (pts: Vec2[]) =>
        pts.map((v) => v[0] * axis[0] + v[1] * axis[1]);
      const pa = project(a);
      const pb = project(b);
      if (
        Math.max(...pa) < Math.min(...pb) ||
        Math.max(...pb) < Math.min(...pa)
      )
        return false;
    }
  }
  return true;
}

function pointToSegment(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const f =
    len2 === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2),
        );
  return Math.hypot(p[0] - (a[0] + f * dx), p[1] - (a[1] + f * dz));
}

/** Distance between the footprints of two road users (0 when they touch). */
export function footprintDistance(
  a: { type: ActorType; pose: Pose },
  b: { type: ActorType; pose: Pose },
): number {
  const ca = corners(a.type, a.pose);
  const cb = corners(b.type, b.pose);
  if (overlaps(ca, cb)) return 0;
  let best = Infinity;
  for (const [pts, poly] of [
    [ca, cb],
    [cb, ca],
  ] as const) {
    for (const p of pts) {
      for (let i = 0; i < poly.length; i++) {
        best = Math.min(
          best,
          pointToSegment(
            p,
            poly[i] as Vec2,
            poly[(i + 1) % poly.length] as Vec2,
          ),
        );
      }
    }
  }
  return best;
}

/** Smallest distance between the footprints of two actors over [from, to]. */
export function minClearance(
  a: Actor,
  b: Actor,
  from: number,
  to: number,
  step = 0.05,
): number {
  let best = Infinity;
  for (let t = from; t <= to + 1e-9; t += step) {
    best = Math.min(
      best,
      footprintDistance(
        { type: a.type, pose: poseAt(a, t) },
        { type: b.type, pose: poseAt(b, t) },
      ),
    );
  }
  return best;
}
