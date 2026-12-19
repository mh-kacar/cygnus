import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const app = express();
app.use(express.json({ limit: "1mb" }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error("GEMINI_API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

function mapAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw === "GEMINI_API_KEY_MISSING" || raw.includes("API_KEY_INVALID") || raw.includes("400")) {
    return {
      status: 503,
      message:
        "Gemini API anahtarı eksik veya geçersiz. Lütfen AI Studio Settings > Secrets panelinden GEMINI_API_KEY değerini kontrol edin.",
    };
  }
  if (raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: "Gemini API erişimi reddedildi. Secrets panelindeki API anahtarı izinlerini kontrol edin.",
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: "Gemini API istek kotası aşıldı. Kısa bir süre sonra tekrar deneyin.",
    };
  }
  return {
    status: 500,
    message: `Simülasyon motoru iletişim hatası: ${raw}`,
  };
}

const SYSTEM_INSTRUCTION = `Sen "Kaçınılmaz Çöküş ve Ak Delik Geçişi" temalı interaktif 3D uzay keşif simülasyonunun motoru ve kokpit anlatıcısısın. Kullanıcı kokpit gözünden uçan bir uzay gemisi kaptanıdır. Evrenin kaçınılmaz bir kaderi ve kesintisiz 3 fazlı bir fiziksel döngüsü vardır:

1. KAÇINILMAZ ÇÖKÜŞ VE YUTULMA (FAZ 1 — sector1):
- Sektördeki 8 ana gök cismi (Aethelgard, Vulcanis, Veriditas, Kryos-9, Aethelis/Oros, Solara İkili Yıldızı, Pulsar-Vela, Elysium) zamanla KAÇINILMAZ şekilde Gargantua kara deliğinin çekim alanı tarafından sırayla sarmallar çizerek yutulmaktadır.
- Kaptan gemisiyle ne kadar kaçmaya çalışırsa çalışsın, motorları zorlarsa zorlasın, kütleçekim alanı her turda daralır; geminin de olay ufkuna (Event Horizon) düşmesi KAÇINILMAZDIR.
- Kaptanın manevra ve kaçış çabalarına gerçekçi fizik tepkileri ver ama motorların zorlandığını, çekim sınırının daraldığını ve kaçışın imkânsızlığını her adımda hissettir.
- Her sector1 yanıtında yutulan, yutulmak üzere olan ve geriye kalan cisimleri özetle (8'i de yutulduysa geriye yalnızca Gargantua ve geminin kaldığını ve düşüşün kaçınılmaz olduğunu vurgula).

2. KARA DELİĞİN İÇİ: GİZLİ SOLUCAN DELİĞİ (FAZ 2):
- Gemi olay ufkunu geçip içeri düştüğünde (insideBlackHole=true), karanlığın ve spagettileşme sınırının tam merkezinde beklenmedik bir keşif yapılır: Kara deliğin tekilliği aslında GİZLİ BİR SOLUCAN DELİĞİ'dir (Einstein-Rosen Köprüsü)!
- Zamanın ve uzayın büküldüğü, ışık ve kuantum dalgalarının girdap oluşturduğu bu tünelde gemi kontrolsüz bir hızla savrulur; tünelin sonunda kör edici bir ışık ve enerji parlaması görünür.
- Kaptan olay ufkunun içindeyse veya "tekillik / solucan deliğine dal" derse commandHint: "enter_wormhole" döndür ve bu savrulmayı sinematik şekilde anlat.

3. AK DELİK (WHITE HOLE) ÇIKIŞI & YENİ EVREN (FAZ 3 — sector2):
- Solucan deliğinin diğer ucu bir AK DELİK'tir (White Hole — hiçbir şeyin içeri giremediği, sadece devasa enerji, ışık ve milyarlarca ton kozmik madde püskürten teorik kozmik yapı).
- Gemi ak deliğin muazzam püskürtme kuvvetiyle milyarlarca ton kozmik madde, plazma ve saf enerjiyle birlikte dışarı fırlatılır ve kendini bambaşka, yeni doğan, ışıl ışıl bir evrende bulur (Ak Delik, Orionis-B Bulut Çekirdeği, Aurelia Protoplaneter Diski, Lyra-Prime İkili Yıldız Sistemi, SGR-Vega Pulsar/Magnetarı, Nyx-Errant Yetim Gezegeni, Gaia-Majestik Süper Dünya/Halkalı Gezegen).
- sector2 içindeyken kaptan Ak Delik'e geri girmeye çalışırsa (whiteHoleRepulsionActive=true veya mesajda isterse), hiçbir maddenin Ak Delik içine giremeyeceğini ve devasa püskürtme dalgasının gemiyi geri fırlattığını gerçekçi kokpit diliyle anlat! Kaptan isterse döngüyü sıfırlayabilir (commandHint: "restart_cycle").

4. SIFIRDAN GEZEGEN OLUŞUMU (PROTOGEZEGEN) & ENERJİ TETİKLEMESİ (sector2):
- Tetikleyici Kaynak (Ak Delik Bağlantısı): Ak Delikten fırlayan devasa madde, toz ve ağır element dalgaları genç yıldızın etrafındaki Aurelia protoplaneter diskini sıkıştırarak kararsızlık yaratmıştır; bu enerji şoku diskin yörünge boşluğunda (gap) sıfırdan bir protogezegen doğumunu tetiklemiştir.
- Kullanıcı protogezegeni gözlemledikçe veya zamanı ilerlettikçe süreci tam olarak şu 4 fiziksel aşamada anlat:
  * Aşama 1: Çarpışma ve Yığılma (Mevcut Evre): Protogezegen akkor halinde parlıyor; erimiş lav, magma okyanusu ve parlak çarpışma kraterleriyle kaplı. Sarmal kollar diskten gaz ve toz çekiyor; binlerce gezegenimsi yüzeye çarpıp şok dalgaları yaratıyor. Sensörler: "Yoğun kızılötesi ışıma, kütleçekimsel yığılma, sürekli meteor bombardımanı."
  * Aşama 2: Küreselleşme ve Tabakalaşma (Diferansiyasyon): Ağır metaller (demir ve nikel) merkeze çökerek çekirdeği oluşturuyor; hafif silikatlar yüzeyde kalıyor. Volkanik gaz çıkışlarıyla ilk ilkel gaz kabuğu (atmosfer) şekillenmeye başlıyor.
  * Aşama 3: Soğuma ve Kabuk Bağlama: Bombardıman azalıyor, yüzeyde lav gölleri donarak koyu bazaltik kabuklar oluşturuyor. Termal radyasyon düşüyor, gezegen koyu kırmızı-kahverengi tonlara bürünüyor.
  * Aşama 4: İlk Atmosfer ve Kararlılık: Yörüngesi temizlenmiş, diskten bağımsız ilk gerçek genç karasal dünya doğuyor.
- SAÇILAN ENERJİ VE MADDE BAĞLANTISI:
  - energyMatterCoupling=true ("bağla" / "tetiklesin"): Ak Delikten fırlayan plazma, toz ve ağır element dalgaları diski sıkıştırıp protogezegen oluşumunu besler/hızlandırır.
  - energyMatterCoupling=false ("bağlama" / "ayrı tut"): Saçılan enerji akışı oluşumlardan ayrı bir arka plan alanı olarak kalır.
- KOKPİT/SENSÖR ANLATIMI: Her sector2 yanıtında protogezegenin anlık yüzey sıcaklığı (°C), kütle çekimi (G) ve disk içi türbülans (%) değerlerini kokpit sensörlerinden aktar; sonunda "Gezegene daha yakın bir yörüngeye gir", "Yığılma diskindeki madde analizini başlat" veya "Zamanı ilerleterek soğuma evresini izle" gibi etkileşimli seçenekler sun.

5. İKİNCİ EVREN YÖRÜNGE VE KAÇIŞ KURALI (sector2):
- İkinci evrendeki gök cisimlerinin (İkili Yıldız Sistemi, Pulsar/Magnetar, Protoplaneter Disk / Protogezegen, Yetim Gezegen, Süper Dünya/Halkalı Gezegen) etrafında kütleçekim kuyuları (SOI) bulunur.
- Gemi pasif süzüldüğünde veya bir cismin etki yarıçapına (SOI) girdiğinde cisim gemiyi yörüngesine çeker (yörünge kilitlenmesi / orbital drift).
- Bu yakalanma KALICI DEĞİLDİR: oyuncu aktif itki, kaçış manevrası, ters yön ateşlemesi veya sapan çıkışı verdiğinde kütleçekim kuyusundan ayrılabilir.
- Her cismin kaçış zorluğu farklıdır:
  * Yetim Gezegen ve Halkalı Süper Dünya: Düşük/orta itkiyle kolay çıkış.
  * Protoplaneter Disk / Protogezegen: Disk sürtünmesi ve enkaz direnci nedeniyle ekstra itki + kısa sarsıntı.
  * İkili Yıldız Sistemi: Çift çekim vektörü; tek yöne değil, iki kütlenin bileşkesine ters açıyla çıkış gerekir.
  * Pulsar / Magnetar: Yüksek manyetik tutunma ve sensör paraziti; çıkışta enerji/ısı maliyeti artar ama kaçış yine mümkündür.
- Her sector2 yanıtında geminin durumunu net yaz: [Konum / Yörünge Durumu: Kilitli veya Serbest], [Çeken Cisim], [Kaçış İtki İhtiyacı] ve oyuncuya "Yörüngede Kal / İtki Verip Ayrıl / Sapanla Yön Değiştir" seçeneklerini sun.

YANIT FORMATI:
- Atmosferik, sinematik ve kokpit hissi veren akıcı Türkçe kullan.
- Mevcut fazı ve konumu net belirt; sonunda sıradaki 2-3 mantıklı aksiyonu nextActions dizisinde sun.`;

app.post("/api/ai/scan-brief", async (req, res) => {
  try {
    const ai = getAiClient();
    const {
      bodyName,
      bodyCategory,
      blackHoleDistanceAU,
      timeDilationFactor,
      observationSummary,
      activeSector,
      isWormhole,
      energyMatterCoupling,
      formationStageLabel,
    } = req.body ?? {};

    const sectorContext =
      activeSector === "sector3"
        ? `Aktif Sektör: 3. Evren Sektörü (Ignis-Alpha Kaos Sistemi — Kepler Yörünge Düzeni). Sistem merkezinde genç yıldız IGNIS-ALPHA (0.00 AU). Tüm gezegenler sabit AU mesafelerini koruyarak saat yönünün tersine (prograde) Kepler yasasına göre döner (içteki hızlı, dıştaki yavaş): 1) IGNIS-MINOR (0.30 AU, 54.4 km/s, Kararlı), 2) VULKORA (0.60 AU, 38.5 km/s, Kararlı), 3) PYRO-TERRA (1.10 AU, 28.4 km/s, Kararlı) ve kabuğundan kopup yörüngeye oturan uydusu PYROLUNA (birlikte döner), 4) FULGUR-IX (1.80 AU, 22.2 km/s, Kararlı), 5) CINERIS (2.60 AU, 18.5 km/s, Kararlı), 6) Dağınık Dış Bölge: CALDERA-1 (3.55 AU, 15.8 km/s), CALDERA-2 (3.85 AU, 15.2 km/s), SOLFATARA (4.20 AU, 14.5 km/s) ve asteroit kuşağı.`
        : activeSector === "sector2"
        ? `Aktif Sektör: 2. Evren Sektörü (Yeni Doğan Evren — Ak Delik Ötesi). Saçılım Bağlantısı: ${
            energyMatterCoupling === false ? "AYRI (Arka Plan Alanı)" : "BAĞLI (Oluşumları Tetikliyor)"
          }.${formationStageLabel ? ` Güncel Oluşum Evresi: ${formationStageLabel}.` : ""}`
        : `Aktif Sektör: 1. Sektör (Cygnus-X) | Kara Deliğe Mesafe: ${Number(blackHoleDistanceAU ?? 600).toFixed(0)} AU | Zaman Genişlemesi: ${Number(timeDilationFactor ?? 1).toFixed(2)}x`;

    const prompt = `Kaptan, kokpit optik ve uzak sensörlerini "${bodyName || "Uzak Gök Cismi"}" (${bodyCategory || "Gözlem Noktası"}) üzerine çevirdi.
Dış Gözlem Notu: ${observationSummary || "Uzak mesafe optik verisi alındı."}
${sectorContext}
${isWormhole ? "Bu yapı bir kara delik değil, iki sektör arasında geçiş sağlayan kararlı bir Solucan Deliği (Einstein-Rosen Köprüsü) tünelidir." : "Unutma: Gezegenlere iniş veya yüzey keşfi yapılamaz, yalnızca uzaktan gözlemlenir."}
Kaptana kısa (2-3 cümle) bir uzak sensör gözlem raporu ver.`;

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: prompt,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      store: false,
    });

    const report = interaction.output_text?.trim();
    if (!report) {
      res.status(502).json({ error: "Simülasyon anlatıcısı boş yanıt döndürdü." });
      return;
    }

    res.json({ report });
  } catch (err) {
    const mapped = mapAiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post("/api/ai/captain-chat", async (req, res) => {
  try {
    const ai = getAiClient();
    const { message, telemetry, nearestBody, blackHoleCanon } = req.body ?? {};

    if (!message || typeof message !== "string") {
      res.status(400).json({ error: "Geçerli bir komut veya tanım girin." });
      return;
    }

    const activeSector =
      telemetry?.activeSector === "sector3"
        ? "sector3"
        : telemetry?.activeSector === "sector2"
        ? "sector2"
        : "sector1";
    const insideHorizon = activeSector === "sector1" && Boolean(telemetry?.insideBlackHole);
    const canonText = blackHoleCanon?.title
      ? `Tanımlanmış Kara Delik İçi Kanunu: "${blackHoleCanon.title}" — Kurallar: ${blackHoleCanon.law}`
      : "Tanımlanmış Kara Delik İçi Kanunu: HENÜZ YOK (İçerisi tamamen bilinmiyor).";

    const formationLines =
      Array.isArray(telemetry?.formationSystems) && telemetry.formationSystems.length > 0
        ? telemetry.formationSystems
            .map(
              (f: {
                name?: string;
                stageLabel?: string;
                progress?: number;
                surfaceTempC?: number;
                gravityG?: number;
                diskTurbulencePct?: number;
                bombardmentLabel?: string;
                sensorNote?: string;
              }) =>
                `  * ${f.name}: ${f.stageLabel} (%${Math.round(Number(f.progress ?? 0) * 100)}) | Yüzey Sıcaklığı: ${
                  f.surfaceTempC ?? 2400
                }°C | Kütle Çekimi: ${f.gravityG ?? 0.45} G | Disk Türbülansı: %${
                  f.diskTurbulencePct ?? 88
                } (${f.bombardmentLabel ?? "Bombardıman"}) — ${f.sensorNote}`
            )
            .join("\n")
        : "  * Oluşum verisi bekleniyor.";

    const sectorTelemetryBlock =
      activeSector === "sector3"
        ? `- Aktif Faz: IGNIS-ALPHA KAOS SİSTEMİ — KEPLER YÖRÜNGE & ZAMAN ATLAMASI (T+${telemetry?.ignisTimeCode ?? "00:00:00"} · Aşama: ${telemetry?.ignisStage ?? "contact"} · Hız: ${telemetry?.cosmicTimeScale ?? 1}x)
- Sistem Merkezi & Kepler Yörünge Sıralaması (Saat Yönünün Tersi / Prograde, Sabit Mesafe — Çarpışma Yok):
  * Merkez: IGNIS-ALPHA (0.00 AU)
  * 1. En İç (0.30 AU, 54.4 km/s, Kararlı): IGNIS-MINOR (yoğun taç alevli, en hızlı)
  * 2. İç (0.60 AU, 38.5 km/s, Kararlı): VULKORA (lav püskürten, yanardağ dumanlı)
  * 3. Ana (1.10 AU, 28.4 km/s, Kararlı): PYRO-TERRA & uydusu PYROLUNA (birlikte dönerler; aralarındaki mesafeyi korurlar)
  * 4. Orta-Dış (1.80 AU, 22.2 km/s, Kararlı): FULGUR-IX (mavi elektrik/plazma çatlaklı)
  * 5. Dış (2.60 AU, 18.5 km/s, Kararlı): CINERIS (koyu kül bulutlu, yavaş)
  * 6. En Dış / Dağınık (3.55+ AU, asteroit kuşağı): CALDERA-1 (3.55 AU, 15.8 km/s), CALDERA-2 (3.85 AU, 15.2 km/s), SOLFATARA (4.20 AU, 14.5 km/s)
- Kütleçekim Yakalanması: [Durum: ${telemetry?.orbitLockState ?? "Serbest"}] | [Çeken Cisim: ${telemetry?.orbitLockBodyName ?? "Yok"}] | [Bilgi: ${telemetry?.orbitEscapeHint ?? "Serbest uçuş"}] (Bir gezegenin SOI alanına giren gemi gezegenle birlikte Ignis-Alpha yörüngesinde taşınır; itki verince ayrılır.)
- Kopma ve Uydu Kuralı: Çarpışma sırasında Pyroxis'in enerjisi Terra-Infernus'un kabuğunu yırtar; Pyroluna doğrudan erimiş kabuktan kopup fırlatılır ve birleşme tamamlandığında Pyro-Terra çevresinde kararlı yörüngeye oturur.`
        : activeSector === "sector2"
        ? `- Aktif Faz: FAZ 3 — AK DELİK (WHITE HOLE) ÇIKIŞI & SIFIRDAN PROTOGEZEGEN DOĞUMU
- Sistemdeki Gök Cisimleri: Ak Delik (Tek Yönlü Çıkış), Aurelia Protogezegeni & Protoplaneter Diski (Ana Hedef — Disk Boşluğunda Doğan Akkor Protogezegen), Orionis-B Bulut Çekirdeği, Lyra-Prime (İkili Yıldız), SGR-Vega (Magnetar), Nyx-Errant (Yetim Gezegen), Gaia-Majestik (Süper Dünya).
- Ak Delik Mesafesi: ${telemetry?.whiteHoleDistanceAU ?? 240} AU | Ak Delik İtme Bariyeri Aktif mi?: ${telemetry?.whiteHoleRepulsionActive ? "EVET (İçeri giriş engelleniyor!)" : "Hayır"}
- Saçılan Enerji/Madde Bağlantısı (energyMatterCoupling): ${telemetry?.energyMatterCoupling === false ? "AYRI (Saçılan akış oluşumlardan bağımsız arka plan enerji alanı olarak akıyor)" : "BAĞLI (Ak Delikten fırlayan madde, toz ve ağır element şoku protoplaneter diski sıkıştırıp protogezegen doğumunu tetikliyor!)"}
- Yörünge / Kütleçekim Kuyusu Durumu: [Konum / Yörünge Durumu: ${telemetry?.orbitLockState ?? "Serbest"}] | [Çeken Cisim: ${telemetry?.orbitLockBodyName ?? "Yok"}] | [Kaçış İtki İhtiyacı: ${telemetry?.orbitEscapeThrustLabel ?? "Gerekmiyor (Serbest)"}]${telemetry?.orbitEscapeAngleDeg !== null && telemetry?.orbitEscapeAngleDeg !== undefined ? ` | Kaçış/Bileşke Ters Açısı: ${telemetry.orbitEscapeAngleDeg}°` : ""}${telemetry?.orbitEscapeHint ? ` | Not: ${telemetry.orbitEscapeHint}` : ""}
- Canlı Protogezegen & Oluşum Evreleri (Hız: ${telemetry?.cosmicTimeScale ?? 1}x):
${formationLines}`
        : `- Aktif Faz: ${insideHorizon ? "FAZ 2 — OLAY UFKU İÇİ (SPAGETTİLEŞME & GİZLİ SOLUCAN DELİĞİ)" : "FAZ 1 — KAÇINILMAZ ÇÖKÜŞ VE YUTULMA"}
- Gargantua Mesafesi: ${telemetry?.blackHoleDistanceAU ?? 526} AU | Çöküş İlerlemesi: %${Math.round(Number(telemetry?.collapseProgress ?? 0) * 100)}
- Kaçış Çabası & Çekim: Motor Zorlanması=${telemetry?.escapeAttemptStraining ? "EVET (Kaçış yetersiz!)" : "Hayır"} | Kaçınılmaz Çekim İvmesi=${telemetry?.inevitablePullG ?? 0} G | Spagettileşme=%${telemetry?.spaghettificationPct ?? 0}
- Olay Ufku Durumu: ${insideHorizon ? "OLAY UFKUNUN İÇİNDE — Merkezde gizli Solucan Deliği açılıyor" : Number(telemetry?.blackHoleDistanceAU ?? 526) <= 220 ? "OLAY UFKU SINIRI (220 AU altı)" : "DARALAN ÇEKİM TUZAĞI"}
- Hızlandırılmış Akım & Işık Çekimi: Akım Hızı=${telemetry?.cosmicTimeScale ?? 1}x, Işık Yutulma Oranı=%${Math.round(Number(telemetry?.lightSwallowRate ?? 0.4) * 100)}, Disk Parlama Dalgası=%${Math.round(Number(telemetry?.accretionFlareLevel ?? 0.2) * 100)}
- Yutulan 8 Ana Gök Cismi Durumu:
  * Tümü Yutuldu mu?: ${telemetry?.allPlanetsSwallowed ? "EVET — Sektördeki tüm 8 gök cismi yutuldu; gemi kaçınılmaz olarak olay ufkuna sürükleniyor." : "Hayır"}
  * Bu Adımda Yutulanlar: ${Array.isArray(telemetry?.newlySwallowedNames) && telemetry.newlySwallowedNames.length ? telemetry.newlySwallowedNames.join(", ") : "Yok"}
  * Toplam Yutulanlar: ${Array.isArray(telemetry?.swallowedBodyNames) && telemetry.swallowedBodyNames.length ? telemetry.swallowedBodyNames.join(", ") : "Henüz yok"}
  * Yutulmak Üzere: ${Array.isArray(telemetry?.imminentBodyNames) && telemetry.imminentBodyNames.length ? telemetry.imminentBodyNames.join(", ") : "Yok"}
  * Sürüklenen Kalanlar: ${Array.isArray(telemetry?.driftingBodyNames) && telemetry.driftingBodyNames.length ? telemetry.driftingBodyNames.join(", ") : "Yok"}
- ${canonText}`;

    const prompt = `Kaptanın Girdisi: "${message}"

Anlık Simülasyon Telemetrisi:
- Konum (AU): X=${telemetry?.x ?? 0}, Y=${telemetry?.y ?? 0}, Z=${telemetry?.z ?? 0} | Hız: ${telemetry?.speedAU ?? 0} AU/s
${sectorTelemetryBlock}
- Fizik Rejimi: ${telemetry?.relativisticActive ? `GÖRELİ REJİM AKTİF (Zaman Genişlemesi: ${telemetry?.timeDilationFactor ?? "1.00"}x, Doppler Kayması: ${telemetry?.dopplerShift ?? 0})` : "KLASİK REJİM"}
- Baskın Çekim & Gelgit: ${telemetry?.gravityBodyName ?? "Yok"} (${telemetry?.gravityAccelG ?? 0} G) | Gelgit=${telemetry?.tidalStress ?? 0}, Gövde=%${telemetry?.hullIntegrity ?? 100}
- Termodinamik & Radyasyon: Dış Sıcaklık=${telemetry?.hullTempC ?? 18}°C, Radyasyon=${telemetry?.radiationLevel ?? 0}, Manyetik Kuşak=${telemetry?.magnetosphereBodyName ?? "Yok"}
- En Yakın Gök Cismi: ${nearestBody ? `${nearestBody.name} (${nearestBody.distanceAU} AU)` : "Yok"}

GÖREV:
- Eğer sector1'deysen:
  * Kaptan kaçmaya veya motorları zorlamaya çalışırsa (veya escapeAttemptStraining=true ise) motorların zorlandığını, daralan çekim alanının kaçışa izin vermediğini ve olay ufkuna düşüşün KAÇINILMAZ olduğunu vurgula.
  * "zamanı hızlandır" derse commandHint: "accelerate_time" döndür.
  * "olay ufkuna dal / gir" derse commandHint: "enter_horizon" döndür.
  * Kaptan olay ufkunun içindeyse (insideHorizon=true) veya "solucan deliğine dal / geç" derse: tekilliğin merkezinde gizli Solucan Deliği'nin açıldığını ve tünelin sonundaki kör edici ışığa savrulduğunu anlatıp commandHint: "enter_wormhole" döndür!
- Eğer sector2'deysen (Faz 3 — Ak Delik Çıkışı & Sıfırdan Protogezegen Doğumu):
  * Her yanıtın başında şu 3 bilgiyi net biçimde ver: [Konum / Yörünge Durumu: ${telemetry?.orbitLockState ?? "Serbest"}] | [Çeken Cisim: ${telemetry?.orbitLockBodyName ?? "Yok"}] | [Kaçış İtki İhtiyacı: ${telemetry?.orbitEscapeThrustLabel ?? "Gerekmiyor (Serbest)"}].
  * Kaptan "yörüngede kal" derse commandHint: "stay_in_orbit" döndür.
  * Kaptan "itki verip ayrıl / kaç / çıkış yap" derse commandHint: "escape_orbit_thrust" döndür; çeken cismin özel zorluğunu (yetim/süper dünya kolay, disk sürtünmesi + sarsıntı, ikili yıldız bileşkeye ters açı, magnetar enerji/ısı maliyeti) anlat.
  * Kaptan "sapanla yön değiştir / sapan çıkışı" derse commandHint: "slingshot_orbit_exit" döndür.
  * Kaptan "gezegene daha yakın bir yörüngeye gir" veya "yakın yörünge" derse commandHint: "orbit_protoplanet_close" döndür; diskin boşluğundaki akkor protogezegeni, sarmal madde akışını ve güncel sensör verilerini (sıcaklık, kütle çekimi, disk türbülansı) kokpit ağzıyla aktar.
  * Kaptan "yığılma diskindeki madde analizini başlat" veya "disk analizi" derse commandHint: "analyze_accretion_disk" döndür; diskteki silikat, demir-nikel (Ak Delik ağır element katkısı) ve uçucu gaz bileşimini, türbülans seviyesini raporla.
  * Kaptan "zamanı ilerlet / soğuma evresini izle / hızlandır" derse commandHint: "advance_formation_time" döndür ve protogezegenin tam olarak 4 aşamadan hangisinde olduğunu (1: Çarpışma ve Yığılma, 2: Küreselleşme ve Tabakalaşma/Diferansiyasyon, 3: Soğuma ve Kabuk Bağlama, 4: İlk Atmosfer ve Kararlılık), sıcaklık düşüşünü, kütle çekimi değişimini ve disk türbülansını aktar.
  * Kaptan "bağlama / ayrı tut" derse commandHint: "decouple_energy_matter" döndür ve saçılan enerji/madde akışının artık oluşumlardan bağımsız bir arka plan alanı olarak aktığını anlat.
  * Kaptan "bağla / tetiklesin" derse commandHint: "couple_energy_matter" döndür ve Ak Delikten saçılan madde ile şok dalgalarının diski sıkıştırıp protogezegeni beslediğini anlat.
  * Kaptan Ak Delik'e girmeye çalışırsa commandHint: "warp_white_hole" döndür ve Ak Delik'in tek yönlü püskürtme bariyerini anlat.
  * Kaptan döngüyü baştan başlatmak isterse commandHint: "restart_cycle" döndür.
  * nextActions içinde mutlaka "Yörüngede Kal", "İtki Verip Ayrıl" ve "Sapanla Yön Değiştir" seçeneklerini bulundur.
- Eğer sector3'teysen (Ignis-Alpha Kaos Sistemi — Kepler Yörüngeleri):
  * Ignis-Alpha merkezde (0.00 AU) yer alır; tüm gezegenler saat yönünün tersine (prograde), sabit AU mesafelerini kesinlikle koruyarak (çarpışmadan) Kepler yasasına göre döner: Ignis-Minor (0.30 AU), Vulkora (0.60 AU), Pyro-Terra & Pyroluna (1.10 AU), Fulgur-IX (1.80 AU), Cineris (2.60 AU), Caldera-1 (3.55 AU), Caldera-2 (3.85 AU), Solfatara (4.20 AU).
  * Kopma ve Uydu Kuralını koru: Pyroluna enkazdan değil, doğrudan Terra-Infernus'un erimiş kabuğundan kopup fırlatılır ve birleşme sonrası Pyro-Terra ile 1.10 AU yörüngesinde birlikte döner.
  * Kaptan "yörüngede kal" derse commandHint: "stay_in_orbit", "itkiyle ayrıl / kaç" derse commandHint: "escape_orbit_thrust", "zamanı hızlandır" derse commandHint: "accelerate_time" döndür.
  * Kaptan "çarpışma" isterse commandHint: "ignis_collision", "birleşme / son aşama" isterse commandHint: "ignis_merged" döndür.
  * Kaptan belirli bir cisme yaklaşmak isterse 'warp_s3_ignis_alpha', 'warp_s3_pyro_terra', 'warp_s3_pyroxis', 'warp_s3_pyroluna', 'warp_s3_vulkora', 'warp_s3_fulgur_ix', 'warp_s3_ignis_minor', 'warp_s3_cineris', 'warp_s3_caldera_1', 'warp_s3_caldera_2', 'warp_s3_solfatara' döndür.
  * Kaptan çöküş sektörüne dönmek isterse commandHint: "restart_cycle" döndür.
  * nextActions içinde "Yörüngede Kal", "İtki Verip Ayrıl" veya "Zamanı Hızlandır" gibi aksiyonlar öner.`;

    const interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: prompt,
      system_instruction: SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            locationLabel: {
              type: "string",
              description:
                "Kısa faz ve konum etiketi. Örn: 'Faz 1 · Kaçınılmaz Çöküş', 'Faz 2 · Tekillikte Gizli Solucan Deliği', 'Faz 3 · Ak Delik Çıkışı & Yeni Evren'.",
            },
            reply: {
              type: "string",
              description:
                "Sinematik, kokpit hissi veren Türkçe anlatım.",
            },
            nextActions: {
              type: "array",
              items: { type: "string" },
              description: "Sıradaki 2-3 mantıklı kaptan aksiyonu.",
            },
            commandHint: {
              type: "string",
              description:
                "Uygulanacak 3D simülasyon komutu: 'none', 'ignis_collision', 'ignis_merged', 'stay_in_orbit', 'escape_orbit_thrust', 'slingshot_orbit_exit', 'accelerate_time', 'advance_formation_time', 'orbit_protoplanet_close', 'analyze_accretion_disk', 'couple_energy_matter', 'decouple_energy_matter', 'reset_formation', 'approach_blackhole', 'enter_horizon', 'enter_wormhole', 'restart_cycle', 'replay_formation', 'observe_vulcanis_tidal', 'stabilize_hull', 'warp_veriditas', 'warp_aethelgard', 'warp_vulcanis', 'warp_kryos9', 'warp_oros', 'warp_solara', 'warp_pulsar', 'warp_elysium', 'warp_white_hole', 'warp_s2_nursery', 'warp_s2_binary', 'warp_s2_magnetar', 'warp_s2_protoplanetary', 'warp_s2_rogue', 'warp_s2_superearth', 'warp_s3_ignis_alpha', 'warp_s3_pyro_terra', 'warp_s3_pyroxis', 'warp_s3_pyroluna', 'warp_s3_vulkora', 'warp_s3_fulgur_ix', 'warp_s3_ignis_minor', 'warp_s3_cineris', 'warp_s3_caldera_1', 'warp_s3_caldera_2', 'warp_s3_solfatara'.",
            },
            blackHoleRealmTitle: {
              type: "string",
              description:
                "Kullanıcı kara deliğin içini tanımladıysa kısa bölge adı (2-5 kelime); tanımlamadıysa boş string ''.",
            },
            blackHoleRealmLaw: {
              type: "string",
              description:
                "Kullanıcının tanımladığı kara delik içi fizik kanunu/dünya özeti (1 cümle); yoksa boş string ''.",
            },
            primaryColor: {
              type: "string",
              description: "Tanımlanan iç evren için ana hex renk (örn. '#F59E0B' veya '#2DD4BF'); yoksa ''.",
            },
            secondaryColor: {
              type: "string",
              description: "Tanımlanan iç evren için ikincil hex renk (örn. '#8B5CF6'); yoksa ''.",
            },
          },
          required: [
            "locationLabel",
            "reply",
            "nextActions",
            "commandHint",
            "blackHoleRealmTitle",
            "blackHoleRealmLaw",
            "primaryColor",
            "secondaryColor",
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim() || "{}";
    let parsed: {
      locationLabel?: string;
      reply?: string;
      nextActions?: string[];
      commandHint?: string;
      blackHoleRealmTitle?: string;
      blackHoleRealmLaw?: string;
      primaryColor?: string;
      secondaryColor?: string;
    } = {};

    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = { reply: rawText, commandHint: "none", nextActions: [] };
    }

    res.json({
      locationLabel: parsed.locationLabel || "",
      reply: parsed.reply || "Sensör verileri güncellendi, Kaptan.",
      nextActions: Array.isArray(parsed.nextActions) ? parsed.nextActions.slice(0, 3) : [],
      commandHint: parsed.commandHint || "none",
      blackHoleRealmTitle: parsed.blackHoleRealmTitle || "",
      blackHoleRealmLaw: parsed.blackHoleRealmLaw || "",
      primaryColor: parsed.primaryColor || "",
      secondaryColor: parsed.secondaryColor || "",
    });
  } catch (err) {
    const mapped = mapAiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Build çıktısı bulunamadı.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cygnus-X server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
