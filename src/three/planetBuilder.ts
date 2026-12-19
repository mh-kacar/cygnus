import * as THREE from "three";
import { CelestialBodyData } from "../data/universeData";
import {
  createBioluminescentTexture,
  createDesertPlanetTexture,
  createGasGiantTexture,
  createGlowTexture,
  createIcePlanetTexture,
  createProtoplanetaryDiskTexture,
  createRingTexture,
  createRoguePlanetTextures,
  createVeriditasTextures,
  createVolcanicTextures,
} from "./proceduralTextures";

export interface BuiltCelestialBody {
  data: CelestialBodyData;
  group: THREE.Group;
  clickProxy: THREE.Mesh;
  update: (elapsed: number, delta: number) => void;
}

function createAtmosphereShell(radius: number, colorHex: string, intensity = 0.75): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius * 1.13, 48, 48);
  const col = new THREE.Color(colorHex);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: col },
      intensity: { value: intensity },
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
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, vViewDir));
        float alpha = pow(rim, 3.0) * intensity;
        gl_FragColor = vec4(glowColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

function createOrbitParticleCloud(
  count: number,
  minR: number,
  maxR: number,
  colorHex: number,
  size: number
): THREE.Points {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = minR + Math.random() * (maxR - minR);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi);
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return new THREE.Points(geo, mat);
}

export function buildCelestialBody(
  data: CelestialBodyData,
  anisotropy: number,
  sharedGlowTex: THREE.CanvasTexture
): BuiltCelestialBody {
  const group = new THREE.Group();
  group.position.set(data.position[0], data.position[1], data.position[2]);

  const updaters: Array<(elapsed: number, delta: number) => void> = [];

  if (data.category === "gas_giant") {
    const tex = createGasGiantTexture(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.68, metalness: 0.04 })
    );
    group.add(planet);
    group.add(createAtmosphereShell(data.radius, "#E5A96D", 0.52));

    if (data.hasRings && data.ringColors) {
      const ringTex = createRingTexture(data.ringColors[0], data.ringColors[1], anisotropy);
      const ringGeo = new THREE.RingGeometry(data.radius * 1.38, data.radius * 2.52, 128);
      ringGeo.rotateX(-Math.PI / 2);
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.sqrt(x * x + z * z);
        const t = (r - data.radius * 1.38) / (data.radius * 1.14);
        uv.setXY(i, t, 0.5);
      }
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          map: ringTex,
          transparent: true,
          side: THREE.DoubleSide,
          roughness: 0.78,
          depthWrite: false,
        })
      );
      ring.rotation.z = THREE.MathUtils.degToRad(16);
      ring.rotation.x = THREE.MathUtils.degToRad(10);
      group.add(ring);
    }

    updaters.push((_e, delta) => {
      planet.rotation.y += delta * 0.14;
    });
  } else if (data.category === "volcanic") {
    const { map, emissiveMap, bumpMap } = createVolcanicTextures(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.45,
        emissiveMap,
        emissive: new THREE.Color(0xff6b22),
        emissiveIntensity: 2.1,
        roughness: 0.85,
        metalness: 0.16,
      })
    );
    group.add(planet);
    group.add(createAtmosphereShell(data.radius, "#F97316", 0.72));

    const embers = createOrbitParticleCloud(140, data.radius * 1.06, data.radius * 1.48, 0xff7b29, 0.34);
    group.add(embers);

    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sharedGlowTex,
        color: 0xf97316,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    sprite.scale.setScalar(data.radius * 3.2);
    group.add(sprite);

    updaters.push((elapsed, delta) => {
      planet.rotation.y += delta * 0.09;
      embers.rotation.y -= delta * 0.18;
      (planet.material as THREE.MeshStandardMaterial).emissiveIntensity =
        1.85 + Math.sin(elapsed * 2.2) * 0.35;
    });
  } else if (data.category === "terrestrial") {
    const { surfaceMap, cloudMap, bumpMap, roughnessMap } = createVeriditasTextures(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map: surfaceMap,
        bumpMap,
        bumpScale: 0.35,
        roughnessMap,
        roughness: 1.0,
        metalness: 0.1,
      })
    );
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius * 1.024, 64, 64),
      new THREE.MeshStandardMaterial({
        map: cloudMap,
        transparent: true,
        opacity: 0.88,
        roughness: 0.92,
        depthWrite: false,
      })
    );
    group.add(planet, clouds);
    group.add(createAtmosphereShell(data.radius, "#38BDF8", 0.65));

    // Detailed orbital safe station (core ring + solar wings)
    const stationGroup = new THREE.Group();
    stationGroup.position.set(data.radius * 1.48, 2.6, 0);
    const stationRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.3, 0.14, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xdbe4ee,
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    const stationHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 1.4, 12),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.2,
      })
    );
    stationGroup.add(stationRing, stationHub);
    group.add(stationGroup);

    updaters.push((elapsed, delta) => {
      planet.rotation.y += delta * 0.08;
      clouds.rotation.y += delta * 0.12;
      stationGroup.rotation.x = elapsed * 0.45;
      stationGroup.rotation.y = elapsed * 0.6;
    });
  } else if (data.category === "ice") {
    const { map, bumpMap } = createIcePlanetTexture(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshPhysicalMaterial({
        map,
        bumpMap,
        bumpScale: 0.28,
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
      })
    );
    group.add(planet);
    group.add(createAtmosphereShell(data.radius, "#7DD3FC", 0.68));

    const frostParticles = createOrbitParticleCloud(
      110,
      data.radius * 1.15,
      data.radius * 1.65,
      0xbae6fd,
      0.26
    );
    group.add(frostParticles);

    if (data.hasRings && data.ringColors) {
      const ringTex = createRingTexture(data.ringColors[0], data.ringColors[1], anisotropy);
      const ringGeo = new THREE.RingGeometry(data.radius * 1.32, data.radius * 1.98, 96);
      ringGeo.rotateX(-Math.PI / 2);
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.sqrt(x * x + z * z);
        const t = (r - data.radius * 1.32) / (data.radius * 0.66);
        uv.setXY(i, t, 0.5);
      }
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          map: ringTex,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.z = THREE.MathUtils.degToRad(-22);
      group.add(ring);
    }

    updaters.push((_e, delta) => {
      planet.rotation.y += delta * 0.11;
      frostParticles.rotation.y += delta * 0.14;
    });
  } else if (data.category === "desert") {
    const { map, bumpMap } = createDesertPlanetTexture(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.42,
        roughness: 0.9,
        metalness: 0.06,
      })
    );
    group.add(planet);
    group.add(createAtmosphereShell(data.radius, "#EA580C", 0.44));

    const dustHaze = createOrbitParticleCloud(120, data.radius * 1.06, data.radius * 1.36, 0xfb923c, 0.25);
    group.add(dustHaze);

    updaters.push((_e, delta) => {
      planet.rotation.y += delta * 0.1;
      dustHaze.rotation.y += delta * 0.22;
    });
  } else if (data.category === "binary_star") {
    const starA = new THREE.Mesh(
      new THREE.SphereGeometry(8.5, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0xbfe0ff })
    );
    const glowA = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sharedGlowTex,
        color: 0x60a5fa,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowA.scale.setScalar(38);
    starA.add(glowA);

    const starB = new THREE.Mesh(
      new THREE.SphereGeometry(5.8, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0xfde68a })
    );
    const glowB = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sharedGlowTex,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowB.scale.setScalar(28);
    starB.add(glowB);

    const plasmaCloud = createOrbitParticleCloud(160, 6, 22, 0x93c5fd, 0.35);
    const binaryLight = new THREE.PointLight(0x93c5fd, 4.5, 260, 1.2);
    group.add(starA, starB, plasmaCloud, binaryLight);

    updaters.push((elapsed, delta) => {
      const a = elapsed * 0.45;
      starA.position.set(Math.cos(a) * 14, Math.sin(a * 0.5) * 2, Math.sin(a) * 14);
      starB.position.set(-Math.cos(a) * 18, -Math.sin(a * 0.5) * 2, -Math.sin(a) * 18);
      plasmaCloud.rotation.y += delta * 0.45;
    });
  } else if (data.category === "pulsar") {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0xf3e8ff })
    );
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sharedGlowTex,
        color: 0xa78bfa,
        transparent: true,
        opacity: 1.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glow.scale.setScalar(32);

    const beamPivot = new THREE.Group();
    const beamGeo = new THREE.ConeGeometry(4.6, 54, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamTop = new THREE.Mesh(beamGeo, beamMat);
    beamTop.position.y = 27;
    beamTop.rotation.x = Math.PI;
    const beamBot = new THREE.Mesh(beamGeo, beamMat);
    beamBot.position.y = -27;
    beamPivot.add(beamTop, beamBot);
    beamPivot.rotation.z = THREE.MathUtils.degToRad(32);

    const pulsarLight = new THREE.PointLight(0xa78bfa, 4.0, 240, 1.2);
    group.add(core, glow, beamPivot, pulsarLight);

    // Extra Magnetar dipole magnetic field arcs when it's a Magnetar
    if (data.id === "s2_magnetar") {
      const magGroup = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const loop = new THREE.Mesh(
          new THREE.TorusGeometry(9.5, 0.16, 8, 48, Math.PI * 1.4),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0x38bdf8 : 0xc084fc,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        loop.rotation.y = ang;
        loop.position.set(Math.cos(ang) * 5.2, 0, Math.sin(ang) * 5.2);
        magGroup.add(loop);
      }
      group.add(magGroup);
      updaters.push((_e, delta) => {
        beamPivot.rotation.y += delta * 5.2;
        magGroup.rotation.y += delta * 2.1;
      });
    } else {
      updaters.push((_e, delta) => {
        beamPivot.rotation.y += delta * 5.2;
      });
    }
  } else if (data.category === "nebula_world") {
    const { map, emissiveMap } = createBioluminescentTexture(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map,
        emissiveMap,
        emissive: new THREE.Color(0x2dd4bf),
        emissiveIntensity: 1.6,
        roughness: 0.28,
        metalness: 0.14,
      })
    );
    group.add(planet);
    group.add(createAtmosphereShell(data.radius, "#2DD4BF", 0.72));

    for (let i = 0; i < 8; i++) {
      const neb = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: sharedGlowTex,
          color: i % 2 === 0 ? 0x14b8a6 : 0x8b5cf6,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      const ang = (i / 8) * Math.PI * 2;
      neb.position.set(Math.cos(ang) * 28, (i % 3 - 1) * 10, Math.sin(ang) * 28);
      neb.scale.setScalar(50);
      group.add(neb);
    }

    updaters.push((_e, delta) => {
      planet.rotation.y += delta * 0.08;
    });
  } else if (data.category === "protoplanetary_disk") {
    // Nascent T-Tauri young star + sculpted protoplanetary accretion disk + condensing protoplanets
    const protostar = new THREE.Mesh(
      new THREE.SphereGeometry(6.2, 48, 48),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    const starGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: sharedGlowTex,
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    starGlow.scale.setScalar(38);
    protostar.add(starGlow);
    group.add(protostar);

    const diskTex = createProtoplanetaryDiskTexture(anisotropy);
    const innerR = 9.5;
    const outerR = 46;
    const diskGeo = new THREE.RingGeometry(innerR, outerR, 128);
    diskGeo.rotateX(-Math.PI / 2);
    const dPos = diskGeo.attributes.position;
    const dUv = diskGeo.attributes.uv;
    for (let i = 0; i < dPos.count; i++) {
      const x = dPos.getX(i);
      const z = dPos.getZ(i);
      const r = Math.sqrt(x * x + z * z);
      const t = (r - innerR) / (outerR - innerR);
      dUv.setXY(i, t, 0.5);
    }
    const diskMesh = new THREE.Mesh(
      diskGeo,
      new THREE.MeshBasicMaterial({
        map: diskTex,
        transparent: true,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    diskMesh.rotation.x = THREE.MathUtils.degToRad(14);
    diskMesh.rotation.z = THREE.MathUtils.degToRad(-9);
    group.add(diskMesh);

    const dustMotes = createOrbitParticleCloud(280, 10, 44, 0xfbbf24, 0.36);
    dustMotes.scale.set(1, 0.14, 1);
    diskMesh.add(dustMotes);

    // Three nascent protoplanets orbiting inside the carved disk gaps
    const protoSpecs = [
      { r: 20.5, size: 1.5, color: 0xf97316, speed: 0.55 },
      { r: 30.5, size: 2.1, color: 0x38bdf8, speed: 0.36 },
      { r: 39.2, size: 1.7, color: 0xa78bfa, speed: 0.24 },
    ];
    const protoMeshes = protoSpecs.map((spec, idx) => {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(spec.size, 24, 24),
        new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: 0.65,
          roughness: 0.55,
        })
      );
      diskMesh.add(m);
      return { mesh: m, spec, offset: idx * 2.1 };
    });

    const protoLight = new THREE.PointLight(0xfbbf24, 3.8, 250, 1.15);
    group.add(protoLight);

    updaters.push((elapsed, delta) => {
      diskMesh.rotation.y += delta * 0.14;
      dustMotes.rotation.y += delta * 0.22;
      for (const p of protoMeshes) {
        const a = elapsed * p.spec.speed + p.offset;
        p.mesh.position.set(Math.cos(a) * p.spec.r, 0, Math.sin(a) * p.spec.r);
      }
    });
  } else if (data.category === "rogue_planet") {
    const { map, emissiveMap, bumpMap } = createRoguePlanetTextures(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale: 0.4,
        emissiveMap,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 1.45,
        roughness: 0.48,
        metalness: 0.2,
      })
    );
    group.add(planet);
    group.add(createAtmosphereShell(data.radius, "#818CF8", 0.58));

    const auroraRing = new THREE.Mesh(
      new THREE.TorusGeometry(data.radius * 1.18, 0.24, 10, 72),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    auroraRing.rotation.x = THREE.MathUtils.degToRad(72);
    group.add(auroraRing);

    const frostCloud = createOrbitParticleCloud(130, data.radius * 1.12, data.radius * 1.68, 0x818cf8, 0.28);
    group.add(frostCloud);

    updaters.push((elapsed, delta) => {
      planet.rotation.y += delta * 0.07;
      frostCloud.rotation.y -= delta * 0.12;
      auroraRing.rotation.z += delta * 0.25;
      (planet.material as THREE.MeshStandardMaterial).emissiveIntensity =
        1.25 + Math.sin(elapsed * 1.9) * 0.28;
    });
  } else if (data.category === "super_earth") {
    const { surfaceMap, cloudMap, bumpMap, roughnessMap } = createVeriditasTextures(anisotropy);
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius, 64, 64),
      new THREE.MeshStandardMaterial({
        map: surfaceMap,
        bumpMap,
        bumpScale: 0.38,
        roughnessMap,
        roughness: 0.92,
        metalness: 0.12,
      })
    );
    const clouds = new THREE.Mesh(
      new THREE.SphereGeometry(data.radius * 1.022, 64, 64),
      new THREE.MeshStandardMaterial({
        map: cloudMap,
        transparent: true,
        opacity: 0.86,
        roughness: 0.9,
        depthWrite: false,
      })
    );
    group.add(planet, clouds);
    group.add(createAtmosphereShell(data.radius, "#34D399", 0.68));

    if (data.hasRings && data.ringColors) {
      const ringTex = createRingTexture(data.ringColors[0], data.ringColors[1], anisotropy);
      const ringGeo = new THREE.RingGeometry(data.radius * 1.36, data.radius * 2.42, 128);
      ringGeo.rotateX(-Math.PI / 2);
      const pos = ringGeo.attributes.position;
      const uv = ringGeo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const r = Math.sqrt(x * x + z * z);
        const t = (r - data.radius * 1.36) / (data.radius * 1.06);
        uv.setXY(i, t, 0.5);
      }
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshStandardMaterial({
          map: ringTex,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          roughness: 0.45,
          depthWrite: false,
        })
      );
      ring.rotation.z = THREE.MathUtils.degToRad(18);
      ring.rotation.x = THREE.MathUtils.degToRad(-12);
      group.add(ring);
    }

    updaters.push((_e, delta) => {
      planet.rotation.y += delta * 0.08;
      clouds.rotation.y += delta * 0.13;
    });
  }

  // Build orbiting moons / companion exoplanets
  if (data.moons && data.moons.length > 0) {
    data.moons.forEach((moonSpec, idx) => {
      const moonMat = moonSpec.name.includes("Obsidian")
        ? new THREE.MeshPhysicalMaterial({
            color: 0x312e81,
            metalness: 0.25,
            roughness: 0.06,
            clearcoat: 1.0,
            emissive: 0x6366f1,
            emissiveIntensity: 0.45,
          })
        : new THREE.MeshStandardMaterial({
            color: moonSpec.color,
            roughness: 0.82,
            metalness: 0.1,
          });
      const moonMesh = new THREE.Mesh(new THREE.SphereGeometry(moonSpec.radius, 32, 32), moonMat);
      group.add(moonMesh);

      const angleOffset = idx * 2.1;
      updaters.push((elapsed) => {
        const a = elapsed * moonSpec.speed + angleOffset;
        moonMesh.position.set(
          Math.cos(a) * moonSpec.distance,
          Math.sin(a * 0.6) * 2.5,
          Math.sin(a) * moonSpec.distance
        );
        moonMesh.rotation.y = elapsed * 0.3;
      });
    });
  }

  // Clickable invisible raycast proxy on layer 1
  const clickProxy = new THREE.Mesh(
    new THREE.SphereGeometry(Math.max(data.radius * 1.45, 16), 16, 16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  clickProxy.layers.set(1);
  clickProxy.userData.bodyId = data.id;
  group.add(clickProxy);

  return {
    data,
    group,
    clickProxy,
    update: (elapsed, delta) => {
      for (const fn of updaters) fn(elapsed, delta);
    },
  };
}

export { createGlowTexture };
