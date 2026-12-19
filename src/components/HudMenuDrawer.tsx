import React from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Compass,
  Eye,
  FastForward,
  Gamepad2,
  Link2,
  Navigation,
  Radar,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Unlink2,
  X,
} from "lucide-react";
import { ALL_UNIVERSE_BODIES, getBodiesForSector, SECTOR_3_BODIES } from "../data/universeData";
import { IgnisPhase } from "../three/ignisSystemBuilder";
import { TelemetrySnapshot } from "../three/universeEngine";

interface HudMenuDrawerProps {
  open: boolean;
  onClose: () => void;
  telemetry: TelemetrySnapshot;
  observedCount: number;
  statusNotice: string | null;
  touchPadOpen: boolean;
  onToggleTouchPad: () => void;
  onOpenMap: () => void;
  onOpenAi: () => void;
  onOpenLog: () => void;
  onSelectRoute: (bodyId: string) => void;
  onCancelAutopilot: () => void;
  onEnterBlackHole: () => void;
  onEnterSingularityWormhole: () => void;
  onRestartCollapse: () => void;
  onAccelerateSector1: () => void;
  onResetOrbits: () => void;
  onObserveVulcanis: () => void;
  onStabilizeHull: () => void;
  onStayInOrbit: () => void;
  onEscapeOrbitThrust: () => void;
  onEscapeOrbitSlingshot: () => void;
  onAdvanceFormationTime: () => void;
  onAdvanceIgnisTime?: () => void;
  onTriggerMeteorFinaleNow?: () => void;
  onOrbitProtoplanetClose: () => void;
  onAnalyzeDisk: () => void;
  onToggleCoupling: () => void;
  onInspectNearest: () => void;
  onRelWarpHold?: (active: boolean) => void;
  onSetIgnisPhase?: (phase: IgnisPhase) => void;
  emptyUniverseDraft: string;
  onChangeEmptyUniverseDraft: (val: string) => void;
  onSaveEmptyUniverseDraft: () => void;
}

export const HudMenuDrawer: React.FC<HudMenuDrawerProps> = ({
  open,
  onClose,
  telemetry,
  observedCount,
  statusNotice,
  touchPadOpen,
  onToggleTouchPad,
  onOpenMap,
  onOpenAi,
  onOpenLog,
  onSelectRoute,
  onCancelAutopilot,
  onEnterBlackHole,
  onEnterSingularityWormhole,
  onRestartCollapse,
  onAccelerateSector1,
  onResetOrbits,
  onObserveVulcanis,
  onStabilizeHull,
  onStayInOrbit,
  onEscapeOrbitThrust,
  onEscapeOrbitSlingshot,
  onAdvanceFormationTime,
  onAdvanceIgnisTime,
  onTriggerMeteorFinaleNow,
  onOrbitProtoplanetClose,
  onAnalyzeDisk,
  onToggleCoupling,
  onInspectNearest,
  onRelWarpHold,
  onSetIgnisPhase,
  emptyUniverseDraft,
  onChangeEmptyUniverseDraft,
  onSaveEmptyUniverseDraft,
}) => {
  const runAndClose = (fn: () => void) => {
    fn();
    onClose();
  };

  const heroProto = telemetry.formationSystems?.find((s) => s.id === "s2_protoplanetary");
  const shortOrbitBody = telemetry.orbitLockBodyName
    ? telemetry.orbitLockBodyName.split(" / ")[0]
    : null;

  const warnings: string[] = [];
  if (telemetry.relWarpActive && telemetry.relWarpProgress > 0.02) {
    warnings.push(`Relativistik Geçiş %${Math.round(telemetry.relWarpProgress * 100)}`);
  }
  if (telemetry.activeSector === "sector3") {
    if (telemetry.orbitLockState === "Kilitli" && shortOrbitBody) {
      const b3 = SECTOR_3_BODIES.find((b) => b.id === telemetry.orbitLockBodyId);
      warnings.push(
        b3?.orbitRadiusAU !== undefined && b3.orbitRadiusAU > 0
          ? `${shortOrbitBody} (${b3.orbitRadiusAU.toFixed(2)} AU)`
          : `${shortOrbitBody} - Kilitli`
      );
    } else {
      warnings.push(
        telemetry.ignisCinematicActive
          ? `Kayıt T+${telemetry.ignisTimeCode}`
          : telemetry.ignisPhase === "merged"
          ? "Kepler Yörüngeleri Kararlı"
          : "Çarpışma Şok Dalgası"
      );
    }
  }
  if (telemetry.insideBlackHole && !telemetry.inWormholeTransit) {
    warnings.push(`Spagettileşme %${telemetry.spaghettificationPct}`);
  } else if (telemetry.inPhotosphereZone && telemetry.activeSector === "sector1") {
    warnings.push("Olay Ufku Sınırı");
  } else if (telemetry.inGravityZone && telemetry.activeSector === "sector1") {
    warnings.push("Çekim Sınırı Aşıldı");
  }
  if (telemetry.activeSector === "sector1" && telemetry.escapeAttemptStraining) {
    warnings.push(`Motor Zorlanması (-${telemetry.inevitablePullG} G)`);
  }
  if (telemetry.allPlanetsSwallowed && telemetry.activeSector === "sector1") {
    warnings.push("Tüm Cisimler Yutuldu");
  }
  if (telemetry.whiteHoleRepulsionActive && telemetry.activeSector === "sector2") {
    warnings.push(`Ak Delik İtmesi (${telemetry.whiteHoleDistanceAU} AU)`);
  }
  if (telemetry.orbitalCaptureWarning) {
    warnings.push("Yörüngeye Kapılma");
  }
  if (telemetry.tidalStress > 0.35) {
    warnings.push(`Gelgit Gerilmesi %${Math.round(telemetry.tidalStress * 100)}`);
  }
  if (telemetry.heatShieldActive) {
    warnings.push(`Isı Kalkanı (${Math.round(telemetry.hullTempC)}°C)`);
  }
  if (telemetry.cryoRiskActive) {
    warnings.push(`Soğuma Riski (${Math.round(telemetry.hullTempC)}°C)`);
  } else if (telemetry.inPlanetShadow) {
    warnings.push("Gezegen Gölgesi");
  }
  if (telemetry.sensorNoise > 0.35 || telemetry.magnetosphereBodyName) {
    warnings.push("Manyetik Parazit");
  }
  if (telemetry.gravityAssistActive) {
    warnings.push("Sapan Etkisi");
  }
  if (telemetry.orbitShakeActive) {
    warnings.push("Disk Sarsıntısı");
  }
  if (telemetry.activeSector === "sector2" && heroProto && heroProto.diskTurbulencePct >= 40) {
    warnings.push(`Disk Türbülansı %${heroProto.diskTurbulencePct}`);
  }
  if (telemetry.activeSector === "sector1" && telemetry.accretionFlareLevel > 0.58) {
    warnings.push("Işık Yutulması");
  }

  const sectorBodies = getBodiesForSector(telemetry.activeSector);

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/25"
        />
      )}

      <aside
        aria-label="Menü ve Seçenekler"
        className={`fixed top-0 right-0 bottom-0 z-40 w-[272px] max-w-[88vw] border-l border-white/10 bg-[#080C15]/94 text-slate-100 shadow-2xl transition-transform duration-200 ease-out flex flex-col ${
          open ? "translate-x-0 pointer-events-auto" : "translate-x-full pointer-events-none"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <span className="text-xs font-semibold tracking-wide text-white">
            Menü / Seçenekler
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 text-xs">
          {/* Compact Status Summary */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-slate-400">
              <span>Durum</span>
              <span
                className={`font-mono-tabular font-semibold ${
                  telemetry.activeSector === "sector2" && telemetry.orbitLockState === "Kilitli"
                    ? "text-amber-300"
                    : "text-cyan-300"
                }`}
              >
                {telemetry.activeSector === "sector3"
                  ? telemetry.ignisPhase === "merged"
                    ? "Birleşme Evresi"
                    : "Çarpışma Evresi"
                  : telemetry.insideBlackHole
                  ? "Olay Ufku İçi"
                  : telemetry.activeSector === "sector2"
                  ? telemetry.orbitLockState
                  : telemetry.inGravityZone
                  ? "Çekim Tuzağı"
                  : "Serbest"}
              </span>
            </div>

            {telemetry.relWarpProgress > 0.01 && (
              <div className="space-y-1 border-t border-white/10 pt-2 mt-2 text-[11px]">
                <div className="flex items-center justify-between text-slate-400">
                  <span>Hız (β)</span>
                  <span className="font-mono-tabular text-cyan-300">
                    {telemetry.relWarpBetaC.toFixed(3)}c
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Lorentz (γ)</span>
                  <span className="font-mono-tabular text-sky-200">
                    {telemetry.relWarpGamma.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Aberasyon</span>
                  <span className="font-mono-tabular text-indigo-200">
                    {telemetry.relWarpAberrationDeg.toFixed(1)}°
                  </span>
                </div>
              </div>
            )}

            {telemetry.activeSector === "sector2" && (
              <>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Çeken</span>
                  <span className="font-mono-tabular text-slate-100 truncate max-w-[140px]">
                    {shortOrbitBody ?? "Yok"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400">
                  <span>Kaçış İtkisi</span>
                  <span className="font-mono-tabular text-sky-200 truncate max-w-[140px]">
                    {telemetry.orbitEscapeThrustLabel}
                  </span>
                </div>
                {telemetry.orbitLockState === "Kilitli" &&
                  telemetry.orbitEscapeAngleDeg !== null && (
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Çıkış Açısı</span>
                      <span className="font-mono-tabular text-amber-300">
                        {telemetry.orbitEscapeAngleDeg}°
                      </span>
                    </div>
                  )}
              </>
            )}

            {telemetry.activeSector === "sector3" && (() => {
              const b3 = telemetry.orbitLockBodyId
                ? SECTOR_3_BODIES.find((b) => b.id === telemetry.orbitLockBodyId)
                : null;
              return (
                <>
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Yörünge Durumu</span>
                    <span
                      className={`font-mono-tabular font-semibold ${
                        telemetry.orbitLockState === "Kilitli"
                          ? "text-amber-300"
                          : "text-emerald-300"
                      }`}
                    >
                      {telemetry.orbitLockState}
                    </span>
                  </div>
                  {b3 && (
                    <>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Çeken Cisim</span>
                        <span className="font-mono-tabular text-slate-100 truncate max-w-[140px]">
                          {b3.name.replace(/^YENİ YILDIZ:\s*/i, "")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Mesafe / Hız</span>
                        <span className="font-mono-tabular text-sky-200">
                          {b3.orbitRadiusAU !== undefined && b3.orbitRadiusAU > 0
                            ? `${b3.orbitRadiusAU.toFixed(2)} AU · ${b3.orbitalSpeedKms ?? 0} km/s`
                            : "Merkez (0.00 AU)"}
                        </span>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between text-slate-400">
                    <span>Kepler Hızı</span>
                    <span className="font-mono-tabular text-cyan-300">
                      {telemetry.cosmicTimeScale}x · Prograde
                    </span>
                  </div>
                  {!telemetry.ignisCinematicActive && telemetry.meteorFinaleStage === "idle" && (() => {
                    const sec = Math.max(0, Math.ceil(telemetry.meteorExploreRemainingSec));
                    const mm = String(Math.floor(sec / 60)).padStart(2, "0");
                    const ss = String(sec % 60).padStart(2, "0");
                    return (
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Keşif Süresi</span>
                        <span className="font-mono-tabular text-amber-300">
                          {mm}:{ss}
                        </span>
                      </div>
                    );
                  })()}
                </>
              );
            })()}

            {telemetry.activeSector === "sector1" && (
              <div className="flex items-center justify-between text-slate-400">
                <span>Kalan Cisim</span>
                <span className="font-mono-tabular text-slate-100">
                  {8 - telemetry.swallowedBodyIds.length}/8
                </span>
              </div>
            )}
          </div>

          {/* Short Active Warnings */}
          {(warnings.length > 0 || statusNotice) && (
            <div className="space-y-1.5 border-t border-white/10 pt-3">
              {warnings.slice(0, 4).map((w) => (
                <div
                  key={w}
                  className="flex items-center gap-2 text-[11px] font-medium text-amber-300"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate">{w}</span>
                </div>
              ))}
              {statusNotice && (
                <div className="text-[11px] text-cyan-200/90 leading-snug line-clamp-2">
                  {statusNotice}
                </div>
              )}
            </div>
          )}

          {/* Contextual Action Buttons */}
          <div className="space-y-1.5 border-t border-white/10 pt-3">
            {telemetry.autopilotActive && (
              <button
                type="button"
                onClick={() => runAndClose(onCancelAutopilot)}
                className="w-full flex items-center gap-2 rounded-md border border-amber-500/60 bg-amber-500/15 px-3 py-2 text-left font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
              >
                <Navigation className="h-3.5 w-3.5 shrink-0" />
                Otopilotu Durdur
              </button>
            )}

            {telemetry.insideBlackHole ? (
              <>
                <button
                  type="button"
                  onClick={() => runAndClose(onEnterSingularityWormhole)}
                  className="w-full flex items-center gap-2 rounded-md bg-cyan-400 px-3 py-2 text-left font-semibold text-slate-950 hover:bg-cyan-300 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Solucan Deliğine Dal
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onRestartCollapse)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  Döngüyü Sıfırla
                </button>
              </>
            ) : telemetry.activeSector === "sector3" ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => runAndClose(onStayInOrbit)}
                  className="w-full flex items-center gap-2 rounded-md border border-amber-500/60 bg-amber-500/15 px-3 py-2 text-left font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                >
                  <Radar className="h-3.5 w-3.5 shrink-0" />
                  Yörüngede Kal
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onEscapeOrbitThrust)}
                  className="w-full flex items-center gap-2 rounded-md border border-cyan-500/60 bg-cyan-500/15 px-3 py-2 text-left font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0" />
                  İtkiyle Ayrıl
                </button>
                {onAdvanceIgnisTime && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onAdvanceIgnisTime)}
                    className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <FastForward className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                    Zamanı Hızlandır ({telemetry.cosmicTimeScale}x)
                  </button>
                )}
                {!telemetry.ignisCinematicActive &&
                  telemetry.meteorFinaleStage === "idle" &&
                  onTriggerMeteorFinaleNow && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onTriggerMeteorFinaleNow)}
                      className="w-full flex items-center gap-2 rounded-md border border-red-500/55 bg-red-500/15 px-3 py-2 text-left font-medium text-red-200 hover:bg-red-500/25 transition-colors whitespace-nowrap"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                      Meteor Finalini Başlat
                    </button>
                  )}
                <button
                  type="button"
                  onClick={() => runAndClose(() => onSetIgnisPhase?.("collision"))}
                  className={`w-full flex items-center gap-2 rounded-md border px-3 py-2 text-left font-medium transition-colors whitespace-nowrap ${
                    telemetry.ignisPhase === "collision"
                      ? "border-orange-400 bg-orange-500/25 text-orange-100"
                      : "border-orange-500/45 bg-orange-500/10 text-orange-200 hover:bg-orange-500/20"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Zaman Atlamasını Başa Sar
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(() => onSetIgnisPhase?.("merged"))}
                  className={`w-full flex items-center gap-2 rounded-md border px-3 py-2 text-left font-medium transition-colors whitespace-nowrap ${
                    !telemetry.ignisCinematicActive && telemetry.ignisPhase === "merged"
                      ? "border-amber-400 bg-amber-500/25 text-amber-100"
                      : "border-amber-500/45 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                  }`}
                >
                  <Eye className="h-3.5 w-3.5 shrink-0" />
                  Birleşme Sonucuna Atla (08:00)
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onRestartCollapse)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-300 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  Çöküş Sektörüne Dön
                </button>
                <details className="pt-1.5 border-t border-white/10">
                  <summary className="cursor-pointer text-[11px] text-slate-400 hover:text-slate-200 select-none">
                    Kaptan Notu (İsteğe Bağlı)
                  </summary>
                  <div className="mt-2 space-y-1.5">
                    <textarea
                      value={emptyUniverseDraft}
                      onChange={(e) => onChangeEmptyUniverseDraft(e.target.value)}
                      rows={3}
                      placeholder="Ek gözlem notu..."
                      className="w-full rounded-md border border-white/15 bg-[#04070E] px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400 focus:outline-none resize-none"
                    />
                    <button
                      type="button"
                      onClick={() => runAndClose(onSaveEmptyUniverseDraft)}
                      className="w-full rounded-md border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] text-slate-200 hover:bg-white/10 transition-colors"
                    >
                      Notu Kaydet
                    </button>
                  </div>
                </details>
              </div>
            ) : telemetry.activeSector === "sector2" ? (
              <>
                <button
                  type="button"
                  onClick={() => runAndClose(onStayInOrbit)}
                  className="w-full flex items-center gap-2 rounded-md border border-amber-500/60 bg-amber-500/15 px-3 py-2 text-left font-medium text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap"
                >
                  <Radar className="h-3.5 w-3.5 shrink-0" />
                  Yörüngede Kal
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onEscapeOrbitThrust)}
                  className="w-full flex items-center gap-2 rounded-md border border-cyan-500/60 bg-cyan-500/15 px-3 py-2 text-left font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0" />
                  İtkiyle Ayrıl
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onEscapeOrbitSlingshot)}
                  className="w-full flex items-center gap-2 rounded-md border border-emerald-500/60 bg-emerald-500/15 px-3 py-2 text-left font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Sapanla Ayrıl
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onAdvanceFormationTime)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <FastForward className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                  Zamanı Hızlandır ({telemetry.cosmicTimeScale}x)
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onOrbitProtoplanetClose)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  Yakın Yörünge
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onAnalyzeDisk)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <Radar className="h-3.5 w-3.5 text-sky-300 shrink-0" />
                  Disk Analizi
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onToggleCoupling)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  {telemetry.energyMatterCoupling ? (
                    <>
                      <Link2 className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
                      Saçılım: Bağlı
                    </>
                  ) : (
                    <>
                      <Unlink2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      Saçılım: Ayrı
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => runAndClose(onRestartCollapse)}
                  className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-300 hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  Yeni Çöküş
                </button>
              </>
            ) : (
              <>
                {!telemetry.allPlanetsSwallowed && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onAccelerateSector1)}
                    className="w-full flex items-center gap-2 rounded-md border border-cyan-500/60 bg-cyan-500/15 px-3 py-2 text-left font-medium text-cyan-200 hover:bg-cyan-500/25 transition-colors whitespace-nowrap"
                  >
                    <FastForward className="h-3.5 w-3.5 shrink-0" />
                    Zamanı Hızlandır ({telemetry.cosmicTimeScale}x)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => runAndClose(onEnterBlackHole)}
                  className="w-full flex items-center gap-2 rounded-md bg-amber-500 px-3 py-2 text-left font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Olay Ufkuna Dal
                </button>
                {!telemetry.swallowedBodyIds.includes("vulcanis") && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onObserveVulcanis)}
                    className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <Eye className="h-3.5 w-3.5 text-orange-300 shrink-0" />
                    Vulcanis Gözlemi
                  </button>
                )}
                {telemetry.nearestBody && telemetry.nearestBody.data.id !== "gargantua" && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onInspectNearest)}
                    className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <Radar className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                    {telemetry.nearestBody.data.name.split(" / ")[0]}
                  </button>
                )}
                {telemetry.hullIntegrity < 96 && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onStabilizeHull)}
                    className="w-full flex items-center gap-2 rounded-md border border-emerald-500/60 bg-emerald-500/15 px-3 py-2 text-left font-medium text-emerald-200 hover:bg-emerald-500/25 transition-colors whitespace-nowrap"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    Gövdeyi Onar
                  </button>
                )}
                {(telemetry.cosmicTimeScale > 1 ||
                  telemetry.capturedCount > 0 ||
                  telemetry.swallowedBodyIds.length > 0) && (
                  <button
                    type="button"
                    onClick={() => runAndClose(onResetOrbits)}
                    className="w-full flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-left font-medium text-slate-300 hover:bg-white/10 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                    Yörüngeleri Sıfırla
                  </button>
                )}
              </>
            )}
          </div>

          {/* Route Selector */}
          <div className="space-y-1.5 border-t border-white/10 pt-3">
            <label htmlFor="hud-route-select" className="block text-[11px] text-slate-400">
              Rota Hedefi
            </label>
            <select
              id="hud-route-select"
              value={
                telemetry.lockedBodyId ??
                (telemetry.activeSector === "sector3"
                  ? "s3_pyro_terra"
                  : telemetry.activeSector === "sector2"
                  ? "s2_binary"
                  : "gargantua")
              }
              onChange={(e) => {
                onSelectRoute(e.target.value);
                onClose();
              }}
              className="w-full rounded-md border border-white/15 bg-[#0F172A] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {sectorBodies.map((b) => {
                const swallowed =
                  telemetry.activeSector === "sector1" &&
                  telemetry.swallowedBodyIds.includes(b.id);
                return (
                  <option key={b.id} value={b.id} disabled={swallowed}>
                    {swallowed ? `${b.name} (Yutuldu)` : b.name}
                  </option>
                );
              })}
            </select>
            {telemetry.activeSector !== "sector3" && onRelWarpHold && (
              <button
                type="button"
                onPointerDown={() => onRelWarpHold(true)}
                onPointerUp={() => onRelWarpHold(false)}
                onPointerLeave={() => onRelWarpHold(false)}
                onPointerCancel={() => onRelWarpHold(false)}
                className="w-full mt-1 rounded-md border border-indigo-400/50 bg-indigo-500/15 px-2.5 py-1.5 text-[11px] font-medium text-indigo-200 hover:bg-indigo-500/25 active:bg-indigo-500/35 transition-colors whitespace-nowrap"
              >
                Y (Basılı Tut) · Işık Hızı Geçişi
              </button>
            )}
          </div>

          {/* Compact Telemetry Grid */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-2 border-t border-white/10 pt-3 text-[11px]">
            <div>
              <div className="text-slate-500">Hız</div>
              <div className="font-mono-tabular text-slate-100">{telemetry.speedAU} AU/s</div>
            </div>
            <div>
              <div className="text-slate-500">Gövde</div>
              <div className="font-mono-tabular text-slate-100">
                %{Math.round(telemetry.hullIntegrity)}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Isı</div>
              <div className="font-mono-tabular text-slate-100">
                {Math.round(telemetry.hullTempC)}°C
              </div>
            </div>
            <div>
              <div className="text-slate-500">Enerji</div>
              <div className="font-mono-tabular text-slate-100">
                %{Math.round(telemetry.batteryPct)}
              </div>
            </div>
          </div>

          {/* Secondary Panels */}
          <div className="grid grid-cols-2 gap-1.5 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={() => runAndClose(onOpenMap)}
              className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              Harita
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onOpenAi)}
              className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <Bot className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              Anlatıcı
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onOpenLog)}
              className="flex items-center gap-1.5 rounded-md border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              Seyir ({observedCount}/{ALL_UNIVERSE_BODIES.length})
            </button>
            <button
              type="button"
              onClick={() => runAndClose(onToggleTouchPad)}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-2 text-[11px] transition-colors whitespace-nowrap ${
                touchPadOpen
                  ? "border-cyan-400/60 bg-cyan-500/15 text-cyan-200"
                  : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"
              }`}
            >
              <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
              Uçuş Tuşları
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
