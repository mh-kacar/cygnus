import React, { useState } from "react";
import { Compass, Navigation, Sparkles, X } from "lucide-react";
import {
  CelestialBodyData,
  getBodiesForSector,
  getOrbitEscapeProfile,
  SECTOR_2_BODIES,
  SECTOR_3_BODIES,
  WORLD_TO_AU,
} from "../data/universeData";
import { TelemetrySnapshot } from "../three/universeEngine";

interface SectorMapModalProps {
  open: boolean;
  onClose: () => void;
  telemetry: TelemetrySnapshot;
  discoveredIds: string[];
  onLockAndFly: (bodyId: string) => void;
}

export const SectorMapModal: React.FC<SectorMapModalProps> = ({
  open,
  onClose,
  telemetry,
  discoveredIds,
  onLockAndFly,
}) => {
  const [imgError, setImgError] = useState(false);

  if (!open) return null;

  const isSector2 = telemetry.activeSector === "sector2";
  const isSector3 = telemetry.activeSector === "sector3";
  const activeBodies = getBodiesForSector(telemetry.activeSector);
  const visibleBodies =
    isSector2 || isSector3
      ? activeBodies
      : activeBodies.filter((body) => !telemetry.swallowedBodyIds.includes(body.id));

  const radarSize = 360;
  const maxWorldRadius = isSector3 ? 560 : 350;
  const toRadar = (coord: number) => ((coord / maxWorldRadius) * 0.44 + 0.5) * radarSize;

  const shipRx = toRadar(telemetry.x / WORLD_TO_AU);
  const shipRz = toRadar(telemetry.z / WORLD_TO_AU);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-5xl rounded-xl border border-slate-800 bg-[#0B0F19] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Compass className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-100">
                {isSector3
                  ? "Ignis-Alpha Kaos Sistemi Haritası ve Canlı Radar"
                  : isSector2
                  ? "Yeni Doğan Evren Haritası ve Canlı Radar (Ak Delik Ötesi)"
                  : "Sektör Haritası ve Kaçınılmaz Çöküş Radarı"}
              </h2>
              <p className="text-xs text-slate-400">
                {isSector3
                  ? telemetry.ignisPhase === "merged"
                    ? "Birleşme Evresi · Pyro-Terra, enkaz halkası ve yeni oluşan uydu Pyroluna"
                    : "Çarpışma Evresi · Terra-Infernus & Pyroxis şok dalgası ve enkaz halkası"
                  : isSector2
                  ? "Ak Delik patlaması sonrası doğan egzotik sistemler · Ak Deliğe geri giriş mümkün değildir"
                  : "Merkezdeki çekim alanı her turda daralıyor · Bir cisme tıklayarak yaklaşın"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <span className="flex items-center gap-1.5">
              <X className="h-3.5 w-3.5" />
              Kapat
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-5">
          {/* Left: Sector Briefing / Reference Map */}
          {isSector3 ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Ignis-Alpha Kaos Evreni</span>
                <span className="font-mono-tabular text-amber-300">
                  {telemetry.ignisPhase === "merged" ? "Birleşme Evresi" : "Çarpışma Evresi"}
                </span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#07090E] p-4 space-y-2.5 flex-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Sparkles className="h-4 w-4" />
                  <span>Çarpışma & Enkaz Halkası Sistemi</span>
                </div>
                <div className="space-y-2 max-h-[340px] overflow-y-auto space-scroll pr-1">
                  {SECTOR_3_BODIES.map((b) => {
                    const isLockedHere = telemetry.orbitLockBodyId === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          onLockAndFly(b.id);
                          onClose();
                        }}
                        className={`w-full text-left rounded-lg border px-3 py-2 transition-colors ${
                          isLockedHere
                            ? "border-amber-400 bg-amber-500/15"
                            : "border-slate-800/90 bg-[#111827] hover:border-amber-500/70"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 truncate">
                            {b.name}
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            {b.orbitRadiusAU !== undefined && b.orbitRadiusAU > 0 && (
                              <span className="font-mono-tabular text-[10px] text-cyan-300">
                                {b.orbitRadiusAU.toFixed(2)} AU
                              </span>
                            )}
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: b.accentColor }}
                            />
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 mt-0.5">
                          <span className="truncate">{b.subtitle}</span>
                          {b.orbitStatusLabel && (
                            <span
                              className={`font-mono-tabular text-[10px] shrink-0 ${
                                b.orbitStatusLabel.includes("Kararlı")
                                  ? "text-emerald-400"
                                  : "text-amber-300"
                              }`}
                            >
                              {b.orbitalSpeedKms && b.orbitalSpeedKms > 0
                                ? `${b.orbitalSpeedKms} km/s · ${b.orbitStatusLabel}`
                                : b.orbitStatusLabel}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : isSector2 ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>2. Evren Sektörü (Kara Delik Bulunmaz)</span>
                <span className="font-mono-tabular text-emerald-400">Kararlı Uzay-Zaman</span>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#07090E] p-4 space-y-2.5 flex-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <Sparkles className="h-4 w-4" />
                  <span>Yeni Evren & Ak Delik Çıkışı</span>
                </div>
                <div className="space-y-2 max-h-[340px] overflow-y-auto space-scroll pr-1">
                  {SECTOR_2_BODIES.map((b) => {
                    const formInfo = telemetry.formationSystems?.find((f) => f.id === b.id);
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          onLockAndFly(b.id);
                          onClose();
                        }}
                        className="w-full text-left rounded-lg border border-slate-800/90 bg-[#111827] px-3 py-2 hover:border-cyan-500/70 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100">{b.name}</span>
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: b.accentColor }}
                          />
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {formInfo
                            ? `${formInfo.stageLabel} (%${Math.round(formInfo.progress * 100)})`
                            : b.subtitle}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Referans Çevre Haritası (Çekirdek Sektör)</span>
                <span className="font-mono-tabular">Çöküş Oranı: %{Math.round(telemetry.collapseProgress * 100)}</span>
              </div>
              <div className="relative overflow-hidden rounded-lg border border-slate-800 bg-[#07090E] aspect-video flex items-center justify-center">
                {!imgError ? (
                  <img
                    src="/assets/aistudio/image_089f1a10.png"
                    alt="Cygnus-X Sektör Referans Haritası"
                    referrerPolicy="no-referrer"
                    onError={() => setImgError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-slate-400">
                    <Compass className="h-8 w-8 text-cyan-400 mb-2" />
                    <span className="text-sm font-medium text-slate-200">Cygnus-X Çöküş Sektörü</span>
                    <span className="text-xs mt-1">
                      Merkez: Gargantua (Tekillikte Gizli Solucan Deliği) · 8 Ana Gök Cismi
                    </span>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-300 border-t border-slate-800/80 pt-3">
                <div>Merkez: Gargantua (Kaçınılmaz Çekim)</div>
                <div>Tekillik: Gizli Solucan Deliği</div>
                <div>Sol Üst: Aethelgard (Gaz Devi)</div>
                <div>Sağ Üst: Kryos-9 (Buzul Dünya)</div>
                <div>Sol Alt: Vulcanis (Volkanik Lav)</div>
                <div>Sağ Alt: Aethelis / Oros (Kızıl Çöl)</div>
              </div>
            </div>
          )}

          {/* Right: Live Interactive Top-Down 3D Radar */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                {isSector3
                  ? "Canlı X-Z Radarı (Ignis-Alpha & Enkaz Halkası)"
                  : isSector2
                  ? "Canlı X-Z Radarı (Ak Delik & Yeni Evren)"
                  : "Canlı X-Z Çöküş Radarı"}
              </span>
              <span className="font-mono-tabular text-cyan-400">
                Konum: {telemetry.x}, {telemetry.z} AU
              </span>
            </div>

            <div className="flex items-center justify-center rounded-lg border border-slate-800 bg-[#07090E] p-3">
              <svg
                width={radarSize}
                height={radarSize}
                viewBox={`0 0 ${radarSize} ${radarSize}`}
                className="max-w-full h-auto"
              >
                {/* Radar concentric rings */}
                <circle
                  cx={radarSize / 2}
                  cy={radarSize / 2}
                  r={radarSize * 0.42}
                  fill="none"
                  stroke="#1E293B"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={radarSize / 2}
                  cy={radarSize / 2}
                  r={radarSize * 0.28}
                  fill="none"
                  stroke="#1E293B"
                />
                {/* Concentric Kepler Orbital Guide Rings (Sector 3) */}
                {isSector3 &&
                  SECTOR_3_BODIES.filter(
                    (b) => b.orbitParentId === "s3_ignis_alpha" && (b.orbitWorldRadius ?? 0) > 0
                  ).map((b) => (
                    <circle
                      key={`kepler-ring-${b.id}`}
                      cx={radarSize / 2}
                      cy={radarSize / 2}
                      r={((b.orbitWorldRadius ?? 0) / maxWorldRadius) * 0.44 * radarSize}
                      fill="none"
                      stroke={b.id === "s3_pyro_terra" ? "#FB923C" : "#334155"}
                      strokeOpacity={b.id === "s3_pyro_terra" ? 0.65 : 0.7}
                      strokeWidth={b.id === "s3_pyro_terra" ? 1.1 : 0.85}
                      strokeDasharray={b.orbitOrder === 6 ? "2 3" : "4 3"}
                    />
                  ))}
                {/* 500 AU Black Hole Danger Zone (Sector 1 only) */}
                {!isSector2 && !isSector3 && (
                  <circle
                    cx={radarSize / 2}
                    cy={radarSize / 2}
                    r={(100 / maxWorldRadius) * 0.44 * radarSize}
                    fill="rgba(245, 158, 11, 0.08)"
                    stroke="#F59E0B"
                    strokeOpacity={0.55}
                    strokeDasharray="3 3"
                  />
                )}
                {/* Axis lines */}
                <line
                  x1={0}
                  y1={radarSize / 2}
                  x2={radarSize}
                  y2={radarSize / 2}
                  stroke="#1E293B"
                  strokeWidth={1}
                />
                <line
                  x1={radarSize / 2}
                  y1={0}
                  x2={radarSize / 2}
                  y2={radarSize}
                  stroke="#1E293B"
                  strokeWidth={1}
                />

                {/* Celestial Bodies */}
                {visibleBodies.map((body: CelestialBodyData) => {
                  const pos = telemetry.livePositions?.[body.id] ?? body.position;
                  const cx = toRadar(pos[0]);
                  const cy = toRadar(pos[2]);
                  const isLocked = telemetry.lockedBodyId === body.id;
                  const isOrbitCaptured =
                    (isSector2 || isSector3) && telemetry.orbitLockBodyId === body.id;
                  const orbitProfile = isSector2 ? getOrbitEscapeProfile(body) : null;
                  const isDiscovered = discoveredIds.includes(body.id);

                  return (
                    <g
                      key={body.id}
                      className="cursor-pointer"
                      onClick={() => {
                        onLockAndFly(body.id);
                        onClose();
                      }}
                    >
                      {isSector3 && body.id === "s3_pyro_terra" && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={(38 / maxWorldRadius) * 0.44 * radarSize}
                          fill="rgba(249, 115, 22, 0.07)"
                          stroke="#FDBA74"
                          strokeOpacity={0.85}
                          strokeWidth={1.1}
                          strokeDasharray="3 2"
                        />
                      )}
                      {isSector3 && body.orbitSoiWorld && body.orbitSoiWorld > 0 && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={(body.orbitSoiWorld / maxWorldRadius) * 0.44 * radarSize}
                          fill={
                            isOrbitCaptured ? "rgba(245, 158, 11, 0.16)" : "rgba(56, 189, 248, 0.03)"
                          }
                          stroke={isOrbitCaptured ? "#F59E0B" : body.accentColor}
                          strokeOpacity={isOrbitCaptured ? 0.95 : 0.25}
                          strokeWidth={isOrbitCaptured ? 1.5 : 0.8}
                          strokeDasharray="2 3"
                        />
                      )}
                      {orbitProfile && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={(orbitProfile.soiRadiusWorld / maxWorldRadius) * 0.44 * radarSize}
                          fill={isOrbitCaptured ? "rgba(245, 158, 11, 0.14)" : "rgba(56, 189, 248, 0.04)"}
                          stroke={isOrbitCaptured ? "#F59E0B" : body.accentColor}
                          strokeOpacity={isOrbitCaptured ? 0.9 : 0.35}
                          strokeWidth={isOrbitCaptured ? 1.6 : 0.9}
                          strokeDasharray="3 3"
                        />
                      )}
                      {(body.isWormhole || body.isWhiteHole) && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={10}
                          fill={body.isWhiteHole ? "rgba(248, 250, 252, 0.18)" : "rgba(34, 211, 238, 0.14)"}
                          stroke={body.isWhiteHole ? "#F8FAFC" : "#22D3EE"}
                          strokeWidth={1.2}
                          strokeDasharray="2 2"
                        />
                      )}
                      {isLocked && (
                        <circle
                          cx={cx}
                          cy={cy}
                          r={13}
                          fill="none"
                          stroke="#06B6D4"
                          strokeWidth={1.5}
                        />
                      )}
                      <circle
                        cx={cx}
                        cy={cy}
                        r={body.id === "gargantua" ? 7 : body.isWhiteHole ? 6.5 : 5.2}
                        fill={body.accentColor}
                        stroke={isDiscovered ? "#F8FAFC" : "#0F172A"}
                        strokeWidth={isDiscovered ? 1.5 : 1}
                      />
                      <text
                        x={cx + 9}
                        y={cy + 3}
                        fill={body.isWhiteHole ? "#F8FAFC" : body.isNewSystem ? "#93C5FD" : "#CBD5E1"}
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {body.isWhiteHole
                          ? "Ak Delik"
                          : body.name.split(" / ")[0].split(" & ")[0]}
                      </text>
                    </g>
                  );
                })}

                {/* Ship marker */}
                <g transform={`translate(${shipRx}, ${shipRz}) rotate(${telemetry.headingDeg})`}>
                  <polygon
                    points="0,-8 6,6 0,3 -6,6"
                    fill="#22D3EE"
                    stroke="#FFFFFF"
                    strokeWidth={1}
                  />
                </g>
              </svg>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                {isSector3
                  ? telemetry.orbitLockState === "Kilitli" && telemetry.orbitEscapeHint
                    ? telemetry.orbitEscapeHint
                    : "Ignis-Alpha Merkezli Kepler Yörüngeleri (0.30 → 4.20 AU · Prograde)"
                  : isSector2
                  ? telemetry.orbitLockState === "Kilitli"
                    ? `Yörünge Kilitli: ${telemetry.orbitLockBodyName} · Kaçış: ${telemetry.orbitEscapeThrustLabel}`
                    : "Kesikli Halkalar: Kütleçekim Kuyuları (SOI) · Serbest Uçuş"
                  : telemetry.allPlanetsSwallowed
                  ? "8 cisim yutuldu; gemi kaçınılmaz olarak olay ufkuna sürükleniyor."
                  : telemetry.swallowedBodyNames.length > 0
                  ? `Yutulanlar: ${telemetry.swallowedBodyNames.join(", ")}`
                  : "Kesikli Turuncu: Daralan 500 AU Kara Delik Çekim Sınırı"}
              </span>
              <span className="flex items-center gap-1 text-cyan-400">
                <Navigation className="h-3.5 w-3.5" />
                Tıkla ve Uç
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

