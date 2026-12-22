/**
 * Browser side of the offline scene renderer (F30). Bundled by esbuild into
 * an IIFE, loaded in headless Chromium (software WebGL), driven by render.ts.
 * Builds a physically based Three.js world from a scene definition and
 * renders one frame per call. Nothing here runs on the application server.
 */
import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  distanceAt,
  pointAt,
  type Actor,
} from "../../src/domains/simulation/domain/kinematics";
import {
  actorsFor,
  type SceneDefinition,
} from "../../src/domains/simulation/domain/scene";
import { ball, car, cyclist, pedestrian, truck, type Model } from "./models";
import {
  asphalt,
  facade,
  grass,
  paving,
  seeded,
  signFace,
  type Rng,
} from "./textures";

type Camera = "driver" | "alt";

type World = {
  def: SceneDefinition;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  sun: THREE.DirectionalLight | null;
  ego: Model;
  egoLights: THREE.SpotLight[];
  others: Map<string, Model>;
  rain: THREE.LineSegments | null;
  spray: Map<string, THREE.Points>;
  lightsOn: boolean;
};

let world: World | null = null;

const WET_ROUGHNESS = 0.18;

function smoothedPose(path: Actor["path"], s: number) {
  const here = pointAt(path, s);
  const a = pointAt(path, Math.max(0, s - 1.8));
  const b = pointAt(path, s + 1.8);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const heading = dx === 0 && dz === 0 ? here.heading : Math.atan2(-dx, -dz);
  return { x: here.x, z: here.z, heading };
}

function speedOf(actor: Actor, t: number): number {
  return (
    (distanceAt(actor.keys, t + 0.05) - distanceAt(actor.keys, t - 0.05)) / 0.1
  );
}

function isBraking(actor: Actor, t: number): boolean {
  const now = speedOf(actor, t);
  const before = speedOf(actor, Math.max(0, t - 0.3));
  const moved = distanceAt(actor.keys, t) - distanceAt(actor.keys, 0) > 0.5;
  return now < before - 0.25 || (now < 0.2 && moved);
}

function extent(def: SceneDefinition): { zMin: number; zMax: number } {
  const zs = [def.ego, ...def.actors].flatMap((a) => a.path.map((p) => p[1]));
  return {
    zMin: Math.min(...zs) - 220,
    zMax: Math.max(60, ...zs.map((z) => z + 40)),
  };
}

function plane(
  w: number,
  l: number,
  mat: THREE.Material,
  x: number,
  z: number,
  y: number,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
}

function markingMaterial(wet: boolean): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xe9e9e4,
    roughness: wet ? 0.3 : 0.65,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
}

/** Lines along z, interrupted in the junction area. */
function lineAlongZ(
  group: THREE.Group,
  mat: THREE.Material,
  x: number,
  from: number,
  to: number,
  width: number,
  dash: [number, number] | null,
  gap: [number, number] | null,
) {
  const step = dash ? dash[0] + dash[1] : from - to;
  for (let z = from; z > to; z -= step) {
    const len = dash ? dash[0] : from - to;
    const mid = z - len / 2;
    if (gap && mid < gap[0] && mid > gap[1]) continue;
    group.add(plane(width, len, mat, x, mid, 0.012));
  }
}

function buildRoad(
  def: SceneDefinition,
  rng: Rng,
  group: THREE.Group,
  wet: boolean,
) {
  const { zMin, zMax } = extent(def);
  const length = zMax - zMin;
  const midZ = (zMax + zMin) / 2;
  const tex = asphalt(rng, wet, [3, length / 12]);
  const road = new THREE.MeshPhysicalMaterial({
    map: tex.map,
    roughnessMap: tex.roughnessMap,
    roughness: 1,
    metalness: 0,
    clearcoat: wet ? 0.35 : 0,
    clearcoatRoughness: wet ? WET_ROUGHNESS : 1,
  });
  const mark = markingMaterial(wet);
  const jz = def.junctionZ;
  const gap: [number, number] | null =
    jz === undefined ? null : [jz + 4.5, jz - 4.5];
  const ground = new THREE.MeshStandardMaterial({
    map:
      def.environment === "urban"
        ? paving(rng, [60, length / 4])
        : grass(rng, [80, length / 6]),
    roughness: 0.95,
  });
  // Ground lower than the road: software depth buffers are coarse at a distance.
  group.add(plane(400, length, ground, 0, midZ, -0.05));

  if (def.environment === "motorway") {
    const half = def.lanesPerDirection * 3.5;
    for (const side of [1, -1]) {
      const centre = side === 1 ? half / 2 : -2.6 - half / 2;
      group.add(
        plane(half + 3.6, length, road, centre + side * 0.9, midZ, 0.006),
      );
      const inner = side === 1 ? 0.15 : -2.6 - 0.15;
      const outer = side === 1 ? half - 0.15 : -2.6 - half + 0.15;
      lineAlongZ(group, mark, inner, zMax, zMin, 0.15, null, null);
      lineAlongZ(group, mark, outer, zMax, zMin, 0.15, null, null);
      for (let lane = 1; lane < def.lanesPerDirection; lane++) {
        const x = side === 1 ? lane * 3.5 : -2.6 - lane * 3.5;
        lineAlongZ(group, mark, x, zMax, zMin, 0.15, [3, 10], null);
      }
    }
    const barrier = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.85, length),
      new THREE.MeshStandardMaterial({ color: 0xa7a59f, roughness: 0.85 }),
    );
    barrier.position.set(-1.3, 0.42, midZ);
    barrier.castShadow = true;
    barrier.receiveShadow = true;
    group.add(barrier);
    const rail = new THREE.MeshStandardMaterial({
      color: 0xc9ccd0,
      roughness: 0.35,
      metalness: 0.8,
    });
    const guard = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.32, length),
      rail,
    );
    guard.position.set(half + 2.6, 0.62, midZ);
    group.add(guard);
    for (let z = zMax; z > zMin; z -= 4) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), rail);
      post.position.set(half + 2.7, 0.35, z);
      group.add(post);
    }
    return;
  }

  const carriage = def.environment === "urban" ? 5.7 : 3.8;
  group.add(plane(carriage * 2, length, road, 0, midZ, 0.006));
  lineAlongZ(group, mark, 0, zMax, zMin, 0.12, [3, 6], gap);
  if (def.environment === "rural") {
    for (const x of [-3.4, 3.4])
      lineAlongZ(group, mark, x, zMax, zMin, 0.15, null, gap);
    const post = new THREE.MeshStandardMaterial({
      color: 0xf2f2ee,
      roughness: 0.6,
    });
    const band = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 0.6,
    });
    for (let z = zMax; z > zMin; z -= 50) {
      for (const x of [-4.6, 4.6]) {
        if (gap && z < gap[0] + 6 && z > gap[1] - 6) continue;
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.0, 0.12), post);
        p.position.set(x, 0.5, z);
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.13), band);
        b.position.set(x, 0.8, z);
        p.castShadow = true;
        group.add(p, b);
      }
    }
  } else {
    for (const x of [-3.5, 3.5])
      lineAlongZ(group, mark, x, zMax, zMin, 0.12, [1, 1], gap);
    if (def.cycleLane) {
      const red = new THREE.MeshStandardMaterial({
        color: 0x9c3b2f,
        roughness: wet ? 0.35 : 0.9,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      });
      for (const [a, b] of gap
        ? [
            [zMax, gap[0]],
            [gap[1], zMin],
          ]
        : [[zMax, zMin]]) {
        group.add(
          plane(
            1.9,
            (a as number) - (b as number),
            red,
            4.6,
            ((a as number) + (b as number)) / 2,
            0.009,
          ),
        );
      }
    }
    const kerbMat = new THREE.MeshStandardMaterial({
      color: 0x9a978f,
      roughness: 0.8,
    });
    const spans: [number, number][] = gap
      ? [
          [zMax, gap[0] + 3.2],
          [gap[1] - 3.2, zMin],
        ]
      : [[zMax, zMin]];
    for (const [a, b] of spans) {
      for (const side of [-1, 1]) {
        const kerb = new THREE.Mesh(
          new THREE.BoxGeometry(3.3, 0.14, a - b),
          kerbMat,
        );
        kerb.position.set(side * 7.35, 0.07, (a + b) / 2);
        kerb.receiveShadow = true;
        group.add(kerb);
      }
    }
  }

  if (jz !== undefined) {
    group.add(plane(260, 7, road, 0, jz, 0.007));
    for (let x = -130; x < 130; x += 9) {
      if (Math.abs(x) < carriage + 1) continue;
      group.add(plane(3, 0.12, mark, x, jz, 0.012));
    }
  }
}

function buildSurroundings(
  def: SceneDefinition,
  rng: Rng,
  group: THREE.Group,
  night: boolean,
) {
  const { zMin, zMax } = extent(def);
  const jz = def.junctionZ;
  const nearJunction = (z: number, margin: number) =>
    jz !== undefined && Math.abs(z - jz) < margin;
  if (def.environment === "urban") {
    const tones = [
      "#8f7c66",
      "#a08f78",
      "#7a6c5e",
      "#a39882",
      "#857a70",
      "#94836c",
      "#6f6a66",
    ];
    for (const side of [-1, 1]) {
      for (let z = zMax; z > zMin;) {
        const depth = 9 + rng() * 6;
        const width = 12 + rng() * 10;
        if (nearJunction(z - width / 2, width / 2 + 9)) {
          z -= 4;
          continue;
        }
        const height = 10 + Math.floor(rng() * 4) * 3;
        const tex = facade(
          rng,
          tones[Math.floor(rng() * tones.length)] as string,
          night,
        );
        tex.map.wrapS = THREE.RepeatWrapping;
        tex.map.repeat.set(width / 10, height / 14);
        tex.emissive.wrapS = THREE.RepeatWrapping;
        tex.emissive.repeat.copy(tex.map.repeat);
        const mat = new THREE.MeshStandardMaterial({
          map: tex.map,
          emissiveMap: tex.emissive,
          emissive: night ? 0xffffff : 0x000000,
          emissiveIntensity: night ? 0.55 : 0,
          roughness: 0.85,
        });
        const b = new THREE.Mesh(
          new THREE.BoxGeometry(depth, height, width),
          mat,
        );
        b.position.set(side * (9.2 + depth / 2), height / 2, z - width / 2);
        b.castShadow = true;
        b.receiveShadow = true;
        group.add(b);
        z -= width + 0.3;
      }
    }
    return;
  }
  const trunk = new THREE.MeshStandardMaterial({
    color: 0x4a3626,
    roughness: 0.95,
  });
  const leaves = [0x2f4a22, 0x3b5a2a, 0x29401e].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
  );
  const minX = def.environment === "motorway" ? 16 : 8;
  for (let z = zMax; z > zMin; z -= 7 + rng() * 9) {
    for (const side of [-1, 1]) {
      if (rng() < 0.35) continue;
      const x = side * (minX + rng() * 22);
      if (nearJunction(z, 12) && Math.abs(x) < 30) continue;
      const h = 5 + rng() * 6;
      const t = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.22, h * 0.45, 8),
        trunk,
      );
      t.position.set(x, h * 0.22, z);
      const crown = new THREE.Mesh(
        crownGeometry(rng, h * 0.32),
        leaves[Math.floor(rng() * 3)],
      );
      crown.position.set(x, h * 0.62, z);
      crown.scale.y = 1.25;
      t.castShadow = true;
      crown.castShadow = true;
      group.add(t, crown);
    }
  }
}

function crownGeometry(rng: Rng, radius: number): THREE.BufferGeometry {
  const geo = mergeVertices(
    new THREE.IcosahedronGeometry(radius, 3)
      .deleteAttribute("normal")
      .deleteAttribute("uv"),
  );
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.multiplyScalar(0.82 + rng() * 0.3);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildSigns(def: SceneDefinition, group: THREE.Group) {
  const pole = new THREE.MeshStandardMaterial({
    color: 0x9fa4a8,
    roughness: 0.35,
    metalness: 0.8,
  });
  for (const s of def.signs) {
    if (s.kind === "speed-limit") {
      throw new Error(
        "panneau de vitesse : rendu non pris en charge (voir docs/SCENES.md)",
      );
    }
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 2.3, 8),
      pole,
    );
    p.position.set(s.x, 1.15, s.z);
    p.castShadow = true;
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.8),
      new THREE.MeshStandardMaterial({
        map: signFace(s.kind),
        transparent: true,
        alphaTest: 0.5,
        roughness: 0.45,
      }),
    );
    face.position.set(s.x, 2.2, s.z + 0.05);
    face.castShadow = true;
    const back = new THREE.Mesh(
      new THREE.PlaneGeometry(0.8, 0.8),
      new THREE.MeshStandardMaterial({
        map: signFace(s.kind),
        color: 0x777777,
        transparent: true,
        alphaTest: 0.5,
      }),
    );
    back.rotation.y = Math.PI;
    back.position.set(s.x, 2.2, s.z + 0.04);
    group.add(p, face, back);
  }
}

function buildMarkings(def: SceneDefinition, group: THREE.Group, wet: boolean) {
  const mat = markingMaterial(wet);
  for (const m of def.markings) {
    if (m.kind === "zebra") {
      for (let x = -3.1; x <= 3.2; x += 1.0)
        group.add(plane(0.5, 3.2, mat, m.x + x, m.z, 0.013));
    } else if (m.kind === "stop-line") {
      group.add(plane(3.3, 0.5, mat, m.x + 1.75, m.z, 0.013));
    } else {
      for (let x = 0.2; x < 3.4; x += 0.9)
        group.add(plane(0.5, 0.3, mat, m.x + x + 0.25, m.z, 0.013));
    }
  }
}

function buildStreetLamps(
  def: SceneDefinition,
  group: THREE.Group,
  night: boolean,
  focusZ: number,
) {
  if (def.environment !== "urban") return;
  const { zMin, zMax } = extent(def);
  const pole = new THREE.MeshStandardMaterial({
    color: 0x3d4247,
    roughness: 0.5,
    metalness: 0.6,
  });
  const head = new THREE.MeshStandardMaterial({
    color: 0xffe2b0,
    emissive: 0xffd08a,
    emissiveIntensity: night ? 8 : 0,
  });
  let i = 0;
  for (let z = zMax; z > zMin; z -= 28) {
    const side = i++ % 2 === 0 ? 1 : -1;
    const x = side * 6.2;
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.1, 6.5, 8),
      pole,
    );
    p.position.set(x, 3.25, z);
    p.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 0.08), pole);
    arm.position.set(x - side * 0.7, 6.45, z);
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.3), head);
    h.position.set(x - side * 1.3, 6.35, z);
    group.add(p, arm, h);
    if (night && Math.abs(z - focusZ) < 60) {
      const light = new THREE.SpotLight(0xffc98a, 380, 45, 1.1, 0.6, 2);
      light.position.set(x - side * 1.3, 6.2, z);
      light.target.position.set(x - side * 2.5, 0, z);
      group.add(light, light.target);
    }
  }
}

function modelFor(a: Actor): Model {
  const color = a.color ?? "#6c7a89";
  switch (a.type) {
    case "car":
      return car(color);
    case "truck":
      return truck(color);
    case "pedestrian":
      return pedestrian(color);
    case "child":
      return pedestrian(color, 1.15);
    case "cyclist":
      return cyclist(color);
    case "ball":
      return ball(color);
  }
}

function sprayPoints(): THREE.Points {
  const count = 500;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(count * 3), 3),
  );
  const dot = document.createElement("canvas");
  dot.width = 64;
  dot.height = 64;
  const ctx = dot.getContext("2d");
  if (!ctx) throw new Error("canvas 2D indisponible");
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const mat = new THREE.PointsMaterial({
    color: 0xd8dde2,
    size: 0.9,
    map: new THREE.CanvasTexture(dot),
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

function rainLines(): THREE.LineSegments {
  const count = 4000;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(count * 6), 3),
  );
  const mat = new THREE.LineBasicMaterial({
    color: 0xb8c4cf,
    transparent: true,
    opacity: 0.32,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  return lines;
}

declare global {
  interface Window {
    setupScene: (def: SceneDefinition, width: number, height: number) => void;
    renderAt: (choiceId: string | null, camera: Camera, t: number) => string;
  }
}

window.setupScene = (def, width, height) => {
  const rng = seeded(20261222);
  const canvas = document.getElementById("c") as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(width, height, false);
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const night = def.time === "night";
  const dusk = def.time === "dusk";
  const wet = def.weather === "rain";
  const overcast = def.weather !== "clear";

  // Sky and image-based lighting.
  const sky = new Sky();
  sky.scale.setScalar(10000);
  const elevation = night ? -8 : dusk ? 4 : 38;
  const phi = THREE.MathUtils.degToRad(90 - elevation);
  const theta = THREE.MathUtils.degToRad(dusk ? 235 : 150);
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
  const u = sky.material.uniforms;
  u["sunPosition"]!.value.copy(sunDir);
  u["turbidity"]!.value = overcast ? 18 : 6;
  u["rayleigh"]!.value = overcast ? 0.6 : dusk ? 2.5 : 1.4;
  u["mieCoefficient"]!.value = 0.006;
  u["mieDirectionalG"]!.value = 0.85;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  if (overcast || night) {
    // Overcast or night: a uniform sky, brighter overhead than at the horizon.
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(100, 32, 16),
      new THREE.MeshBasicMaterial({
        color: night ? 0x0a0d12 : def.weather === "fog" ? 0x8e949a : 0x6f767e,
        side: THREE.BackSide,
      }),
    );
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(99, 32),
      new THREE.MeshBasicMaterial({ color: 0x1d1f20 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -1;
    skyScene.add(dome, ground);
  } else {
    skyScene.add(sky);
  }
  const env = pmrem.fromScene(skyScene).texture;
  scene.environment = env;
  scene.environmentIntensity = night
    ? 0.03
    : overcast
      ? 0.45
      : dusk
        ? 0.55
        : 0.35;

  const fogColor = new THREE.Color(
    night
      ? 0x0b0e14
      : def.weather === "fog"
        ? 0xaeb4ba
        : wet
          ? 0x8d949c
          : dusk
            ? 0xd9a882
            : 0xbfd0e0,
  );
  if (overcast || night) {
    scene.background = fogColor;
  } else {
    scene.add(sky);
  }
  scene.fog = new THREE.FogExp2(
    fogColor,
    def.weather === "fog" ? 0.028 : wet ? 0.011 : night ? 0.01 : 0.0025,
  );

  renderer.toneMappingExposure = night
    ? 1.1
    : def.weather === "fog"
      ? 0.7
      : wet
        ? 0.75
        : dusk
          ? 0.85
          : 0.6;

  const hemi = new THREE.HemisphereLight(
    night ? 0x22304a : 0xcfdcf0,
    night ? 0x050505 : 0x5b5242,
    night ? 0.06 : overcast ? 1.1 : dusk ? 0.7 : 0.32,
  );
  scene.add(hemi);
  let sun: THREE.DirectionalLight | null = null;
  if (!night) {
    sun = new THREE.DirectionalLight(
      dusk ? 0xffb27a : 0xfff1df,
      overcast ? 0.7 : dusk ? 1.9 : 2.6,
    );
    sun.position.copy(sunDir).multiplyScalar(80);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = sun.shadow.camera;
    s.left = -45;
    s.right = 45;
    s.top = 45;
    s.bottom = -45;
    s.near = 1;
    s.far = 250;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
  } else {
    const moon = new THREE.DirectionalLight(0x8ea4c8, 0.12);
    moon.position.set(-30, 60, 20);
    scene.add(moon);
  }

  const group = new THREE.Group();
  scene.add(group);
  buildRoad(def, rng, group, wet);
  buildSurroundings(def, rng, group, night);
  buildSigns(def, group);
  buildMarkings(def, group, wet);
  const focus = pointAt(def.ego.path, distanceAt(def.ego.keys, def.decisionAt));
  buildStreetLamps(def, group, night, focus.z);

  for (const p of def.parked) {
    const m = car(p.color ?? "#8a8f94");
    m.update({ distance: 0, speed: 0, braking: false, lightsOn: false });
    m.root.position.set(p.x, 0, p.z);
    group.add(m.root);
  }

  const lightsOn = night || overcast || dusk;
  const ego = car(def.ego.color ?? "#2f3e4c");
  scene.add(ego.root);
  const egoLights: THREE.SpotLight[] = [];
  if (night || def.weather === "fog") {
    for (const side of [-0.6, 0.6]) {
      const l = new THREE.SpotLight(
        0xfff1dc,
        night ? 2600 : 600,
        90,
        0.42,
        0.5,
        2,
      );
      l.position.set(side, 0.75, -2.1);
      l.target.position.set(side * 2, 0, -30);
      if (side < 0) {
        l.castShadow = true;
        l.shadow.mapSize.set(1024, 1024);
        l.shadow.bias = -0.0005;
      }
      ego.root.add(l, l.target);
      egoLights.push(l);
    }
  }

  const others = new Map<string, Model>();
  const spray = new Map<string, THREE.Points>();
  for (const a of def.actors) {
    const m = modelFor(a);
    scene.add(m.root);
    others.set(a.id, m);
    if (wet && a.type === "truck") {
      const p = sprayPoints();
      scene.add(p);
      spray.set(a.id, p);
    }
  }

  const rain = wet ? rainLines() : null;
  if (rain) scene.add(rain);

  const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 1500);
  const dashboard = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 0.3, 0.6),
    new THREE.MeshStandardMaterial({
      color: 0x060606,
      roughness: 0.95,
      envMapIntensity: 0.1,
    }),
  );
  dashboard.position.set(0.15, -0.55, -1.05);
  dashboard.rotation.x = 0.12;
  dashboard.name = "dashboard";
  camera.add(dashboard);
  scene.add(camera);
  world = {
    def,
    scene,
    camera,
    renderer,
    sun,
    ego,
    egoLights,
    others,
    rain,
    spray,
    lightsOn,
  };
};

function place(model: Model, actor: Actor, t: number, lightsOn: boolean) {
  const s = distanceAt(actor.keys, t);
  const pose = smoothedPose(actor.path, s);
  model.root.position.set(pose.x, 0, pose.z);
  model.root.rotation.y = pose.heading;
  model.update({
    distance: s,
    speed: speedOf(actor, t),
    braking: isBraking(actor, t),
    lightsOn,
  });
  return pose;
}

function updateRain(w: World, t: number) {
  if (!w.rain) return;
  const pos = w.rain.geometry.getAttribute("position") as THREE.BufferAttribute;
  const rng = seeded(7);
  const c = w.camera.position;
  const n = pos.count / 2;
  for (let i = 0; i < n; i++) {
    const ox = (rng() - 0.5) * 40;
    const oz = (rng() - 0.5) * 60;
    const y0 = rng() * 18;
    const y = (((y0 - t * 9) % 18) + 18) % 18;
    const x = c.x + ox;
    const z = c.z + oz;
    pos.setXYZ(i * 2, x, y, z);
    pos.setXYZ(i * 2 + 1, x + 0.04, y + 0.55, z + 0.08);
  }
  pos.needsUpdate = true;
}

function updateSpray(w: World, actors: Actor[], t: number) {
  for (const [id, points] of w.spray) {
    const actor = actors.find((a) => a.id === id);
    const model = w.others.get(id);
    if (!actor || !model) continue;
    const pos = points.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    const rng = seeded(11);
    const root = model.root.position;
    for (let i = 0; i < pos.count; i++) {
      const life = (rng() + t * 1.7) % 1;
      const side = rng() < 0.5 ? -1 : 1;
      pos.setXYZ(
        i,
        root.x + side * (0.9 + rng() * 0.8 + life * 0.6),
        0.2 + life * 2.4 * rng(),
        root.z + 3 + life * 9,
      );
    }
    pos.needsUpdate = true;
  }
}

window.renderAt = (choiceId, cameraKind, t) => {
  const w = world;
  if (!w) throw new Error("scène non préparée");
  const choice =
    choiceId === null
      ? null
      : (w.def.choices.find((c) => c.id === choiceId) ?? null);
  const { ego, others } = actorsFor(w.def, choice);
  const pose = place(w.ego, ego, t, w.lightsOn);
  for (const a of others) {
    const m = w.others.get(a.id);
    if (m) place(m, a, t, w.lightsOn);
  }

  const cam = w.camera;
  if (cameraKind === "driver") {
    w.ego.root.visible = false;
    w.camera.getObjectByName("dashboard")!.visible = true;
    const sin = Math.sin(pose.heading);
    const cos = Math.cos(pose.heading);
    // Driver's seat: left of centre, behind the front axle (car local x -0.38, z +0.25).
    const lx = -0.38;
    const lz = 0.25;
    cam.position.set(
      pose.x + lx * cos + lz * sin,
      1.3,
      pose.z - lx * sin + lz * cos,
    );
    cam.lookAt(cam.position.x - sin * 20, 1.0, cam.position.z - cos * 20);
  } else {
    w.ego.root.visible = true;
    w.camera.getObjectByName("dashboard")!.visible = false;
    const a = w.def.altCamera;
    const dx = a.follow ? pose.x : 0;
    const dz = a.follow ? pose.z : 0;
    cam.position.set(a.position[0] + dx, a.position[1], a.position[2] + dz);
    cam.lookAt(a.lookAt[0] + dx, a.lookAt[1], a.lookAt[2] + dz);
  }
  cam.updateMatrixWorld();

  if (w.sun) {
    const ahead = new THREE.Vector3();
    cam.getWorldDirection(ahead);
    const focus = cam.position
      .clone()
      .addScaledVector(ahead.setY(0).normalize(), 28);
    focus.y = 0;
    const offset = w.sun.position
      .clone()
      .sub(w.sun.target.position)
      .normalize()
      .multiplyScalar(90);
    w.sun.target.position.copy(focus);
    w.sun.position.copy(focus).add(offset);
    w.sun.target.updateMatrixWorld();
  }

  updateRain(w, t);
  updateSpray(w, others, t);
  w.renderer.render(w.scene, cam);
  return w.renderer.domElement.toDataURL("image/jpeg", 0.92);
};
