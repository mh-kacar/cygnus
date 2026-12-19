import * as THREE from "three";
import { createAsteroidTextures } from "./proceduralTextures";

export interface AsteroidBeltRig {
  group: THREE.Group;
  update: (elapsed: number, delta: number) => void;
}

interface AsteroidInstanceRecord {
  batchIdx: number;
  instanceIdx: number;
  orbitRadius: number;
  orbitAngle: number;
  orbitSpeed: number;
  yOffset: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

const _dummy = new THREE.Object3D();

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function createSculptedAsteroidGeo(seed: number, elongation: [number, number, number]): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(1.0, 2);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  // Pre-seed 6 deterministic craters per asteroid archetype
  const craters: Array<{ dir: THREE.Vector3; radius: number; depth: number }> = [];
  for (let c = 0; c < 6; c++) {
    const theta = hash3(seed, c, 1.3) * Math.PI * 2;
    const phi = Math.acos(2 * hash3(seed, c, 7.9) - 1);
    craters.push({
      dir: new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta)
      ),
      radius: 0.34 + hash3(seed, c, 12.1) * 0.36,
      depth: 0.14 + hash3(seed, c, 19.4) * 0.16,
    });
  }

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const dir = v.clone().normalize();

    // Multi-frequency rocky displacement & angular ridges
    const ridge1 = Math.sin(dir.x * 3.1 + seed) * Math.cos(dir.y * 2.7 - seed * 0.7);
    const ridge2 = Math.abs(Math.sin(dir.z * 5.2 + dir.x * 3.8 + seed * 1.4)) * 0.28;
    const micro = (hash3(Math.round(dir.x * 5), Math.round(dir.y * 5), Math.round(dir.z * 5) + seed) - 0.5) * 0.16;

    let disp = 0.88 + ridge1 * 0.22 + ridge2 + micro;

    // Carve smooth impact craters into the asteroid body
    for (let c = 0; c < craters.length; c++) {
      const cr = craters[c];
      const angleDist = dir.distanceTo(cr.dir);
      if (angleDist < cr.radius) {
        const t = angleDist / cr.radius;
        if (t < 0.78) {
          disp -= (1 - (t / 0.78) * (t / 0.78)) * cr.depth;
        } else {
          const rim = 1 - Math.abs(t - 0.89) / 0.11;
          if (rim > 0) disp += rim * cr.depth * 0.28;
        }
      }
    }

    pos.setXYZ(
      i,
      v.x * disp * elongation[0],
      v.y * disp * elongation[1],
      v.z * disp * elongation[2]
    );
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function buildRealisticAsteroidBelts(anisotropy: number): AsteroidBeltRig {
  const group = new THREE.Group();
  const { map, bumpMap, roughnessMap } = createAsteroidTextures(anisotropy);

  const asteroidMat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: 0.24,
    roughnessMap,
    roughness: 0.92,
    metalness: 0.18,
  });

  // Three distinct irregular rock archetypes for realistic variety
  const geometries = [
    createSculptedAsteroidGeo(11, [1.28, 0.78, 0.96]), // Elongated potato-like asteroid
    createSculptedAsteroidGeo(27, [0.95, 1.18, 0.84]), // Angular fractured boulder
    createSculptedAsteroidGeo(43, [1.08, 0.86, 1.24]), // Cratered monolith chunk
  ];

  const perBatch = 150; // 450 total realistic tumbling asteroids
  const batches: THREE.InstancedMesh[] = geometries.map((geo) => {
    const mesh = new THREE.InstancedMesh(geo, asteroidMat, perBatch);
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  });

  const records: AsteroidInstanceRecord[] = [];
  const tint = new THREE.Color();

  for (let b = 0; b < batches.length; b++) {
    const mesh = batches[b];
    for (let i = 0; i < perBatch; i++) {
      // Distribute across two orbital bands: inner debris belt (96..164) + outer belt (205..265)
      const isOuter = (i + b) % 4 === 0;
      const orbitRadius = isOuter
        ? 202 + Math.random() * 64
        : 92 + Math.random() * 72;
      const orbitAngle = Math.random() * Math.PI * 2;
      const orbitSpeed = (isOuter ? 0.011 : 0.024) * (120 / orbitRadius);
      const yOffset = (Math.random() - 0.5) * (isOuter ? 32 : 22);

      // Wide size distribution: tiny pebbles/chips up to massive jagged rocks
      const sizeRoll = Math.random();
      const baseScale =
        sizeRoll > 0.92
          ? 2.1 + Math.random() * 1.4
          : sizeRoll > 0.55
          ? 0.95 + Math.random() * 1.1
          : 0.38 + Math.random() * 0.55;

      const rec: AsteroidInstanceRecord = {
        batchIdx: b,
        instanceIdx: i,
        orbitRadius,
        orbitAngle,
        orbitSpeed,
        yOffset,
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotZ: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 0.45,
        spinY: (Math.random() - 0.5) * 0.55,
        scaleX: baseScale * (0.82 + Math.random() * 0.36),
        scaleY: baseScale * (0.75 + Math.random() * 0.38),
        scaleZ: baseScale * (0.82 + Math.random() * 0.36),
      };
      records.push(rec);

      // Realistic asteroid spectral classes (carbonaceous dark, silicate grey, iron-ochre)
      const spectral = Math.random();
      if (spectral < 0.38) {
        // C-type dark carbonaceous
        const v = 0.34 + Math.random() * 0.16;
        tint.setRGB(v, v * 0.96, v * 0.92);
      } else if (spectral < 0.78) {
        // S-type stony silicate
        const v = 0.55 + Math.random() * 0.24;
        tint.setRGB(v * 1.05, v * 0.97, v * 0.88);
      } else {
        // M-type warm iron-nickel
        const v = 0.62 + Math.random() * 0.22;
        tint.setRGB(v * 1.12, v * 0.96, v * 0.82);
      }
      mesh.setColorAt(i, tint);

      _dummy.position.set(
        Math.cos(rec.orbitAngle) * rec.orbitRadius,
        rec.yOffset,
        Math.sin(rec.orbitAngle) * rec.orbitRadius
      );
      _dummy.rotation.set(rec.rotX, rec.rotY, rec.rotZ);
      _dummy.scale.set(rec.scaleX, rec.scaleY, rec.scaleZ);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  return {
    group,
    update: (elapsed: number, delta: number) => {
      for (let r = 0; r < records.length; r++) {
        const rec = records[r];
        rec.orbitAngle += rec.orbitSpeed * delta;
        rec.rotX += rec.spinX * delta;
        rec.rotY += rec.spinY * delta;

        const bob = Math.sin(elapsed * 0.35 + rec.orbitAngle * 2.0) * 0.6;
        _dummy.position.set(
          Math.cos(rec.orbitAngle) * rec.orbitRadius,
          rec.yOffset + bob,
          Math.sin(rec.orbitAngle) * rec.orbitRadius
        );
        _dummy.rotation.set(rec.rotX, rec.rotY, rec.rotZ);
        _dummy.scale.set(rec.scaleX, rec.scaleY, rec.scaleZ);
        _dummy.updateMatrix();
        batches[rec.batchIdx].setMatrixAt(rec.instanceIdx, _dummy.matrix);
      }

      for (let b = 0; b < batches.length; b++) {
        batches[b].instanceMatrix.needsUpdate = true;
      }
    },
  };
}
