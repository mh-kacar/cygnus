import * as THREE from "three";
import {
  createAsteroidTextures,
  createGlowTexture,
  createVolcanicTextures,
} from "./proceduralTextures";

export type MeteorFinaleStage = "idle" | "warning" | "swarm" | "ended";

/** Free exploration duration inside Sector 3 (after the 4-phase merger ends) before the hyper-velocity swarm triggers. */
export const METEOR_FINALE_EXPLORE_SECONDS = 90; // T+01:30
export const METEOR_FINALE_WARNING_SECONDS = 4.5;
export const METEOR_FINALE_SWARM_SECONDS = 5.0;

export interface MeteorFinaleRig {
  root: THREE.Group;
  alarmLight: THREE.PointLight;
  update: (
    elapsed: number,
    delta: number,
    stage: MeteorFinaleStage,
    progress: number
  ) => void;
  dispose: () => void;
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

/**
 * Generates an irregular, heavily cratered, asymmetric basalt asteroid silhouette.
 * No rounded spheres or stylized shapes — built to read as fractured vacuum rock.
 */
function createCrateredBasaltGeometry(
  radius: number,
  detail: number,
  seed: number,
  asymmetry = 0.22
): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rand = mulberry32(Math.floor(seed * 9973) + 17);

  // Pre-generate realistic concave impact craters
  const craterCount = detail >= 4 ? 18 : 9;
  const craters: Array<{ dir: THREE.Vector3; angR: number; depth: number }> = [];
  for (let c = 0; c < craterCount; c++) {
    const u = rand() * 2 - 1;
    const phi = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    craters.push({
      dir: new THREE.Vector3(s * Math.cos(phi), u, s * Math.sin(phi)),
      angR: 0.22 + rand() * 0.34,
      depth: 0.08 + rand() * 0.14,
    });
  }

  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const s1 = seed * 1.91;
  const s2 = seed * 3.47;
  const s3 = seed * 5.83;

  // Slight triaxial elongation typical of real near-star fractured boulders
  const ax = 1.0 + (rand() - 0.5) * asymmetry * 1.6;
  const ay = 1.0 + (rand() - 0.5) * asymmetry * 1.4;
  const az = 1.0 + (rand() - 0.5) * asymmetry * 1.4;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    n.copy(v).normalize();

    const f1 = Math.sin(n.x * 3.1 + s1) * Math.cos(n.y * 3.6 + s2) * Math.sin(n.z * 2.9 + s3);
    const f2 = Math.sin(n.x * 7.4 - s2) * Math.sin(n.y * 6.8 + s3) * Math.cos(n.z * 7.1 + s1);
    const f3 = Math.abs(Math.sin((n.x * 1.2 - n.y * 0.9 + n.z * 0.7) * 5.8 + s1));
    let scale = 1.0 + f1 * 0.21 + f2 * 0.075 - f3 * 0.065;

    // Carve concave craters with crisp raised ejecta rims
    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const dot = THREE.MathUtils.clamp(n.dot(cr.dir), -1, 1);
      const ang = Math.acos(dot);
      if (ang < cr.angR * 1.25) {
        const t = ang / cr.angR;
        if (t < 1.0) {
          scale -= (1.0 - t * t) * cr.depth;
        } else {
          // Subtle raised crater rim
          const rt = (t - 1.0) / 0.25;
          scale += Math.sin(rt * Math.PI) * cr.depth * 0.26;
        }
      }
    }

    v.set(n.x * ax, n.y * ay, n.z * az).multiplyScalar(radius * Math.max(0.55, scale));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

interface MeteorEntry {
  group: THREE.Group;
  rock: THREE.Mesh;
  rockMat: THREE.MeshStandardMaterial;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  spin: THREE.Vector3;
  delay: number;
  baseScale: number;
}

interface DustPuffEntry {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  baseScale: number;
  delay: number;
}

/**
 * Astrophysically grounded vacuum hyper-velocity meteoroid collision rig (20–30 km/s).
 * Zero atmospheric flames or fire cones — uses charred cratered basalt, radiation-heated
 * ember/magma veins, billowing regolith dust veils, angular basalt shrapnel, microscopic
 * incandescent ejecta sparks, and crisp hyper-velocity motion-blur streaks.
 */
export function buildMeteorFinaleRig(anisotropy: number): MeteorFinaleRig {
  const root = new THREE.Group();
  root.visible = false;

  const disposables: Array<{ dispose: () => void }> = [];
  const lavaTex = createVolcanicTextures(anisotropy);
  const basaltTex = createAsteroidTextures(anisotropy);
  const glowTex = createGlowTexture();
  disposables.push(
    lavaTex.map,
    lavaTex.bumpMap,
    lavaTex.emissiveMap,
    basaltTex.map,
    basaltTex.bumpMap,
    glowTex
  );

  // Dim emergency red cockpit light + harsh ember key illuminating fractured rock edges
  const alarmLight = new THREE.PointLight(0xdc2626, 0, 22, 1.5);
  alarmLight.position.set(-0.8, 0.4, -1.6);
  root.add(alarmLight);

  const emberRimLight = new THREE.PointLight(0xf97316, 0, 24, 1.3);
  emberRimLight.position.set(1.6, 1.3, -4.6);
  root.add(emberRimLight);

  const starBackLight = new THREE.DirectionalLight(0xffcf9e, 1.15);
  starBackLight.position.set(-2.5, 2.2, -3.5);
  root.add(starBackLight);

  const rand = mulberry32(80421);
  const entries: MeteorEntry[] = [];

  const addMeteoroid = (
    radius: number,
    detail: number,
    seed: number,
    startPos: THREE.Vector3,
    endPos: THREE.Vector3,
    delay: number,
    isHero = false,
    emberHot = true
  ) => {
    const group = new THREE.Group();
    group.position.copy(startPos);

    const rockGeo = createCrateredBasaltGeometry(radius, detail, seed, isHero ? 0.28 : 0.34);
    const rockMat = new THREE.MeshStandardMaterial({
      map: isHero ? lavaTex.map : emberHot ? lavaTex.map : basaltTex.map,
      bumpMap: isHero ? lavaTex.bumpMap : basaltTex.bumpMap,
      bumpScale: isHero ? 0.22 : 0.14,
      emissiveMap: isHero || emberHot ? lavaTex.emissiveMap : undefined,
      emissive: new THREE.Color(isHero ? 0xd9380f : emberHot ? 0xb82e0b : 0x220c06),
      emissiveIntensity: isHero ? 2.15 : emberHot ? 0.95 : 0.22,
      color: new THREE.Color(isHero ? 0x2e2624 : emberHot ? 0x2a2423 : 0x302f32),
      roughness: 0.94,
      metalness: 0.06,
      transparent: true,
      opacity: 1,
    });
    const rock = new THREE.Mesh(rockGeo, rockMat);
    group.add(rock);

    root.add(group);
    disposables.push(rockGeo, rockMat);

    entries.push({
      group,
      rock,
      rockMat,
      startPos,
      endPos,
      spin: new THREE.Vector3(
        (rand() - 0.5) * (isHero ? 0.35 : 1.7),
        (rand() - 0.5) * (isHero ? 0.42 : 1.9),
        (rand() - 0.5) * 1.15
      ),
      delay,
      baseScale: 1.0,
    });
  };

  // 1. Massive charred, deeply cratered hero asteroid frozen milliseconds before windshield impact
  addMeteoroid(
    1.72,
    4,
    2.7,
    new THREE.Vector3(0.35, 0.72, -38),
    new THREE.Vector3(-0.08, 0.28, -3.55),
    0,
    true,
    true
  );

  // 2. Asymmetric flanking dark basalt & ember-veined meteoroids crossing from side vectors
  const flankConfigs: Array<{
    start: [number, number, number];
    end: [number, number, number];
    r: number;
    delay: number;
    hot: boolean;
  }> = [
    { start: [-13.5, 2.8, -28], end: [-3.15, 0.55, -4.9], r: 0.72, delay: 0.03, hot: true },
    { start: [14.2, -1.6, -26], end: [3.25, -0.42, -4.8], r: 0.84, delay: 0.02, hot: true },
    { start: [-12.0, -5.2, -30], end: [-3.65, -1.55, -5.8], r: 0.62, delay: 0.06, hot: false },
    { start: [11.8, 5.4, -31], end: [3.05, 1.85, -6.4], r: 0.58, delay: 0.05, hot: true },
    { start: [-7.5, 6.2, -32], end: [-1.85, 2.15, -7.8], r: 0.44, delay: 0.09, hot: false },
    { start: [8.4, -5.8, -29], end: [2.25, -1.78, -6.8], r: 0.48, delay: 0.08, hot: false },
    { start: [-15.2, 0.3, -34], end: [-4.6, -0.1, -6.6], r: 0.52, delay: 0.11, hot: true },
    { start: [15.5, 1.4, -35], end: [4.4, 0.48, -7.1], r: 0.49, delay: 0.1, hot: false },
  ];

  flankConfigs.forEach((f, idx) => {
    addMeteoroid(
      f.r,
      3,
      9.4 + idx * 1.9,
      new THREE.Vector3(...f.start),
      new THREE.Vector3(...f.end),
      f.delay,
      false,
      f.hot
    );
  });

  // 3. 20 outer background meteoroids veiling Ignis-Alpha and volcanic planets
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    const dist = 2.8 + rand() * 5.2;
    const end = new THREE.Vector3(
      Math.cos(angle) * dist * 1.38,
      Math.sin(angle) * dist * 0.82,
      -7.8 - rand() * 14.5
    );
    const start = new THREE.Vector3(
      end.x * 2.9 + (rand() - 0.5) * 6,
      end.y * 2.7 + (rand() - 0.5) * 5,
      -34 - rand() * 18
    );
    addMeteoroid(
      0.16 + rand() * 0.28,
      2,
      27.1 + i * 2.31,
      start,
      end,
      rand() * 0.22,
      false,
      rand() > 0.58
    );
  }

  // 4. Vacuum Regolith Dust & Debris Clouds (NormalBlending charcoal/rust veil — NO orange flame!)
  const dustPuffs: DustPuffEntry[] = [];
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const spread = 1.1 + rand() * 3.8;
    const endPos = new THREE.Vector3(
      Math.cos(angle) * spread * 1.25,
      Math.sin(angle) * spread * 0.72,
      -6.2 - rand() * 8.5
    );
    const startPos = endPos.clone().multiplyScalar(1.9);
    startPos.z = -24 - rand() * 12;

    const pMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: i % 3 === 0 ? 0x3b261d : 0x262122,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    const sprite = new THREE.Sprite(pMat);
    const baseScale = 5.5 + rand() * 6.5;
    sprite.scale.setScalar(baseScale);
    sprite.position.copy(startPos);
    root.add(sprite);
    disposables.push(pMat);
    dustPuffs.push({ sprite, mat: pMat, startPos, endPos, baseScale, delay: rand() * 0.15 });
  }

  // 5. Jagged Angular Basalt Shrapnel Cloud (InstancedMesh, 68 fast tumbling shards)
  const shardCount = 68;
  const shardGeo = createCrateredBasaltGeometry(0.11, 1, 77.3, 0.48);
  const shardMat = new THREE.MeshStandardMaterial({
    map: basaltTex.map,
    bumpMap: basaltTex.bumpMap,
    bumpScale: 0.08,
    color: new THREE.Color(0x3a3230),
    emissive: new THREE.Color(0x8c290b),
    emissiveIntensity: 0.45,
    roughness: 0.92,
    metalness: 0.08,
    transparent: true,
    opacity: 0.96,
  });
  const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  shardInst.frustumCulled = false;
  const shardSpecs: Array<{
    start: THREE.Vector3;
    end: THREE.Vector3;
    scale: number;
    rot: THREE.Vector3;
    delay: number;
  }> = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < shardCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = 0.9 + rand() * 4.2;
    const end = new THREE.Vector3(
      Math.cos(a) * r * 1.32,
      Math.sin(a) * r * 0.85,
      -2.5 - rand() * 9.5
    );
    const start = new THREE.Vector3(
      end.x * 2.4 + (rand() - 0.5) * 4,
      end.y * 2.2 + (rand() - 0.5) * 3,
      -26 - rand() * 14
    );
    const scale = 0.55 + rand() * 1.65;
    shardSpecs.push({
      start,
      end,
      scale,
      rot: new THREE.Vector3(rand() * 5, rand() * 5, rand() * 5),
      delay: rand() * 0.28,
    });
    dummy.position.copy(start);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    shardInst.setMatrixAt(i, dummy.matrix);
  }
  shardInst.instanceMatrix.needsUpdate = true;
  root.add(shardInst);
  disposables.push(shardGeo, shardMat);

  // 6. Hyper-Velocity Motion-Blur Streaks (20–30 km/s crisp amber-white-grey impact needles)
  const streakCount = 240;
  const streakPos = new Float32Array(streakCount * 2 * 3);
  const streakCol = new Float32Array(streakCount * 2 * 3);
  const streakData: Array<{
    angle: number;
    radius: number;
    z: number;
    speed: number;
    len: number;
    driftX: number;
  }> = [];

  for (let i = 0; i < streakCount; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 0.55 + rand() * 4.9;
    const z = -1.6 - rand() * 24;
    const speed = 22 + rand() * 34; // violent hyper-velocity feel
    const len = 0.85 + rand() * 2.35;
    const driftX = (rand() - 0.5) * 0.22;
    streakData.push({ angle, radius, z, speed, len, driftX });

    const cIdx = i * 6;
    const hotEmber = rand() > 0.62;
    if (hotEmber) {
      streakCol[cIdx] = 1.0;
      streakCol[cIdx + 1] = 0.62;
      streakCol[cIdx + 2] = 0.34;
      streakCol[cIdx + 3] = 0.45;
      streakCol[cIdx + 4] = 0.14;
      streakCol[cIdx + 5] = 0.06;
    } else {
      const g = 0.68 + rand() * 0.32;
      streakCol[cIdx] = g;
      streakCol[cIdx + 1] = g * 0.94;
      streakCol[cIdx + 2] = g * 0.88;
      streakCol[cIdx + 3] = 0.18;
      streakCol[cIdx + 4] = 0.15;
      streakCol[cIdx + 5] = 0.14;
    }
  }
  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  streakGeo.setAttribute("color", new THREE.BufferAttribute(streakCol, 3));
  const streakMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakLines = new THREE.LineSegments(streakGeo, streakMat);
  streakLines.frustumCulled = false;
  root.add(streakLines);
  disposables.push(streakGeo, streakMat);

  // 7. Microscopic Incandescent Ejecta & Spark Particles (360 sharp points)
  const sparkCount = 360;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkCol = new Float32Array(sparkCount * 3);
  const sparkVel: number[] = [];
  for (let i = 0; i < sparkCount; i++) {
    const a = rand() * Math.PI * 2;
    const rr = 0.25 + rand() * 4.4;
    sparkPos[i * 3] = Math.cos(a) * rr * 1.38;
    sparkPos[i * 3 + 1] = Math.sin(a) * rr * 0.84;
    sparkPos[i * 3 + 2] = -1.8 - rand() * 14.5;
    sparkVel.push(8 + rand() * 18);

    const isWhiteHot = rand() > 0.78;
    sparkCol[i * 3] = 1.0;
    sparkCol[i * 3 + 1] = isWhiteHot ? 0.9 : 0.42 + rand() * 0.3;
    sparkCol[i * 3 + 2] = isWhiteHot ? 0.78 : 0.12;
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkCol, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: glowTex,
    vertexColors: true,
    size: 0.095,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  root.add(sparkPoints);
  disposables.push(sparkGeo, sparkMat);

  const tmpPos = new THREE.Vector3();

  const updateStreaksAndSparks = (dt: number, intensity: number) => {
    const spAttr = streakGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < streakCount; i++) {
      const s = streakData[i];
      if (dt > 0) {
        s.z += s.speed * dt;
        if (s.z > -0.9) s.z = -24 - (i % 9) * 0.7;
      }
      const x = Math.cos(s.angle) * s.radius * 1.32;
      const y = Math.sin(s.angle) * s.radius * 0.82;
      const tx = Math.cos(s.angle) * (s.radius * 1.32 + 0.16 * s.len) + s.driftX * s.len;
      const ty = Math.sin(s.angle) * (s.radius * 0.82 + 0.12 * s.len);
      const idx = i * 6;
      spAttr.array[idx] = x;
      spAttr.array[idx + 1] = y;
      spAttr.array[idx + 2] = s.z;
      spAttr.array[idx + 3] = tx;
      spAttr.array[idx + 4] = ty;
      spAttr.array[idx + 5] = s.z - s.len;
    }
    spAttr.needsUpdate = true;
    streakMat.opacity = Math.min(0.84, intensity * 0.84);

    const epAttr = sparkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sparkCount; i++) {
      if (dt > 0) {
        let z = epAttr.array[i * 3 + 2] + sparkVel[i] * dt;
        if (z > -1.3) z = -15.5;
        epAttr.array[i * 3 + 2] = z;
      }
    }
    epAttr.needsUpdate = true;
    sparkMat.opacity = Math.min(0.92, intensity * 0.92);
  };

  return {
    root,
    alarmLight,
    update: (elapsed, delta, stage, progress) => {
      if (stage === "idle") {
        root.visible = false;
        alarmLight.intensity = 0;
        emberRimLight.intensity = 0;
        return;
      }

      root.visible = true;

      if (stage === "warning") {
        const wT = Math.min(1, Math.max(0, progress));
        for (const e of entries) {
          e.group.position.copy(e.startPos);
          e.group.position.z -= 8 * (1 - wT);
          e.rockMat.opacity = Math.min(0.75, wT * 0.78);
          e.rock.rotation.x += delta * e.spin.x * 0.35;
          e.rock.rotation.y += delta * e.spin.y * 0.35;
        }
        for (const d of dustPuffs) {
          d.sprite.position.copy(d.startPos);
          d.mat.opacity = wT * 0.24;
        }
        shardInst.visible = wT > 0.25;
        updateStreaksAndSparks(delta * 0.55, 0.22 + wT * 0.35);
        alarmLight.intensity = 1.6 + Math.sin(elapsed * 11.0) * 1.1 + wT * 1.5;
        emberRimLight.intensity = 1.1 + wT * 1.2;
        return;
      }

      const isEnded = stage === "ended";
      const p = isEnded ? 1 : Math.min(1, Math.max(0, progress));

      for (const e of entries) {
        const localT = Math.max(0, Math.min(1, (p - e.delay) / Math.max(0.01, 1 - e.delay)));
        const eased = Math.pow(localT, 1.58);
        e.group.position.lerpVectors(e.startPos, e.endPos, eased);
        e.rockMat.opacity = 1;
        if (!isEnded) {
          e.rock.rotation.x += delta * e.spin.x;
          e.rock.rotation.y += delta * e.spin.y;
          e.rock.rotation.z += delta * e.spin.z;
        }
      }

      for (const d of dustPuffs) {
        const lt = Math.max(0, Math.min(1, (p - d.delay) / Math.max(0.01, 1 - d.delay)));
        d.sprite.position.lerpVectors(d.startPos, d.endPos, lt);
        d.sprite.scale.setScalar(d.baseScale * (0.75 + lt * 0.45));
        d.mat.opacity = 0.28 + lt * 0.34;
      }

      shardInst.visible = true;
      for (let i = 0; i < shardCount; i++) {
        const s = shardSpecs[i];
        const lt = Math.max(0, Math.min(1, (p - s.delay) / Math.max(0.01, 1 - s.delay)));
        const eased = Math.pow(lt, 1.35);
        tmpPos.lerpVectors(s.start, s.end, eased);
        dummy.position.copy(tmpPos);
        dummy.rotation.set(
          s.rot.x + (isEnded ? 1 : elapsed * 2.2),
          s.rot.y + (isEnded ? 1 : elapsed * 1.9),
          s.rot.z
        );
        dummy.scale.setScalar(s.scale * (0.75 + eased * 0.45));
        dummy.updateMatrix();
        shardInst.setMatrixAt(i, dummy.matrix);
      }
      shardInst.instanceMatrix.needsUpdate = true;

      updateStreaksAndSparks(isEnded ? 0 : delta * (1.2 + p * 2.6), 0.72 + p * 0.28);
      alarmLight.intensity = isEnded ? 4.4 : 2.8 + Math.sin(elapsed * 26.0) * 1.5 + p * 2.2;
      emberRimLight.intensity = isEnded ? 3.9 : 2.4 + p * 2.2;
    },
    dispose: () => {
      for (const d of disposables) {
        d.dispose();
      }
    },
  };
}
