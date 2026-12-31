import { Music, RotateCcw, Volume2, X } from 'lucide-react';
import { useState } from 'react';
import type { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  muted: boolean;
  musicMuted: boolean;
  autoScanUnlocked: boolean;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onResetSave: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  muted,
  musicMuted,
  autoScanUnlocked,
  onUpdateSettings,
  onToggleMute,
  onToggleMusic,
  onResetSave,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c0916]/82 p-4"
      onClick={onClose}
    >
      <div
        id="settings-modal"
        className="w-full max-w-md overflow-hidden rounded-xl border border-amber-400/35 bg-[#161224] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-amber-400/20 px-6 py-4">
          <h2 className="font-display text-xl font-bold tracking-wide text-amber-50">
            Settings
          </h2>
          <button
            id="settings-close-btn"
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-amber-400/25 bg-[#221c38] text-amber-100 transition hover:bg-[#2d254a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-4 p-6">
          {/* Audio */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onToggleMute}
              className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition ${
                !muted
                  ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-200'
                  : 'border-amber-400/20 bg-[#120e1e] text-indigo-200/60'
              }`}
            >
              <span className="flex items-center gap-2">
                <Volume2 className="h-4 w-4" />
                SFX
              </span>
              <span className="font-mono-hud">{muted ? 'OFF' : 'ON'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMusic}
              className={`flex cursor-pointer items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition ${
                !musicMuted
                  ? 'border-emerald-400/50 bg-emerald-950/35 text-emerald-200'
                  : 'border-amber-400/20 bg-[#120e1e] text-indigo-200/60'
              }`}
            >
              <span className="flex items-center gap-2">
                <Music className="h-4 w-4" />
                Music
              </span>
              <span className="font-mono-hud">{musicMuted ? 'OFF' : 'ON'}</span>
            </button>
          </div>

          {/* Look Sensitivity */}
          <div className="flex flex-col gap-1.5 border-t border-amber-400/15 pt-4">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="setting-sensitivity" className="font-medium text-amber-50">
                Mouse Sensitivity
              </label>
              <span className="font-mono-hud text-amber-300 tabular-nums">
                {settings.mouseSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              id="setting-sensitivity"
              type="range"
              min={0.4}
              max={2.5}
              step={0.1}
              value={settings.mouseSensitivity}
              onChange={(e) => onUpdateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2a2342] accent-amber-400"
            />
          </div>

          {/* Field of View */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <label htmlFor="setting-fov" className="font-medium text-amber-50">
                Field of View
              </label>
              <span className="font-mono-hud text-amber-300 tabular-nums">
                {settings.fov}°
              </span>
            </div>
            <input
              id="setting-fov"
              type="range"
              min={55}
              max={90}
              step={1}
              value={settings.fov}
              onChange={(e) => onUpdateSettings({ fov: parseInt(e.target.value, 10) })}
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#2a2342] accent-amber-400"
            />
          </div>

          {/* Invert Y & Auto-Scan */}
          <div className="flex flex-col gap-2 border-t border-amber-400/15 pt-4">
            <button
              type="button"
              onClick={() => onUpdateSettings({ invertY: !settings.invertY })}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-amber-400/20 bg-[#120e1e] px-3.5 py-2.5 text-xs text-amber-50 transition hover:bg-[#1d1730]"
            >
              <span>Invert Vertical Look</span>
              <span
                className={`font-mono-hud font-bold ${settings.invertY ? 'text-emerald-300' : 'text-indigo-200/50'}`}
              >
                {settings.invertY ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateSettings({ autoScanDefault: !settings.autoScanDefault })}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-amber-400/20 bg-[#120e1e] px-3.5 py-2.5 text-xs text-amber-50 transition hover:bg-[#1d1730]"
            >
              <div className="text-left">
                <div>Auto-Scan by Default</div>
                {!autoScanUnlocked && (
                  <div className="text-[10px] text-indigo-200/55">
                    Requires Auto-Scanner in Skill Tree
                  </div>
                )}
              </div>
              <span
                className={`font-mono-hud font-bold ${
                  settings.autoScanDefault ? 'text-emerald-300' : 'text-indigo-200/50'
                }`}
              >
                {settings.autoScanDefault ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Graphics Quality */}
          <div className="flex items-center justify-between border-t border-amber-400/15 pt-4 text-xs">
            <span className="font-medium text-amber-50">Graphics Quality</span>
            <div className="flex rounded-lg border border-amber-400/20 bg-[#120e1e] p-0.5">
              {(['high', 'low'] as const).map((q) => {
                const active = settings.graphicsQuality === q;
                return (
                  <button
                    key={q}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsQuality: q })}
                    className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                      active
                        ? 'bg-amber-500 text-[#120f1e]'
                        : 'text-indigo-200/70 hover:text-amber-50'
                    }`}
                  >
                    {q}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reset Save (inline confirm) */}
          <div className="border-t border-amber-400/15 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/40 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-900/55"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset All Progress</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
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
    </div>
  );
}
