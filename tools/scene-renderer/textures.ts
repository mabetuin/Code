import * as THREE from "three";

/** Procedural textures, drawn on canvases: no image file, no third-party asset. */
export type Rng = () => number;

export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas 2D indisponible");
  return [c, ctx];
}

function finish(
  c: HTMLCanvasElement,
  repeat: [number, number],
  color: boolean,
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Asphalt colour and roughness: aggregate grain, patches, wear in the wheel tracks. */
export function asphalt(rng: Rng, wet: boolean, repeat: [number, number]) {
  const size = 512;
  const [c, ctx] = canvas(size);
  const [r, rctx] = canvas(size);
  ctx.fillStyle = "#3a3a3c";
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = wet ? "#8a8a8a" : "#d8d8d8";
  rctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 60; i++) {
    const g = 48 + Math.floor(rng() * 18);
    ctx.fillStyle = `rgba(${g},${g},${g + 2},0.35)`;
    ctx.beginPath();
    ctx.ellipse(
      rng() * size,
      rng() * size,
      20 + rng() * 70,
      10 + rng() * 40,
      rng() * 3,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    if (wet) {
      rctx.fillStyle = "rgba(40,40,40,0.5)";
      rctx.beginPath();
      rctx.ellipse(
        rng() * size,
        rng() * size,
        10 + rng() * 40,
        5 + rng() * 20,
        rng() * 3,
        0,
        Math.PI * 2,
      );
      rctx.fill();
    }
  }
  for (let i = 0; i < 26000; i++) {
    const g = Math.floor(30 + rng() * 70);
    ctx.fillStyle = `rgb(${g},${g},${g})`;
    const s = rng() < 0.9 ? 1 : 2;
    const x = rng() * size;
    const y = rng() * size;
    ctx.fillRect(x, y, s, s);
    const rv = Math.floor((wet ? 110 : 180) + rng() * 70);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, s, s);
  }
  return {
    map: finish(c, repeat, true),
    roughnessMap: finish(r, repeat, false),
  };
}

/** Grass or verge: fine, irregular green-brown noise. */
export function grass(rng: Rng, repeat: [number, number]) {
  const size = 256;
  const [c, ctx] = canvas(size);
  ctx.fillStyle = "#4b5e2e";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const g = 70 + Math.floor(rng() * 60);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.75)},${g},${Math.floor(g * 0.4)})`;
    ctx.fillRect(rng() * size, rng() * size, 1, 2 + rng() * 3);
  }
  return finish(c, repeat, true);
}

/** Paving slabs for pavements. */
export function paving(rng: Rng, repeat: [number, number]) {
  const size = 256;
  const [c, ctx] = canvas(size);
  ctx.fillStyle = "#5e5b57";
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const g = 96 + Math.floor(rng() * 22);
      ctx.fillStyle = `rgb(${g},${g - 3},${g - 8})`;
      ctx.fillRect(x * 64 + 1, y * 64 + 1, 62, 62);
    }
  }
  for (let i = 0; i < 5000; i++) {
    const g = 110 + Math.floor(rng() * 60);
    ctx.fillStyle = `rgba(${g},${g},${g},0.5)`;
    ctx.fillRect(rng() * size, rng() * size, 1, 1);
  }
  return finish(c, repeat, true);
}

/** Building facade: rows of windows, some lit at night. */
export function facade(rng: Rng, base: string, night: boolean) {
  const w = 256;
  const h = 512;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas 2D indisponible");
  const e = document.createElement("canvas");
  e.width = w;
  e.height = h;
  const ectx = e.getContext("2d");
  if (!ectx) throw new Error("canvas 2D indisponible");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  ectx.fillStyle = "#000";
  ectx.fillRect(0, 0, w, h);
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rng() * 0.08})`;
    ctx.fillRect(rng() * w, rng() * h, 2, 2);
  }
  for (let floor = 0; floor < 5; floor++) {
    for (let col = 0; col < 4; col++) {
      const x = 22 + col * 58;
      const y = 30 + floor * 98;
      ctx.fillStyle = "#1d2a33";
      ctx.fillRect(x, y, 36, 58);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(x + 2, y + 2, 14, 54);
      ctx.fillStyle = "#b9b3a6";
      ctx.fillRect(x - 3, y + 58, 42, 5);
      if (night && rng() < 0.35) {
        ectx.fillStyle = rng() < 0.5 ? "#ffcf8a" : "#ffe7b8";
        ectx.fillRect(x, y, 36, 58);
      }
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const emissive = new THREE.CanvasTexture(e);
  emissive.colorSpace = THREE.SRGBColorSpace;
  return { map, emissive };
}

/** Road sign faces (original drawings of the standard shapes). */
export function signFace(kind: string): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = canvas(size);
  ctx.clearRect(0, 0, size, size);
  const mid = size / 2;
  const poly = (n: number, r: number, rot: number) => {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + (i * 2 * Math.PI) / n;
      ctx.lineTo(mid + r * Math.cos(a), mid + r * Math.sin(a));
    }
    ctx.closePath();
  };
  switch (kind) {
    case "stop":
      ctx.fillStyle = "#ffffff";
      poly(8, 124, Math.PI / 8);
      ctx.fill();
      ctx.fillStyle = "#c8102e";
      poly(8, 114, Math.PI / 8);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 74px Arial, Helvetica, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("STOP", mid, mid + 4);
      break;
    case "give-way":
      ctx.fillStyle = "#c8102e";
      poly(3, 124, Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      poly(3, 84, Math.PI / 2);
      ctx.fill();
      break;
    case "priority-road":
      ctx.fillStyle = "#ffffff";
      poly(4, 124, 0);
      ctx.fill();
      ctx.fillStyle = "#f2b705";
      poly(4, 84, 0);
      ctx.fill();
      break;
    case "no-overtaking":
      ctx.fillStyle = "#c8102e";
      ctx.beginPath();
      ctx.arc(mid, mid, 124, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(mid, mid, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c8102e";
      ctx.fillRect(mid - 60, mid - 20, 44, 50);
      ctx.fillStyle = "#222";
      ctx.fillRect(mid + 16, mid - 20, 44, 50);
      break;
    case "pedestrian-crossing":
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(4, 4, size - 8, size - 8);
      ctx.fillStyle = "#1f5fbf";
      ctx.fillRect(14, 14, size - 28, size - 28);
      ctx.fillStyle = "#ffffff";
      poly(3, 104, -Math.PI / 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      for (let i = 0; i < 4; i++) ctx.fillRect(68 + i * 32, 188, 18, 12);
      ctx.beginPath();
      ctx.arc(mid + 6, 92, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = "#111";
      ctx.beginPath();
      ctx.moveTo(mid + 2, 108);
      ctx.lineTo(mid - 4, 148);
      ctx.lineTo(mid - 22, 178);
      ctx.moveTo(mid - 4, 148);
      ctx.lineTo(mid + 18, 178);
      ctx.moveTo(mid - 20, 128);
      ctx.lineTo(mid + 24, 124);
      ctx.stroke();
      break;
    default:
      throw new Error(`panneau non pris en charge par le rendu : ${kind}`);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
