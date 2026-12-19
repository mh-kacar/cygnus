import * as THREE from "three";

export interface TidalStrippingRig {
  root: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    planetPos: THREE.Vector3,
    planetRadius: number,
    orbitalVelocityDir: THREE.Vector3,
    simScale?: number,
    activationDist?: number
  ) => number; // returns current tidal intensity 0..1
}

const SEGMENTS = 72;
const STREAM_COUNT = 340;
const WAKE_COUNT = 220;
const DISK_TILT = THREE.MathUtils.degToRad(14);

const _toBH = new THREE.Vector3();
const _awayBH = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _p2 = new THREE.Vector3();
const _p3 = new THREE.Vector3();
const _curr = new THREE.Vector3();
const _next = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _side = new THREE.Vector3();
const _wakeDir = new THREE.Vector3();
const _wakeSide = new THREE.Vector3();
const _wakeUp = new THREE.Vector3();

function evalCubicBezier(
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
  const uuu = uu * u;
  const ttt = tt * t;
  out.set(0, 0, 0);
  out.addScaledVector(p0, uuu);
  out.addScaledVector(p1, 3 * uu * t);
  out.addScaledVector(p2, 3 * u * tt);
  out.addScaledVector(p3, ttt);
  return out;
}

export function buildTidalStrippingRig(
  planetColorHex = "#F97316",
  dustColorHex = "#9A6B52"
): TidalStrippingRig {
  const root = new THREE.Group();
  const baseCol = new THREE.Color(planetColorHex);
  const dustCol = new THREE.Color(dustColorHex);

  // 1. Sheared Upper-Atmosphere Envelope peeling off the planet toward the black hole
  const shearGeo = new THREE.SphereGeometry(1, 36, 28);
  const shearMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      intensity: { value: 0 },
      baseColor: { value: baseCol.clone() },
    },
    vertexShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      uniform float intensity;

      void main() {
        vec3 pos = position;
        // Stretch hemisphere facing -Z (toward the black hole)
        float pull = smoothstep(-0.2, 1.0, -pos.z);
        pos.z -= pull * (0.65 + 0.95 * intensity);
        pos.xy *= 1.0 - pull * 0.22;
        pos.x += sin(pos.z * 4.0 + time * 3.0) * 0.06 * pull;

        vLocalPos = pos;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      uniform float intensity;
      uniform vec3 baseColor;

      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
        float front = smoothstep(0.35, -1.1, vLocalPos.z);
        float wisp = 0.65 + 0.35 * sin(vLocalPos.z * 7.0 + time * 4.2 + vLocalPos.y * 5.0);
        float alpha = pow(rim, 1.8) * (0.28 + 0.72 * front) * wisp * intensity * 0.85;
        vec3 col = mix(baseColor * 1.25, vec3(1.75, 1.15, 0.52), front * 0.65);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const shearMesh = new THREE.Mesh(shearGeo, shearMat);
  root.add(shearMesh);

  // 2. Curved Bright Plasma Ribbon flowing from planet atmosphere into Gargantua's accretion flow
  const vertCount = (SEGMENTS + 1) * 2;
  const ribbonPositions = new Float32Array(vertCount * 3);
  const ribbonUvs = new Float32Array(vertCount * 2);
  const ribbonIndices: number[] = [];

  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    ribbonUvs[i * 4] = t;
    ribbonUvs[i * 4 + 1] = 0;
    ribbonUvs[i * 4 + 2] = t;
    ribbonUvs[i * 4 + 3] = 1;
    if (i < SEGMENTS) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      ribbonIndices.push(a, b, c, b, d, c);
    }
  }

  const ribbonGeo = new THREE.BufferGeometry();
  ribbonGeo.setAttribute("position", new THREE.BufferAttribute(ribbonPositions, 3));
  ribbonGeo.setAttribute("uv", new THREE.BufferAttribute(ribbonUvs, 2));
  ribbonGeo.setIndex(ribbonIndices);

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      intensity: { value: 0 },
      planetColor: { value: baseCol.clone() },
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
      uniform float intensity;
      uniform vec3 planetColor;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
        float coreProfile = pow(across, 1.65);

        float flow1 = noise(vec2(vUv.x * 9.0 - time * 2.2, vUv.y * 4.0));
        float flow2 = noise(vec2(vUv.x * 18.0 - time * 3.6, vUv.y * 7.0 + 1.3));
        float streaks = smoothstep(0.18, 0.88, flow1 * 0.58 + flow2 * 0.42);

        float endFade = smoothstep(0.0, 0.08, vUv.x) * (1.0 - smoothstep(0.76, 1.0, vUv.x));

        // Cooler volcanic amber near planet -> superheated white-gold plasma merging into disk
        vec3 fieryOrange = planetColor * 1.35;
        vec3 superheatedGold = vec3(1.85, 1.38, 0.72);
        vec3 whitePlasma = vec3(2.1, 1.82, 1.42);

        vec3 col = mix(fieryOrange, superheatedGold, smoothstep(0.05, 0.65, vUv.x));
        col = mix(col, whitePlasma, pow(vUv.x, 1.5) * coreProfile * (0.45 + 0.55 * streaks));

        float alpha = coreProfile * endFade * (0.34 + 0.66 * streaks) * intensity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonMesh.frustumCulled = false;
  root.add(ribbonMesh);

  // 3. Bright Stripped Plasma Particles accelerating along the ribbon
  const streamPos = new Float32Array(STREAM_COUNT * 3);
  const streamT = new Float32Array(STREAM_COUNT);
  const streamSpread = new Float32Array(STREAM_COUNT * 2);
  for (let i = 0; i < STREAM_COUNT; i++) {
    streamT[i] = Math.random();
    streamSpread[i * 2] = (Math.random() - 0.5) * 2.0;
    streamSpread[i * 2 + 1] = (Math.random() - 0.5) * 2.0;
  }
  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute("position", new THREE.BufferAttribute(streamPos, 3));
  const streamMat = new THREE.PointsMaterial({
    color: 0xffc875,
    size: 0.68,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streamPoints = new THREE.Points(streamGeo, streamMat);
  streamPoints.frustumCulled = false;
  root.add(streamPoints);

  // 4. Fading Trailing Gas & Dust Wake behind the planet (opposite black hole pull)
  const wakeGeo = new THREE.ConeGeometry(1.0, 1.0, 28, 12, true);
  // Shift cone so tip is at z=0 and base flares toward +z (trail behind)
  wakeGeo.rotateX(Math.PI / 2);
  wakeGeo.translate(0, 0, 0.5);

  const wakeMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      intensity: { value: 0 },
      dustColor: { value: dustCol.clone() },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      uniform float intensity;
      uniform vec3 dustColor;

      void main() {
        float dist = clamp(vPos.z, 0.0, 1.0);
        float fade = smoothstep(0.0, 0.14, dist) * pow(1.0 - dist, 1.65);
        float edge = pow(abs(dot(vNormal, vViewDir)), 0.75);
        float wisps = 0.6 + 0.4 * sin(dist * 14.0 - time * 2.5 + vPos.x * 5.0);
        vec3 col = mix(dustColor * 1.15, vec3(0.28, 0.24, 0.26), dist);
        gl_FragColor = vec4(col, fade * edge * wisps * 0.36 * intensity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  root.add(wakeMesh);

  // 5. Trailing Gas & Ash Dust Particles fading out behind the planet
  const wakePos = new Float32Array(WAKE_COUNT * 3);
  const wakeLife = new Float32Array(WAKE_COUNT);
  const wakeOffsets = new Float32Array(WAKE_COUNT * 2);
  for (let i = 0; i < WAKE_COUNT; i++) {
    wakeLife[i] = Math.random();
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.sqrt(Math.random());
    wakeOffsets[i * 2] = Math.cos(ang) * rad;
    wakeOffsets[i * 2 + 1] = Math.sin(ang) * rad;
  }
  const wakePtsGeo = new THREE.BufferGeometry();
  wakePtsGeo.setAttribute("position", new THREE.BufferAttribute(wakePos, 3));
  wakePtsGeo.setAttribute("aLife", new THREE.BufferAttribute(wakeLife, 1));
  const wakePtsMat = new THREE.ShaderMaterial({
    uniforms: {
      intensity: { value: 0 },
      dustColor: { value: dustCol.clone() },
    },
    vertexShader: `
      attribute float aLife;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = mix(11.0, 4.0, aLife) * (140.0 / max(-mvPos.z, 10.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vLife;
      uniform float intensity;
      uniform vec3 dustColor;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.05, d);
        float alpha = soft * (1.0 - vLife) * smoothstep(0.0, 0.12, vLife) * 0.58 * intensity;
        vec3 col = mix(vec3(0.95, 0.48, 0.22), dustColor * 0.72, smoothstep(0.0, 0.65, vLife));
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const wakePoints = new THREE.Points(wakePtsGeo, wakePtsMat);
  wakePoints.frustumCulled = false;
  root.add(wakePoints);

  return {
    root,
    update: (
      elapsed: number,
      delta: number,
      planetPos: THREE.Vector3,
      planetRadius: number,
      orbitalVelocityDir: THREE.Vector3,
      simScale = 1,
      activationDist = 175
    ) => {
      const dist = planetPos.length();
      // Tidal stripping ramps smoothly inside activationDist and reaches full intensity near 62 units
      const span = Math.max(activationDist - 58, 40);
      const intensity = THREE.MathUtils.clamp((activationDist - dist) / span, 0, 1);

      root.visible = intensity > 0.01;
      if (!root.visible) return 0;

      const streamTimeScale = THREE.MathUtils.clamp(1 + (simScale - 1) * 0.45, 1, 7);
      const animElapsed = elapsed * (1 + (simScale - 1) * 0.25);

      _toBH.copy(planetPos).negate().normalize();
      _awayBH.copy(_toBH).negate();

      // Tangential swirl direction matching Gargantua's accretion flow (+Y cross toBH)
      _tangent.crossVectors(_up, _toBH).normalize();
      // Tilt tangent slightly to blend onto Gargantua's 14 deg accretion disk
      _tangent.y += Math.sin(DISK_TILT) * 0.22;
      _tangent.normalize();

      // 1. Update Sheared Upper-Atmosphere Shell
      shearMesh.position.copy(planetPos);
      shearMesh.scale.setScalar(planetRadius * 1.24);
      shearMesh.lookAt(0, 0, 0);
      shearMat.uniforms.time.value = animElapsed;
      shearMat.uniforms.intensity.value = intensity;

      // 2. Compute Curved Spiral Accretion Trajectory from Planet -> Accretion Disk
      _p0.copy(planetPos).addScaledVector(_toBH, planetRadius * 0.82);

      const neckRadius = Math.max(dist * 0.62, 26);
      _p1
        .copy(planetPos)
        .normalize()
        .multiplyScalar(neckRadius)
        .addScaledVector(_tangent, 16 + intensity * 10);
      _p1.y *= 0.55;

      // Spiral entry along rotating accretion disk rim
      const entryAngle = Math.atan2(planetPos.z, planetPos.x) + 1.15;
      _p2.set(Math.cos(entryAngle) * 33, Math.sin(entryAngle) * -4.2, Math.sin(entryAngle) * 33);

      const mergeAngle = entryAngle + 1.35;
      _p3.set(Math.cos(mergeAngle) * 21, Math.sin(mergeAngle) * -2.6, Math.sin(mergeAngle) * 21);

      // Update Curved Plasma Ribbon vertices in-place
      const rPos = ribbonGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i <= SEGMENTS; i++) {
        const t = i / SEGMENTS;
        evalCubicBezier(_curr, _p0, _p1, _p2, _p3, t);
        evalCubicBezier(_next, _p0, _p1, _p2, _p3, Math.min(1, t + 0.015));
        _dir.subVectors(_next, _curr);
        if (_dir.lengthSq() < 1e-6) _dir.copy(_tangent);
        _dir.normalize();
        _side.crossVectors(_dir, _up);
        if (_side.lengthSq() < 1e-4) _side.set(1, 0, 0);
        _side.normalize();

        // Width pinches slightly at the tidal neck then widens into the luminous accretion ribbon
        const halfWidth =
          (planetRadius * 0.52 * (1 - t * 0.45) + Math.sin(t * Math.PI) * 3.6 + t * 2.2) *
          (0.65 + 0.35 * intensity);

        rPos.setXYZ(
          i * 2,
          _curr.x - _side.x * halfWidth,
          _curr.y - _side.y * halfWidth,
          _curr.z - _side.z * halfWidth
        );
        rPos.setXYZ(
          i * 2 + 1,
          _curr.x + _side.x * halfWidth,
          _curr.y + _side.y * halfWidth,
          _curr.z + _side.z * halfWidth
        );
      }
      rPos.needsUpdate = true;
      ribbonMat.uniforms.time.value = animElapsed;
      ribbonMat.uniforms.intensity.value = intensity;

      // 3. Update Stripped Matter Stream Particles
      const sAttr = streamGeo.attributes.position as THREE.BufferAttribute;
      const sArr = sAttr.array as Float32Array;
      for (let i = 0; i < STREAM_COUNT; i++) {
        const speed = (0.28 + streamT[i] * 0.54) * streamTimeScale;
        streamT[i] += delta * speed;
        if (streamT[i] > 1) {
          streamT[i] -= Math.floor(streamT[i]);
        }
        const t = streamT[i];
        evalCubicBezier(_curr, _p0, _p1, _p2, _p3, t);
        const spreadAmp = (0.8 + t * 3.2) * (1 - t * 0.25);
        const swirl = Math.sin(animElapsed * 2.5 + i) * 0.45;
        sArr[i * 3] = _curr.x + (streamSpread[i * 2] + swirl) * spreadAmp;
        sArr[i * 3 + 1] = _curr.y + streamSpread[i * 2 + 1] * (0.7 + t * 1.1);
        sArr[i * 3 + 2] = _curr.z + (streamSpread[i * 2 + 1] - swirl) * spreadAmp;
      }
      sAttr.needsUpdate = true;
      streamMat.opacity = 0.88 * intensity;

      // 4. Update Fading Trailing Gas & Dust Wake behind planet
      _wakeDir.copy(_awayBH).multiplyScalar(0.74).addScaledVector(orbitalVelocityDir, -0.58).normalize();
      const wakeLen = 36 + intensity * 22;
      const wakeWidth = planetRadius * (1.28 + intensity * 0.45);

      wakeMesh.position.copy(planetPos).addScaledVector(_wakeDir, planetRadius * 0.35);
      _curr.copy(wakeMesh.position).add(_wakeDir);
      wakeMesh.lookAt(_curr);
      wakeMesh.scale.set(wakeWidth, wakeWidth, wakeLen);
      wakeMat.uniforms.time.value = animElapsed;
      wakeMat.uniforms.intensity.value = intensity;

      // 5. Update Trailing Ash & Gas Dust Particles
      _wakeSide.crossVectors(_wakeDir, _up);
      if (_wakeSide.lengthSq() < 1e-4) _wakeSide.set(1, 0, 0);
      _wakeSide.normalize();
      _wakeUp.crossVectors(_wakeSide, _wakeDir).normalize();

      const wPosAttr = wakePtsGeo.attributes.position as THREE.BufferAttribute;
      const wLifeAttr = wakePtsGeo.attributes.aLife as THREE.BufferAttribute;
      const wArr = wPosAttr.array as Float32Array;
      for (let i = 0; i < WAKE_COUNT; i++) {
        wakeLife[i] += delta * 0.24 * streamTimeScale;
        if (wakeLife[i] > 1) {
          wakeLife[i] -= Math.floor(wakeLife[i]);
        }
        const l = wakeLife[i];
        const coneR = planetRadius * (0.65 + l * 1.85);
        const along = planetRadius * 0.45 + l * wakeLen;
        const ox = wakeOffsets[i * 2] * coneR;
        const oy = wakeOffsets[i * 2 + 1] * coneR;

        wArr[i * 3] = planetPos.x + _wakeDir.x * along + _wakeSide.x * ox + _wakeUp.x * oy;
        wArr[i * 3 + 1] = planetPos.y + _wakeDir.y * along + _wakeSide.y * ox + _wakeUp.y * oy;
        wArr[i * 3 + 2] = planetPos.z + _wakeDir.z * along + _wakeSide.z * ox + _wakeUp.z * oy;
      }
      wPosAttr.needsUpdate = true;
      wLifeAttr.needsUpdate = true;
      wakePtsMat.uniforms.intensity.value = intensity;

      return intensity;
    },
  };
}
