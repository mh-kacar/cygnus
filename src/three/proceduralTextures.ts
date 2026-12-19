import * as THREE from "three";

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

// Fast 2D periodic value noise + FBM for seamless planetary continents, dunes, and craters
function hash2(ix: number, iy: number, periodX: number): number {
  const px = ((ix % periodX) + periodX) % periodX;
  const n = Math.sin(px * 127.1 + iy * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, y: number, periodX: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, periodX);
  const b = hash2(ix + 1, iy, periodX);
  const c = hash2(ix, iy + 1, periodX);
  const d = hash2(ix + 1, iy + 1, periodX);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(u: number, v: number, baseFreq: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = baseFreq;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(u * freq, v * freq, freq);
    freq *= 2;
    amp *= 0.5;
  }
  return sum;
}

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createGasGiantTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1536;
  const h = 768;
  const [canvas, ctx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const data = img.data;

  const bandColors: Array<[number, number, number]> = [
    [118, 96, 78],
    [208, 174, 134],
    [235, 206, 165],
    [164, 118, 82],
    [244, 224, 192],
    [198, 138, 88],
    [228, 198, 158],
    [136, 102, 76],
    [212, 178, 140],
  ];

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const turb = fbm(u, v, 8, 4) * 0.085 + fbm(u * 2, v * 3, 16, 3) * 0.03;
      const bandCoord = THREE.MathUtils.clamp(v + turb - 0.04, 0, 0.999) * (bandColors.length - 1);
      const i0 = Math.floor(bandCoord);
      const f = bandCoord - i0;
      const c0 = bandColors[i0];
      const c1 = bandColors[i0 + 1];

      const fine = (fbm(u, v * 2.5, 24, 3) - 0.5) * 28;
      const idx = (y * w + x) * 4;
      data[idx] = THREE.MathUtils.clamp(c0[0] + (c1[0] - c0[0]) * f + fine, 0, 255);
      data[idx + 1] = THREE.MathUtils.clamp(c0[1] + (c1[1] - c0[1]) * f + fine * 0.9, 0, 255);
      data[idx + 2] = THREE.MathUtils.clamp(c0[2] + (c1[2] - c0[2]) * f + fine * 0.8, 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Great Amber Storm Vortex
  const stormGrad = ctx.createRadialGradient(w * 0.62, h * 0.58, 8, w * 0.62, h * 0.58, 82);
  stormGrad.addColorStop(0, "rgba(255, 224, 180, 0.92)");
  stormGrad.addColorStop(0.45, "rgba(210, 120, 62, 0.78)");
  stormGrad.addColorStop(1, "rgba(140, 82, 48, 0)");
  ctx.fillStyle = stormGrad;
  ctx.save();
  ctx.translate(w * 0.62, h * 0.58);
  ctx.scale(1.65, 0.88);
  ctx.beginPath();
  ctx.arc(0, 0, 72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  return finalizeTexture(canvas, anisotropy, true);
}

export function createVolcanicTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 768;
  const [mapCanvas, mapCtx] = createCanvas(w, h);
  const [emCanvas, emCtx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);

  const mapImg = mapCtx.createImageData(w, h);
  const emImg = emCtx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n1 = fbm(u, v, 7, 5);
      const ridge = 1.0 - Math.abs(fbm(u + 0.3, v + 0.1, 10, 4) * 2.0 - 1.0);
      const lavaMask = Math.pow(THREE.MathUtils.clamp((ridge - 0.74) / 0.26, 0, 1), 1.6);

      const idx = (y * w + x) * 4;
      const rock = 22 + n1 * 38;

      mapImg.data[idx] = THREE.MathUtils.clamp(rock + lavaMask * 230, 0, 255);
      mapImg.data[idx + 1] = THREE.MathUtils.clamp(rock * 0.85 + lavaMask * 95, 0, 255);
      mapImg.data[idx + 2] = THREE.MathUtils.clamp(rock * 0.8 + lavaMask * 20, 0, 255);
      mapImg.data[idx + 3] = 255;

      emImg.data[idx] = Math.round(lavaMask * 255);
      emImg.data[idx + 1] = Math.round(Math.pow(lavaMask, 1.5) * 165);
      emImg.data[idx + 2] = Math.round(Math.pow(lavaMask, 2.4) * 55);
      emImg.data[idx + 3] = 255;

      const bumpVal = Math.round((1 - lavaMask) * (80 + n1 * 165));
      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  emCtx.putImageData(emImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: finalizeTexture(mapCanvas, anisotropy, true),
    emissiveMap: finalizeTexture(emCanvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
  };
}

export function createVeriditasTextures(anisotropy: number): {
  surfaceMap: THREE.CanvasTexture;
  cloudMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 768;
  const [canvas, ctx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const [roughCanvas, roughCtx] = createCanvas(w, h);

  const img = ctx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);
  const roughImg = roughCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const polar = Math.abs(v - 0.5) * 2;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const elev = fbm(u, v, 5, 5);
      const detail = fbm(u, v, 18, 3);
      const idx = (y * w + x) * 4;

      // Polar ice caps
      if (polar > 0.87 - detail * 0.08) {
        img.data[idx] = 235;
        img.data[idx + 1] = 246;
        img.data[idx + 2] = 255;
        bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = 150;
        roughImg.data[idx] = roughImg.data[idx + 1] = roughImg.data[idx + 2] = 110;
      } else if (elev < 0.51) {
        // Deep & coastal oceans
        const depth = elev / 0.51;
        const coastal = Math.pow(depth, 4);
        img.data[idx] = Math.round(8 + coastal * 18);
        img.data[idx + 1] = Math.round(46 + coastal * 105);
        img.data[idx + 2] = Math.round(108 + coastal * 70);
        bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = 40;
        // Glossy ocean specular reflection
        roughImg.data[idx] = roughImg.data[idx + 1] = roughImg.data[idx + 2] = 48;
      } else {
        // Continents: lush emerald forest, ochre plains, snow-dusted highlands
        const hNorm = (elev - 0.51) / 0.49;
        let r = 34 + detail * 42;
        let g = 112 + detail * 45;
        let b = 62 + detail * 24;
        if (hNorm > 0.42) {
          r = 126 + hNorm * 85;
          g = 118 + hNorm * 78;
          b = 92 + hNorm * 85;
        }
        img.data[idx] = THREE.MathUtils.clamp(r, 0, 255);
        img.data[idx + 1] = THREE.MathUtils.clamp(g, 0, 255);
        img.data[idx + 2] = THREE.MathUtils.clamp(b, 0, 255);

        const bVal = Math.round(115 + hNorm * 140);
        bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = bVal;
        roughImg.data[idx] = roughImg.data[idx + 1] = roughImg.data[idx + 2] = 215;
      }

      img.data[idx + 3] = 255;
      bumpImg.data[idx + 3] = 255;
      roughImg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Swirling volumetric cloud layer
  const [cloudCanvas, cloudCtx] = createCanvas(w, h);
  const cloudImg = cloudCtx.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const cNoise = fbm(u + 0.15, v * 1.4, 7, 5);
      const alpha = THREE.MathUtils.clamp((cNoise - 0.49) * 3.4, 0, 1) * 215;
      const idx = (y * w + x) * 4;
      cloudImg.data[idx] = 248;
      cloudImg.data[idx + 1] = 252;
      cloudImg.data[idx + 2] = 255;
      cloudImg.data[idx + 3] = Math.round(alpha);
    }
  }
  cloudCtx.putImageData(cloudImg, 0, 0);

  return {
    surfaceMap: finalizeTexture(canvas, anisotropy, true),
    cloudMap: finalizeTexture(cloudCanvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
    roughnessMap: finalizeTexture(roughCanvas, anisotropy, false),
  };
}

export function createIcePlanetTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 768;
  const [canvas, ctx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const sheet = fbm(u, v, 6, 4);
      const crack = Math.abs(fbm(u + 0.4, v, 12, 4) * 2 - 1);
      const crevasse = THREE.MathUtils.clamp((0.1 - crack) / 0.1, 0, 1);

      const idx = (y * w + x) * 4;
      const baseR = 175 + sheet * 75 - crevasse * 135;
      const baseG = 218 + sheet * 36 - crevasse * 110;
      const baseB = 248 + sheet * 7 - crevasse * 75;

      img.data[idx] = THREE.MathUtils.clamp(baseR, 0, 255);
      img.data[idx + 1] = THREE.MathUtils.clamp(baseG, 0, 255);
      img.data[idx + 2] = THREE.MathUtils.clamp(baseB, 0, 255);
      img.data[idx + 3] = 255;

      const bVal = Math.round(THREE.MathUtils.clamp(155 + sheet * 90 - crevasse * 140, 0, 255));
      bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: finalizeTexture(canvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
  };
}

export function createDesertPlanetTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 768;
  const [canvas, ctx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const img = ctx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const dunes = fbm(u, v, 7, 5);
      const canyon = Math.abs(v - 0.5 + (fbm(u, v, 4, 3) - 0.5) * 0.14);
      const canyonMask = THREE.MathUtils.clamp((0.032 - canyon) / 0.032, 0, 1);

      const idx = (y * w + x) * 4;
      const r = 154 + dunes * 72 - canyonMask * 85;
      const g = 74 + dunes * 48 - canyonMask * 45;
      const b = 44 + dunes * 30 - canyonMask * 25;

      img.data[idx] = THREE.MathUtils.clamp(r, 0, 255);
      img.data[idx + 1] = THREE.MathUtils.clamp(g, 0, 255);
      img.data[idx + 2] = THREE.MathUtils.clamp(b, 0, 255);
      img.data[idx + 3] = 255;

      const bVal = Math.round(THREE.MathUtils.clamp(120 + dunes * 115 - canyonMask * 110, 0, 255));
      bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: finalizeTexture(canvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
  };
}

export function createBioluminescentTexture(anisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 1536;
  const h = 768;
  const [mapCanvas, mapCtx] = createCanvas(w, h);
  const [emCanvas, emCtx] = createCanvas(w, h);
  const mapImg = mapCtx.createImageData(w, h);
  const emImg = emCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const swirl = fbm(u, v, 8, 4);
      const glow = Math.pow(THREE.MathUtils.clamp((swirl - 0.48) / 0.45, 0, 1), 1.5);
      const idx = (y * w + x) * 4;

      mapImg.data[idx] = Math.round(10 + glow * 35);
      mapImg.data[idx + 1] = Math.round(28 + glow * 190);
      mapImg.data[idx + 2] = Math.round(52 + glow * 175);
      mapImg.data[idx + 3] = 255;

      emImg.data[idx] = Math.round(glow * 45);
      emImg.data[idx + 1] = Math.round(glow * 225);
      emImg.data[idx + 2] = Math.round(glow * 205);
      emImg.data[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  emCtx.putImageData(emImg, 0, 0);

  return {
    map: finalizeTexture(mapCanvas, anisotropy, true),
    emissiveMap: finalizeTexture(emCanvas, anisotropy, true),
  };
}

export function createRingTexture(
  innerColor: string,
  outerColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(1024, 64);
  const rand = seededNoise(707);

  ctx.clearRect(0, 0, 1024, 64);
  for (let x = 0; x < 1024; x++) {
    const t = x / 1024;
    const edgeFade = Math.sin(t * Math.PI);
    const gap =
      Math.abs(t - 0.62) < 0.042 || Math.abs(t - 0.28) < 0.018 || Math.abs(t - 0.81) < 0.015
        ? 0.08
        : 1;
    const band = (0.38 + 0.62 * rand()) * edgeFade * gap;
    ctx.fillStyle = t < 0.5 ? innerColor : outerColor;
    ctx.globalAlpha = Math.min(0.9, band);
    ctx.fillRect(x, 0, 1, 64);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createGlowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.22, "rgba(255, 255, 255, 0.62)");
  grad.addColorStop(0.55, "rgba(255, 255, 255, 0.16)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRockFragmentTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const [mapCanvas, mapCtx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const [roughCanvas, roughCtx] = createCanvas(w, h);
  const [emCanvas, emCtx] = createCanvas(w, h);

  const mapImg = mapCtx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);
  const roughImg = roughCtx.createImageData(w, h);
  const emImg = emCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const base = fbm(u, v, 6, 5);
      const grit = fbm(u + 0.27, v + 0.41, 18, 3);
      const fissure = 1.0 - Math.abs(fbm(u + 0.13, v + 0.61, 8, 4) * 2.0 - 1.0);
      const veinMask = Math.pow(THREE.MathUtils.clamp((fissure - 0.82) / 0.18, 0, 1), 1.8);

      const idx = (y * w + x) * 4;
      const tone = 42 + base * 68 + grit * 26;

      // Dark silicate/basalt rock with subtle mineral gold-cyan law veins
      mapImg.data[idx] = THREE.MathUtils.clamp(tone * 1.06 + veinMask * 90, 0, 255);
      mapImg.data[idx + 1] = THREE.MathUtils.clamp(tone * 0.96 + veinMask * 145, 0, 255);
      mapImg.data[idx + 2] = THREE.MathUtils.clamp(tone * 0.92 + veinMask * 185, 0, 255);
      mapImg.data[idx + 3] = 255;

      const bVal = Math.round(THREE.MathUtils.clamp(95 + base * 125 - veinMask * 90, 0, 255));
      bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;

      const rVal = Math.round(THREE.MathUtils.clamp(235 - veinMask * 140, 60, 245));
      roughImg.data[idx] = roughImg.data[idx + 1] = roughImg.data[idx + 2] = rVal;
      roughImg.data[idx + 3] = 255;

      emImg.data[idx] = Math.round(veinMask * 95);
      emImg.data[idx + 1] = Math.round(veinMask * 210);
      emImg.data[idx + 2] = Math.round(veinMask * 255);
      emImg.data[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  emCtx.putImageData(emImg, 0, 0);

  return {
    map: finalizeTexture(mapCanvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
    roughnessMap: finalizeTexture(roughCanvas, anisotropy, false),
    emissiveMap: finalizeTexture(emCanvas, anisotropy, true),
  };
}

export function createAsteroidTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 512;
  const [mapCanvas, mapCtx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);
  const [roughCanvas, roughCtx] = createCanvas(w, h);

  const mapImg = mapCtx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);
  const roughImg = roughCtx.createImageData(w, h);

  // Pre-generate deterministic impact crater basins in UV space
  const rand = seededNoise(4049);
  const craters: Array<{ u: number; v: number; r: number; depth: number }> = [];
  for (let i = 0; i < 38; i++) {
    craters.push({
      u: rand(),
      v: rand(),
      r: 0.025 + rand() * 0.075,
      depth: 0.45 + rand() * 0.55,
    });
  }

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const base = fbm(u, v, 7, 5);
      const grain = fbm(u + 0.37, v + 0.19, 22, 3);

      let craterDelta = 0;
      for (let c = 0; c < craters.length; c++) {
        const cr = craters[c];
        let du = Math.abs(u - cr.u);
        if (du > 0.5) du = 1 - du;
        let dv = Math.abs(v - cr.v);
        if (dv > 0.5) dv = 1 - dv;
        const dist = Math.sqrt(du * du + dv * dv) / cr.r;
        if (dist < 1.35) {
          if (dist < 0.85) {
            // Smooth concave bowl
            craterDelta -= (1 - (dist / 0.85) * (dist / 0.85)) * 0.48 * cr.depth;
          } else {
            // Raised crater ejecta rim
            const rimT = 1 - Math.abs(dist - 1.02) / 0.33;
            if (rimT > 0) craterDelta += rimT * 0.24 * cr.depth;
          }
        }
      }

      const idx = (y * w + x) * 4;
      const shade = THREE.MathUtils.clamp(68 + base * 78 + grain * 24 + craterDelta * 95, 22, 205);
      // Warm iron-silicate regolith variation
      mapImg.data[idx] = THREE.MathUtils.clamp(shade * 1.05, 0, 255);
      mapImg.data[idx + 1] = THREE.MathUtils.clamp(shade * 0.99, 0, 255);
      mapImg.data[idx + 2] = THREE.MathUtils.clamp(shade * 0.92, 0, 255);
      mapImg.data[idx + 3] = 255;

      const bumpVal = Math.round(
        THREE.MathUtils.clamp(128 + (base - 0.5) * 115 + (grain - 0.5) * 45 + craterDelta * 160, 0, 255)
      );
      bumpImg.data[idx] = bumpImg.data[idx + 1] = bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;

      // Crater interiors slightly smoother compacted dust, rims rougher
      const roughVal = Math.round(
        THREE.MathUtils.clamp(228 - grain * 32 - Math.max(0, -craterDelta) * 45, 130, 248)
      );
      roughImg.data[idx] = roughImg.data[idx + 1] = roughImg.data[idx + 2] = roughVal;
      roughImg.data[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  return {
    map: finalizeTexture(mapCanvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
    roughnessMap: finalizeTexture(roughCanvas, anisotropy, false),
  };
}

export function createProtoplanetaryDiskTexture(anisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 32;
  const [canvas, ctx] = createCanvas(w, h);
  const rand = seededNoise(9181);

  for (let x = 0; x < w; x++) {
    const t = x / w; // 0 = inner hot rim, 1 = outer cool dust edge
    // Carved dark orbital lanes where nascent protoplanets sweep up dust
    const gap1 = 1 - Math.exp(-Math.pow((t - 0.31) / 0.032, 2)) * 0.92;
    const gap2 = 1 - Math.exp(-Math.pow((t - 0.58) / 0.038, 2)) * 0.9;
    const gap3 = 1 - Math.exp(-Math.pow((t - 0.81) / 0.025, 2)) * 0.78;
    const fineBands = 0.68 + 0.32 * Math.sin(t * 74.0) * Math.cos(t * 23.0 + rand() * 0.15);

    const edgeFade = Math.sin(Math.min(1, t * 7.5) * (Math.PI / 2)) * (1 - Math.pow(t, 2.3));
    const density = THREE.MathUtils.clamp(gap1 * gap2 * gap3 * fineBands * edgeFade * 1.15, 0, 1);

    // Hot golden-amber inner dust shifting into warm copper and icy teal outer rings
    const r = Math.round(THREE.MathUtils.lerp(255, 78, Math.pow(t, 0.75)));
    const g = Math.round(THREE.MathUtils.lerp(205, 165, t));
    const b = Math.round(THREE.MathUtils.lerp(110, 210, Math.pow(t, 0.9)));

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${(density * 0.94).toFixed(3)})`;
    ctx.fillRect(x, 0, 1, h);
  }

  return finalizeTexture(canvas, anisotropy, true);
}

export function createRoguePlanetTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 512;
  const [mapCanvas, mapCtx] = createCanvas(w, h);
  const [emCanvas, emCtx] = createCanvas(w, h);
  const [bumpCanvas, bumpCtx] = createCanvas(w, h);

  const mapImg = mapCtx.createImageData(w, h);
  const emImg = emCtx.createImageData(w, h);
  const bumpImg = bumpCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const n1 = fbm(u, v, 6, 5);
      const ridge = 1.0 - Math.abs(fbm(u + 0.22, v + 0.41, 9, 4) * 2.0 - 1.0);
      const riftMask = Math.pow(THREE.MathUtils.clamp((ridge - 0.78) / 0.22, 0, 1), 1.8);

      const idx = (y * w + x) * 4;
      const iceRock = 16 + n1 * 38;

      mapImg.data[idx] = THREE.MathUtils.clamp(iceRock * 0.9 + riftMask * 65, 0, 255);
      mapImg.data[idx + 1] = THREE.MathUtils.clamp(iceRock * 1.02 + riftMask * 165, 0, 255);
      mapImg.data[idx + 2] = THREE.MathUtils.clamp(iceRock * 1.38 + riftMask * 240, 0, 255);
      mapImg.data[idx + 3] = 255;

      emImg.data[idx] = Math.round(riftMask * 85);
      emImg.data[idx + 1] = Math.round(riftMask * 215);
      emImg.data[idx + 2] = Math.round(riftMask * 255);
      emImg.data[idx + 3] = 255;

      const bumpVal = Math.round((1 - riftMask) * (85 + n1 * 155));
      bumpImg.data[idx] = bumpVal;
      bumpImg.data[idx + 1] = bumpVal;
      bumpImg.data[idx + 2] = bumpVal;
      bumpImg.data[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  emCtx.putImageData(emImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);

  return {
    map: finalizeTexture(mapCanvas, anisotropy, true),
    emissiveMap: finalizeTexture(emCanvas, anisotropy, true),
    bumpMap: finalizeTexture(bumpCanvas, anisotropy, false),
  };
}



