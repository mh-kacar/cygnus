import React, { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { MeteorFinaleStage } from "../three/meteorFinaleBuilder";

interface MeteorFinaleOverlayProps {
  stage: MeteorFinaleStage;
  progress: number;
  onReplaySector3: () => void;
  onRestartAll: () => void;
}

/**
 * Astrophysically realistic armored-cockpit POV finale overlay:
 * - Spiderweb micrometeorite cracks & light refractions spreading across the panoramic canopy
 * - Shaking gloved hands gripping dual control sticks under dimmed red emergency lighting
 * - Flickering military/aviation warnings ("YAKIN ÇARPIŞMA TEHLİKESİ / IMPACT IMMINENT", "ZIRH İHLALİ")
 * - Frozen impact-millisecond frame with static noise, subtle glitch scanlines, lock-on markers,
 *   and glowing red/white industrial "SİMÜLASYON BİTTİ" typography.
 */
export const MeteorFinaleOverlay: React.FC<MeteorFinaleOverlayProps> = ({
  stage,
  progress,
  onReplaySector3,
  onRestartAll,
}) => {
  const [flicker, setFlicker] = useState(0);

  useEffect(() => {
    if (stage === "idle") return;
    const id = window.setInterval(() => {
      setFlicker((prev) => (prev + 1) % 60);
    }, stage === "swarm" ? 65 : 140);
    return () => window.clearInterval(id);
  }, [stage]);

  if (stage === "idle") return null;

  const isEnded = stage === "ended";
  const isSwarm = stage === "swarm";
  const intensity = isEnded ? 1 : isSwarm ? 0.35 + progress * 0.65 : 0.16 + progress * 0.24;

  // Deterministic cockpit shake during high-energy approach; sharp frozen jolt on ended
  const shakeX = isSwarm ? Math.sin(flicker * 2.7) * (3 + progress * 5.5) : 0;
  const shakeY = isSwarm ? Math.cos(flicker * 3.1) * (2 + progress * 4) : 0;
  const warnBlink = isEnded || flicker % 3 !== 0;

  return (
    <div
      className={`fixed inset-0 z-30 overflow-hidden select-none ${
        isEnded ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      {/* 1. Dimmed Emergency Red Wash & Dust Veil Vignette */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: Math.min(0.94, intensity * 0.94),
          backgroundImage: `radial-gradient(ellipse 68% 60% at 50% 42%, rgba(255, 110, 48, ${
            0.06 * intensity
          }) 0%, rgba(120, 22, 16, ${0.18 * intensity}) 54%, rgba(18, 6, 7, ${
            0.64 * intensity
          }) 86%, rgba(4, 3, 5, ${0.9 * intensity}) 100%)`,
        }}
      />

      {/* 2. Emergency Cabin Red Strobe Flanks */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: isEnded ? 0.85 : isSwarm ? (warnBlink ? 0.72 : 0.38) : 0.3,
          backgroundImage:
            "radial-gradient(circle at 6% 76%, rgba(220, 38, 38, 0.38) 0%, transparent 29%), radial-gradient(circle at 94% 76%, rgba(220, 38, 38, 0.38) 0%, transparent 29%)",
        }}
      />

      {/* 3. Static Interference Scanlines & Subtle Horizontal Glitch Bars */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          opacity: isEnded ? 0.24 : isSwarm ? 0.12 + progress * 0.14 : 0.06,
          backgroundImage:
            "repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 1px, transparent 1px, transparent 3px)",
        }}
      />
      {(isSwarm || isEnded) && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            opacity: flicker % 5 === 0 ? 0.45 : 0.18,
          }}
        >
          <div
            className="absolute left-0 right-0 h-[2px] bg-red-500/55"
            style={{ top: `${18 + ((flicker * 19) % 62)}%` }}
          />
          <div
            className="absolute left-0 right-0 h-px bg-slate-200/45"
            style={{ top: `${11 + ((flicker * 31) % 74)}%` }}
          />
          <div
            className="absolute left-[14%] right-[36%] h-[3px] bg-red-600/25"
            style={{ top: `${26 + ((flicker * 13) % 48)}%` }}
          />
        </div>
      )}

      {/* 4. Armored Panoramic Canopy Spiderweb Cracks & Micrometeorite Impact Refractions */}
      <svg
        viewBox="0 0 1280 720"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full pointer-events-none"
        style={{
          opacity: isEnded ? 0.92 : isSwarm ? Math.min(0.88, 0.25 + progress * 0.72) : progress * 0.35,
          transform: `translate3d(${shakeX * 0.5}px, ${shakeY * 0.5}px, 0)`,
        }}
      >
        <defs>
          <radialGradient id="impactFlare1" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,244,225,0.9)" />
            <stop offset="35%" stopColor="rgba(255,150,70,0.45)" />
            <stop offset="100%" stopColor="rgba(255,80,30,0)" />
          </radialGradient>
        </defs>

        {/* Left-upper micrometeorite spiderweb impact */}
        <g stroke="rgba(235, 244, 255, 0.78)" fill="none" strokeLinecap="round">
          <circle cx="235" cy="182" r="7" fill="url(#impactFlare1)" stroke="none" />
          <path d="M235 182 L152 110 M235 182 L112 195 M235 182 L185 288 M235 182 L318 238 M235 182 L322 128 M235 182 L248 74" strokeWidth="1.5" />
          <path d="M196 148 L242 122 L288 152 L282 214 L208 236 L168 188 Z" strokeWidth="0.9" opacity="0.82" />
          <path d="M170 124 L245 90 L310 135 L306 232 L195 268 L138 192 Z" strokeWidth="0.65" opacity="0.58" />
          {/* Light refraction prism streak */}
          <path d="M235 182 L185 288" stroke="rgba(255, 130, 82, 0.65)" strokeWidth="0.9" />
          <path d="M235 182 L322 128" stroke="rgba(165, 215, 255, 0.55)" strokeWidth="0.8" />
        </g>

        {/* Right-mid micrometeorite spiderweb fracture */}
        {(isEnded || progress > 0.28) && (
          <g stroke="rgba(232, 242, 255, 0.8)" fill="none" strokeLinecap="round">
            <circle cx="1055" cy="245" r="8" fill="url(#impactFlare1)" stroke="none" />
            <path d="M1055 245 L1165 188 M1055 245 L1190 295 M1055 245 L1098 378 M1055 245 L948 312 M1055 245 L952 178 M1055 245 L1065 112" strokeWidth="1.6" />
            <path d="M1002 210 L1060 176 L1122 216 L1116 286 L1018 302 L982 256 Z" strokeWidth="0.95" opacity="0.8" />
            <path d="M970 192 L1062 138 L1155 198 L1148 320 L1002 342 L955 266 Z" strokeWidth="0.65" opacity="0.56" />
            <path d="M1055 245 L1190 295" stroke="rgba(255, 145, 92, 0.62)" strokeWidth="0.9" />
          </g>
        )}

        {/* Massive center-top stress fracture right at hero boulder freeze */}
        {(isEnded || progress > 0.62) && (
          <g stroke="rgba(248, 250, 252, 0.85)" fill="none" strokeLinecap="round">
            <circle cx="635" cy="215" r="14" fill="url(#impactFlare1)" stroke="none" />
            <path d="M635 215 L525 110 M635 215 L765 92 M635 215 L815 245 M635 215 L455 258 M635 215 L580 355 M635 215 L728 338" strokeWidth="1.9" />
            <path d="M555 162 L642 132 L724 166 L748 258 L628 305 L535 250 Z" strokeWidth="1.0" opacity="0.72" />
            <path d="M495 135 L645 90 L772 136 L802 275 L615 342 L485 266 Z" strokeWidth="0.65" opacity="0.48" />
            <path d="M635 215 L455 258" stroke="rgba(255, 115, 70, 0.72)" strokeWidth="1.0" />
            <path d="M635 215 L765 92" stroke="rgba(180, 224, 255, 0.62)" strokeWidth="0.9" />
          </g>
        )}

        {/* Subtle perimeter rim reflection */}
        <path
          d="M 105 720 C 38 490, 50 185, 225 58 C 430 -8, 850 -8, 1055 58 C 1230 185, 1242 490, 1175 720"
          fill="none"
          stroke="rgba(239, 68, 68, 0.42)"
          strokeWidth="3"
        />
      </svg>

      {/* 5. Shaking First-Person Cockpit Frame, Emergency Panels, Dual Joysticks & Gloved Hands */}
      {(isSwarm || isEnded) && (
        <svg
          viewBox="0 0 1280 720"
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-0 h-full w-full pointer-events-none"
          style={{
            opacity: isEnded ? 0.96 : Math.min(0.94, progress * 1.15),
            transform: `translate3d(${shakeX}px, ${shakeY}px, 0)`,
          }}
        >
          <defs>
            <linearGradient id="armoredMetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#231D1F" />
              <stop offset="55%" stopColor="#120F12" />
              <stop offset="100%" stopColor="#070609" />
            </linearGradient>
            <linearGradient id="gloveArm" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#9E9792" />
              <stop offset="55%" stopColor="#665E5A" />
              <stop offset="100%" stopColor="#2D2726" />
            </linearGradient>
            <radialGradient id="visorDark" cx="50%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#3B1A12" />
              <stop offset="35%" stopColor="#110B0C" />
              <stop offset="100%" stopColor="#050406" />
            </radialGradient>
            <linearGradient id="helmetOuter" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B8B1AA" />
              <stop offset="44%" stopColor="#756D68" />
              <stop offset="100%" stopColor="#231E1E" />
            </linearGradient>
          </defs>

          {/* Heavy Armored Canopy Arch */}
          <path
            d="M 0 0 L 1280 0 L 1280 720 L 1165 720 C 1228 490, 1218 190, 1052 62 C 850 -4, 430 -4, 228 62 C 62 190, 52 490, 115 720 L 0 720 Z"
            fill="url(#armoredMetal)"
            fillOpacity="0.9"
          />

          {/* Lower Console Dash */}
          <path
            d="M 0 606 L 330 578 L 950 578 L 1280 606 L 1280 720 L 0 720 Z"
            fill="url(#armoredMetal)"
            stroke="rgba(220, 38, 38, 0.42)"
            strokeWidth="1.5"
          />

          {/* Red Emergency Console Indicator Banks */}
          <g fill="#DC2626" opacity={warnBlink ? 0.95 : 0.42}>
            <rect x="130" y="652" width="16" height="12" rx="1.5" />
            <rect x="152" y="652" width="16" height="12" rx="1.5" />
            <rect x="174" y="652" width="16" height="12" rx="1.5" fill="#F97316" />
            <rect x="1088" y="652" width="16" height="12" rx="1.5" fill="#F97316" />
            <rect x="1110" y="652" width="16" height="12" rx="1.5" />
            <rect x="1132" y="652" width="16" height="12" rx="1.5" />
          </g>

          {/* Left Console Structural Breach Display */}
          <rect x="404" y="606" width="114" height="72" rx="3" fill="#180506" stroke="#EF4444" strokeWidth="1.4" opacity="0.88" />
          <circle cx="461" cy="642" r="22" fill="none" stroke="#EF4444" strokeWidth="1.1" opacity="0.72" strokeDasharray="4 3" />
          <path d="M446 629 L476 655 M476 629 L446 655" stroke="#FCA5A5" strokeWidth="1.4" opacity="0.85" />

          {/* Right Console Impact Waveform Display */}
          <rect x="762" y="606" width="114" height="72" rx="3" fill="#180506" stroke="#EF4444" strokeWidth="1.4" opacity="0.88" />
          <path d="M774 654 L792 632 L810 660 L828 618 L846 648 L864 622" fill="none" stroke="#EF4444" strokeWidth="1.7" opacity="0.88" />

          {/* Left Joystick + Shaking Gloved Hand */}
          <g>
            <path d="M 358 610 L 372 528 L 418 532 L 424 620 Z" fill="#181517" stroke="#362C2B" strokeWidth="1.5" />
            <circle cx="385" cy="542" r="4.5" fill="#EF4444" />
            <circle cx="401" cy="545" r="4" fill="#DC2626" />
            <path
              d="M 160 720 L 265 628 C 292 600, 326 575, 355 570 C 378 566, 392 580, 386 604 C 380 626, 360 644, 342 658 L 285 720 Z"
              fill="url(#gloveArm)"
              stroke="#241E1D"
              strokeWidth="1.6"
            />
            <rect x="242" y="646" width="54" height="14" rx="2" transform="rotate(-38 269 653)" fill="#241F20" />
          </g>

          {/* Right Joystick + Shaking Gloved Hand */}
          <g>
            <path d="M 922 610 L 908 528 L 862 532 L 856 620 Z" fill="#181517" stroke="#362C2B" strokeWidth="1.5" />
            <circle cx="895" cy="542" r="4.5" fill="#EF4444" />
            <circle cx="879" cy="545" r="4" fill="#DC2626" />
            <path
              d="M 1120 720 L 1015 628 C 988 600, 954 575, 925 570 C 902 566, 888 580, 894 604 C 900 626, 920 644, 938 658 L 995 720 Z"
              fill="url(#gloveArm)"
              stroke="#241E1D"
              strokeWidth="1.6"
            />
            <rect x="984" y="646" width="54" height="14" rx="2" transform="rotate(38 1011 653)" fill="#241F20" />
          </g>

          {/* Astronaut Helmet Upper Silhouette & Dark Visor */}
          <g>
            <ellipse cx="640" cy="735" rx="188" ry="190" fill="url(#helmetOuter)" stroke="#1E1918" strokeWidth="2.5" />
            <ellipse cx="640" cy="744" rx="146" ry="145" fill="url(#visorDark)" stroke="#3B2E2B" strokeWidth="3.5" />
            <ellipse cx="595" cy="656" rx="22" ry="5" transform="rotate(-18 595 656)" fill="#EF4444" opacity="0.22" />
            <ellipse cx="688" cy="662" rx="14" ry="4" transform="rotate(14 688 662)" fill="#FCA5A5" opacity="0.16" />
          </g>
        </svg>
      )}

      {/* 6. Corner Aviation Lock-On Brackets & Flickering Emergency Warnings */}
      {(isSwarm || isEnded) && (
        <>
          {/* Outer HUD Lock-On Corner Markers */}
          <span className="pointer-events-none fixed top-5 left-5 h-6 w-6 border-t-2 border-l-2 border-red-500/75" />
          <span className="pointer-events-none fixed top-5 right-5 h-6 w-6 border-t-2 border-r-2 border-red-500/75" />
          <span className="pointer-events-none fixed bottom-5 left-5 h-6 w-6 border-b-2 border-l-2 border-red-500/75" />
          <span className="pointer-events-none fixed bottom-5 right-5 h-6 w-6 border-b-2 border-r-2 border-red-500/75" />

          {/* Flickering Industrial Warning Badges */}
          <div
            className="pointer-events-none fixed top-14 left-6 font-mono-tabular text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-red-400"
            style={{
              opacity: warnBlink ? 0.92 : 0.25,
              textShadow: "0 0 10px rgba(239, 68, 68, 0.9)",
            }}
          >
            [!] ZIRH İHLALİ
          </div>
          <div
            className="pointer-events-none fixed top-14 right-6 font-mono-tabular text-[10px] sm:text-[11px] font-bold tracking-[0.18em] uppercase text-red-300 text-right"
            style={{
              opacity: warnBlink ? 0.92 : 0.3,
              textShadow: "0 0 10px rgba(239, 68, 68, 0.9)",
            }}
          >
            YAKIN ÇARPIŞMA TEHLİKESİ / IMPACT IMMINENT
          </div>
        </>
      )}

      {/* 7. Frozen Impact Millisecond Military/Aviation HUD Title */}
      {isEnded && (
        <div className="absolute inset-0 flex items-center justify-center px-4 pb-8">
          <div
            className="relative max-w-[94vw] px-7 sm:px-12 py-4 sm:py-5 text-center bg-[#0C0304]/68 border border-red-500/45"
            style={{
              boxShadow: "0 0 38px rgba(185, 28, 28, 0.35), inset 0 0 24px rgba(220, 38, 38, 0.16)",
            }}
          >
            {/* Sharp Industrial Bracket Corners */}
            <span className="pointer-events-none absolute -top-px -left-px h-7 w-7 border-t-2 border-l-2 border-white/90" />
            <span className="pointer-events-none absolute -top-px -right-px h-7 w-7 border-t-2 border-r-2 border-white/90" />
            <span className="pointer-events-none absolute -bottom-px -left-px h-7 w-7 border-b-2 border-l-2 border-red-500" />
            <span className="pointer-events-none absolute -bottom-px -right-px h-7 w-7 border-b-2 border-r-2 border-red-500" />

            {/* Subtle top lock-on tag */}
            <div className="mb-1.5 font-mono-tabular text-[9px] sm:text-[10px] tracking-[0.32em] uppercase text-red-400/90">
              LOCK-ON // T-00:00.002 — HULL FAILURE
            </div>

            <h1
              className="font-display text-3xl sm:text-5xl md:text-6xl font-black tracking-[0.08em] uppercase text-white whitespace-nowrap"
              style={{
                textShadow:
                  "0 0 12px rgba(255, 255, 255, 0.65), 0 0 24px rgba(239, 68, 68, 0.95), 0 0 56px rgba(185, 28, 28, 0.8)",
              }}
            >
              SİMÜLASYON BİTTİ
            </h1>
            <p
              className="mt-2 font-mono-tabular text-[10px] sm:text-xs md:text-sm font-semibold tracking-[0.16em] uppercase text-red-200/95"
              style={{
                textShadow: "0 0 12px rgba(239, 68, 68, 0.85), 0 1px 6px rgba(0,0,0,0.95)",
              }}
            >
              SİSTEM ÇÖKÜŞÜ — 3. EVREN KAOS PROTOKOLÜ / KRİTİK HASAR
            </p>
          </div>

          {/* Subtle corner replay actions (keeps center completely pure) */}
          <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 opacity-65 hover:opacity-100 transition-opacity">
            <button
              type="button"
              onClick={onReplaySector3}
              className="inline-flex items-center gap-1.5 rounded border border-red-500/45 bg-[#120405]/80 px-2.5 py-1.5 text-[11px] font-medium text-red-100 hover:bg-red-500/20 hover:border-red-400 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              3. Evreni Yeniden Keşfet
            </button>
            <button
              type="button"
              onClick={onRestartAll}
              className="rounded border border-white/20 bg-[#0A0A10]/80 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Baştan Başlat
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
