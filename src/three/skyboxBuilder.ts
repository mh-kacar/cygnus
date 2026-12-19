import * as THREE from "three";

export interface SpaceEnvironmentRig {
  skybox: THREE.Mesh;
  dustPoints: THREE.Points;
  updateDust: (shipPos: THREE.Vector3, shipVel: THREE.Vector3, delta: number) => void;
  updateSky: (
    shipPos: THREE.Vector3,
    elapsed: number,
    lightSwallowRate: number,
    flareWave: number,
    sectorMode?: number
  ) => void;
}

const _bhDir = new THREE.Vector3();

export function buildGalacticSkyboxAndDust(): SpaceEnvironmentRig {
  // 1. Procedural Deep-Space Galactic Milky Way Skybox Dome with Black Hole Light-Bending & Swallowing
  const skyGeo = new THREE.SphereGeometry(1850, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uBhDir: { value: new THREE.Vector3(-0.9, -0.1, -0.4).normalize() },
      uBhAngularRadius: { value: 0.11 },
      uLightSwallow: { value: 0.45 },
      uFlare: { value: 0.15 },
      uTime: { value: 0 },
      uSectorMode: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uBhDir;
      uniform float uBhAngularRadius;
      uniform float uLightSwallow;
      uniform float uFlare;
      uniform float uTime;
      uniform float uSectorMode;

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

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 rawDir = normalize(vDir);
        vec3 bh = normalize(uBhDir);
        float cosA = clamp(dot(rawDir, bh), -1.0, 1.0);
        float ang = acos(cosA);

        // Gravitational bending & spiral twisting only active in Sector 1 (where Gargantua exists)
        float bhActive = 1.0 - clamp(uSectorMode, 0.0, 1.0);
        vec3 upRef = abs(bh.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
        vec3 tangent1 = normalize(cross(upRef, bh));
        vec3 tangent2 = normalize(cross(bh, tangent1));

        float lensZone = smoothstep(0.85, uBhAngularRadius * 0.9, ang) * bhActive;
        float swirlAmount = lensZone * (0.48 + uLightSwallow * 1.15) / max(ang, 0.06);

        vec3 rel = rawDir - bh * cosA;
        float c1 = dot(rel, tangent1);
        float c2 = dot(rel, tangent2);
        float cs = cos(swirlAmount * 0.38);
        float sn = sin(swirlAmount * 0.38);
        vec3 twistedRel = tangent1 * (c1 * cs - c2 * sn) + tangent2 * (c1 * sn + c2 * cs);

        vec3 d = normalize(bh * cosA + twistedRel * (1.0 + lensZone * 0.45));

        // Tilted galactic plane (shifts orientation subtly in Sector 2)
        vec3 galNormal = normalize(mix(vec3(0.28, 0.88, -0.38), vec3(-0.35, 0.82, 0.45), uSectorMode));
        float planeDist = abs(dot(d, galNormal));
        float band = exp(-planeDist * 5.2);

        float n1 = fbm3(d * 3.4 + uSectorMode * 5.3);
        float n2 = fbm3(d * 8.2 + 4.1 + uSectorMode * 2.1);
        float dustLane = smoothstep(0.36, 0.72, n2);

        vec3 baseVoid = mix(vec3(0.012, 0.018, 0.036), vec3(0.015, 0.024, 0.046), uSectorMode);
        vec3 indigoNebula = mix(vec3(0.08, 0.13, 0.32), vec3(0.04, 0.22, 0.36), uSectorMode);
        vec3 violetNebula = mix(vec3(0.22, 0.09, 0.30), vec3(0.16, 0.12, 0.42), uSectorMode);
        vec3 warmCore = mix(vec3(0.42, 0.25, 0.16), vec3(0.18, 0.46, 0.38), uSectorMode);
        vec3 tealCloud = mix(vec3(0.04, 0.24, 0.30), vec3(0.09, 0.38, 0.34), uSectorMode);

        vec3 col = baseVoid;
        col += indigoNebula * band * (0.45 + n1 * 0.75);
        col += violetNebula * band * smoothstep(0.45, 0.82, n1) * 0.85;
        col += tealCloud * smoothstep(0.52, 0.88, fbm3(d * 4.5 + 1.9)) * (0.45 + uSectorMode * 0.35);
        col += warmCore * exp(-planeDist * 11.0) * smoothstep(0.35, 0.75, n1) * 0.85;

        // Dark cosmic dust rifts
        col *= mix(1.0, 0.38, band * dustLane * 0.8);

        // Background star specks
        vec3 starSampleDir = mix(d, normalize(d + normalize(twistedRel + 1e-4) * 0.035), lensZone);
        float starCell = hash3(floor(starSampleDir * 420.0));
        float star = smoothstep(0.9958, 1.0, starCell) * (0.9 + lensZone * 0.65);
        col += vec3(0.86, 0.93, 1.0) * star;

        // Sharp light-swallowing shadow only in Sector 1
        float swallowMask = mix(1.0, smoothstep(uBhAngularRadius * 0.82, uBhAngularRadius * 1.48, ang), bhActive);
        float outerDimming = mix(1.0, 1.0 - (0.28 + uLightSwallow * 0.28) * smoothstep(0.95, 0.18, ang), bhActive);
        col *= swallowMask * outerDimming;

        float rimBand = exp(-pow((ang - uBhAngularRadius * 1.38) / max(0.03, uBhAngularRadius * 0.32), 2.0)) * bhActive;
        col += vec3(0.95, 0.62, 0.25) * rimBand * (0.25 + uFlare * 0.55) * (0.6 + 0.4 * sin(uTime * 6.0));

        col = pow(max(col, vec3(0.0)), vec3(1.0 + uLightSwallow * 0.22 * bhActive));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skybox = new THREE.Mesh(skyGeo, skyMat);

  // 2. Local Foreground Space-Dust Motes
  const dustCount = 450;
  const dustPositions = new Float32Array(dustCount * 3);
  const spread = 60;
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * spread * 2;
    dustPositions[i * 3 + 1] = (Math.random() - 0.5) * spread * 2;
    dustPositions[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xbfe7ff,
    size: 0.22,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.frustumCulled = false;

  const updateDust = (shipPos: THREE.Vector3, shipVel: THREE.Vector3, _delta: number) => {
    const posAttr = dustGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const speed = shipVel.length();
    dustMat.opacity = THREE.MathUtils.clamp(0.18 + (speed / 50) * 0.65, 0.18, 0.85);
    dustMat.size = THREE.MathUtils.clamp(0.16 + (speed / 68) * 0.2, 0.16, 0.36);

    for (let i = 0; i < dustCount; i++) {
      const ix = i * 3;
      const dx = arr[ix] - shipPos.x;
      const dy = arr[ix + 1] - shipPos.y;
      const dz = arr[ix + 2] - shipPos.z;

      if (dx > spread) arr[ix] -= spread * 2;
      else if (dx < -spread) arr[ix] += spread * 2;

      if (dy > spread) arr[ix + 1] -= spread * 2;
      else if (dy < -spread) arr[ix + 1] += spread * 2;

      if (dz > spread) arr[ix + 2] -= spread * 2;
      else if (dz < -spread) arr[ix + 2] += spread * 2;
    }
    posAttr.needsUpdate = true;
  };

  const updateSky = (
    shipPos: THREE.Vector3,
    elapsed: number,
    lightSwallowRate: number,
    flareWave: number,
    sectorMode = 0
  ) => {
    const dist = Math.max(shipPos.length(), 18);
    _bhDir.copy(shipPos).negate().normalize();
    skyMat.uniforms.uBhDir.value.copy(_bhDir);
    skyMat.uniforms.uBhAngularRadius.value = THREE.MathUtils.clamp(15.0 / dist, 0.06, 0.52);
    skyMat.uniforms.uLightSwallow.value = lightSwallowRate;
    skyMat.uniforms.uFlare.value = flareWave;
    skyMat.uniforms.uTime.value = elapsed;
    skyMat.uniforms.uSectorMode.value = sectorMode;
  };

  return { skybox, dustPoints, updateDust, updateSky };
}

