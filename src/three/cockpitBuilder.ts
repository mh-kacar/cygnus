import * as THREE from "three";

export interface CockpitRig {
  root: THREE.Group;
  shieldGlassMat: THREE.MeshBasicMaterial;
  reticleGroup: THREE.Group;
  update: (
    elapsed: number,
    delta: number,
    turnInput: number,
    pitchInput: number,
    inGravityZone: boolean,
    insideBlackHole: boolean,
    interiorHex: string,
    tidalStress?: number,
    hullTempC?: number
  ) => void;
}

/**
 * Sleek, unobtrusive first-person cockpit canopy frame attached to the pilot camera.
 */
export function buildCockpitRig(): CockpitRig {
  const root = new THREE.Group();

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.88,
    roughness: 0.34,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.72,
    roughness: 0.45,
  });

  const accentMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.55,
  });

  // Peripheral left & right angled canopy A-pillars
  const pillarGeo = new THREE.CylinderGeometry(0.022, 0.036, 2.2, 8);
  const leftPillar = new THREE.Mesh(pillarGeo, frameMat);
  leftPillar.position.set(-1.32, 0.08, -1.05);
  leftPillar.rotation.set(0.55, 0, -0.34);
  root.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, frameMat);
  rightPillar.position.set(1.32, 0.08, -1.05);
  rightPillar.rotation.set(0.55, 0, 0.34);
  root.add(rightPillar);

  // Upper peripheral canopy arch
  const topBarGeo = new THREE.CylinderGeometry(0.024, 0.024, 2.35, 8);
  topBarGeo.rotateZ(Math.PI / 2);
  const topBar = new THREE.Mesh(topBarGeo, frameMat);
  topBar.position.set(0, 0.88, -1.18);
  root.add(topBar);

  // Subtle lower cockpit dash brow
  const dashGeo = new THREE.BoxGeometry(2.2, 0.14, 0.42);
  const dash = new THREE.Mesh(dashGeo, trimMat);
  dash.position.set(0, -0.78, -1.12);
  dash.rotation.x = 0.25;
  root.add(dash);

  const stripGeo = new THREE.BoxGeometry(1.5, 0.008, 0.012);
  const strip = new THREE.Mesh(stripGeo, accentMat);
  strip.position.set(0, -0.69, -1.14);
  root.add(strip);

  // Minimal center holographic flight reticle
  const reticleGroup = new THREE.Group();
  reticleGroup.position.set(0, 0, -1.6);
  const tickMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const hTickGeo = new THREE.PlaneGeometry(0.032, 0.0022);
  const vTickGeo = new THREE.PlaneGeometry(0.0022, 0.032);

  const leftTick = new THREE.Mesh(hTickGeo, tickMat);
  leftTick.position.set(-0.042, 0, 0);
  const rightTick = new THREE.Mesh(hTickGeo, tickMat);
  rightTick.position.set(0.042, 0, 0);
  const topTick = new THREE.Mesh(vTickGeo, tickMat);
  topTick.position.set(0, 0.042, 0);
  const botTick = new THREE.Mesh(vTickGeo, tickMat);
  botTick.position.set(0, -0.042, 0);

  reticleGroup.add(leftTick, rightTick, topTick, botTick);
  root.add(reticleGroup);

  // Canopy outer rim glow reacting to gravity, tidal stress, heat shield, frost, or Event Horizon interior
  const shieldGlassMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shieldRimGeo = new THREE.RingGeometry(1.18, 1.52, 48);
  const shieldRim = new THREE.Mesh(shieldRimGeo, shieldGlassMat);
  shieldRim.position.set(0, 0, -1.05);
  root.add(shieldRim);

  let smoothRoll = 0;
  let smoothPitch = 0;

  return {
    root,
    shieldGlassMat,
    reticleGroup,
    update: (
      elapsed,
      delta,
      turnInput,
      pitchInput,
      inGravityZone,
      insideBlackHole,
      interiorHex,
      tidalStress = 0,
      hullTempC = 18
    ) => {
      smoothRoll = THREE.MathUtils.damp(smoothRoll, turnInput * 0.045, 7, delta);
      smoothPitch = THREE.MathUtils.damp(smoothPitch, -pitchInput * 0.025, 7, delta);
      root.rotation.z = smoothRoll;
      root.rotation.x = smoothPitch;

      // Subtle structural canopy vibration under tidal tension
      if (tidalStress > 0.25) {
        const amp = (tidalStress - 0.25) * 0.012;
        root.position.set(
          Math.sin(elapsed * 43.0) * amp,
          Math.cos(elapsed * 37.0) * amp * 0.7,
          0
        );
      } else {
        root.position.set(0, 0, 0);
      }

      if (insideBlackHole) {
        shieldGlassMat.color.set(interiorHex || "#8B5CF6");
        shieldGlassMat.opacity = 0.09 + Math.sin(elapsed * 2.4) * 0.03;
      } else if (hullTempC > 140) {
        shieldGlassMat.color.setHex(0xf97316);
        shieldGlassMat.opacity = 0.08 + Math.sin(elapsed * 5.0) * 0.03;
      } else if (hullTempC < -95) {
        shieldGlassMat.color.setHex(0x38bdf8);
        shieldGlassMat.opacity = 0.065;
      } else if (inGravityZone || tidalStress > 0.35) {
        shieldGlassMat.color.setHex(0xf59e0b);
        shieldGlassMat.opacity = 0.07 + Math.sin(elapsed * 4.2) * 0.025;
      } else {
        shieldGlassMat.opacity = 0;
      }
    },
  };
}
