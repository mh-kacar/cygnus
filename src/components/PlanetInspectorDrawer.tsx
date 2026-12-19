import React from "react";
import { Eye, FastForward, Link2, Navigation, Radar, RotateCcw, Sparkles, Unlink2, X } from "lucide-react";
import { CelestialBodyData, FormationSystemTelemetry } from "../data/universeData";

interface PlanetInspectorDrawerProps {
  body: CelestialBodyData | null;
  distanceAU: number | null;
  tidalIntensity?: number;
  isSwallowed?: boolean;
  inRange: boolean;
  isScanning: boolean;
  formationInfo?: FormationSystemTelemetry | null;
  energyMatterCoupling?: boolean;
  onAdvanceFormationTime?: () => void;
  onToggleCoupling?: () => void;
  onOrbitProtoplanetClose?: () => void;
  onAnalyzeDisk?: () => void;
  onClose: () => void;
  onAutopilot: (bodyId: string) => void;
  onObserveBody: (body: CelestialBodyData) => void;
  onEnterHorizon: () => void;
  onEnterWormhole?: () => void;
  onReplayFormation?: () => void;
  onObserveVulcanisTidal?: () => void;
}

export const PlanetInspectorDrawer: React.FC<PlanetInspectorDrawerProps> = ({
  body,
  distanceAU,
  tidalIntensity = 0,
  isSwallowed = false,
  inRange,
  isScanning,
  formationInfo = null,
  energyMatterCoupling = true,
  onAdvanceFormationTime,
  onToggleCoupling,
  onOrbitProtoplanetClose,
  onAnalyzeDisk,
  onClose,
  onAutopilot,
  onObserveBody,
  onEnterHorizon,
  onEnterWormhole,
  onReplayFormation,
  onObserveVulcanisTidal,
}) => {
  if (!body) return null;

  const isBlackHole = body.category === "blackhole";
  const isWormhole = Boolean(body.isWormhole || body.category === "wormhole");
  const isWhiteHole = Boolean(body.isWhiteHole || body.category === "white_hole");
  const isHorizonPhenomenon = body.id.startsWith("horizon_");
  const isFormationSite = Boolean(body.isFormationSite && formationInfo);
  const tidalPct = Math.round(tidalIntensity * 100);

  return (
    <aside className="fixed right-4 top-16 bottom-28 z-30 w-[360px] max-w-[calc(100vw-2rem)] flex flex-col rounded-xl border border-slate-800 bg-[#0B0F19]/95 shadow-2xl overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{body.systemName}</span>
            <span aria-hidden="true">·</span>
            <span
              className={
                isWhiteHole
                  ? "text-sky-200 font-medium"
                  : isFormationSite
                  ? "text-amber-300 font-medium"
                  : isWormhole
                  ? "text-cyan-400 font-medium"
                  : isBlackHole || isHorizonPhenomenon
                  ? "text-amber-400 font-medium"
                  : "text-slate-400"
              }
            >
              {isWhiteHole
                ? "Ak Delik (Tek Yönlü Kozmik Çıkış)"
                : isFormationSite
                ? "Yıldız & Protogezegen Doğum Bölgesi"
                : isWormhole
                ? "Kararlı Uzay-Zaman Geçiş Kapısı"
                : isHorizonPhenomenon
                ? "Olay Ufku İçi Oluşum"
                : isBlackHole
                ? "Ana Keşif Hedefi"
                : "Uzak Gözlem Noktası"}
            </span>
          </div>
          <h3 className="font-display text-lg font-bold text-white truncate mt-0.5">{body.name}</h3>
          <p className="text-xs text-slate-300 mt-0.5">{body.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Gözlem panelini kapat"
          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-scroll p-4 space-y-4 text-sm">
        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#111827] px-3.5 py-2.5">
          <div>
            <div className="text-[11px] text-slate-400">Uzaklık</div>
            <div className="font-mono-tabular text-base font-semibold text-slate-100">
              {isSwallowed ? "Yutuldu" : distanceAU !== null ? `${Math.round(distanceAU)} AU` : "—"}
            </div>
          </div>
          {isHorizonPhenomenon ? (
            <button
              type="button"
              onClick={onReplayFormation}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Oluşumu Başa Sar
            </button>
          ) : (
            <button
              type="button"
              disabled={isSwallowed}
              onClick={() => onAutopilot(body.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="h-3.5 w-3.5" />
              {isSwallowed
                ? "Olay Ufkunda"
                : isWhiteHole
                ? "Dışardan Gözle"
                : isWormhole
                ? "Kapıya Yaklaş"
                : isBlackHole
                ? "Kara Deliğe Yaklaş"
                : "Gözlem Rotası"}
            </button>
          )}
        </div>

        {body.orbitRadiusAU !== undefined && (
          <div className="rounded-lg border border-amber-500/35 bg-[#12100C] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-amber-300">Kepler Yörünge Verileri</span>
              <span
                className={`font-mono-tabular text-[11px] font-semibold ${
                  (body.orbitStatusLabel ?? "Kararlı").includes("Kararlı")
                    ? "text-emerald-400"
                    : "text-amber-300"
                }`}
              >
                {body.orbitStatusLabel ?? "Kararlı"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded border border-slate-800/80 bg-[#0B0F19] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Yörünge Yarıçapı</div>
                <div className="font-mono-tabular font-semibold text-cyan-300">
                  {body.orbitRadiusAU > 0 ? `${body.orbitRadiusAU.toFixed(2)} AU` : "0.00 AU (Merkez)"}
                </div>
              </div>
              <div className="rounded border border-slate-800/80 bg-[#0B0F19] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Yörünge Hızı</div>
                <div className="font-mono-tabular font-semibold text-slate-100">
                  {body.orbitalSpeedKms && body.orbitalSpeedKms > 0
                    ? `${body.orbitalSpeedKms} km/s`
                    : "Sabit (Merkez)"}
                </div>
              </div>
              <div className="rounded border border-slate-800/80 bg-[#0B0F19] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Ignis-Alpha Mesafesi</div>
                <div className="font-mono-tabular font-semibold text-amber-200">
                  {body.orbitRadiusAU > 0 ? `${body.orbitRadiusAU.toFixed(2)} AU` : "0.00 AU"}
                </div>
              </div>
              <div className="rounded border border-slate-800/80 bg-[#0B0F19] px-2.5 py-1.5">
                <div className="text-[10px] text-slate-400">Dönüş Yönü</div>
                <div className="font-mono-tabular font-semibold text-slate-200">
                  {body.orbitRadiusAU > 0 ? "Prograde (Saat Yönü Tersi)" : "Merkez Eksen"}
                </div>
              </div>
            </div>
          </div>
        )}

        {isFormationSite && formationInfo && (
          <div className="rounded-lg border border-amber-500/50 bg-[#16120B] p-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-amber-300">{formationInfo.stageLabel}</span>
              <span className="font-mono-tabular text-amber-200">
                %{Math.round(formationInfo.progress * 100)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-400 transition-all duration-200"
                style={{ width: `${Math.round(formationInfo.progress * 100)}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-md border border-slate-800/80 bg-[#0D111A] p-2 text-[11px]">
              <div>
                <div className="text-[10px] text-slate-400">Yüzey Isısı</div>
                <div className="font-mono-tabular font-semibold text-orange-300">
                  {formationInfo.surfaceTempC}°C
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Kütle Çekimi</div>
                <div className="font-mono-tabular font-semibold text-cyan-300">
                  {formationInfo.gravityG.toFixed(2)} G
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Türbülans</div>
                <div className="font-mono-tabular font-semibold text-amber-300">
                  %{formationInfo.diskTurbulencePct}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-medium text-amber-200/90">
              {formationInfo.bombardmentLabel}
            </div>
            <p className="text-[11px] leading-relaxed text-slate-200">{formationInfo.sensorNote}</p>

            <div className="grid grid-cols-2 gap-1.5 pt-1">
              {body.id === "s2_protoplanetary" && onOrbitProtoplanetClose && (
                <button
                  type="button"
                  onClick={onOrbitProtoplanetClose}
                  className="inline-flex items-center justify-center gap-1 rounded-md bg-amber-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  <Eye className="h-3 w-3" />
                  Yakın Yörüngeye Gir
                </button>
              )}
              {body.id === "s2_protoplanetary" && onAnalyzeDisk && (
                <button
                  type="button"
                  onClick={onAnalyzeDisk}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-cyan-500/60 bg-cyan-500/15 px-2 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 transition-colors"
                >
                  <Radar className="h-3 w-3" />
                  Disk Madde Analizi
                </button>
              )}
              {onAdvanceFormationTime && (
                <button
                  type="button"
                  onClick={onAdvanceFormationTime}
                  className="inline-flex items-center justify-center gap-1 rounded-md bg-cyan-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-cyan-400 transition-colors"
                >
                  <FastForward className="h-3 w-3" />
                  Soğuma / Evrimi İlerlet
                </button>
              )}
              {onToggleCoupling && (
                <button
                  type="button"
                  onClick={onToggleCoupling}
                  className={`inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                    energyMatterCoupling
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                      : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {energyMatterCoupling ? (
                    <>
                      <Link2 className="h-3 w-3" />
                      Saçılım: Bağlı
                    </>
                  ) : (
                    <>
                      <Unlink2 className="h-3 w-3" />
                      Saçılım: Ayrı
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs ${
            isSwallowed
              ? "border-rose-800/70 bg-rose-950/35 text-rose-200"
              : isWhiteHole
              ? "border-sky-400/70 bg-sky-950/40 text-sky-100"
              : isWormhole
              ? "border-cyan-700/70 bg-cyan-950/35 text-cyan-200"
              : isBlackHole || isHorizonPhenomenon || tidalPct > 5
              ? "border-amber-800/70 bg-amber-950/35 text-amber-200"
              : "border-slate-700 bg-slate-900/80 text-slate-200"
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <Eye className="h-4 w-4 text-cyan-400 shrink-0" />
            <span>
              {isSwallowed
                ? "Bu gök cismi gelgit kuvvetleriyle parçalanıp Gargantua olay ufkunda yutuldu."
                : isWhiteHole
                ? energyMatterCoupling
                  ? "Saçılan madde ve şok dalgaları Orionis-B ve Aurelia oluşumlarını sıkıştırıp tetikliyor (Geri giriş imkânsız)"
                  : "Hiçbir madde içeri giremez · Saçılan enerji şimdilik oluşumlardan ayrı bir arka plan alanıdır"
                : isWormhole
                ? "Maddeyi yok etmez · İki ayrı evren sektörü arasında anlık Einstein-Rosen geçiş tüneli"
                : isHorizonPhenomenon
                ? body.hazardLabel
                : isBlackHole
                ? "Kaçınılmaz çekim merkezi · Olay ufkunun merkezinde gizli Solucan Deliği yer alır"
                : tidalPct > 5
                ? `Kütleçekimsel Gelgit Sıyrılması: %${tidalPct} (Plazma şeridi + toz izi aktif)`
                : body.sector === "sector2"
                ? "Ak Delik Çıkışı Ötesi · Yeni Doğan Kara Deliksiz Evren"
                : "Yalnızca uzak gözlem noktası · Kara deliğe doğru sarmal çizerek sürükleniyor"}
            </span>
          </div>
        </div>

        <div className="space-y-3 border-t border-slate-800/80 pt-3">
          <div>
            <div className="text-xs font-semibold text-slate-400">
              {isHorizonPhenomenon ? "Fiziksel Süreç ve Kanun" : "Dış Görünüm ve Atmosfer"}
            </div>
            <p className="text-xs leading-relaxed text-slate-200 mt-1">{body.atmosphere}</p>
            <p className="text-xs leading-relaxed text-slate-300 mt-1">{body.surfaceNotes}</p>
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-400">Sensör Özeti</div>
            <p className="text-xs leading-relaxed text-slate-300 mt-1">{body.observationSummary}</p>
          </div>
          {body.moons && body.moons.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-400">Yörüngedeki Cisimler</div>
              <p className="text-xs text-slate-300 mt-1">
                {body.moons.map((m) => m.name).join(" · ")}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-slate-800/80 pt-3">
          {body.id === "vulcanis" && onObserveVulcanisTidal && (
            <button
              type="button"
              onClick={onObserveVulcanisTidal}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Eye className="h-3.5 w-3.5" />
              Dışardan Gelgit Akışını İzle
            </button>
          )}
          {isWormhole && onEnterWormhole ? (
            <button
              type="button"
              onClick={onEnterWormhole}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {body.id === "wormhole_return"
                ? "Solucan Deliğinden Cygnus-X'e Dön"
                : "Solucan Deliğine Gir (2. Sektör)"}
            </button>
          ) : isBlackHole ? (
            <button
              type="button"
              onClick={onEnterHorizon}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-3.5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              Olay Ufkunun İçine Gir
            </button>
          ) : (
            <button
              type="button"
              disabled={isScanning}
              onClick={() => onObserveBody(body)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#111827] px-3.5 py-2 text-xs font-medium text-slate-100 hover:border-cyan-500/70 hover:text-cyan-300 disabled:opacity-50 transition-colors"
            >
              <Radar className="h-3.5 w-3.5 text-cyan-400" />
              {isScanning
                ? "Sensör Verisi Alınıyor..."
                : inRange
                ? "Sensör Gözlem Raporu Al"
                : "Mevcut Konumdan Optik Gözlem Al"}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

