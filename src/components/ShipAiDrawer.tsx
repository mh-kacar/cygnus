import React, { useEffect, useRef, useState } from "react";
import { AlertCircle, Bot, LogOut, Send, Sparkles, X } from "lucide-react";
import { SectorId } from "../data/universeData";

export interface ChatMessage {
  id: string;
  role: "ai" | "captain" | "error";
  locationLabel?: string;
  text: string;
  nextActions?: string[];
  timestamp: string;
}

export interface BlackHoleCanon {
  title: string;
  law: string;
  primaryColor: string;
  secondaryColor: string;
  hasStarFormation?: boolean;
  hasLawRock?: boolean;
}

interface ShipAiDrawerProps {
  open: boolean;
  onClose: () => void;
  locationName: string;
  activeSector: SectorId;
  insideBlackHole: boolean;
  blackHoleCanon: BlackHoleCanon | null;
  messages: ChatMessage[];
  isLoading: boolean;
  onSendMessage: (msg: string) => void;
  onExitBlackHole: () => void;
}

const OUTER_PROMPTS = [
  "Motorları tam güçte zorlayıp kaçmaya çalış",
  "Zamanı hızlandır",
  "Olay ufkuna dal",
  "Kara deliğe yaklaş",
];

const SECTOR2_PROMPTS = [
  "Yörüngede Kal",
  "İtki Verip Ayrıl",
  "Sapanla Yön Değiştir",
  "Gezegene daha yakın bir yörüngeye gir",
  "Zamanı ilerleterek soğuma evresini izle",
];

const IGNIS_PROMPTS = [
  "Çarpışma evresini göster",
  "Birleşme evresine geç",
  "Pyroluna uydusunu incele",
  "Enkaz halkasını analiz et",
];

const INTERIOR_CANON_PROMPTS = [
  "Tekillikteki solucan deliğine dal",
  "Oluşumu yeniden başlat",
  "Yeni çöküş döngüsünü başlat",
];

const UNKNOWN_INTERIOR_PROMPTS = [
  "Tekillikteki gizli solucan deliğinden geç",
  "İçeride zaman tersine aksın ve camdan kuleler yükselsin",
  "Burası yıldızların doğduğu altın bir ışık okyanusu olsun",
];

export const ShipAiDrawer: React.FC<ShipAiDrawerProps> = ({
  open,
  onClose,
  locationName,
  activeSector,
  insideBlackHole,
  blackHoleCanon,
  messages,
  isLoading,
  onSendMessage,
  onExitBlackHole,
}) => {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSendMessage(trimmed);
    setInput("");
  };

  const quickPrompts = insideBlackHole
    ? blackHoleCanon
      ? INTERIOR_CANON_PROMPTS
      : UNKNOWN_INTERIOR_PROMPTS
    : activeSector === "sector3"
    ? IGNIS_PROMPTS
    : activeSector === "sector2"
    ? SECTOR2_PROMPTS
    : OUTER_PROMPTS;

  return (
    <aside className="fixed left-4 top-16 bottom-28 z-30 w-[410px] max-w-[calc(100vw-2rem)] flex flex-col rounded-xl border border-slate-800 bg-[#0B0F19]/95 shadow-2xl overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bot className="h-5 w-5 text-cyan-400 shrink-0" />
          <div className="min-w-0">
            <h3 className="font-display text-sm font-bold text-white truncate">
              Simülasyon Motoru ve Kokpit Anlatıcısı
            </h3>
            <p className="text-[11px] text-cyan-300 truncate">{locationName}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Anlatıcı panelini kapat"
          className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white transition-colors shrink-0"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Black Hole Canon Banner when inside Event Horizon */}
      {insideBlackHole && (
        <div className="border-b border-slate-800 bg-[#101324] px-4 py-2.5 text-xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-semibold text-amber-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {blackHoleCanon ? blackHoleCanon.title : "Bilinmeyen Olay Ufku İçi"}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate mt-0.5">
              {blackHoleCanon
                ? blackHoleCanon.law
                : "İçeride ne olmasını istediğinizi yazın; evrenin kanununa dönüşsün."}
            </p>
          </div>
          <button
            type="button"
            onClick={onExitBlackHole}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-cyan-400 hover:text-white whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3 w-3" />
            Dışarı Çık
          </button>
        </div>
      )}

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-scroll p-4 space-y-3">
        {messages.map((m, idx) => {
          const isLastAi = m.role === "ai" && idx === messages.length - 1;
          return (
            <div
              key={m.id}
              className={`rounded-lg border p-3 text-xs leading-relaxed ${
                m.role === "captain"
                  ? "ml-6 border-cyan-800/60 bg-cyan-950/35 text-cyan-50"
                  : m.role === "error"
                  ? "border-rose-800/70 bg-rose-950/40 text-rose-200"
                  : "mr-2 border-slate-800 bg-[#111827] text-slate-200"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                <span className="font-semibold flex items-center gap-1">
                  {m.role === "error" && <AlertCircle className="h-3 w-3 text-rose-400" />}
                  {m.role === "captain"
                    ? "Kaptan"
                    : m.role === "error"
                    ? "Sistem Hatası"
                    : m.locationLabel || "Kokpit Anlatıcısı"}
                </span>
                <span className="font-mono-tabular">{m.timestamp}</span>
              </div>
              <p className="whitespace-pre-wrap">{m.text}</p>

              {/* Clickable next actions on latest narrator turn */}
              {isLastAi && m.nextActions && m.nextActions.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex flex-wrap gap-1.5">
                  {m.nextActions.map((act) => (
                    <button
                      key={act}
                      type="button"
                      disabled={isLoading}
                      onClick={() => onSendMessage(act)}
                      className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-45 transition-colors text-left"
                    >
                      {act}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {isLoading && (
          <div className="mr-4 rounded-lg border border-slate-800 bg-[#111827] p-3 text-xs text-slate-400">
            Simülasyon motoru telemetriyi ve anlatıyı güncelliyor...
          </div>
        )}
      </div>

      {/* Quick Starters */}
      <div className="border-t border-slate-800/80 px-3 py-2 flex flex-wrap gap-1.5 bg-[#090D16]">
        {quickPrompts.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isLoading}
            onClick={() => onSendMessage(q)}
            className="rounded-md border border-slate-700/80 bg-slate-800/70 px-2.5 py-1 text-[11px] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300 disabled:opacity-45 transition-colors text-left"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-800 p-3 bg-[#0B0F19]"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            insideBlackHole && !blackHoleCanon
              ? "Kara deliğin içini hayal edip tanımlayın..."
              : "Rota komutu veya kara delik içi tanımı yazın..."
          }
          className="flex-1 rounded-lg border border-slate-700 bg-[#111827] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="inline-flex items-center justify-center rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 transition-colors shrink-0"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
};
