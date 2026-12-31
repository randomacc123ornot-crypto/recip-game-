import { Home, Play, RotateCcw, Settings } from 'lucide-react';
import { useState } from 'react';
import { formatMoney } from '../game/rules';

interface PauseModalProps {
  cash: number;
  lifetimeCash: number;
  totalScanned: number;
  onResume: () => void;
  onOpenSettings: () => void;
  onTitle: () => void;
  onResetSave: () => void;
}

export function PauseModal({
  cash,
  lifetimeCash,
  totalScanned,
  onResume,
  onOpenSettings,
  onTitle,
  onResetSave,
}: PauseModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0916]/80 p-4">
      <div className="w-full max-w-sm rounded-xl border border-amber-400/35 bg-[#161224] p-6 shadow-2xl">
        <h2 className="text-center font-display text-2xl font-bold tracking-wide text-amber-50">
          Paused
        </h2>

        <div className="mt-5 grid grid-cols-3 gap-3 border-y border-amber-400/20 py-4 text-center font-mono-hud">
          <div>
            <div className="text-[11px] text-indigo-200/70">Gold</div>
            <div className="mt-0.5 text-sm font-bold text-amber-300 tabular-nums">
              {formatMoney(cash)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-indigo-200/70">Lifetime</div>
            <div className="mt-0.5 text-sm font-bold text-amber-50 tabular-nums">
              {formatMoney(lifetimeCash)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-indigo-200/70">Scanned</div>
            <div className="mt-0.5 text-sm font-bold text-emerald-300 tabular-nums">
              {totalScanned.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-400/60 bg-emerald-600 px-4 py-2.5 text-sm font-bold text-amber-50 transition hover:bg-emerald-500"
          >
            <Play className="h-4 w-4 fill-amber-50" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-400/25 bg-[#201b33] px-4 py-2.5 text-sm font-medium text-amber-50 transition hover:bg-[#2a2342]"
          >
            <Settings className="h-4 w-4" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onTitle}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-400/25 bg-[#201b33] px-4 py-2.5 text-sm font-medium text-amber-50 transition hover:bg-[#2a2342]"
          >
            <Home className="h-4 w-4" />
            <span>Title Screen</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/50 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-900/60"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Progress</span>
            </button>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onResetSave();
                }}
                className="flex-1 cursor-pointer rounded-lg border border-rose-400/70 bg-rose-600 px-3 py-2 text-xs font-bold text-amber-50 transition hover:bg-rose-500"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="cursor-pointer rounded-lg border border-amber-400/20 bg-[#221c38] px-4 py-2 text-xs font-medium text-amber-100 transition hover:bg-[#2d254a]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
