import * as THREE from "three";

export interface BlackHoleGroup {
  root: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    cameraPos: THREE.Vector3,
    timeScale?: number,
    matterFeed?: number,
    flareWave?: number
  ) => void;
}

export function buildBlackHole(): BlackHoleGroup {
  const root = new THREE.Group();

  // 1. Event Horizon (pure pitch-black light-swallowing singularity sphere)
  const horizonGeo = new THREE.SphereGeometry(13.8, 64, 64);
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  root.add(horizonMesh);

  // 2. Photosphere / Gravitational Lensing Fresnel Shell (sharp contrast rim around light-swallowing core)
  const photosphereGeo = new THREE.SphereGeometry(16.8, 64, 64);
  const photosphereMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      uFlareWave: { value: 0 },
      uMatterFeed: { value: 0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float time;
      uniform float uFlareWave;
      uniform float uMatterFeed;
      void main() {
        float ndotv = max(0.0, dot(vNormal, vViewDir));
        float rim = pow(1.0 - ndotv, 4.0);
        float rapidPulse = 0.9 + 0.1 * sin(time * 7.5) + uFlareWave * 0.42 * pow(0.5 + 0.5 * sin(time * 15.0), 3.0);
        vec3 innerWhiteGold = vec3(1.85, 1.45, 0.92);
        vec3 outerAmber = vec3(1.2, 0.48, 0.1);
        vec3 col = mix(outerAmber, innerWhiteGold, rim) * (rapidPulse + uMatterFeed * 0.35);
        gl_FragColor = vec4(col, clamp(rim * (0.98 + uFlareWave * 0.25), 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const photosphereMesh = new THREE.Mesh(photosphereGeo, photosphereMat);
  root.add(photosphereMesh);

  // 3. Relativistic Accretion Disk with Rapid Flare Waves from Swallowed Light & Tidal Matter
  const diskGeo = new THREE.RingGeometry(14.8, 56, 160, 12);
  diskGeo.rotateX(-Math.PI / 2);
  const diskMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      uFlareWave: { value: 0 },
      uMatterFeed: { value: 0 },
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
      uniform float uFlareWave;
      uniform float uMatterFeed;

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
        float t = clamp((r - 14.8) / 41.2, 0.0, 1.0);
        float angle = atan(vPos.z, vPos.x);

        float spin = angle + time * (2.6 / (0.28 + t));
        float f1 = noise(vec2(r * 0.55, spin * 3.0));
        float f2 = noise(vec2(r * 1.25 - time * 0.9, spin * 7.0));
        float f3 = noise(vec2(r * 2.4 + time * 0.5, spin * 12.0));
        float filaments = smoothstep(0.14, 0.85, f1 * 0.5 + f2 * 0.32 + f3 * 0.18);

        // Rapid accretion shock/flare waves triggered by infalling matter & swallowed starlight
        float waveA = pow(0.5 + 0.5 * sin(r * 0.68 + time * 12.0 - angle * 3.0), 5.0);
        float waveB = pow(0.5 + 0.5 * sin(r * 1.35 - time * 17.5 + angle * 5.0), 6.0);
        float flareAmp = (waveA * 0.65 + waveB * 0.55) * (0.24 + uFlareWave * 1.4 + uMatterFeed * 0.95);

        float edgeAlpha = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.54, 1.0, t));
        float hotCore = pow(1.0 - t, 1.8);

        vec3 whiteGold = vec3(1.95, 1.62, 1.18);
        vec3 fieryAmber = vec3(1.32, 0.6, 0.14);
        vec3 deepCrimson = vec3(0.55, 0.12, 0.04);
        vec3 flareCyan = vec3(1.55, 1.85, 2.25);

        vec3 col = mix(deepCrimson, fieryAmber, hotCore * 1.2);
        col = mix(col, whiteGold, pow(hotCore, 2.0) * (0.55 + filaments * 0.65));
        col += mix(whiteGold, flareCyan, 0.32) * flareAmp * (0.4 + 0.6 * hotCore);

        float alpha = edgeAlpha * clamp(0.48 + 0.52 * filaments + flareAmp * 0.55, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const accretionDisk = new THREE.Mesh(diskGeo, diskMat);
  accretionDisk.rotation.z = THREE.MathUtils.degToRad(14);
  root.add(accretionDisk);

  // 4. Einstein Gravitational Lensing Arc (bent upper/lower light ring facing camera)
  const lensGeo = new THREE.RingGeometry(14.3, 28.5, 128, 3);
  const lensMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      uFlareWave: { value: 0 },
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
      uniform float uFlareWave;
      void main() {
        float r = length(vPos.xy);
        float t = clamp((r - 14.3) / 14.2, 0.0, 1.0);
        float angle = atan(vPos.y, vPos.x);
        float polarArc = 0.55 + 0.45 * abs(sin(angle));
        float shimmer = 0.84 + 0.16 * sin(angle * 8.0 + time * 3.8);
        float flareArc = pow(0.5 + 0.5 * sin(angle * 3.0 - time * 11.0), 4.0) * uFlareWave * 0.7;
        float alpha = smoothstep(0.0, 0.14, t) * pow(1.0 - t, 1.95) * (0.85 + flareArc) * polarArc * shimmer;
        vec3 col = mix(vec3(1.55, 1.3, 0.9), vec3(1.15, 0.48, 0.12), t);
        col += vec3(1.6, 1.4, 1.1) * flareArc;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const lensingHalo = new THREE.Mesh(lensGeo, lensMat);
  root.add(lensingHalo);

  // 5. Polar Relativistic Plasma Jets
  const jetGeo = new THREE.ConeGeometry(4.4, 68, 28, 1, true);
  const jetMat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      uFlareWave: { value: 0 },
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
      uniform float uFlareWave;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.5) * smoothstep(0.0, 0.15, vUv.y);
        float pulse = 0.8 + 0.2 * sin(vUv.y * 22.0 - time * 8.0) + uFlareWave * 0.45;
        vec3 col = mix(vec3(1.15, 0.72, 0.48), vec3(0.95, 0.96, 1.42), vUv.y);
        gl_FragColor = vec4(col, clamp(fade * 0.34 * pulse, 0.0, 0.9));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const topJet = new THREE.Mesh(jetGeo, jetMat);
  topJet.position.y = 46;
  topJet.rotation.x = Math.PI;
  topJet.rotation.z = THREE.MathUtils.degToRad(14);
  root.add(topJet);

  const bottomJet = new THREE.Mesh(jetGeo, jetMat);
  bottomJet.position.y = -46;
  bottomJet.rotation.z = THREE.MathUtils.degToRad(14);
  root.add(bottomJet);

  // 6. Actively In-Falling Spiraling Plasma Sparks
  const sparkCount = 340;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkAngles = new Float32Array(sparkCount);
  const sparkRadii = new Float32Array(sparkCount);
  const sparkY = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    const r = 15.5 + Math.random() * 38;
    const a = Math.random() * Math.PI * 2;
    sparkRadii[i] = r;
    sparkAngles[i] = a;
    sparkY[i] = (Math.random() - 0.5) * 2.2;
    sparkPos[i * 3] = Math.cos(a) * r;
    sparkPos[i * 3 + 1] = sparkY[i];
    sparkPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: 0xffd596,
    size: 0.52,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.rotation.z = THREE.MathUtils.degToRad(14);
  root.add(sparks);

  return {
    root,
    update: (
      elapsed: number,
      delta: number,
      cameraPos: THREE.Vector3,
      timeScale = 1,
      matterFeed = 0,
      flareWave = 0
    ) => {
      const scaledTime = elapsed * (1 + (timeScale - 1) * 0.25);
      photosphereMat.uniforms.time.value = scaledTime;
      photosphereMat.uniforms.uFlareWave.value = flareWave;
      photosphereMat.uniforms.uMatterFeed.value = matterFeed;

      diskMat.uniforms.time.value = scaledTime;
      diskMat.uniforms.uFlareWave.value = flareWave;
      diskMat.uniforms.uMatterFeed.value = matterFeed;

      lensMat.uniforms.time.value = scaledTime;
      lensMat.uniforms.uFlareWave.value = flareWave;

      jetMat.uniforms.time.value = scaledTime;
      jetMat.uniforms.uFlareWave.value = flareWave;

      lensingHalo.lookAt(cameraPos);

      // Spiral plasma sparks inward toward the Event Horizon
      const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const rate = THREE.MathUtils.clamp(1 + timeScale * 0.45 + matterFeed * 1.1, 1, 9);
      for (let i = 0; i < sparkCount; i++) {
        let r = sparkRadii[i] - delta * (2.6 + (54 - sparkRadii[i]) * 0.18) * rate;
        if (r <= 14.6) {
          r = 46 + (i % 10);
        }
        sparkRadii[i] = r;
        sparkAngles[i] += delta * (2.2 / Math.max(r * 0.05, 0.6)) * rate * 0.45;
        const a = sparkAngles[i];
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = sparkY[i] * ((r - 14) / 36);
        arr[i * 3 + 2] = Math.sin(a) * r;
      }
      attr.needsUpdate = true;
      sparkMat.opacity = THREE.MathUtils.clamp(0.75 + flareWave * 0.25, 0.75, 1.0);
    },
  };
}
