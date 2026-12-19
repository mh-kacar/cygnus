import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import {
  BLACK_HOLE_HORIZON_AU,
  BLACK_HOLE_PHOTOSPHERE_AU,
  CELESTIAL_BODIES,
  CelestialBodyData,
  describeFormationStage,
  FormationSystemTelemetry,
  getBodiesForSector,
  getOrbitEscapeProfile,
  OrbitEscapeProfileId,
  SAFE_SPAWN_POSITION,
  SECTOR_2_BODIES,
  SECTOR_3_BODIES,
  SECTOR2_SPAWN_POSITION,
  SectorId,
  WHITE_HOLE_POSITION,
  WORLD_TO_AU,
} from "../data/universeData";
import { AsteroidBeltRig, buildRealisticAsteroidBelts } from "./asteroidBeltBuilder";
import { buildBlackHole } from "./blackHoleBuilder";
import { buildCockpitRig, CockpitRig } from "./cockpitBuilder";
import {
  buildEnergyMatterCouplingRig,
  buildFormationSystemRig,
  BuiltFormationSystem,
  EnergyMatterCouplingRig,
} from "./formationBuilder";
import { buildHorizonPhenomena, HorizonPhenomenaRig } from "./horizonPhenomenaBuilder";
import {
  buildIgnisSystem,
  formatIgnisTimeLapseClock,
  getIgnisStageFromProgress,
  IgnisPhase,
  IgnisStage,
  IgnisSystemRig,
} from "./ignisSystemBuilder";
import { buildLightBendingRig, LightBendingRig } from "./lightBendingBuilder";
import {
  buildMeteorFinaleRig,
  METEOR_FINALE_EXPLORE_SECONDS,
  METEOR_FINALE_SWARM_SECONDS,
  METEOR_FINALE_WARNING_SECONDS,
  MeteorFinaleRig,
  MeteorFinaleStage,
} from "./meteorFinaleBuilder";
import { buildCelestialBody, BuiltCelestialBody, createGlowTexture } from "./planetBuilder";
import { buildGalacticSkyboxAndDust, SpaceEnvironmentRig } from "./skyboxBuilder";
import { buildTidalStrippingRig, TidalStrippingRig } from "./tidalEffectsBuilder";
import {
  buildWhiteHoleRig,
  buildWormholeTunnelRig,
  BuiltWhiteHole,
  WormholeTunnelRig,
} from "./wormholeBuilder";

export interface TelemetrySnapshot {
  x: number;
  y: number;
  z: number;
  speedAU: number;
  blackHoleDistanceAU: number;
  timeDilationFactor: number;
  shipClockSeconds: number;
  universeClockSeconds: number;
  lensingRatio: number; // 0..1
  radiationStatic: number; // 0..1
  inGravityZone: boolean;
  inPhotosphereZone: boolean;
  insideBlackHole: boolean;
  nearestBody: {
    data: CelestialBodyData;
    distanceAU: number;
    inRange: boolean;
  } | null;
  lockedBodyId: string | null;
  autopilotActive: boolean;
  autopilotTargetName: string | null;
  headingDeg: number;
  livePositions: Record<string, [number, number, number]>;
  tidalIntensities: Record<string, number>;
  // 1. Newtonian Gravity & Orbital Mechanics
  gravityBodyName: string | null;
  gravityAccelG: number;
  orbitalCaptureWarning: boolean;
  gravityAssistActive: boolean;
  // 2. Tidal Forces & Structural Integrity
  tidalStress: number; // 0..1
  hullIntegrity: number; // 0..100
  // 3. Thermodynamics & Shadow / Eclipse
  hullTempC: number;
  inPlanetShadow: boolean;
  shadowPlanetName: string | null;
  solarPowerPct: number;
  batteryPct: number;
  heatShieldActive: boolean;
  cryoRiskActive: boolean;
  // 4. Radiation Pressure, Solar Wind & Magnetosphere
  radiationLevel: number; // 0..1
  sensorNoise: number; // 0..1
  magnetosphereBodyName: string | null;
  // 5. Relativity & Doppler (strictly relativistic regions/speeds)
  dopplerShift: number; // -1..+1
  relativisticActive: boolean;
  // 6. Accelerated Flow, Light Swallowing & Accretion Flares
  cosmicTimeScale: number;
  lightSwallowRate: number; // 0..1
  accretionFlareLevel: number; // 0..1
  capturedCount: number;
  // 7. Chain-Reaction Planetary Consumption Tracking
  swallowedBodyIds: string[];
  swallowedBodyNames: string[];
  imminentBodyNames: string[];
  driftingBodyNames: string[];
  allPlanetsSwallowed: boolean;
  // 8. Inevitable Collapse, Singularity Wormhole & White Hole Ejection Tracking
  activeSector: SectorId;
  collapseProgress: number; // 0..1
  escapeAttemptStraining: boolean;
  inevitablePullG: number;
  spaghettificationPct: number;
  whiteHoleFlash: number; // 0..1
  whiteHoleDistanceAU: number;
  whiteHoleRepulsionActive: boolean;
  wormholeDistanceAU: number;
  wormholeSpacetimeCurvature: number;
  wormholeLightRefraction: number;
  wormholeOppositeSignals: string | null;
  nearWormhole: boolean;
  inWormholeTransit: boolean;
  wormholeTransitProgress: number;
  energyMatterCoupling: boolean;
  formationSystems: FormationSystemTelemetry[];
  // 9. Second Universe Orbit & Escape Tracking
  orbitLockState: "Kilitli" | "Serbest";
  orbitLockBodyId: string | null;
  orbitLockBodyName: string | null;
  orbitEscapeProfileId: OrbitEscapeProfileId | null;
  orbitEscapeThrustLabel: string;
  orbitEscapeDifficultyScore: number;
  orbitEscapeAngleDeg: number | null;
  orbitEscapeHint: string | null;
  orbitShakeActive: boolean;
  // 10. Y-Key Relativistic Light-Speed Transition
  relWarpActive: boolean;
  relWarpProgress: number; // 0..1
  relWarpBetaC: number; // 0..0.994
  relWarpGamma: number; // Lorentz factor 1..9.15
  relWarpAberrationDeg: number; // 180 -> 82.5 compressed forward
  // 11. Sector 3 Ignis-Alpha Collision & Merger Time-Lapse
  ignisPhase: IgnisPhase;
  ignisStage: IgnisStage;
  ignisProgress: number; // 0..1 continuous time-lapse
  ignisTimeCode: string; // HH:MM:SS (00:00:00 -> 08:00:00)
  ignisCinematicActive: boolean;
  // 12. Sector 3 Timed Flaming Meteor Swarm Finale
  meteorFinaleStage: MeteorFinaleStage;
  meteorExploreRemainingSec: number;
  meteorFinaleProgress: number; // 0..1 within warning or swarm stage
  screenLabels: Array<{
    id: string;
    name: string;
    x: number;
    y: number;
    distanceAU: number;
    accentColor: string;
    visible: boolean;
  }>;
}

export interface EngineCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onSelectBody: (bodyId: string) => void;
  onEnterEventHorizon: () => void;
  onSingularityWormholeDiscovered?: () => void;
  onExitEventHorizon: () => void;
  onPlanetsSwallowed?: (newlySwallowedNames: string[], allPlanetsSwallowed: boolean) => void;
  onWormholeTransitStart?: (fromSector: SectorId, toSector: SectorId) => void;
  onWormholeTransitComplete?: (newSector: SectorId) => void;
  onEmptyVoidEntered?: () => void;
  onIgnisStageChange?: (stage: IgnisStage, timeCode: string, completed: boolean) => void;
  onMeteorFinaleStageChange?: (stage: MeteorFinaleStage) => void;
  onOrbitLockChange?: (
    locked: boolean,
    bodyName: string | null,
    escapeThrustLabel: string | null,
    escapeHint: string | null
  ) => void;
  onWebGLContextError: (lost: boolean) => void;
}

const RelativisticShader = {
  uniforms: {
    tDiffuse: { value: null },
    chromaticAmount: { value: 0.0 },
    warpAmount: { value: 0.0 },
    dopplerShift: { value: 0.0 },
    noiseAmount: { value: 0.0 },
    uRelWarp: { value: 0.0 },
    time: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float chromaticAmount;
    uniform float warpAmount;
    uniform float dopplerShift;
    uniform float noiseAmount;
    uniform float uRelWarp;
    uniform float time;
    varying vec2 vUv;

    float rand2(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    // Smooth spectral Doppler halo palette matching forward-beamed cockpit optics:
    // center white-blue-violet -> electric blue -> cyan -> green-gold -> orange -> deep infrared red
    vec3 dopplerRainbow(float r, float w) {
      float ringPos = r / max(0.18, mix(0.46, 0.34, w));
      vec3 cViolet = vec3(0.42, 0.28, 0.98);
      vec3 cBlue   = vec3(0.12, 0.56, 1.0);
      vec3 cCyan   = vec3(0.10, 0.85, 0.88);
      vec3 cGold   = vec3(0.88, 0.72, 0.18);
      vec3 cOrange = vec3(0.95, 0.34, 0.09);
      vec3 cIR     = vec3(0.42, 0.06, 0.04);

      vec3 spec = mix(cViolet, cBlue,   smoothstep(0.10, 0.30, ringPos));
      spec      = mix(spec,    cCyan,   smoothstep(0.30, 0.50, ringPos));
      spec      = mix(spec,    cGold,   smoothstep(0.50, 0.70, ringPos));
      spec      = mix(spec,    cOrange, smoothstep(0.70, 0.90, ringPos));
      spec      = mix(spec,    cIR,     smoothstep(0.90, 1.18, ringPos));

      float bandEnv = smoothstep(0.06, 0.24, ringPos) * (1.0 - smoothstep(0.88, 1.32, ringPos));
      return spec * bandEnv;
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float dist = length(centered);

      vec2 warpedUv = vUv;
      if (warpAmount > 0.001) {
        float factor = 1.0 + warpAmount * 0.42 * dist * dist;
        warpedUv = 0.5 + centered * factor;
      }

      // Relativistic aberration: compress surrounding starlight inward toward the forward focus
      if (uRelWarp > 0.005) {
        float pinch = 1.0 + uRelWarp * 1.45 * pow(clamp(dist * 1.35, 0.0, 1.2), 1.35);
        warpedUv = 0.5 + centered * pinch;
      }

      vec3 col;
      float ca = chromaticAmount + uRelWarp * 0.028;
      if (ca > 0.0002) {
        vec2 offset = centered * ca * (dist + uRelWarp * 0.35);
        float r = texture2D(tDiffuse, clamp(warpedUv - offset, 0.001, 0.999)).r;
        float g = texture2D(tDiffuse, clamp(warpedUv, 0.001, 0.999)).g;
        float b = texture2D(tDiffuse, clamp(warpedUv + offset, 0.001, 0.999)).b;
        col = vec3(r, g, b);
      } else {
        col = texture2D(tDiffuse, clamp(warpedUv, 0.001, 0.999)).rgb;
      }

      // Subtle radial starlight streaking along view rays during Y-key relativistic hold
      if (uRelWarp > 0.04) {
        vec3 streak = col;
        float sAmt = uRelWarp * 0.095;
        vec2 dir = centered;
        streak += texture2D(tDiffuse, clamp(warpedUv + dir * sAmt * 0.5, 0.001, 0.999)).rgb * 0.55;
        streak += texture2D(tDiffuse, clamp(warpedUv + dir * sAmt, 0.001, 0.999)).rgb * 0.35;
        col = mix(col, streak / 1.9, uRelWarp * 0.72);
      }

      // Subtle relativistic Doppler blueshift/redshift at outer field when active
      if (abs(dopplerShift) > 0.02) {
        float edge = smoothstep(0.15, 0.72, dist);
        vec3 shiftTint = dopplerShift > 0.0
          ? vec3(0.65, 0.85, 1.35)
          : vec3(1.32, 0.72, 0.58);
        col = mix(col, col * shiftTint, abs(dopplerShift) * edge * 0.42);
      }

      // Cockpit relativistic headlight beaming: white-blue-violet forward glare + Doppler rainbow ring + infrared/dark sides
      if (uRelWarp > 0.005) {
        float w = smoothstep(0.0, 1.0, uRelWarp);
        float wPow = pow(w, 0.85);

        // Darken outer sides / rear regions strongly (beaming effect)
        float vig = 1.0 - smoothstep(mix(0.68, 0.28, wPow), mix(1.05, 0.62, wPow), dist);
        float sideDark = mix(1.0, 0.08 + 0.92 * vig, wPow);
        col *= sideDark;

        // Concentric Doppler rainbow halo around the compressed forward focus
        vec3 halo = dopplerRainbow(dist, wPow);
        col += halo * (0.48 * wPow);

        // Slight infrared tint on outer rim just before darkness
        float irEdge = smoothstep(0.32, 0.56, dist) * (1.0 - smoothstep(0.56, 0.78, dist));
        col += vec3(0.28, 0.04, 0.02) * irEdge * wPow;

        // Intense white-blue forward star-burst aberration core
        float coreTight = mix(0.22, 0.085, wPow);
        float core = exp(-dist * dist / (coreTight * coreTight * 0.35));
        float softBloom = exp(-dist * 5.2);
        vec3 glareCol = mix(vec3(0.45, 0.68, 1.0), vec3(0.95, 0.97, 1.0), clamp(core * 1.4, 0.0, 1.0));
        col += glareCol * (core * 1.35 + softBloom * 0.42) * pow(w, 1.15);

        // Faint horizontal diffraction spike matching cockpit optics
        float spikeX = exp(-abs(centered.y) * 95.0) * exp(-abs(centered.x) * 6.5);
        col += vec3(0.62, 0.58, 1.0) * spikeX * 0.45 * pow(w, 1.3);
      }

      // Subtle electromagnetic sensor static under solar wind / pulsar radiation
      if (noiseAmount > 0.15) {
        float n = (rand2(vUv * 40.0 + time * 11.0) - 0.5) * noiseAmount * 0.09;
        col += vec3(n);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

// Pre-allocated math helpers for zero GC inside render loop
const _forward = new THREE.Vector3();
const _toBlackHole = new THREE.Vector3();
const _targetVec = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _repelVec = new THREE.Vector3();
const _quatShip = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, "YXZ");
const _orbitalVelDir = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _gravSum = new THREE.Vector3();
const _bodyPosTmp = new THREE.Vector3();
const _bodyDirTmp = new THREE.Vector3();
const _srcToPlanet = new THREE.Vector3();
const _srcToShip = new THREE.Vector3();
const _perpVec = new THREE.Vector3();

export class UniverseEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private relativisticPass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private clock = new THREE.Clock();
  private shipClockSeconds = 0;
  private universeClockSeconds = 0;

  // Pilot / Spacecraft first-person state
  private shipPos = new THREE.Vector3(...SAFE_SPAWN_POSITION);
  private shipVel = new THREE.Vector3();
  private shipYaw = Math.atan2(81, 52);
  private shipPitch = 0;
  private shipRoll = 0;
  private insideBlackHole = false;

  // Ship Physics & Survival Telemetry
  private hullIntegrity = 100;
  private hullTempC = 18;
  private batteryPct = 100;
  private prevSpeed = 0;
  private gravityAssistTimer = 0;
  private cosmicTimeScale = 1;
  private fastForwardSurge = 0;
  private swallowedIds = new Set<string>();
  private pendingSwallowedNames: string[] = [];

  // Drag look
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;

  // Autopilot & target
  private lockedBodyId: string | null = "gargantua";
  private autopilotTargetId: string | null = null;

  // Input keys
  private keys: Record<string, boolean> = {};
  private virtualControls = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
    brake: false,
  };

  // Inevitable Collapse, Singularity Wormhole & White Hole State
  private activeSector: SectorId = "sector1";
  private collapseProgress = 0;
  private singularityTimer = 0;
  private inWormholeTransit = false;
  private wormholeTransitProgress = 0;
  private transitTargetSector: SectorId = "sector2";
  private transitSwapped = false;
  private whiteHoleFlash = 0;
  private singularityCoreMesh!: THREE.Mesh;

  // Outer universe objects (Sector 1 - Black Hole Cygnus-X)
  private outerGroup = new THREE.Group();
  private builtBodies: BuiltCelestialBody[] = [];
  private liveBodyPositions = new Map<string, THREE.Vector3>();
  private tidalRigs = new Map<string, TidalStrippingRig>();
  private tidalIntensities: Record<string, number> = {};
  private asteroidBelt!: AsteroidBeltRig;
  private blackHole: ReturnType<typeof buildBlackHole>;
  private lightBendingRig!: LightBendingRig;

  // Sector 2 (Newborn Cosmos - White Hole Ejection & Exotic Formation Systems)
  private sector2Group = new THREE.Group();
  private builtSector2Bodies: BuiltCelestialBody[] = [];
  private formationSystems: BuiltFormationSystem[] = [];
  private energyCouplingRig!: EnergyMatterCouplingRig;
  private energyMatterCoupling = true;
  private whiteHole!: BuiltWhiteHole;
  private sector2ClickProxies: THREE.Mesh[] = [];
  private sector2Light!: THREE.PointLight;
  // Sector 2 Gravity-Well Orbital Lock / Drift / Escape state
  private orbitLockBodyId: string | null = null;
  private orbitEscapeCooldown = 0;
  private orbitHoldActive = false;
  private orbitBreakoutTimer = 0;
  private orbitShakeTimer = 0;
  private orbitLastNotifiedId: string | null = null;
  private orbitEscapeAngleDeg: number | null = null;
  private orbitSensorStatic = 0;
  private prevLockedBodyWorldPos = new THREE.Vector3();
  private hasPrevLockedBodyPos = false;

  // Sector 3 (Ignis-Alpha Chaos Universe: Automatic 4-Phase Time-Lapse) & Y-Key Relativistic Transition state
  private emptyVoidGroup = new THREE.Group();
  private ignisSystem!: IgnisSystemRig;
  private ignisPhase: IgnisPhase = "collision";
  private ignisProgress = 0; // 0..1 over ~28 seconds auto time-lapse
  private ignisCinematicActive = false;
  private ignisLastStage: IgnisStage = "contact";
  private relWarpProgress = 0;
  private relWarpVirtualHold = false;
  private relWarpTriggeredJump = false;

  // Timed Meteor Swarm Finale (Sector 3 post-exploration ending)
  private meteorFinale!: MeteorFinaleRig;
  private meteorFinaleStage: MeteorFinaleStage = "idle";
  private meteorExploreElapsed = 0;
  private meteorFinaleTimer = 0;
  private meteorFinaleProgress = 0;

  // Hyperspace Electromagnetic Tunnel Rig (attached to camera)
  private wormholeTunnel!: WormholeTunnelRig;

  private cockpit: CockpitRig;
  private spaceEnv: SpaceEnvironmentRig;
  private hemiLight!: THREE.HemisphereLight;
  private centralLight!: THREE.PointLight;
  private keyDir!: THREE.DirectionalLight;
  private starRayBuffer: Array<{ pos: THREE.Vector3; colorHex: string; strength: number }> = [
    { pos: new THREE.Vector3(), colorHex: "#60A5FA", strength: 1 },
    { pos: new THREE.Vector3(), colorHex: "#A78BFA", strength: 1 },
    { pos: new THREE.Vector3(), colorHex: "#2DD4BF", strength: 0.7 },
    { pos: new THREE.Vector3(), colorHex: "#F97316", strength: 0.5 },
  ];
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private clickProxies: THREE.Mesh[] = [];
  private horizonClickProxies: THREE.Mesh[] = [];

  // Black hole interior surreal dimension (activates inside Event Horizon)
  private interiorGroup = new THREE.Group();
  private interiorDomeMesh!: THREE.Mesh;
  private interiorDomeMat!: THREE.ShaderMaterial;
  private interiorRings: THREE.Mesh[] = [];
  private interiorParticlesMat!: THREE.PointsMaterial;
  private interiorPrimaryHex = "#F59E0B";
  private interiorSecondaryHex = "#38BDF8";
  private horizonPhenomena!: HorizonPhenomenaRig;

  private lastHudEmit = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x04060c);
    this.scene.fog = new THREE.FogExp2(0x04060c, 0.00045);

    this.camera = new THREE.PerspectiveCamera(68, width / height, 0.12, 2600);
    this.scene.add(this.camera);

    this.cockpit = buildCockpitRig();
    this.camera.add(this.cockpit.root);

    // Environment Map
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.78);
    this.scene.add(this.hemiLight);

    this.centralLight = new THREE.PointLight(0xffb86b, 3.6, 1050, 0.5);
    this.centralLight.position.set(0, 14, 0);
    this.outerGroup.add(this.centralLight);

    this.keyDir = new THREE.DirectionalLight(0xfff4e6, 1.55);
    this.keyDir.position.set(220, 150, 140);
    this.scene.add(this.keyDir);

    const rimDir = new THREE.DirectionalLight(0x38bdf8, 0.72);
    rimDir.position.set(-180, -90, -160);
    this.scene.add(rimDir);

    // Skybox & Warp Dust (shared across outer Sector 1 and Sector 2)
    this.spaceEnv = buildGalacticSkyboxAndDust();
    this.scene.add(this.spaceEnv.skybox);
    this.scene.add(this.spaceEnv.dustPoints);

    // Wormhole Electromagnetic Hyperspace Tunnel mounted to cockpit camera
    this.wormholeTunnel = buildWormholeTunnelRig();
    this.camera.add(this.wormholeTunnel.root);

    const anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const glowTex = createGlowTexture();

    // Sector 3 Timed Flaming Meteor Swarm Finale Rig (mounted to cockpit camera)
    this.meteorFinale = buildMeteorFinaleRig(anisotropy);
    this.camera.add(this.meteorFinale.root);

    this.buildStarfield(this.outerGroup, false);
    this.asteroidBelt = buildRealisticAsteroidBelts(anisotropy);
    this.outerGroup.add(this.asteroidBelt.group);

    this.blackHole = buildBlackHole();
    this.outerGroup.add(this.blackHole.root);

    this.lightBendingRig = buildLightBendingRig();
    this.outerGroup.add(this.lightBendingRig.root);

    const bhProxy = new THREE.Mesh(
      new THREE.SphereGeometry(28, 16, 16),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    bhProxy.layers.set(1);
    bhProxy.userData.bodyId = "gargantua";
    this.blackHole.root.add(bhProxy);
    this.clickProxies.push(bhProxy);

    for (const bodyData of CELESTIAL_BODIES) {
      this.liveBodyPositions.set(bodyData.id, new THREE.Vector3(...bodyData.position));
      if (bodyData.category === "blackhole") continue;
      const built = buildCelestialBody(bodyData, anisotropy, glowTex);
      this.builtBodies.push(built);
      this.outerGroup.add(built.group);
      this.clickProxies.push(built.clickProxy);

      // All planets and outer stars carry tidal / plasma-light stripping rigs as Gargantua pulls them inward
      const dustHex =
        bodyData.category === "volcanic"
          ? "#B45309"
          : bodyData.category === "terrestrial"
          ? "#60A5FA"
          : bodyData.category === "ice"
          ? "#93C5FD"
          : bodyData.category === "binary_star"
          ? "#93C5FD"
          : bodyData.category === "pulsar"
          ? "#C4B5FD"
          : bodyData.category === "nebula_world"
          ? "#5EEAD4"
          : "#D97706";
      const tidalRig = buildTidalStrippingRig(bodyData.accentColor, dustHex);
      this.tidalRigs.set(bodyData.id, tidalRig);
      this.outerGroup.add(tidalRig.root);
    }

    this.scene.add(this.outerGroup);

    // Build Sector 2 (Newborn Cosmos: White Hole Ejection Source + Binary Star, Magnetar, Protoplanetary Disk, Rogue Planet, Ringed Super-Earth)
    this.buildStarfield(this.sector2Group, true);
    this.sector2Light = new THREE.PointLight(0x93c5fd, 2.2, 1100, 0.45);
    this.sector2Light.position.set(-40, 45, -60);
    this.sector2Group.add(this.sector2Light);

    for (const bodyData of SECTOR_2_BODIES) {
      this.liveBodyPositions.set(bodyData.id, new THREE.Vector3(...bodyData.position));
      if (bodyData.category === "white_hole") {
        this.whiteHole = buildWhiteHoleRig(bodyData, glowTex);
        this.sector2Group.add(this.whiteHole.group);
        this.sector2ClickProxies.push(this.whiteHole.clickProxy);
        continue;
      }
      if (bodyData.category === "stellar_nursery" || bodyData.category === "protoplanetary_disk") {
        const initialProgress = bodyData.id === "s2_nursery" ? 0.1 : 0.06;
        const sys = buildFormationSystemRig(bodyData, anisotropy, glowTex, initialProgress);
        this.formationSystems.push(sys);
        this.sector2Group.add(sys.group);
        this.sector2ClickProxies.push(sys.clickProxy);
        continue;
      }
      const built = buildCelestialBody(bodyData, anisotropy, glowTex);
      this.builtSector2Bodies.push(built);
      this.sector2Group.add(built.group);
      this.sector2ClickProxies.push(built.clickProxy);
    }
    this.energyCouplingRig = buildEnergyMatterCouplingRig(WHITE_HOLE_POSITION, [
      [-28, 2, -36],
      [58, 10, -28],
    ]);
    this.sector2Group.add(this.energyCouplingRig.root);
    this.sector2Group.visible = false;
    this.scene.add(this.sector2Group);

    // Build Surreal Event Horizon Interior Realm (hidden until pilot enters < 95 AU)
    this.buildInteriorDimension(anisotropy, glowTex);
    this.interiorGroup.visible = false;
    this.scene.add(this.interiorGroup);

    // Sector 3: Ignis-Alpha Chaos Universe (Collision & Merger phases)
    this.ignisSystem = buildIgnisSystem(anisotropy);
    this.emptyVoidGroup.add(this.ignisSystem.root);
    this.emptyVoidGroup.visible = false;
    this.scene.add(this.emptyVoidGroup);

    this.raycaster.layers.set(1);

    this.camera.position.copy(this.shipPos);
    _euler.set(this.shipPitch, this.shipYaw, 0, "YXZ");
    this.camera.quaternion.setFromEuler(_euler);

    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));

      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.65,
        0.52,
        0.86
      );
      this.composer.addPass(this.bloomPass);

      this.relativisticPass = new ShaderPass(RelativisticShader);
      this.composer.addPass(this.relativisticPass);

      this.composer.addPass(new OutputPass());
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.tick();
  }

  private buildStarfield(targetGroup: THREE.Group, sector2Palette: boolean): void {
    const starCount = 2800;
    const starGeo = new THREE.OctahedronGeometry(0.48, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const palette = sector2Palette
      ? [
          new THREE.Color(0xffffff),
          new THREE.Color(0x67e8f9),
          new THREE.Color(0x6ee7b7),
          new THREE.Color(0xfde68a),
          new THREE.Color(0xc4b5fd),
        ]
      : [
          new THREE.Color(0xffffff),
          new THREE.Color(0xbae6fd),
          new THREE.Color(0xfde68a),
          new THREE.Color(0xc4b5fd),
          new THREE.Color(0xfdba74),
        ];

    const starDummy = new THREE.Object3D();
    for (let i = 0; i < starCount; i++) {
      const r = 450 + Math.random() * 820;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starDummy.position.set(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
      const s = 0.55 + Math.random() * 2.1;
      starDummy.scale.setScalar(s);
      starDummy.updateMatrix();
      stars.setMatrixAt(i, starDummy.matrix);
      stars.setColorAt(i, palette[i % palette.length]);
    }
    stars.instanceMatrix.needsUpdate = true;
    if (stars.instanceColor) stars.instanceColor.needsUpdate = true;
    stars.computeBoundingSphere();
    targetGroup.add(stars);
  }

  private buildInteriorDimension(anisotropy: number, glowTex: THREE.CanvasTexture): void {
    // 1. Unknown surreal interior dome (tracks shipPos so pilot can fly freely inside)
    const domeGeo = new THREE.SphereGeometry(420, 48, 32);
    this.interiorDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        time: { value: 0 },
        primaryColor: { value: new THREE.Color(this.interiorPrimaryHex) },
        secondaryColor: { value: new THREE.Color(this.interiorSecondaryHex) },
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
        uniform float time;
        uniform vec3 primaryColor;
        uniform vec3 secondaryColor;

        void main() {
          vec3 d = normalize(vDir);
          float wave1 = sin(d.x * 7.0 + time * 0.45) * cos(d.y * 6.0 - time * 0.35);
          float wave2 = sin(d.z * 9.0 - time * 0.3) * 0.5 + 0.5;
          float band = smoothstep(-0.3, 0.85, wave1 * 0.6 + wave2 * 0.4);
          vec3 deepVoid = vec3(0.015, 0.015, 0.035);
          vec3 col = mix(deepVoid, primaryColor * 0.36, band);
          col += secondaryColor * pow(wave2, 3.0) * 0.28;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.interiorDomeMesh = new THREE.Mesh(domeGeo, this.interiorDomeMat);
    this.interiorGroup.add(this.interiorDomeMesh);

    // 2. Intersecting luminous spacetime rings (morphing unknown geometry)
    for (let i = 0; i < 5; i++) {
      const ringGeo = new THREE.TorusGeometry(46 + i * 28, 0.34, 12, 96);
      const ringMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf59e0b : 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.position.set(0, 3, -10);
      mesh.rotation.set(i * 0.65, i * 0.9, 0);
      this.interiorRings.push(mesh);
      this.interiorGroup.add(mesh);
    }

    // 3. Floating quantum interior motes
    const pCount = 1200;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const r = 24 + Math.random() * 210;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pPos[i * 3 + 1] = r * Math.cos(phi);
      pPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    this.interiorParticlesMat = new THREE.PointsMaterial({
      color: 0xfde68a,
      size: 0.6,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.interiorGroup.add(new THREE.Points(pGeo, this.interiorParticlesMat));

    // 4. Forming Protostar & Law-Bound Rock Fragment inside the Event Horizon
    this.horizonPhenomena = buildHorizonPhenomena(anisotropy, glowTex);
    this.interiorGroup.add(this.horizonPhenomena.root);
    this.horizonClickProxies.push(
      this.horizonPhenomena.starProxy,
      this.horizonPhenomena.rockProxy
    );

    // 5. Hidden Singularity Wormhole Aperture awaiting at the core of the black hole
    this.singularityCoreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(4.5, 32, 32),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.singularityCoreMesh.position.set(0, 2, -24);
    this.interiorGroup.add(this.singularityCoreMesh);
  }

  public setHorizonPhenomena(showStar: boolean, showRock: boolean): void {
    this.horizonPhenomena.setActivePhenomena(showStar, showRock);
  }

  public replayHorizonFormation(): void {
    this.horizonPhenomena.replayFormation();
  }

  public setInteriorTheme(primaryHex: string, secondaryHex: string): void {
    if (primaryHex) {
      this.interiorPrimaryHex = primaryHex;
      this.interiorDomeMat.uniforms.primaryColor.value.set(primaryHex);
      this.interiorParticlesMat.color.set(primaryHex);
    }
    if (secondaryHex) {
      this.interiorSecondaryHex = secondaryHex;
      this.interiorDomeMat.uniforms.secondaryColor.value.set(secondaryHex);
    }
    this.interiorRings.forEach((ring, idx) => {
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.color.set(idx % 2 === 0 ? this.interiorPrimaryHex : this.interiorSecondaryHex);
    });
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (this.meteorFinaleStage === "ended" || this.meteorFinaleStage === "swarm") return;

    this.keys[e.code] = true;
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Space",
        "PageUp",
        "PageDown",
      ].includes(e.code)
    ) {
      e.preventDefault();
    }
    if (
      [
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "KeyW",
        "KeyS",
        "KeyA",
        "KeyD",
      ].includes(e.code)
    ) {
      this.autopilotTargetId = null;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.meteorFinaleStage === "ended" || this.meteorFinaleStage === "swarm") return;
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging || this.meteorFinaleStage === "ended" || this.meteorFinaleStage === "swarm") {
      return;
    }
    const dx = e.clientX - this.dragStartX;
    const dy = e.clientY - this.dragStartY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) this.dragMoved = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.shipYaw -= dx * 0.0038;
    this.shipPitch = THREE.MathUtils.clamp(this.shipPitch - dy * 0.0032, -0.95, 0.95);
    this.autopilotTargetId = null;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.meteorFinaleStage === "ended" || this.meteorFinaleStage === "swarm") {
      this.isDragging = false;
      return;
    }
    const wasClick = this.isDragging && !this.dragMoved;
    this.isDragging = false;
    if (!wasClick) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const targets = this.insideBlackHole
      ? this.horizonClickProxies
      : this.activeSector === "sector3"
      ? this.ignisSystem.getClickProxies()
      : this.activeSector === "sector2"
      ? this.sector2ClickProxies
      : this.clickProxies;
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const bodyId = hits[0].object.userData.bodyId as string | undefined;
      if (
        bodyId &&
        (this.activeSector === "sector2" ||
          this.activeSector === "sector3" ||
          !this.swallowedIds.has(bodyId))
      ) {
        this.lockedBodyId = bodyId;
        this.callbacks.onSelectBody(bodyId);
      }
    }
  };

  private onDoubleClick = () => {
    if (this.meteorFinaleStage === "ended" || this.meteorFinaleStage === "swarm") return;
    this.shipPitch = 0;
  };

  private onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebGLContextError(true);
  };

  private onContextRestored = () => {
    this.callbacks.onWebGLContextError(false);
  };

  private bindEvents(): void {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("resize", this.onResize);
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", this.onPointerDown);
    dom.addEventListener("dblclick", this.onDoubleClick);
    window.addEventListener("pointermove", this.onPointerMove);
    window.addEventListener("pointerup", this.onPointerUp);
    dom.addEventListener("webglcontextlost", this.onContextLost);
    dom.addEventListener("webglcontextrestored", this.onContextRestored);
  }

  public setVirtualControl(key: keyof UniverseEngine["virtualControls"], active: boolean): void {
    if (this.meteorFinaleStage === "ended" || this.meteorFinaleStage === "swarm") {
      this.virtualControls[key] = false;
      return;
    }
    this.virtualControls[key] = active;
    if (active) this.autopilotTargetId = null;
  }

  public lockAndAutopilot(bodyId: string): void {
    if (
      this.inWormholeTransit ||
      this.meteorFinaleStage === "ended" ||
      this.meteorFinaleStage === "swarm"
    ) {
      return;
    }
    if (this.activeSector === "sector1" && this.swallowedIds.has(bodyId)) {
      bodyId = "gargantua";
    }
    if (this.insideBlackHole && bodyId !== "gargantua") {
      this.exitBlackHole();
    }
    const inCurrentSector = getBodiesForSector(this.activeSector).some((b) => b.id === bodyId);
    if (!inCurrentSector) {
      bodyId =
        this.activeSector === "sector1"
          ? "gargantua"
          : this.activeSector === "sector3"
          ? "s3_pyro_terra"
          : "s2_binary";
    }
    this.lockedBodyId = bodyId;
    this.autopilotTargetId = bodyId;
  }

  public enterSingularityWormhole(): void {
    if (this.inWormholeTransit) return;
    if (this.activeSector !== "sector1") return;

    this.insideBlackHole = false;
    this.interiorGroup.visible = false;
    this.outerGroup.visible = false;
    this.spaceEnv.skybox.visible = true;

    this.autopilotTargetId = null;
    this.inWormholeTransit = true;
    this.wormholeTransitProgress = 0;
    this.transitSwapped = false;
    this.transitTargetSector = "sector2";
    this.shipVel.set(0, 0, 0);
    this.wormholeTunnel.root.visible = true;
    this.callbacks.onSingularityWormholeDiscovered?.();
    this.callbacks.onWormholeTransitStart?.("sector1", "sector2");
  }

  public enterWormholeNow(targetSector?: SectorId): void {
    if (targetSector === "sector1") {
      this.restartCollapseCycle();
      return;
    }
    if (this.activeSector === "sector1") {
      this.enterSingularityWormhole();
    }
  }

  public restartCollapseCycle(): void {
    this.inWormholeTransit = false;
    this.wormholeTransitProgress = 0;
    this.wormholeTunnel.root.visible = false;
    this.insideBlackHole = false;
    this.singularityTimer = 0;
    this.activeSector = "sector1";
    this.ignisPhase = "collision";
    this.ignisProgress = 0;
    this.ignisCinematicActive = false;
    this.ignisLastStage = "contact";
    this.resetMeteorFinaleState();
    this.collapseProgress = 0;
    this.whiteHoleFlash = 0;
    this.interiorGroup.visible = false;
    this.sector2Group.visible = false;
    this.emptyVoidGroup.visible = false;
    this.outerGroup.visible = true;
    this.spaceEnv.skybox.visible = true;
    this.spaceEnv.dustPoints.visible = true;
    this.scene.background = new THREE.Color(0x07090e);
    this.hemiLight.intensity = 0.78;
    this.keyDir.intensity = 1.55;
    this.relWarpProgress = 0;
    this.relWarpVirtualHold = false;
    this.relWarpTriggeredJump = false;
    this.resetPlanetaryOrbits();
    this.shipPos.set(...SAFE_SPAWN_POSITION);
    this.shipVel.set(0, 0, 0);
    this.shipYaw = Math.atan2(81, 52);
    this.shipPitch = 0;
    this.shipRoll = 0;
    this.hullIntegrity = 100;
    this.hullTempC = 18;
    this.batteryPct = 100;
    this.lockedBodyId = "gargantua";
    this.autopilotTargetId = null;
    this.orbitLockBodyId = null;
    this.orbitEscapeCooldown = 0;
    this.orbitHoldActive = false;
    this.orbitBreakoutTimer = 0;
    this.orbitShakeTimer = 0;
    this.orbitLastNotifiedId = null;
    this.orbitEscapeAngleDeg = null;
    this.orbitSensorStatic = 0;
    this.resetFormationCycle();
    this.callbacks.onExitEventHorizon();
  }

  public setRelWarpHold(active: boolean): void {
    this.relWarpVirtualHold = active;
  }

  public setIgnisPhase(phase: IgnisPhase): void {
    if (this.meteorFinaleStage === "ended") return;
    this.ignisPhase = phase;
    if (phase === "merged") {
      this.ignisProgress = 1.0;
      this.ignisCinematicActive = false;
      this.ignisLastStage = "merged";
      this.resetMeteorFinaleState();
      this.whiteHoleFlash = 0.2;
      this.callbacks.onIgnisStageChange?.("merged", "08:00:00", true);
    } else {
      this.replayIgnisCinematic();
    }
  }

  public replayIgnisCinematic(): void {
    this.ignisPhase = "collision";
    this.ignisProgress = 0;
    this.ignisCinematicActive = true;
    this.ignisLastStage = "contact";
    this.resetMeteorFinaleState();
    this.autopilotTargetId = null;
    this.orbitLockBodyId = null;
    this.hasPrevLockedBodyPos = false;
    this.shipPos.set(-14, 62, 342);
    this.shipVel.set(0, 0, 0);
    this.shipYaw = -0.11;
    this.shipPitch = -0.2;
    this.shipRoll = 0;
    this.whiteHoleFlash = 0.85;
    this.callbacks.onIgnisStageChange?.("contact", "00:00:00", false);
  }

  private resetMeteorFinaleState(): void {
    this.meteorFinaleStage = "idle";
    this.meteorExploreElapsed = 0;
    this.meteorFinaleTimer = 0;
    this.meteorFinaleProgress = 0;
    if (this.meteorFinale) {
      this.meteorFinale.root.visible = false;
      this.meteorFinale.alarmLight.intensity = 0;
    }
  }

  public triggerMeteorFinaleNow(): void {
    if (this.activeSector !== "sector3" || this.meteorFinaleStage !== "idle") return;
    this.ignisCinematicActive = false;
    this.ignisProgress = 1.0;
    this.ignisPhase = "merged";
    this.meteorExploreElapsed = METEOR_FINALE_EXPLORE_SECONDS;
    this.meteorFinaleStage = "warning";
    this.meteorFinaleTimer = 0;
    this.meteorFinaleProgress = 0;
    this.autopilotTargetId = null;
    this.callbacks.onMeteorFinaleStageChange?.("warning");
  }

  public replaySector3Exploration(): void {
    if (this.activeSector !== "sector3") return;
    this.resetMeteorFinaleState();
    this.ignisCinematicActive = false;
    this.ignisProgress = 1.0;
    this.ignisPhase = "merged";
    this.ignisLastStage = "merged";
    this.orbitLockBodyId = null;
    this.hasPrevLockedBodyPos = false;
    this.autopilotTargetId = null;
    this.shipPos.set(-14, 62, 342);
    this.shipVel.set(0, 0, 0);
    this.shipYaw = -0.11;
    this.shipPitch = -0.2;
    this.shipRoll = 0;
    this.hullIntegrity = 100;
    this.hullTempC = 18;
    this.callbacks.onMeteorFinaleStageChange?.("idle");
  }

  private enterEmptyVoidSector(): void {
    this.activeSector = "sector3";
    this.ignisPhase = "collision";
    this.ignisProgress = 0;
    this.ignisCinematicActive = true;
    this.ignisLastStage = "contact";
    this.resetMeteorFinaleState();
    this.inWormholeTransit = false;
    this.wormholeTransitProgress = 0;
    this.wormholeTunnel.root.visible = false;
    this.insideBlackHole = false;
    this.outerGroup.visible = false;
    this.sector2Group.visible = false;
    this.interiorGroup.visible = false;
    this.spaceEnv.skybox.visible = true;
    this.spaceEnv.dustPoints.visible = true;
    this.emptyVoidGroup.visible = true;
    this.scene.background = new THREE.Color(0x04070e);
    this.hemiLight.intensity = 0.62;
    this.keyDir.intensity = 0.65;
    this.orbitLockBodyId = null;
    this.hasPrevLockedBodyPos = false;
    this.orbitHoldActive = false;
    this.orbitEscapeAngleDeg = null;
    this.orbitShakeTimer = 0;
    this.orbitSensorStatic = 0;
    this.autopilotTargetId = null;
    this.lockedBodyId = "s3_pyro_terra";
    this.shipPos.set(-14, 62, 342);
    this.shipVel.set(0, 0, 0);
    this.shipYaw = -0.11;
    this.shipPitch = -0.2;
    this.shipRoll = 0;
    this.relWarpProgress = 0;
    this.relWarpVirtualHold = false;
    this.whiteHoleFlash = 0.96;
    this.ignisSystem.update(this.clock.elapsedTime, 0.016, 0, this.cosmicTimeScale);
    this.ignisSystem.getLivePositions(this.liveBodyPositions);
    this.callbacks.onEmptyVoidEntered?.();
  }

  public advanceIgnisTime(): number {
    if (this.meteorFinaleStage === "ended") return this.cosmicTimeScale;
    const tiers = [1, 3, 8, 20];
    const currentIdx = tiers.indexOf(this.cosmicTimeScale);
    this.cosmicTimeScale =
      currentIdx === -1
        ? 3
        : currentIdx < tiers.length - 1
        ? tiers[currentIdx + 1]
        : 1;
    return this.cosmicTimeScale;
  }

  public enterBlackHoleNow(): void {
    if (this.insideBlackHole || this.inWormholeTransit || this.activeSector !== "sector1") return;
    this.shipPos.set(0, 0, 16);
    this.shipVel.set(0, 0, -10);
    this.enterEventHorizonState();
  }

  private enterEventHorizonState(): void {
    if (this.insideBlackHole || this.activeSector !== "sector1") return;
    this.insideBlackHole = true;
    this.singularityTimer = 0;
    this.autopilotTargetId = null;
    this.outerGroup.visible = false;
    this.sector2Group.visible = false;
    this.spaceEnv.skybox.visible = false;
    this.interiorGroup.visible = true;
    this.shipPos.set(0, 2, 46);
    this.shipVel.set(0, 0, -10);
    this.shipYaw = 0;
    this.shipPitch = -0.02;
    this.horizonPhenomena.replayFormation();
    this.callbacks.onEnterEventHorizon();
  }

  public exitBlackHole(): void {
    this.restartCollapseCycle();
  }

  public cancelAutopilot(): void {
    this.autopilotTargetId = null;
  }

  public observeVulcanisTidalView(): void {
    if (this.insideBlackHole) {
      this.exitBlackHole();
    }
    this.autopilotTargetId = null;
    this.lockedBodyId = "vulcanis";
    const vPos = this.liveBodyPositions.get("vulcanis") ?? new THREE.Vector3(-76, -5, 54);
    const dir = _repelVec.copy(vPos).normalize();
    // Broadside vector perpendicular to the planet->black hole axis
    const perpX = -dir.z;
    const perpZ = dir.x;

    _camGoal.set(
      vPos.x * 0.62 + perpX * 68,
      vPos.y + 20,
      vPos.z * 0.62 + perpZ * 68
    );
    _lookGoal.set(vPos.x * 0.55, vPos.y * 0.4, vPos.z * 0.55);

    this.shipPos.copy(_camGoal);
    this.shipVel.set(0, 0, 0);
    _targetVec.subVectors(_lookGoal, _camGoal).normalize();
    this.shipYaw = Math.atan2(-_targetVec.x, -_targetVec.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(_targetVec.y, -0.88, 0.88));
    this.shipRoll = 0;
  }

  public resetPlanetaryOrbits(): void {
    this.cosmicTimeScale = 1;
    this.fastForwardSurge = 0;
    this.swallowedIds.clear();
    this.pendingSwallowedNames = [];
    this.asteroidBelt.group.visible = true;
    for (const bodyData of CELESTIAL_BODIES) {
      const live = this.liveBodyPositions.get(bodyData.id);
      if (live) live.set(...bodyData.position);
      this.tidalIntensities[bodyData.id] = 0;
    }
    for (const built of this.builtBodies) {
      const live = this.liveBodyPositions.get(built.data.id);
      if (live) built.group.position.copy(live);
      built.group.visible = true;
      built.group.rotation.set(0, 0, 0);
      built.group.scale.setScalar(1);
    }
  }

  public getPlanetConsumptionReport(): {
    swallowedBodyIds: string[];
    swallowedBodyNames: string[];
    imminentBodyNames: string[];
    driftingBodyNames: string[];
    allPlanetsSwallowed: boolean;
  } {
    const swallowedBodyIds: string[] = [];
    const swallowedBodyNames: string[] = [];
    const imminentBodyNames: string[] = [];
    const driftingBodyNames: string[] = [];

    for (const b of this.builtBodies) {
      const shortName = b.data.name.split(" / ")[0].split(" & ")[0];
      if (this.swallowedIds.has(b.data.id)) {
        swallowedBodyIds.push(b.data.id);
        swallowedBodyNames.push(shortName);
      } else {
        const pos = this.liveBodyPositions.get(b.data.id);
        const dist = pos ? pos.length() : 200;
        if (dist <= 105) {
          imminentBodyNames.push(shortName);
        } else {
          driftingBodyNames.push(shortName);
        }
      }
    }

    const allPlanetsSwallowed = swallowedBodyIds.length === this.builtBodies.length;
    return {
      swallowedBodyIds,
      swallowedBodyNames,
      imminentBodyNames,
      driftingBodyNames,
      allPlanetsSwallowed,
    };
  }

  public accelerateAndFastForward(): {
    cosmicTimeScale: number;
    capturedCount: number;
    newlySwallowedNames: string[];
    swallowedBodyNames: string[];
    imminentBodyNames: string[];
    driftingBodyNames: string[];
    allPlanetsSwallowed: boolean;
  } {
    const tiers = [1, 3, 8, 20];
    const currentIdx = tiers.indexOf(this.cosmicTimeScale);
    if (currentIdx === -1) {
      this.cosmicTimeScale = 3;
    } else if (currentIdx < tiers.length - 1) {
      this.cosmicTimeScale = tiers[currentIdx + 1];
    } else {
      this.cosmicTimeScale = 20;
    }
    this.fastForwardSurge = 1.1;

    // Advance chain-reaction spiral infall across sub-steps so orbits visibly contract & swallow sequentially
    const newlySwallowedNames: string[] = [];
    const steps = 16;
    const subDt = 0.65;
    const stepScale = Math.max(this.cosmicTimeScale * 1.55, 5.8);
    for (let s = 0; s < steps; s++) {
      this.stepBodiesInfall(subDt, this.clock.elapsedTime + s * subDt, stepScale, newlySwallowedNames);
    }
    this.collapseProgress = Math.min(1, this.collapseProgress + 0.24);

    const report = this.getPlanetConsumptionReport();
    if (report.allPlanetsSwallowed) {
      this.asteroidBelt.group.visible = false;
    }
    return {
      cosmicTimeScale: this.cosmicTimeScale,
      capturedCount: report.imminentBodyNames.length,
      newlySwallowedNames,
      swallowedBodyNames: report.swallowedBodyNames,
      imminentBodyNames: report.imminentBodyNames,
      driftingBodyNames: report.driftingBodyNames,
      allPlanetsSwallowed: report.allPlanetsSwallowed,
    };
  }

  public resetTimeScale(): void {
    this.cosmicTimeScale = 1;
    this.fastForwardSurge = 0;
  }

  public setEnergyMatterCoupling(coupled: boolean): void {
    this.energyMatterCoupling = coupled;
  }

  public getEnergyMatterCoupling(): boolean {
    return this.energyMatterCoupling;
  }

  public getFormationSystemsSnapshot(): FormationSystemTelemetry[] {
    return this.formationSystems.map((sys) => {
      const progress = Number(sys.getProgress().toFixed(2));
      const desc = describeFormationStage(progress, this.energyMatterCoupling, sys.data.id);
      return {
        id: sys.data.id,
        name: sys.data.name,
        progress,
        stageNumber: desc.stageNumber,
        stageId: desc.stageId,
        stageLabel: desc.stageLabel,
        sensorNote: desc.sensorNote,
        surfaceTempC: desc.surfaceTempC,
        gravityG: desc.gravityG,
        diskTurbulencePct: desc.diskTurbulencePct,
        bombardmentLabel: desc.bombardmentLabel,
        triggeredByOutflow: this.energyMatterCoupling,
      };
    });
  }

  public advanceFormationTime(): {
    cosmicTimeScale: number;
    coupled: boolean;
    systems: FormationSystemTelemetry[];
  } {
    const tiers = [1, 3, 8, 20];
    const currentIdx = tiers.indexOf(this.cosmicTimeScale);
    this.cosmicTimeScale =
      currentIdx === -1
        ? 3
        : currentIdx < tiers.length - 1
        ? tiers[currentIdx + 1]
        : 20;
    this.fastForwardSurge = 0.85;

    const stepJump = this.energyMatterCoupling ? 0.27 : 0.16;
    for (const sys of this.formationSystems) {
      const next = Math.min(1, sys.getProgress() + stepJump);
      sys.setProgress(next);
    }

    return {
      cosmicTimeScale: this.cosmicTimeScale,
      coupled: this.energyMatterCoupling,
      systems: this.getFormationSystemsSnapshot(),
    };
  }

  public resetFormationCycle(): void {
    this.cosmicTimeScale = 1;
    this.fastForwardSurge = 0;
    for (const sys of this.formationSystems) {
      sys.setProgress(sys.data.id === "s2_nursery" ? 0.1 : 0.06);
    }
  }

  public orbitProtoplanetClose(): FormationSystemTelemetry | null {
    if (this.activeSector !== "sector2" || this.inWormholeTransit) return null;
    const protoSys = this.formationSystems.find((s) => s.data.id === "s2_protoplanetary");
    if (!protoSys) return null;

    this.autopilotTargetId = null;
    this.lockedBodyId = "s2_protoplanetary";

    protoSys.getHeroWorldPos(_targetVec);
    _camGoal.set(protoSys.data.position[0], protoSys.data.position[1], protoSys.data.position[2]);
    // Offset radially outward & slightly elevated from the protoplanet so the star & disk gap frame it
    _repelVec.subVectors(_targetVec, _camGoal);
    if (_repelVec.lengthSq() < 0.01) _repelVec.set(1, 0, 0);
    _repelVec.normalize();
    const perpX = -_repelVec.z;
    const perpZ = _repelVec.x;

    this.shipPos.set(
      _targetVec.x + _repelVec.x * 11.5 + perpX * 8.5,
      _targetVec.y + 6.2,
      _targetVec.z + _repelVec.z * 11.5 + perpZ * 8.5
    );
    this.shipVel.set(0, 0, 0);

    _bodyDirTmp.subVectors(_targetVec, this.shipPos).normalize();
    this.shipYaw = Math.atan2(-_bodyDirTmp.x, -_bodyDirTmp.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(_bodyDirTmp.y, -0.88, 0.88));
    this.shipRoll = 0;

    return this.getFormationSystemsSnapshot().find((s) => s.id === "s2_protoplanetary") ?? null;
  }

  public getProtoplanetDiskAnalysis(): {
    proto: FormationSystemTelemetry | null;
    coupled: boolean;
    silicatePct: number;
    ironNickelPct: number;
    volatilesPct: number;
  } {
    const snap = this.getFormationSystemsSnapshot();
    const proto = snap.find((s) => s.id === "s2_protoplanetary") ?? null;
    const p = proto?.progress ?? 0.06;
    const ironNickelPct = Math.round(18 + p * 14 + (this.energyMatterCoupling ? 5 : 0));
    const volatilesPct = Math.round(24 - p * 8);
    const silicatePct = 100 - ironNickelPct - volatilesPct;
    return {
      proto,
      coupled: this.energyMatterCoupling,
      silicatePct,
      ironNickelPct,
      volatilesPct,
    };
  }

  public stayInCurrentOrbit(): {
    locked: boolean;
    bodyName: string | null;
    escapeThrustLabel: string;
    escapeHint: string;
  } {
    if (
      (this.activeSector !== "sector2" && this.activeSector !== "sector3") ||
      this.inWormholeTransit ||
      this.meteorFinaleStage === "ended" ||
      this.meteorFinaleStage === "swarm"
    ) {
      return {
        locked: false,
        bodyName: null,
        escapeThrustLabel: "Yok",
        escapeHint: "Bu komut yalnızca yörünge sektörlerinde geçerlidir.",
      };
    }

    if (this.activeSector === "sector3") {
      const candidates = SECTOR_3_BODIES.filter(
        (b) => b.id !== "s3_pyroxis" && (b.orbitSoiWorld ?? 0) > 0
      );
      let target = this.orbitLockBodyId
        ? candidates.find((b) => b.id === this.orbitLockBodyId) ?? null
        : null;
      if (!target) {
        let bestDist = Infinity;
        for (const body of candidates) {
          const pos = this.liveBodyPositions.get(body.id);
          if (!pos) continue;
          const d = this.shipPos.distanceTo(pos);
          if (d < bestDist) {
            bestDist = d;
            target = body;
          }
        }
      }
      if (target) {
        this.orbitLockBodyId = target.id;
        this.lockedBodyId = target.id;
        this.autopilotTargetId = null;
        this.orbitHoldActive = true;
        this.orbitEscapeCooldown = 0;
        const pos = this.liveBodyPositions.get(target.id);
        if (pos) {
          this.prevLockedBodyWorldPos.copy(pos);
          this.hasPrevLockedBodyPos = true;
          _repelVec.subVectors(this.shipPos, pos);
          if (_repelVec.lengthSq() < 0.01) _repelVec.set(1, 0, 0);
          _repelVec.normalize();
          const alt = target.radius + 20;
          this.shipPos.copy(pos).addScaledVector(_repelVec, alt);
          this.shipVel.set(0, 0, 0);
          _bodyDirTmp.subVectors(pos, this.shipPos).normalize();
          this.shipYaw = Math.atan2(-_bodyDirTmp.x, -_bodyDirTmp.z);
          this.shipPitch = Math.asin(THREE.MathUtils.clamp(_bodyDirTmp.y, -0.85, 0.85));
        }
        const auTxt = (target.orbitRadiusAU ?? 0).toFixed(2);
        return {
          locked: true,
          bodyName: target.name,
          escapeThrustLabel: "Orta İtki (%45)",
          escapeHint: `Yörünge: ${target.name} - ${auTxt} AU, Kararlı. Ignis-Alpha etrafında birlikte dönüyorsunuz.`,
        };
      }
      return {
        locked: false,
        bodyName: null,
        escapeThrustLabel: "Yok",
        escapeHint: "Yakında kilitlenilebilecek bir yörünge bulunamadı.",
      };
    }

    // If not yet locked, gently lock onto the nearest Sector 2 gravity well
    if (!this.orbitLockBodyId) {
      let nearestId: string | null = null;
      let nearestDist = Infinity;
      for (const body of SECTOR_2_BODIES) {
        const profile = getOrbitEscapeProfile(body);
        if (!profile) continue;
        const pos = this.liveBodyPositions.get(body.id);
        if (!pos) continue;
        const d = this.shipPos.distanceTo(pos);
        if (d < nearestDist) {
          nearestDist = d;
          nearestId = body.id;
        }
      }
      if (nearestId) {
        this.orbitLockBodyId = nearestId;
        this.lockedBodyId = nearestId;
      }
    }

    this.autopilotTargetId = null;
    this.orbitHoldActive = true;
    this.orbitEscapeCooldown = 0;

    const body = SECTOR_2_BODIES.find((b) => b.id === this.orbitLockBodyId);
    const profile = body ? getOrbitEscapeProfile(body) : null;
    if (body && profile) {
      const pos = this.liveBodyPositions.get(body.id);
      if (pos) {
        _repelVec.subVectors(this.shipPos, pos);
        if (_repelVec.lengthSq() < 0.01) _repelVec.set(1, 0, 0);
        _repelVec.normalize();
        this.shipPos.copy(pos).addScaledVector(_repelVec, profile.orbitAltitudeWorld);
        // Set clean tangential velocity
        _perpVec.set(-_repelVec.z, 0, _repelVec.x).normalize();
        this.shipVel.copy(_perpVec).multiplyScalar(profile.orbitSpeedWorld);
        // Face slightly along the orbit overlooking the body
        _bodyDirTmp.subVectors(pos, this.shipPos).normalize();
        this.shipYaw = Math.atan2(-_bodyDirTmp.x, -_bodyDirTmp.z);
        this.shipPitch = Math.asin(THREE.MathUtils.clamp(_bodyDirTmp.y, -0.85, 0.85));
      }
      return {
        locked: true,
        bodyName: body.name,
        escapeThrustLabel: profile.escapeThrustLabel,
        escapeHint: profile.escapeHint,
      };
    }

    return {
      locked: false,
      bodyName: null,
      escapeThrustLabel: "Yok",
      escapeHint: "Yakında kilitlenilebilecek bir kütleçekim kuyusu bulunamadı.",
    };
  }

  public executeOrbitEscape(mode: "thrust" | "slingshot"): {
    escaped: boolean;
    bodyName: string | null;
    mode: "thrust" | "slingshot";
    batteryCostPct: number;
    heatCostC: number;
    shakeTriggered: boolean;
    escapeAngleDeg: number | null;
    note: string;
  } {
    if (
      (this.activeSector !== "sector2" && this.activeSector !== "sector3") ||
      this.inWormholeTransit ||
      this.meteorFinaleStage === "ended" ||
      this.meteorFinaleStage === "swarm"
    ) {
      return {
        escaped: false,
        bodyName: null,
        mode,
        batteryCostPct: 0,
        heatCostC: 0,
        shakeTriggered: false,
        escapeAngleDeg: null,
        note: "Bu sektör dışında yörünge kaçış manevrası uygulanamaz.",
      };
    }

    if (this.activeSector === "sector3") {
      const body3 = this.orbitLockBodyId
        ? SECTOR_3_BODIES.find((b) => b.id === this.orbitLockBodyId)
        : this.findNearestBody()?.data;
      const livePos3 = body3
        ? this.liveBodyPositions.get(body3.id) ?? new THREE.Vector3(...body3.position)
        : new THREE.Vector3(0, 0, 0);
      _repelVec.subVectors(this.shipPos, livePos3);
      if (_repelVec.lengthSq() < 0.01) _repelVec.set(1, 0, 0);
      _repelVec.normalize();
      if (mode === "slingshot") {
        _perpVec.set(-_repelVec.z, 0, _repelVec.x).normalize();
        _repelVec.multiplyScalar(0.68).addScaledVector(_perpVec, 0.74).normalize();
      }
      this.autopilotTargetId = null;
      this.orbitLockBodyId = null;
      this.hasPrevLockedBodyPos = false;
      this.orbitHoldActive = false;
      this.orbitEscapeCooldown = 4.0;
      this.orbitBreakoutTimer = 1.2;
      this.orbitLastNotifiedId = null;
      this.shipVel.copy(_repelVec).multiplyScalar(mode === "slingshot" ? 60 : 52);
      this.shipYaw = Math.atan2(-_repelVec.x, -_repelVec.z);
      this.shipPitch = Math.asin(THREE.MathUtils.clamp(_repelVec.y, -0.75, 0.75));
      const angDeg = Math.round(
        ((THREE.MathUtils.radToDeg(Math.atan2(_repelVec.x, _repelVec.z)) % 360) + 360) % 360
      );
      this.orbitEscapeAngleDeg = angDeg;
      if (body3) this.callbacks.onOrbitLockChange?.(false, body3.name, null, null);
      return {
        escaped: true,
        bodyName: body3?.name ?? null,
        mode,
        batteryCostPct: 5,
        heatCostC: 0,
        shakeTriggered: false,
        escapeAngleDeg: angDeg,
        note: `${body3?.name ?? "Yörünge"} kütleçekim kuşağından itkiyle ayrıldınız.`,
      };
    }

    const body = this.orbitLockBodyId
      ? SECTOR_2_BODIES.find((b) => b.id === this.orbitLockBodyId)
      : this.findNearestBody()?.data;
    if (!body || body.isWhiteHole) {
      this.orbitLockBodyId = null;
      this.hasPrevLockedBodyPos = false;
      this.orbitHoldActive = false;
      this.orbitEscapeCooldown = 3.2;
      return {
        escaped: true,
        bodyName: null,
        mode,
        batteryCostPct: 4,
        heatCostC: 0,
        shakeTriggered: false,
        escapeAngleDeg: null,
        note: "Gemi zaten serbest uzayda süzülüyor; ileri itki verildi.",
      };
    }

    const profile = getOrbitEscapeProfile(body);
    const livePos = this.liveBodyPositions.get(body.id) ?? new THREE.Vector3(...body.position);

    // Compute outward escape vector (for Binary Star, oppose the resultant of TWO offset stars)
    _repelVec.subVectors(this.shipPos, livePos);
    if (_repelVec.lengthSq() < 0.01) _repelVec.set(1, 0, 0);
    if (profile?.profileId === "binary_dual_vector") {
      const ang = this.clock.elapsedTime * 0.45;
      const starA = _bodyPosTmp.set(livePos.x + Math.cos(ang) * 14, livePos.y, livePos.z + Math.sin(ang) * 14);
      const starB = _srcToPlanet.set(livePos.x - Math.cos(ang) * 14, livePos.y, livePos.z - Math.sin(ang) * 14);
      const dirA = _srcToShip.subVectors(starA, this.shipPos).normalize();
      const dirB = _bodyDirTmp.subVectors(starB, this.shipPos).normalize();
      // Resultant pull vector -> escape opposite to it
      _repelVec.copy(dirA).add(dirB).negate();
      if (_repelVec.lengthSq() < 0.01) _repelVec.subVectors(this.shipPos, livePos);
    }
    _repelVec.normalize();

    if (mode === "slingshot") {
      // Combine tangential orbital slingshot + outward kick so the ship whips cleanly out on a new heading
      _perpVec.set(-_repelVec.z, 0, _repelVec.x).normalize();
      _repelVec.multiplyScalar(0.68).addScaledVector(_perpVec, 0.74).normalize();
      this.gravityAssistTimer = 2.6;
    }

    const speedBoost = (profile?.escapeImpulseBoost ?? 54) * (mode === "slingshot" ? 1.14 : 1.0);
    const batteryCostPct = Math.round(
      (profile?.batteryCostPct ?? 6) * (mode === "slingshot" ? 0.72 : 1.0)
    );
    const heatCostC = Math.round(
      (profile?.heatCostC ?? 0) * (mode === "slingshot" ? 0.85 : 1.0)
    );

    this.autopilotTargetId = null;
    this.orbitLockBodyId = null;
    this.orbitHoldActive = false;
    this.orbitEscapeCooldown = 4.2;
    this.orbitBreakoutTimer = 1.4;
    this.orbitLastNotifiedId = null;
    this.orbitShakeTimer = Math.max(this.orbitShakeTimer, profile?.shakeDuration ?? 0.15);

    this.shipVel.copy(_repelVec).multiplyScalar(speedBoost);
    this.shipYaw = Math.atan2(-_repelVec.x, -_repelVec.z);
    this.shipPitch = Math.asin(THREE.MathUtils.clamp(_repelVec.y, -0.75, 0.75));
    this.batteryPct = Math.max(8, this.batteryPct - batteryCostPct);
    this.hullTempC = Math.min(1150, this.hullTempC + heatCostC);

    const escapeAngleDeg = Math.round(
      ((THREE.MathUtils.radToDeg(Math.atan2(_repelVec.x, _repelVec.z)) % 360) + 360) % 360
    );
    this.orbitEscapeAngleDeg = escapeAngleDeg;

    const note =
      profile?.profileId === "binary_dual_vector"
        ? `İkili yıldız bileşke vektörüne ters açıyla (${escapeAngleDeg}°) ${
            mode === "slingshot" ? "sapan çıkışı" : "itki çıkışı"
          } tamamlandı; enerji -%${batteryCostPct}, ısı +${heatCostC}°C.`
        : profile?.profileId === "magnetar_em_grip"
        ? `Magnetar'ın manyetik tutunması kırıldı! Enerji -%${batteryCostPct}, ısı +${heatCostC}°C ile kütleçekim kuyusundan ayrıldınız.`
        : profile?.profileId === "disk_drag"
        ? `Disk sürtünmesi ve enkaz sarsıntısı aşılarak ekstra itkiyle (${escapeAngleDeg}°) çıkış sağlandı.`
        : `${body.name} kütleçekim kuyusundan ${
            mode === "slingshot" ? "sapan manevrasıyla" : "aktif itkiyle"
          } rahatça ayrıldınız.`;

    this.callbacks.onOrbitLockChange?.(false, body.name, null, note);
    return {
      escaped: true,
      bodyName: body.name,
      mode,
      batteryCostPct,
      heatCostC,
      shakeTriggered: (profile?.shakeDuration ?? 0) >= 0.35,
      escapeAngleDeg,
      note,
    };
  }

  public stabilizeHull(): void {
    this.hullIntegrity = 100;
    this.batteryPct = Math.max(this.batteryPct, 85);
    this.hullTempC = THREE.MathUtils.lerp(this.hullTempC, 20, 0.5);
  }

  private stepBodiesInfall(
    delta: number,
    elapsed: number,
    effectiveScale: number,
    collectSwallowed?: string[]
  ): void {
    const simDt = delta * effectiveScale;
    const swallowRadius = 18.0; // Event Horizon consumption threshold (90 AU)

    for (const b of this.builtBodies) {
      if (this.swallowedIds.has(b.data.id)) continue;

      const pos = this.liveBodyPositions.get(b.data.id);
      if (pos) {
        const dist = pos.length();

        // Accelerated chain-reaction spiral infall: every planet and outer star spirals inward toward Gargantua
        const baseInfall =
          b.data.id === "vulcanis"
            ? 2.35
            : b.data.isNewSystem
            ? 3.15
            : 2.15;
        const gravScale = THREE.MathUtils.clamp(Math.pow(135 / Math.max(dist, 18), 1.18), 0.85, 3.8);
        const radialStep = Math.min(dist - 16.5, baseInfall * gravScale * simDt);
        _toBlackHole.copy(pos).negate().normalize();
        pos.addScaledVector(_toBlackHole, radialStep);

        const newDist = pos.length();
        if (newDist <= swallowRadius) {
          this.swallowedIds.add(b.data.id);
          b.group.visible = false;
          this.tidalIntensities[b.data.id] = 0;
          const tidalRig = this.tidalRigs.get(b.data.id);
          if (tidalRig) tidalRig.root.visible = false;
          this.fastForwardSurge = Math.min(1.6, this.fastForwardSurge + 0.85);
          if (this.autopilotTargetId === b.data.id) {
            this.autopilotTargetId = null;
          }
          if (this.lockedBodyId === b.data.id) {
            this.lockedBodyId = "gargantua";
          }
          const shortName = b.data.name.split(" / ")[0].split(" & ")[0];
          if (collectSwallowed) {
            collectSwallowed.push(shortName);
          } else {
            this.pendingSwallowedNames.push(shortName);
          }
          continue;
        }

        // Tidal shape distortion (spaghettification along radial pull toward Gargantua)
        b.group.lookAt(0, 0, 0);
        const tidalWarp = THREE.MathUtils.clamp((115 - newDist) / 92, 0, 1);
        const horizonCollapse = 0.35 + 0.65 * THREE.MathUtils.smoothstep(newDist, 17.5, 44);
        const stretchZ = (1 + tidalWarp * 1.45) * horizonCollapse;
        const squeezeXY = (1 - tidalWarp * 0.44) * horizonCollapse;
        b.group.scale.set(squeezeXY, squeezeXY, stretchZ);

        // Brisk Keplerian orbital precession accelerating inward
        const angularRate =
          (b.data.isNewSystem ? 0.055 : 0.11) * Math.pow(110 / Math.max(newDist, 22), 0.92);
        const angleStep = Math.min(angularRate * simDt, 0.35);
        const cosA = Math.cos(angleStep);
        const sinA = Math.sin(angleStep);
        const nx = pos.x * cosA - pos.z * sinA;
        const nz = pos.x * sinA + pos.z * cosA;

        _orbitalVelDir.set(nx - pos.x, 0, nz - pos.z);
        if (_orbitalVelDir.lengthSq() > 1e-8) {
          _orbitalVelDir.normalize();
        } else {
          _orbitalVelDir.set(-pos.z, 0, pos.x).normalize();
        }
        pos.x = nx;
        pos.z = nz;
        b.group.position.copy(pos);

        const tidalRig = this.tidalRigs.get(b.data.id);
        if (tidalRig) {
          const activationDist = b.data.isNewSystem ? 290 : 185;
          this.tidalIntensities[b.data.id] = tidalRig.update(
            elapsed,
            delta,
            pos,
            b.data.radius * horizonCollapse,
            _orbitalVelDir,
            effectiveScale,
            activationDist
          );
        }
      }
      b.update(elapsed, delta * Math.min(effectiveScale, 6));
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.08);
    const elapsed = this.clock.elapsedTime;

    if (this.fastForwardSurge > 0) {
      this.fastForwardSurge = Math.max(0, this.fastForwardSurge - delta * 0.45);
    }
    if (this.whiteHoleFlash > 0) {
      this.whiteHoleFlash = Math.max(0, this.whiteHoleFlash - delta * 0.42);
    }
    const collapseAcceleration = 1 + this.collapseProgress * 1.6;
    const effectiveScale = (this.cosmicTimeScale + this.fastForwardSurge * 4) * collapseAcceleration;

    // Advance Singularity Wormhole Hyperspace Tunnel & White Hole Ejection if active
    if (this.inWormholeTransit) {
      this.wormholeTransitProgress += delta / 3.8;
      this.wormholeTunnel.update(elapsed, delta, this.wormholeTransitProgress);

      if (this.wormholeTransitProgress >= 0.72 && !this.transitSwapped) {
        this.transitSwapped = true;
        this.activeSector = this.transitTargetSector;
        this.outerGroup.visible = false;
        this.interiorGroup.visible = false;
        this.sector2Group.visible = true;
        this.spaceEnv.skybox.visible = true;

        // Spawn right outside the White Hole and blast outward with cosmic matter & energy!
        this.shipPos.set(...SECTOR2_SPAWN_POSITION);
        _targetVec.set(...WHITE_HOLE_POSITION);
        _repelVec.subVectors(this.shipPos, _targetVec).normalize();
        this.shipYaw = Math.atan2(-_repelVec.x, -_repelVec.z);
        this.shipPitch = 0.02;
        this.shipVel.copy(_repelVec).multiplyScalar(72);
        this.whiteHoleFlash = 1.0;
        this.lockedBodyId = "s2_protoplanetary";
      }

      if (this.wormholeTransitProgress >= 1.0) {
        this.inWormholeTransit = false;
        this.wormholeTransitProgress = 0;
        this.wormholeTunnel.root.visible = false;
        this.callbacks.onWormholeTransitComplete?.(this.activeSector);
      }
    }

    // Y-Key Relativistic Light-Speed Transition -> Empty Void (sector3)
    const yKeyHeld = Boolean(this.keys["KeyY"] || this.relWarpVirtualHold);
    if (!this.inWormholeTransit && this.activeSector !== "sector3") {
      if (yKeyHeld) {
        if (!this.relWarpTriggeredJump) {
          this.relWarpProgress = Math.min(1, this.relWarpProgress + delta / 4.0);
          if (this.relWarpProgress >= 1.0) {
            this.relWarpTriggeredJump = true;
            this.enterEmptyVoidSector();
          }
        }
      } else {
        this.relWarpTriggeredJump = false;
        if (this.relWarpProgress > 0) {
          this.relWarpProgress = Math.max(0, this.relWarpProgress - delta * 0.9);
        }
      }
    } else if (!yKeyHeld) {
      this.relWarpTriggeredJump = false;
      this.relWarpProgress = Math.max(0, this.relWarpProgress - delta * 1.4);
    }

    let matterFeed = 0;
    let capturedCount = 0;
    let flareWave = 0;
    let lightSwallowRate = 0.4;

    if (!this.insideBlackHole && !this.inWormholeTransit) {
      if (this.activeSector === "sector1") {
        // Inevitable Collapse Progression (progresses relentlessly over time; trying to flee adds strain)
        this.collapseProgress = Math.min(
          1,
          this.collapseProgress + delta * (0.014 + (this.cosmicTimeScale - 1) * 0.008)
        );
        this.stepBodiesInfall(delta, elapsed, Math.max(effectiveScale, 1.8));

        const reportNow = this.getPlanetConsumptionReport();
        this.asteroidBelt.group.visible = !reportNow.allPlanetsSwallowed;

        if (this.pendingSwallowedNames.length > 0) {
          const newly = this.pendingSwallowedNames.splice(0, this.pendingSwallowedNames.length);
          this.callbacks.onPlanetsSwallowed?.(newly, reportNow.allPlanetsSwallowed);
        }

        let sumTidal = 0;
        for (const b of this.builtBodies) {
          if (this.swallowedIds.has(b.data.id)) continue;
          const tInt = this.tidalIntensities[b.data.id] ?? 0;
          sumTidal += tInt;
          const pos = this.liveBodyPositions.get(b.data.id);
          if (pos && pos.length() < 105) {
            capturedCount++;
          }
        }
        matterFeed = THREE.MathUtils.clamp(sumTidal * 0.38, 0, 1.5);
        lightSwallowRate = THREE.MathUtils.clamp(
          0.38 + matterFeed * 0.34 + this.collapseProgress * 0.45 + (reportNow.allPlanetsSwallowed ? 0.2 : 0),
          0.35,
          1
        );
        flareWave = THREE.MathUtils.clamp(
          0.18 + matterFeed * 0.55 + this.fastForwardSurge * 0.65 + this.collapseProgress * 0.4,
          0,
          1.25
        );

        this.blackHole.update(elapsed, delta, this.camera.position, effectiveScale, matterFeed, flareWave);
        if (this.asteroidBelt.group.visible) {
          this.asteroidBelt.update(
            elapsed * (1 + (effectiveScale - 1) * 0.15),
            delta * Math.min(effectiveScale, 5)
          );
        }

        const solaraPos = !this.swallowedIds.has("solara") ? this.liveBodyPositions.get("solara") : undefined;
        const pulsarPos = !this.swallowedIds.has("pulsar_vela") ? this.liveBodyPositions.get("pulsar_vela") : undefined;
        const elysiumPos = !this.swallowedIds.has("elysium") ? this.liveBodyPositions.get("elysium") : undefined;
        const vulcanisPos = !this.swallowedIds.has("vulcanis") ? this.liveBodyPositions.get("vulcanis") : undefined;

        if (solaraPos) {
          this.starRayBuffer[0].pos.copy(solaraPos);
          this.starRayBuffer[0].strength = THREE.MathUtils.clamp(1.15 - solaraPos.length() / 460, 0.45, 1.2);
        } else {
          this.starRayBuffer[0].strength = 0;
        }
        if (pulsarPos) {
          this.starRayBuffer[1].pos.copy(pulsarPos);
          this.starRayBuffer[1].strength = THREE.MathUtils.clamp(1.15 - pulsarPos.length() / 460, 0.45, 1.2);
        } else {
          this.starRayBuffer[1].strength = 0;
        }
        if (elysiumPos) {
          this.starRayBuffer[2].pos.copy(elysiumPos);
          this.starRayBuffer[2].strength = THREE.MathUtils.clamp(0.95 - elysiumPos.length() / 460, 0.35, 1.0);
        } else {
          this.starRayBuffer[2].strength = 0;
        }
        if (vulcanisPos) {
          this.starRayBuffer[3].pos.copy(vulcanisPos);
          this.starRayBuffer[3].strength = THREE.MathUtils.clamp(this.tidalIntensities["vulcanis"] ?? 0.4, 0.35, 1.0);
        } else {
          this.starRayBuffer[3].strength = 0;
        }
        this.lightBendingRig.update(elapsed, delta, effectiveScale, flareWave, this.starRayBuffer);

        this.hemiLight.intensity = THREE.MathUtils.clamp(0.76 - lightSwallowRate * 0.36, 0.3, 0.78);
        this.centralLight.intensity = 3.4 + flareWave * 2.6 + matterFeed * 1.4;
        this.keyDir.intensity = 1.42 - lightSwallowRate * 0.22 + flareWave * 0.32;
        if (this.bloomPass) {
          this.bloomPass.strength = 0.65 + Math.min(flareWave, 1) * 0.28;
        }
      } else if (this.activeSector === "sector3") {
        // Sector 3 (Ignis-Alpha Chaos Universe): Automatic 4-Phase Cinematic Time-Lapse (~28s)
        if (this.ignisCinematicActive) {
          this.ignisProgress = Math.min(1, this.ignisProgress + delta / 28);
          const stageNow = getIgnisStageFromProgress(this.ignisProgress);
          this.ignisPhase = stageNow === "merged" ? "merged" : "collision";
          if (stageNow !== this.ignisLastStage) {
            this.ignisLastStage = stageNow;
            if (stageNow === "shatter") {
              this.orbitShakeTimer = Math.max(this.orbitShakeTimer, 0.9);
            }
            this.callbacks.onIgnisStageChange?.(
              stageNow,
              formatIgnisTimeLapseClock(this.ignisProgress),
              this.ignisProgress >= 1
            );
          }
          // Gentle cockpit tremor during contact & shatter phases
          if (stageNow === "contact" || stageNow === "shatter") {
            this.orbitShakeTimer = Math.max(this.orbitShakeTimer, 0.14);
          }
          if (this.ignisProgress >= 1) {
            this.ignisCinematicActive = false;
            this.ignisPhase = "merged";
            this.callbacks.onIgnisStageChange?.("merged", "08:00:00", true);
          }
        } else if (this.meteorFinaleStage === "idle") {
          // Timed exploration window (T+01:30) AFTER the merger completes
          this.meteorExploreElapsed += delta;
          if (this.meteorExploreElapsed >= METEOR_FINALE_EXPLORE_SECONDS) {
            this.meteorFinaleStage = "warning";
            this.meteorFinaleTimer = 0;
            this.meteorFinaleProgress = 0;
            this.autopilotTargetId = null;
            this.callbacks.onMeteorFinaleStageChange?.("warning");
          }
        } else if (this.meteorFinaleStage === "warning") {
          this.meteorFinaleTimer += delta;
          this.meteorFinaleProgress = Math.min(
            1,
            this.meteorFinaleTimer / METEOR_FINALE_WARNING_SECONDS
          );
          this.orbitShakeTimer = Math.max(this.orbitShakeTimer, 0.25 + this.meteorFinaleProgress * 0.45);
          if (this.meteorFinaleTimer >= METEOR_FINALE_WARNING_SECONDS) {
            this.meteorFinaleStage = "swarm";
            this.meteorFinaleTimer = 0;
            this.meteorFinaleProgress = 0;
            this.autopilotTargetId = null;
            this.orbitLockBodyId = null;
            this.shipVel.multiplyScalar(0.15);
            this.callbacks.onMeteorFinaleStageChange?.("swarm");
          }
        } else if (this.meteorFinaleStage === "swarm") {
          this.meteorFinaleTimer += delta;
          this.meteorFinaleProgress = Math.min(
            1,
            this.meteorFinaleTimer / METEOR_FINALE_SWARM_SECONDS
          );
          this.orbitShakeTimer = Math.max(this.orbitShakeTimer, 0.55 + this.meteorFinaleProgress * 1.15);
          this.hullTempC = THREE.MathUtils.lerp(this.hullTempC, 680, delta * 0.85);
          if (this.meteorFinaleTimer >= METEOR_FINALE_SWARM_SECONDS) {
            this.meteorFinaleStage = "ended";
            this.meteorFinaleProgress = 1;
            this.shipVel.set(0, 0, 0);
            this.orbitShakeTimer = 0;
            this.hullIntegrity = 0;
            this.keys = {};
            this.callbacks.onMeteorFinaleStageChange?.("ended");
          }
        }

        // Freeze background Kepler orbital motion when the finale ends
        if (this.meteorFinaleStage !== "ended") {
          this.ignisSystem.update(elapsed, delta, this.ignisProgress, this.cosmicTimeScale);
          this.ignisSystem.getLivePositions(this.liveBodyPositions);
        }
        this.meteorFinale.update(
          elapsed,
          this.meteorFinaleStage === "ended" ? 0 : delta,
          this.meteorFinaleStage,
          this.meteorFinaleProgress
        );
        this.hemiLight.intensity = this.meteorFinaleStage === "ended" ? 0.52 : 0.62;
        this.keyDir.intensity = this.meteorFinaleStage === "ended" ? 0.45 : 0.65;
        if (this.bloomPass) {
          const finaleBloom =
            this.meteorFinaleStage === "swarm"
              ? 0.35 + this.meteorFinaleProgress * 0.45
              : this.meteorFinaleStage === "ended"
              ? 0.42
              : 0;
          this.bloomPass.strength =
            (this.ignisProgress < 0.55 ? 0.92 : 0.78) + this.whiteHoleFlash * 0.48 + finaleBloom;
        }
      } else {
        this.meteorFinale.update(elapsed, 0, "idle", 0);
        // Sector 2 (Newborn Cosmos): White Hole Eruption + 4-Stage Protoplanet Formation + Exotic Systems
        const formationRate = this.energyMatterCoupling ? 0.0032 : 0.0014;
        const speedMult = Math.min(this.cosmicTimeScale, 12);
        for (const sys of this.formationSystems) {
          sys.setProgress(sys.getProgress() + delta * formationRate * speedMult);
          sys.update(elapsed, delta, this.cosmicTimeScale, this.energyMatterCoupling);
        }
        for (const b of this.builtSector2Bodies) {
          b.update(elapsed, delta);
        }
        this.energyCouplingRig.update(
          elapsed,
          delta,
          this.energyMatterCoupling,
          this.cosmicTimeScale
        );
        this.whiteHole.update(elapsed, delta, this.camera.position);
        this.hemiLight.intensity = 0.92;
        this.keyDir.intensity = 1.72;
        if (this.bloomPass) {
          this.bloomPass.strength = 0.7 + this.whiteHoleFlash * 0.65;
        }
      }
    } else if (this.insideBlackHole && !this.inWormholeTransit) {
      // Phase 2: Inside Event Horizon -> Spaghettification & Falling into the Hidden Singularity Wormhole
      this.singularityTimer += delta;
      this.interiorDomeMat.uniforms.time.value = elapsed;
      this.interiorDomeMesh.position.copy(this.shipPos);
      this.interiorRings.forEach((ring, idx) => {
        ring.rotation.x += delta * (0.35 + idx * 0.14);
        ring.rotation.y += delta * (0.28 - idx * 0.08);
        const tighten = Math.max(0.28, 1 - this.singularityTimer / 4.2);
        ring.scale.setScalar(tighten);
      });
      this.horizonPhenomena.update(elapsed, delta);

      const coreScale = 0.6 + Math.pow(THREE.MathUtils.clamp(this.singularityTimer / 3.2, 0, 1), 1.4) * 2.4;
      this.singularityCoreMesh.scale.setScalar(coreScale);

      // Pull ship uncontrollably toward the Singularity Wormhole core at [0, 2, -24]
      _targetVec.set(0, 2, -24).sub(this.shipPos);
      const sDist = _targetVec.length();
      if (sDist > 0.5) {
        _targetVec.divideScalar(sDist);
        this.shipVel.addScaledVector(_targetVec, (24 + this.singularityTimer * 18) * delta);
      }

      if (this.singularityTimer >= 3.4 || sDist <= 7) {
        this.enterSingularityWormhole();
      }
    }

    // White Hole distance & repulsion telemetry (Sector 2)
    const whiteHolePos = _targetVec.set(...WHITE_HOLE_POSITION);
    const whiteHoleDistWorld =
      this.activeSector === "sector2" ? this.shipPos.distanceTo(whiteHolePos) : 999;
    const whiteHoleDistanceAU = Math.round(whiteHoleDistWorld * WORLD_TO_AU);
    const whiteHoleRepulsionActive =
      this.activeSector === "sector2" && !this.inWormholeTransit && whiteHoleDistWorld < 96;

    const spaghettificationPct = this.insideBlackHole
      ? Math.round(THREE.MathUtils.clamp(35 + (this.singularityTimer / 3.4) * 65, 0, 100))
      : this.inWormholeTransit
      ? 100
      : this.activeSector === "sector1"
      ? Math.round(THREE.MathUtils.clamp(this.collapseProgress * 55, 0, 75))
      : 0;

    const wormholeDistanceAU = this.insideBlackHole
      ? Math.max(0, Math.round(this.shipPos.distanceTo(_targetVec.set(0, 2, -24)) * WORLD_TO_AU))
      : whiteHoleDistanceAU;
    const nearWormhole = this.insideBlackHole;
    const wormholeSpacetimeCurvature = this.insideBlackHole
      ? THREE.MathUtils.clamp(0.45 + this.singularityTimer / 3.4, 0, 1)
      : 0;
    const wormholeLightRefraction = wormholeSpacetimeCurvature;
    const wormholeOppositeSignals = this.insideBlackHole
      ? "Ak Delik Çıkışı · Yeni Doğan Kozmos Enerji İzi"
      : null;

    // Distance & Relativistic Thresholds (Black hole exists only in Sector 1)
    const bhDistWorld =
      this.activeSector !== "sector1" ? 1999 : this.insideBlackHole ? 12 : this.shipPos.length();
    const bhDistAU =
      this.activeSector !== "sector1" ? 9999 : this.insideBlackHole ? 60 : bhDistWorld * WORLD_TO_AU;
    const inGravityZone =
      this.activeSector === "sector1" && !this.insideBlackHole && bhDistAU <= 500;
    const inPhotosphereZone =
      this.activeSector === "sector1" &&
      !this.insideBlackHole &&
      bhDistAU <= BLACK_HOLE_PHOTOSPHERE_AU;

    const activeBodies = getBodiesForSector(this.activeSector);

    // -----------------------------------------------------------------------
    // 5-LAW SPACE PHYSICS EVALUATION
    // -----------------------------------------------------------------------
    _gravSum.set(0, 0, 0);
    let dominantBodyName: string | null = null;
    let dominantAccel = 0;
    let dominantDist = Infinity;
    let dominantMassGM = 0;
    let dominantRadius = 10;
    let dominantId = "";

    let tidalStress = this.insideBlackHole ? 0.34 : 0;
    let totalFlux = 0;
    let radiationLevel = this.insideBlackHole ? 0.25 : 0;
    let magnetosphereBodyName: string | null = null;
    let maxMagStrength = 0;
    let pulsarDist = Infinity;

    if (!this.insideBlackHole) {
      for (const body of activeBodies) {
        if (this.activeSector === "sector1" && this.swallowedIds.has(body.id)) continue;
        const live = this.liveBodyPositions.get(body.id);
        if (live) {
          _bodyPosTmp.copy(live);
        } else {
          _bodyPosTmp.set(...body.position);
        }

        _bodyDirTmp.subVectors(_bodyPosTmp, this.shipPos);
        const dist = Math.max(_bodyDirTmp.length(), body.radius + 3.5);
        _bodyDirTmp.divideScalar(dist);

        // Law 1: Newtonian Gravity Acceleration (a = GM / r^2)
        const gravScale = 0.0022;
        const accel = (body.massGM * gravScale) / (dist * dist);
        _gravSum.addScaledVector(_bodyDirTmp, accel);

        if (accel > dominantAccel) {
          dominantAccel = accel;
          dominantBodyName = body.name;
          dominantDist = dist;
          dominantMassGM = body.massGM * gravScale;
          dominantRadius = body.radius;
          dominantId = body.id;
        }

        // Law 2: Tidal Force Gradient (~ 2*GM / r^3)
        const bodyTidal = THREE.MathUtils.clamp(
          ((body.massGM * gravScale) / Math.pow(Math.max(dist, body.radius + 4), 3)) * 185,
          0,
          1
        );
        if (bodyTidal > tidalStress) tidalStress = bodyTidal;

        // Law 3 & 4: Radiative Heat Flux & Solar Wind Pressure
        if (body.luminosity > 0) {
          const flux = (body.luminosity * 2400) / Math.max(dist * dist, body.radius * body.radius);
          totalFlux += flux;
          if (
            body.category === "binary_star" ||
            body.category === "pulsar" ||
            body.category === "protoplanetary_disk"
          ) {
            _gravSum.addScaledVector(_bodyDirTmp, -flux * 0.85);
          }
        } else if (body.emittedHeatC > 100 && dist < body.radius * 5.0) {
          totalFlux += (body.emittedHeatC / 700) * Math.pow(1 - dist / (body.radius * 5.0), 1.5) * 1.4;
        }

        // Magnetosphere & Radiation Belts
        const magRadius = Math.max(body.radius * 4.5, 42);
        if (dist < magRadius && body.magnetosphere > 0.35) {
          const beltStrength = body.magnetosphere * (1 - dist / magRadius);
          if (beltStrength > maxMagStrength) {
            maxMagStrength = beltStrength;
            magnetosphereBodyName = body.name;
          }
          radiationLevel = Math.max(radiationLevel, beltStrength * 0.72);
        }

        if (body.id === "pulsar_vela" || body.id === "s2_magnetar") {
          pulsarDist = Math.min(pulsarDist, dist);
          if (dist < 135) {
            const beamPulse = 0.55 + 0.45 * Math.pow(Math.abs(Math.sin(elapsed * 5.2)), 4);
            radiationLevel = Math.max(radiationLevel, (1 - dist / 135) * beamPulse);
          }
        }
        if ((body.id === "solara" || body.id === "s2_binary") && dist < 140) {
          radiationLevel = Math.max(radiationLevel, (1 - dist / 140) * 0.85);
        }
      }
    } else {
      this.horizonPhenomena.getStarWorldPos(_bodyPosTmp);
      const starDist = Math.max(this.shipPos.distanceTo(_bodyPosTmp), 12);
      totalFlux = 2200 / (starDist * starDist);
      tidalStress = THREE.MathUtils.clamp(0.28 + (18 / (starDist * starDist)) * 12, 0.28, 0.85);
      dominantBodyName = "Doğan Yıldız (Olay Ufku)";
    }

    // Law 3: Real 3D Planet Shadow / Eclipse Check
    let inPlanetShadow = false;
    let shadowPlanetName: string | null = null;
    if (!this.insideBlackHole) {
      const sources: THREE.Vector3[] = [];
      if (this.activeSector === "sector1") {
        sources.push(_targetVec.set(0, 0, 0));
        const solaraPos = !this.swallowedIds.has("solara")
          ? this.liveBodyPositions.get("solara")
          : undefined;
        if (solaraPos) sources.push(solaraPos);
      } else if (this.activeSector === "sector3") {
        const ignisPos = this.liveBodyPositions.get("s3_ignis_alpha");
        if (ignisPos) sources.push(ignisPos);
      } else {
        const s2Bin = this.liveBodyPositions.get("s2_binary");
        const s2Proto = this.liveBodyPositions.get("s2_protoplanetary");
        if (s2Bin) sources.push(s2Bin);
        if (s2Proto) sources.push(s2Proto);
      }

      for (const body of activeBodies) {
        if (
          (this.activeSector === "sector1" && this.swallowedIds.has(body.id)) ||
          body.category === "blackhole" ||
          body.category === "wormhole" ||
          body.category === "white_hole" ||
          body.category === "binary_star" ||
          body.category === "pulsar" ||
          body.category === "stellar_nursery" ||
          body.category === "protoplanetary_disk"
        ) {
          continue;
        }
        const planetPos = this.liveBodyPositions.get(body.id);
        if (!planetPos) continue;

        for (const src of sources) {
          _srcToPlanet.subVectors(planetPos, src);
          const pLenSq = _srcToPlanet.lengthSq();
          if (pLenSq < 1) continue;
          _srcToShip.subVectors(this.shipPos, src);
          const t = _srcToShip.dot(_srcToPlanet) / pLenSq;
          if (t > 1.0 && t < 2.2) {
            _perpVec.copy(_srcToShip).addScaledVector(_srcToPlanet, -t);
            if (_perpVec.length() < body.radius * 1.18) {
              inPlanetShadow = true;
              shadowPlanetName = body.name;
              break;
            }
          }
        }
        if (inPlanetShadow) break;
      }
    }

    if (inPlanetShadow) {
      totalFlux *= 0.12;
    }

    // Stefan-Boltzmann radiative equilibrium temperature (°C)
    const targetTempC = THREE.MathUtils.clamp(-178 + totalFlux * 225, -185, 1280);
    const coolRate = targetTempC < this.hullTempC ? 0.55 : 0.85;
    this.hullTempC = THREE.MathUtils.damp(this.hullTempC, targetTempC, coolRate, delta);

    const heatShieldActive = this.hullTempC > 120;
    const cryoRiskActive = this.hullTempC < -80;

    // Solar power & Battery load balance
    const solarPowerPct = this.insideBlackHole
      ? 68
      : inPlanetShadow
      ? 6
      : Math.round(THREE.MathUtils.clamp(22 + totalFlux * 78, 12, 100));

    let powerNet = (solarPowerPct - 24) * 0.085;
    if (heatShieldActive) powerNet -= 3.2;
    if (cryoRiskActive) powerNet -= 2.4;
    this.batteryPct = THREE.MathUtils.clamp(this.batteryPct + powerNet * delta, 8, 100);

    // Law 2: Structural Hull Integrity under Tidal Stress
    if (tidalStress > 0.35) {
      this.hullIntegrity = Math.max(
        12,
        this.hullIntegrity - (tidalStress - 0.35) * 4.4 * delta
      );
    } else if (tidalStress < 0.22) {
      this.hullIntegrity = Math.min(100, this.hullIntegrity + 1.4 * delta);
    }

    // Law 4: Sensor Noise from Radiation / Magnetospheres / Gargantua / Wormhole EM interference
    const bhRadiation =
      this.activeSector !== "sector1"
        ? 0
        : this.insideBlackHole
        ? 0.18
        : bhDistAU < 360
        ? THREE.MathUtils.clamp((360 - bhDistAU) / 265, 0, 1)
        : 0;
    radiationLevel = THREE.MathUtils.clamp(
      Math.max(radiationLevel, bhRadiation, wormholeSpacetimeCurvature * 0.42),
      0,
      1
    );
    const sensorNoise = THREE.MathUtils.clamp(
      Math.max(radiationLevel * 0.92, this.orbitSensorStatic),
      0,
      1
    );
    const radiationStatic = Math.max(bhRadiation, this.orbitSensorStatic * 0.45);

    // Law 5: Relativistic Time Dilation & Doppler Shift ONLY at high speed or extreme gravity
    const currentSpeedWorld = this.shipVel.length();
    const currentSpeedAU = currentSpeedWorld * WORLD_TO_AU;
    const highSpeedRel = currentSpeedAU > 195;
    const pulsarRel = !this.insideBlackHole && pulsarDist < 125;
    const relativisticActive = this.insideBlackHole || inGravityZone || pulsarRel || highSpeedRel;

    const bhDilation = this.insideBlackHole
      ? 14.5
      : inGravityZone
      ? 1 + Math.pow((500 - Math.max(bhDistAU, 65)) / 145, 2.35)
      : pulsarRel
      ? 1 + Math.pow((125 - Math.max(pulsarDist, 18)) / 60, 1.8)
      : 1.0;
    const speedDilation = highSpeedRel ? 1 + Math.pow((currentSpeedAU - 195) / 145, 2) * 0.45 : 1.0;
    const timeDilationFactor = relativisticActive ? bhDilation * speedDilation : 1.0;

    let dopplerShift = 0;
    if (relativisticActive && !this.insideBlackHole && this.activeSector === "sector1") {
      _toBlackHole.copy(this.shipPos).negate().normalize();
      const radialSpeedNorm = THREE.MathUtils.clamp(this.shipVel.dot(_toBlackHole) / 68, -1, 1);
      const gravRedshift = bhDistAU < 320 ? (-(320 - bhDistAU) / 320) * 0.45 : 0;
      dopplerShift = THREE.MathUtils.clamp(radialSpeedNorm * 0.65 + gravRedshift, -1, 1);
    }

    this.shipClockSeconds += delta;
    this.universeClockSeconds += delta * timeDilationFactor;

    const bhLensing =
      this.activeSector !== "sector1"
        ? 0
        : this.insideBlackHole
        ? 0.35
        : bhDistAU < BLACK_HOLE_PHOTOSPHERE_AU
        ? THREE.MathUtils.clamp(
            (BLACK_HOLE_PHOTOSPHERE_AU - bhDistAU) /
              (BLACK_HOLE_PHOTOSPHERE_AU - BLACK_HOLE_HORIZON_AU),
            0,
            1
          )
        : 0;
    const lensingRatio = Math.max(bhLensing, wormholeLightRefraction * 0.45);

    // Cross Event Horizon into the Interior Dimension (only in Sector 1)
    if (
      this.activeSector === "sector1" &&
      !this.insideBlackHole &&
      !this.inWormholeTransit &&
      bhDistAU <= BLACK_HOLE_HORIZON_AU
    ) {
      this.enterEventHorizonState();
    }

    // First-Person Flight Controls (locked during active time-lapse cinematic, handed back at T+08:00:00)
    let turnInput = 0;
    let vertInput = 0;
    let thrustInput = 0;
    const cinematicLocked =
      this.inWormholeTransit ||
      (this.activeSector === "sector3" &&
        (this.ignisCinematicActive ||
          this.meteorFinaleStage === "swarm" ||
          this.meteorFinaleStage === "ended"));

    if (!cinematicLocked) {
      if (this.keys["ArrowUp"] || this.keys["KeyW"] || this.virtualControls.forward) thrustInput += 1;
      if (this.keys["ArrowDown"] || this.keys["KeyS"] || this.virtualControls.backward)
        thrustInput -= 0.7;
      if (this.keys["ArrowLeft"] || this.keys["KeyA"] || this.virtualControls.left) turnInput += 1;
      if (this.keys["ArrowRight"] || this.keys["KeyD"] || this.virtualControls.right) turnInput -= 1;
      if (this.keys["KeyQ"] || this.keys["PageUp"] || this.virtualControls.up) vertInput += 1;
      if (this.keys["KeyE"] || this.keys["PageDown"] || this.virtualControls.down) vertInput -= 1;
    }

    const isBoost =
      !cinematicLocked &&
      (this.keys["ShiftLeft"] || this.keys["ShiftRight"] || this.virtualControls.boost);
    const isBrake = !cinematicLocked && (this.keys["Space"] || this.virtualControls.brake);

    if (this.autopilotTargetId && !this.insideBlackHole && !this.inWormholeTransit) {
      const targetData = activeBodies.find((c) => c.id === this.autopilotTargetId);
      if (targetData) {
        const liveTarget = this.liveBodyPositions.get(targetData.id);
        if (liveTarget) {
          _targetVec.copy(liveTarget);
        } else {
          _targetVec.set(...targetData.position);
        }
        const stopDist =
          targetData.id === "gargantua"
            ? 14
            : targetData.isWormhole
            ? 16
            : targetData.radius + 24;
        const dist = this.shipPos.distanceTo(_targetVec);

        if (dist <= stopDist && targetData.id !== "gargantua" && !targetData.isWormhole) {
          this.autopilotTargetId = null;
          this.shipVel.multiplyScalar(0.18);
        } else {
          _targetVec.sub(this.shipPos).normalize();
          const desiredYaw = Math.atan2(-_targetVec.x, -_targetVec.z);
          let yawDiff = desiredYaw - this.shipYaw;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          this.shipYaw += yawDiff * Math.min(1, delta * 3.8);

          const desiredPitch = Math.asin(THREE.MathUtils.clamp(_targetVec.y, -0.88, 0.88));
          this.shipPitch = THREE.MathUtils.damp(this.shipPitch, desiredPitch, 4, delta);

          thrustInput = 1.45;
          turnInput = THREE.MathUtils.clamp(yawDiff * 1.4, -1, 1);
        }
      }
    } else if (!this.inWormholeTransit) {
      this.shipYaw += turnInput * delta * 1.65;
      this.shipPitch = THREE.MathUtils.clamp(
        this.shipPitch + vertInput * delta * 1.15,
        -0.95,
        0.95
      );
    }

    const targetRoll = turnInput * 0.14;
    this.shipRoll = THREE.MathUtils.damp(this.shipRoll, targetRoll, 6, delta);

    _euler.set(this.shipPitch, this.shipYaw, 0, "YXZ");
    _quatShip.setFromEuler(_euler);
    _forward.set(0, 0, -1).applyQuaternion(_quatShip).normalize();

    const enginePower = isBoost ? 76 : 44;
    let escapeAttemptStraining = false;
    let inevitablePullG = 0;

    if (!this.inWormholeTransit) {
      this.shipVel.addScaledVector(_forward, thrustInput * enginePower * delta);

      if (vertInput !== 0 && !this.autopilotTargetId && !this.insideBlackHole) {
        this.shipVel.y += vertInput * 20 * delta;
      }

      // Apply Law 1 Multi-Body Newtonian Gravity & Solar Wind Pressure
      if (!this.insideBlackHole && !this.autopilotTargetId) {
        this.shipVel.addScaledVector(_gravSum, delta);
      }

      // Phase 1 Inevitable Collapse Pull in Sector 1 (ship cannot escape shrinking gravity trap)
      if (this.activeSector === "sector1" && !this.insideBlackHole) {
        _toBlackHole.copy(this.shipPos).negate().normalize();
        const outwardFight = -_forward.dot(_toBlackHole) * Math.max(0, thrustInput);
        escapeAttemptStraining =
          this.collapseProgress > 0.1 && (outwardFight > 0.25 || (isBoost && outwardFight > -0.1));

        // Fighting the collapse drains extra energy & hastens orbital decay
        if (escapeAttemptStraining) {
          this.collapseProgress = Math.min(1, this.collapseProgress + delta * 0.025);
        }

        const inevitableAccel = 6 + Math.pow(this.collapseProgress, 1.25) * 92;
        inevitablePullG = Number((inevitableAccel * 0.35).toFixed(2));
        this.shipVel.addScaledVector(_toBlackHole, inevitableAccel * delta);
      }

      // Phase 3 White Hole One-Way Repulsion Barrier + Gravity-Well Orbital Capture/Drift in Sector 2
      if (this.activeSector === "sector2") {
        if (this.orbitEscapeCooldown > 0) this.orbitEscapeCooldown = Math.max(0, this.orbitEscapeCooldown - delta);
        if (this.orbitBreakoutTimer > 0) this.orbitBreakoutTimer = Math.max(0, this.orbitBreakoutTimer - delta);
        if (this.orbitShakeTimer > 0) this.orbitShakeTimer = Math.max(0, this.orbitShakeTimer - delta);

        // White Hole one-way ejection barrier
        _targetVec.set(...WHITE_HOLE_POSITION);
        const wDist = this.shipPos.distanceTo(_targetVec);
        if (wDist < 96 && wDist > 0.1) {
          _repelVec.subVectors(this.shipPos, _targetVec).normalize();
          const repelStrength = THREE.MathUtils.clamp((96 - wDist) / 96, 0, 1) * 140;
          this.shipVel.addScaledVector(_repelVec, repelStrength * delta);
        }

        // Check manual active escape input (forward/backward/boost/turn away)
        const manualThrustActive =
          Math.abs(thrustInput) > 0.15 || isBoost || Math.abs(vertInput) > 0.25;
        this.orbitSensorStatic = THREE.MathUtils.damp(this.orbitSensorStatic, 0, 4, delta);

        // Determine candidate SOI well if not currently cooling down
        let lockedBody = this.orbitLockBodyId
          ? SECTOR_2_BODIES.find((b) => b.id === this.orbitLockBodyId) ?? null
          : null;

        if (!lockedBody && this.orbitEscapeCooldown <= 0 && !this.autopilotTargetId) {
          let bestBody: CelestialBodyData | null = null;
          let bestRatio = Infinity;
          for (const body of SECTOR_2_BODIES) {
            const prof = getOrbitEscapeProfile(body);
            if (!prof) continue;
            const livePos = this.liveBodyPositions.get(body.id);
            if (!livePos) continue;
            const dist = this.shipPos.distanceTo(livePos);
            const passiveCapture = Math.abs(thrustInput) < 0.08 && !isBoost;
            const triggerRadius = passiveCapture ? prof.soiRadiusWorld : prof.soiRadiusWorld * 0.72;
            if (dist <= triggerRadius) {
              const ratio = dist / prof.soiRadiusWorld;
              if (ratio < bestRatio) {
                bestRatio = ratio;
                bestBody = body;
              }
            }
          }
          if (bestBody) {
            this.orbitLockBodyId = bestBody.id;
            lockedBody = bestBody;
            this.orbitHoldActive = false;
            const prof = getOrbitEscapeProfile(bestBody)!;
            if (this.orbitLastNotifiedId !== bestBody.id) {
              this.orbitLastNotifiedId = bestBody.id;
              this.callbacks.onOrbitLockChange?.(
                true,
                bestBody.name,
                prof.escapeThrustLabel,
                prof.escapeHint
              );
            }
          }
        }

        // Apply active Orbital Lock / Drift forces (non-permanent — player can thrust out!)
        if (lockedBody) {
          const prof = getOrbitEscapeProfile(lockedBody);
          const livePos = this.liveBodyPositions.get(lockedBody.id);
          if (prof && livePos) {
            _repelVec.subVectors(this.shipPos, livePos);
            const dist = _repelVec.length();
            if (dist > 0.1) _repelVec.divideScalar(dist);
            else _repelVec.set(1, 0, 0);

            // Compute escape vector heading (dual resultant for Binary Star!)
            if (prof.profileId === "binary_dual_vector") {
              const ang = elapsed * 0.45;
              const sAx = livePos.x + Math.cos(ang) * 14;
              const sAz = livePos.z + Math.sin(ang) * 14;
              const sBx = livePos.x - Math.cos(ang) * 14;
              const sBz = livePos.z - Math.sin(ang) * 14;
              _srcToShip.set(sAx - this.shipPos.x, livePos.y - this.shipPos.y, sAz - this.shipPos.z).normalize();
              _bodyDirTmp.set(sBx - this.shipPos.x, livePos.y - this.shipPos.y, sBz - this.shipPos.z).normalize();
              _srcToPlanet.copy(_srcToShip).add(_bodyDirTmp).negate().normalize();
              this.orbitEscapeAngleDeg = Math.round(
                ((THREE.MathUtils.radToDeg(Math.atan2(_srcToPlanet.x, _srcToPlanet.z)) % 360) + 360) % 360
              );
            } else {
              this.orbitEscapeAngleDeg = Math.round(
                ((THREE.MathUtils.radToDeg(Math.atan2(_repelVec.x, _repelVec.z)) % 360) + 360) % 360
              );
            }

            // Sensor static inside magnetar / binary / disk well
            this.orbitSensorStatic = Math.max(this.orbitSensorStatic, prof.sensorStaticBoost);

            // Check if player breaks free using manual thrust outward or passing outside SOI
            const outwardThrust = _forward.dot(_repelVec) * thrustInput;
            if (dist > prof.soiRadiusWorld * 1.08) {
              const exitedName = lockedBody.name;
              this.orbitLockBodyId = null;
              this.orbitHoldActive = false;
              this.orbitLastNotifiedId = null;
              this.orbitEscapeCooldown = 3.0;
              this.orbitEscapeAngleDeg = null;
              this.callbacks.onOrbitLockChange?.(false, exitedName, null, null);
            } else if (manualThrustActive && (isBoost || outwardThrust > 0.35)) {
              this.orbitHoldActive = false;
              // Extra disk drag / magnetar EM cost when actively fighting out
              if (prof.diskDragFactor > 0) {
                this.shipVel.multiplyScalar(1 - prof.diskDragFactor * delta * 2.2);
                this.orbitShakeTimer = Math.max(this.orbitShakeTimer, 0.25);
              }
              if (prof.profileId === "magnetar_em_grip") {
                this.batteryPct = Math.max(8, this.batteryPct - delta * 4.5);
                this.hullTempC = Math.min(1150, this.hullTempC + delta * 18);
              }
              // Break free cleanly once outward speed exceeds body's escape threshold
              const escapeSpeedNeed =
                prof.profileId === "easy_low_med"
                  ? 22
                  : prof.profileId === "disk_drag"
                  ? 32
                  : 36;
              if (this.shipVel.dot(_repelVec) > escapeSpeedNeed || dist > prof.soiRadiusWorld * 0.92) {
                const exitedName = lockedBody.name;
                this.orbitLockBodyId = null;
                this.orbitLastNotifiedId = null;
                this.orbitEscapeCooldown = 3.5;
                this.orbitBreakoutTimer = 0.85;
                this.callbacks.onOrbitLockChange?.(
                  false,
                  exitedName,
                  null,
                  prof.escapeHint
                );
              }
            } else {
              // Passive orbital drift: softly center ship onto the capture ring & sweep tangentially
              _perpVec.set(-_repelVec.z, 0, _repelVec.x).normalize();
              const radialErr = prof.orbitAltitudeWorld - dist;
              const pullAccel = THREE.MathUtils.clamp(radialErr * 1.4, -28, 28);
              this.shipVel.addScaledVector(_repelVec, pullAccel * delta);
              // Blend toward tangential orbital velocity
              const tangSpeed = this.shipVel.dot(_perpVec);
              const tangDelta = prof.orbitSpeedWorld - tangSpeed;
              this.shipVel.addScaledVector(_perpVec, tangDelta * delta * 2.1);
              // Gentle vertical leveling toward the orbital plane
              const yErr = livePos.y + 4 - this.shipPos.y;
              this.shipVel.y += THREE.MathUtils.clamp(yErr * 0.65, -10, 10) * delta;
            }
          }
        } else {
          this.orbitEscapeAngleDeg = null;
        }
      }

      // Sector 3 (Ignis-Alpha) Keplerian Gravity Capture & Orbital Riding
      if (
        this.activeSector === "sector3" &&
        !this.ignisCinematicActive &&
        !this.inWormholeTransit &&
        this.meteorFinaleStage !== "swarm" &&
        this.meteorFinaleStage !== "ended"
      ) {
        if (this.orbitEscapeCooldown > 0) this.orbitEscapeCooldown -= delta;
        if (this.orbitBreakoutTimer > 0) this.orbitBreakoutTimer -= delta;

        const manualThrustActive =
          Math.abs(thrustInput) > 0.15 || isBoost || Math.abs(vertInput) > 0.25;

        let lockedBody3 = this.orbitLockBodyId
          ? SECTOR_3_BODIES.find((b) => b.id === this.orbitLockBodyId) ?? null
          : null;

        if (!lockedBody3 && this.orbitEscapeCooldown <= 0 && !this.autopilotTargetId) {
          let best3: CelestialBodyData | null = null;
          let bestRatio = Infinity;
          for (const body of SECTOR_3_BODIES) {
            if (body.id === "s3_pyroxis" || body.id === "s3_ignis_alpha") continue;
            const soi = body.orbitSoiWorld ?? 0;
            if (soi <= 0) continue;
            const livePos = this.liveBodyPositions.get(body.id);
            if (!livePos) continue;
            const dist = this.shipPos.distanceTo(livePos);
            const passiveCapture = Math.abs(thrustInput) < 0.08 && !isBoost;
            const triggerRadius = passiveCapture ? soi : soi * 0.68;
            if (dist <= triggerRadius) {
              const ratio = dist / soi;
              if (ratio < bestRatio) {
                bestRatio = ratio;
                best3 = body;
              }
            }
          }
          if (best3) {
            this.orbitLockBodyId = best3.id;
            lockedBody3 = best3;
            const lp = this.liveBodyPositions.get(best3.id);
            if (lp) {
              this.prevLockedBodyWorldPos.copy(lp);
              this.hasPrevLockedBodyPos = true;
            }
            if (this.orbitLastNotifiedId !== best3.id) {
              this.orbitLastNotifiedId = best3.id;
              const auTxt = (best3.orbitRadiusAU ?? 0).toFixed(2);
              this.callbacks.onOrbitLockChange?.(
                true,
                best3.name,
                "Orta İtki (%45)",
                `Yörünge: ${best3.name} - ${auTxt} AU, Kararlı`
              );
            }
          }
        }

        if (lockedBody3) {
          const livePos = this.liveBodyPositions.get(lockedBody3.id);
          const soi = lockedBody3.orbitSoiWorld ?? 40;
          if (livePos) {
            // Carry ship along exact Keplerian delta around Ignis-Alpha!
            if (this.hasPrevLockedBodyPos) {
              _bodyPosTmp.subVectors(livePos, this.prevLockedBodyWorldPos);
              this.shipPos.add(_bodyPosTmp);
            }
            this.prevLockedBodyWorldPos.copy(livePos);
            this.hasPrevLockedBodyPos = true;

            _repelVec.subVectors(this.shipPos, livePos);
            const dist = _repelVec.length();
            if (dist > 0.1) _repelVec.divideScalar(dist);
            else _repelVec.set(1, 0, 0);

            const outwardThrust = _forward.dot(_repelVec) * thrustInput;
            if (dist > soi * 1.15 || (manualThrustActive && (isBoost || outwardThrust > 0.35))) {
              const exitedName = lockedBody3.name;
              this.orbitLockBodyId = null;
              this.hasPrevLockedBodyPos = false;
              this.orbitHoldActive = false;
              this.orbitLastNotifiedId = null;
              this.orbitEscapeCooldown = 3.2;
              this.callbacks.onOrbitLockChange?.(false, exitedName, null, null);
            } else {
              // Gentle local circular drift keeping ship locked cleanly beside the orbiting planet
              _perpVec.set(-_repelVec.z, 0, _repelVec.x).normalize();
              const desiredAlt = lockedBody3.radius + 18;
              const radialErr = desiredAlt - dist;
              this.shipVel.addScaledVector(_repelVec, THREE.MathUtils.clamp(radialErr * 1.1, -18, 18) * delta);
              const tangSpeed = this.shipVel.dot(_perpVec);
              this.shipVel.addScaledVector(_perpVec, (8 - tangSpeed) * delta * 1.8);
              const yErr = livePos.y + 4 - this.shipPos.y;
              this.shipVel.y += THREE.MathUtils.clamp(yErr * 0.5, -8, 8) * delta;
            }
          }
        } else {
          this.hasPrevLockedBodyPos = false;
        }
      }

      const drag = isBrake ? 0.84 : thrustInput === 0 ? 0.994 : 0.982;
      this.shipVel.multiplyScalar(Math.pow(drag, delta * 60));

      const maxSpeed = this.activeSector === "sector2" && this.shipVel.length() > 54 ? 78 : isBoost ? 74 : 52;
      if (this.shipVel.length() > maxSpeed) {
        this.shipVel.setLength(maxSpeed);
      }
    }

    // Detect Gravity Assist (Slingshot) & Orbital Capture / Collision Trajectory
    let orbitalCaptureWarning = false;
    if (!this.insideBlackHole && !this.inWormholeTransit && dominantBodyName && dominantDist < 120) {
      const liveDom = this.liveBodyPositions.get(dominantId);
      if (liveDom) {
        _bodyDirTmp.subVectors(liveDom, this.shipPos).normalize();
        const vInward = this.shipVel.dot(_bodyDirTmp);
        const vEsc = Math.sqrt((2 * dominantMassGM) / Math.max(dominantDist, dominantRadius + 4));
        const speedNow = this.shipVel.length();

        const warnRange = dominantId === "gargantua" ? 115 : Math.max(dominantRadius * 4.4, 46);
        if (
          dominantDist < warnRange &&
          speedNow < vEsc * 0.94 &&
          vInward > 1.4 &&
          thrustInput <= 0.1
        ) {
          orbitalCaptureWarning = true;
        }

        const tangentialSq = Math.max(0, speedNow * speedNow - vInward * vInward);
        if (
          dominantDist < Math.max(dominantRadius * 5.0, 58) &&
          speedNow > vEsc * 0.82 &&
          tangentialSq > 220 &&
          speedNow > this.prevSpeed + 0.02
        ) {
          this.gravityAssistTimer = 2.2;
        }
      }
    }
    this.prevSpeed = this.shipVel.length();
    if (this.gravityAssistTimer > 0) {
      this.gravityAssistTimer = Math.max(0, this.gravityAssistTimer - delta);
    }
    const gravityAssistActive = this.gravityAssistTimer > 0;

    if (!this.inWormholeTransit && this.meteorFinaleStage !== "ended") {
      this.shipPos.addScaledVector(this.shipVel, delta);
    }

    // Shrinking Inevitable Gravity Trap Boundary in Sector 1
    if (this.activeSector === "sector1" && !this.insideBlackHole && !this.inWormholeTransit) {
      const shrinkingBound = THREE.MathUtils.lerp(420, 15, Math.pow(this.collapseProgress, 1.3));
      const rNow = this.shipPos.length();
      if (rNow > shrinkingBound) {
        this.shipPos.setLength(shrinkingBound);
        _toBlackHole.copy(this.shipPos).negate().normalize();
        const outwardVel = -this.shipVel.dot(_toBlackHole);
        if (outwardVel > 0) {
          this.shipVel.addScaledVector(_toBlackHole, outwardVel * 1.15);
        }
      }
    }

    // Prevent landing on distant observation planets + Impenetrable White Hole Barrier in Sector 2
    if (!this.insideBlackHole && !this.inWormholeTransit) {
      for (const body of activeBodies) {
        if (
          body.category === "blackhole" ||
          body.category === "wormhole" ||
          (this.activeSector === "sector1" && this.swallowedIds.has(body.id))
        ) {
          continue;
        }
        const livePos = this.liveBodyPositions.get(body.id);
        if (livePos) {
          _repelVec.copy(livePos);
        } else {
          _repelVec.set(...body.position);
        }
        const minOrbit = body.isWhiteHole ? 36 : body.radius + 9;
        const dist = this.shipPos.distanceTo(_repelVec);
        if (dist < minOrbit && dist > 0.01) {
          _repelVec.subVectors(this.shipPos, _repelVec).normalize();
          if (livePos) {
            this.shipPos.copy(livePos).addScaledVector(_repelVec, minOrbit);
          } else {
            this.shipPos.set(...body.position).addScaledVector(_repelVec, minOrbit);
          }
          const inward = this.shipVel.dot(_repelVec);
          if (inward < 0) {
            this.shipVel.addScaledVector(_repelVec, -inward * 1.25 + (body.isWhiteHole ? 28 : 0));
          } else if (body.isWhiteHole) {
            this.shipVel.addScaledVector(_repelVec, 24);
          }
        }
      }
      const sectorBound = this.activeSector === "sector3" ? 760 : 460;
      if (this.shipPos.length() > sectorBound) {
        this.shipPos.setLength(sectorBound);
      }
    } else if (this.insideBlackHole) {
      if (this.shipPos.length() > 175) {
        this.shipPos.setLength(175);
      }
    }

    const transitEnv = this.inWormholeTransit
      ? Math.sin(THREE.MathUtils.clamp(this.wormholeTransitProgress, 0, 1) * Math.PI)
      : 0;
    const relW = this.relWarpProgress;
    const relBetaC = relW > 0.005 ? Number((0.994 * Math.pow(relW, 0.72)).toFixed(3)) : 0;
    const relGamma =
      relBetaC > 0 ? Number((1 / Math.sqrt(Math.max(0.0119, 1 - relBetaC * relBetaC))).toFixed(2)) : 1;
    const relAberrationDeg = Number((180 - relW * 97.5).toFixed(1));

    const speedNorm = this.shipVel.length() / 74;
    const targetFov = Math.max(
      42,
      68 + speedNorm * 14 + lensingRatio * 22 + transitEnv * 28 - relW * 24
    );
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, delta);
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.shipPos);
    if (this.orbitShakeTimer > 0.01 && this.meteorFinaleStage !== "ended") {
      const sAmt = Math.min(
        this.meteorFinaleStage === "swarm" ? 0.52 : 0.32,
        this.orbitShakeTimer * 0.42
      );
      this.camera.position.x += Math.sin(elapsed * 58) * sAmt;
      this.camera.position.y += Math.cos(elapsed * 64) * sAmt * 0.7;
    }
    if (relW > 0.25 && this.meteorFinaleStage !== "ended") {
      const rAmt = (relW - 0.25) * 0.09;
      this.camera.position.x += Math.sin(elapsed * 72) * rAmt;
      this.camera.position.y += Math.cos(elapsed * 68) * rAmt * 0.75;
    }
    _euler.set(this.shipPitch, this.shipYaw, this.shipRoll, "YXZ");
    this.camera.quaternion.setFromEuler(_euler);

    if (!this.insideBlackHole) {
      this.spaceEnv.skybox.position.copy(this.shipPos);
      this.spaceEnv.updateSky(
        this.shipPos,
        elapsed,
        lightSwallowRate,
        flareWave,
        this.activeSector === "sector1" ? 0 : 1
      );
      if (this.meteorFinaleStage !== "ended") {
        this.spaceEnv.updateDust(this.shipPos, this.shipVel, delta);
      }
    }

    this.cockpit.update(
      elapsed,
      delta,
      turnInput,
      vertInput,
      inGravityZone,
      this.insideBlackHole,
      this.interiorPrimaryHex,
      Math.max(tidalStress, transitEnv * 0.45, relW * 0.35),
      this.hullTempC
    );

    if (this.relativisticPass) {
      this.relativisticPass.uniforms.chromaticAmount.value =
        radiationStatic * 0.012 + lensingRatio * 0.018 + transitEnv * 0.032;
      this.relativisticPass.uniforms.warpAmount.value =
        lensingRatio * 0.7 + transitEnv * 0.85;
      this.relativisticPass.uniforms.dopplerShift.value =
        relW > 0.02 ? Math.max(dopplerShift, relW * 0.95) : dopplerShift;
      this.relativisticPass.uniforms.noiseAmount.value = Math.max(sensorNoise, transitEnv * 0.7);
      this.relativisticPass.uniforms.uRelWarp.value = relW;
      this.relativisticPass.uniforms.time.value = elapsed;
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (elapsed - this.lastHudEmit >= 0.066) {
      this.lastHudEmit = elapsed;
      this.emitTelemetry(
        bhDistAU,
        timeDilationFactor,
        lensingRatio,
        radiationStatic,
        inGravityZone,
        inPhotosphereZone,
        {
          gravityBodyName: dominantBodyName,
          gravityAccelG: Number((dominantAccel * 0.45).toFixed(2)),
          orbitalCaptureWarning,
          gravityAssistActive,
          tidalStress,
          hullIntegrity: Math.round(this.hullIntegrity),
          hullTempC: Math.round(this.hullTempC),
          inPlanetShadow,
          shadowPlanetName,
          solarPowerPct,
          batteryPct: Math.round(this.batteryPct),
          heatShieldActive,
          cryoRiskActive,
          radiationLevel,
          sensorNoise,
          magnetosphereBodyName,
          dopplerShift,
          relativisticActive,
          cosmicTimeScale: this.cosmicTimeScale,
          lightSwallowRate: Number(lightSwallowRate.toFixed(2)),
          accretionFlareLevel: Number(Math.min(flareWave, 1).toFixed(2)),
          capturedCount,
          activeSector: this.activeSector,
          collapseProgress: Number(this.collapseProgress.toFixed(2)),
          escapeAttemptStraining,
          inevitablePullG,
          spaghettificationPct,
          whiteHoleFlash: Number(this.whiteHoleFlash.toFixed(2)),
          whiteHoleDistanceAU,
          whiteHoleRepulsionActive,
          wormholeDistanceAU,
          wormholeSpacetimeCurvature: Number(wormholeSpacetimeCurvature.toFixed(2)),
          wormholeLightRefraction: Number(wormholeLightRefraction.toFixed(2)),
          wormholeOppositeSignals,
          nearWormhole,
          inWormholeTransit: this.inWormholeTransit,
          wormholeTransitProgress: Number(this.wormholeTransitProgress.toFixed(2)),
          energyMatterCoupling: this.energyMatterCoupling,
          formationSystems: this.getFormationSystemsSnapshot(),
          ...(() => {
            if (this.activeSector === "sector3") {
              const lockedBody3 = this.orbitLockBodyId
                ? SECTOR_3_BODIES.find((b) => b.id === this.orbitLockBodyId) ?? null
                : null;
              const auTxt = lockedBody3 ? (lockedBody3.orbitRadiusAU ?? 0).toFixed(2) : null;
              return {
                orbitLockState: (lockedBody3 ? "Kilitli" : "Serbest") as "Kilitli" | "Serbest",
                orbitLockBodyId: lockedBody3?.id ?? null,
                orbitLockBodyName: lockedBody3?.name ?? null,
                orbitEscapeProfileId: lockedBody3 ? ("easy_low_med" as OrbitEscapeProfileId) : null,
                orbitEscapeThrustLabel: lockedBody3 ? "Orta İtki (%45)" : "Gerekmiyor (Serbest)",
                orbitEscapeDifficultyScore: lockedBody3 ? 1.5 : 0,
                orbitEscapeAngleDeg: lockedBody3 ? this.orbitEscapeAngleDeg : null,
                orbitEscapeHint: lockedBody3
                  ? `Yörünge: ${lockedBody3.name} - ${auTxt} AU, Kararlı`
                  : null,
                orbitShakeActive: this.orbitShakeTimer > 0.04,
              };
            }
            const lockedBody =
              this.activeSector === "sector2" && this.orbitLockBodyId
                ? SECTOR_2_BODIES.find((b) => b.id === this.orbitLockBodyId) ?? null
                : null;
            const lockedProfile = lockedBody ? getOrbitEscapeProfile(lockedBody) : null;
            return {
              orbitLockState: (lockedBody ? "Kilitli" : "Serbest") as "Kilitli" | "Serbest",
              orbitLockBodyId: lockedBody?.id ?? null,
              orbitLockBodyName: lockedBody?.name ?? null,
              orbitEscapeProfileId: lockedProfile?.profileId ?? null,
              orbitEscapeThrustLabel: lockedProfile?.escapeThrustLabel ?? "Gerekmiyor (Serbest)",
              orbitEscapeDifficultyScore: lockedProfile?.escapeDifficultyScore ?? 0,
              orbitEscapeAngleDeg: lockedBody ? this.orbitEscapeAngleDeg : null,
              orbitEscapeHint: lockedProfile?.escapeHint ?? null,
              orbitShakeActive: this.orbitShakeTimer > 0.04,
            };
          })(),
          relWarpActive: yKeyHeld && !this.inWormholeTransit && this.activeSector !== "sector3",
          relWarpProgress: Number(relW.toFixed(3)),
          relWarpBetaC: relBetaC,
          relWarpGamma: relGamma,
          relWarpAberrationDeg: relAberrationDeg,
          ignisPhase: this.ignisPhase,
          ignisStage: getIgnisStageFromProgress(this.ignisProgress),
          ignisProgress: Number(this.ignisProgress.toFixed(3)),
          ignisTimeCode: formatIgnisTimeLapseClock(this.ignisProgress),
          ignisCinematicActive: this.ignisCinematicActive,
          meteorFinaleStage: this.meteorFinaleStage,
          meteorExploreRemainingSec: Math.max(
            0,
            METEOR_FINALE_EXPLORE_SECONDS - this.meteorExploreElapsed
          ),
          meteorFinaleProgress: Number(this.meteorFinaleProgress.toFixed(3)),
        }
      );
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private findNearestBody(): {
    data: CelestialBodyData;
    distanceAU: number;
    inRange: boolean;
  } | null {
    if (this.insideBlackHole || this.inWormholeTransit) return null;
    let best: CelestialBodyData | null = null;
    let bestDist = Infinity;

    for (const body of getBodiesForSector(this.activeSector)) {
      if (this.activeSector === "sector1" && this.swallowedIds.has(body.id)) continue;
      const livePos = this.liveBodyPositions.get(body.id);
      if (livePos) {
        _targetVec.copy(livePos);
      } else {
        _targetVec.set(...body.position);
      }
      const d = this.shipPos.distanceTo(_targetVec);
      if (d < bestDist) {
        bestDist = d;
        best = body;
      }
    }

    if (!best) return null;
    return {
      data: best,
      distanceAU: bestDist * WORLD_TO_AU,
      inRange: bestDist <= best.interactionRange,
    };
  }

  private emitTelemetry(
    bhDistAU: number,
    timeDilationFactor: number,
    lensingRatio: number,
    radiationStatic: number,
    inGravityZone: boolean,
    inPhotosphereZone: boolean,
    physics: {
      gravityBodyName: string | null;
      gravityAccelG: number;
      orbitalCaptureWarning: boolean;
      gravityAssistActive: boolean;
      tidalStress: number;
      hullIntegrity: number;
      hullTempC: number;
      inPlanetShadow: boolean;
      shadowPlanetName: string | null;
      solarPowerPct: number;
      batteryPct: number;
      heatShieldActive: boolean;
      cryoRiskActive: boolean;
      radiationLevel: number;
      sensorNoise: number;
      magnetosphereBodyName: string | null;
      dopplerShift: number;
      relativisticActive: boolean;
      cosmicTimeScale: number;
      lightSwallowRate: number;
      accretionFlareLevel: number;
      capturedCount: number;
      activeSector: SectorId;
      collapseProgress: number;
      escapeAttemptStraining: boolean;
      inevitablePullG: number;
      spaghettificationPct: number;
      whiteHoleFlash: number;
      whiteHoleDistanceAU: number;
      whiteHoleRepulsionActive: boolean;
      wormholeDistanceAU: number;
      wormholeSpacetimeCurvature: number;
      wormholeLightRefraction: number;
      wormholeOppositeSignals: string | null;
      nearWormhole: boolean;
      inWormholeTransit: boolean;
      wormholeTransitProgress: number;
      energyMatterCoupling: boolean;
      formationSystems: FormationSystemTelemetry[];
      orbitLockState: "Kilitli" | "Serbest";
      orbitLockBodyId: string | null;
      orbitLockBodyName: string | null;
      orbitEscapeProfileId: OrbitEscapeProfileId | null;
      orbitEscapeThrustLabel: string;
      orbitEscapeDifficultyScore: number;
      orbitEscapeAngleDeg: number | null;
      orbitEscapeHint: string | null;
      orbitShakeActive: boolean;
      relWarpActive: boolean;
      relWarpProgress: number;
      relWarpBetaC: number;
      relWarpGamma: number;
      relWarpAberrationDeg: number;
      ignisPhase: IgnisPhase;
      ignisStage: IgnisStage;
      ignisProgress: number;
      ignisTimeCode: string;
      ignisCinematicActive: boolean;
      meteorFinaleStage: MeteorFinaleStage;
      meteorExploreRemainingSec: number;
      meteorFinaleProgress: number;
    }
  ): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const nearest = this.findNearestBody();
    const activeBodies = getBodiesForSector(this.activeSector);
    const autopilotBody = this.autopilotTargetId
      ? activeBodies.find((b) => b.id === this.autopilotTargetId)
      : null;

    const screenLabels =
      this.inWormholeTransit
        ? []
        : this.activeSector === "sector3"
        ? this.ignisSystem.getLabelTargets(this.ignisProgress).map((item) => {
            _projVec.copy(item.pos);
            const distAU = this.shipPos.distanceTo(item.pos) * WORLD_TO_AU;
            _projVec.project(this.camera);

            const inFront = _projVec.z < 1 && _projVec.z > -1;
            const sx = ((_projVec.x + 1) / 2) * w;
            const sy = ((-_projVec.y + 1) / 2) * h;
            const onScreen = inFront && sx > 28 && sx < w - 28 && sy > 42 && sy < h - 42;

            return {
              id: item.id,
              name: item.name,
              x: sx,
              y: sy,
              distanceAU: Math.round(distAU),
              accentColor: item.accentColor,
              visible: onScreen,
            };
          })
        : this.insideBlackHole
      ? ([
          this.horizonPhenomena.starGroup.visible
            ? {
                id: "horizon_star",
                name: "Doğan Yıldız (Oluşum)",
                pos: this.horizonPhenomena.getStarWorldPos(_targetVec).clone(),
                yOffset: 10.5,
                accentColor: "#F59E0B",
              }
            : null,
          this.horizonPhenomena.rockGroup.visible
            ? {
                id: "horizon_rock",
                name: "Kanunla Oluşan Kaya Parçası",
                pos: this.horizonPhenomena.getRockWorldPos(_targetVec).clone(),
                yOffset: 6.2,
                accentColor: "#38BDF8",
              }
            : null,
        ]
          .filter((item): item is NonNullable<typeof item> => item !== null)
          .map((item) => {
            _projVec.copy(item.pos);
            _projVec.y += item.yOffset;
            const distAU = this.shipPos.distanceTo(_projVec) * WORLD_TO_AU;
            _projVec.project(this.camera);

            const inFront = _projVec.z < 1 && _projVec.z > -1;
            const sx = ((_projVec.x + 1) / 2) * w;
            const sy = ((-_projVec.y + 1) / 2) * h;
            const onScreen = inFront && sx > 36 && sx < w - 36 && sy > 54 && sy < h - 90;

            return {
              id: item.id,
              name: item.name,
              x: sx,
              y: sy,
              distanceAU: Math.round(distAU),
              accentColor: item.accentColor,
              visible: onScreen,
            };
          }))
      : activeBodies
          .filter((body) => !(this.activeSector === "sector1" && this.swallowedIds.has(body.id)))
          .map((body) => {
            const livePos = this.liveBodyPositions.get(body.id);
            if (livePos) {
              _projVec.copy(livePos);
            } else {
              _projVec.set(...body.position);
            }
            _projVec.y += body.radius + 3.5;
            const distAU = this.shipPos.distanceTo(_projVec) * WORLD_TO_AU;
            _projVec.project(this.camera);

            const inFront = _projVec.z < 1 && _projVec.z > -1;
            const sx = ((_projVec.x + 1) / 2) * w;
            const sy = ((-_projVec.y + 1) / 2) * h;
            const onScreen = inFront && sx > 36 && sx < w - 36 && sy > 54 && sy < h - 90;

            return {
              id: body.id,
              name: body.name,
              x: sx,
              y: sy,
              distanceAU: Math.round(distAU),
              accentColor: body.accentColor,
              visible: onScreen,
            };
          });

    const headingDeg = (((-THREE.MathUtils.radToDeg(this.shipYaw)) % 360) + 360) % 360;
    const livePositions: Record<string, [number, number, number]> = {};
    this.liveBodyPositions.forEach((v, id) => {
      livePositions[id] = [v.x, v.y, v.z];
    });
    const consumption = this.getPlanetConsumptionReport();

    this.callbacks.onTelemetry({
      x: Math.round(this.shipPos.x * WORLD_TO_AU),
      y: Math.round(this.shipPos.y * WORLD_TO_AU),
      z: Math.round(this.shipPos.z * WORLD_TO_AU),
      speedAU: Math.round(this.shipVel.length() * WORLD_TO_AU),
      blackHoleDistanceAU: Math.round(bhDistAU),
      timeDilationFactor,
      shipClockSeconds: this.shipClockSeconds,
      universeClockSeconds: this.universeClockSeconds,
      lensingRatio,
      radiationStatic,
      inGravityZone,
      inPhotosphereZone,
      insideBlackHole: this.insideBlackHole,
      nearestBody: nearest,
      lockedBodyId: this.lockedBodyId,
      autopilotActive: Boolean(this.autopilotTargetId),
      autopilotTargetName: autopilotBody?.name ?? null,
      headingDeg: Math.round(headingDeg),
      livePositions,
      tidalIntensities: { ...this.tidalIntensities },
      ...physics,
      ...consumption,
      screenLabels,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerup", this.onPointerUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.onPointerDown);
    dom.removeEventListener("dblclick", this.onDoubleClick);
    dom.removeEventListener("webglcontextlost", this.onContextLost);
    dom.removeEventListener("webglcontextrestored", this.onContextRestored);

    this.scene.traverse((obj) => {
      if (
        obj instanceof THREE.Mesh ||
        obj instanceof THREE.InstancedMesh ||
        obj instanceof THREE.Points ||
        obj instanceof THREE.LineSegments ||
        obj instanceof THREE.Sprite
      ) {
        if ("geometry" in obj && obj.geometry) obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          if ("map" in m && m.map instanceof THREE.Texture) m.map.dispose();
          if ("bumpMap" in m && m.bumpMap instanceof THREE.Texture) m.bumpMap.dispose();
          if ("roughnessMap" in m && m.roughnessMap instanceof THREE.Texture)
            m.roughnessMap.dispose();
          if ("emissiveMap" in m && m.emissiveMap instanceof THREE.Texture) m.emissiveMap.dispose();
          m.dispose();
        }
      }
    });

    this.meteorFinale?.dispose();
    this.ignisSystem?.dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
