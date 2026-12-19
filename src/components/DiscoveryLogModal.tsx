import React from "react";
import { BookOpen, RotateCcw, Sparkles, X } from "lucide-react";
import { ALL_UNIVERSE_BODIES } from "../data/universeData";
import { BlackHoleCanon } from "./ShipAiDrawer";

interface DiscoveryLogModalProps {
  open: boolean;
  onClose: () => void;
  observedIds: string[];
  blackHoleCanon: BlackHoleCanon | null;
  onResetProgress: () => void;
}

export const DiscoveryLogModal: React.FC<DiscoveryLogModalProps> = ({
  open,
  onClose,
  observedIds,
  blackHoleCanon,
  onResetProgress,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl rounded-xl border border-slate-800 bg-[#0B0F19] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-cyan-400" />
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Seyir Defteri ve Evren Kanunu
              </h2>
              <p className="text-xs text-slate-400">
                Her iki evren sektöründeki gözlem noktaları ve olay ufku içi kanun kaydı
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <X className="h-3.5 w-3.5" />
              Kapat
            </span>
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto space-scroll">
          {/* Black Hole Interior Canon */}
          <div className="rounded-lg border border-slate-800 bg-[#111827] p-4 space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Sparkles className="h-4 w-4" />
              <span>Kara Delik İçi Evren Kanunu</span>
            </div>
            {blackHoleCanon ? (
              <>
                <div className="text-sm font-bold text-white">{blackHoleCanon.title}</div>
                <p className="text-xs text-slate-300 leading-relaxed">{blackHoleCanon.law}</p>
              </>
            ) : (
              <p className="text-xs text-slate-400">
                Henüz tanımlanmadı. Olay ufkunun içine (95 AU altı) girip hayal ettiğiniz dünyayı anlatıcıya yazabilirsiniz.
              </p>
            )}
          </div>

          {/* Celestial Bodies Checklist */}
          <div>
            <h3 className="text-xs font-semibold text-slate-300 mb-2">
              Gözlem Noktaları ({observedIds.length} / {ALL_UNIVERSE_BODIES.length})
            </h3>
            <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-[#111827]">
              {ALL_UNIVERSE_BODIES.map((b) => {
                const visited = observedIds.includes(b.id);
                return (
                  <div key={b.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                    <div>
                      <div className="font-medium text-slate-100">{b.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {b.isWhiteHole
                          ? "Ak Delik (Tek Yönlü Çıkış)"
                          : b.isWormhole
                          ? "Einstein-Rosen Geçiş Kapısı"
                          : b.isPrimaryTarget
                          ? "Ana Keşif Hedefi"
                          : "Uzak Gözlem Noktası"}{" "}
                        · {b.systemName}
                      </div>
                    </div>
                    <span className={visited ? "text-emerald-400 font-medium" : "text-slate-500"}>
                      {visited ? "Gözlemlendi" : "Uzakta"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onResetProgress}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-800/70 bg-rose-950/30 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-950/60 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Evren Kanununu ve Kaydı Sıfırla
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
