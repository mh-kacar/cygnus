import * as THREE from "three";
import { createRockFragmentTextures } from "./proceduralTextures";

export interface HorizonPhenomenaRig {
  root: THREE.Group;
  starGroup: THREE.Group;
  rockGroup: THREE.Group;
  starProxy: THREE.Mesh;
  rockProxy: THREE.Mesh;
  getStarWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  getRockWorldPos: (out: THREE.Vector3) => THREE.Vector3;
  setActivePhenomena: (showStar: boolean, showRock: boolean) => void;
  replayFormation: () => void;
  getFormationProgress: () => number;
  update: (elapsed: number, delta: number) => void;
}

const _dummy = new THREE.Object3D();
const _starCenter = new THREE.Vector3(0, 3, -10);

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createSculptedRockGeometry(radius: number, detail: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();
    const wave1 = Math.sin(dir.x * 3.8 + dir.y * 2.4) * Math.cos(dir.z * 3.1);
    const wave2 = Math.sin(dir.x * 8.2 - dir.z * 6.7) * 0.35;
    const facet = (hash3(Math.round(dir.x * 4), Math.round(dir.y * 4), Math.round(dir.z * 4)) - 0.5) * 0.22;
    const disp = 1.0 + wave1 * 0.22 + wave2 * 0.14 + facet;

    // Slight triaxial elongation so it reads clearly as an irregular cosmic rock fragment
    pos.setXYZ(
      i,
      v.x * disp * 1.18,
      v.y * disp * 0.88,
      v.z * disp * 1.04
    );
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function buildHorizonPhenomena(
  anisotropy: number,
  sharedGlowTex: THREE.CanvasTexture
): HorizonPhenomenaRig {
  const root = new THREE.Group();

  // =========================================================================
  // 1. YILDIZ OLUŞUMU (Protostar Formation inside the Event Horizon)
  // =========================================================================
  const starGroup = new THREE.Group();
  starGroup.position.copy(_starCenter);

  // 1a. Convective Protostellar Core (HDR ShaderMaterial)
  const coreGeo = new THREE.SphereGeometry(7.2, 64, 64);
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      ignition: { value: 1 },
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
      uniform float ignition;

      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
      }

      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash(i + vec3(0,0,0));
        float n100 = hash(i + vec3(1,0,0));
        float n010 = hash(i + vec3(0,1,0));
        float n110 = hash(i + vec3(1,1,0));
        float n001 = hash(i + vec3(0,0,1));
        float n101 = hash(i + vec3(1,0,1));
        float n011 = hash(i + vec3(0,1,1));
        float n111 = hash(i + vec3(1,1,1));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 p = normalize(vPos) * 3.4;
        float n1 = noise(p + vec3(time * 0.25, -time * 0.18, time * 0.15));
        float n2 = noise(p * 2.3 - vec3(time * 0.4, time * 0.3, -time * 0.25));
        float cells = smoothstep(0.2, 0.88, n1 * 0.62 + n2 * 0.38);

        float ndotv = max(0.0, dot(vNormal, vViewDir));
        float limb = pow(1.0 - ndotv, 2.2);

        vec3 ember = vec3(1.15, 0.34, 0.06);
        vec3 gold = vec3(1.65, 1.05, 0.32);
        vec3 whiteCore = vec3(2.1, 1.85, 1.35);

        vec3 baseCol = mix(ember, gold, cells);
        baseCol = mix(baseCol, whiteCore, pow(cells, 2.0) * ignition);
        baseCol += vec3(1.2, 0.55, 0.15) * limb * 0.65;

        float brightness = mix(0.45, 1.15, ignition);
        gl_FragColor = vec4(baseCol * brightness, 1.0);
      }
    `,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  starGroup.add(coreMesh);

  // 1b. Fresnel Stellar Corona Shell
  const coronaGeo = new THREE.SphereGeometry(9.4, 48, 48);
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      ignition: { value: 1 },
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
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      uniform float ignition;
      void main() {
        float ndotv = max(0.0, dot(vNormal, vViewDir));
        float rim = pow(1.0 - ndotv, 3.2);
        float pulse = 0.88 + 0.12 * sin(time * 3.1);
        vec3 col = mix(vec3(1.4, 0.52, 0.12), vec3(1.75, 1.45, 0.95), rim);
        gl_FragColor = vec4(col * pulse, rim * 0.92 * (0.35 + 0.65 * ignition));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const coronaMesh = new THREE.Mesh(coronaGeo, coronaMat);
  starGroup.add(coronaMesh);

  // 1c. Volumetric Radial Star Glow Sprite
  const glowSpriteMat = new THREE.SpriteMaterial({
    map: sharedGlowTex,
    color: 0xffc66d,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowSprite = new THREE.Sprite(glowSpriteMat);
  glowSprite.scale.setScalar(42);
  starGroup.add(glowSprite);

  // 1d. Collapsing Protostellar Gas & Heavy-Element Disk
  const diskGeo = new THREE.RingGeometry(8.4, 30, 128, 6);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      ignition: { value: 1 },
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
      uniform float time;
      uniform float ignition;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float r = length(vPos.xz);
        float t = clamp((r - 8.4) / 21.6, 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);

        // Spiral arms collapsing inward toward the protostar
        float spiral = angle + (1.0 - t) * 4.5 + time * 1.15;
        float n1 = noise(vec2(r * 0.45 - time * 0.8, spiral * 2.5));
        float n2 = noise(vec2(r * 0.95 + time * 0.4, spiral * 5.0));
        float dust = smoothstep(0.22, 0.88, n1 * 0.6 + n2 * 0.4);

        float edgeFade = smoothstep(0.0, 0.1, t) * (1.0 - smoothstep(0.45, 1.0, t));
        vec3 warmPlasma = vec3(1.55, 0.92, 0.35);
        vec3 ionizedCyan = vec3(0.32, 0.85, 1.25);
        vec3 deepNebula = vec3(0.75, 0.25, 0.18);

        vec3 col = mix(warmPlasma, deepNebula, t);
        col = mix(col, ionizedCyan, smoothstep(0.55, 0.95, t) * 0.45);
        float alpha = edgeFade * (0.28 + 0.62 * dust) * (0.45 + 0.55 * ignition);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const protoDisk = new THREE.Mesh(diskGeo, diskMat);
  protoDisk.rotation.z = THREE.MathUtils.degToRad(11);
  protoDisk.rotation.x = THREE.MathUtils.degToRad(14);
  starGroup.add(protoDisk);

  // 1e. Bipolar Protostellar Jets
  const jetGeo = new THREE.ConeGeometry(2.6, 36, 24, 1, true);
  const jetMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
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
      void main() {
        float fade = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.18, vUv.y);
        float ripple = 0.78 + 0.22 * sin(vUv.y * 18.0 - time * 6.0);
        vec3 col = mix(vec3(1.5, 1.15, 0.65), vec3(0.45, 0.85, 1.4), vUv.y);
        gl_FragColor = vec4(col, fade * 0.36 * ripple);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const topJet = new THREE.Mesh(jetGeo, jetMat);
  topJet.position.y = 25;
  topJet.rotation.x = Math.PI;
  const botJet = new THREE.Mesh(jetGeo, jetMat);
  botJet.position.y = -25;
  const jetPivot = new THREE.Group();
  jetPivot.add(topJet, botJet);
  jetPivot.rotation.z = THREE.MathUtils.degToRad(11);
  jetPivot.rotation.x = THREE.MathUtils.degToRad(14);
  starGroup.add(jetPivot);

  // 1f. In-Falling Gas & Plasma Motes collapsing into the forming star
  const infallCount = 340;
  const infallPos = new Float32Array(infallCount * 3);
  const infallRadii = new Float32Array(infallCount);
  const infallAngles = new Float32Array(infallCount);
  const infallY = new Float32Array(infallCount);
  for (let i = 0; i < infallCount; i++) {
    const r = 8.5 + Math.random() * 24;
    const a = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * 7.5;
    infallRadii[i] = r;
    infallAngles[i] = a;
    infallY[i] = y;
    infallPos[i * 3] = Math.cos(a) * r;
    infallPos[i * 3 + 1] = y;
    infallPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const infallGeo = new THREE.BufferGeometry();
  infallGeo.setAttribute("position", new THREE.BufferAttribute(infallPos, 3));
  const infallMat = new THREE.PointsMaterial({
    color: 0xffd79a,
    size: 0.48,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const infallPoints = new THREE.Points(infallGeo, infallMat);
  starGroup.add(infallPoints);

  // 1g. Stellar Light illuminating the Event Horizon interior and rock fragment
  const starLight = new THREE.PointLight(0xffcf88, 6.5, 220, 1.0);
  starGroup.add(starLight);

  // Click Proxy on layer 1
  const starProxy = new THREE.Mesh(
    new THREE.SphereGeometry(12, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  starProxy.layers.set(1);
  starProxy.userData.bodyId = "horizon_star";
  starGroup.add(starProxy);

  root.add(starGroup);

  // =========================================================================
  // 2. KANUNLA OLUŞAN KAYA PARÇASI (Law-Bound Condensing Rock Fragment)
  // =========================================================================
  const rockGroup = new THREE.Group();
  const rockOrbitRadius = 23.5;
  let rockOrbitAngle = 0.72; // Starts forward-right in cockpit view!
  rockGroup.position.set(
    _starCenter.x + Math.cos(rockOrbitAngle) * rockOrbitRadius,
    _starCenter.y - 3.0,
    _starCenter.z + Math.sin(rockOrbitAngle) * rockOrbitRadius
  );

  const rockCoreGroup = new THREE.Group();
  rockGroup.add(rockCoreGroup);

  const { map, bumpMap, roughnessMap, emissiveMap } = createRockFragmentTextures(anisotropy);
  const rockGeo = createSculptedRockGeometry(3.2, 3);
  const rockMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.45,
    roughnessMap,
    roughness: 0.92,
    metalness: 0.14,
    emissiveMap,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 1.15,
  });
  const mainRock = new THREE.Mesh(rockGeo, rockMat);
  rockCoreGroup.add(mainRock);

  // Fused accreted boulder shards welded onto the rock flanks (multi-part detail)
  const shardOffsets: Array<{ pos: [number, number, number]; scale: number; rot: [number, number, number] }> = [
    { pos: [2.45, 1.1, 0.9], scale: 1.05, rot: [0.4, 0.9, 0.2] },
    { pos: [-2.3, -0.8, 1.4], scale: 0.9, rot: [1.1, 0.2, 0.8] },
    { pos: [0.8, -1.9, -2.0], scale: 0.82, rot: [0.2, 1.4, 0.5] },
    { pos: [-1.4, 1.85, -1.5], scale: 0.74, rot: [0.8, 0.6, 1.2] },
  ];
  const shardMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.3,
    roughness: 0.82,
    metalness: 0.18,
    emissiveMap,
    emissive: new THREE.Color(0xf59e0b),
    emissiveIntensity: 0.75,
  });
  for (const s of shardOffsets) {
    const shard = new THREE.Mesh(createSculptedRockGeometry(1.15 * s.scale, 1), shardMat);
    shard.position.set(...s.pos);
    shard.rotation.set(...s.rot);
    rockCoreGroup.add(shard);
  }

  // Law Condensation Field Ring (visualizing the physical law locking matter into rock)
  const lawFieldMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform float time;
      void main() {
        float r = length(vPos.xz);
        float t = clamp((r - 5.0) / 2.2, 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);
        float segments = 0.5 + 0.5 * sin(angle * 12.0 - time * 2.4);
        float ringGlow = smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.7, 1.0, t));
        vec3 col = mix(vec3(0.22, 0.78, 1.15), vec3(1.15, 0.68, 0.18), segments);
        gl_FragColor = vec4(col, ringGlow * (0.35 + 0.45 * segments));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lawFieldGeo = new THREE.RingGeometry(5.0, 7.2, 96);
  lawFieldGeo.rotateX(-Math.PI / 2);
  const lawFieldRing = new THREE.Mesh(lawFieldGeo, lawFieldMat);
  lawFieldRing.rotation.z = THREE.MathUtils.degToRad(22);
  lawFieldRing.rotation.x = THREE.MathUtils.degToRad(-14);
  rockGroup.add(lawFieldRing);

  // Secondary thin crystal torus around the rock
  const lawTorus = new THREE.Mesh(
    new THREE.TorusGeometry(5.8, 0.06, 8, 72),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  lawTorus.rotation.x = THREE.MathUtils.degToRad(68);
  lawTorus.rotation.y = THREE.MathUtils.degToRad(24);
  rockGroup.add(lawTorus);

  // Condensing mineral pebbles spiraling inward onto the rock via InstancedMesh
  const pebbleCount = 48;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.28, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.75,
    metalness: 0.25,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.35,
  });
  const pebbles = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  const pebbleRadii = new Float32Array(pebbleCount);
  const pebbleAngles = new Float32Array(pebbleCount);
  const pebbleTilt = new Float32Array(pebbleCount);
  const pebbleScales = new Float32Array(pebbleCount);
  for (let i = 0; i < pebbleCount; i++) {
    pebbleRadii[i] = 4.0 + Math.random() * 6.5;
    pebbleAngles[i] = Math.random() * Math.PI * 2;
    pebbleTilt[i] = (Math.random() - 0.5) * 3.0;
    pebbleScales[i] = 0.6 + Math.random() * 1.1;
  }
  pebbles.frustumCulled = false;
  rockGroup.add(pebbles);

  // Heavy-element stream bridging the forming star to the rock fragment
  const streamCount = 120;
  const streamPos = new Float32Array(streamCount * 3);
  const streamProgress = new Float32Array(streamCount);
  for (let i = 0; i < streamCount; i++) {
    streamProgress[i] = Math.random();
  }
  const streamGeo = new THREE.BufferGeometry();
  streamGeo.setAttribute("position", new THREE.BufferAttribute(streamPos, 3));
  const streamMat = new THREE.PointsMaterial({
    color: 0x7dd3fc,
    size: 0.42,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streamPoints = new THREE.Points(streamGeo, streamMat);
  root.add(streamPoints);

  // Click Proxy on layer 1
  const rockProxy = new THREE.Mesh(
    new THREE.SphereGeometry(6.2, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  rockProxy.layers.set(1);
  rockProxy.userData.bodyId = "horizon_rock";
  rockGroup.add(rockProxy);

  root.add(rockGroup);

  let showStar = true;
  let showRock = true;
  let formationProgress = 0.25; // Smoothly animates 0.25 -> 1.0 on first sight

  const updateStream = (elapsed: number, delta: number) => {
    streamPoints.visible = showStar && showRock;
    if (!streamPoints.visible) return;
    const posAttr = streamGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < streamCount; i++) {
      streamProgress[i] += delta * 0.28;
      if (streamProgress[i] > 1) streamProgress[i] -= 1;
      const t = streamProgress[i];
      // Arc from forming star outer disk toward the condensing rock
      const arcAngle = rockOrbitAngle - (1 - t) * 0.55;
      const arcR = THREE.MathUtils.lerp(9.0, rockOrbitRadius, t);
      const swirl = Math.sin(t * Math.PI * 2 + elapsed * 1.4 + i) * (1 - t * 0.65) * 1.6;
      arr[i * 3] = _starCenter.x + Math.cos(arcAngle) * arcR + swirl * 0.4;
      arr[i * 3 + 1] =
        THREE.MathUtils.lerp(_starCenter.y, rockGroup.position.y, t) +
        Math.sin(t * Math.PI) * 2.2 +
        swirl * 0.3;
      arr[i * 3 + 2] = _starCenter.z + Math.sin(arcAngle) * arcR - swirl * 0.4;
    }
    posAttr.needsUpdate = true;
  };

  return {
    root,
    starGroup,
    rockGroup,
    starProxy,
    rockProxy,
    getStarWorldPos: (out: THREE.Vector3) => out.copy(_starCenter),
    getRockWorldPos: (out: THREE.Vector3) => out.copy(rockGroup.position),
    setActivePhenomena: (s: boolean, r: boolean) => {
      showStar = s;
      showRock = r;
      starGroup.visible = s;
      rockGroup.visible = r;
      streamPoints.visible = s && r;
    },
    replayFormation: () => {
      formationProgress = 0.04;
    },
    getFormationProgress: () => formationProgress,
    update: (elapsed: number, delta: number) => {
      formationProgress = Math.min(1, formationProgress + delta * 0.11);

      if (showStar) {
        const starScale = THREE.MathUtils.lerp(0.38, 1.0, THREE.MathUtils.smoothstep(formationProgress, 0, 0.55));
        const pulse = 1 + Math.sin(elapsed * 2.4) * 0.025;
        coreMesh.scale.setScalar(starScale * pulse);
        coronaMesh.scale.setScalar(starScale * (1 + Math.sin(elapsed * 1.8) * 0.035));
        glowSprite.scale.setScalar(THREE.MathUtils.lerp(24, 46, formationProgress));

        coreMat.uniforms.time.value = elapsed;
        coreMat.uniforms.ignition.value = THREE.MathUtils.smoothstep(formationProgress, 0.08, 0.65);
        coronaMat.uniforms.time.value = elapsed;
        coronaMat.uniforms.ignition.value = coreMat.uniforms.ignition.value;
        diskMat.uniforms.time.value = elapsed;
        diskMat.uniforms.ignition.value = coreMat.uniforms.ignition.value;
        jetMat.uniforms.time.value = elapsed;
        starLight.intensity = THREE.MathUtils.lerp(2.2, 6.8, coreMat.uniforms.ignition.value);

        coreMesh.rotation.y += delta * 0.12;
        protoDisk.rotation.y += delta * 0.18;

        // Spiral infall gas motes inward to core
        const posAttr = infallGeo.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < infallCount; i++) {
          infallRadii[i] -= delta * (2.6 + 10 / Math.max(infallRadii[i], 4));
          infallAngles[i] += delta * (0.65 + 4.0 / Math.max(infallRadii[i], 4));
          infallY[i] *= Math.pow(0.96, delta * 12);
          if (infallRadii[i] < 7.4) {
            infallRadii[i] = 24 + Math.random() * 9;
            infallAngles[i] = Math.random() * Math.PI * 2;
            infallY[i] = (Math.random() - 0.5) * 7.5;
          }
          arr[i * 3] = Math.cos(infallAngles[i]) * infallRadii[i];
          arr[i * 3 + 1] = infallY[i];
          arr[i * 3 + 2] = Math.sin(infallAngles[i]) * infallRadii[i];
        }
        posAttr.needsUpdate = true;
      }

      if (showRock) {
        // Gentle orbital drift beside the forming star
        rockOrbitAngle += delta * 0.075;
        rockGroup.position.set(
          _starCenter.x + Math.cos(rockOrbitAngle) * rockOrbitRadius,
          _starCenter.y - 2.6 + Math.sin(elapsed * 0.5) * 1.1,
          _starCenter.z + Math.sin(rockOrbitAngle) * rockOrbitRadius
        );

        // Rock condenses & solidifies from heavy elements once the star begins shining
        const rockForm = THREE.MathUtils.smoothstep(formationProgress, 0.28, 0.95);
        rockCoreGroup.scale.setScalar(THREE.MathUtils.lerp(0.18, 1.0, rockForm));
        rockCoreGroup.rotation.y += delta * 0.22;
        rockCoreGroup.rotation.x += delta * 0.08;

        rockMat.emissiveIntensity =
          THREE.MathUtils.lerp(2.4, 0.95, rockForm) + Math.sin(elapsed * 2.1) * 0.2;

        lawFieldMat.uniforms.time.value = elapsed;
        lawFieldRing.rotation.y += delta * 0.4;
        lawTorus.rotation.z -= delta * 0.55;

        // Animate condensing mineral pebbles spiraling into the rock
        for (let i = 0; i < pebbleCount; i++) {
          pebbleRadii[i] -= delta * 1.45;
          pebbleAngles[i] += delta * (1.2 + 2.5 / Math.max(pebbleRadii[i], 2));
          if (pebbleRadii[i] < 3.6) {
            pebbleRadii[i] = 8.2 + Math.random() * 3.4;
            pebbleAngles[i] = Math.random() * Math.PI * 2;
          }
          const r = pebbleRadii[i];
          const a = pebbleAngles[i];
          _dummy.position.set(
            Math.cos(a) * r,
            Math.sin(a * 1.5 + pebbleTilt[i]) * (r * 0.22),
            Math.sin(a) * r
          );
          _dummy.rotation.set(elapsed + i, elapsed * 0.7 + i, 0);
          _dummy.scale.setScalar(pebbleScales[i] * THREE.MathUtils.lerp(0.5, 1, rockForm));
          _dummy.updateMatrix();
          pebbles.setMatrixAt(i, _dummy.matrix);
        }
        pebbles.instanceMatrix.needsUpdate = true;
      }

      updateStream(elapsed, delta);
    },
  };
}
