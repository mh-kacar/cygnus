export type HazardType = "none" | "gravity" | "heat" | "cold" | "dust" | "radiation";
export type SectorId = "sector1" | "sector2" | "sector3";
export type FormationStageId =
  | "cloud_collapse"
  | "protostar_disk"
  | "fusion_frost_line"
  | "planetesimal_planets";

export interface FormationSystemTelemetry {
  id: string;
  name: string;
  progress: number; // 0..1
  stageNumber: 1 | 2 | 3 | 4;
  stageId: FormationStageId;
  stageLabel: string;
  sensorNote: string;
  surfaceTempC: number;
  gravityG: number;
  diskTurbulencePct: number;
  bombardmentLabel: string;
  triggeredByOutflow: boolean;
}

export function describeFormationStage(
  progress: number,
  coupled: boolean,
  bodyId = "s2_protoplanetary"
): {
  stageNumber: 1 | 2 | 3 | 4;
  stageId: FormationStageId;
  stageLabel: string;
  sensorNote: string;
  surfaceTempC: number;
  gravityG: number;
  diskTurbulencePct: number;
  bombardmentLabel: string;
} {
  const p = Math.max(0, Math.min(1, progress));
  const boostNote = coupled
    ? " Ak Delikten fırlayan plazma, toz ve ağır element şoku protoplaneter diski sıkıştırıp süreci besliyor."
    : " Saçılan enerji alanı oluşumdan ayrı tutulmuş durumda; sistem kendi iç dinamiğiyle ilerliyor.";

  if (bodyId === "s2_nursery") {
    const temp = Math.round(65 + p * 3100);
    const grav = Number((0.12 + p * 0.92).toFixed(2));
    const turb = Math.round(92 - p * 54);
    if (p < 0.28) {
      return {
        stageNumber: 1,
        stageId: "cloud_collapse",
        stageLabel: "Aşama 1: Bulut Çökmesi (Nebula Çekirdeği)",
        sensorNote: `Yoğun gaz ve toz bulutu kütleçekimsel kararsızlıkla merkeze çöküyor.${boostNote}`,
        surfaceTempC: temp,
        gravityG: grav,
        diskTurbulencePct: turb,
        bombardmentLabel: "Gaz-Toz Sıkışması",
      };
    }
    if (p < 0.56) {
      return {
        stageNumber: 2,
        stageId: "protostar_disk",
        stageLabel: "Aşama 2: Ön Yıldız & Düzleşen Disk",
        sensorNote: `Açısal momentum gazı düzleştirerek protoplaneter diski kuruyor; merkezde ısınan ön yıldız belirdi.${boostNote}`,
        surfaceTempC: temp,
        gravityG: grav,
        diskTurbulencePct: turb,
        bombardmentLabel: "Bipolar Jet & Disk Akışı",
      };
    }
    if (p < 0.82) {
      return {
        stageNumber: 3,
        stageId: "fusion_frost_line",
        stageLabel: "Aşama 3: Çekirdek Füzyonu & Donma Çizgisi",
        sensorNote: `Çekirdek füzyonu ateşlendi; diskte buz ve kaya ayrımını belirleyen donma çizgisi netleşti.${boostNote}`,
        surfaceTempC: temp,
        gravityG: grav,
        diskTurbulencePct: turb,
        bombardmentLabel: "Gezegenimsi Kenetlenmesi",
      };
    }
    return {
      stageNumber: 4,
      stageId: "planetesimal_planets",
      stageLabel: "Aşama 4: Genç Gezegen Doğuşu",
      sensorNote: `Disk boşlukları oyuldu; iç bölgede kayalık protogezegen, dışta buz/gaz devi şekillendi.${boostNote}`,
      surfaceTempC: temp,
      gravityG: grav,
      diskTurbulencePct: turb,
      bombardmentLabel: "Yörünge Temizleniyor",
    };
  }

  // Hero Newborn Protoplanet inside the Aurelia Protoplanetary Disk Gap (4 Stages)
  if (p < 0.30) {
    const t = p / 0.30;
    return {
      stageNumber: 1,
      stageId: "cloud_collapse",
      stageLabel: "Aşama 1: Çarpışma ve Yığılma (Akkor Protogezegen)",
      sensorNote: `Yoğun kızılötesi ışıma, kütleçekimsel yığılma, sürekli meteor bombardımanı. Sarmal kollar diskteki gaz ve tozu erimiş magma okyanusuna aktarıyor.${boostNote}`,
      surfaceTempC: Math.round(2480 - t * 340),
      gravityG: Number((0.44 + t * 0.24).toFixed(2)),
      diskTurbulencePct: Math.round(91 - t * 14),
      bombardmentLabel: "Şiddetli Meteor Bombardımanı",
    };
  }
  if (p < 0.58) {
    const t = (p - 0.30) / 0.28;
    return {
      stageNumber: 2,
      stageId: "protostar_disk",
      stageLabel: "Aşama 2: Küreselleşme ve Tabakalaşma (Diferansiyasyon)",
      sensorNote: `Ağır metaller (demir ve nikel) merkeze çökerek çekirdeği oluşturuyor; hafif silikatlar yüzeyde kalıyor. Volkanik gaz çıkışlarıyla ilk ilkel gaz kabuğu şekilleniyor.${boostNote}`,
      surfaceTempC: Math.round(1820 - t * 540),
      gravityG: Number((0.71 + t * 0.19).toFixed(2)),
      diskTurbulencePct: Math.round(68 - t * 22),
      bombardmentLabel: "Azalan Çarpışmalar · Volkanik Gaz Çıkışı",
    };
  }
  if (p < 0.84) {
    const t = (p - 0.58) / 0.26;
    return {
      stageNumber: 3,
      stageId: "fusion_frost_line",
      stageLabel: "Aşama 3: Soğuma ve Kabuk Bağlama",
      sensorNote: `Bombardıman belirgin biçimde azaldı; yüzeydeki lav gölleri donarak koyu bazaltik kabuklar oluşturuyor. Termal radyasyon düşerken gezegen koyu kırmızı-kahverengi tonlara bürünüyor.${boostNote}`,
      surfaceTempC: Math.round(940 - t * 620),
      gravityG: Number((0.92 + t * 0.09).toFixed(2)),
      diskTurbulencePct: Math.round(41 - t * 21),
      bombardmentLabel: "Seyrek Krater Çarpması · Bazaltik Kabuk",
    };
  }
  const t = (p - 0.84) / 0.16;
  return {
    stageNumber: 4,
    stageId: "planetesimal_planets",
    stageLabel: "Aşama 4: İlk Atmosfer ve Kararlılık",
    sensorNote: `Yörüngesi tamamen temizlenmiş, protoplaneter diskten bağımsız ilk gerçek genç karasal dünya doğdu; kararlı ilkel atmosfer yoğunlaşıyor.${boostNote}`,
    surfaceTempC: Math.round(165 - t * 132),
    gravityG: Number((1.02 + t * 0.05).toFixed(2)),
    diskTurbulencePct: Math.round(16 - t * 10),
    bombardmentLabel: "Temizlenmiş Kararlı Yörünge",
  };
}

export type OrbitEscapeProfileId =
  | "easy_low_med"
  | "disk_drag"
  | "binary_dual_vector"
  | "magnetar_em_grip";

export interface OrbitEscapeProfile {
  profileId: OrbitEscapeProfileId;
  soiRadiusWorld: number; // world units (multiply by WORLD_TO_AU for AU)
  orbitAltitudeWorld: number; // preferred capture ring radius
  orbitSpeedWorld: number; // tangential orbital drift speed
  escapeThrustLabel: string; // e.g. "Düşük / Orta"
  escapeDifficultyScore: number; // 1..4
  escapeImpulseBoost: number; // burst speed on active escape
  diskDragFactor: number; // extra drag during escape
  shakeDuration: number; // brief cockpit jitter seconds
  batteryCostPct: number; // energy cost on escape
  heatCostC: number; // thermal spike on escape
  sensorStaticBoost: number; // extra static in well
  escapeHint: string;
}

export function getOrbitEscapeProfile(body: CelestialBodyData): OrbitEscapeProfile | null {
  if (body.sector !== "sector2" || body.isWhiteHole) return null;

  switch (body.category) {
    case "rogue_planet":
      return {
        profileId: "easy_low_med",
        soiRadiusWorld: 56,
        orbitAltitudeWorld: 28,
        orbitSpeedWorld: 14,
        escapeThrustLabel: "Düşük İtki (%30)",
        escapeDifficultyScore: 1,
        escapeImpulseBoost: 50,
        diskDragFactor: 0,
        shakeDuration: 0,
        batteryCostPct: 4,
        heatCostC: 0,
        sensorStaticBoost: 0,
        escapeHint: "Yetim gezegenin hafif çekim kuyusundan düşük/orta itkiyle kolayca ayrılabilirsiniz.",
      };
    case "super_earth":
      return {
        profileId: "easy_low_med",
        soiRadiusWorld: 68,
        orbitAltitudeWorld: 34,
        orbitSpeedWorld: 17,
        escapeThrustLabel: "Orta İtki (%45)",
        escapeDifficultyScore: 1.5,
        escapeImpulseBoost: 52,
        diskDragFactor: 0,
        shakeDuration: 0.15,
        batteryCostPct: 6,
        heatCostC: 2,
        sensorStaticBoost: 0,
        escapeHint: "Halkalı Süper Dünya'dan orta seviye itki veya sapan çıkışıyla rahatça ayrılabilirsiniz.",
      };
    case "protoplanetary_disk":
    case "stellar_nursery":
      return {
        profileId: "disk_drag",
        soiRadiusWorld: 82,
        orbitAltitudeWorld: 44,
        orbitSpeedWorld: 20,
        escapeThrustLabel: "Yüksek · Ekstra İtki (%72)",
        escapeDifficultyScore: 3,
        escapeImpulseBoost: 58,
        diskDragFactor: 0.36,
        shakeDuration: 0.9,
        batteryCostPct: 12,
        heatCostC: 18,
        sensorStaticBoost: 0.22,
        escapeHint: "Disk sürtünmesi ve enkaz direnci nedeniyle ekstra itki gerekir; çıkışta kısa sarsıntı yaşanır.",
      };
    case "binary_star":
      return {
        profileId: "binary_dual_vector",
        soiRadiusWorld: 88,
        orbitAltitudeWorld: 42,
        orbitSpeedWorld: 25,
        escapeThrustLabel: "Çift Vektör · Bileşkeye Ters Açı (%82)",
        escapeDifficultyScore: 3.5,
        escapeImpulseBoost: 62,
        diskDragFactor: 0.12,
        shakeDuration: 0.55,
        batteryCostPct: 14,
        heatCostC: 36,
        sensorStaticBoost: 0.28,
        escapeHint: "Çift çekim vektörü aktif: tek yöne değil, iki yıldızın bileşkesine ters açıyla çıkış yapın.",
      };
    case "pulsar":
      return {
        profileId: "magnetar_em_grip",
        soiRadiusWorld: 86,
        orbitAltitudeWorld: 39,
        orbitSpeedWorld: 27,
        escapeThrustLabel: "Kritik · Manyetik Tutunma (%88)",
        escapeDifficultyScore: 4,
        escapeImpulseBoost: 64,
        diskDragFactor: 0.18,
        shakeDuration: 0.75,
        batteryCostPct: 22,
        heatCostC: 68,
        sensorStaticBoost: 0.72,
        escapeHint: "Yüksek manyetik tutunma ve sensör paraziti mevcut; enerji ve ısı maliyeti artsa da kaçış mümkündür.",
      };
    default:
      return null;
  }
}

export interface CelestialBodyData {
  id: string;
  name: string;
  subtitle: string;
  systemName: string;
  sector?: SectorId;
  isNewSystem?: boolean;
  isPrimaryTarget?: boolean;
  isWormhole?: boolean;
  isWhiteHole?: boolean;
  isFormationSite?: boolean;
  category:
    | "blackhole"
    | "wormhole"
    | "white_hole"
    | "gas_giant"
    | "volcanic"
    | "terrestrial"
    | "ice"
    | "desert"
    | "binary_star"
    | "pulsar"
    | "nebula_world"
    | "stellar_nursery"
    | "protoplanetary_disk"
    | "rogue_planet"
    | "super_earth";
  position: [number, number, number];
  radius: number;
  interactionRange: number; // world units for distant sensor lock
  massGM: number; // Newtonian gravitational parameter in simulation units
  luminosity: number; // Radiative flux & photon/wind pressure strength
  magnetosphere: number; // 0..1 magnetic belt strength
  emittedHeatC: number; // Surface/core thermal signature (°C)
  isRelativisticSource?: boolean;
  accentColor: string;
  atmosphere: string;
  surfaceNotes: string;
  observationSummary: string;
  hazard: HazardType;
  hazardLabel: string;
  hasRings?: boolean;
  ringColors?: [string, string];
  moons?: Array<{ name: string; radius: number; distance: number; speed: number; color: string }>;
  // Fixed Keplerian orbital telemetry (Sector 3: Ignis-Alpha Chaos System)
  orbitRadiusAU?: number;
  orbitalSpeedKms?: number;
  orbitOrder?: number;
  orbitStatusLabel?: string;
  orbitParentId?: string;
  orbitWorldRadius?: number;
  orbitSoiWorld?: number;
}

export const WORLD_TO_AU = 5; // 1 world unit = 5 AU
export const BLACK_HOLE_DANGER_AU = 500; // 100 world units
export const BLACK_HOLE_PHOTOSPHERE_AU = 220; // 44 world units
export const BLACK_HOLE_HORIZON_AU = 95; // 19 world units (Event Horizon threshold)
export const WORMHOLE_SENSOR_RANGE_AU = 360; // 72 world units
export const WORMHOLE_ENTRY_AU = 92; // 18.4 world units (auto-entry throat)

export const SAFE_SPAWN_POSITION: [number, number, number] = [96, 10, 42];
export const WHITE_HOLE_POSITION: [number, number, number] = [132, 12, 68];
export const SECTOR2_SPAWN_POSITION: [number, number, number] = [94, 12, 46];

export const CELESTIAL_BODIES: CelestialBodyData[] = [
  {
    id: "gargantua",
    name: "Gargantua / Cygnus X-Prime",
    subtitle: "Süper Kütleli Kara Delik · Ana Keşif Hedefi",
    systemName: "Merkez Tekillik",
    isPrimaryTarget: true,
    category: "blackhole",
    position: [0, 0, 0],
    radius: 14,
    interactionRange: 105,
    massGM: 85000,
    luminosity: 0.95,
    magnetosphere: 0.9,
    emittedHeatC: 1100,
    isRelativisticSource: true,
    accentColor: "#F59E0B",
    atmosphere: "Yığılma Diski (Aşırı Isınmış Plazma) · Foton Küresi · Olay Ufku",
    surfaceNotes:
      "Işığın bile kaçamadığı olay ufku ve kütleçekimsel merceklenmeyle bükülen ışık halkası.",
    observationSummary:
      "Sektörün kalbindeki asıl keşif hedefi. 500 AU altında zaman genişlemesi ve sensör sapması başlar; 95 AU olay ufku geçildiğinde içerideki evren tamamen bilinmezdir.",
    hazard: "gravity",
    hazardLabel: "Ekstrem Kütleçekimi & Zaman Kayması",
  },
  {
    id: "aethelgard",
    name: "Aethelgard",
    subtitle: "Dev Halkalı Gaz Devi · Uzak Gözlem Noktası",
    systemName: "Cygnus Çekirdek Sektörü",
    category: "gas_giant",
    position: [-165, 18, -75],
    radius: 17,
    interactionRange: 64,
    massGM: 14500,
    luminosity: 0,
    magnetosphere: 0.85,
    emittedHeatC: -110,
    accentColor: "#E5A96D",
    atmosphere: "Hidrojen, Helyum, Amonyak ve Metan Fırtına Kuşakları",
    surfaceNotes:
      "Buz ve kaya halkalarıyla çevrili dev gaz küresi. Katı yüzeyi bulunmaz; yalnızca uzaktan gözlemlenir.",
    observationSummary:
      "Uzak sensörler ekvator çevresinde devasa amonyak fırtınaları, güçlü manyetik kuşaklar ve çok katmanlı halka yansımaları saptıyor.",
    hazard: "none",
    hazardLabel: "Uzak Gözlem · Güçlü Manyetosfer",
    hasRings: true,
    ringColors: ["#D9C3A3", "#7C6A55"],
    moons: [
      { name: "Tethys-A", radius: 1.7, distance: 32, speed: 0.35, color: "#9CA3AF" },
      { name: "Boreal-B", radius: 1.3, distance: 39, speed: -0.24, color: "#CBD5E1" },
      { name: "Kallisto-C", radius: 1.1, distance: 45, speed: 0.18, color: "#B8A99A" },
    ],
  },
  {
    id: "vulcanis",
    name: "Vulcanis",
    subtitle: "Volkanik Lav Dünyası · Aktif Gelgit Sıyrılması",
    systemName: "Cygnus Çekirdek Sektörü",
    category: "volcanic",
    position: [-76, -5, 54],
    radius: 10.5,
    interactionRange: 58,
    massGM: 4200,
    luminosity: 0.22,
    magnetosphere: 0.2,
    emittedHeatC: 680,
    accentColor: "#F97316",
    atmosphere: "Sıyrılan Kükürt-Karbondioksit Üst Atmosferi ve Volkanik Kül İzi",
    surfaceNotes:
      "Kara deliğin kütleçekimine yenik düşen üst atmosferi ve gaz katmanları gezegenden sıyrılarak dönen akışa karışıp parlak bir plazma şeridine dönüşür; arkasında sönükleşen bir gaz ve toz izi kalır.",
    observationSummary:
      "Termal sensörler Vulcanis'in Gargantua'ya doğru yavaşça yaklaştığını, kopan sıcak gazın parlak bir plazma şeridi halinde yığılma diskine aktığını doğruluyor.",
    hazard: "heat",
    hazardLabel: "Aktif Gelgit Sıyrılması · Dış Gözlem",
  },
  {
    id: "veriditas",
    name: "Veriditas",
    subtitle: "Okyanus ve Kara Gezegeni · Uzak Gözlem Noktası",
    systemName: "Cygnus Çekirdek Sektörü",
    category: "terrestrial",
    position: [120, 6, 15],
    radius: 11.5,
    interactionRange: 54,
    massGM: 4800,
    luminosity: 0,
    magnetosphere: 0.45,
    emittedHeatC: 18,
    accentColor: "#10B981",
    atmosphere: "Azot-Oksijen Dengeli · Yoğun Beyaz Bulut Örtüsü",
    surfaceNotes:
      "Mavi okyanuslar ve yeşil kıtalar dış uzaydan net biçimde seçilir. Bu rotada yalnızca uzaktan gözlemlenir.",
    observationSummary:
      "Spektrometre atmosferde su buharı ve oksijen dengesi okuyor. Güvenli referans noktası olarak arkada bırakılıp merkeze uçulabilir.",
    hazard: "none",
    hazardLabel: "Uzak Gözlem · Güvenli Referans Noktası",
    moons: [{ name: "Selene-V", radius: 1.9, distance: 22, speed: 0.4, color: "#CBD5E1" }],
  },
  {
    id: "kryos9",
    name: "Kryos-9",
    subtitle: "Buzul & Kristal Gezegen · Uzak Gözlem Noktası",
    systemName: "Cygnus Çekirdek Sektörü",
    category: "ice",
    position: [185, 24, -115],
    radius: 11,
    interactionRange: 54,
    massGM: 3900,
    luminosity: 0,
    magnetosphere: 0.25,
    emittedHeatC: -175,
    accentColor: "#38BDF8",
    atmosphere: "İnce ve Dondurucu Metan-Azot Örtüsü",
    surfaceNotes:
      "Çatlak buz tabakaları ve ince buz halkasıyla ışığı yansıtan donmuş dünya. Yüzey keşfi yapılmaz.",
    observationSummary:
      "Optik tarama kilometrelerce kalınlıkta buz yarıkları ve yansıtıcı kristal halkalar tespit ediyor.",
    hazard: "cold",
    hazardLabel: "Uzak Gözlem · Dondurucu Albedo",
    hasRings: true,
    ringColors: ["#BAE6FD", "#38BDF8"],
    moons: [
      { name: "Glacies-1", radius: 1.4, distance: 24, speed: 0.32, color: "#E0F2FE" },
      { name: "Rime-2", radius: 1.1, distance: 30, speed: -0.22, color: "#93C5FD" },
    ],
  },
  {
    id: "oros",
    name: "Aethelis / Oros",
    subtitle: "Paslı Çöl & Kanyon Dünyası · Uzak Gözlem Noktası",
    systemName: "Cygnus Çekirdek Sektörü",
    category: "desert",
    position: [175, -12, 115],
    radius: 10,
    interactionRange: 54,
    massGM: 3400,
    luminosity: 0,
    magnetosphere: 0.12,
    emittedHeatC: 25,
    accentColor: "#EA580C",
    atmosphere: "İnce Karbondioksit Atmosferi · Yüksek İrtifa Toz Bulutları",
    surfaceNotes:
      "Demir oksit zengini kızıl çöller ve devasa tektonik kanyon izleri uzaktan gözlemlenir.",
    observationSummary:
      "Kızılötesi taramada derin kanyon yarığı ve asteroit uydular görülüyor; yüzey inişi kapalıdır.",
    hazard: "dust",
    hazardLabel: "Uzak Gözlem · İnce Toz Örtüsü",
    moons: [
      { name: "Phobos-O", radius: 1.1, distance: 19, speed: 0.55, color: "#A88B73" },
      { name: "Deimos-R", radius: 0.9, distance: 25, speed: -0.35, color: "#8C735B" },
    ],
  },
  {
    id: "solara",
    name: "Solara İkili Yıldız Sistemi",
    subtitle: "İkili Güneş & Alacakaranlık Gezegeni (Nyx-4)",
    systemName: "Dış Sektör",
    isNewSystem: true,
    category: "binary_star",
    position: [295, 34, -235],
    radius: 13,
    interactionRange: 64,
    massGM: 38000,
    luminosity: 2.2,
    magnetosphere: 0.75,
    emittedHeatC: 1450,
    accentColor: "#60A5FA",
    atmosphere: "Çift Yıldız Plazma Rüzgarı",
    surfaceNotes:
      "Mavi dev Solara-A ve kehribar cüce Solara-B birbirinin etrafında dönen uzak bir yıldız sistemidir.",
    observationSummary:
      "Uzak gözlem verisi yoğun ışınım basıncı, güneş rüzgarı ve alacakaranlık gezegeni Nyx-4'ü gösteriyor.",
    hazard: "heat",
    hazardLabel: "Uzak Gözlem · Yüksek Işınım & Güneş Rüzgarı",
    moons: [{ name: "Nyx-4", radius: 4.5, distance: 34, speed: 0.25, color: "#6366F1" }],
  },
  {
    id: "pulsar_vela",
    name: "Pulsar-Vela & Obsidian-7",
    subtitle: "Manyetize Nötron Yıldızı",
    systemName: "Dış Sektör",
    isNewSystem: true,
    category: "pulsar",
    position: [-285, 28, -225],
    radius: 8.5,
    interactionRange: 64,
    massGM: 46000,
    luminosity: 1.15,
    magnetosphere: 1.0,
    emittedHeatC: 850,
    isRelativisticSource: true,
    accentColor: "#A78BFA",
    atmosphere: "Dönen Gama Işın Demetleri",
    surfaceNotes:
      "Hızla dönen nötron yıldızı ve yörüngesindeki karanlık elmas gezegen Obsidian-7 uzaktan izlenir.",
    observationSummary:
      "Radyo sensörleri düzenli nötron atımları, yoğun manyetosfer parıltısı ve yüksek sensör paraziti kaydediyor.",
    hazard: "radiation",
    hazardLabel: "Uzak Gözlem · Yoğun Radyasyon & Manyetik Alan",
    moons: [{ name: "Obsidian-7", radius: 4.8, distance: 30, speed: 0.42, color: "#312E81" }],
  },
  {
    id: "elysium",
    name: "Thalassa-X & Elysium Bulutsusu",
    subtitle: "Biyolüminesans Dış Okyanus Dünyası",
    systemName: "Dış Sektör",
    isNewSystem: true,
    category: "nebula_world",
    position: [15, -24, 290],
    radius: 12.5,
    interactionRange: 64,
    massGM: 5200,
    luminosity: 0.12,
    magnetosphere: 0.4,
    emittedHeatC: 22,
    accentColor: "#2DD4BF",
    atmosphere: "İyonize Turkuaz Bulutsu",
    surfaceNotes:
      "Güney ufkundaki bulutsu içinde parlayan biyolüminesans okyanus dünyası.",
    observationSummary:
      "Uzak optik gözlem bulutsu gazları arasında turkuaz ışık şeritleri saptıyor.",
    hazard: "none",
    hazardLabel: "Uzak Gözlem · Dış Bulutsu",
    moons: [{ name: "Elysium İşareti", radius: 1.8, distance: 26, speed: 0.3, color: "#2DD4BF" }],
  },
];

export const SECTOR_2_BODIES: CelestialBodyData[] = [
  {
    id: "white_hole",
    name: "Ak Delik (White Hole Çıkış Kaynağı)",
    subtitle: "Tek Yönlü Kozmik Püskürtme · Hiçbir Madde İçeri Giremez",
    systemName: "Yeni Doğan Kozmos Eşiği",
    sector: "sector2",
    isWhiteHole: true,
    category: "white_hole",
    position: WHITE_HOLE_POSITION,
    radius: 15,
    interactionRange: 80,
    massGM: 0,
    luminosity: 2.8,
    magnetosphere: 0.85,
    emittedHeatC: 1650,
    isRelativisticSource: true,
    accentColor: "#F8FAFC",
    atmosphere: "Kör Edici Plazma Püskürmesi · Negatif Çekim Bariyeri",
    surfaceNotes:
      "Gargantua tekilliğindeki gizli Solucan Deliğinin diğer ucudur. Hiçbir madde veya ışık içeri giremez; yalnızca milyarlarca ton kozmik madde, plazma ve saf enerji püskürtür.",
    observationSummary:
      "Sensörler dışarıya doğru durdurulamaz bir püskürtme dalgası ve yeni evreni besleyen sıcak madde akışı kaydediyor. Geri dönüş imkânsızdır.",
    hazard: "radiation",
    hazardLabel: "Tek Yönlü Ak Delik Bariyeri · Geri Dönüş Yok",
  },
  {
    id: "s2_binary",
    name: "Lyra-Prime İkili Yıldız Sistemi",
    subtitle: "Mavi Dev & Altın Eş Yıldız · Plazma Köprüsü",
    systemName: "Andromeda-Eşiği Sektörü",
    sector: "sector2",
    isPrimaryTarget: true,
    category: "binary_star",
    position: [-142, 20, -112],
    radius: 15,
    interactionRange: 72,
    massGM: 42000,
    luminosity: 2.45,
    magnetosphere: 0.72,
    emittedHeatC: 1480,
    accentColor: "#60A5FA",
    atmosphere: "Çift Yıldız Koronası ve Lagrange Plazma Köprüsü",
    surfaceNotes:
      "Ortak kütle merkezi etrafında dans eden parlak mavi-beyaz dev yıldız ile kehribar eş yıldız arasında sürekli sıcak plazma akışı gerçekleşir.",
    observationSummary:
      "Yüksek ışınım basıncı, şiddetli güneş rüzgârı ve iki yıldızı birbirine bağlayan parlak plazma arkı izleniyor.",
    hazard: "heat",
    hazardLabel: "Yoğun Çift Yıldız Işınımı & Güneş Rüzgârı",
    moons: [{ name: "Lyra-C", radius: 3.4, distance: 38, speed: 0.28, color: "#93C5FD" }],
  },
  {
    id: "s2_magnetar",
    name: "SGR-Vega Pulsar / Magnetar",
    subtitle: "Aşırı Manyetize Nötron Yıldızı · Göreli Jetler",
    systemName: "Andromeda-Eşiği Sektörü",
    sector: "sector2",
    category: "pulsar",
    position: [188, 24, -142],
    radius: 9.5,
    interactionRange: 70,
    massGM: 48000,
    luminosity: 1.35,
    magnetosphere: 1.0,
    emittedHeatC: 940,
    isRelativisticSource: true,
    accentColor: "#C084FC",
    atmosphere: "Katrilion Gauss Manyetik Dipol Arkları & Gama Jetleri",
    surfaceNotes:
      "Evrendeki en güçlü manyetik alanlardan birine sahip hızla dönen magnetar; kutuplarından uzaya mor-camgöbeği senkrotron ışın demetleri püskürtür.",
    observationSummary:
      "Sensörlerde keskin elektromanyetik atımlar, manyetik alan yayları ve yüksek enerji paraziti saptanıyor.",
    hazard: "radiation",
    hazardLabel: "Ekstrem Manyetosfer & Radyasyon Atımları",
    moons: [{ name: "Ferro-1", radius: 2.8, distance: 30, speed: 0.48, color: "#6366F1" }],
  },
  {
    id: "s2_nursery",
    name: "Orionis-B Bulut Çekirdeği",
    subtitle: "Gaz-Toz Çöküşü & Şok Dalgası Yıldız Doğum Nebulası",
    systemName: "Andromeda-Eşiği Sektörü",
    sector: "sector2",
    isFormationSite: true,
    category: "stellar_nursery",
    position: [58, 10, -28],
    radius: 15,
    interactionRange: 84,
    massGM: 19500,
    luminosity: 0.45,
    magnetosphere: 0.35,
    emittedHeatC: 110,
    accentColor: "#F472B6",
    atmosphere: "Çöken Moleküler Hidrojen Bulutu · Ağır Element Zenginleşmesi",
    surfaceNotes:
      "Ak Delikten veya yakın yıldızlardan saçılan enerji ve plazma dalgaları bu soğuk gaz-toz çekirdeğini sıkıştırarak kütleçekimsel çökmeyi, ön yıldızı ve yeni gezegen diskini tetikleyebilir.",
    observationSummary:
      "Kızılötesi taramada merkeze doğru çöken gaz filamentleri, ısınan çekirdek yoğunlaşması ve zaman ilerledikçe disk-gezegen oluşum aşamaları izleniyor.",
    hazard: "dust",
    hazardLabel: "Aktif Bulut Çökmesi & Şok Sıkıştırması",
  },
  {
    id: "s2_protoplanetary",
    name: "Aurelia Protogezegeni & Protoplaneter Diski",
    subtitle: "Sıfırdan Doğan Akkor Protogezegen · Disk Boşluğu (Gap)",
    systemName: "Andromeda-Eşiği Sektörü",
    sector: "sector2",
    isPrimaryTarget: true,
    isFormationSite: true,
    category: "protoplanetary_disk",
    position: [-28, 2, -36],
    radius: 14,
    interactionRange: 92,
    massGM: 26000,
    luminosity: 1.5,
    magnetosphere: 0.48,
    emittedHeatC: 1120,
    accentColor: "#F97316",
    atmosphere: "Sarmal Gaz-Toz Akresyon Kolları · Magma Okyanusu · İlkel Gaz Kabuğu",
    surfaceNotes:
      "Ak Delikten fırlayan madde ve ağır element dalgaları genç yıldızın etrafındaki diski sıkıştırarak sıfırdan bir protogezegen doğurmuştur. Diskte oyulan boşluğun kalbinde yer alan bu akkor kor küre, çarpan gezegenimsilerle lav patlamaları yaşayıp zamanla kabuk bağlar ve ilk atmosferini kurar.",
    observationSummary:
      "Sensörler yoğun kızılötesi ışıma, sürekli meteor bombardımanı, sarmal madde akışı ve dört evreli gezegen soğuma sürecini kaydediyor.",
    hazard: "heat",
    hazardLabel: "Aktif Protogezegen Doğumu · Disk Türbülansı",
  },
  {
    id: "s2_rogue",
    name: "Nyx-Errant (Yetim Gezegen)",
    subtitle: "Yıldızsız Gezgin Karanlık Dünya · Biyolüminesans Yarıklar",
    systemName: "Andromeda-Eşiği Sektörü",
    sector: "sector2",
    category: "rogue_planet",
    position: [-176, -16, 98],
    radius: 11.5,
    interactionRange: 64,
    massGM: 6400,
    luminosity: 0.05,
    magnetosphere: 0.38,
    emittedHeatC: -162,
    accentColor: "#818CF8",
    atmosphere: "Donmuş Hidrojen Pusları · İç Isıyla Parlayan Tektonik Yarıklar",
    surfaceNotes:
      "Ana yıldız sisteminden fırlatılıp yıldızlararası boşlukta tek başına süzülen yetim gezegen; dış kabuğu buzla kaplı olsa da çekirdek ısısı derin yarıklarından turkuaz-mor ışık sızdırır.",
    observationSummary:
      "Dış sıcaklık aşırı düşük (-162°C); yüzey yarıklarından yükselen jeotermal parıltı ve zayıf aurora halkaları gözlemleniyor.",
    hazard: "cold",
    hazardLabel: "Yıldızsız Derin Soğuk · Jeotermal Parıltı",
  },
  {
    id: "s2_superearth",
    name: "Gaia-Majestik (Süper Dünya & Halkalı Gezegen)",
    subtitle: "Kristal Buz Halkalı Dev Yaşanabilir Dünya",
    systemName: "Andromeda-Eşiği Sektörü",
    sector: "sector2",
    category: "super_earth",
    position: [22, 10, 162],
    radius: 15.5,
    interactionRange: 72,
    massGM: 12800,
    luminosity: 0,
    magnetosphere: 0.68,
    emittedHeatC: 24,
    accentColor: "#34D399",
    atmosphere: "Zengin Azot-Oksijen Atmosferi · İnce Kristal Buz Halkaları",
    surfaceNotes:
      "Dünya'nın birkaç katı kütleli zümrüt okyanuslu ve geniş kıtalı süper dünya; yörüngesinde ince buz kristallerinden oluşan parlak çok katmanlı halkalar taşır.",
    observationSummary:
      "Dengeli sıcaklık (24°C), yüksek solar yansıma, su buharı izleri ve halka düzlemi boyunca dans eden iki doğal uydu tespit edildi.",
    hazard: "none",
    hazardLabel: "Dengeli Biyosfer · Kristal Halka Sistemi",
    hasRings: true,
    ringColors: ["#67E8F9", "#34D399"],
    moons: [
      { name: "Thalia-1", radius: 1.9, distance: 44, speed: 0.34, color: "#A7F3D0" },
      { name: "Orionis-2", radius: 1.4, distance: 52, speed: -0.22, color: "#BAE6FD" },
    ],
  },
];

export const IGNIS_KEPLER_CONSTANT = 0.0208; // rad/s at 1.0 AU (exact Kepler 3rd Law: omega = K / a^1.5)

export const SECTOR_3_BODIES: CelestialBodyData[] = [
  {
    id: "s3_ignis_alpha",
    name: "YENİ YILDIZ: IGNIS-ALPHA",
    subtitle: "Sistem Merkezi · Aydınlık Genç Yıldız",
    systemName: "Ignis-Alpha Sistemi",
    isPrimaryTarget: true,
    isNewSystem: true,
    category: "binary_star",
    position: [0, 0, 0],
    radius: 19.5,
    interactionRange: 110,
    massGM: 62000,
    luminosity: 1.65,
    magnetosphere: 0.78,
    emittedHeatC: 1280,
    isRelativisticSource: false,
    accentColor: "#FDE047",
    atmosphere: "Genç Hidrojen-Helyum Plazması ve Koronal Döngüler",
    surfaceNotes:
      "Kaos sisteminin mutlak kütle merkezi olan genç ve parlak yıldız. Tüm volkanik gezegenler sabit AU yörüngelerinde Ignis-Alpha çevresinde saat yönünün tersine (prograde) dolanır.",
    observationSummary:
      "Ignis-Alpha'nın kütleçekimi sistemdeki tüm gezegenlerin Kepler yasalarına uygun kararlı yörünge mesafelerini koruyor.",
    hazard: "heat",
    hazardLabel: "Sistem Merkezi · Yüksek Yıldız Işınımı",
    orbitRadiusAU: 0,
    orbitalSpeedKms: 0,
    orbitOrder: 0,
    orbitStatusLabel: "Merkez",
    orbitWorldRadius: 0,
    orbitSoiWorld: 60,
  },
  {
    id: "s3_ignis_minor",
    name: "IGNIS-MINOR",
    subtitle: "0.30 AU · En İç Yörünge · Yoğun Taç Alevli",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [0, 0, -64],
    radius: 10.8,
    interactionRange: 62,
    massGM: 4600,
    luminosity: 0.42,
    magnetosphere: 0.45,
    emittedHeatC: 980,
    accentColor: "#F59E0B",
    atmosphere: "Dev Taç Alev Sütunları ve Akkor Silikat Buharı",
    surfaceNotes:
      "Ignis-Alpha'ya en yakın yörüngede (0.30 AU) aşırı sıcaklık altında Kepler hızıyla en hızlı dolanan, yüzeyinden altın-turuncu taç alevleri fışkıran magma gezegeni.",
    observationSummary:
      "Sabit 0.30 AU en iç yörüngede 54.4 km/s hızla saat yönünün tersine dolanıyor; sürekli koronal alev patlamaları saptanıyor.",
    hazard: "heat",
    hazardLabel: "Aşırı Sıcak · En Hızlı Yörünge (0.30 AU)",
    orbitRadiusAU: 0.3,
    orbitalSpeedKms: 54.4,
    orbitOrder: 1,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 64,
    orbitSoiWorld: 34,
  },
  {
    id: "s3_vulkora",
    name: "VULKORA",
    subtitle: "0.60 AU · İç Yörünge · Alev Püskürtmeli",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [-81, 0, -71],
    radius: 10.5,
    interactionRange: 64,
    massGM: 3800,
    luminosity: 0.24,
    magnetosphere: 0.18,
    emittedHeatC: 760,
    accentColor: "#F97316",
    atmosphere: "Basınçlı Kükürt Gazı ve Radyal Alev Püskürmeleri",
    surfaceNotes:
      "Sabit 0.60 AU iç yörüngede hızlı dolanan; derin kraterlerinden eşzamanlı lav jetleri ve yanardağ dumanı püskürten volkanik dünya.",
    observationSummary:
      "Kepler hızı 38.5 km/s; yörünge mesafesi Ignis-Alpha'dan 0.60 AU olarak kesin biçimde korunuyor.",
    hazard: "heat",
    hazardLabel: "Aktif Alev Püskürmesi · İç Yörünge",
    orbitRadiusAU: 0.6,
    orbitalSpeedKms: 38.5,
    orbitOrder: 2,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 108,
    orbitSoiWorld: 36,
  },
  {
    id: "s3_pyro_terra",
    name: "PYRO-TERRA",
    subtitle: "1.10 AU · Ana Yörünge · Merkezi Magma Gezegeni",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [46, 0, 178],
    radius: 21.0,
    interactionRange: 105,
    massGM: 12500,
    luminosity: 0.38,
    magnetosphere: 0.35,
    emittedHeatC: 860,
    accentColor: "#FB923C",
    atmosphere: "Akkor Silikat Buharı, Volkanik Dumanlar ve İnce Enkaz Halkası",
    surfaceNotes:
      "Terra-Infernus ve Pyroxis'in çarpışması sonrası oluşan ana gezegen; kütleçekimiyle bağlı uydusu Pyroluna ile aralarındaki mesafeyi koruyarak 1.10 AU yörüngesinde birlikte döner.",
    observationSummary:
      "Yörünge: Pyro-Terra - 1.10 AU, Kararlı (28.4 km/s). Çevresinde ince enkaz halkası ve eşlikçi uydu Pyroluna yer alır.",
    hazard: "heat",
    hazardLabel: "Ana Yörünge · Enkaz Halkası (1.10 AU)",
    orbitRadiusAU: 1.1,
    orbitalSpeedKms: 28.4,
    orbitOrder: 3,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 184,
    orbitSoiWorld: 56,
  },
  {
    id: "s3_pyroxis",
    name: "PYROXIS",
    subtitle: "Çarpışan Lav Gezegeni (Birleşme Öncesi)",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [64, 2, 184],
    radius: 10.5,
    interactionRange: 64,
    massGM: 4600,
    luminosity: 0.28,
    magnetosphere: 0.2,
    emittedHeatC: 790,
    accentColor: "#F97316",
    atmosphere: "Sıyrılan Kül Bulutları ve Erimiş Kaya Plazması",
    surfaceNotes:
      "1.10 AU ana yörüngesinde Terra-Infernus'a çarparak Pyro-Terra'yı ve erimiş kabuktan kopan Pyroluna uydusunu ortaya çıkaran lav gezegeni.",
    observationSummary:
      "Birleşme tamamlandığında kütlesi tamamen Pyro-Terra çekirdeğine katılır.",
    hazard: "heat",
    hazardLabel: "Aktif Çarpışma · Şok Dalgası",
    orbitRadiusAU: 1.1,
    orbitalSpeedKms: 28.4,
    orbitOrder: 3,
    orbitStatusLabel: "Birleşiyor",
    orbitParentId: "s3_pyro_terra",
    orbitWorldRadius: 0,
    orbitSoiWorld: 30,
  },
  {
    id: "s3_pyroluna",
    name: "PYROLUNA",
    subtitle: "1.10 AU Sistemi · Pyro-Terra Uydusu",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [80, 0, 198],
    radius: 6.8,
    interactionRange: 54,
    massGM: 2200,
    luminosity: 0.16,
    magnetosphere: 0.12,
    emittedHeatC: 610,
    accentColor: "#FDBA74",
    atmosphere: "Kopma İzi Taşıyan Silikat Buharı ve Kül Kraterleri",
    surfaceNotes:
      "Terra-Infernus'un erimiş kabuğundan kopup fırlatıldıktan sonra Pyro-Terra ile arasındaki mesafeyi kesin olarak koruyarak 1.10 AU ana yörüngesinde birlikte dönen kızgın çekirdekli uydu.",
    observationSummary:
      "Pyro-Terra çevresinde prograde yörüngede kararlı dönüşünü kesintisiz sürdürüyor.",
    hazard: "dust",
    hazardLabel: "Kararlı Uydu Yörüngesi · Magma Kraterleri",
    orbitRadiusAU: 1.1,
    orbitalSpeedKms: 28.4,
    orbitOrder: 3,
    orbitStatusLabel: "Kararlı (Uydu)",
    orbitParentId: "s3_pyro_terra",
    orbitWorldRadius: 38,
    orbitSoiWorld: 26,
  },
  {
    id: "s3_fulgur_ix",
    name: "FULGUR-IX",
    subtitle: "1.80 AU · Orta-Dış Yörünge · Mavi Plazma Çatlaklı",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [-144, 0, 221],
    radius: 12.8,
    interactionRange: 72,
    massGM: 4100,
    luminosity: 0.28,
    magnetosphere: 0.78,
    emittedHeatC: 710,
    accentColor: "#38BDF8",
    atmosphere: "İyonize Mavi Plazma Deşarjları ve Yoğun Kül Sütunu",
    surfaceNotes:
      "Sabit 1.80 AU orta-dış yörüngede orta hızda dolanan; kırık kabuğunda elektrik mavisi plazma şimşekleri çakan gezegen.",
    observationSummary:
      "Yörünge hızı 22.2 km/s; Ignis-Alpha'dan 1.80 AU mesafesini kararlı biçimde koruyor.",
    hazard: "radiation",
    hazardLabel: "Mavi Plazma Deşarjı · 1.80 AU",
    orbitRadiusAU: 1.8,
    orbitalSpeedKms: 22.2,
    orbitOrder: 4,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 264,
    orbitSoiWorld: 42,
  },
  {
    id: "s3_cineris",
    name: "CINERIS",
    subtitle: "2.60 AU · Dış Yörünge · Koyu Kül Bulutlu",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [269, 0, 217],
    radius: 12.2,
    interactionRange: 70,
    massGM: 3600,
    luminosity: 0.14,
    magnetosphere: 0.16,
    emittedHeatC: 540,
    accentColor: "#9CA3AF",
    atmosphere: "Yoğun Koyu Kül ve Volkanik İs Bulutları",
    surfaceNotes:
      "Sabit 2.60 AU dış yörüngede yavaşça dolanan, koyu kül bulutlarıyla kaplı dış dünya.",
    observationSummary:
      "Kepler hızı 18.5 km/s; Ignis-Alpha'ya 2.60 AU mesafede kararlı dış yörünge.",
    hazard: "dust",
    hazardLabel: "Koyu Kül Bulutu · Dış Yörünge (2.60 AU)",
    orbitRadiusAU: 2.6,
    orbitalSpeedKms: 18.5,
    orbitOrder: 5,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 346,
    orbitSoiWorld: 44,
  },
  {
    id: "s3_caldera_1",
    name: "CALDERA-1",
    subtitle: "3.55 AU · En Dış Bölge · Küçük Lav Küresi",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [-413, 0, -110],
    radius: 7.6,
    interactionRange: 56,
    massGM: 1400,
    luminosity: 0.12,
    magnetosphere: 0.08,
    emittedHeatC: 620,
    accentColor: "#FB923C",
    atmosphere: "İnce Sıcak Silikat ve Kükürt Buharı",
    surfaceNotes:
      "En dış asteroit kuşağının iç sınırında (3.55 AU) yavaşça dolanan küçük volkanik lav küresi.",
    observationSummary:
      "Kepler hızı 15.8 km/s; sabit 3.55 AU dağınık dış yörünge.",
    hazard: "heat",
    hazardLabel: "Dış Bölge Lav Küresi (3.55 AU)",
    orbitRadiusAU: 3.55,
    orbitalSpeedKms: 15.8,
    orbitOrder: 6,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 428,
    orbitSoiWorld: 32,
  },
  {
    id: "s3_caldera_2",
    name: "CALDERA-2",
    subtitle: "3.85 AU · En Dış Bölge · Küçük Lav Küresi",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [132, 0, -442],
    radius: 6.8,
    interactionRange: 56,
    massGM: 1100,
    luminosity: 0.1,
    magnetosphere: 0.06,
    emittedHeatC: 580,
    accentColor: "#FDBA74",
    atmosphere: "Soğuyan Kül Örtüsü ve Sıcak Krater Cepleri",
    surfaceNotes:
      "En dış asteroit kuşağının ortasında (3.85 AU) yavaşça dolanan küçük lav dünyası.",
    observationSummary:
      "Kepler hızı 15.2 km/s; Ignis-Alpha'dan 3.85 AU uzaklıkta kararlı dönüş.",
    hazard: "heat",
    hazardLabel: "Dış Bölge Lav Küresi (3.85 AU)",
    orbitRadiusAU: 3.85,
    orbitalSpeedKms: 15.2,
    orbitOrder: 6,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 462,
    orbitSoiWorld: 32,
  },
  {
    id: "s3_solfatara",
    name: "SOLFATARA",
    subtitle: "4.20 AU · En Dış Bölge · Küçük Lav Küresi",
    systemName: "Ignis-Alpha Sistemi",
    isNewSystem: true,
    category: "volcanic",
    position: [-432, 0, 248],
    radius: 6.4,
    interactionRange: 56,
    massGM: 980,
    luminosity: 0.15,
    magnetosphere: 0.08,
    emittedHeatC: 690,
    accentColor: "#F97316",
    atmosphere: "Yoğun Kükürt ve Magma Gazı Örtüsü",
    surfaceNotes:
      "Sistemin en dış sınırında (4.20 AU) asteroit kuşağıyla birlikte en yavaş dolanan küçük kızgın lav küresi.",
    observationSummary:
      "Kepler hızı 14.5 km/s; Ignis-Alpha'dan 4.20 AU mesafede kararlı dış yörünge.",
    hazard: "heat",
    hazardLabel: "En Dış Lav Küresi (4.20 AU)",
    orbitRadiusAU: 4.2,
    orbitalSpeedKms: 14.5,
    orbitOrder: 6,
    orbitStatusLabel: "Kararlı",
    orbitParentId: "s3_ignis_alpha",
    orbitWorldRadius: 498,
    orbitSoiWorld: 32,
  },
];

export function getBodiesForSector(sector: SectorId): CelestialBodyData[] {
  if (sector === "sector3") return SECTOR_3_BODIES;
  return sector === "sector1" ? CELESTIAL_BODIES : SECTOR_2_BODIES;
}

export const ALL_UNIVERSE_BODIES: CelestialBodyData[] = [
  ...CELESTIAL_BODIES,
  ...SECTOR_2_BODIES,
  ...SECTOR_3_BODIES,
];

export const HORIZON_PHENOMENA_BODIES: CelestialBodyData[] = [
  {
    id: "horizon_star",
    name: "Doğan Yıldız (Olay Ufku Protostarı)",
    subtitle: "Olay Ufku İçinde Yıldız Oluşumu",
    systemName: "Olay Ufku İçi",
    isPrimaryTarget: true,
    category: "binary_star",
    position: [0, 3, -10],
    radius: 8,
    interactionRange: 90,
    massGM: 22000,
    luminosity: 1.6,
    magnetosphere: 0.7,
    emittedHeatC: 1150,
    isRelativisticSource: true,
    accentColor: "#F59E0B",
    atmosphere: "Çöken Hidrojen-Helyum Plazması ve Bipolar Jetler",
    surfaceNotes:
      "Kütleçekimsel sıkışma altında çöken gaz bulutunun çekirdek füzyonunu ateşlemesiyle olay ufkunun tam kalbinde doğan genç yıldız.",
    observationSummary:
      "Yüksek enerjili plazma konveksiyonu çevresine ağır elementler ve sıcak ışık dalgaları yayıyor.",
    hazard: "heat",
    hazardLabel: "Aktif Yıldız Doğumu · Çekirdek Füzyonu",
  },
  {
    id: "horizon_rock",
    name: "Kanunla Oluşan Kaya Parçası",
    subtitle: "Termo-Kuantum Yoğunlaşma Kanunu Ürünü",
    systemName: "Olay Ufku İçi",
    category: "desert",
    position: [18, 0, 6],
    radius: 4.5,
    interactionRange: 90,
    massGM: 450,
    luminosity: 0,
    magnetosphere: 0.25,
    emittedHeatC: 45,
    accentColor: "#38BDF8",
    atmosphere: "Yoğunlaşan Ağır Element Tozu ve Kuantum Bağ Alanı",
    surfaceNotes:
      "Kanun: Doğan yıldızın dış diskinden savrulan silikon, demir ve karbon kalıntıları, olay ufkunun zaman bükümü altında anında soğuyup kristal damarlarla kenetlenerek katı bir kaya parçası oluşturur.",
    observationSummary:
      "Küçük mineral tanecikleri mavi-kehribar kanun halkası içinde spiral çizerek çekirdeğe kaynaklanıyor.",
    hazard: "none",
    hazardLabel: "Evren Kanunu · Madde Yoğunlaşması",
  },
];



