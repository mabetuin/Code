import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * Road users built by code (no third-party model). Each model faces -z at
 * rest and exposes update(): distance travelled, speed and braking drive the
 * wheels, legs, pedals and lights.
 */
export type Model = {
  root: THREE.Group;
  /** Parts hidden in the driver's view (roof and pillars of the ego car). */
  cabin?: THREE.Object3D;
  update: (state: {
    distance: number;
    speed: number;
    braking: boolean;
    lightsOn: boolean;
  }) => void;
};

function shadowed<T extends THREE.Object3D>(o: T): T {
  o.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      c.castShadow = true;
      c.receiveShadow = true;
    }
  });
  return o;
}

const tyre = new THREE.MeshStandardMaterial({
  color: 0x151515,
  roughness: 0.9,
});
const rim = new THREE.MeshStandardMaterial({
  color: 0xb8bcc2,
  roughness: 0.3,
  metalness: 0.9,
});
const glass = new THREE.MeshPhysicalMaterial({
  color: 0x0d1419,
  roughness: 0.05,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  envMapIntensity: 0.9,
});
const trim = new THREE.MeshStandardMaterial({
  color: 0x1b1b1b,
  roughness: 0.6,
});

function wheel(radius: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const t = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 24),
    tyre,
  );
  t.rotation.z = Math.PI / 2;
  const r = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.02, 12),
    rim,
  );
  r.rotation.z = Math.PI / 2;
  g.add(t, r);
  return g;
}

function lamp(
  color: number,
  w: number,
  h: number,
): THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial> {
  return new THREE.Mesh(
    new THREE.BoxGeometry(w, h, 0.04),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0,
      roughness: 0.2,
    }),
  );
}

export function car(color: string): Model {
  const root = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.32,
    metalness: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(1.82, 0.72, 4.4, 4, 0.16),
    paint,
  );
  body.position.y = 0.66;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.18, 4.2), trim);
  skirt.position.y = 0.36;
  const cabin = new THREE.Group();
  const roof = new THREE.Mesh(
    new RoundedBoxGeometry(1.6, 0.6, 2.3, 4, 0.2),
    glass,
  );
  roof.position.set(0, 1.25, 0.25);
  const roofTop = new THREE.Mesh(
    new RoundedBoxGeometry(1.5, 0.06, 1.8, 2, 0.03),
    paint,
  );
  roofTop.position.set(0, 1.56, 0.35);
  cabin.add(roof, roofTop);
  const wheels: THREE.Group[] = [];
  for (const [x, z] of [
    [-0.82, -1.38],
    [0.82, -1.38],
    [-0.82, 1.35],
    [0.82, 1.35],
  ] as const) {
    const w = wheel(0.33, 0.24);
    w.position.set(x, 0.33, z);
    wheels.push(w);
    root.add(w);
  }
  const head = [lamp(0xfff4dc, 0.42, 0.12), lamp(0xfff4dc, 0.42, 0.12)];
  head[0]!.position.set(-0.6, 0.78, -2.21);
  head[1]!.position.set(0.6, 0.78, -2.21);
  const tail = [lamp(0xd0151c, 0.4, 0.12), lamp(0xd0151c, 0.4, 0.12)];
  tail[0]!.position.set(-0.62, 0.82, 2.21);
  tail[1]!.position.set(0.62, 0.82, 2.21);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.12, 0.02),
    new THREE.MeshStandardMaterial({ color: 0xf2f2f2 }),
  );
  plate.position.set(0, 0.5, 2.21);
  root.add(body, skirt, cabin, ...head, ...tail, plate);
  shadowed(root);
  return {
    root,
    cabin,
    update: ({ distance, braking, lightsOn }) => {
      for (const w of wheels) w.rotation.x = -distance / 0.33;
      for (const h of head) h.material.emissiveIntensity = lightsOn ? 6 : 0.2;
      for (const t of tail)
        t.material.emissiveIntensity = braking ? 9 : lightsOn ? 2.5 : 0;
    },
  };
}

export function truck(color: string): Model {
  const root = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.2,
  });
  const cab = new THREE.Mesh(
    new RoundedBoxGeometry(2.45, 2.7, 2.2, 3, 0.15),
    new THREE.MeshPhysicalMaterial({
      color: 0x2c3e50,
      roughness: 0.35,
      metalness: 0.4,
      clearcoat: 0.8,
    }),
  );
  cab.position.set(0, 1.9, -4.6);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.05), glass);
  screen.position.set(0, 2.5, -5.72);
  const box = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.0, 8.4), paint);
  box.position.set(0, 2.2, 0.9);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.4, 11), trim);
  chassis.position.set(0, 0.75, -0.3);
  const wheels: THREE.Group[] = [];
  for (const z of [-4.6, 2.4, 3.8]) {
    for (const x of [-1.05, 1.05]) {
      const w = wheel(0.5, 0.4);
      w.position.set(x, 0.5, z);
      wheels.push(w);
      root.add(w);
    }
  }
  const tail = [lamp(0xd0151c, 0.3, 0.2), lamp(0xd0151c, 0.3, 0.2)];
  tail[0]!.position.set(-1.0, 1.0, 5.12);
  tail[1]!.position.set(1.0, 1.0, 5.12);
  root.add(cab, screen, box, chassis, ...tail);
  shadowed(root);
  return {
    root,
    update: ({ distance, braking, lightsOn }) => {
      for (const w of wheels) w.rotation.x = -distance / 0.5;
      for (const t of tail)
        t.material.emissiveIntensity = braking ? 9 : lightsOn ? 2.5 : 0;
    },
  };
}

function person(
  height: number,
  shirt: string,
  trousers: string,
): { group: THREE.Group; legs: THREE.Object3D[]; arms: THREE.Object3D[] } {
  const k = height / 1.75;
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({
    color: 0xc99a7a,
    roughness: 0.7,
  });
  const cloth = new THREE.MeshStandardMaterial({
    color: shirt,
    roughness: 0.85,
  });
  const legCloth = new THREE.MeshStandardMaterial({
    color: trousers,
    roughness: 0.85,
  });
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.19 * k, 0.5 * k, 6, 12),
    cloth,
  );
  torso.position.y = 1.25 * k;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.115 * k, 16, 12),
    skin,
  );
  head.position.y = 1.64 * k;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.12 * k, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.9 }),
  );
  hair.position.y = 1.66 * k;
  g.add(torso, head, hair);
  const legs: THREE.Object3D[] = [];
  const arms: THREE.Object3D[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1 * k, 0.9 * k, 0);
    const leg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.075 * k, 0.72 * k, 4, 8),
      legCloth,
    );
    leg.position.y = -0.44 * k;
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.11 * k, 0.08 * k, 0.26 * k),
      trim,
    );
    shoe.position.set(0, -0.86 * k, -0.05 * k);
    hip.add(leg, shoe);
    legs.push(hip);
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.25 * k, 1.47 * k, 0);
    const arm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.055 * k, 0.55 * k, 4, 8),
      cloth,
    );
    arm.position.y = -0.32 * k;
    shoulder.add(arm);
    arms.push(shoulder);
    g.add(hip, shoulder);
  }
  return { group: shadowed(g), legs, arms };
}

export function pedestrian(shirt: string, height = 1.75): Model {
  const root = new THREE.Group();
  const p = person(height, shirt, "#2f3640");
  root.add(p.group);
  const stride = height * 0.42;
  return {
    root,
    update: ({ distance, speed }) => {
      const swing =
        speed > 0.1 ? Math.sin((distance / stride) * Math.PI) * 0.5 : 0;
      p.legs[0]!.rotation.x = swing;
      p.legs[1]!.rotation.x = -swing;
      p.arms[0]!.rotation.x = -swing * 0.8;
      p.arms[1]!.rotation.x = swing * 0.8;
    },
  };
}

export function cyclist(jersey: string): Model {
  const root = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x9aa3ab,
    roughness: 0.3,
    metalness: 0.8,
  });
  const wheels: THREE.Mesh[] = [];
  for (const z of [-0.55, 0.55]) {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.025, 8, 32), tyre);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.36, z);
    const spokes = new THREE.Mesh(
      new THREE.CircleGeometry(0.32, 16),
      new THREE.MeshStandardMaterial({
        color: 0x777777,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      }),
    );
    w.add(spokes);
    wheels.push(w);
    root.add(w);
  }
  const tube = (a: THREE.Vector3, b: THREE.Vector3) => {
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, len, 6),
      frameMat,
    );
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      b.clone().sub(a).normalize(),
    );
    root.add(m);
  };
  const crank = new THREE.Vector3(0, 0.36, 0.05);
  const seat = new THREE.Vector3(0, 0.92, 0.22);
  const head = new THREE.Vector3(0, 0.95, -0.42);
  tube(new THREE.Vector3(0, 0.36, 0.55), crank);
  tube(crank, seat);
  tube(seat, head);
  tube(crank, head);
  tube(head, new THREE.Vector3(0, 0.36, -0.55));
  tube(new THREE.Vector3(0, 0.36, 0.55), seat);
  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.55, 6),
    trim,
  );
  bar.rotation.z = Math.PI / 2;
  bar.position.copy(head).setY(1.02);
  root.add(bar);
  const rider = person(1.72, jersey, "#20262c");
  rider.group.position.set(0, 0.1, 0.18);
  rider.group.rotation.x = -0.35;
  for (const a of rider.arms) a.rotation.x = -1.1;
  root.add(rider.group);
  const lampRear = lamp(0xd0151c, 0.06, 0.05);
  lampRear.position.set(0, 0.85, 0.42);
  root.add(lampRear);
  shadowed(root);
  return {
    root,
    update: ({ distance, lightsOn }) => {
      for (const w of wheels) w.rotation.x = -distance / 0.34;
      const phase = (distance / 2.1) * Math.PI * 2;
      rider.legs[0]!.rotation.x = -1.0 + Math.sin(phase) * 0.45;
      rider.legs[1]!.rotation.x = -1.0 - Math.sin(phase) * 0.45;
      lampRear.material.emissiveIntensity = lightsOn ? 4 : 0;
    },
  };
}

export function ball(color: string): Model {
  const root = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.11, 24, 16);
  const mat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.35,
    clearcoat: 0.6,
  });
  const b = new THREE.Mesh(geo, mat);
  b.position.y = 0.11;
  const seam = new THREE.Mesh(
    new THREE.TorusGeometry(0.111, 0.008, 6, 32),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  b.add(seam);
  root.add(shadowed(b));
  return {
    root,
    update: ({ distance }) => {
      b.rotation.x = -distance / 0.11;
      b.position.y =
        0.11 +
        Math.abs(Math.sin(distance * 1.4)) *
          0.12 *
          Math.max(0, 1 - distance / 8);
    },
  };
}
