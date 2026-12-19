import * as THREE from "three";

export interface StarlightSource {
  id: string;
  color: string;
  intensity: number;
}

export interface LightBendingRig {
  root: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    timeScale: number,
    flareWave: number,
    starPositions: Array<{ pos: THREE.Vector3; colorHex: string; strength: number }>
  ) => void;
}

const STREAK_COUNT = 420;
const RAY_SEGMENTS = 48;
const MAX_STELLAR_RAYS = 4;

const _toBH = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _side = new THREE.Vector3();
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _curr = new THREE.Vector3();
const _next = new THREE.Vector3();
const _dir = new THREE.Vector3();

function evalBezier(
  out: THREE.Vector3,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  t: number
): THREE.Vector3 {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  out.set(0, 0, 0);
  out.addScaledVector(p0, uu * u);
  out.addScaledVector(p1, 3 * uu * t);
  out.addScaledVector(p2, 3 * u * tt);
  out.addScaledVector(p3, tt * t);
  return out;
}

export function buildLightBendingRig(): LightBendingRig {
  const root = new THREE.Group();

  // 1. 3D Spiraling Starlight Streaks pulled inward and swallowed at the Event Horizon (r ~ 14)
  const streakPositions = new Float32Array(STREAK_COUNT * 2 * 3);
  const streakColors = new Float32Array(STREAK_COUNT * 2 * 3);
  const streakRadius = new Float32Array(STREAK_COUNT);
  const streakAngle = new Float32Array(STREAK_COUNT);
  const streakIncl = new Float32Array(STREAK_COUNT);
  const streakPhase = new Float32Array(STREAK_COUNT);
  const streakBaseCol = new Float32Array(STREAK_COUNT * 3);

  const starPalette = [
    new THREE.Color(0xbae6fd), // blue-white starlight
    new THREE.Color(0xfef3c7), // warm stellar gold
    new THREE.Color(0xc4b5fd), // pulsar violet-blue
    new THREE.Color(0x5eead4), // nebula cyan
    new THREE.Color(0xfdba74), // amber photon arc
  ];

  for (let i = 0; i < STREAK_COUNT; i++) {
    streakRadius[i] = 16 + Math.random() * 145;
    streakAngle[i] = Math.random() * Math.PI * 2;
    streakIncl[i] = (Math.random() - 0.5) * 0.72;
    streakPhase[i] = Math.random() * Math.PI * 2;
    const c = starPalette[i % starPalette.length];
    streakBaseCol[i * 3] = c.r;
    streakBaseCol[i * 3 + 1] = c.g;
    streakBaseCol[i * 3 + 2] = c.b;
  }

  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPositions, 3));
  streakGeo.setAttribute("color", new THREE.BufferAttribute(streakColors, 3));

  const streakMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  streakLines.frustumCulled = false;
  root.add(streakLines);

  // 2. Curved Starlight Filaments bending from nearby luminous stars directly into the Event Horizon
  const stellarRays: Array<{
    mesh: THREE.Mesh;
    geo: THREE.BufferGeometry;
    mat: THREE.ShaderMaterial;
  }> = [];

  for (let rIdx = 0; rIdx < MAX_STELLAR_RAYS; rIdx++) {
    const vCount = (RAY_SEGMENTS + 1) * 2;
    const rPos = new Float32Array(vCount * 3);
    const rUv = new Float32Array(vCount * 2);
    const indices: number[] = [];

    for (let i = 0; i <= RAY_SEGMENTS; i++) {
      const t = i / RAY_SEGMENTS;
      rUv[i * 4] = t;
      rUv[i * 4 + 1] = 0;
      rUv[i * 4 + 2] = t;
      rUv[i * 4 + 3] = 1;
      if (i < RAY_SEGMENTS) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(rUv, 2));
    geo.setIndex(indices);

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        flare: { value: 0 },
        rayColor: { value: new THREE.Color(0x93c5fd) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float time;
        uniform float flare;
        uniform vec3 rayColor;

        void main() {
          float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
          float core = pow(across, 2.0);
          float pulse = 0.62 + 0.38 * sin(vUv.x * 26.0 - time * 10.5);
          float wavePeak = pow(0.5 + 0.5 * sin(vUv.x * 12.0 - time * 15.0), 4.0);
          // Fades near source star, intensifies as light bends, then gets swallowed sharply at horizon (vUv.x -> 1)
          float along = smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.86, 0.99, vUv.x));
          vec3 col = mix(rayColor * 1.15, vec3(1.9, 1.55, 1.05), smoothstep(0.45, 0.92, vUv.x));
          col += vec3(1.4, 1.2, 0.9) * wavePeak * (0.35 + flare * 0.9);
          float alpha = core * along * (0.28 + 0.52 * pulse + flare * 0.25);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    root.add(mesh);
    stellarRays.push({ mesh, geo, mat });
  }

  return {
    root,
    update: (elapsed, delta, timeScale, flareWave, starPositions) => {
      const speedMult = THREE.MathUtils.clamp(0.85 + timeScale * 0.55, 1, 9);

      // Update 3D inward-spiraling photon streaks
      const posAttr = streakGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = streakGeo.attributes.color as THREE.BufferAttribute;
      const pArr = posAttr.array as Float32Array;
      const cArr = colAttr.array as Float32Array;

      for (let i = 0; i < STREAK_COUNT; i++) {
        let r = streakRadius[i];
        const proximity = THREE.MathUtils.clamp(42 / Math.max(r, 14), 0.25, 3.8);
        r -= delta * (8.5 + proximity * 18.0) * speedMult;
        if (r <= 14.0) {
          r = 128 + (i % 35);
          streakAngle[i] = Math.random() * Math.PI * 2;
        }
        streakRadius[i] = r;

        // Angular velocity accelerates tightly as light approaches photosphere
        const angStep = delta * (0.32 + proximity * 1.45) * speedMult;
        streakAngle[i] += angStep;
        const a = streakAngle[i];
        const incl = streakIncl[i];

        const cosI = Math.cos(incl);
        const sinI = Math.sin(incl);

        // Head of light ray (closer to horizon)
        const hx = Math.cos(a) * r * cosI;
        const hy = Math.sin(a * 0.5 + streakPhase[i]) * r * sinI;
        const hz = Math.sin(a) * r * cosI;

        // Tail stretches tangentially & radially outward, elongating dramatically near Gargantua
        const tailLen = 3.2 + proximity * 6.4;
        const tailR = r + tailLen * 0.55;
        const tailA = a - (0.04 + proximity * 0.14);
        const tx = Math.cos(tailA) * tailR * cosI;
        const ty = Math.sin(tailA * 0.5 + streakPhase[i]) * tailR * sinI;
        const tz = Math.sin(tailA) * tailR * cosI;

        const pIdx = i * 6;
        pArr[pIdx] = hx;
        pArr[pIdx + 1] = hy;
        pArr[pIdx + 2] = hz;
        pArr[pIdx + 3] = tx;
        pArr[pIdx + 4] = ty;
        pArr[pIdx + 5] = tz;

        // Swallowing fade right at the Event Horizon rim (r < 15.8 drops sharply to 0)
        const swallowFade = THREE.MathUtils.smoothstep(r, 14.0, 17.5);
        const outerFade = 1 - THREE.MathUtils.smoothstep(r, 115, 162);
        const brightness = swallowFade * outerFade * (0.55 + flareWave * 0.55);

        const br = streakBaseCol[i * 3];
        const bg = streakBaseCol[i * 3 + 1];
        const bb = streakBaseCol[i * 3 + 2];

        // Head shifts warmer white-gold as photon energy concentrates, tail stays stellar hue
        cArr[pIdx] = THREE.MathUtils.lerp(br, 1.4, proximity * 0.28) * brightness;
        cArr[pIdx + 1] = THREE.MathUtils.lerp(bg, 1.1, proximity * 0.25) * brightness;
        cArr[pIdx + 2] = THREE.MathUtils.lerp(bb, 0.85, proximity * 0.2) * brightness;

        cArr[pIdx + 3] = br * brightness * 0.32;
        cArr[pIdx + 4] = bg * brightness * 0.32;
        cArr[pIdx + 5] = bb * brightness * 0.32;
      }

      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;

      // Update bent light rays from actual moving star systems (Solara, Pulsar-Vela, Elysium, etc.)
      for (let rIdx = 0; rIdx < MAX_STELLAR_RAYS; rIdx++) {
        const ray = stellarRays[rIdx];
        const src = starPositions[rIdx];
        if (!src || src.strength <= 0.02) {
          ray.mesh.visible = false;
          continue;
        }
        ray.mesh.visible = true;
        ray.mat.uniforms.time.value = elapsed * (1 + timeScale * 0.22);
        ray.mat.uniforms.flare.value = flareWave;
        ray.mat.uniforms.rayColor.value.set(src.colorHex);

        _p0.copy(src.pos);
        const sDist = Math.max(_p0.length(), 24);
        _toBH.copy(_p0).negate().normalize();
        _tangent.crossVectors(_up, _toBH);
        if (_tangent.lengthSq() < 1e-4) _tangent.set(1, 0, 0);
        _tangent.normalize();

        _p1.copy(_p0).multiplyScalar(0.62).addScaledVector(_tangent, Math.min(34, sDist * 0.22));
        const swirlAng = Math.atan2(_p0.z, _p0.x) + 1.1;
        _p2.set(Math.cos(swirlAng) * 30, _p0.y * 0.14, Math.sin(swirlAng) * 30);
        const swallowAng = swirlAng + 1.05;
        _p3.set(Math.cos(swallowAng) * 14.3, 0, Math.sin(swallowAng) * 14.3);

        const rAttr = ray.geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i <= RAY_SEGMENTS; i++) {
          const t = i / RAY_SEGMENTS;
          evalBezier(_curr, _p0, _p1, _p2, _p3, t);
          evalBezier(_next, _p0, _p1, _p2, _p3, Math.min(1, t + 0.02));
          _dir.subVectors(_next, _curr);
          if (_dir.lengthSq() < 1e-6) _dir.copy(_tangent);
          _dir.normalize();
          _side.crossVectors(_dir, _up);
          if (_side.lengthSq() < 1e-4) _side.set(1, 0, 0);
          _side.normalize();

          // Narrows dramatically right as the Event Horizon swallows the ray
          const width = (2.6 * (1 - t * 0.68) + Math.sin(t * Math.PI) * 1.4) * src.strength;
          rAttr.setXYZ(
            i * 2,
            _curr.x - _side.x * width,
            _curr.y - _side.y * width,
            _curr.z - _side.z * width
          );
          rAttr.setXYZ(
            i * 2 + 1,
            _curr.x + _side.x * width,
            _curr.y + _side.y * width,
            _curr.z + _side.z * width
          );
        }
        rAttr.needsUpdate = true;
      }
    },
  };
}
