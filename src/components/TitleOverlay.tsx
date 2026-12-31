import { Play } from 'lucide-react';
import { formatMoney } from '../game/rules';

interface TitleOverlayProps {
  hasProgress: boolean;
  lifetimeCash: number;
  totalScanned: number;
  onPlay: () => void;
}

export function TitleOverlay({
  hasProgress,
  lifetimeCash,
  totalScanned,
  onPlay,
}: TitleOverlayProps) {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-8 sm:py-11">
      {/* Top Emblem */}
      <div className="flex flex-col items-center">
        <div className="flex items-center gap-4 rounded-xl border border-amber-400/35 bg-[#120f1e]/92 px-7 py-4 shadow-[0_20px_50px_rgba(0,0,0,0.68)]">
          {/* Enchanted scroll & golden seal emblem */}
          <svg
            width="48"
            height="54"
            viewBox="0 0 48 54"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="6" y="4" width="36" height="6" rx="3" fill="#d9a13b" />
            <rect x="10" y="10" width="28" height="34" fill="#f5e9cc" stroke="#b7842f" strokeWidth="1.5" />
            <rect x="6" y="44" width="36" height="6" rx="3" fill="#d9a13b" />
            <rect x="15" y="17" width="18" height="2.5" rx="1" fill="#4c1d95" />
            <rect x="15" y="23" width="14" height="2" rx="1" fill="#6b7280" />
            <rect x="15" y="28" width="18" height="2" rx="1" fill="#6b7280" />
            <circle cx="24" cy="36" r="5" fill="#10b981" stroke="#064e3b" strokeWidth="1.2" />
            <path d="M24 32.5L25.2 35H27.8L25.7 36.6L26.5 39.2L24 37.6L21.5 39.2L22.3 36.6L20.2 35H22.8L24 32.5Z" fill="#fef08a" />
          </svg>

          <div className="flex flex-col">
            <h1 className="font-display text-3xl font-bold tracking-wide text-amber-50 sm:text-5xl">
              Receipt <span className="text-amber-400">Rush</span>
            </h1>
            <span className="mt-0.5 text-xs font-medium tracking-[0.18em] text-indigo-200/80">
              Enchanted Scroll Vault
            </span>
          </div>
        </div>

        {hasProgress && (
          <div className="mt-3 flex items-center gap-3 text-xs font-medium text-amber-100/90 font-mono-hud bg-[#120f1e]/88 px-4 py-1.5 rounded-lg border border-amber-400/25">
            <span>Total {formatMoney(lifetimeCash)}</span>
            <span className="text-amber-400/40">·</span>
            <span>{totalScanned.toLocaleString()} scanned</span>
          </div>
        )}
      </div>

      {/* Bottom Play Action */}
      <div className="pointer-events-auto flex flex-col items-center gap-3">
        <button
          id="play-btn"
          type="button"
          onClick={onPlay}
          className="flex cursor-pointer items-center gap-3 rounded-xl border border-amber-300/70 bg-emerald-600 px-10 py-3.5 text-base font-bold tracking-wide text-amber-50 shadow-[0_14px_34px_rgba(16,185,129,0.4)] transition hover:-translate-y-0.5 hover:bg-emerald-500 active:translate-y-0 whitespace-nowrap"
        >
          <Play className="h-5 w-5 fill-amber-50" />
          <span>{hasProgress ? 'Continue' : 'Play'}</span>
        </button>

        <div className="rounded-lg border border-amber-400/20 bg-[#120f1e]/88 px-4 py-2 text-xs text-indigo-100/85 font-mono-hud">
          WASD Move <span className="mx-1.5 text-amber-400/40">·</span>
          Drag / Q C Look <span className="mx-1.5 text-amber-400/40">·</span>
          E Interact <span className="mx-1.5 text-amber-400/40">·</span>
          U Shop <span className="mx-1.5 text-amber-400/40">·</span>
          F Gust
        </div>
      </div>
    </div>
  );
}
