import * as THREE from "three";
import { IGNIS_KEPLER_CONSTANT } from "../data/universeData";
import {
  createAsteroidTextures,
  createGlowTexture,
  createVolcanicTextures,
} from "./proceduralTextures";

export type IgnisPhase = "collision" | "merged";
export type IgnisStage = "contact" | "shatter" | "accretion" | "merged";

export interface IgnisLabelTarget {
  id: string;
  name: string;
  pos: THREE.Vector3;
  accentColor: string;
}

export interface IgnisSystemRig {
  root: THREE.Group;
  starLight: THREE.PointLight;
  update: (elapsed: number, delta: number, progress: number, timeScale?: number) => void;
  getPhaseBlend: () => number; // 0..1 continuous timeline progress
  getStage: (progress: number) => IgnisStage;
  getLabelTargets: (progress: number) => IgnisLabelTarget[];
  getLivePositions: (out: Map<string, THREE.Vector3>) => void;
  getClickProxies: () => THREE.Mesh[];
  dispose: () => void;
}

export function getIgnisStageFromProgress(progress: number): IgnisStage {
  if (progress < 0.25) return "contact";
  if (progress < 0.5) return "shatter";
  if (progress < 0.78) return "accretion";
  return "merged";
}

export function formatIgnisTimeLapseClock(progress: number): string {
  const p = Math.max(0, Math.min(1, progress));
  let totalSeconds = 0;
  if (p <= 0.25) {
    totalSeconds = (p / 0.25) * (45 * 60);
  } else if (p <= 0.5) {
    totalSeconds = 45 * 60 + ((p - 0.25) / 0.25) * (105 * 60);
  } else if (p <= 0.78) {
    totalSeconds = 150 * 60 + ((p - 0.5) / 0.28) * (330 * 60);
  } else {
    totalSeconds = 480 * 60;
  }
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function getIgnisStageShortLabel(stage: IgnisStage): string {
  switch (stage) {
    case "contact":
      return "TEMAS VE ŞOK DALGASI";
    case "shatter":
      return "PARÇALANMA VE PÜSKÜRME";
    case "accretion":
      return "YIĞILMA VE ENKAZ HALKASI";
    case "merged":
      return "PYRO-TERRA VE UYDU PYROLUNA";
  }
}

function smooth(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createFresnelGlowMaterial(
  hex: string,
  intensity: number,
  power = 2.6
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(hex) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = pow(clamp(1.0 - dot(vNormal, vViewDir), 0.0, 1.0), uPower);
        gl_FragColor = vec4(uColor * uIntensity, rim * uIntensity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

function createStarPlasmaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 p = vUv * 12.0;
        float n = noise(p + vec2(uTime * 0.25, uTime * 0.14)) * 0.55
                + noise(p * 2.1 - vec2(uTime * 0.18, uTime * 0.3)) * 0.30
                + noise(p * 4.2 + uTime * 0.22) * 0.15;
        float ndv = clamp(dot(vNormal, vViewDir), 0.0, 1.0);
        vec3 rim = vec3(1.0, 0.56, 0.14);
        vec3 mid = vec3(1.0, 0.88, 0.48);
        vec3 hot = vec3(1.0, 0.99, 0.90);
        vec3 core = mix(rim, mid, smoothstep(0.05, 0.55, n * 0.5 + ndv * 0.68));
        core = mix(core, hot, smoothstep(0.55, 0.92, n * 0.6 + ndv * 0.55));
        gl_FragColor = vec4(core * 1.55, 1.0);
      }
    `,
  });
}

function createDebrisDiskShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.92 },
      uHeat: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uHeat;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float r = length(vLocalPos.xy);
        float rn = clamp((r - 25.0) / 22.0, 0.0, 1.0);
        float angle = atan(vLocalPos.y, vLocalPos.x);
        float swirl = angle + rn * 4.5 - uTime * (0.28 - rn * 0.14);

        float bands = 0.5 + 0.5 * sin(rn * 48.0 + sin(swirl * 2.0) * 0.8);
        float gaps = smoothstep(0.18, 0.68, 0.5 + 0.5 * sin(rn * 18.0 + 0.7));
        float fine = noise(vec2(rn * 28.0, swirl * 5.0));
        float streak = noise(vec2(rn * 12.0, swirl * 10.0));
        float dust = smoothstep(0.02, 0.16, rn) * (1.0 - smoothstep(0.76, 1.0, rn));

        float hot = pow(clamp(bands * 0.5 + fine * 0.5, 0.0, 1.0), 1.5) * (1.0 - rn * 0.55) * uHeat;
        vec3 ashDust = vec3(0.42, 0.36, 0.32);
        vec3 amber = vec3(0.95, 0.44, 0.16);
        vec3 silverGold = vec3(1.0, 0.86, 0.64);

        vec3 col = mix(ashDust, amber, smoothstep(0.22, 0.68, hot + streak * 0.22) * (0.35 + 0.65 * uHeat));
        col = mix(col, silverGold, smoothstep(0.62, 0.96, hot + (1.0 - rn) * 0.25));

        float alpha = dust * (0.2 + bands * 0.26 + hot * 0.45) * (0.45 + 0.55 * gaps) * uOpacity;
        gl_FragColor = vec4(col * (0.95 + hot * 0.38), clamp(alpha, 0.0, 0.9));
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rand = mulberry32(7731);
  for (let i = 0; i < 18; i++) {
    const ox = size * 0.5 + (rand() - 0.5) * size * 0.32;
    const oy = size * 0.5 + (rand() - 0.5) * size * 0.32;
    const r = size * (0.16 + rand() * 0.22);
    const g = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
    const v = Math.round(215 + rand() * 40);
    g.addColorStop(0, `rgba(${v},${v},${v},0.28)`);
    g.addColorStop(0.55, `rgba(${v},${v},${v},0.12)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFlameJetTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const rand = mulberry32(5512);
  const core = ctx.createLinearGradient(w * 0.5, h, w * 0.5, 0);
  core.addColorStop(0.0, "rgba(255, 250, 210, 0.96)");
  core.addColorStop(0.28, "rgba(255, 178, 52, 0.88)");
  core.addColorStop(0.68, "rgba(245, 86, 16, 0.48)");
  core.addColorStop(1.0, "rgba(180, 32, 0, 0)");

  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    const py = h * (0.94 - t * 0.86);
    const px = w * 0.5 + (rand() - 0.5) * (10 + t * 22);
    const rx = (18 + t * 28) * (0.7 + rand() * 0.5);
    const ry = 22 + t * 34;
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(rx / 24, ry / 24);
    ctx.fillStyle = core;
    ctx.globalAlpha = 0.25 + (1 - t) * 0.45;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const streak = ctx.createRadialGradient(w * 0.5, h * 0.86, 2, w * 0.5, h * 0.65, h * 0.42);
  streak.addColorStop(0, "rgba(255, 255, 232, 0.98)");
  streak.addColorStop(0.35, "rgba(255, 204, 72, 0.68)");
  streak.addColorStop(1, "rgba(255, 92, 16, 0)");
  ctx.globalAlpha = 1;
  ctx.fillStyle = streak;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 36; i++) {
    const sy = rand() * h * 0.85;
    const spread = (1 - sy / h) * w * 0.42 + 8;
    const sx = w * 0.5 + (rand() - 0.5) * spread * 2;
    const sr = 1 + rand() * 2.1;
    ctx.fillStyle = `rgba(255, ${185 + Math.floor(rand() * 65)}, 80, ${0.4 + rand() * 0.55})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBluePlasmaCrackTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = w;
  baseCanvas.height = h;
  const bCtx = baseCanvas.getContext("2d")!;

  const emCanvas = document.createElement("canvas");
  emCanvas.width = w;
  emCanvas.height = h;
  const eCtx = emCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext("2d")!;

  bCtx.fillStyle = "#2b211f";
  bCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, w, h);
  bumpCtx.fillStyle = "#888888";
  bumpCtx.fillRect(0, 0, w, h);

  const rand = mulberry32(9904);
  for (let i = 0; i < 420; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 10 + rand() * 48;
    const shade = Math.round(32 + rand() * 48);
    const redBoost = Math.round(rand() * 24);
    bCtx.fillStyle = `rgba(${shade + redBoost}, ${shade + 4}, ${shade + 6}, 0.45)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    const bv = Math.round(90 + rand() * 110);
    bumpCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  const drawCrack = (
    x0: number,
    y0: number,
    steps: number,
    stepLen: number,
    angle: number,
    colorOuter: string,
    colorCore: string,
    width: number
  ) => {
    let x = x0;
    let y = y0;
    let a = angle;
    const pts: Array<[number, number]> = [[x, y]];
    for (let i = 0; i < steps; i++) {
      a += (rand() - 0.5) * 1.15;
      x += Math.cos(a) * stepLen;
      y += Math.sin(a) * stepLen;
      pts.push([x, y]);
    }
    const stroke = (ctx: CanvasRenderingContext2D, c: string, lw: number) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
    };
    stroke(eCtx, colorOuter, width * 2.8);
    stroke(eCtx, colorCore, width);
    stroke(bCtx, colorOuter, width * 1.6);
    stroke(bumpCtx, "#141414", width * 2.2);
  };

  for (let i = 0; i < 26; i++) {
    drawCrack(
      rand() * w,
      rand() * h,
      10 + Math.floor(rand() * 12),
      10 + rand() * 12,
      rand() * Math.PI * 2,
      "rgba(255, 92, 16, 0.72)",
      "rgba(255, 214, 110, 0.96)",
      2.0 + rand() * 2.2
    );
  }

  for (let i = 0; i < 20; i++) {
    drawCrack(
      rand() * w,
      h * (0.28 + rand() * 0.44),
      12 + Math.floor(rand() * 16),
      12 + rand() * 14,
      (rand() - 0.5) * 1.4 + (rand() < 0.5 ? 0 : Math.PI),
      "rgba(28, 152, 255, 0.85)",
      "rgba(205, 246, 255, 1.0)",
      2.2 + rand() * 2.6
    );
  }

  const map = new THREE.CanvasTexture(baseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = anisotropy;
  return { map, emissiveMap, bumpMap };
}

function createCinderAshTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = w;
  baseCanvas.height = h;
  const bCtx = baseCanvas.getContext("2d")!;

  const emCanvas = document.createElement("canvas");
  emCanvas.width = w;
  emCanvas.height = h;
  const eCtx = emCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext("2d")!;

  bCtx.fillStyle = "#363130";
  bCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, w, h);
  bumpCtx.fillStyle = "#7c7c7c";
  bumpCtx.fillRect(0, 0, w, h);

  const rand = mulberry32(3147);
  for (let i = 0; i < 480; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 6 + rand() * 44;
    const s = Math.round(38 + rand() * 58);
    bCtx.fillStyle = `rgba(${s + 6}, ${s + 2}, ${s}, 0.5)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    const bv = Math.round(65 + rand() * 130);
    bumpCtx.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r * 0.9, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  for (let i = 0; i < 32; i++) {
    let x = rand() * w;
    let y = rand() * h;
    let a = rand() * Math.PI * 2;
    eCtx.beginPath();
    bumpCtx.beginPath();
    eCtx.moveTo(x, y);
    bumpCtx.moveTo(x, y);
    const segs = 10 + Math.floor(rand() * 14);
    for (let s = 0; s < segs; s++) {
      a += (rand() - 0.5) * 1.1;
      x += Math.cos(a) * (10 + rand() * 12);
      y += Math.sin(a) * (10 + rand() * 12);
      eCtx.lineTo(x, y);
      bumpCtx.lineTo(x, y);
    }
    eCtx.strokeStyle = "rgba(255, 88, 12, 0.72)";
    eCtx.lineWidth = 4.2;
    eCtx.stroke();
    eCtx.strokeStyle = "rgba(255, 212, 112, 0.96)";
    eCtx.lineWidth = 1.6;
    eCtx.stroke();

    bumpCtx.strokeStyle = "#181818";
    bumpCtx.lineWidth = 3.2;
    bumpCtx.stroke();
  }

  const map = new THREE.CanvasTexture(baseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = anisotropy;
  return { map, emissiveMap, bumpMap };
}

function createPyrolunaCraterTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const baseCanvas = document.createElement("canvas");
  baseCanvas.width = w;
  baseCanvas.height = h;
  const bCtx = baseCanvas.getContext("2d")!;

  const emCanvas = document.createElement("canvas");
  emCanvas.width = w;
  emCanvas.height = h;
  const eCtx = emCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bumpCtx = bumpCanvas.getContext("2d")!;

  bCtx.fillStyle = "#6c645e";
  bCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = "#000000";
  eCtx.fillRect(0, 0, w, h);
  bumpCtx.fillStyle = "#909090";
  bumpCtx.fillRect(0, 0, w, h);

  const rand = mulberry32(8421);
  for (let i = 0; i < 360; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 6 + rand() * 34;
    const s = Math.round(78 + rand() * 68);
    bCtx.fillStyle = `rgba(${s + 4}, ${s}, ${s - 4}, 0.4)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    bumpCtx.strokeStyle = "rgba(210,210,210,0.45)";
    bumpCtx.lineWidth = 2.5;
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r * 0.72, 0, Math.PI * 2);
    bumpCtx.stroke();
    bumpCtx.fillStyle = "rgba(45,45,45,0.45)";
    bumpCtx.beginPath();
    bumpCtx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    bumpCtx.fill();
  }

  for (let i = 0; i < 24; i++) {
    const x = rand() * w;
    const y = h * (0.16 + rand() * 0.68);
    const r = 10 + rand() * 28;
    const g = eCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255, 224, 118, 1.0)");
    g.addColorStop(0.38, "rgba(255, 96, 16, 0.92)");
    g.addColorStop(0.75, "rgba(180, 32, 0, 0.42)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    eCtx.fillStyle = g;
    eCtx.beginPath();
    eCtx.arc(x, y, r, 0, Math.PI * 2);
    eCtx.fill();

    const dg = bCtx.createRadialGradient(x, y, 0, x, y, r * 1.15);
    dg.addColorStop(0, "rgba(255, 130, 32, 0.85)");
    dg.addColorStop(0.6, "rgba(92, 42, 24, 0.45)");
    dg.addColorStop(1, "rgba(0,0,0,0)");
    bCtx.fillStyle = dg;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 1.15, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(baseCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const emissiveMap = new THREE.CanvasTexture(emCanvas);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = anisotropy;
  return { map, emissiveMap, bumpMap };
}

interface OrbitingPlanetState {
  id: string;
  group: THREE.Group;
  orbitRadiusWorld: number;
  orbitAU: number;
  angularSpeed: number; // exact Kepler rad/s at 1x timeScale
  angle: number; // increases positively for counter-clockwise (prograde) orbit
  spinMesh: THREE.Mesh;
  spinSpeed: number;
  labelHeight: number;
}

export function buildIgnisSystem(anisotropy: number): IgnisSystemRig {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const clickProxies: THREE.Mesh[] = [];

  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const makeProxy = (id: string, radius: number, parent: THREE.Object3D) => {
    const p = new THREE.Mesh(
      track(new THREE.SphereGeometry(radius, 12, 12)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    p.layers.set(1);
    p.userData.bodyId = id;
    parent.add(p);
    clickProxies.push(p);
    return p;
  };

  const makeOrbitGuideRing = (radius: number, hex: string, opacity: number, parent: THREE.Object3D = root) => {
    const segments = 144;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, -Math.sin(a) * radius));
    }
    const geo = track(new THREE.BufferGeometry().setFromPoints(pts));
    const mat = track(
      new THREE.LineBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity,
        depthWrite: false,
      })
    );
    const loop = new THREE.LineLoop(geo, mat);
    parent.add(loop);
    return loop;
  };

  const glowTex = track(createGlowTexture());
  const smokeTex = track(createSmokePuffTexture());
  const flameTex = track(createFlameJetTexture());

  const volcanicTex = createVolcanicTextures(anisotropy);
  track(volcanicTex.map);
  track(volcanicTex.emissiveMap);
  track(volcanicTex.bumpMap);

  const blueCrackTex = createBluePlasmaCrackTextures(anisotropy);
  track(blueCrackTex.map);
  track(blueCrackTex.emissiveMap);
  track(blueCrackTex.bumpMap);

  const cinderTex = createCinderAshTextures(anisotropy);
  track(cinderTex.map);
  track(cinderTex.emissiveMap);
  track(cinderTex.bumpMap);

  const pyrolunaTex = createPyrolunaCraterTextures(anisotropy);
  track(pyrolunaTex.map);
  track(pyrolunaTex.emissiveMap);
  track(pyrolunaTex.bumpMap);

  const asteroidTex = createAsteroidTextures(anisotropy);
  track(asteroidTex.map);
  track(asteroidTex.bumpMap);
  track(asteroidTex.roughnessMap);

  const rockGeo = track(new THREE.IcosahedronGeometry(1.0, 1));
  const rPos = rockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const y = rPos.getY(i);
    const z = rPos.getZ(i);
    const jitter = 0.78 + 0.36 * Math.abs(Math.sin(x * 3.7 + y * 5.1 + z * 2.3));
    rPos.setXYZ(i, x * jitter, y * jitter * 0.85, z * jitter);
  }
  rockGeo.computeVertexNormals();

  const rockMat = track(
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.45,
      roughnessMap: asteroidTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.12,
      color: 0xa49286,
    })
  );

  // ---------------------------------------------------------------------------
  // 1. CENTRAL STAR: IGNIS-ALPHA at absolute system center (0, 0, 0)
  // ---------------------------------------------------------------------------
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 0, 0);
  const starMat = track(createStarPlasmaMaterial());
  const starMesh = new THREE.Mesh(track(new THREE.SphereGeometry(19.5, 48, 36)), starMat);
  starGroup.add(starMesh);

  const loopMats: THREE.MeshBasicMaterial[] = [];
  const loopMeshes: THREE.Mesh[] = [];
  const loopSpecs = [
    { rx: 0.3, ry: 0.1, rz: -0.4, radius: 22.0, tube: 0.72 },
    { rx: -0.5, ry: 1.2, rz: 0.8, radius: 21.2, tube: 0.62 },
    { rx: 0.6, ry: -0.9, rz: 2.1, radius: 22.8, tube: 0.56 },
  ];
  for (const ls of loopSpecs) {
    const lm = track(
      new THREE.MeshBasicMaterial({
        color: 0xffd06a,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const loop = new THREE.Mesh(
      track(new THREE.TorusGeometry(ls.radius, ls.tube, 8, 32, Math.PI * 1.1)),
      lm
    );
    loop.rotation.set(ls.rx, ls.ry, ls.rz);
    starGroup.add(loop);
    loopMeshes.push(loop);
    loopMats.push(lm);
  }

  const starCoronaInner = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffeda8,
        transparent: true,
        opacity: 0.94,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  starCoronaInner.scale.set(92, 92, 1);
  starGroup.add(starCoronaInner);

  const starCoronaOuter = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xff9438,
        transparent: true,
        opacity: 0.52,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  starCoronaOuter.scale.set(220, 220, 1);
  starGroup.add(starCoronaOuter);

  const starLight = new THREE.PointLight(0xffd292, 6.8, 1650, 0.22);
  starGroup.add(starLight);
  makeProxy("s3_ignis_alpha", 28, starGroup);
  root.add(starGroup);

  // Subtle concentric Kepler orbital guide rings around Ignis-Alpha
  makeOrbitGuideRing(64, "#F59E0B", 0.24); // Ignis-Minor 0.30 AU
  makeOrbitGuideRing(108, "#F97316", 0.22); // Vulkora 0.60 AU
  makeOrbitGuideRing(184, "#FB923C", 0.32); // Pyro-Terra 1.10 AU (hero orbit)
  makeOrbitGuideRing(264, "#38BDF8", 0.20); // Fulgur-IX 1.80 AU
  makeOrbitGuideRing(346, "#9CA3AF", 0.17); // Cineris 2.60 AU
  makeOrbitGuideRing(428, "#78716C", 0.12); // Caldera-1 3.55 AU
  makeOrbitGuideRing(462, "#78716C", 0.11); // Caldera-2 3.85 AU
  makeOrbitGuideRing(498, "#78716C", 0.10); // Solfatara 4.20 AU

  // Shared animation helpers for flame jets and smoke plumes
  const flameJetsAnimated: Array<{
    group: THREE.Group;
    speed: number;
    phase: number;
    mats: THREE.MeshBasicMaterial[];
  }> = [];

  const addFlameJet = (
    parent: THREE.Object3D,
    dirVec: THREE.Vector3,
    surfaceRadius: number,
    length: number,
    width: number,
    tint: number,
    speed: number,
    phase: number
  ) => {
    const jetGroup = new THREE.Group();
    const dir = dirVec.clone().normalize();
    jetGroup.position.copy(dir).multiplyScalar(surfaceRadius - 0.5);
    jetGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    const planeGeo = track(new THREE.PlaneGeometry(width, length));
    planeGeo.translate(0, length * 0.48, 0);
    const mats: THREE.MeshBasicMaterial[] = [];
    for (let k = 0; k < 2; k++) {
      const mat = track(
        new THREE.MeshBasicMaterial({
          map: flameTex,
          color: tint,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.rotation.y = (k * Math.PI) / 2;
      jetGroup.add(mesh);
      mats.push(mat);
    }
    parent.add(jetGroup);
    flameJetsAnimated.push({ group: jetGroup, speed, phase, mats });
  };

  const smokePlumesAnimated: Array<{
    sprite: THREE.Sprite;
    origin: THREE.Vector3;
    dir: THREE.Vector3;
    baseScale: number;
    spread: number;
    speed: number;
    phase: number;
    baseOpacity: number;
  }> = [];

  const addSmokePlume = (
    parent: THREE.Object3D,
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    count: number,
    tint: number,
    baseScale: number,
    spread: number,
    opacity: number,
    speed: number,
    seedBase: number
  ) => {
    const rng = mulberry32(seedBase);
    const nDir = dir.clone().normalize();
    for (let i = 0; i < count; i++) {
      const sm = track(
        new THREE.SpriteMaterial({
          map: smokeTex,
          color: tint,
          transparent: true,
          opacity,
          depthWrite: false,
        })
      );
      const sp = new THREE.Sprite(sm);
      parent.add(sp);
      smokePlumesAnimated.push({
        sprite: sp,
        origin: origin
          .clone()
          .add(new THREE.Vector3((rng() - 0.5) * 2.5, (rng() - 0.5) * 2.5, (rng() - 0.5) * 2.5)),
        dir: nDir,
        baseScale: baseScale * (0.75 + rng() * 0.65),
        spread: spread * (0.8 + rng() * 0.4),
        speed: speed * (0.85 + rng() * 0.35),
        phase: i / count,
        baseOpacity: opacity,
      });
    }
  };

  // ---------------------------------------------------------------------------
  // 2. HERO BINARY SYSTEM AT 1.10 AU: PYRO-TERRA & PYROLUNA (rWorld = 184)
  // ---------------------------------------------------------------------------
  const pyroOrbitRadius = 184;
  const pyroOrbitAU = 1.1;
  let pyroOrbitAngle = -1.32; // starts in foreground right toward camera looking at Ignis-Alpha
  const pyroOrbitSpeed = IGNIS_KEPLER_CONSTANT / Math.pow(pyroOrbitAU, 1.5);

  const pyroSystemPivot = new THREE.Group();
  pyroSystemPivot.position.set(
    Math.cos(pyroOrbitAngle) * pyroOrbitRadius,
    0,
    -Math.sin(pyroOrbitAngle) * pyroOrbitRadius
  );
  root.add(pyroSystemPivot);

  // Subtle local orbit guide ring for Pyroluna around Pyro-Terra (r = 38)
  makeOrbitGuideRing(38, "#FDBA74", 0.22, pyroSystemPivot);

  const mainPlanetGroup = new THREE.Group();
  const mainPlanetMat = track(
    new THREE.MeshStandardMaterial({
      map: volcanicTex.map,
      emissive: new THREE.Color(0xff5a12),
      emissiveMap: volcanicTex.emissiveMap,
      emissiveIntensity: 2.35,
      bumpMap: volcanicTex.bumpMap,
      bumpScale: 1.45,
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  const mainPlanetMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(20.0, 64, 48)),
    mainPlanetMat
  );
  mainPlanetGroup.add(mainPlanetMesh);

  const mainAtmoMat = track(createFresnelGlowMaterial("#FF7022", 1.18, 2.3));
  const mainAtmo = new THREE.Mesh(track(new THREE.SphereGeometry(21.6, 40, 32)), mainAtmoMat);
  mainPlanetGroup.add(mainAtmo);

  // Drifting volcanic vapor clouds around Pyro-Terra
  const mainVaporSprites: Array<{
    sprite: THREE.Sprite;
    angle: number;
    lat: number;
    dist: number;
    speed: number;
    baseScale: number;
  }> = [];
  const vpRand = mulberry32(6041);
  for (let i = 0; i < 12; i++) {
    const sm = track(
      new THREE.SpriteMaterial({
        map: smokeTex,
        color: 0xe6d2c2,
        transparent: true,
        opacity: 0.22 + vpRand() * 0.14,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sm);
    const bs = 10 + vpRand() * 10;
    sp.scale.set(bs, bs, 1);
    mainPlanetGroup.add(sp);
    mainVaporSprites.push({
      sprite: sp,
      angle: vpRand() * Math.PI * 2,
      lat: (vpRand() - 0.5) * 1.45,
      dist: 21.4 + vpRand() * 2.5,
      speed: 0.06 + vpRand() * 0.05,
      baseScale: bs,
    });
  }

  const mainHeatLight = new THREE.PointLight(0xff6b22, 3.2, 180, 0.58);
  mainPlanetGroup.add(mainHeatLight);
  makeProxy("s3_pyro_terra", 24, mainPlanetGroup);
  pyroSystemPivot.add(mainPlanetGroup);

  // Phase 3 Dumbbell / Peanut Coalescing Lobe
  const mergerGroup = new THREE.Group();
  mergerGroup.rotation.set(0.18, 0.12, -0.52);

  const lobeMat = track(
    new THREE.MeshStandardMaterial({
      map: volcanicTex.map,
      emissive: new THREE.Color(0xff6e18),
      emissiveMap: volcanicTex.emissiveMap,
      emissiveIntensity: 3.1,
      bumpMap: volcanicTex.bumpMap,
      bumpScale: 1.5,
      roughness: 0.58,
      metalness: 0.08,
    })
  );
  const lobeUpper = new THREE.Mesh(track(new THREE.SphereGeometry(14.5, 42, 32)), lobeMat);
  lobeUpper.position.set(0, 12, 0);
  mergerGroup.add(lobeUpper);

  const lobeLower = new THREE.Mesh(track(new THREE.SphereGeometry(13.0, 42, 32)), lobeMat);
  lobeLower.position.set(0, -11, 0);
  mergerGroup.add(lobeLower);

  const neckBridgeMat = track(
    new THREE.MeshStandardMaterial({
      map: volcanicTex.map,
      emissive: new THREE.Color(0xff922b),
      emissiveMap: volcanicTex.emissiveMap,
      emissiveIntensity: 3.1,
      transparent: true,
      opacity: 0.88,
      roughness: 0.65,
      metalness: 0.05,
      depthWrite: false,
    })
  );
  const neckBridge = new THREE.Mesh(
    track(new THREE.SphereGeometry(9.2, 32, 24)),
    neckBridgeMat
  );
  neckBridge.scale.set(1.05, 1.42, 1.05);
  mergerGroup.add(neckBridge);

  const mergerGlowMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff8830,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const mergerGlow = new THREE.Sprite(mergerGlowMat);
  mergerGlow.scale.set(66, 66, 1);
  mergerGroup.add(mergerGlow);
  pyroSystemPivot.add(mergerGroup);

  // Pyroxis Impactor (inside Pyro-Terra's 1.10 AU pivot)
  const pyroxisGroup = new THREE.Group();
  const pyroxisMat = track(
    new THREE.MeshStandardMaterial({
      map: volcanicTex.map,
      emissive: new THREE.Color(0xff7722),
      emissiveMap: volcanicTex.emissiveMap,
      emissiveIntensity: 2.8,
      bumpMap: volcanicTex.bumpMap,
      bumpScale: 1.25,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  const pyroxisMesh = new THREE.Mesh(track(new THREE.SphereGeometry(10.0, 42, 32)), pyroxisMat);
  pyroxisGroup.add(pyroxisMesh);
  const pyroxisGlowMat = track(createFresnelGlowMaterial("#FF9A3C", 1.35, 2.1));
  const pyroxisGlow = new THREE.Mesh(
    track(new THREE.SphereGeometry(11.0, 32, 24)),
    pyroxisGlowMat
  );
  pyroxisGroup.add(pyroxisGlow);
  makeProxy("s3_pyroxis", 13, pyroxisGroup);
  pyroSystemPivot.add(pyroxisGroup);

  // Impact Flash, Shockwaves & Eruption Plume
  const impactGroup = new THREE.Group();
  const impactCoreMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xfff8e0,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const impactCoreSprite = new THREE.Sprite(impactCoreMat);
  impactCoreSprite.scale.set(34, 34, 1);
  impactGroup.add(impactCoreSprite);

  const impactOuterMat = track(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff6b1a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const impactOuterSprite = new THREE.Sprite(impactOuterMat);
  impactOuterSprite.scale.set(66, 66, 1);
  impactGroup.add(impactOuterSprite);

  const shockMats: THREE.MeshBasicMaterial[] = [];
  const shockRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const sMat = track(
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xfff3d0 : i === 1 ? 0xffd27a : 0xff6a1a,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const sRing = new THREE.Mesh(track(new THREE.RingGeometry(0.84, 1.0, 64)), sMat);
    sRing.rotation.set(0.18, 1.02, -0.22);
    impactGroup.add(sRing);
    shockRings.push(sRing);
    shockMats.push(sMat);
  }

  // Soft billowing eruption glow puffs (replaces previous ConeGeometry plume that read as a triangle/cone)
  const eruptionPuffs: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    offset: THREE.Vector3;
    baseScale: number;
    drift: number;
  }> = [];
  const puffConfigs: Array<{ pos: [number, number, number]; scale: number; color: number; drift: number }> = [
    { pos: [10, 4, 4], scale: 36, color: 0xffb35c, drift: 0.2 },
    { pos: [20, 7, 7], scale: 42, color: 0xff7b29, drift: 0.5 },
    { pos: [28, 10, 9], scale: 32, color: 0xff4d14, drift: 0.8 },
  ];
  for (const cfg of puffConfigs) {
    const pMat = track(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: cfg.color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const pSprite = new THREE.Sprite(pMat);
    pSprite.position.set(...cfg.pos);
    pSprite.scale.setScalar(cfg.scale);
    pSprite.visible = false;
    impactGroup.add(pSprite);
    eruptionPuffs.push({
      sprite: pSprite,
      mat: pMat,
      offset: new THREE.Vector3(...cfg.pos),
      baseScale: cfg.scale,
      drift: cfg.drift,
    });
  }

  const ejectaCount = 420;
  const ejectaPositions = new Float32Array(ejectaCount * 3);
  const ejectaDirs: THREE.Vector3[] = [];
  const ejectaSpeeds: number[] = [];
  const eRand = mulberry32(9012);
  for (let i = 0; i < ejectaCount; i++) {
    const theta = eRand() * Math.PI * 2;
    const phi = (eRand() - 0.5) * Math.PI * 0.9;
    const dir = new THREE.Vector3(
      0.38 + Math.cos(phi) * Math.cos(theta) * 0.8,
      Math.sin(phi) * 0.78,
      Math.cos(phi) * Math.sin(theta) * 0.8
    ).normalize();
    ejectaDirs.push(dir);
    ejectaSpeeds.push(14 + eRand() * 36);
    ejectaPositions[i * 3] = dir.x * 4;
    ejectaPositions[i * 3 + 1] = dir.y * 4;
    ejectaPositions[i * 3 + 2] = dir.z * 4;
  }
  const ejectaGeo = track(new THREE.BufferGeometry());
  ejectaGeo.setAttribute("position", new THREE.BufferAttribute(ejectaPositions, 3));
  const ejectaMat = track(
    new THREE.PointsMaterial({
      color: 0xffb347,
      size: 1.4,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const ejectaPoints = new THREE.Points(ejectaGeo, ejectaMat);
  impactGroup.add(ejectaPoints);

  const shardGeo = track(new THREE.DodecahedronGeometry(1.0, 0));
  const shardMat = track(
    new THREE.MeshStandardMaterial({
      map: asteroidTex.map,
      bumpMap: asteroidTex.bumpMap,
      bumpScale: 0.4,
      emissive: new THREE.Color(0xff5a18),
      emissiveIntensity: 0.75,
      roughness: 0.84,
      color: 0x8f7462,
    })
  );
  const shardCount = 52;
  const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  const shardSpecs: Array<{
    dir: THREE.Vector3;
    speed: number;
    scale: number;
    rotSpeed: number;
    phase: number;
  }> = [];
  for (let i = 0; i < shardCount; i++) {
    const angle = eRand() * Math.PI * 2;
    const spread = 0.25 + eRand() * 0.95;
    const dir = new THREE.Vector3(
      0.5 + Math.cos(angle) * spread * 0.5,
      Math.sin(angle) * spread,
      Math.cos(angle + 1.1) * spread * 0.75
    ).normalize();
    shardSpecs.push({
      dir,
      speed: 14 + eRand() * 44,
      scale: 0.9 + Math.pow(eRand(), 1.8) * 2.5,
      rotSpeed: 0.6 + eRand() * 2.1,
      phase: eRand() * Math.PI * 2,
    });
  }
  impactGroup.add(shardInst);
  pyroSystemPivot.add(impactGroup);

  // Tilted Multi-Band Debris Ring around Pyro-Terra (inner 25, outer 47)
  const diskTiltGroup = new THREE.Group();
  diskTiltGroup.rotation.set(0.24, 0, 0.28);

  const diskMat = track(createDebrisDiskShaderMaterial());
  const diskMesh = new THREE.Mesh(track(new THREE.RingGeometry(25, 47, 96, 12)), diskMat);
  diskMesh.rotation.x = Math.PI / 2;
  diskTiltGroup.add(diskMesh);

  const debrisCount = 220;
  const debrisInst = new THREE.InstancedMesh(rockGeo, rockMat, debrisCount);
  const debrisOrbit: Array<{
    r: number;
    angle: number;
    speed: number;
    y: number;
    scale: number;
    rotSpeed: number;
    phase: number;
  }> = [];
  for (let i = 0; i < debrisCount; i++) {
    const r = 26 + Math.pow(eRand(), 0.9) * 21;
    const angle = eRand() * Math.PI * 2;
    const scale = 0.25 + Math.pow(eRand(), 2.4) * 1.45;
    debrisOrbit.push({
      r,
      angle,
      speed: 0.28 / Math.sqrt(r / 30),
      y: (eRand() - 0.5) * 3.4,
      scale,
      rotSpeed: 0.4 + eRand() * 1.4,
      phase: eRand() * Math.PI * 2,
    });
  }
  diskTiltGroup.add(debrisInst);
  pyroSystemPivot.add(diskTiltGroup);

  // Pyroluna (torn directly off Terra-Infernus's crust, rides 1.10 AU orbit together with Pyro-Terra at fixed distance 38!)
  const pyrolunaGroup = new THREE.Group();
  const pyrolunaMat = track(
    new THREE.MeshStandardMaterial({
      map: pyrolunaTex.map,
      emissive: new THREE.Color(0xff5a12),
      emissiveMap: pyrolunaTex.emissiveMap,
      emissiveIntensity: 2.35,
      bumpMap: pyrolunaTex.bumpMap,
      bumpScale: 1.05,
      roughness: 0.85,
      metalness: 0.06,
    })
  );
  const pyrolunaMesh = new THREE.Mesh(track(new THREE.SphereGeometry(6.8, 40, 32)), pyrolunaMat);
  pyrolunaGroup.add(pyrolunaMesh);
  pyrolunaGroup.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(7.6, 28, 24)),
      track(createFresnelGlowMaterial("#FF8F38", 0.95, 2.55))
    )
  );
  makeProxy("s3_pyroluna", 11, pyrolunaGroup);
  pyroSystemPivot.add(pyrolunaGroup);

  // Molten magma umbilical tether stretching during crust-tear ejection
  const streamCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(10, 3, 10),
    new THREE.Vector3(18, 6, 18),
    new THREE.Vector3(34, 0, 18)
  );
  const streamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffa642,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const streamMesh = new THREE.Mesh(
    track(new THREE.TubeGeometry(streamCurve, 26, 0.72, 8, false)),
    streamMat
  );
  pyroSystemPivot.add(streamMesh);

  // ---------------------------------------------------------------------------
  // 3. KEPLERIAN PROGRADE PLANETS AROUND IGNIS-ALPHA
  // ---------------------------------------------------------------------------
  const orbitingPlanets: OrbitingPlanetState[] = [];

  const registerOrbitingPlanet = (
    id: string,
    orbitAU: number,
    orbitRadiusWorld: number,
    initialAngle: number,
    group: THREE.Group,
    spinMesh: THREE.Mesh,
    spinSpeed: number,
    labelHeight: number
  ) => {
    const angularSpeed = IGNIS_KEPLER_CONSTANT / Math.pow(orbitAU, 1.5);
    group.position.set(
      Math.cos(initialAngle) * orbitRadiusWorld,
      0,
      -Math.sin(initialAngle) * orbitRadiusWorld
    );
    root.add(group);
    orbitingPlanets.push({
      id,
      group,
      orbitRadiusWorld,
      orbitAU,
      angularSpeed,
      angle: initialAngle,
      spinMesh,
      spinSpeed,
      labelHeight,
    });
  };

  // 1) IGNIS-MINOR (0.30 AU - En İç Yörünge, En Hızlı, Taç Alevli)
  const ignisMinorGroup = new THREE.Group();
  const ignisMinorMat = track(
    new THREE.MeshStandardMaterial({
      map: volcanicTex.map,
      emissive: new THREE.Color(0xff5e12),
      emissiveMap: volcanicTex.emissiveMap,
      emissiveIntensity: 2.8,
      bumpMap: volcanicTex.bumpMap,
      bumpScale: 1.35,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  const ignisMinorMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(10.8, 42, 32)),
    ignisMinorMat
  );
  ignisMinorGroup.add(ignisMinorMesh);
  ignisMinorGroup.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(11.8, 28, 24)),
      track(createFresnelGlowMaterial("#FF8826", 1.38, 2.2))
    )
  );
  [-1.05, -0.68, -0.32, 0.0, 0.34, 0.72, 1.08].forEach((ang, idx) => {
    const dir = new THREE.Vector3(Math.sin(ang), Math.cos(ang), 0.12).normalize();
    addFlameJet(
      ignisMinorGroup,
      dir,
      10.6,
      idx === 3 ? 13.5 : 8.5 + (idx % 2) * 3.0,
      idx === 3 ? 6.2 : 4.2,
      idx % 2 === 0 ? 0xffc65c : 0xff8a2a,
      2.6 + idx * 0.35,
      idx * 0.85
    );
  });
  makeProxy("s3_ignis_minor", 14, ignisMinorGroup);
  registerOrbitingPlanet("s3_ignis_minor", 0.3, 64, 1.95, ignisMinorGroup, ignisMinorMesh, 0.22, 18);

  // 2) VULKORA (0.60 AU - İç Yörünge, Alev Püskürtmeli & Dumanlı)
  const vulkoraGroup = new THREE.Group();
  const vulkoraMat = track(
    new THREE.MeshStandardMaterial({
      map: volcanicTex.map,
      emissive: new THREE.Color(0xff520a),
      emissiveMap: volcanicTex.emissiveMap,
      emissiveIntensity: 2.45,
      bumpMap: volcanicTex.bumpMap,
      bumpScale: 1.25,
      roughness: 0.82,
      metalness: 0.08,
    })
  );
  const vulkoraMesh = new THREE.Mesh(track(new THREE.SphereGeometry(10.5, 42, 32)), vulkoraMat);
  vulkoraGroup.add(vulkoraMesh);
  vulkoraGroup.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(11.4, 28, 24)),
      track(createFresnelGlowMaterial("#FF6A1A", 1.15, 2.35))
    )
  );
  [
    new THREE.Vector3(-0.72, 0.72, 0.2),
    new THREE.Vector3(-0.92, -0.35, 0.24),
    new THREE.Vector3(0.45, 0.88, 0.16),
    new THREE.Vector3(0.84, -0.5, 0.28),
    new THREE.Vector3(-0.18, -0.94, 0.26),
  ].forEach((d, idx) => {
    addFlameJet(vulkoraGroup, d, 10.3, 9.5 + (idx % 2) * 3.0, 4.2, 0xffaa44, 3.2 + idx * 0.4, idx * 1.3);
  });
  addSmokePlume(
    vulkoraGroup,
    new THREE.Vector3(-7, 8, 2),
    new THREE.Vector3(-0.75, 0.65, 0.08),
    7,
    0x4a3832,
    10.5,
    15,
    0.58,
    0.22,
    1102
  );
  makeProxy("s3_vulkora", 14, vulkoraGroup);
  registerOrbitingPlanet("s3_vulkora", 0.6, 108, 2.42, vulkoraGroup, vulkoraMesh, 0.15, 16);

  // 4) FULGUR-IX (1.80 AU - Orta-Dış Yörünge, Mavi Plazma Çatlaklı)
  const fulgurGroup = new THREE.Group();
  const fulgurMat = track(
    new THREE.MeshStandardMaterial({
      map: blueCrackTex.map,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: blueCrackTex.emissiveMap,
      emissiveIntensity: 2.35,
      bumpMap: blueCrackTex.bumpMap,
      bumpScale: 1.4,
      roughness: 0.84,
      metalness: 0.14,
    })
  );
  const fulgurMesh = new THREE.Mesh(track(new THREE.SphereGeometry(12.8, 44, 32)), fulgurMat);
  fulgurGroup.add(fulgurMesh);
  fulgurGroup.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(13.9, 32, 24)),
      track(createFresnelGlowMaterial("#38BDF8", 1.12, 2.55))
    )
  );
  const blueGlowLeft = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  blueGlowLeft.position.set(-10.5, -1.5, 7);
  blueGlowLeft.scale.set(19, 19, 1);
  fulgurGroup.add(blueGlowLeft);

  const blueGlowRight = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    )
  );
  blueGlowRight.position.set(8.5, -4, 7.5);
  blueGlowRight.scale.set(15, 15, 1);
  fulgurGroup.add(blueGlowRight);

  addFlameJet(fulgurGroup, new THREE.Vector3(0.32, 0.94, 0.15), 12.6, 11.2, 5.2, 0xffaa44, 3.6, 0.5);
  addFlameJet(fulgurGroup, new THREE.Vector3(-0.78, -0.62, 0.12), 12.6, 9.8, 4.4, 0xff9438, 4.1, 2.1);
  addSmokePlume(
    fulgurGroup,
    new THREE.Vector3(3.5, 12.5, 1.5),
    new THREE.Vector3(0.28, 0.94, -0.05),
    9,
    0x6e625a,
    15,
    20,
    0.6,
    0.2,
    2209
  );
  makeProxy("s3_fulgur_ix", 16, fulgurGroup);
  registerOrbitingPlanet("s3_fulgur_ix", 1.8, 264, -2.15, fulgurGroup, fulgurMesh, -0.1, 18);

  // 5) CINERIS (2.60 AU - Dış Yörünge, Koyu Kül Bulutlu)
  const cinerisGroup = new THREE.Group();
  const cinerisMat = track(
    new THREE.MeshStandardMaterial({
      map: cinderTex.map,
      emissive: new THREE.Color(0xff5e12),
      emissiveMap: cinderTex.emissiveMap,
      emissiveIntensity: 1.95,
      bumpMap: cinderTex.bumpMap,
      bumpScale: 1.3,
      roughness: 0.92,
      metalness: 0.06,
    })
  );
  const cinerisMesh = new THREE.Mesh(track(new THREE.SphereGeometry(12.2, 42, 32)), cinerisMat);
  cinerisGroup.add(cinerisMesh);
  cinerisGroup.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(13.1, 28, 24)),
      track(createFresnelGlowMaterial("#B45309", 0.72, 2.8))
    )
  );
  addSmokePlume(
    cinerisGroup,
    new THREE.Vector3(5, 10, 2),
    new THREE.Vector3(0.62, 0.78, -0.04),
    10,
    0x241f1e,
    16,
    22,
    0.84,
    0.16,
    3304
  );
  addSmokePlume(
    cinerisGroup,
    new THREE.Vector3(10, 2.5, 2),
    new THREE.Vector3(0.95, 0.25, 0.02),
    7,
    0x2c2624,
    13,
    17,
    0.76,
    0.19,
    3399
  );
  makeProxy("s3_cineris", 16, cinerisGroup);
  registerOrbitingPlanet("s3_cineris", 2.6, 346, -0.68, cinerisGroup, cinerisMesh, -0.07, 18);

  // 6) EN DIŞ / DAĞINIK BÖLGE (3.55+ AU): CALDERA-1, CALDERA-2, SOLFATARA
  const outerSpecs = [
    { id: "s3_caldera_1", au: 3.55, rWorld: 428, ang: 2.88, radius: 7.6, em: 2.1, tint: "#F97316", ash: false },
    { id: "s3_caldera_2", au: 3.85, rWorld: 462, ang: 1.28, radius: 6.8, em: 1.9, tint: "#FB923C", ash: true },
    { id: "s3_solfatara", au: 4.2, rWorld: 498, ang: -2.62, radius: 6.4, em: 2.45, tint: "#FDBA74", ash: false },
  ];
  for (const spec of outerSpecs) {
    const sg = new THREE.Group();
    const texSet = spec.ash ? pyrolunaTex : volcanicTex;
    const sm = track(
      new THREE.MeshStandardMaterial({
        map: texSet.map,
        emissive: new THREE.Color(0xff5a12),
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: spec.em,
        bumpMap: texSet.bumpMap,
        bumpScale: 0.9,
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(spec.radius, 32, 24)), sm);
    sg.add(mesh);
    sg.add(
      new THREE.Mesh(
        track(new THREE.SphereGeometry(spec.radius * 1.12, 24, 18)),
        track(createFresnelGlowMaterial(spec.tint, 0.88, 2.6))
      )
    );
    makeProxy(spec.id, spec.radius + 5, sg);
    registerOrbitingPlanet(spec.id, spec.au, spec.rWorld, spec.ang, sg, mesh, 0.08, spec.radius + 8);
  }

  // Outer Asteroid Belt orbiting prograde across 3.5+ AU (r = 398..518)
  const beltCount = 280;
  const beltInst = new THREE.InstancedMesh(rockGeo, rockMat, beltCount);
  const beltData: Array<{
    r: number;
    angle: number;
    speed: number;
    y: number;
    scale: number;
    rotSpeed: number;
    phase: number;
  }> = [];
  const beltRand = mulberry32(4419);
  for (let i = 0; i < beltCount; i++) {
    const r = 398 + beltRand() * 120;
    const auApprox = r / 118;
    beltData.push({
      r,
      angle: beltRand() * Math.PI * 2,
      speed: IGNIS_KEPLER_CONSTANT / Math.pow(Math.max(auApprox, 2.2), 1.5),
      y: (beltRand() - 0.5) * 20,
      scale: 0.9 + Math.pow(beltRand(), 2.2) * 3.8,
      rotSpeed: 0.25 + beltRand() * 0.9,
      phase: beltRand() * Math.PI * 2,
    });
  }
  root.add(beltInst);

  let currentProgress = 0;
  let pyrolunaAngle = 0.42; // counter-clockwise prograde around Pyro-Terra
  const _dummy = new THREE.Object3D();
  const _moonWorld = new THREE.Vector3();
  const _mainWorld = new THREE.Vector3();
  const _pyroWorld = new THREE.Vector3();
  const _impactWorld = new THREE.Vector3();
  const _ringLabelWorld = new THREE.Vector3();

  const update = (elapsed: number, delta: number, progress: number, timeScale = 1) => {
    currentProgress = Math.max(0, Math.min(1, progress));
    const p = currentProgress;
    const simScale = Math.max(0.25, Math.min(timeScale, 40));

    const shatterIn = smooth(0.18, 0.34, p);
    const accretionIn = smooth(0.46, 0.60, p);
    const sphereIn = smooth(0.72, 0.88, p);

    const impactVis = 1 - accretionIn;
    const dumbbellVis = accretionIn * (1 - sphereIn);
    const mainSphereVis = 1 - dumbbellVis;
    const shatterPeak = smooth(0.18, 0.34, p) * (1 - smooth(0.48, 0.68, p));
    const diskVis = smooth(0.28, 0.60, p);

    // 1. Central Star: Ignis-Alpha
    starMat.uniforms.uTime.value = elapsed;
    starCoronaInner.scale.setScalar(92 + Math.sin(elapsed * 2.2) * 4.5);
    starCoronaOuter.scale.setScalar(220 + Math.cos(elapsed * 1.4) * 12);
    loopMeshes.forEach((loop, idx) => {
      loop.rotation.z += delta * (0.14 + idx * 0.04) * (idx % 2 === 0 ? 1 : -1);
      loopMats[idx].opacity = 0.56 + 0.28 * Math.sin(elapsed * 2.4 + idx * 1.7);
    });

    // 2. Advance Pyro-Terra & Pyroluna Binary Pivot along fixed 1.10 AU prograde orbit
    pyroOrbitAngle += pyroOrbitSpeed * delta * simScale;
    pyroSystemPivot.position.set(
      Math.cos(pyroOrbitAngle) * pyroOrbitRadius,
      0,
      -Math.sin(pyroOrbitAngle) * pyroOrbitRadius
    );

    mainPlanetGroup.visible = mainSphereVis > 0.03;
    const baseScale = THREE.MathUtils.lerp(1.0, 1.06, sphereIn);
    mainPlanetMesh.scale.setScalar(baseScale);
    mainAtmo.scale.setScalar(baseScale);
    mainPlanetMesh.rotation.y += delta * 0.1 * Math.min(simScale, 8);
    mainPlanetMat.emissiveIntensity =
      2.05 + shatterPeak * 1.65 + (1 - sphereIn) * 0.42 + Math.sin(elapsed * 1.6) * 0.14;

    mainVaporSprites.forEach((v) => {
      const a = v.angle + elapsed * v.speed;
      v.sprite.position.set(
        Math.cos(v.lat) * Math.cos(a) * v.dist * baseScale,
        Math.sin(v.lat) * v.dist * baseScale,
        Math.cos(v.lat) * Math.sin(a) * v.dist * baseScale
      );
      v.sprite.scale.setScalar(v.baseScale * (0.9 + 0.16 * Math.sin(elapsed * 0.9 + v.angle)));
    });

    // Pyroxis impactor
    const pyroVis = 1 - accretionIn;
    pyroxisGroup.visible = pyroVis > 0.03;
    const plungeT = smooth(0.0, 0.50, p);
    pyroxisGroup.position.set(
      THREE.MathUtils.lerp(24, 6, plungeT),
      THREE.MathUtils.lerp(4, 1, plungeT),
      THREE.MathUtils.lerp(10, 3, plungeT)
    );
    pyroxisGroup.scale.setScalar(Math.max(0.05, 1 - smooth(0.34, 0.54, p)));
    pyroxisMat.emissiveIntensity = 2.6 + shatterPeak * 2.2;
    pyroxisMesh.rotation.y -= delta * (0.28 + shatterPeak * 0.65);

    // Phase 3 dumbbell merger
    mergerGroup.visible = dumbbellVis > 0.02;
    const dumbPinch = smooth(0.50, 0.82, p);
    const lobeSep = THREE.MathUtils.lerp(12.5, 2.5, dumbPinch);
    lobeUpper.position.set(0, lobeSep, 0);
    lobeLower.position.set(0, -lobeSep * 0.94, 0);
    lobeUpper.scale.setScalar(THREE.MathUtils.lerp(1.0, 1.25, dumbPinch));
    lobeLower.scale.setScalar(THREE.MathUtils.lerp(1.0, 1.2, dumbPinch));
    lobeMat.emissiveIntensity = 2.8 + Math.sin(elapsed * 3.1) * 0.25;
    neckBridgeMat.opacity = dumbbellVis * 0.85;
    mergerGlowMat.opacity = dumbbellVis * 0.72;
    mergerGroup.rotation.y += delta * 0.22;

    // Impact Flash & Shockwaves
    impactGroup.visible = impactVis > 0.02 || shatterPeak > 0.02;
    impactGroup.position.set(THREE.MathUtils.lerp(16, 8, shatterIn), 2, 8);
    const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
    const flashIntensity = (1 - smooth(0.0, 0.22, p)) * 0.35 + impactVis * 0.85;
    impactCoreMat.opacity = Math.min(1, flashIntensity * (0.85 + pulse * 0.15));
    impactCoreSprite.scale.setScalar((34 + shatterPeak * 22 + pulse * 10) * Math.max(0.25, impactVis));
    impactOuterMat.opacity = Math.min(0.95, impactVis * (0.62 + shatterPeak * 0.35));
    impactOuterSprite.scale.setScalar((66 + shatterPeak * 34 + pulse * 12) * Math.max(0.3, impactVis));

    shockRings.forEach((ring, idx) => {
      const cycle = (elapsed * (0.55 + shatterIn * 0.45) + idx * 0.33) % 1;
      ring.scale.setScalar(8 + cycle * (40 + shatterPeak * 18));
      shockMats[idx].opacity = (1 - cycle) * 0.82 * impactVis;
    });

    eruptionPuffs.forEach((pf) => {
      pf.sprite.visible = shatterPeak > 0.02;
      if (pf.sprite.visible) {
        const billow = 0.82 + 0.22 * Math.sin(elapsed * 2.1 + pf.drift * 4.0);
        pf.mat.opacity = shatterPeak * 0.44;
        pf.sprite.scale.setScalar(pf.baseScale * (0.7 + shatterPeak * 0.65) * billow);
        pf.sprite.position.set(
          pf.offset.x * (0.65 + shatterPeak * 0.55),
          pf.offset.y + Math.sin(elapsed * 1.4 + pf.drift * 3.0) * 1.8,
          pf.offset.z
        );
      }
    });

    const ePosAttr = ejectaGeo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < ejectaCount; i++) {
      const t = (elapsed * (0.7 + shatterPeak * 0.7) + i * 0.014) % 1.45;
      const dist = 3 + t * ejectaSpeeds[i] * (0.65 + shatterPeak * 0.85);
      ePosAttr.setXYZ(i, ejectaDirs[i].x * dist, ejectaDirs[i].y * dist, ejectaDirs[i].z * dist);
    }
    ePosAttr.needsUpdate = true;
    ejectaMat.opacity = Math.max(impactVis * 0.7, shatterPeak * 0.96);

    shardInst.visible = shatterPeak > 0.02;
    if (shardInst.visible) {
      const shardTravel = smooth(0.20, 0.56, p);
      for (let i = 0; i < shardCount; i++) {
        const s = shardSpecs[i];
        const dist = 4 + shardTravel * s.speed;
        _dummy.position.set(s.dir.x * dist, s.dir.y * dist, s.dir.z * dist);
        _dummy.rotation.set(elapsed * s.rotSpeed + s.phase, elapsed * s.rotSpeed * 0.8, s.phase);
        _dummy.scale.setScalar(s.scale * (0.55 + shatterPeak * 0.65));
        _dummy.updateMatrix();
        shardInst.setMatrixAt(i, _dummy.matrix);
      }
      shardInst.instanceMatrix.needsUpdate = true;
    }

    // Pyro-Terra Debris Ring
    diskMat.uniforms.uTime.value = elapsed;
    diskMat.uniforms.uOpacity.value = Math.max(0.2, diskVis * 0.9);
    diskMat.uniforms.uHeat.value = THREE.MathUtils.lerp(1.18, 0.42, sphereIn);
    diskTiltGroup.rotation.y += delta * (0.04 + dumbbellVis * 0.14);

    for (let i = 0; i < debrisCount; i++) {
      const d = debrisOrbit[i];
      d.angle += d.speed * delta * (0.65 + diskVis * 0.55);
      _dummy.position.set(Math.cos(d.angle) * d.r, d.y, -Math.sin(d.angle) * d.r);
      _dummy.rotation.set(elapsed * d.rotSpeed + d.phase, elapsed * d.rotSpeed * 0.7, d.phase);
      _dummy.scale.setScalar(d.scale * (0.45 + diskVis * 0.6));
      _dummy.updateMatrix();
      debrisInst.setMatrixAt(i, _dummy.matrix);
    }
    debrisInst.instanceMatrix.needsUpdate = true;

    // Pyroluna rips off Terra-Infernus's crust, then orbits Pyro-Terra PROGRADE at fixed distance r = 38!
    const ejectStart = smooth(0.18, 0.28, p);
    const orbitArcT = smooth(0.20, 0.82, p);
    const settledIn = smooth(0.76, 0.94, p);
    pyrolunaGroup.visible = ejectStart > 0.02;

    if (p >= 0.78) {
      pyrolunaAngle += 0.16 * delta * simScale; // prograde counter-clockwise moon orbit!
    } else {
      pyrolunaAngle = THREE.MathUtils.lerp(0.18, 0.42, orbitArcT);
    }

    const tearOriginX = 11;
    const tearOriginY = 3.5;
    const tearOriginZ = 12;
    const targetOrbitX = Math.cos(pyrolunaAngle) * 38;
    const targetOrbitY = 0;
    const targetOrbitZ = -Math.sin(pyrolunaAngle) * 38;
    const arcLiftY = Math.sin(orbitArcT * Math.PI) * 10 * (1 - settledIn);
    const easeOut = 1 - Math.pow(1 - orbitArcT, 2.15);

    const px = THREE.MathUtils.lerp(tearOriginX, targetOrbitX, easeOut);
    const py = THREE.MathUtils.lerp(tearOriginY, targetOrbitY, easeOut) + arcLiftY;
    const pz = THREE.MathUtils.lerp(tearOriginZ, targetOrbitZ, easeOut);
    pyrolunaGroup.position.set(px, py, pz);

    const tearStretch = Math.sin(smooth(0.18, 0.68, p) * Math.PI) * 0.28;
    const moonScale = THREE.MathUtils.lerp(0.55, 1.0, smooth(0.18, 0.52, p));
    pyrolunaGroup.scale.set(
      moonScale * (1 + tearStretch * 0.6),
      moonScale * (1 - tearStretch * 0.35),
      moonScale * (1 + tearStretch * 0.3)
    );
    pyrolunaMat.emissiveIntensity =
      THREE.MathUtils.lerp(3.5, 2.15, settledIn) + Math.sin(elapsed * 2.5) * 0.14;
    pyrolunaMesh.rotation.y += delta * 0.18;

    const tetherAlpha = smooth(0.18, 0.28, p) * (1 - smooth(0.68, 0.90, p));
    streamMesh.visible = tetherAlpha > 0.02;
    if (streamMesh.visible) {
      streamMat.opacity = tetherAlpha * (0.82 + 0.16 * Math.sin(elapsed * 4.2));
      streamCurve.v0.set(
        THREE.MathUtils.lerp(tearOriginX - 3, Math.cos(pyrolunaAngle) * 18, easeOut * 0.45),
        THREE.MathUtils.lerp(tearOriginY - 1.5, 0, easeOut * 0.45),
        THREE.MathUtils.lerp(tearOriginZ - 3, -Math.sin(pyrolunaAngle) * 18, easeOut * 0.45)
      );
      streamCurve.v1.set(
        (streamCurve.v0.x + px) * 0.5 + Math.sin(elapsed * 3.0) * 1.1,
        (streamCurve.v0.y + py) * 0.5 + 4.0 * (1 - easeOut * 0.5),
        (streamCurve.v0.z + pz) * 0.5
      );
      streamCurve.v2.set(px, py, pz);
      const tetherRadius = THREE.MathUtils.lerp(1.15, 0.3, smooth(0.24, 0.86, p));
      const nextTube = new THREE.TubeGeometry(streamCurve, 26, tetherRadius, 8, false);
      streamMesh.geometry.dispose();
      streamMesh.geometry = nextTube;
    }

    // 3. Advance ALL Keplerian Prograde Planets around Ignis-Alpha at EXACT fixed radii!
    for (const op of orbitingPlanets) {
      op.angle += op.angularSpeed * delta * simScale;
      op.group.position.set(
        Math.cos(op.angle) * op.orbitRadiusWorld,
        0,
        -Math.sin(op.angle) * op.orbitRadiusWorld
      );
      op.spinMesh.rotation.y += op.spinSpeed * delta * Math.min(simScale, 8);
    }

    vulkoraMat.emissiveIntensity = 2.35 + Math.sin(elapsed * 2.4) * 0.22;
    fulgurMat.emissiveIntensity = 2.15 + Math.sin(elapsed * 6.5) * 0.32;
    blueGlowLeft.scale.setScalar(18 + Math.sin(elapsed * 8.2) * 3.0);
    blueGlowRight.scale.setScalar(14 + Math.cos(elapsed * 7.1) * 2.5);
    ignisMinorMat.emissiveIntensity = 2.65 + Math.sin(elapsed * 3.1) * 0.28;
    cinerisMat.emissiveIntensity = 1.85 + Math.sin(elapsed * 1.9) * 0.18;

    flameJetsAnimated.forEach((fj) => {
      const flicker =
        0.82 +
        0.24 * Math.sin(elapsed * fj.speed + fj.phase) +
        0.08 * Math.cos(elapsed * fj.speed * 2.3 + fj.phase);
      fj.group.scale.set(
        0.92 + 0.14 * Math.sin(elapsed * fj.speed * 1.7 + fj.phase),
        flicker,
        0.92 + 0.14 * Math.cos(elapsed * fj.speed * 1.5 + fj.phase)
      );
      const op = Math.min(1, 0.72 + flicker * 0.26);
      fj.mats.forEach((m) => {
        m.opacity = op;
      });
    });

    smokePlumesAnimated.forEach((sp) => {
      const cycle = (elapsed * sp.speed + sp.phase) % 1;
      sp.sprite.position.copy(sp.origin).addScaledVector(sp.dir, cycle * sp.spread);
      sp.sprite.scale.setScalar(sp.baseScale * (0.6 + cycle * 1.15));
      const fadeIn = Math.min(1, cycle * 4.5);
      const fadeOut = 1 - Math.pow(cycle, 1.55);
      (sp.sprite.material as THREE.SpriteMaterial).opacity = sp.baseOpacity * fadeIn * fadeOut;
    });

    // 4. Outer Asteroid Belt (3.5+ AU) orbiting prograde
    for (let i = 0; i < beltCount; i++) {
      const b = beltData[i];
      b.angle += b.speed * delta * simScale;
      _dummy.position.set(Math.cos(b.angle) * b.r, b.y, -Math.sin(b.angle) * b.r);
      _dummy.rotation.set(elapsed * b.rotSpeed + b.phase, elapsed * b.rotSpeed * 0.7, b.phase);
      _dummy.scale.setScalar(b.scale);
      _dummy.updateMatrix();
      beltInst.setMatrixAt(i, _dummy.matrix);
    }
    beltInst.instanceMatrix.needsUpdate = true;
  };

  const getLabelTargets = (progress: number): IgnisLabelTarget[] => {
    const stage = getIgnisStageFromProgress(progress);
    const starPos = new THREE.Vector3(0, 26, 0);

    if (stage === "merged") {
      mainPlanetGroup.getWorldPosition(_mainWorld);
      pyrolunaGroup.getWorldPosition(_moonWorld);
      const targets: IgnisLabelTarget[] = [
        {
          id: "s3_ignis_alpha",
          name: "MERKEZ YILDIZ: IGNIS-ALPHA",
          pos: starPos,
          accentColor: "#FDE047",
        },
        {
          id: "s3_pyro_terra",
          name: "PYRO-TERRA (1.10 AU · Kararlı)",
          pos: _mainWorld.clone().add(new THREE.Vector3(0, 26, 0)),
          accentColor: "#FB923C",
        },
        {
          id: "s3_pyroluna",
          name: "UYDU: PYROLUNA (1.10 AU)",
          pos: _moonWorld.clone().add(new THREE.Vector3(0, 11, 0)),
          accentColor: "#FDBA74",
        },
      ];
      for (const op of orbitingPlanets) {
        const nameMap: Record<string, { label: string; color: string }> = {
          s3_ignis_minor: { label: "IGNIS-MINOR (0.30 AU)", color: "#F59E0B" },
          s3_vulkora: { label: "VULKORA (0.60 AU)", color: "#F97316" },
          s3_fulgur_ix: { label: "FULGUR-IX (1.80 AU)", color: "#38BDF8" },
          s3_cineris: { label: "CINERIS (2.60 AU)", color: "#9CA3AF" },
          s3_caldera_1: { label: "CALDERA-1 (3.55 AU)", color: "#FB923C" },
          s3_caldera_2: { label: "CALDERA-2 (3.85 AU)", color: "#FDBA74" },
          s3_solfatara: { label: "SOLFATARA (4.20 AU)", color: "#F97316" },
        };
        const info = nameMap[op.id];
        if (info) {
          targets.push({
            id: op.id,
            name: info.label,
            pos: op.group.position.clone().add(new THREE.Vector3(0, op.labelHeight, 0)),
            accentColor: info.color,
          });
        }
      }
      return targets;
    }

    pyroSystemPivot.getWorldPosition(_mainWorld);
    if (stage === "accretion") {
      pyrolunaGroup.getWorldPosition(_moonWorld);
      _ringLabelWorld.set(20, -4, 38).applyEuler(diskTiltGroup.rotation).add(_mainWorld);
      return [
        { id: "s3_ignis_alpha", name: "MERKEZ YILDIZ: IGNIS-ALPHA", pos: starPos, accentColor: "#FDE047" },
        {
          id: "s3_pyro_terra",
          name: "FAZ 3: KÜTLEÇEKİMSEL YIĞILMA (1.10 AU)",
          pos: _mainWorld.clone().add(new THREE.Vector3(0, 30, 0)),
          accentColor: "#FB923C",
        },
        {
          id: "s3_pyroluna",
          name: "KOPAN KABUK KÜTLESİ: PYROLUNA",
          pos: _moonWorld.clone().add(new THREE.Vector3(0, 11, 0)),
          accentColor: "#FDBA74",
        },
        {
          id: "s3_debris_ring",
          name: "ENKAZ HALKASI / AKRESYON DİSKİ",
          pos: _ringLabelWorld.clone(),
          accentColor: "#F59E0B",
        },
      ];
    }

    pyroxisGroup.getWorldPosition(_pyroWorld);
    impactGroup.getWorldPosition(_impactWorld);
    const baseLabels: IgnisLabelTarget[] = [
      { id: "s3_ignis_alpha", name: "MERKEZ YILDIZ: IGNIS-ALPHA", pos: starPos, accentColor: "#FDE047" },
      {
        id: "s3_impact_zone",
        name:
          stage === "shatter"
            ? "FAZ 2: PARÇALANMA VE KABUK KOPMASI"
            : "FAZ 1: TEMAS VE ŞOK DALGASI",
        pos: _impactWorld.clone().add(new THREE.Vector3(0, 18, 0)),
        accentColor: "#FEF08A",
      },
      {
        id: "s3_pyro_terra",
        name: "TERRA-INFERNUS (1.10 AU)",
        pos: _mainWorld.clone().add(new THREE.Vector3(-3, 25, 0)),
        accentColor: "#F97316",
      },
      {
        id: "s3_pyroxis",
        name: "PYROXIS",
        pos: _pyroWorld.clone().add(new THREE.Vector3(5, 13, 0)),
        accentColor: "#FB923C",
      },
    ];
    if (stage === "shatter" && pyrolunaGroup.visible) {
      pyrolunaGroup.getWorldPosition(_moonWorld);
      baseLabels.push({
        id: "s3_pyroluna",
        name: "KOPAN KABUK: PYROLUNA",
        pos: _moonWorld.clone().add(new THREE.Vector3(0, 10, 0)),
        accentColor: "#FDBA74",
      });
    }
    return baseLabels;
  };

  const getLivePositions = (out: Map<string, THREE.Vector3>) => {
    out.set("s3_ignis_alpha", new THREE.Vector3(0, 0, 0));
    out.set("s3_pyro_terra", pyroSystemPivot.getWorldPosition(new THREE.Vector3()));
    out.set("s3_pyroxis", pyroxisGroup.getWorldPosition(new THREE.Vector3()));
    out.set("s3_pyroluna", pyrolunaGroup.getWorldPosition(new THREE.Vector3()));
    out.set("s3_impact_zone", impactGroup.getWorldPosition(new THREE.Vector3()));
    for (const op of orbitingPlanets) {
      out.set(op.id, op.group.getWorldPosition(new THREE.Vector3()));
    }
  };

  return {
    root,
    starLight,
    update,
    getPhaseBlend: () => currentProgress,
    getStage: getIgnisStageFromProgress,
    getLabelTargets,
    getLivePositions,
    getClickProxies: () => clickProxies,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
