import * as THREE from "three";
import { CelestialBodyData } from "../data/universeData";
import { createGasGiantTexture, createVeriditasTextures } from "./proceduralTextures";

export interface BuiltFormationSystem {
  data: CelestialBodyData;
  group: THREE.Group;
  clickProxy: THREE.Mesh;
  getProgress: () => number;
  setProgress: (p: number) => void;
  getHeroWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  update: (
    elapsed: number,
    delta: number,
    timeScale: number,
    coupled: boolean
  ) => void;
}

export interface EnergyMatterCouplingRig {
  root: THREE.Group;
  update: (elapsed: number, delta: number, coupled: boolean, timeScale: number) => void;
}

const _dummy = new THREE.Object3D();

export function buildFormationSystemRig(
  data: CelestialBodyData,
  anisotropy: number,
  sharedGlowTex: THREE.CanvasTexture,
  initialProgress: number
): BuiltFormationSystem {
  if (data.id === "s2_protoplanetary") {
    return buildProtoplanetGapSystem(data, sharedGlowTex, initialProgress);
  }
  return buildNurseryFormationSystem(data, anisotropy, sharedGlowTex, initialProgress);
}

// ===========================================================================
// HERO SYSTEM: Newborn Molten Protoplanet inside Carved Accretion Disk Gap
// ===========================================================================
function buildProtoplanetGapSystem(
  data: CelestialBodyData,
  sharedGlowTex: THREE.CanvasTexture,
  initialProgress: number
): BuiltFormationSystem {
  const group = new THREE.Group();
  group.position.set(data.position[0], data.position[1], data.position[2]);

  let progress = THREE.MathUtils.clamp(initialProgress, 0, 1);

  const systemPlane = new THREE.Group();
  systemPlane.rotation.x = THREE.MathUtils.degToRad(18);
  systemPlane.rotation.z = THREE.MathUtils.degToRad(-8);
  group.add(systemPlane);

  // 1. Central Young Star illuminating the Protoplanetary Disk
  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uTime;
      void main() {
        float conv = sin(vPos.x * 2.2 + uTime * 2.0) * cos(vPos.y * 2.1 - uTime * 1.7) * sin(vPos.z * 2.3 + uTime * 1.4);
        float c = clamp(conv * 0.5 + 0.5, 0.0, 1.0);
        float ndv = max(0.0, dot(vNormal, vViewDir));
        float rim = pow(1.0 - ndv, 2.0);
        vec3 core = mix(vec3(1.55, 0.96, 0.34), vec3(2.15, 1.92, 1.42), pow(c, 1.4));
        core += vec3(1.25, 0.72, 0.25) * rim * 0.5;
        gl_FragColor = vec4(core, 1.0);
      }
    `,
  });
  const starMesh = new THREE.Mesh(new THREE.SphereGeometry(5.8, 40, 40), starMat);
  systemPlane.add(starMesh);

  const starGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sharedGlowTex,
      color: 0xfde68a,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  starGlow.scale.setScalar(38);
  starMesh.add(starGlow);

  // 2. Protoplanetary Gas & Dust Disk with Prominent Carved Orbital Gap at r = 22.0
  const diskGeo = new THREE.RingGeometry(8.5, 48.0, 144, 8);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: progress },
      uCoupled: { value: 1.0 },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform float uTime;
      uniform float uProgress;
      uniform float uCoupled;

      void main() {
        float r = length(vPos.xz);
        float t = clamp((r - 8.5) / 39.5, 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);

        float spiral = sin(angle * 3.0 - r * 0.38 + uTime * 1.55) * 0.5 + 0.5;
        float turbulence = sin(r * 1.35 + angle * 5.0 - uTime * 2.1) * 0.5 + 0.5;

        // Carved planetary gap centered at r = 22.0 (widens as orbit clears in Stage 4)
        float gapWidth = mix(3.4, 5.2, smoothstep(0.55, 1.0, uProgress));
        float gap = exp(-pow((r - 22.0) / gapWidth, 2.0));
        float gapMask = 1.0 - clamp(gap * mix(0.84, 0.98, uProgress), 0.0, 0.98);

        // Bright compressed inner/outer gap rim glowing from White Hole shock & accretion heating
        float gapRimInner = exp(-pow((r - 17.2) / 1.15, 2.0));
        float gapRimOuter = exp(-pow((r - 27.0) / 1.35, 2.0));
        float rimGlow = (gapRimInner + gapRimOuter) * (0.6 + 0.4 * uCoupled) * (1.0 - smoothstep(0.75, 1.0, uProgress));

        vec3 hotInner = vec3(1.5, 0.72, 0.22);
        vec3 warmMid = vec3(1.05, 0.48, 0.24);
        vec3 outerDust = vec3(0.32, 0.62, 0.98);

        vec3 col = mix(hotInner, warmMid, smoothstep(0.0, 0.55, t));
        col = mix(col, outerDust, smoothstep(0.52, 0.92, t));
        col *= 0.58 + 0.42 * (spiral * 0.65 + turbulence * 0.35);
        col += vec3(1.6, 0.88, 0.38) * rimGlow;

        float edgeFade = smoothstep(0.0, 0.09, t) * (1.0 - smoothstep(0.72, 1.0, t));
        // Disk thins dramatically in Stage 4 as the young world becomes independent of the disk
        float diskDensity = mix(0.92, 0.18, smoothstep(0.68, 1.0, uProgress));
        float alpha = edgeFade * gapMask * diskDensity * (0.52 + 0.48 * spiral);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  systemPlane.add(diskMesh);

  // 3. HERO NEWBORN PROTOPLANET inside the Gap (r = 22.0)
  const orbitRadius = 22.0;
  const protoOrbitGroup = new THREE.Group();
  systemPlane.add(protoOrbitGroup);

  const protoplanetGroup = new THREE.Group();
  protoplanetGroup.position.set(orbitRadius, 0, 0);
  protoOrbitGroup.add(protoplanetGroup);

  // 3a. Protoplanet Sphere with 4-Stage Magma Ocean -> Differentiation -> Basalt Crust -> Young Terrestrial Shader
  const protoMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: progress },
      uStarDir: { value: new THREE.Vector3(-1, 0.2, 0).normalize() },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vNormalWorld;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uProgress;
      uniform vec3 uStarDir;

      float hash3(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash3(i + vec3(0,0,0)), hash3(i + vec3(1,0,0)), f.x),
              mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
              mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p = p * 2.05 + vec3(1.7, 9.2, 4.1);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 p = normalize(vPos);
        float n1 = fbm(p * 3.8 + vec3(uTime * 0.04, 0.0, -uTime * 0.03));
        float n2 = fbm(p * 8.5 - vec3(0.0, uTime * 0.05, 0.0));
        float cracks = 1.0 - abs(n1 * 2.0 - 1.0);
        float lavaVeins = pow(clamp(cracks, 0.0, 1.0), 2.8);

        // Glowing impact craters active in Stage 1, fading in Stage 2-3
        float craterA = exp(-pow(distance(p, normalize(vec3(0.7, 0.4, 0.55))) * 5.2, 2.0));
        float craterB = exp(-pow(distance(p, normalize(vec3(-0.6, -0.3, 0.72))) * 6.0, 2.0));
        float craterC = exp(-pow(distance(p, normalize(vec3(0.2, -0.75, -0.6))) * 5.6, 2.0));
        float flashPulse = 0.65 + 0.35 * sin(uTime * 5.4 + n2 * 6.0);
        float impactHotspots = (craterA + craterB + craterC) * (1.0 - smoothstep(0.18, 0.72, uProgress)) * flashPulse;

        float ndl = max(0.08, dot(vNormalWorld, normalize(uStarDir)));
        float ndv = max(0.0, dot(vNormalWorld, vViewDir));
        float fresnel = pow(1.0 - ndv, 2.6);

        // Stage 1: Magma Ocean & Incandescent Impact Craters
        vec3 magmaBright = vec3(1.85, 0.85, 0.22);
        vec3 magmaDeep = vec3(0.95, 0.22, 0.05);
        vec3 slagCrust = vec3(0.24, 0.09, 0.06);
        vec3 stage1Col = mix(slagCrust, magmaDeep, smoothstep(0.32, 0.68, n1));
        stage1Col = mix(stage1Col, magmaBright, clamp(lavaVeins * 1.1 + impactHotspots * 1.25, 0.0, 1.0));
        stage1Col += vec3(1.9, 1.4, 0.7) * impactHotspots * 0.85;

        // Stage 2: Differentiation (Spherical smoothing, silicate crust vs glowing mantle fissures)
        vec3 silicate = vec3(0.36, 0.16, 0.11);
        vec3 stage2Col = mix(silicate * (0.45 + 0.75 * ndl), vec3(1.45, 0.45, 0.1), pow(lavaVeins, 1.4) * 0.92);
        stage2Col += vec3(1.1, 0.42, 0.15) * impactHotspots * 0.45;

        // Stage 3: Cooling & Dark Basalt Crust (koyu kırmızı-kahverengi tonlar + donan lav gölleri)
        vec3 basaltDark = vec3(0.19, 0.11, 0.10);
        vec3 redBrown = vec3(0.38, 0.16, 0.12);
        vec3 stage3Col = mix(basaltDark, redBrown, smoothstep(0.38, 0.72, n2)) * (0.35 + 0.85 * ndl);
        stage3Col += vec3(0.95, 0.22, 0.06) * pow(lavaVeins, 3.2) * 0.65;

        // Stage 4: First Atmosphere & Young Terrestrial Stability (basalt continents + early ocean basins)
        vec3 landBasalt = mix(vec3(0.24, 0.20, 0.17), vec3(0.42, 0.31, 0.22), n2);
        vec3 earlyOcean = vec3(0.08, 0.28, 0.44);
        float seaMask = smoothstep(0.46, 0.56, n1);
        vec3 stage4Col = mix(earlyOcean, landBasalt, seaMask) * (0.3 + 0.95 * ndl);
        stage4Col += vec3(0.42, 0.75, 0.95) * fresnel * 0.45;

        vec3 col = stage1Col;
        col = mix(col, stage2Col, smoothstep(0.22, 0.38, uProgress));
        col = mix(col, stage3Col, smoothstep(0.50, 0.68, uProgress));
        col = mix(col, stage4Col, smoothstep(0.76, 0.94, uProgress));

        // Primordial atmospheric rim shift across stages
        vec3 rim1 = vec3(1.1, 0.42, 0.12);
        vec3 rim2 = vec3(0.95, 0.55, 0.28);
        vec3 rim3 = vec3(0.58, 0.28, 0.22);
        vec3 rim4 = vec3(0.35, 0.78, 1.15);
        vec3 rimCol = mix(rim1, rim2, smoothstep(0.2, 0.45, uProgress));
        rimCol = mix(rimCol, rim3, smoothstep(0.5, 0.7, uProgress));
        rimCol = mix(rimCol, rim4, smoothstep(0.75, 0.95, uProgress));
        col += rimCol * fresnel * 0.52;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const protoMesh = new THREE.Mesh(new THREE.SphereGeometry(3.6, 48, 48), protoMat);
  protoplanetGroup.add(protoMesh);

  // 3b. Primordial Atmosphere / Volcanic Outgassing Shell (Stage 2..4)
  const atmoMat = new THREE.ShaderMaterial({
    uniforms: {
      uProgress: { value: progress },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      uniform float uProgress;
      void main() {
        float rim = pow(1.0 - max(0.0, dot(vNormal, vView)), 2.5);
        float appear = smoothstep(0.22, 0.42, uProgress);
        vec3 volcanicHaze = vec3(0.95, 0.48, 0.22);
        vec3 coolingSmoke = vec3(0.65, 0.34, 0.26);
        vec3 youngSky = vec3(0.38, 0.82, 1.25);
        vec3 c = mix(volcanicHaze, coolingSmoke, smoothstep(0.45, 0.72, uProgress));
        c = mix(c, youngSky, smoothstep(0.74, 0.95, uProgress));
        gl_FragColor = vec4(c, rim * appear * 0.62);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(4.02, 36, 36), atmoMat);
  protoplanetGroup.add(atmoMesh);

  // 3c. Spiral Accretion Arms feeding gas & dust into the Protoplanet during Stage 1-2
  const spiralCount = 120;
  const spPos = new Float32Array(spiralCount * 3);
  const spCols = new Float32Array(spiralCount * 3);
  const spArm = new Uint8Array(spiralCount);
  const spPhase = new Float32Array(spiralCount);
  const cArmHot = new THREE.Color(0xfdba74);
  const cArmDust = new THREE.Color(0xf97316);
  const cArmShock = new THREE.Color(0x67e8f9);

  for (let i = 0; i < spiralCount; i++) {
    spArm[i] = i % 2;
    spPhase[i] = Math.random();
    const col = i % 5 === 0 ? cArmShock : i % 2 === 0 ? cArmHot : cArmDust;
    spCols[i * 3] = col.r;
    spCols[i * 3 + 1] = col.g;
    spCols[i * 3 + 2] = col.b;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute("position", new THREE.BufferAttribute(spPos, 3));
  spGeo.setAttribute("color", new THREE.BufferAttribute(spCols, 3));
  const spMat = new THREE.PointsMaterial({
    size: 0.75,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const spiralPoints = new THREE.Points(spGeo, spMat);
  spiralPoints.frustumCulled = false;
  protoplanetGroup.add(spiralPoints);

  // 3d. Impact Shockwave Rings & Magma Glow Sprite (Stage 1 bombardment)
  const shockRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xfef08a : 0xf97316,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 32), rMat);
    ring.rotation.set(i * 1.1, i * 0.8, 0);
    protoplanetGroup.add(ring);
    shockRings.push(ring);
  }

  const protoGlowMat = new THREE.SpriteMaterial({
    map: sharedGlowTex,
    color: 0xf97316,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const protoGlow = new THREE.Sprite(protoGlowMat);
  protoGlow.scale.setScalar(16);
  protoplanetGroup.add(protoGlow);

  // 4. Bombarding Planetesimals & Asteroids swarming the disk and plunging into the gap
  const planetesimalCount = 78;
  const pGeo = new THREE.DodecahedronGeometry(0.38, 0);
  const pMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.76,
    metalness: 0.25,
    emissive: 0xea580c,
    emissiveIntensity: 0.45,
  });
  const planetesimals = new THREE.InstancedMesh(pGeo, pMat, planetesimalCount);
  planetesimals.frustumCulled = false;

  const pRadii = new Float32Array(planetesimalCount);
  const pAngles = new Float32Array(planetesimalCount);
  const pSpeeds = new Float32Array(planetesimalCount);
  const pScales = new Float32Array(planetesimalCount);
  for (let i = 0; i < planetesimalCount; i++) {
    // Cluster half near the gap edges (16..28), half across outer disk
    const r = i % 2 === 0 ? 17.5 + Math.random() * 9.5 : 11 + Math.random() * 34;
    pRadii[i] = r;
    pAngles[i] = Math.random() * Math.PI * 2;
    pSpeeds[i] = 0.28 + (16 / r) * 0.42;
    pScales[i] = 0.55 + Math.random() * 1.15;
  }
  systemPlane.add(planetesimals);

  const systemLight = new THREE.PointLight(0xfde68a, 4.2, 260, 1.0);
  group.add(systemLight);

  const protoLight = new THREE.PointLight(0xf97316, 2.4, 55, 1.4);
  protoplanetGroup.add(protoLight);

  const clickProxy = new THREE.Mesh(
    new THREE.SphereGeometry(26, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  clickProxy.layers.set(1);
  clickProxy.userData.bodyId = data.id;
  group.add(clickProxy);

  const update = (
    elapsed: number,
    delta: number,
    timeScale: number,
    coupled: boolean
  ) => {
    const p = progress;
    const spinDelta = delta * Math.min(timeScale, 8);

    starMat.uniforms.uTime.value = elapsed;
    diskMat.uniforms.uTime.value = elapsed;
    diskMat.uniforms.uProgress.value = p;
    diskMat.uniforms.uCoupled.value = coupled ? 1.0 : 0.15;
    diskMesh.rotation.y += spinDelta * 0.12;

    // Orbit protoplanet inside the carved gap
    protoOrbitGroup.rotation.y += spinDelta * 0.22;
    protoMesh.rotation.y += spinDelta * 0.45;
    protoMat.uniforms.uTime.value = elapsed;
    protoMat.uniforms.uProgress.value = p;
    // Star is at local origin of systemPlane; rotate star-to-planet direction into world
    protoMat.uniforms.uStarDir.value
      .set(-1, 0.18, 0)
      .applyAxisAngle(THREE.Object3D.DEFAULT_UP, protoOrbitGroup.rotation.y)
      .normalize();

    atmoMat.uniforms.uProgress.value = p;

    // Protoplanet grows slightly via accretion in Stage 1->2, then stabilizes
    const massGrowth = THREE.MathUtils.lerp(0.84, 1.12, THREE.MathUtils.smoothstep(p, 0.0, 0.45));
    protoplanetGroup.scale.setScalar(massGrowth);

    // Thermal magma glow fades as the crust cools in Stage 3-4
    const heatGlow = 1.0 - THREE.MathUtils.smoothstep(p, 0.42, 0.88);
    protoGlowMat.opacity = 0.18 + heatGlow * 0.68;
    protoGlowMat.color.setHex(p > 0.78 ? 0x38bdf8 : p > 0.52 ? 0xb45309 : 0xf97316);
    protoGlow.scale.setScalar(THREE.MathUtils.lerp(10.5, 19.0, heatGlow));
    protoLight.intensity = 0.35 + heatGlow * 2.6;

    // Spiral accretion streamers feeding gas & dust into the protoplanet (Stage 1..3)
    const spiralEnv = 1.0 - THREE.MathUtils.smoothstep(p, 0.55, 0.88);
    spiralPoints.visible = spiralEnv > 0.02;
    if (spiralPoints.visible) {
      spMat.opacity = spiralEnv * (coupled ? 0.92 : 0.65);
      const posAttr = spGeo.attributes.position as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const flowSpeed = 0.36 * Math.min(timeScale, 6);
      for (let i = 0; i < spiralCount; i++) {
        spPhase[i] += delta * flowSpeed;
        if (spPhase[i] > 1) spPhase[i] -= 1;
        const t = spPhase[i]; // 0 = outer gap edge, 1 = plunges into protoplanet surface
        const armSign = spArm[i] === 0 ? 1 : -1;
        const r = THREE.MathUtils.lerp(12.2, 3.65, Math.pow(t, 0.85));
        const theta = armSign * (t * 2.9) + (spArm[i] * Math.PI) + elapsed * 0.6;
        const y = Math.sin(t * 6.0 + i) * (1 - t) * 1.1;
        arr[i * 3] = Math.cos(theta) * r;
        arr[i * 3 + 1] = y;
        arr[i * 3 + 2] = Math.sin(theta) * r;
      }
      posAttr.needsUpdate = true;
    }

    // Impact shockwave bursts on protoplanet surface (Stage 1 bombardment)
    const impactStrength = 1.0 - THREE.MathUtils.smoothstep(p, 0.18, 0.68);
    shockRings.forEach((ring, idx) => {
      ring.visible = impactStrength > 0.03;
      if (!ring.visible) return;
      const cycle = (elapsed * (0.95 + idx * 0.25) + idx * 0.33) % 1;
      const scale = 2.6 + cycle * 2.4;
      ring.scale.setScalar(scale);
      (ring.material as THREE.MeshBasicMaterial).opacity =
        (1 - cycle) * impactStrength * 0.72;
    });

    // Bombardment planetesimals disappear as orbit clears by Stage 4
    const pRemain = 1.0 - THREE.MathUtils.smoothstep(p, 0.56, 0.88);
    planetesimals.visible = pRemain > 0.03;
    if (planetesimals.visible) {
      pMat.emissiveIntensity = 0.12 + impactStrength * 0.55;
      for (let i = 0; i < planetesimalCount; i++) {
        pAngles[i] += spinDelta * pSpeeds[i];
        const r = pRadii[i];
        const a = pAngles[i];
        _dummy.position.set(Math.cos(a) * r, Math.sin(a * 2 + i) * 0.65, Math.sin(a) * r);
        _dummy.rotation.set(elapsed + i, elapsed * 0.6, 0);
        _dummy.scale.setScalar(pScales[i] * pRemain);
        _dummy.updateMatrix();
        planetesimals.setMatrixAt(i, _dummy.matrix);
      }
      planetesimals.instanceMatrix.needsUpdate = true;
    }

    // Move clickProxy with the protoplanet so clicking it selects the hero system
    protoplanetGroup.getWorldPosition(_dummy.position);
    group.worldToLocal(_dummy.position);
    clickProxy.position.copy(_dummy.position);
  };

  const getHeroWorldPos = (out: THREE.Vector3) => {
    return protoplanetGroup.getWorldPosition(out);
  };

  return {
    data,
    group,
    clickProxy,
    getProgress: () => progress,
    setProgress: (p: number) => {
      progress = THREE.MathUtils.clamp(p, 0, 1);
    },
    getHeroWorldPos,
    update,
  };
}

// ===========================================================================
// SECONDARY SYSTEM: Orionis-B Cloud Core -> Protostar -> Disk Formation
// ===========================================================================
function buildNurseryFormationSystem(
  data: CelestialBodyData,
  anisotropy: number,
  sharedGlowTex: THREE.CanvasTexture,
  initialProgress: number
): BuiltFormationSystem {
  const group = new THREE.Group();
  group.position.set(data.position[0], data.position[1], data.position[2]);

  let progress = THREE.MathUtils.clamp(initialProgress, 0, 1);

  const systemPlane = new THREE.Group();
  systemPlane.rotation.x = THREE.MathUtils.degToRad(16);
  systemPlane.rotation.z = THREE.MathUtils.degToRad(10);
  group.add(systemPlane);

  const cloudSprites: THREE.Sprite[] = [];
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.SpriteMaterial({
      map: sharedGlowTex,
      color: i % 2 === 0 ? 0xf472b6 : 0x38bdf8,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sp = new THREE.Sprite(mat);
    const a = (i / 6) * Math.PI * 2;
    sp.position.set(Math.cos(a) * 14, ((i % 3) - 1) * 5, Math.sin(a) * 14);
    sp.scale.setScalar(38);
    cloudSprites.push(sp);
    systemPlane.add(sp);
  }

  const cloudCount = 340;
  const cloudPos = new Float32Array(cloudCount * 3);
  const cloudCols = new Float32Array(cloudCount * 3);
  const cloudBaseR = new Float32Array(cloudCount);
  const cloudAngles = new Float32Array(cloudCount);
  const cloudY = new Float32Array(cloudCount);

  const cNebulaA = new THREE.Color(0xf472b6);
  const cNebulaB = new THREE.Color(0x38bdf8);
  const cDustWarm = new THREE.Color(0xf97316);

  for (let i = 0; i < cloudCount; i++) {
    const r = 10 + Math.random() * 38;
    const a = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * 24;
    cloudBaseR[i] = r;
    cloudAngles[i] = a;
    cloudY[i] = y;
    cloudPos[i * 3] = Math.cos(a) * r;
    cloudPos[i * 3 + 1] = y;
    cloudPos[i * 3 + 2] = Math.sin(a) * r;

    const mixCol = cNebulaA
      .clone()
      .lerp(cNebulaB, Math.random() * 0.6)
      .lerp(cDustWarm, Math.random() * 0.35);
    cloudCols[i * 3] = mixCol.r;
    cloudCols[i * 3 + 1] = mixCol.g;
    cloudCols[i * 3 + 2] = mixCol.b;
  }
  const cloudGeo = new THREE.BufferGeometry();
  cloudGeo.setAttribute("position", new THREE.BufferAttribute(cloudPos, 3));
  cloudGeo.setAttribute("color", new THREE.BufferAttribute(cloudCols, 3));
  const cloudMat = new THREE.PointsMaterial({
    size: 0.65,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cloudPoints = new THREE.Points(cloudGeo, cloudMat);
  systemPlane.add(cloudPoints);

  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIgnition: { value: 0 },
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vPos = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uTime;
      uniform float uIgnition;
      void main() {
        float cells = sin(vPos.x * 2.1 + uTime * 2.2) * cos(vPos.y * 2.3 - uTime * 1.8) * sin(vPos.z * 2.0 + uTime * 1.5);
        float c = clamp(cells * 0.5 + 0.5, 0.0, 1.0);
        float ndv = max(0.0, dot(vNormal, vViewDir));
        float rim = pow(1.0 - ndv, 2.2);
        vec3 protoRed = vec3(1.1, 0.32, 0.08);
        vec3 amberStar = vec3(1.6, 0.95, 0.28);
        vec3 fusionWhite = vec3(2.1, 1.9, 1.45);
        vec3 base = mix(protoRed, amberStar, smoothstep(0.0, 0.6, uIgnition));
        base = mix(base, fusionWhite, pow(c, 1.6) * smoothstep(0.35, 1.0, uIgnition));
        base += vec3(1.3, 0.7, 0.25) * rim * 0.55;
        gl_FragColor = vec4(base, 1.0);
      }
    `,
  });
  const starMesh = new THREE.Mesh(new THREE.SphereGeometry(5.6, 40, 40), starMat);
  systemPlane.add(starMesh);

  const starGlowMat = new THREE.SpriteMaterial({
    map: sharedGlowTex,
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starGlow = new THREE.Sprite(starGlowMat);
  starGlow.scale.setScalar(30);
  starMesh.add(starGlow);

  const jetGeo = new THREE.ConeGeometry(2.2, 30, 20, 1, true);
  const jetMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uStrength: { value: 0 },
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
      uniform float uTime;
      uniform float uStrength;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.8) * smoothstep(0.0, 0.16, vUv.y);
        float pulse = 0.78 + 0.22 * sin(vUv.y * 16.0 - uTime * 7.0);
        vec3 col = mix(vec3(1.4, 0.9, 0.4), vec3(0.45, 0.85, 1.35), vUv.y);
        gl_FragColor = vec4(col, fade * pulse * uStrength * 0.42);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const topJet = new THREE.Mesh(jetGeo, jetMat);
  topJet.position.y = 20;
  topJet.rotation.x = Math.PI;
  const botJet = new THREE.Mesh(jetGeo, jetMat);
  botJet.position.y = -20;
  systemPlane.add(topJet, botJet);

  const diskGeo = new THREE.RingGeometry(8.5, 42.0, 96, 4);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDiskAlpha: { value: 0.4 },
      uGapStrength: { value: 0.0 },
      uFrostGlow: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform float uTime;
      uniform float uDiskAlpha;
      uniform float uGapStrength;
      uniform float uFrostGlow;
      void main() {
        float r = length(vPos.xz);
        float t = clamp((r - 8.5) / 33.5, 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);
        float spiral = sin(angle * 3.0 - r * 0.35 + uTime * 1.4) * 0.5 + 0.5;
        float gapInner = exp(-pow((r - 18.0) / 2.0, 2.0));
        float gapOuter = exp(-pow((r - 33.0) / 2.4, 2.0));
        float gapMask = 1.0 - clamp((gapInner + gapOuter) * 0.88 * uGapStrength, 0.0, 0.92);
        float frostBand = exp(-pow((r - 25.0) / 1.1, 2.0));
        vec3 hotInner = vec3(1.45, 0.72, 0.24);
        vec3 icyOuter = vec3(0.28, 0.72, 1.15);
        vec3 col = mix(hotInner, icyOuter, smoothstep(0.35, 0.85, t));
        col *= 0.62 + 0.38 * spiral;
        col += vec3(0.45, 0.95, 1.35) * frostBand * uFrostGlow * 1.1;
        float edgeFade = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.75, 1.0, t));
        gl_FragColor = vec4(col, edgeFade * gapMask * uDiskAlpha * (0.55 + 0.45 * spiral));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const diskMesh = new THREE.Mesh(diskGeo, diskMat);
  systemPlane.add(diskMesh);

  const { surfaceMap } = createVeriditasTextures(anisotropy);
  const youngTerrestrial = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 28, 28),
    new THREE.MeshStandardMaterial({
      map: surfaceMap,
      color: 0xfdba74,
      emissive: new THREE.Color(0xf97316),
      emissiveIntensity: 0.75,
      roughness: 0.72,
    })
  );
  systemPlane.add(youngTerrestrial);

  const gasTex = createGasGiantTexture(anisotropy);
  const youngGiant = new THREE.Mesh(
    new THREE.SphereGeometry(3.0, 28, 28),
    new THREE.MeshStandardMaterial({
      map: gasTex,
      color: 0x7dd3fc,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.28,
      roughness: 0.55,
    })
  );
  systemPlane.add(youngGiant);

  const systemLight = new THREE.PointLight(0xf472b6, 2.2, 220, 1.1);
  group.add(systemLight);

  const clickProxy = new THREE.Mesh(
    new THREE.SphereGeometry(24, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  clickProxy.layers.set(1);
  clickProxy.userData.bodyId = data.id;
  group.add(clickProxy);

  const update = (
    elapsed: number,
    delta: number,
    timeScale: number,
    coupled: boolean
  ) => {
    const p = progress;
    const spinDelta = delta * Math.min(timeScale, 8);
    const collapseFactor = THREE.MathUtils.smoothstep(p, 0.0, 0.6);
    const cloudFade = 1.0 - THREE.MathUtils.smoothstep(p, 0.55, 0.96);
    cloudMat.opacity = THREE.MathUtils.lerp(0.88, 0.14, THREE.MathUtils.smoothstep(p, 0.3, 0.95));

    cloudSprites.forEach((sp, idx) => {
      const mat = sp.material as THREE.SpriteMaterial;
      mat.opacity = (0.34 - collapseFactor * 0.16) * (0.35 + 0.65 * cloudFade);
      const r = THREE.MathUtils.lerp(18, 8, collapseFactor);
      const ang = (idx / 6) * Math.PI * 2 + elapsed * 0.12;
      sp.position.set(
        Math.cos(ang) * r,
        ((idx % 3) - 1) * 5 * (1 - collapseFactor * 0.78),
        Math.sin(ang) * r
      );
      sp.scale.setScalar(THREE.MathUtils.lerp(42, 20, collapseFactor));
    });

    const cPosAttr = cloudGeo.attributes.position as THREE.BufferAttribute;
    const cArr = cPosAttr.array as Float32Array;
    const flattenY = 1 - collapseFactor * 0.86;
    const radialContract = THREE.MathUtils.lerp(1.12, 0.65, collapseFactor);
    for (let i = 0; i < cloudCount; i++) {
      cloudAngles[i] += spinDelta * (0.12 + 3.2 / Math.max(cloudBaseR[i], 6));
      const r = cloudBaseR[i] * radialContract;
      cArr[i * 3] = Math.cos(cloudAngles[i]) * r;
      cArr[i * 3 + 1] = cloudY[i] * flattenY;
      cArr[i * 3 + 2] = Math.sin(cloudAngles[i]) * r;
    }
    cPosAttr.needsUpdate = true;

    const starAppear = THREE.MathUtils.smoothstep(p, 0.12, 0.45);
    const ignition = THREE.MathUtils.smoothstep(p, 0.42, 0.76);
    starMesh.scale.setScalar(THREE.MathUtils.lerp(0.28, 1.05, starAppear));
    starMat.uniforms.uTime.value = elapsed;
    starMat.uniforms.uIgnition.value = ignition;
    starGlowMat.opacity = THREE.MathUtils.lerp(0.22, 0.88, ignition);

    const jetEnv =
      THREE.MathUtils.smoothstep(p, 0.18, 0.36) *
      (1 - THREE.MathUtils.smoothstep(p, 0.56, 0.82));
    jetMat.uniforms.uTime.value = elapsed;
    jetMat.uniforms.uStrength.value = jetEnv * (coupled ? 1.25 : 0.9);
    topJet.visible = jetEnv > 0.02;
    botJet.visible = jetEnv > 0.02;

    const diskForm = THREE.MathUtils.smoothstep(p, 0.18, 0.48);
    diskMat.uniforms.uTime.value = elapsed;
    diskMat.uniforms.uDiskAlpha.value = THREE.MathUtils.lerp(0.14, 0.85, diskForm);
    diskMat.uniforms.uFrostGlow.value = THREE.MathUtils.smoothstep(p, 0.48, 0.72);
    diskMat.uniforms.uGapStrength.value = THREE.MathUtils.smoothstep(p, 0.74, 0.96);
    diskMesh.rotation.y += spinDelta * 0.16;

    const planetGrowth = THREE.MathUtils.smoothstep(p, 0.78, 0.99);
    youngTerrestrial.visible = planetGrowth > 0.02;
    youngGiant.visible = planetGrowth > 0.02;
    if (planetGrowth > 0.02) {
      const tAng = elapsed * 0.52;
      youngTerrestrial.position.set(Math.cos(tAng) * 18, 0, Math.sin(tAng) * 18);
      youngTerrestrial.scale.setScalar(THREE.MathUtils.lerp(0.25, 1.1, planetGrowth));
      const gAng = elapsed * 0.28 + 2.1;
      youngGiant.position.set(Math.cos(gAng) * 33, 0, Math.sin(gAng) * 33);
      youngGiant.scale.setScalar(THREE.MathUtils.lerp(0.22, 1.15, planetGrowth));
    }

    systemLight.color.setHex(p < 0.42 ? 0xf97316 : 0xfde68a);
    systemLight.intensity = THREE.MathUtils.lerp(1.5, 4.6, ignition);
  };

  return {
    data,
    group,
    clickProxy,
    getProgress: () => progress,
    setProgress: (p: number) => {
      progress = THREE.MathUtils.clamp(p, 0, 1);
    },
    getHeroWorldPos: (out: THREE.Vector3) => group.getWorldPosition(out),
    update,
  };
}

export function buildEnergyMatterCouplingRig(
  whiteHolePos: [number, number, number],
  targetPositions: Array<[number, number, number]>
): EnergyMatterCouplingRig {
  const root = new THREE.Group();
  const origin = new THREE.Vector3(...whiteHolePos);
  const targets = targetPositions.map((t) => new THREE.Vector3(...t));

  // Directional plasma, cosmic dust & heavy-element shockwave particles bridging White Hole -> Protoplanetary Disk
  const count = 300;
  const pos = new Float32Array(count * 3);
  const cols = new Float32Array(count * 3);
  const tProgress = new Float32Array(count);
  const tTargetIdx = new Uint8Array(count);
  const tJitter = new Float32Array(count);

  const cCyan = new THREE.Color(0x67e8f9);
  const cGold = new THREE.Color(0xfde68a);
  const cMagma = new THREE.Color(0xf97316);

  for (let i = 0; i < count; i++) {
    tProgress[i] = Math.random();
    tTargetIdx[i] = i % 3 === 2 && targets.length > 1 ? 1 : 0; // Weight 2/3 of outflow toward the hero Protoplanet disk!
    tJitter[i] = (Math.random() - 0.5) * 14;
    const c = i % 3 === 0 ? cCyan : i % 3 === 1 ? cGold : cMagma;
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.95,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  root.add(points);

  const update = (elapsed: number, delta: number, coupled: boolean, timeScale: number) => {
    root.visible = coupled;
    if (!coupled) return;

    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const speed = 0.25 * Math.min(timeScale, 6);

    for (let i = 0; i < count; i++) {
      tProgress[i] += delta * speed;
      if (tProgress[i] > 1) tProgress[i] -= 1;
      const t = tProgress[i];
      const tgt = targets[tTargetIdx[i]];

      const arc = Math.sin(t * Math.PI) * tJitter[i];
      const wave = Math.sin(t * 9.0 - elapsed * 2.5 + i) * (1 - t * 0.6) * 4.2;
      arr[i * 3] = THREE.MathUtils.lerp(origin.x, tgt.x, t) + arc * 0.45 + wave * 0.35;
      arr[i * 3 + 1] = THREE.MathUtils.lerp(origin.y, tgt.y, t) + Math.sin(t * Math.PI) * 9 + wave * 0.25;
      arr[i * 3 + 2] = THREE.MathUtils.lerp(origin.z, tgt.z, t) - arc * 0.45;
    }
    posAttr.needsUpdate = true;
  };

  return { root, update };
}
