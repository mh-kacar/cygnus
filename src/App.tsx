import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Menu,
  X,
} from "lucide-react";
import { DiscoveryLogModal } from "./components/DiscoveryLogModal";
import { HudMenuDrawer } from "./components/HudMenuDrawer";
import { PlanetInspectorDrawer } from "./components/PlanetInspectorDrawer";
import { SectorMapModal } from "./components/SectorMapModal";
import { BlackHoleCanon, ChatMessage, ShipAiDrawer } from "./components/ShipAiDrawer";
import {
  ALL_UNIVERSE_BODIES,
  CelestialBodyData,
  HORIZON_PHENOMENA_BODIES,
  SECTOR_3_BODIES,
  WORLD_TO_AU,
} from "./data/universeData";
import { TelemetrySnapshot, UniverseEngine } from "./three/universeEngine";
import { getIgnisStageShortLabel } from "./three/ignisSystemBuilder";
import { METEOR_FINALE_EXPLORE_SECONDS } from "./three/meteorFinaleBuilder";
import { MeteorFinaleOverlay } from "./components/MeteorFinaleOverlay";

const STORAGE_KEY = "cygnus_x_cockpit_state_v3";

const DEFAULT_BLACK_HOLE_CANON: BlackHoleCanon = {
  title: "Yıldız Doğumu ve Yoğunlaşma Kanunu",
  law: "Olay ufkunun içinde çöken hidrojen plazmasından yeni bir yıldız doğar; Termo-Kuantum Yoğunlaşma Kanunu gereği bu yıldızın yaydığı ağır elementler zaman bükümü altında soğuyup kristal damarlarla kenetlenerek katı bir kaya parçasına dönüşür.",
  primaryColor: "#F59E0B",
  secondaryColor: "#38BDF8",
  hasStarFormation: true,
  hasLawRock: true,
};

interface SavedState {
  observedIds: string[];
  blackHoleCanon: BlackHoleCanon | null;
}

const DEFAULT_STATE: SavedState = {
  observedIds: ["veriditas"],
  blackHoleCanon: DEFAULT_BLACK_HOLE_CANON,
};

function loadState(): SavedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    return {
      observedIds: Array.isArray(parsed.observedIds) ? parsed.observedIds : ["veriditas"],
      blackHoleCanon: parsed.blackHoleCanon ?? null,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

function nowTimeStr(): string {
  return new Date().toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  x: 480,
  y: 50,
  z: 210,
  speedAU: 0,
  blackHoleDistanceAU: 526,
  timeDilationFactor: 1.0,
  shipClockSeconds: 0,
  universeClockSeconds: 0,
  lensingRatio: 0,
  radiationStatic: 0,
  inGravityZone: false,
  inPhotosphereZone: false,
  insideBlackHole: false,
  nearestBody: null,
  lockedBodyId: "gargantua",
  autopilotActive: false,
  autopilotTargetName: null,
  headingDeg: 0,
  livePositions: {},
  tidalIntensities: {},
  gravityBodyName: null,
  gravityAccelG: 0,
  orbitalCaptureWarning: false,
  gravityAssistActive: false,
  tidalStress: 0,
  hullIntegrity: 100,
  hullTempC: 18,
  inPlanetShadow: false,
  shadowPlanetName: null,
  solarPowerPct: 82,
  batteryPct: 100,
  heatShieldActive: false,
  cryoRiskActive: false,
  radiationLevel: 0,
  sensorNoise: 0,
  magnetosphereBodyName: null,
  dopplerShift: 0,
  relativisticActive: false,
  cosmicTimeScale: 1,
  lightSwallowRate: 0.4,
  accretionFlareLevel: 0.18,
  capturedCount: 0,
  swallowedBodyIds: [],
  swallowedBodyNames: [],
  imminentBodyNames: [],
  driftingBodyNames: [],
  allPlanetsSwallowed: false,
  activeSector: "sector1",
  collapseProgress: 0,
  escapeAttemptStraining: false,
  inevitablePullG: 0,
  spaghettificationPct: 0,
  whiteHoleFlash: 0,
  whiteHoleDistanceAU: 999,
  whiteHoleRepulsionActive: false,
  wormholeDistanceAU: 309,
  wormholeSpacetimeCurvature: 0,
  wormholeLightRefraction: 0,
  wormholeOppositeSignals: null,
  nearWormhole: false,
  inWormholeTransit: false,
  wormholeTransitProgress: 0,
  energyMatterCoupling: true,
  formationSystems: [],
  orbitLockState: "Serbest",
  orbitLockBodyId: null,
  orbitLockBodyName: null,
  orbitEscapeProfileId: null,
  orbitEscapeThrustLabel: "Gerekmiyor (Serbest)",
  orbitEscapeDifficultyScore: 0,
  orbitEscapeAngleDeg: null,
  orbitEscapeHint: null,
  orbitShakeActive: false,
  relWarpActive: false,
  relWarpProgress: 0,
  relWarpBetaC: 0,
  relWarpGamma: 1,
  relWarpAberrationDeg: 180,
  ignisPhase: "collision",
  ignisStage: "contact",
  ignisProgress: 0,
  ignisTimeCode: "00:00:00",
  ignisCinematicActive: false,
  meteorFinaleStage: "idle",
  meteorExploreRemainingSec: METEOR_FINALE_EXPLORE_SECONDS,
  meteorFinaleProgress: 0,
  screenLabels: [],
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<UniverseEngine | null>(null);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [savedState, setSavedState] = useState<SavedState>(() => loadState());
  const [inspectedBodyId, setInspectedBodyId] = useState<string | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [touchPadOpen, setTouchPadOpen] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [swallowedAlertActive, setSwallowedAlertActive] = useState(false);
  const [displayRedAlert, setDisplayRedAlert] = useState<string | null>(null);
  const [emptyUniverseDraft, setEmptyUniverseDraft] = useState<string>(() => {
    try {
      return localStorage.getItem("cygnus_x_empty_universe_draft_v1") ?? "";
    } catch {
      return "";
    }
  });
  const [aiMessages, setAiMessages] = useState<ChatMessage[]>([
    {
      id: "init-1",
      role: "ai",
      locationLabel: "Faz 1 · Kaçınılmaz Çöküş Başlangıcı",
      text: "Konum: Cygnus-X Çöküş Sektörü (Veriditas Açığı).\nGargantua'nın devasa kütleçekim alanı saniye saniye daralıyor; sektördeki 8 ana gök cismi (Veriditas, Aethelgard, Vulcanis, Kryos-9, Oros, Solara, Pulsar-Vela ve Elysium) kaçınılmaz şekilde kara deliğe sarmal çizerek sürükleniyor. Motorları ne kadar zorlarsanız zorlayın, eninde sonunda olay ufkuna düşeceksiniz.",
      nextActions: [
        "Motorları tam güçte zorlayıp kaçmaya çalış",
        "Zamanı hızlandır",
        "Olay ufkuna dal",
      ],
      timestamp: nowTimeStr(),
    },
  ]);

  const blackHoleCanonRef = useRef(savedState.blackHoleCanon);
  useEffect(() => {
    blackHoleCanonRef.current = savedState.blackHoleCanon;
    if (savedState.blackHoleCanon) {
      engineRef.current?.setInteriorTheme(
        savedState.blackHoleCanon.primaryColor,
        savedState.blackHoleCanon.secondaryColor
      );
      engineRef.current?.setHorizonPhenomena(
        savedState.blackHoleCanon.hasStarFormation ?? true,
        savedState.blackHoleCanon.hasLawRock ?? true
      );
    } else {
      engineRef.current?.setHorizonPhenomena(false, false);
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedState));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedState]);

  useEffect(() => {
    if (!statusNotice) return;
    const t = window.setTimeout(() => setStatusNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [statusNotice]);

  useEffect(() => {
    if (!swallowedAlertActive) return;
    const t = window.setTimeout(() => setSwallowedAlertActive(false), 5000);
    return () => window.clearTimeout(t);
  }, [swallowedAlertActive]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "h" || e.key === "H") {
        setMenuOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleEnterEventHorizon = useCallback(() => {
    setAiOpen(true);
    setInspectedBodyId(null);
    setStatusNotice("Olay ufku aşıldı — Spagettileşme sınırından tekilliğin kalbine düşülüyor!");
    setAiMessages((prev) => [
      ...prev,
      {
        id: `horizon-${Date.now()}`,
        role: "ai",
        locationLabel: "Faz 2 · Olay Ufku İçi & Spagettileşme Sınırı",
        text: "Konum: Olay Ufku İçi — Spagettileşme Sınırı.\nKaçış artık imkânsızdı ve gemi olay ufkunu geçti. Zifiri karanlık ve gelgit gerilmesi arasında merkeze düşerken sensörler tekilliğin tam kalbinde beklenmedik bir anomali yakaladı: burası yok edici bir nokta değil, gizli bir SOLUCAN DELİĞİ!",
        nextActions: ["Tekillikteki solucan deliğine dal"],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleSingularityWormholeDiscovered = useCallback(() => {
    setAiOpen(true);
    setInspectedBodyId(null);
    setStatusNotice("Tekillikte GİZLİ SOLUCAN DELİĞİ açıldı! Tünel boyunca savruluyorsunuz...");
    setAiMessages((prev) => [
      ...prev,
      {
        id: `singularity-wh-${Date.now()}`,
        role: "ai",
        locationLabel: "Faz 2 · Gizli Solucan Deliği (Einstein-Rosen Köprüsü)",
        text: "Karanlığın ve spagettileşme sınırının tam merkezinde Gargantua'nın tekilliği açıldı — bu bir SOLUCAN DELİĞİ! Zamanın ve uzayın büküldüğü, ışık ve kuantum dalgalarının girdap oluşturduğu bu tünelde gemi kontrolsüz bir hızla savruluyor. Tünelin sonunda kör edici bir ışık ve enerji parlaması büyüyor!",
        nextActions: [],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleExitEventHorizon = useCallback(() => {
    setStatusNotice("Yeni çöküş döngüsü başlatıldı — Cygnus-X çöküş sektörüne dönüldü.");
    setAiMessages((prev) => [
      ...prev,
      {
        id: `exit-${Date.now()}`,
        role: "ai",
        locationLabel: "Faz 1 · Kaçınılmaz Çöküş Döngüsü",
        text: "Konum: Cygnus-X Çöküş Sektörü.\nYeni kozmik döngü başladı. 8 ana gök cismi ve geminiz yeniden Gargantua'nın daralan çekim alanına girdi.",
        nextActions: ["Motorları tam güçte zorlayıp kaçmaya çalış", "Zamanı hızlandır"],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleWormholeTransitStart = useCallback(() => {
    setInspectedBodyId(null);
    setStatusNotice(
      "Solucan deliği tünelinde kontrolsüz savrulma — Tünelin sonunda kör edici Ak Delik parlıyor!"
    );
  }, []);

  const handleWormholeTransitComplete = useCallback(() => {
    setAiOpen(true);
    setStatusNotice(
      "AK DELİK patlamasıyla yeni doğan evrene fırlatıldınız — Disk boşluğunda sıfırdan bir Protogezegen doğuyor!"
    );
    setAiMessages((prev) => [
      ...prev,
      {
        id: `wh-s2-${Date.now()}`,
        role: "ai",
        locationLabel: "Faz 3 · Ak Delik Çıkışı & Protogezegen Doğumu",
        text: "Konum: Yeni Doğan Evren — Aurelia Protoplaneter Diski Açığı.\nAk Delikten fırlayan devasa madde, toz ve ağır element şoku genç yıldızın çevresindeki gaz-toz diskini sıkıştırarak sıfırdan bir protogezegen doğumunu tetikledi! Diskteki oyulmuş boşluğun tam kalbinde akkor halinde bir magma okyanusu parlıyor; sarmal kollar diskten gaz ve toz çekerken binlerce gezegenimsi yüzeye çarpıyor.\n• Aşama 1: Çarpışma ve Yığılma (Mevcut Evre)\n• Kokpit Sensörleri: Yüzey ~2460°C · Kütle Çekimi 0.45 G · Disk Türbülansı %90 (Yoğun kızılötesi ışıma ve sürekli meteor bombardımanı).",
        nextActions: [
          "Gezegene daha yakın bir yörüngeye gir",
          "Yığılma diskindeki madde analizini başlat",
          "Zamanı ilerleterek soğuma evresini izle",
        ],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleOrbitProtoplanetClose = useCallback(() => {
    const proto = engineRef.current?.orbitProtoplanetClose();
    if (!proto) return;
    setInspectedBodyId("s2_protoplanetary");
    setAiOpen(true);
    setStatusNotice(
      `Protogezegen yakın gözlem yörüngesine girildi (${proto.stageLabel} · ${proto.surfaceTempC}°C).`
    );
    setAiMessages((prev) => [
      ...prev,
      {
        id: `proto-orbit-${Date.now()}`,
        role: "ai",
        locationLabel: `Yakın Yörünge · ${proto.stageLabel}`,
        text: `Gemi protogezegenin disk boşluğundaki yakın gözlem yörüngesine oturdu.\n• Sensör Verileri: Yüzey Sıcaklığı ${proto.surfaceTempC}°C | Kütle Çekimi ${proto.gravityG.toFixed(
          2
        )} G | Disk İçi Türbülans %${proto.diskTurbulencePct} (${proto.bombardmentLabel})\n• Durum: ${proto.sensorNote}`,
        nextActions: [
          "Yığılma diskindeki madde analizini başlat",
          "Zamanı ilerleterek soğuma evresini izle",
          "Saçılan enerjiyi oluşumlardan ayrı tut",
        ],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleAnalyzeAccretionDisk = useCallback(() => {
    const analysis = engineRef.current?.getProtoplanetDiskAnalysis();
    if (!analysis || !analysis.proto) return;
    const p = analysis.proto;
    setAiOpen(true);
    setStatusNotice(
      `Yığılma Diski Spektral Analizi: Silikat %${analysis.silicatePct} · Fe-Ni %${analysis.ironNickelPct} · Uçucu %${analysis.volatilesPct}`
    );
    setAiMessages((prev) => [
      ...prev,
      {
        id: `disk-scan-${Date.now()}`,
        role: "ai",
        locationLabel: `Disk Madde Analizi · ${p.stageLabel}`,
        text: `Yığılma diski ve sarmal akresyon kolları spektrometre ile tarandı:\n• Bileşim: %${analysis.silicatePct} Silikat Tozu, %${analysis.ironNickelPct} Demir-Nikel (Ak Delik ağır element katkısı ${
          analysis.coupled ? "AKTİF" : "AYRI"
        }), %${analysis.volatilesPct} Uçucu Gaz & Su Buharı.\n• Kokpit Sensörleri: Disk Türbülansı %${p.diskTurbulencePct} | Protogezegen Yüzey Isısı ${p.surfaceTempC}°C | Kütle Çekimi ${p.gravityG.toFixed(
          2
        )} G.\n• Gözlem: ${p.sensorNote}`,
        nextActions: [
          "Gezegene daha yakın bir yörüngeye gir",
          "Zamanı ilerleterek soğuma evresini izle",
          analysis.coupled
            ? "Saçılan enerjiyi oluşumlardan ayrı tut"
            : "Saçılan enerjiyi oluşumlara bağla",
        ],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleAdvanceFormationTime = useCallback(() => {
    const res = engineRef.current?.advanceFormationTime();
    if (!res) return;
    const heroProto = res.systems.find((s) => s.id === "s2_protoplanetary") ?? res.systems[0];
    const summaryLines = res.systems
      .map(
        (s) =>
          `• ${s.name}: ${s.stageLabel} (%${Math.round(s.progress * 100)}) | ${s.surfaceTempC}°C · ${s.gravityG.toFixed(
            2
          )} G · Türbülans %${s.diskTurbulencePct}\n  ${s.sensorNote}`
      )
      .join("\n");
    setStatusNotice(
      heroProto
        ? `${heroProto.stageLabel} · ${heroProto.surfaceTempC}°C · ${heroProto.gravityG.toFixed(2)} G`
        : `Oluşum zamanı ${res.cosmicTimeScale}x kademesine ilerletildi.`
    );
    setAiMessages((prev) => [
      ...prev,
      {
        id: `form-step-${Date.now()}`,
        role: "ai",
        locationLabel: `Protogezegen Evrimi (${res.cosmicTimeScale}x)`,
        text: `${summaryLines}`,
        nextActions:
          heroProto && heroProto.stageNumber < 4
            ? [
                "Zamanı ilerleterek soğuma evresini izle",
                "Gezegene daha yakın bir yörüngeye gir",
                "Yığılma diskindeki madde analizini başlat",
              ]
            : [
                "Gezegene daha yakın bir yörüngeye gir",
                "Yığılma diskindeki madde analizini başlat",
                res.coupled ? "Saçılan enerjiyi ayrı tut" : "Saçılan enerjiyi oluşumlara bağla",
              ],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  const handleToggleCoupling = useCallback(() => {
    const current = engineRef.current?.getEnergyMatterCoupling() ?? true;
    const next = !current;
    engineRef.current?.setEnergyMatterCoupling(next);
    setStatusNotice(
      next
        ? "Saçılan enerji ve madde oluşumlara BAĞLANDI — Ak Delik şok dalgaları protogezegeni besliyor."
        : "Saçılan enerji ve madde oluşumlardan AYRI TUTULDU — bağımsız arka plan alanı olarak akıyor."
    );
  }, []);

  const handleOrbitLockChange = useCallback(
    (
      locked: boolean,
      bodyName: string | null,
      escapeThrustLabel: string | null,
      escapeHint: string | null
    ) => {
      if (locked && bodyName) {
        const shortName = bodyName.split(" / ")[0];
        setStatusNotice(
          `Yörünge Kilitlenmesi: ${shortName} · Kaçış İtkisi: ${escapeThrustLabel ?? "Orta"}`
        );
        setAiMessages((prev) => [
          ...prev,
          {
            id: `orbit-lock-${Date.now()}`,
            role: "ai",
            locationLabel: `Yörünge Kilitli · ${shortName}`,
            text: `[Konum / Yörünge Durumu: Kilitli]\n[Çeken Cisim: ${bodyName}]\n[Kaçış İtki İhtiyacı: ${
              escapeThrustLabel ?? "Orta"
            }]\n${escapeHint ?? "İtki vererek veya sapan manevrasıyla kuyudan ayrılabilirsiniz."}`,
            nextActions: ["Yörüngede Kal", "İtki Verip Ayrıl", "Sapanla Yön Değiştir"],
            timestamp: nowTimeStr(),
          },
        ]);
      } else if (bodyName) {
        const shortName = bodyName.split(" / ")[0];
        setStatusNotice(
          escapeHint
            ? `${shortName} kuyusundan ayrılındı: ${escapeHint}`
            : `${shortName} kütleçekim kuyusundan ayrılındı — yörünge durumu Serbest.`
        );
      }
    },
    []
  );

  const handleStayInOrbit = useCallback(() => {
    const res = engineRef.current?.stayInCurrentOrbit();
    if (!res) return;
    if (res.locked && res.bodyName) {
      const shortName = res.bodyName.split(" / ")[0];
      setStatusNotice(`Yörüngede kalınıyor: ${shortName} · Kaçış: ${res.escapeThrustLabel}`);
      setAiMessages((prev) => [
        ...prev,
        {
          id: `orbit-stay-${Date.now()}`,
          role: "ai",
          locationLabel: `Yörünge Sabitleme · ${shortName}`,
          text: `[Konum / Yörünge Durumu: Kilitli]\n[Çeken Cisim: ${res.bodyName}]\n[Kaçış İtki İhtiyacı: ${res.escapeThrustLabel}]\nGemi teğetsel yörünge sürüklenmesine sabitlendi. ${res.escapeHint}`,
          nextActions: ["Yörüngede Kal", "İtki Verip Ayrıl", "Sapanla Yön Değiştir"],
          timestamp: nowTimeStr(),
        },
      ]);
    } else {
      setStatusNotice(res.escapeHint);
    }
  }, []);

  const handleOrbitEscapeAction = useCallback((mode: "thrust" | "slingshot") => {
    const res = engineRef.current?.executeOrbitEscape(mode);
    if (!res) return;
    const shortName = res.bodyName ? res.bodyName.split(" / ")[0] : "Kütleçekim Kuyusu";
    const costParts: string[] = [];
    if (res.batteryCostPct > 0) costParts.push(`-%${res.batteryCostPct} enerji`);
    if (res.heatCostC > 0) costParts.push(`+${res.heatCostC}°C ısı`);
    if (res.shakeTriggered) costParts.push("kısa disk sarsıntısı");
    const angleText =
      res.escapeAngleDeg !== null ? ` · Çıkış vektörü ${res.escapeAngleDeg}°` : "";
    const costText = costParts.length ? ` (${costParts.join(", ")})` : "";

    setStatusNotice(
      res.escaped
        ? `${mode === "slingshot" ? "Sapan çıkışı" : "Kaçış itkisi"} başarılı: ${shortName}${angleText}${costText}`
        : res.note
    );

    setAiMessages((prev) => [
      ...prev,
      {
        id: `orbit-esc-${Date.now()}`,
        role: "ai",
        locationLabel:
          mode === "slingshot" ? "Sapan Manevrası — Serbest" : "Kaçış İtkisi — Serbest",
        text: `[Konum / Yörünge Durumu: ${res.escaped ? "Serbest" : "Kilitli"}]\n[Çeken Cisim: ${
          res.escaped ? `Ayrılındı (${res.bodyName ?? "Kuyu"})` : res.bodyName ?? "Yok"
        }]\n[Kaçış İtki İhtiyacı: ${res.escaped ? "Gerekmiyor (Serbest)" : "Aktif İtki"}]\n${
          res.note
        }${angleText}${costText}`,
        nextActions: ["Yörüngede Kal", "İtki Verip Ayrıl", "Sapanla Yön Değiştir"],
        timestamp: nowTimeStr(),
      },
    ]);
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new UniverseEngine(mount, {
      onTelemetry: (snap) => {
        setTelemetry(snap);
        if (snap.nearestBody?.inRange) {
          const id = snap.nearestBody.data.id;
          setSavedState((prev) =>
            prev.observedIds.includes(id)
              ? prev
              : { ...prev, observedIds: [...prev.observedIds, id] }
          );
        }
      },
      onSelectBody: (bodyId) => {
        setInspectedBodyId(bodyId);
      },
      onEnterEventHorizon: handleEnterEventHorizon,
      onSingularityWormholeDiscovered: handleSingularityWormholeDiscovered,
      onExitEventHorizon: handleExitEventHorizon,
      onPlanetsSwallowed: (newlySwallowedNames, allSwallowed) => {
        if (allSwallowed) {
          setSwallowedAlertActive(true);
          setStatusNotice(
            "8 gök cisminin tamamı yutuldu! Çekim alanı artık geminizi doğrudan olay ufkuna sürüklüyor."
          );
          setAiMessages((prev) => [
            ...prev,
            {
              id: `all-swallowed-${Date.now()}`,
              role: "ai",
              locationLabel: "Faz 1 · Tüm Cisimler Yutuldu — Son Çekim",
              text: `Son yutulanlar: ${newlySwallowedNames.join(", ")}.\nSektördeki tüm 8 gök cismi yutuldu; geriye yalnızca Gargantua ve geminiz kaldı. Çekim alanı daralmaya devam ediyor — olay ufkuna düşüş artık kaçınılmaz!`,
              nextActions: ["Olay ufkuna dal", "Motorları tam güçte zorlayıp kaçmaya çalış"],
              timestamp: nowTimeStr(),
            },
          ]);
        } else if (newlySwallowedNames.length > 0) {
          setSwallowedAlertActive(true);
          setStatusNotice(`${newlySwallowedNames.join(", ")} olay ufkunda yutuldu! Çekim daralıyor.`);
          const snapReport = engineRef.current?.getPlanetConsumptionReport();
          const imminentText = snapReport?.imminentBodyNames.length
            ? snapReport.imminentBodyNames.join(", ")
            : "Yok";
          const remainText = snapReport?.driftingBodyNames.length
            ? snapReport.driftingBodyNames.join(", ")
            : "Yok";
          setAiMessages((prev) => [
            ...prev,
            {
              id: `swallowed-${Date.now()}`,
              role: "ai",
              locationLabel: "Kaçınılmaz Çöküş Güncellemesi",
              text: `Yutulan: ${newlySwallowedNames.join(", ")}.\n• Toplam Yutulanlar: ${snapReport?.swallowedBodyNames.join(", ") || newlySwallowedNames.join(", ")}\n• Yutulmak Üzere: ${imminentText}\n• Sürüklenen Kalanlar: ${remainText}`,
              nextActions: ["Zamanı hızlandır", "Olay ufkuna dal"],
              timestamp: nowTimeStr(),
            },
          ]);
        }
      },
      onWormholeTransitStart: handleWormholeTransitStart,
      onWormholeTransitComplete: handleWormholeTransitComplete,
      onEmptyVoidEntered: () => {
        setInspectedBodyId(null);
        setMapOpen(false);
        setStatusNotice("T+00:00:00 — Terra-Infernus & Pyroxis çarpışması başladı (Otomatik Kayıt).");
        setAiMessages((prev) => [
          ...prev,
          {
            id: `ignis-enter-${Date.now()}`,
            role: "ai",
            locationLabel: "Faz 1 · T+00:00:00 — Temas ve Şok Dalgası",
            text: "Ön camda kör edici parlama: Terra-Infernus ile ~1/3 kütledeki Pyroxis çarpışıyor! Şok dalgası kabuğu yırtarken sinematik zaman atlamalı kayıt otomatik olarak ilerliyor.",
            nextActions: [],
            timestamp: nowTimeStr(),
          },
        ]);
      },
      onIgnisStageChange: (stage, timeCode, completed) => {
        if (stage === "shatter") {
          setStatusNotice(`T+${timeCode} — Pyroxis kabuğu yırttı; Pyroluna kütlesi kopup fırlatılıyor.`);
          setAiMessages((prev) => [
            ...prev,
            {
              id: `ignis-shatter-${Date.now()}`,
              role: "ai",
              locationLabel: `Faz 2 · T+${timeCode} — Parçalanma ve Kabuk Kopması`,
              text: "Pyroxis'in enerjisi Terra-Infernus'un kabuğunu yırtıyor! Erimiş kaya ve silikat püskürmesiyle birlikte büyük bir magma parçası (Pyroluna) doğrudan ana gövdenin erimiş kabuğundan kopup uzaya fırlatılıyor.",
              nextActions: [],
              timestamp: nowTimeStr(),
            },
          ]);
        } else if (stage === "accretion") {
          setStatusNotice(`T+${timeCode} — Yığılma sürerken kopan Pyroluna yörüngeye savruluyor.`);
          setAiMessages((prev) => [
            ...prev,
            {
              id: `ignis-acc-${Date.now()}`,
              role: "ai",
              locationLabel: `Faz 3 · T+${timeCode} — Yığılma ve Enkaz Halkası`,
              text: "İki gezegenin kalıntıları kor halinde tek bir kütleye dönüşüyor; ekvator düzleminde geniş bir enkaz halkası oluşurken, doğrudan kabuktan kopan Pyroluna magma bağı eşliğinde dış yörüngeye savruluyor.",
              nextActions: [],
              timestamp: nowTimeStr(),
            },
          ]);
        } else if (stage === "merged" && completed) {
          setStatusNotice("T+08:00:00 — Kayıt tamamlandı. Pyro-Terra & Pyroluna kontrolü devredildi.");
          setAiMessages((prev) => [
            ...prev,
            {
              id: `ignis-merged-${Date.now()}`,
              role: "ai",
              locationLabel: "Faz 4 · T+08:00:00 — Pyro-Terra ve Pyroluna Kararlı Yörüngede",
              text: "Birleşme tamamlandı: Merkezde lav nehirli ve soğuyan bazalt kabuklu PYRO-TERRA küreselleşti; çarpışma sırasında doğrudan erimiş kabuğundan kopup fırlatılan PYROLUNA ise Pyro-Terra çevresinde kararlı yörüngeye oturdu. Kontrol artık sizde!",
              nextActions: ["Pyroluna uydusunu incele", "Enkaz halkasını analiz et", "Çarpışma evresini göster"],
              timestamp: nowTimeStr(),
            },
          ]);
        }
      },
      onOrbitLockChange: handleOrbitLockChange,
      onMeteorFinaleStageChange: (stage) => {
        if (stage === "warning") {
          setMenuOpen(false);
          setMapOpen(false);
          setInspectedBodyId(null);
          setStatusNotice("Kütleçekim kararsızlığı — meteor kilitlenmesi tespit edildi!");
        } else if (stage === "swarm") {
          setMenuOpen(false);
          setMapOpen(false);
          setAiOpen(false);
          setLogOpen(false);
          setInspectedBodyId(null);
          setTouchPadOpen(false);
        } else if (stage === "ended") {
          setMenuOpen(false);
          setMapOpen(false);
          setAiOpen(false);
          setLogOpen(false);
          setInspectedBodyId(null);
          setTouchPadOpen(false);
        }
      },
      onWebGLContextError: (lost) => setWebglLost(lost),
    });

    engineRef.current = engine;
    if (blackHoleCanonRef.current) {
      engine.setInteriorTheme(
        blackHoleCanonRef.current.primaryColor,
        blackHoleCanonRef.current.secondaryColor
      );
      engine.setHorizonPhenomena(
        blackHoleCanonRef.current.hasStarFormation ?? true,
        blackHoleCanonRef.current.hasLawRock ?? true
      );
    } else {
      engine.setHorizonPhenomena(false, false);
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [
    handleEnterEventHorizon,
    handleSingularityWormholeDiscovered,
    handleExitEventHorizon,
    handleWormholeTransitStart,
    handleWormholeTransitComplete,
    handleOrbitLockChange,
  ]);

  const currentLocationLabel = useMemo(() => {
    if (telemetry.inWormholeTransit) {
      return "Gizli Solucan Deliği Tüneli — Ak Deliğe Savrulma";
    }
    if (telemetry.activeSector === "sector3") {
      return telemetry.ignisPhase === "merged"
        ? "Ignis-Alpha — Birleşme Evresi (Pyro-Terra & Pyroluna)"
        : "Ignis-Alpha — Çarpışma Evresi (Infernus & Pyroxis)";
    }
    if (telemetry.activeSector === "sector2") {
      if (telemetry.whiteHoleRepulsionActive) {
        return "Ak Delik Püskürtme Bariyeri (Geri Giriş İmkânsız)";
      }
      if (telemetry.nearestBody?.inRange) {
        return `Yeni Doğan Evren — ${telemetry.nearestBody.data.name.split(" / ")[0]} Yakını`;
      }
      return "Yeni Doğan Evren — Ak Delik Ötesi";
    }
    if (telemetry.insideBlackHole) {
      return "Olay Ufku İçi — Tekillik & Spagettileşme Sınırı";
    }
    if (telemetry.inPhotosphereZone) return "Olay Ufku Sınırı — Kaçınılmaz Çöküş";
    if (telemetry.inGravityZone) return "Daralan Çekim Tuzağı — Gargantua Yaklaşımı";
    return "Faz 1 · Kaçınılmaz Çöküş Sektörü";
  }, [
    telemetry.inWormholeTransit,
    telemetry.activeSector,
    telemetry.ignisPhase,
    telemetry.whiteHoleRepulsionActive,
    telemetry.nearestBody,
    telemetry.insideBlackHole,
    telemetry.inPhotosphereZone,
    telemetry.inGravityZone,
  ]);

  const compactStatusLabel = useMemo(() => {
    if (telemetry.inWormholeTransit) return "Solucan Deliği";
    if (telemetry.activeSector === "sector3") {
      if (telemetry.orbitLockState === "Kilitli" && telemetry.orbitLockBodyId) {
        const b3 = SECTOR_3_BODIES.find((b) => b.id === telemetry.orbitLockBodyId);
        const shortName = (b3?.name ?? telemetry.orbitLockBodyName ?? "Cisim")
          .replace(/^YENİ YILDIZ:\s*/i, "")
          .split(" / ")[0]
          .split(" ")
          .map((w) =>
            w
              .split("-")
              .map((p) => (p ? p.charAt(0).toLocaleUpperCase("tr-TR") + p.slice(1).toLocaleLowerCase("tr-TR") : p))
              .join("-")
          )
          .join(" ");
        if (b3 && b3.orbitRadiusAU !== undefined && b3.orbitRadiusAU > 0) {
          return `Yörünge: ${shortName} - ${b3.orbitRadiusAU.toFixed(2)} AU, ${b3.orbitStatusLabel ?? "Kararlı"}`;
        }
        return `Yörünge: ${shortName} - Merkez`;
      }
      if (telemetry.ignisCinematicActive) {
        return `T+${telemetry.ignisTimeCode}`;
      }
      if (telemetry.ignisPhase === "merged" && telemetry.meteorFinaleStage === "idle") {
        const sec = Math.max(0, Math.ceil(telemetry.meteorExploreRemainingSec));
        const mm = String(Math.floor(sec / 60)).padStart(2, "0");
        const ss = String(sec % 60).padStart(2, "0");
        return `Ignis-Alpha · ${mm}:${ss}`;
      }
      return telemetry.ignisPhase === "merged"
        ? "Ignis-Alpha · Kepler Kararlı"
        : "Ignis-Alpha - Çarpışma";
    }
    if (telemetry.insideBlackHole) return "Olay Ufku İçi";
    if (telemetry.activeSector === "sector2") {
      if (telemetry.whiteHoleRepulsionActive) return "Ak Delik - İtme";
      if (telemetry.orbitLockState === "Kilitli" && telemetry.orbitLockBodyId) {
        const shortLabels: Record<string, string> = {
          s2_magnetar: "Pulsar - Kilitli",
          s2_binary: "İkili Yıldız - Kilitli",
          s2_protoplanetary: "Protogezegen - Kilitli",
          s2_rogue: "Yetim - Kilitli",
          s2_superearth: "Süper Dünya - Kilitli",
          s2_nursery: "Bulut - Kilitli",
        };
        return shortLabels[telemetry.orbitLockBodyId] ?? "Yörünge - Kilitli";
      }
      return "Yeni Evren - Serbest";
    }
    if (telemetry.allPlanetsSwallowed) return "Yutulma Tamam";
    if (telemetry.inPhotosphereZone) return "Olay Ufku";
    if (telemetry.inGravityZone) return "Çekim Tuzağı";
    return "Cygnus-X - Serbest";
  }, [
    telemetry.inWormholeTransit,
    telemetry.insideBlackHole,
    telemetry.activeSector,
    telemetry.ignisPhase,
    telemetry.ignisCinematicActive,
    telemetry.ignisTimeCode,
    telemetry.meteorFinaleStage,
    telemetry.meteorExploreRemainingSec,
    telemetry.whiteHoleRepulsionActive,
    telemetry.orbitLockState,
    telemetry.orbitLockBodyId,
    telemetry.allPlanetsSwallowed,
    telemetry.inPhotosphereZone,
    telemetry.inGravityZone,
  ]);

  const topRedAlertText = useMemo(() => {
    if (telemetry.relWarpActive && telemetry.relWarpProgress > 0.02) {
      return "UYARI: Y TUŞU AKTİF — RELATİVİSTİK GEÇİŞ";
    }

    if (telemetry.inWormholeTransit) {
      return telemetry.wormholeTransitProgress > 0.66
        ? "UYARI: AK DELİK ENERJİ PÜSKÜRMESİ"
        : "TEHLİKE: SOLUCAN DELİĞİ TÜNELİ";
    }

    if (telemetry.activeSector === "sector3") {
      if (telemetry.meteorFinaleStage === "warning") {
        return "UYARI: KÜTLEÇEKİM KARARSIZLIĞI — METEOR KİLİTLENMESİ";
      }
      if (telemetry.meteorFinaleStage === "swarm") {
        return "YAKIN ÇARPIŞMA TEHLİKESİ / IMPACT IMMINENT — ZIRH İHLALİ";
      }
      if (telemetry.meteorFinaleStage === "ended") {
        return null;
      }
      if (telemetry.ignisCinematicActive) {
        return "SİNEMATİK KAYIT: GEZEGENSEL ÇARPIŞMA VE KÜTLEÇEKİMSEL BİRLEŞME";
      }
      if (telemetry.orbitLockState === "Kilitli" && telemetry.orbitLockBodyId) {
        const b3 = SECTOR_3_BODIES.find((b) => b.id === telemetry.orbitLockBodyId);
        const shortName = (b3?.name ?? telemetry.orbitLockBodyName ?? "CİSİM")
          .replace(/^YENİ YILDIZ:\s*/i, "")
          .split(" / ")[0]
          .trim()
          .toLocaleUpperCase("tr-TR");
        if (b3 && b3.orbitRadiusAU !== undefined && b3.orbitRadiusAU > 0) {
          return `DİKKAT: ${shortName} YÖRÜNGESİNE KİLİTLENDİ (${b3.orbitRadiusAU.toFixed(2)} AU)`;
        }
        return `DİKKAT: ${shortName} YÖRÜNGESİNE KİLİTLENDİ`;
      }
      if (telemetry.nearestBody && telemetry.nearestBody.distanceAU < 480) {
        return "DİKKAT: YOĞUN ENKAZ HALKASI / AKRESYON DİSKİ";
      }
      return null;
    }

    if (telemetry.activeSector === "sector2") {
      if (telemetry.whiteHoleRepulsionActive) {
        return "UYARI: AK DELİK ENERJİ PÜSKÜRMESİ";
      }

      const nearProtoDanger =
        telemetry.nearestBody?.inRange &&
        telemetry.nearestBody.data.id === "s2_protoplanetary" &&
        (telemetry.formationSystems?.find((s) => s.id === "s2_protoplanetary")
          ?.diskTurbulencePct ?? 0) >= 45;

      if (
        telemetry.magnetosphereBodyName ||
        telemetry.orbitShakeActive ||
        telemetry.sensorNoise > 0.35 ||
        (telemetry.orbitEscapeProfileId === "magnetar_em_grip" &&
          telemetry.orbitLockState === "Kilitli") ||
        (telemetry.orbitEscapeProfileId === "disk_drag" &&
          telemetry.orbitLockState === "Kilitli") ||
        nearProtoDanger
      ) {
        return "KRİTİK: YOĞUN MANYETİK ALAN / ENKAZ TEHLİKESİ";
      }

      if (telemetry.orbitLockState === "Kilitli" && telemetry.orbitLockBodyName) {
        const shortName = telemetry.orbitLockBodyName
          .split(" / ")[0]
          .replace(/\s*\(.*?\)\s*/g, "")
          .trim()
          .toLocaleUpperCase("tr-TR");
        return `DİKKAT: ${shortName} YÖRÜNGESİNE KİLİTLENDİ`;
      }

      return null;
    }

    if (
      swallowedAlertActive ||
      telemetry.imminentBodyNames.length > 0 ||
      telemetry.escapeAttemptStraining ||
      telemetry.allPlanetsSwallowed
    ) {
      return "KRİTİK: GEZEGEN YUTULUYOR — KAÇIŞ HIZI YETERSİZ";
    }

    if (
      telemetry.insideBlackHole ||
      telemetry.inPhotosphereZone ||
      telemetry.inGravityZone ||
      telemetry.collapseProgress > 0.25
    ) {
      return "ALARM: OLAY UFKU ÇEKİMİ — YÖRÜNGE DARALIYOR";
    }

    return null;
  }, [
    telemetry.relWarpActive,
    telemetry.relWarpProgress,
    telemetry.inWormholeTransit,
    telemetry.wormholeTransitProgress,
    telemetry.activeSector,
    telemetry.ignisPhase,
    telemetry.ignisCinematicActive,
    telemetry.meteorFinaleStage,
    telemetry.whiteHoleRepulsionActive,
    telemetry.nearestBody,
    telemetry.formationSystems,
    telemetry.magnetosphereBodyName,
    telemetry.orbitShakeActive,
    telemetry.sensorNoise,
    telemetry.orbitEscapeProfileId,
    telemetry.orbitLockState,
    telemetry.orbitLockBodyName,
    telemetry.imminentBodyNames.length,
    telemetry.escapeAttemptStraining,
    telemetry.allPlanetsSwallowed,
    telemetry.insideBlackHole,
    telemetry.inPhotosphereZone,
    telemetry.inGravityZone,
    telemetry.collapseProgress,
    swallowedAlertActive,
  ]);

  useEffect(() => {
    if (topRedAlertText) {
      setDisplayRedAlert(topRedAlertText);
      return;
    }
    const t = window.setTimeout(() => setDisplayRedAlert(null), 500);
    return () => window.clearTimeout(t);
  }, [topRedAlertText]);

  const handleAccelerateSector1 = useCallback(() => {
    const resAcc = engineRef.current?.accelerateAndFastForward();
    if (!resAcc) return;
    if (resAcc.allPlanetsSwallowed) {
      setStatusNotice("Tüm gezegenler yutuldu.");
      setAiMessages((prev) => [
        ...prev,
        {
          id: `ff-all-${Date.now()}`,
          role: "ai",
          locationLabel: "Boşalan Sektör · Yalnızca Gargantua",
          text: `${
            resAcc.newlySwallowedNames.length
              ? `Son yutulanlar: ${resAcc.newlySwallowedNames.join(", ")}.\n`
              : ""
          }Sektörde tüm gezegenler yutuldu, geriye yalnızca çekim merkezi ve gemin kaldı.`,
          nextActions: ["Olay ufkuna gir", "Yörüngeleri sıfırla"],
          timestamp: nowTimeStr(),
        },
      ]);
    } else {
      const swallowedStr = resAcc.swallowedBodyNames.length
        ? resAcc.swallowedBodyNames.join(", ")
        : "Henüz yok";
      const imminentStr = resAcc.imminentBodyNames.length
        ? resAcc.imminentBodyNames.join(", ")
        : "Yok";
      const remainStr = resAcc.driftingBodyNames.length
        ? resAcc.driftingBodyNames.join(", ")
        : "Yok";
      setStatusNotice(
        resAcc.newlySwallowedNames.length
          ? `${resAcc.cosmicTimeScale}x · ${resAcc.newlySwallowedNames.join(", ")} yutuldu`
          : `${resAcc.cosmicTimeScale}x · Yörüngeler daraldı`
      );
      setAiMessages((prev) => [
        ...prev,
        {
          id: `ff-step-${Date.now()}`,
          role: "ai",
          locationLabel: `Hızlandırılmış Akım (${resAcc.cosmicTimeScale}x)`,
          text: `Zincirleme Çekim Raporu:\n• Yutulanlar: ${swallowedStr}\n• Yutulmak Üzere (Gelgit Bozulması): ${imminentStr}\n• Yörüngede Sürüklenen Kalanlar: ${remainStr}`,
          nextActions: ["Zamanı hızlandır", "Kara deliğe yaklaş"],
          timestamp: nowTimeStr(),
        },
      ]);
    }
  }, []);

  const handleAutopilot = (bodyId: string) => {
    engineRef.current?.lockAndAutopilot(bodyId);
    const target = ALL_UNIVERSE_BODIES.find((b) => b.id === bodyId);
    if (target) {
      setStatusNotice(
        target.isWormhole
          ? `${target.name} uzay-zaman geçiş kapısına yaklaşım rotası başlatıldı.`
          : target.id === "gargantua"
          ? "Gargantua / Cygnus X-Prime merkezine yaklaşım rotası başlatıldı."
          : `${target.name} uzak gözlem noktasına rota kilitlendi.`
      );
    }
  };

  const handleObserveBody = async (body: CelestialBodyData) => {
    if (isScanning) return;
    setIsScanning(true);

    setSavedState((prev) => ({
      ...prev,
      observedIds: prev.observedIds.includes(body.id)
        ? prev.observedIds
        : [...prev.observedIds, body.id],
    }));

    try {
      const res = await fetch("/api/ai/scan-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyName: body.name,
          bodyCategory: body.subtitle,
          blackHoleDistanceAU: telemetry.blackHoleDistanceAU,
          timeDilationFactor: telemetry.timeDilationFactor,
          observationSummary: body.observationSummary,
          activeSector: telemetry.activeSector,
          isWormhole: Boolean(body.isWormhole),
          energyMatterCoupling: telemetry.energyMatterCoupling,
          formationStageLabel:
            telemetry.formationSystems?.find((f) => f.id === body.id)?.stageLabel ?? null,
        }),
      });

      const data = (await res.json()) as { report?: string; error?: string };
      if (!res.ok) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "error",
            text: data.error || "Uzak sensör raporu alınamadı.",
            timestamp: nowTimeStr(),
          },
        ]);
      } else if (data.report) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `obs-${Date.now()}`,
            role: "ai",
            locationLabel: `Uzak Gözlem · ${body.name}`,
            text: data.report!,
            nextActions: ["Kara deliğe yaklaş", "Olay ufkuna gir"],
            timestamp: nowTimeStr(),
          },
        ]);
        setAiOpen(true);
      }
    } catch {
      setStatusNotice(`${body.name}: ${body.observationSummary}`);
    } finally {
      setIsScanning(false);
    }
  };

  const handleCaptainChat = async (message: string) => {
    setAiMessages((prev) => [
      ...prev,
      {
        id: `cap-${Date.now()}`,
        role: "captain",
        text: message,
        timestamp: nowTimeStr(),
      },
    ]);
    setAiLoading(true);

    const normalizedMsg = message
      .toLocaleLowerCase("tr-TR")
      .replace(/ı/g, "i")
      .replace(/ş/g, "s")
      .replace(/ğ/g, "g")
      .replace(/ü/g, "u")
      .replace(/ö/g, "o")
      .replace(/ç/g, "c");

    let alreadyAccelerated = false;
    let effectiveTimeScale = telemetry.cosmicTimeScale;
    let effectiveCaptured = telemetry.capturedCount;
    let effectiveSwallowedNames = telemetry.swallowedBodyNames;
    let effectiveImminentNames = telemetry.imminentBodyNames;
    let effectiveDriftingNames = telemetry.driftingBodyNames;
    let effectiveAllSwallowed = telemetry.allPlanetsSwallowed;
    let newlySwallowedNames: string[] = [];

    let effectiveFormationSystems = telemetry.formationSystems;
    let effectiveCoupling = telemetry.energyMatterCoupling;
    let sector2TimeAdvanced = false;
    let couplingToggledFromChat = false;
    let orbitActionFromChat = false;

    if (telemetry.activeSector === "sector2") {
      if (
        normalizedMsg.includes("baglama") ||
        normalizedMsg.includes("ayri tut") ||
        normalizedMsg.includes("ayir") ||
        normalizedMsg.includes("arka plan")
      ) {
        engineRef.current?.setEnergyMatterCoupling(false);
        effectiveCoupling = false;
        couplingToggledFromChat = true;
        effectiveFormationSystems =
          engineRef.current?.getFormationSystemsSnapshot() ?? effectiveFormationSystems;
        setStatusNotice(
          "Saçılan enerji ve madde oluşumlardan AYRI TUTULDU — bağımsız arka plan alanı olarak akıyor."
        );
      } else if (
        normalizedMsg.includes("bagla") ||
        normalizedMsg.includes("tetiklesin") ||
        normalizedMsg.includes("tetikle") ||
        normalizedMsg.includes("beslesin")
      ) {
        engineRef.current?.setEnergyMatterCoupling(true);
        effectiveCoupling = true;
        couplingToggledFromChat = true;
        effectiveFormationSystems =
          engineRef.current?.getFormationSystemsSnapshot() ?? effectiveFormationSystems;
        setStatusNotice(
          "Saçılan enerji ve madde oluşumlara BAĞLANDI — şok dalgaları yeni doğuşları tetikliyor."
        );
      }

      if (
        normalizedMsg.includes("yakin bir yorunge") ||
        normalizedMsg.includes("yakin yorunge") ||
        normalizedMsg.includes("gezegene daha yakin") ||
        normalizedMsg.includes("protogezegene yaklas")
      ) {
        const orbProto = engineRef.current?.orbitProtoplanetClose();
        if (orbProto) {
          setInspectedBodyId("s2_protoplanetary");
          effectiveFormationSystems =
            engineRef.current?.getFormationSystemsSnapshot() ?? effectiveFormationSystems;
          setStatusNotice(
            `Protogezegen yakın yörüngesine girildi (${orbProto.surfaceTempC}°C · ${orbProto.gravityG.toFixed(
              2
            )} G).`
          );
        }
      }

      if (
        normalizedMsg.includes("zamani ilerlet") ||
        normalizedMsg.includes("zamani hizlandir") ||
        normalizedMsg.includes("soguma") ||
        normalizedMsg.includes("evresini izle") ||
        normalizedMsg.includes("ileri sar") ||
        normalizedMsg.includes("bekle") ||
        normalizedMsg.includes("evrimi izle") ||
        normalizedMsg.includes("olusum")
      ) {
        const resForm = engineRef.current?.advanceFormationTime();
        if (resForm) {
          sector2TimeAdvanced = true;
          effectiveTimeScale = resForm.cosmicTimeScale;
          effectiveFormationSystems = resForm.systems;
          const heroP = resForm.systems.find((s) => s.id === "s2_protoplanetary");
          setStatusNotice(
            heroP
              ? `${heroP.stageLabel} · ${heroP.surfaceTempC}°C · Türbülans %${heroP.diskTurbulencePct}`
              : `Oluşum zamanı ${resForm.cosmicTimeScale}x kademesine ilerletildi.`
          );
        }
      }

      if (normalizedMsg.includes("yorungede kal")) {
        const resStay = engineRef.current?.stayInCurrentOrbit();
        orbitActionFromChat = true;
        if (resStay?.locked && resStay.bodyName) {
          setStatusNotice(
            `Yörüngede kalınıyor: ${resStay.bodyName.split(" / ")[0]} · Kaçış: ${resStay.escapeThrustLabel}`
          );
        }
      } else if (
        normalizedMsg.includes("sapanla yon degistir") ||
        normalizedMsg.includes("sapan cikis") ||
        normalizedMsg.includes("sapan manevrasi")
      ) {
        const resEsc = engineRef.current?.executeOrbitEscape("slingshot");
        orbitActionFromChat = true;
        if (resEsc) {
          setStatusNotice(resEsc.note);
        }
      } else if (
        normalizedMsg.includes("itki verip ayril") ||
        normalizedMsg.includes("kacis manevrasi") ||
        normalizedMsg.includes("ters yon atesle") ||
        normalizedMsg.includes("yorungeden cik") ||
        normalizedMsg.includes("kuyudan ayril")
      ) {
        const resEsc = engineRef.current?.executeOrbitEscape("thrust");
        orbitActionFromChat = true;
        if (resEsc) {
          setStatusNotice(resEsc.note);
        }
      }
    }

    if (
      telemetry.activeSector === "sector1" &&
      !telemetry.insideBlackHole &&
      (normalizedMsg.includes("zamani hizlandir") ||
        normalizedMsg.includes("zamani ilerlet") ||
        normalizedMsg.includes("ileri sar") ||
        normalizedMsg.includes("bekle") ||
        normalizedMsg.includes("hizlandir"))
    ) {
      const resAcc = engineRef.current?.accelerateAndFastForward();
      if (resAcc) {
        alreadyAccelerated = true;
        effectiveTimeScale = resAcc.cosmicTimeScale;
        effectiveCaptured = resAcc.capturedCount;
        effectiveSwallowedNames = resAcc.swallowedBodyNames;
        effectiveImminentNames = resAcc.imminentBodyNames;
        effectiveDriftingNames = resAcc.driftingBodyNames;
        effectiveAllSwallowed = resAcc.allPlanetsSwallowed;
        newlySwallowedNames = resAcc.newlySwallowedNames;
        setStatusNotice(
          resAcc.allPlanetsSwallowed
            ? "Sektörde tüm gezegenler yutuldu, geriye yalnızca çekim merkezi ve gemin kaldı."
            : `Zaman akışı ${resAcc.cosmicTimeScale}x kademesine hızlandırıldı — yörüngeler daraldı.`
        );
      }
    }

    try {
      const res = await fetch("/api/ai/captain-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          telemetry: {
            x: telemetry.x,
            y: telemetry.y,
            z: telemetry.z,
            speedAU: telemetry.speedAU,
            blackHoleDistanceAU: telemetry.blackHoleDistanceAU,
            timeDilationFactor: telemetry.timeDilationFactor.toFixed(2),
            insideBlackHole: telemetry.insideBlackHole,
            gravityBodyName: telemetry.gravityBodyName,
            gravityAccelG: Number(telemetry.gravityAccelG.toFixed(2)),
            orbitalCaptureWarning: telemetry.orbitalCaptureWarning,
            gravityAssistActive: telemetry.gravityAssistActive,
            tidalStress: Number(telemetry.tidalStress.toFixed(2)),
            hullIntegrity: Math.round(telemetry.hullIntegrity),
            hullTempC: Math.round(telemetry.hullTempC),
            inPlanetShadow: telemetry.inPlanetShadow,
            shadowPlanetName: telemetry.shadowPlanetName,
            solarPowerPct: telemetry.solarPowerPct,
            batteryPct: Math.round(telemetry.batteryPct),
            heatShieldActive: telemetry.heatShieldActive,
            cryoRiskActive: telemetry.cryoRiskActive,
            radiationLevel: Number(telemetry.radiationLevel.toFixed(2)),
            sensorNoise: Number(telemetry.sensorNoise.toFixed(2)),
            magnetosphereBodyName: telemetry.magnetosphereBodyName,
            dopplerShift: Number(telemetry.dopplerShift.toFixed(2)),
            relativisticActive: telemetry.relativisticActive,
            cosmicTimeScale: effectiveTimeScale,
            lightSwallowRate: telemetry.lightSwallowRate,
            accretionFlareLevel: telemetry.accretionFlareLevel,
            capturedCount: effectiveCaptured,
            newlySwallowedNames,
            swallowedBodyNames: effectiveSwallowedNames,
            imminentBodyNames: effectiveImminentNames,
            driftingBodyNames: effectiveDriftingNames,
            allPlanetsSwallowed: effectiveAllSwallowed,
            activeSector: telemetry.activeSector,
            collapseProgress: telemetry.collapseProgress,
            escapeAttemptStraining: telemetry.escapeAttemptStraining,
            inevitablePullG: telemetry.inevitablePullG,
            spaghettificationPct: telemetry.spaghettificationPct,
            whiteHoleDistanceAU: telemetry.whiteHoleDistanceAU,
            whiteHoleRepulsionActive: telemetry.whiteHoleRepulsionActive,
            energyMatterCoupling: effectiveCoupling,
            formationSystems: effectiveFormationSystems,
            orbitLockState: telemetry.orbitLockState,
            orbitLockBodyId: telemetry.orbitLockBodyId,
            orbitLockBodyName: telemetry.orbitLockBodyName,
            orbitEscapeProfileId: telemetry.orbitEscapeProfileId,
            orbitEscapeThrustLabel: telemetry.orbitEscapeThrustLabel,
            orbitEscapeDifficultyScore: telemetry.orbitEscapeDifficultyScore,
            orbitEscapeAngleDeg: telemetry.orbitEscapeAngleDeg,
            orbitEscapeHint: telemetry.orbitEscapeHint,
            orbitShakeActive: telemetry.orbitShakeActive,
            wormholeDistanceAU: telemetry.wormholeDistanceAU,
            wormholeSpacetimeCurvature: Number(telemetry.wormholeSpacetimeCurvature.toFixed(2)),
            wormholeLightRefraction: Number(telemetry.wormholeLightRefraction.toFixed(2)),
            wormholeOppositeSignals: telemetry.wormholeOppositeSignals,
            ignisPhase: telemetry.ignisPhase,
            ignisStage: telemetry.ignisStage,
            ignisTimeCode: telemetry.ignisTimeCode,
          },
          nearestBody: telemetry.nearestBody
            ? {
                name: telemetry.nearestBody.data.name,
                distanceAU: Math.round(telemetry.nearestBody.distanceAU),
              }
            : null,
          blackHoleCanon: savedState.blackHoleCanon,
        }),
      });

      const data = (await res.json()) as {
        locationLabel?: string;
        reply?: string;
        nextActions?: string[];
        commandHint?: string;
        blackHoleRealmTitle?: string;
        blackHoleRealmLaw?: string;
        primaryColor?: string;
        secondaryColor?: string;
        error?: string;
      };

      if (!res.ok) {
        setAiMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: "error",
            text: data.error || "Kokpit anlatıcısı yanıt veremedi.",
            timestamp: nowTimeStr(),
          },
        ]);
        return;
      }

      // If user just defined what's inside the black hole, lock it into universe canon & 3D theme!
      if (data.blackHoleRealmTitle && data.blackHoleRealmTitle.trim().length > 0) {
        const nextCanon: BlackHoleCanon = {
          title: data.blackHoleRealmTitle.trim(),
          law: data.blackHoleRealmLaw?.trim() || message,
          primaryColor: data.primaryColor || "#F59E0B",
          secondaryColor: data.secondaryColor || "#38BDF8",
          hasStarFormation: true,
          hasLawRock: true,
        };
        setSavedState((prev) => ({ ...prev, blackHoleCanon: nextCanon }));
        engineRef.current?.setInteriorTheme(nextCanon.primaryColor, nextCanon.secondaryColor);
        engineRef.current?.setHorizonPhenomena(true, true);
      }

      setAiMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: "ai",
          locationLabel: data.locationLabel || currentLocationLabel,
          text: data.reply || "Telemetri güncellendi.",
          nextActions: data.nextActions ?? [],
          timestamp: nowTimeStr(),
        },
      ]);

      const cmd = data.commandHint;
      if (cmd === "enter_wormhole") {
        engineRef.current?.enterSingularityWormhole();
      } else if (cmd === "return_wormhole" || cmd === "restart_cycle") {
        engineRef.current?.restartCollapseCycle();
      } else if (cmd === "approach_blackhole") {
        handleAutopilot("gargantua");
      } else if (cmd === "enter_horizon") {
        engineRef.current?.enterBlackHoleNow();
      } else if (cmd === "exit_blackhole") {
        engineRef.current?.restartCollapseCycle();
      } else if (cmd === "replay_formation") {
        engineRef.current?.replayHorizonFormation();
        setStatusNotice("Olay ufku içindeki yıldız doğumu ve kaya yoğunlaşması başa sarıldı.");
      } else if (cmd === "observe_vulcanis_tidal") {
        engineRef.current?.observeVulcanisTidalView();
        setInspectedBodyId("vulcanis");
        setStatusNotice("Vulcanis dış gözlem konumuna geçildi — atmosfer sıyrılması ve plazma şeridi izleniyor.");
      } else if (cmd === "reset_orbits") {
        engineRef.current?.restartCollapseCycle();
        setStatusNotice("Kaçınılmaz çöküş döngüsü başlangıca sıfırlandı.");
      } else if (cmd === "stabilize_hull") {
        engineRef.current?.stabilizeHull();
        setStatusNotice("Gövde yapısal stabilizasyonu ve termal dengeleme uygulandı.");
      } else if (cmd === "orbit_protoplanet_close") {
        const p = engineRef.current?.orbitProtoplanetClose();
        if (p) {
          setInspectedBodyId("s2_protoplanetary");
          setStatusNotice(
            `Protogezegen yakın yörüngesine girildi (${p.surfaceTempC}°C · ${p.gravityG.toFixed(2)} G).`
          );
        }
      } else if (cmd === "analyze_accretion_disk") {
        const analysis = engineRef.current?.getProtoplanetDiskAnalysis();
        if (analysis?.proto) {
          setStatusNotice(
            `Disk Spektral Analizi: Silikat %${analysis.silicatePct} · Fe-Ni %${analysis.ironNickelPct} · Türbülans %${analysis.proto.diskTurbulencePct}`
          );
        }
      } else if (cmd === "advance_formation_time" && !sector2TimeAdvanced) {
        const resForm = engineRef.current?.advanceFormationTime();
        if (resForm) {
          setStatusNotice(
            `Oluşum zamanı ${resForm.cosmicTimeScale}x kademesine ilerletildi.`
          );
        }
      } else if (cmd === "couple_energy_matter" && !couplingToggledFromChat) {
        engineRef.current?.setEnergyMatterCoupling(true);
        setStatusNotice(
          "Saçılan enerji ve madde oluşumlara BAĞLANDI — şok dalgaları yeni doğuşları hızlandırıyor."
        );
      } else if (cmd === "decouple_energy_matter" && !couplingToggledFromChat) {
        engineRef.current?.setEnergyMatterCoupling(false);
        setStatusNotice(
          "Saçılan enerji ve madde oluşumlardan AYRI TUTULDU — arka plan alanı olarak akıyor."
        );
      } else if (cmd === "reset_formation") {
        engineRef.current?.resetFormationCycle();
        setStatusNotice("Yıldız ve gezegen oluşum evreleri başlangıca sıfırlandı.");
      } else if (cmd === "stay_in_orbit" && !orbitActionFromChat) {
        const resStay = engineRef.current?.stayInCurrentOrbit();
        if (resStay?.locked && resStay.bodyName) {
          setStatusNotice(
            `Yörüngede kalınıyor: ${resStay.bodyName.split(" / ")[0]} · Kaçış: ${resStay.escapeThrustLabel}`
          );
        }
      } else if (cmd === "escape_orbit_thrust" && !orbitActionFromChat) {
        const resEsc = engineRef.current?.executeOrbitEscape("thrust");
        if (resEsc) setStatusNotice(resEsc.note);
      } else if (cmd === "slingshot_orbit_exit" && !orbitActionFromChat) {
        const resEsc = engineRef.current?.executeOrbitEscape("slingshot");
        if (resEsc) setStatusNotice(resEsc.note);
      } else if (cmd === "accelerate_time" && !alreadyAccelerated) {
        if (telemetry.activeSector === "sector3") {
          const scale = engineRef.current?.advanceIgnisTime();
          if (scale !== undefined) {
            setStatusNotice(`Kepler yörünge hızı ${scale}x olarak ayarlandı.`);
          }
        } else if (telemetry.activeSector === "sector2") {
          const resForm = engineRef.current?.advanceFormationTime();
          if (resForm) {
            setStatusNotice(`Oluşum zamanı ${resForm.cosmicTimeScale}x kademesine ilerletildi.`);
          }
        } else {
          const resAcc = engineRef.current?.accelerateAndFastForward();
          if (resAcc) {
            setStatusNotice(
              `Zaman akışı ${resAcc.cosmicTimeScale}x kademesine hızlandırıldı — yörüngeler daraldı ve çekim arttı.`
            );
          }
        }
      } else if (cmd === "ignis_collision") {
        engineRef.current?.setIgnisPhase("collision");
        setStatusNotice("Ignis-Alpha: Çarpışma evresine geçildi (Infernus & Pyroxis).");
      } else if (cmd === "ignis_merged") {
        engineRef.current?.setIgnisPhase("merged");
        setStatusNotice("Ignis-Alpha: Birleşme evresine geçildi (Pyro-Terra & Pyroluna).");
      } else if (cmd && cmd.startsWith("warp_")) {
        const mapId: Record<string, string> = {
          warp_veriditas: "veriditas",
          warp_aethelgard: "aethelgard",
          warp_vulcanis: "vulcanis",
          warp_kryos9: "kryos9",
          warp_oros: "oros",
          warp_solara: "solara",
          warp_pulsar: "pulsar_vela",
          warp_elysium: "elysium",
          warp_white_hole: "white_hole",
          warp_s2_nursery: "s2_nursery",
          warp_s2_binary: "s2_binary",
          warp_s2_magnetar: "s2_magnetar",
          warp_s2_protoplanetary: "s2_protoplanetary",
          warp_s2_rogue: "s2_rogue",
          warp_s2_superearth: "s2_superearth",
          warp_s3_ignis_alpha: "s3_ignis_alpha",
          warp_s3_pyro_terra: "s3_pyro_terra",
          warp_s3_pyroxis: "s3_pyroxis",
          warp_s3_pyroluna: "s3_pyroluna",
          warp_s3_vulkora: "s3_vulkora",
          warp_s3_fulgur_ix: "s3_fulgur_ix",
          warp_s3_ignis_minor: "s3_ignis_minor",
          warp_s3_cineris: "s3_cineris",
          warp_s3_caldera_1: "s3_caldera_1",
          warp_s3_caldera_2: "s3_caldera_2",
          warp_s3_solfatara: "s3_solfatara",
        };
        const targetId = mapId[cmd];
        if (targetId) handleAutopilot(targetId);
      }
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "error",
          text: "Ağ hatası: Sunucuya bağlanılamadı.",
          timestamp: nowTimeStr(),
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  };

  const inspectedBody = useMemo(() => {
    if (!inspectedBodyId) return null;
    return (
      ALL_UNIVERSE_BODIES.find((b) => b.id === inspectedBodyId) ??
      HORIZON_PHENOMENA_BODIES.find((b) => b.id === inspectedBodyId) ??
      null
    );
  }, [inspectedBodyId]);

  const inspectedDistAU = useMemo(() => {
    if (!inspectedBody) return null;
    const pos = telemetry.livePositions?.[inspectedBody.id] ?? inspectedBody.position;
    const dx = telemetry.x - pos[0] * WORLD_TO_AU;
    const dy = telemetry.y - pos[1] * WORLD_TO_AU;
    const dz = telemetry.z - pos[2] * WORLD_TO_AU;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }, [inspectedBody, telemetry.livePositions, telemetry.x, telemetry.y, telemetry.z]);

  const inspectedInRange = useMemo(() => {
    if (!inspectedBody || inspectedDistAU === null) return false;
    return inspectedDistAU <= inspectedBody.interactionRange * WORLD_TO_AU;
  }, [inspectedBody, inspectedDistAU]);

  const bindHoldButton = (
    control: "forward" | "backward" | "left" | "right" | "up" | "down" | "boost" | "brake"
  ) => ({
    onPointerDown: () => engineRef.current?.setVirtualControl(control, true),
    onPointerUp: () => engineRef.current?.setVirtualControl(control, false),
    onPointerLeave: () => engineRef.current?.setVirtualControl(control, false),
    onPointerCancel: () => engineRef.current?.setVirtualControl(control, false),
  });

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#07090E] text-slate-100">
      {/* 1. Fullscreen First-Person 3D WebGL Viewport */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 cursor-crosshair"
        aria-label="Birinci Şahıs 3D Evren Keşif Sahnesi"
      />

      {webglLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090E]/95 p-6">
          <div className="max-w-md rounded-xl border border-slate-800 bg-[#111827] p-6 text-center space-y-3">
            <AlertTriangle className="h-8 w-8 text-amber-400 mx-auto" />
            <h2 className="font-display text-lg font-bold text-white">3D Grafik Bağlamı Kesildi</h2>
            <p className="text-xs text-slate-300">
              Tarayıcı WebGL bağlamını geçici olarak askıya aldı. Sayfayı yenileyerek kokpit görünümüne devam edebilirsiniz.
            </p>
          </div>
        </div>
      )}

      {/* 2. Black Hole Radiation, Blinding White Hole Flash & Singularity Wormhole Tunnel HUD */}
      {telemetry.radiationStatic > 0.02 && !telemetry.inWormholeTransit && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            opacity: telemetry.radiationStatic * 0.65,
            backgroundImage: `radial-gradient(circle at center, transparent 42%, rgba(245, 158, 11, ${
              telemetry.radiationStatic * 0.2
            }) 78%, rgba(239, 68, 68, ${telemetry.radiationStatic * 0.34}) 100%)`,
          }}
        />
      )}

      {(telemetry.whiteHoleFlash > 0.02 ||
        (telemetry.inWormholeTransit && telemetry.wormholeTransitProgress > 0.6)) && (
        <div
          className="pointer-events-none fixed inset-0 z-25"
          style={{
            backgroundColor: "#FFFDF7",
            opacity: telemetry.inWormholeTransit
              ? Math.min(0.92, Math.max(0, (telemetry.wormholeTransitProgress - 0.6) * 2.8))
              : telemetry.whiteHoleFlash * 0.88,
          }}
        />
      )}

      {/* Relativistic Light-Speed Cockpit Optical Overlay (mirrors attached Doppler rainbow & beaming reference) */}
      {telemetry.relWarpProgress > 0.015 && (
        <div
          className="pointer-events-none fixed inset-0 z-15"
          style={{
            opacity: Math.min(0.92, Math.pow(telemetry.relWarpProgress, 0.85)),
            backgroundImage: `radial-gradient(circle at 50% 50%, rgba(235, 245, 255, ${
              0.72 * telemetry.relWarpProgress
            }) 0%, rgba(99, 102, 241, ${
              0.42 * telemetry.relWarpProgress
            }) 9%, rgba(56, 189, 248, ${
              0.36 * telemetry.relWarpProgress
            }) 18%, rgba(34, 211, 238, ${
              0.24 * telemetry.relWarpProgress
            }) 26%, rgba(234, 179, 8, ${
              0.24 * telemetry.relWarpProgress
            }) 34%, rgba(234, 88, 12, ${
              0.3 * telemetry.relWarpProgress
            }) 42%, rgba(69, 10, 10, ${
              0.48 * telemetry.relWarpProgress
            }) 52%, rgba(2, 3, 6, ${
              0.86 * telemetry.relWarpProgress
            }) 74%, rgba(0, 0, 0, ${0.95 * telemetry.relWarpProgress}) 100%)`,
          }}
        />
      )}

      {/* 3. Subtle 3D Spatial Markers (hidden during meteor finale impact/end) */}
      {telemetry.meteorFinaleStage !== "ended" && telemetry.meteorFinaleStage !== "swarm" && (
      <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
        {telemetry.screenLabels.map((lbl) => {
          if (!lbl.visible) return null;
          if (telemetry.activeSector === "sector3") {
            const nonInspectable = lbl.id === "s3_debris_ring" || lbl.id === "s3_collision_event";
            const colonIdx = lbl.name.indexOf(": ");
            const prefix = colonIdx > -1 ? lbl.name.slice(0, colonIdx) : null;
            const mainTitle = colonIdx > -1 ? lbl.name.slice(colonIdx + 2) : lbl.name;
            const parenIdx = mainTitle.indexOf(" (");
            const titleLine = parenIdx > -1 ? mainTitle.slice(0, parenIdx) : mainTitle;
            const subLine = parenIdx > -1 ? mainTitle.slice(parenIdx + 1) : null;
            return (
              <div
                key={lbl.id}
                style={{
                  transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -100%)`,
                }}
                className="absolute left-0 top-0 flex flex-col items-center select-none"
              >
                <button
                  type="button"
                  disabled={nonInspectable}
                  onClick={() => {
                    if (!nonInspectable) setInspectedBodyId(lbl.id);
                  }}
                  className={`pointer-events-auto text-center leading-tight transition-opacity ${
                    nonInspectable ? "cursor-default" : "cursor-pointer hover:opacity-100 opacity-90"
                  }`}
                  style={{ textShadow: "0 1px 8px rgba(0,0,0,0.92)" }}
                >
                  {prefix && (
                    <span className="block text-[9px] font-light tracking-[0.16em] text-slate-200/85 uppercase">
                      {prefix}:
                    </span>
                  )}
                  <span className="block text-[11px] font-semibold tracking-[0.1em] text-white/95 whitespace-nowrap">
                    {titleLine}
                  </span>
                  {subLine && (
                    <span className="block text-[9px] font-normal tracking-wide text-amber-100/80 whitespace-nowrap">
                      {subLine}
                    </span>
                  )}
                </button>
                <span className="block w-px h-3 bg-white/45 mt-0.5" />
                <span
                  className="block h-1.5 w-1.5 rounded-full border border-white/80"
                  style={{ backgroundColor: lbl.accentColor }}
                />
              </div>
            );
          }
          const isLocked = telemetry.lockedBodyId === lbl.id;
          return (
            <button
              key={lbl.id}
              type="button"
              onClick={() => setInspectedBodyId(lbl.id)}
              aria-label={`${lbl.name} (${lbl.distanceAU} AU)`}
              style={{
                transform: `translate3d(${lbl.x}px, ${lbl.y}px, 0) translate(-50%, -50%)`,
              }}
              className="pointer-events-auto absolute left-0 top-0 group flex flex-col items-center focus:outline-none"
            >
              <span
                className={`mb-1 px-1.5 py-0.5 text-[10px] font-medium tracking-wide whitespace-nowrap rounded bg-[#080C15]/80 border border-white/10 text-slate-100 transition-opacity duration-150 ${
                  isLocked || menuOpen ? "opacity-90" : "opacity-0 group-hover:opacity-95"
                }`}
              >
                {lbl.name}
              </span>
              <span
                className={`rounded-full border transition-transform duration-150 group-hover:scale-125 ${
                  isLocked
                    ? "h-2.5 w-2.5 border-cyan-300 opacity-95"
                    : "h-2 w-2 border-white/70 opacity-65 group-hover:opacity-100"
                }`}
                style={{ backgroundColor: lbl.accentColor }}
              />
            </button>
          );
        })}
      </div>
      )}

      {/* 4. Ultra-minimal Corner HUD + Top-Center Red Alert Strip (hidden on frozen end screen) */}
      {telemetry.meteorFinaleStage !== "ended" && (
      <div className="pointer-events-none fixed top-4 left-4 z-20">
        <span
          className={`text-xs font-medium tracking-wide select-none ${
            (telemetry.activeSector === "sector2" || telemetry.activeSector === "sector3") &&
            telemetry.orbitLockState === "Kilitli"
              ? "text-amber-200/90"
              : telemetry.insideBlackHole
              ? "text-cyan-200/90"
              : "text-slate-100/80"
          }`}
          style={{ textShadow: "0 1px 6px rgba(0,0,0,0.85)" }}
        >
          {compactStatusLabel}
        </span>
      </div>
      )}

      {/* Top Red Alert HUD: ultra-thin single-line glowing red alert, fades smoothly when safe */}
      <div
        role="alert"
        aria-live="assertive"
        className={`pointer-events-none fixed top-12 sm:top-3.5 left-1/2 -translate-x-1/2 z-[35] max-w-[92vw] sm:max-w-[calc(100vw-320px)] transition-all duration-500 ease-out ${
          topRedAlertText
            ? "opacity-100 translate-y-0"
            : "opacity-0 -translate-y-1.5"
        }`}
      >
        {displayRedAlert && (
          <div
            className="px-3 py-1 rounded border border-red-500/45 bg-[#190407]/55 text-[11px] font-semibold tracking-[0.12em] uppercase text-red-400 whitespace-nowrap truncate"
            style={{
              textShadow:
                "0 0 8px rgba(239, 68, 68, 0.9), 0 0 18px rgba(220, 38, 38, 0.55)",
              boxShadow: "0 0 14px rgba(239, 68, 68, 0.18)",
            }}
          >
            {displayRedAlert}
          </div>
        )}
      </div>

      {/* Slim Time-Lapse Phase Readout (bottom-center, visible only during Sector 3 cinematic record) */}
      {telemetry.activeSector === "sector3" && telemetry.ignisCinematicActive && (
        <div
          className="pointer-events-none fixed bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-1.5 rounded border border-amber-400/25 bg-[#0A0605]/65 text-xs font-mono-tabular tracking-[0.14em] text-amber-100/95 whitespace-nowrap"
          style={{ textShadow: "0 1px 8px rgba(0,0,0,0.9)" }}
        >
          <span className="text-amber-300 font-semibold">{telemetry.ignisTimeCode}</span>
          <span className="text-white/30">—</span>
          <span className="text-[11px] tracking-[0.12em] text-slate-100/90">
            {getIgnisStageShortLabel(telemetry.ignisStage)}
          </span>
        </div>
      )}

      {telemetry.meteorFinaleStage !== "ended" && telemetry.meteorFinaleStage !== "swarm" && (
      <div className="fixed top-3.5 right-4 z-20">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#080C15]/55 px-3 py-1.5 text-xs font-medium text-slate-100/90 hover:bg-[#080C15]/80 hover:border-white/30 transition-colors whitespace-nowrap"
        >
          {menuOpen ? (
            <>
              <X className="h-3.5 w-3.5" />
              Kapat
            </>
          ) : (
            <>
              <Menu className="h-3.5 w-3.5" />
              Menü / Seçenekler
            </>
          )}
        </button>
      </div>
      )}

      {/* 5. Optional compact touch flight pad (OFF by default, toggled inside drawer) */}
      {touchPadOpen && (
        <div className="fixed bottom-4 left-4 z-20 flex items-end gap-2 rounded-lg border border-white/10 bg-[#080C15]/65 p-2">
          <div className="grid grid-cols-3 gap-1">
            <div />
            <button
              type="button"
              aria-label="İleri"
              {...bindHoldButton("forward")}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 active:bg-cyan-500/25"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
            <div />
            <button
              type="button"
              aria-label="Sola"
              {...bindHoldButton("left")}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 active:bg-cyan-500/25"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Geri"
              {...bindHoldButton("backward")}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 active:bg-cyan-500/25"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Sağa"
              {...bindHoldButton("right")}
              className="flex h-8 w-8 items-center justify-center rounded border border-white/15 bg-white/5 text-slate-200 active:bg-cyan-500/25"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col gap-1">
            <button
              type="button"
              {...bindHoldButton("up")}
              className="rounded border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 active:bg-cyan-500/25"
            >
              Q
            </button>
            <button
              type="button"
              {...bindHoldButton("down")}
              className="rounded border border-white/15 bg-white/5 px-2 py-1 text-[10px] text-slate-200 active:bg-cyan-500/25"
            >
              E
            </button>
            <button
              type="button"
              {...bindHoldButton("boost")}
              className="rounded border border-cyan-400/40 bg-cyan-500/10 px-2 py-1 text-[10px] text-cyan-200 active:bg-cyan-500/30"
            >
              Turbo
            </button>
          </div>
        </div>
      )}

      {/* 6. Slide-Over HUD Menu Drawer */}
      <HudMenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        telemetry={telemetry}
        observedCount={savedState.observedIds.length}
        statusNotice={statusNotice}
        touchPadOpen={touchPadOpen}
        onToggleTouchPad={() => setTouchPadOpen((v) => !v)}
        onOpenMap={() => setMapOpen(true)}
        onOpenAi={() => setAiOpen(true)}
        onOpenLog={() => setLogOpen(true)}
        onSelectRoute={(id) => {
          setInspectedBodyId(id);
          handleAutopilot(id);
        }}
        onCancelAutopilot={() => engineRef.current?.cancelAutopilot()}
        onEnterBlackHole={() => engineRef.current?.enterBlackHoleNow()}
        onEnterSingularityWormhole={() => engineRef.current?.enterSingularityWormhole()}
        onRestartCollapse={() => engineRef.current?.restartCollapseCycle()}
        onAccelerateSector1={handleAccelerateSector1}
        onResetOrbits={() => {
          engineRef.current?.resetPlanetaryOrbits();
          setStatusNotice("Yörüngeler sıfırlandı (1x).");
        }}
        onObserveVulcanis={() => {
          engineRef.current?.observeVulcanisTidalView();
          setInspectedBodyId("vulcanis");
          setStatusNotice("Vulcanis dış gözlem konumu.");
        }}
        onStabilizeHull={() => {
          engineRef.current?.stabilizeHull();
          setStatusNotice("Gövde onarıldı.");
        }}
        onStayInOrbit={handleStayInOrbit}
        onEscapeOrbitThrust={() => handleOrbitEscapeAction("thrust")}
        onEscapeOrbitSlingshot={() => handleOrbitEscapeAction("slingshot")}
        onAdvanceFormationTime={handleAdvanceFormationTime}
        onAdvanceIgnisTime={() => {
          const nextScale = engineRef.current?.advanceIgnisTime();
          if (nextScale !== undefined) {
            setStatusNotice(`Ignis-Alpha Kepler yörünge hızı: ${nextScale}x (Sabit AU mesafeleri korunuyor).`);
          }
        }}
        onTriggerMeteorFinaleNow={() => {
          engineRef.current?.triggerMeteorFinaleNow();
        }}
        onOrbitProtoplanetClose={handleOrbitProtoplanetClose}
        onAnalyzeDisk={handleAnalyzeAccretionDisk}
        onToggleCoupling={handleToggleCoupling}
        onInspectNearest={() => {
          if (telemetry.nearestBody) setInspectedBodyId(telemetry.nearestBody.data.id);
        }}
        onRelWarpHold={(active) => engineRef.current?.setRelWarpHold(active)}
        onSetIgnisPhase={(phase) => {
          engineRef.current?.setIgnisPhase(phase);
          setStatusNotice(
            phase === "merged"
              ? "Birleşme Evresi: Pyro-Terra ve yeni oluşan uydu Pyroluna aktif."
              : "Çarpışma Evresi: Terra-Infernus ve Pyroxis çarpışması aktif."
          );
        }}
        emptyUniverseDraft={emptyUniverseDraft}
        onChangeEmptyUniverseDraft={setEmptyUniverseDraft}
        onSaveEmptyUniverseDraft={() => {
          try {
            localStorage.setItem("cygnus_x_empty_universe_draft_v1", emptyUniverseDraft);
          } catch {
            // Ignore storage quota errors
          }
          setStatusNotice("Evren notu kaydedildi.");
        }}
      />

      {/* 7. Contextual Drawers & Modals */}
      <PlanetInspectorDrawer
        body={inspectedBody}
        distanceAU={inspectedDistAU}
        tidalIntensity={inspectedBody ? telemetry.tidalIntensities?.[inspectedBody.id] ?? 0 : 0}
        isSwallowed={Boolean(inspectedBody && telemetry.swallowedBodyIds.includes(inspectedBody.id))}
        inRange={inspectedInRange}
        isScanning={isScanning}
        formationInfo={
          inspectedBody
            ? telemetry.formationSystems?.find((f) => f.id === inspectedBody.id) ?? null
            : null
        }
        energyMatterCoupling={telemetry.energyMatterCoupling}
        onAdvanceFormationTime={handleAdvanceFormationTime}
        onToggleCoupling={handleToggleCoupling}
        onOrbitProtoplanetClose={handleOrbitProtoplanetClose}
        onAnalyzeDisk={handleAnalyzeAccretionDisk}
        onClose={() => setInspectedBodyId(null)}
        onAutopilot={handleAutopilot}
        onObserveBody={handleObserveBody}
        onEnterHorizon={() => engineRef.current?.enterBlackHoleNow()}
        onEnterWormhole={() => {
          setInspectedBodyId(null);
          engineRef.current?.enterWormholeNow();
        }}
        onReplayFormation={() => {
          engineRef.current?.replayHorizonFormation();
          setStatusNotice("Yıldız doğumu ve kaya parçası yoğunlaşması yeniden başlatıldı.");
        }}
        onObserveVulcanisTidal={() => {
          engineRef.current?.observeVulcanisTidalView();
          setStatusNotice(
            "Vulcanis dış gözlem konumuna geçildi — atmosfer sıyrılması ve plazma şeridi izleniyor."
          );
        }}
      />

      <ShipAiDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        locationName={currentLocationLabel}
        activeSector={telemetry.activeSector}
        insideBlackHole={telemetry.insideBlackHole}
        blackHoleCanon={savedState.blackHoleCanon}
        messages={aiMessages}
        isLoading={aiLoading}
        onSendMessage={handleCaptainChat}
        onExitBlackHole={() => engineRef.current?.exitBlackHole()}
      />

      <SectorMapModal
        open={mapOpen}
        onClose={() => setMapOpen(false)}
        telemetry={telemetry}
        discoveredIds={savedState.observedIds}
        onLockAndFly={(id) => {
          setInspectedBodyId(id);
          handleAutopilot(id);
        }}
      />

      <DiscoveryLogModal
        open={logOpen}
        onClose={() => setLogOpen(false)}
        observedIds={savedState.observedIds}
        blackHoleCanon={savedState.blackHoleCanon}
        onResetProgress={() => {
          setSavedState(DEFAULT_STATE);
          engineRef.current?.setInteriorTheme(
            DEFAULT_BLACK_HOLE_CANON.primaryColor,
            DEFAULT_BLACK_HOLE_CANON.secondaryColor
          );
          engineRef.current?.setHorizonPhenomena(true, true);
          setStatusNotice("Evren kanunu ve gözlem kaydı varsayılana sıfırlandı.");
        }}
      />

      {/* 8. Sector 3 Timed Flaming Meteor Swarm Finale & "SİMÜLASYON BİTTİ" End Screen */}
      {telemetry.activeSector === "sector3" && (
        <MeteorFinaleOverlay
          stage={telemetry.meteorFinaleStage}
          progress={telemetry.meteorFinaleProgress}
          onReplaySector3={() => {
            engineRef.current?.replaySector3Exploration();
            setStatusNotice("3. Evren keşif süresi sıfırlandı (01:30).");
          }}
          onRestartAll={() => {
            engineRef.current?.restartCollapseCycle();
          }}
        />
      )}
    </div>
  );
}
