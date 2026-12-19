import * as THREE from "three";
import { CelestialBodyData } from "../data/universeData";

export interface BuiltWormholePortal {
  data: CelestialBodyData;
  group: THREE.Group;
  clickProxy: THREE.Mesh;
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
}

export interface WormholeTunnelRig {
  root: THREE.Group;
  update: (elapsed: number, delta: number, progress: number) => void;
}

export interface BuiltWhiteHole {
  data: CelestialBodyData;
  group: THREE.Group;
  clickProxy: THREE.Mesh;
  update: (elapsed: number, delta: number, cameraPos: THREE.Vector3) => void;
}

export function buildWormholePortal(
  data: CelestialBodyData,
  oppositeColorHex: string,
  sharedGlowTex: THREE.CanvasTexture
): BuiltWormholePortal {
  const group = new THREE.Group();
  group.position.set(data.position[0], data.position[1], data.position[2]);

  // 1. Spherical Gravitational Mirror Throat (Einstein-Rosen Aperture)
  const apertureRadius = data.radius * 0.84;
  const apertureMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPortalColor: { value: new THREE.Color(data.accentColor) },
      uOppositeColor: { value: new THREE.Color(oppositeColorHex) },
      uCameraPos: { value: new THREE.Vector3() },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vPosW = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uPortalColor;
      uniform vec3 uOppositeColor;
      uniform vec3 uCameraPos;
      varying vec3 vNormalW;
      varying vec3 vPosW;
      varying vec2 vUv;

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
        vec3 viewDir = normalize(uCameraPos - vPosW);
        float ndv = clamp(dot(normalize(vNormalW), viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 2.2);

        // Refracted opposite-universe nebula & starlight inside the mirror throat
        vec3 refracted = reflect(-viewDir, normalize(vNormalW));
        float angle = atan(refracted.y, refracted.x);
        float swirl = sin(angle * 5.0 - uTime * 2.2 + refracted.z * 6.0) * 0.5 + 0.5;
        float neb = noise(refracted.xy * 4.5 + vec2(uTime * 0.25, -uTime * 0.18));
        float stars = smoothstep(0.92, 0.995, noise(refracted.xy * 26.0 + refracted.z * 9.0));

        vec3 core = mix(vec3(0.03, 0.06, 0.16), uOppositeColor * 1.15, neb * 0.85);
        core += uPortalColor * swirl * 0.42 * (1.0 - fresnel * 0.5);
        core += vec3(0.95, 0.98, 1.0) * stars * 1.6;

        // Luminous spacetime refraction rim
        vec3 rim = mix(uPortalColor, vec3(0.75, 0.95, 1.0), 0.45) * fresnel * 2.3;
        vec3 finalCol = mix(core, rim, clamp(fresnel * 1.15, 0.0, 1.0));

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });

  const apertureSphere = new THREE.Mesh(
    new THREE.SphereGeometry(apertureRadius, 48, 48),
    apertureMat
  );
  group.add(apertureSphere);

  // 2. Refractive Outer Lensing Envelope
  const lensShellMat = new THREE.MeshPhysicalMaterial({
    color: 0xa5f3fc,
    emissive: new THREE.Color(data.accentColor),
    emissiveIntensity: 0.22,
    roughness: 0.06,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const lensShell = new THREE.Mesh(
    new THREE.SphereGeometry(apertureRadius * 1.14, 48, 48),
    lensShellMat
  );
  group.add(lensShell);

  // 3. Multi-Plane Counter-Rotating Spacetime Throat Coils
  const rings: THREE.Mesh[] = [];
  const ringConfigs = [
    { r: data.radius * 1.25, tube: 0.36, color: 0x22d3ee, opacity: 0.72, tiltX: 0.4, tiltZ: 0.2 },
    { r: data.radius * 1.52, tube: 0.26, color: 0xa78bfa, opacity: 0.55, tiltX: -0.7, tiltZ: 0.5 },
    { r: data.radius * 1.82, tube: 0.18, color: 0x34d399, opacity: 0.44, tiltX: 1.1, tiltZ: -0.4 },
  ];
  for (const cfg of ringConfigs) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r, cfg.tube, 14, 96),
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: cfg.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
    rings.push(ring);
    group.add(ring);
  }

  // 4. Spiral Spacetime Beacon Motes entering/exiting the bridge cleanly
  const moteCount = 260;
  const motePos = new Float32Array(moteCount * 3);
  const moteColors = new Float32Array(moteCount * 3);
  const c1 = new THREE.Color(data.accentColor);
  const c2 = new THREE.Color(oppositeColorHex);
  for (let i = 0; i < moteCount; i++) {
    const r = data.radius * (1.05 + Math.random() * 1.35);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    motePos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    motePos[i * 3 + 1] = r * Math.cos(phi);
    motePos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

    const mixC = c1.clone().lerp(c2, Math.random());
    moteColors[i * 3] = mixC.r;
    moteColors[i * 3 + 1] = mixC.g;
    moteColors[i * 3 + 2] = mixC.b;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute("color", new THREE.BufferAttribute(moteColors, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 0.58,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(motes);

  // 5. Outer Additive Portal Halo & Beacon PointLight
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sharedGlowTex,
      color: new THREE.Color(data.accentColor),
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.setScalar(data.radius * 4.2);
  group.add(halo);

  const portalLight = new THREE.PointLight(new THREE.Color(data.accentColor), 3.2, 220, 1.1);
  group.add(portalLight);

  // 6. Clickable invisible raycast proxy on layer 1
  const clickProxy = new THREE.Mesh(
    new THREE.SphereGeometry(data.radius * 1.7, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  clickProxy.layers.set(1);
  clickProxy.userData.bodyId = data.id;
  group.add(clickProxy);

  const update = (elapsed: number, delta: number, cameraPos: THREE.Vector3) => {
    apertureMat.uniforms.uTime.value = elapsed;
    apertureMat.uniforms.uCameraPos.value.copy(cameraPos);

    rings[0].rotation.y += delta * 0.52;
    rings[0].rotation.z += delta * 0.18;
    rings[1].rotation.x -= delta * 0.44;
    rings[1].rotation.y -= delta * 0.31;
    rings[2].rotation.z += delta * 0.36;
    rings[2].rotation.x += delta * 0.22;

    motes.rotation.y += delta * 0.35;
    motes.rotation.x += delta * 0.12;

    const pulse = 1 + Math.sin(elapsed * 2.4) * 0.05;
    halo.scale.setScalar(data.radius * 4.2 * pulse);
  };

  return { data, group, clickProxy, update };
}

export function buildWormholeTunnelRig(): WormholeTunnelRig {
  const root = new THREE.Group();
  root.visible = false;

  // Outer spacetime tunnel cylinder (oriented down -Z camera forward)
  const tunnelGeo = new THREE.CylinderGeometry(7.2, 7.2, 140, 48, 28, true);
  tunnelGeo.rotateX(Math.PI / 2);

  const tunnelMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 p = position;
        float wave = sin(p.z * 0.14 + uTime * 7.5) * 0.42;
        p.x += wave * cos(p.z * 0.08 + uTime * 3.0);
        p.y += wave * sin(p.z * 0.09 - uTime * 2.6);
        vLocalPos = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vLocalPos;
      uniform float uTime;
      uniform float uIntensity;

      void main() {
        float flow = fract(vUv.y * 6.0 + uTime * 2.8);
        float bands = sin(vUv.x * 25.1327 + vUv.y * 18.0 - uTime * 9.0) * 0.5 + 0.5;
        float streaks = pow(sin(vUv.x * 50.2654 - uTime * 4.5) * 0.5 + 0.5, 4.0);
        float zFade = smoothstep(-70.0, -15.0, vLocalPos.z) * smoothstep(20.0, -8.0, vLocalPos.z);

        vec3 cyanCol = vec3(0.12, 0.85, 0.98);
        vec3 violetCol = vec3(0.65, 0.42, 0.98);
        vec3 goldArc = vec3(0.98, 0.78, 0.35);

        vec3 col = mix(violetCol, cyanCol, bands);
        col += goldArc * streaks * 0.85;
        col += vec3(0.9, 0.98, 1.0) * smoothstep(0.75, 1.0, flow) * 0.65;

        float alpha = clamp((0.35 + streaks * 0.55) * uIntensity * zFade, 0.0, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const tunnelMesh = new THREE.Mesh(tunnelGeo, tunnelMat);
  tunnelMesh.position.set(0, 0, -30);
  root.add(tunnelMesh);

  // Inner faster electromagnetic plasma streaks
  const innerGeo = new THREE.CylinderGeometry(3.8, 3.8, 130, 36, 20, true);
  innerGeo.rotateX(Math.PI / 2);
  const innerMat = tunnelMat.clone();
  const innerMesh = new THREE.Mesh(innerGeo, innerMat);
  innerMesh.position.set(0, 0, -28);
  root.add(innerMesh);

  // High-speed Cherenkov & Electromagnetic particle arcs rushing past cockpit
  const streakCount = 460;
  const streakPos = new Float32Array(streakCount * 3);
  const streakCols = new Float32Array(streakCount * 3);
  const palette = [
    new THREE.Color(0x22d3ee),
    new THREE.Color(0xa78bfa),
    new THREE.Color(0x34d399),
    new THREE.Color(0xfde68a),
  ];
  for (let i = 0; i < streakCount; i++) {
    const r = 1.8 + Math.random() * 4.8;
    const ang = Math.random() * Math.PI * 2;
    streakPos[i * 3] = Math.cos(ang) * r;
    streakPos[i * 3 + 1] = Math.sin(ang) * r;
    streakPos[i * 3 + 2] = -Math.random() * 110;
    const c = palette[i % palette.length];
    streakCols[i * 3] = c.r;
    streakCols[i * 3 + 1] = c.g;
    streakCols[i * 3 + 2] = c.b;
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  streakGeo.setAttribute("color", new THREE.BufferAttribute(streakCols, 3));
  const streakMat = new THREE.PointsMaterial({
    size: 0.28,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakPoints = new THREE.Points(streakGeo, streakMat);
  root.add(streakPoints);

  // Blinding White Hole exit flare visible at the end of the Wormhole tunnel
  const exitBeaconMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const exitBeacon = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 32), exitBeaconMat);
  exitBeacon.position.set(0, 0, -55);
  root.add(exitBeacon);

  const update = (elapsed: number, delta: number, progress: number) => {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const intensity = Math.sin(p * Math.PI);
    const boosted = Math.pow(intensity, 0.55);

    tunnelMat.uniforms.uTime.value = elapsed;
    tunnelMat.uniforms.uIntensity.value = boosted;
    tunnelMesh.rotation.z += delta * 1.6;

    innerMat.uniforms.uTime.value = elapsed * 1.75;
    innerMat.uniforms.uIntensity.value = boosted * 0.8;
    innerMesh.rotation.z -= delta * 2.3;

    streakMat.opacity = boosted * 0.95;
    const posAttr = streakGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const speed = 150 * delta * (0.65 + boosted * 1.1);
    for (let i = 0; i < streakCount; i++) {
      const iz = i * 3 + 2;
      arr[iz] += speed;
      if (arr[iz] > 6) {
        arr[iz] = -108 - Math.random() * 14;
      }
    }
    posAttr.needsUpdate = true;

    // Swelling blinding light at the tunnel's end (0.45 -> 0.88)
    const beaconDrive = THREE.MathUtils.smoothstep(p, 0.38, 0.84) * (1 - THREE.MathUtils.smoothstep(p, 0.88, 1.0));
    exitBeaconMat.opacity = beaconDrive * 0.95;
    exitBeacon.scale.setScalar(0.6 + beaconDrive * 4.2);
    exitBeacon.position.z = THREE.MathUtils.lerp(-65, -8, beaconDrive);
  };

  return { root, update };
}

export function buildWhiteHoleRig(
  data: CelestialBodyData,
  sharedGlowTex: THREE.CanvasTexture
): BuiltWhiteHole {
  const group = new THREE.Group();
  group.position.set(data.position[0], data.position[1], data.position[2]);

  // 1. Blinding White-Gold-Cyan Erupting Core
  const coreMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCameraPos: { value: new THREE.Vector3() },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vPosW;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vPosW = worldPos.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCameraPos;
      varying vec3 vNormalW;
      varying vec3 vPosW;

      void main() {
        vec3 viewDir = normalize(uCameraPos - vPosW);
        float ndv = clamp(dot(normalize(vNormalW), viewDir), 0.0, 1.0);
        float fresnel = pow(1.0 - ndv, 1.7);
        float flare = sin(vPosW.x * 0.6 + uTime * 5.0) * cos(vPosW.y * 0.6 - uTime * 4.2) * 0.5 + 0.5;
        vec3 hotWhite = vec3(1.0, 0.99, 0.95) * 1.45;
        vec3 cyanPlasma = vec3(0.45, 0.94, 1.0) * 1.15;
        vec3 goldSurge = vec3(1.0, 0.84, 0.42);
        vec3 col = mix(hotWhite, cyanPlasma, fresnel * 0.65);
        col = mix(col, goldSurge, flare * fresnel * 0.45);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(data.radius * 0.85, 48, 48), coreMat);
  group.add(coreMesh);

  // 2. Expanding Shockwave & Repulsion Barrier Rings
  const rings: THREE.Mesh[] = [];
  const ringConfigs = [
    { r: data.radius * 1.35, tube: 0.42, color: 0xffffff, opacity: 0.85, tiltX: 0.35, tiltZ: 0.2 },
    { r: data.radius * 1.75, tube: 0.3, color: 0x67e8f9, opacity: 0.62, tiltX: -0.65, tiltZ: 0.45 },
    { r: data.radius * 2.15, tube: 0.22, color: 0xfde68a, opacity: 0.5, tiltX: 1.05, tiltZ: -0.35 },
  ];
  for (const cfg of ringConfigs) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.r, cfg.tube, 14, 96),
      new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: cfg.opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    ring.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
    rings.push(ring);
    group.add(ring);
  }

  // 3. Outward-Erupting Cosmic Matter & Plasma Particles (Billions of tons spewing outward)
  const ejectCount = 620;
  const ejectPos = new Float32Array(ejectCount * 3);
  const ejectDirs = new Float32Array(ejectCount * 3);
  const ejectSpeeds = new Float32Array(ejectCount);
  const ejectCols = new Float32Array(ejectCount * 3);
  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0x67e8f9),
    new THREE.Color(0xfde68a),
    new THREE.Color(0x93c5fd),
  ];

  for (let i = 0; i < ejectCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const dx = Math.sin(phi) * Math.cos(theta);
    const dy = Math.cos(phi);
    const dz = Math.sin(phi) * Math.sin(theta);
    ejectDirs[i * 3] = dx;
    ejectDirs[i * 3 + 1] = dy;
    ejectDirs[i * 3 + 2] = dz;

    const r = data.radius * (0.9 + Math.random() * 5.2);
    ejectPos[i * 3] = dx * r;
    ejectPos[i * 3 + 1] = dy * r;
    ejectPos[i * 3 + 2] = dz * r;
    ejectSpeeds[i] = 16 + Math.random() * 34;

    const c = palette[i % palette.length];
    ejectCols[i * 3] = c.r;
    ejectCols[i * 3 + 1] = c.g;
    ejectCols[i * 3 + 2] = c.b;
  }

  const ejectGeo = new THREE.BufferGeometry();
  ejectGeo.setAttribute("position", new THREE.BufferAttribute(ejectPos, 3));
  ejectGeo.setAttribute("color", new THREE.BufferAttribute(ejectCols, 3));
  const ejectPoints = new THREE.Points(
    ejectGeo,
    new THREE.PointsMaterial({
      size: 0.72,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  group.add(ejectPoints);

  // 4. Blinding Outer Corona Halo & High-Energy Light
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: sharedGlowTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.setScalar(data.radius * 5.5);
  group.add(halo);

  const whiteLight = new THREE.PointLight(0xf0f9ff, 4.8, 340, 0.8);
  group.add(whiteLight);

  const clickProxy = new THREE.Mesh(
    new THREE.SphereGeometry(data.radius * 1.9, 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  clickProxy.layers.set(1);
  clickProxy.userData.bodyId = data.id;
  group.add(clickProxy);

  const maxR = data.radius * 6.5;

  const update = (elapsed: number, delta: number, cameraPos: THREE.Vector3) => {
    coreMat.uniforms.uTime.value = elapsed;
    coreMat.uniforms.uCameraPos.value.copy(cameraPos);

    rings[0].rotation.y += delta * 0.8;
    rings[0].rotation.z -= delta * 0.35;
    rings[1].rotation.x -= delta * 0.65;
    rings[1].rotation.y += delta * 0.45;
    rings[2].rotation.z += delta * 0.55;

    const posAttr = ejectGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < ejectCount; i++) {
      const ix = i * 3;
      const spd = ejectSpeeds[i] * delta;
      arr[ix] += ejectDirs[ix] * spd;
      arr[ix + 1] += ejectDirs[ix + 1] * spd;
      arr[ix + 2] += ejectDirs[ix + 2] * spd;

      const dSq = arr[ix] * arr[ix] + arr[ix + 1] * arr[ix + 1] + arr[ix + 2] * arr[ix + 2];
      if (dSq > maxR * maxR) {
        const resetR = data.radius * 0.92;
        arr[ix] = ejectDirs[ix] * resetR;
        arr[ix + 1] = ejectDirs[ix + 1] * resetR;
        arr[ix + 2] = ejectDirs[ix + 2] * resetR;
      }
    }
    posAttr.needsUpdate = true;

    const pulse = 1 + Math.sin(elapsed * 4.2) * 0.08;
    halo.scale.setScalar(data.radius * 5.5 * pulse);
  };

  return { data, group, clickProxy, update };
}
