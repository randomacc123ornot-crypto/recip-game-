import { AlertTriangle, Cat, Heart, Sparkles } from 'lucide-react';
import { KITTY_COST, formatMoney } from '../game/rules';

interface KittyRevealOverlayProps {
  phase: 'alarm' | 'blackout' | 'reveal';
  cash: number;
  kittyUnlocked: boolean;
  onUnlockKitty: () => void;
  onSkip: () => void;
}

/**
 * Pure presentation layer driven directly by the 3D engine's cutscene timeline
 * (zero React timer loops that could desync or stall gameplay!).
 */
export function KittyRevealOverlay({
  phase,
  cash,
  kittyUnlocked,
  onUnlockKitty,
  onSkip,
}: KittyRevealOverlayProps) {
  const canAfford = cash >= KITTY_COST;

  if (phase === 'alarm') {
    return (
      <div
        id="kitty-scary-overlay"
        className="pointer-events-auto fixed inset-0 z-50 flex flex-col justify-between overflow-hidden"
      >
        {/* Top cinematic letterbox bar */}
        <div className="h-[11vh] w-full bg-black" />

        {/* Pulsing crimson vignette framing the live 3D camera shake */}
        <div className="relative flex flex-1 flex-col items-center justify-center px-6 text-center shadow-[inset_0_0_160px_rgba(220,38,38,0.85)]">
          <div className="pointer-events-none absolute inset-0 animate-pulse bg-[#7f1d1d]/35" />
          <div className="relative flex flex-col items-center gap-3">
            <div className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-red-400 bg-red-950/90 shadow-[0_0_60px_rgba(239,68,68,0.9)]">
              <AlertTriangle className="h-10 w-10 text-red-300" />
            </div>
            <h1 className="font-display text-5xl font-black tracking-[0.2em] text-red-400 drop-shadow-[0_0_24px_rgba(239,68,68,0.95)] sm:text-7xl">
              WARNING
            </h1>
            <p className="font-mono-hud text-lg font-bold tracking-[0.25em] text-red-100 uppercase sm:text-2xl">
              100 RECEIPTS BREACHED
            </p>
            <p className="font-mono-hud text-xs tracking-[0.2em] text-red-200/90 uppercase">
              Something is appearing at the Scan Altar...
            </p>
          </div>
        </div>

        {/* Bottom cinematic letterbox bar */}
        <div className="flex h-[11vh] w-full items-center justify-end bg-black px-6">
          <button
            type="button"
            onClick={onSkip}
            className="cursor-pointer rounded-md border border-red-500/40 bg-red-950/50 px-3 py-1.5 font-mono-hud text-xs font-semibold text-red-200 transition hover:bg-red-900/70"
          >
            Skip
          </button>
        </div>
      </div>
    );
  }

  if (phase === 'blackout') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
        <span className="animate-pulse font-mono-hud text-xs tracking-[0.45em] text-amber-300/75 uppercase">
          ...
        </span>
      </div>
    );
  }

  // Cinematic 3D Reveal showing live spotlighted Twinkles on the Scan Altar!
  return (
    <div
      id="kitty-reveal-overlay"
      className="pointer-events-auto fixed inset-0 z-50 flex flex-col justify-between overflow-hidden"
    >
      <div className="flex h-[11vh] w-full items-center justify-center bg-black px-4">
        <span className="flex items-center gap-2 font-mono-hud text-xs font-bold tracking-[0.28em] text-pink-300 uppercase">
          <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
          ...Wait, it&apos;s a tiny kitty!
          <Sparkles className="h-3.5 w-3.5 text-yellow-300" />
        </span>
      </div>

      {/* Clear middle viewport lets the live spotlighted 3D Twinkles shine! */}
      <div className="flex-1" />

      <div className="flex min-h-[15vh] w-full flex-col items-center justify-center gap-3 bg-black/95 px-5 py-4 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-amber-300/80 bg-[#281b2f]">
            <Cat className="h-6 w-6 text-amber-200" />
          </div>
          <div>
            <h2 className="flex items-center justify-center gap-1.5 font-display text-2xl font-bold text-amber-100 sm:justify-start">
              Meet Twinkles <Heart className="h-4 w-4 text-pink-400" />
            </h2>
            <p className="text-xs text-indigo-100/80">
              Sitting on your Scan Altar table! Auto-scans tray & boosts all payouts by +50%.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {!kittyUnlocked && (
            <button
              id="kitty-unlock-btn"
              type="button"
              disabled={!canAfford}
              onClick={onUnlockKitty}
              className={`cursor-pointer rounded-xl border px-4 py-2.5 text-xs font-bold transition disabled:cursor-not-allowed ${
                canAfford
                  ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                  : 'border-slate-600 bg-[#261d40] text-slate-300'
              }`}
            >
              {canAfford ? `Unlock Twinkles (${formatMoney(KITTY_COST)})` : `Need ${formatMoney(KITTY_COST)}`}
            </button>
          )}
          <button
            id="kitty-dismiss-btn"
            type="button"
            onClick={onSkip}
            className="cursor-pointer rounded-xl border border-amber-400/40 bg-[#241c3d] px-4 py-2.5 text-xs font-semibold text-amber-100 transition hover:bg-[#312652]"
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
