import {
  Cable,
  Cat,
  Factory,
  Flame,
  Hand,
  Inbox,
  Layers,
  Pause,
  Radar,
  ReceiptText,
  ScanBarcode,
  Settings,
  Sparkles,
  Ticket,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  KITTY_COST,
  POWER_NODE_DEFS,
  RECEIPT_TIERS,
  formatCount,
  formatMoney,
  isLaserInSweetSpot,
} from '../game/rules';
import type { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  onOpenSettings: () => void;
  onPause: () => void;
  onPrimaryAction: () => void;
  onKeepReceipt: () => void;
  onToggleCableMode: () => void;
  onCancelBuildMode: () => void;
  onUnlockKitty: () => void;
  onToggleAutoScan: () => void;
  onRapidBurstScan: () => void;
  onTriggerBlower: () => void;
  onTriggerOverdrive: () => void;
  onTriggerRadar: () => void;
}

export function GameHUD({
  hud,
  onOpenSettings,
  onPause,
  onPrimaryAction,
  onKeepReceipt,
  onToggleCableMode,
  onCancelBuildMode,
  onUnlockKitty,
  onToggleAutoScan,
  onRapidBurstScan,
  onTriggerBlower,
  onTriggerOverdrive,
  onTriggerRadar,
}: GameHUDProps) {
  const fillPct = Math.min(
    100,
    Math.round((hud.receiptsHeld / Math.max(1, hud.receiptCapacity)) * 100),
  );

  if (hud.kittyCutscenePhase !== 'none') return null;

  const isBuildMode = hud.placementKind !== null || hud.cableMode;
  const canStartScan =
    !isBuildMode && hud.atScanner && (hud.receiptsHeld > 0 || hud.trayCount > 0);
  const showShopStandPrompt = !isBuildMode && !hud.atScanner && hud.nearShopStand;
  const showConveyorDrop =
    !isBuildMode &&
    !hud.atScanner &&
    !showShopStandPrompt &&
    hud.nearConveyor &&
    hud.conveyor1Active &&
    hud.receiptsHeld > 0;
  const showGrabPrompt =
    !isBuildMode &&
    !hud.atScanner &&
    !showShopStandPrompt &&
    !showConveyorDrop &&
    hud.nearPile &&
    !hud.handsFull;
  const showFullPrompt =
    !isBuildMode &&
    hud.handsFull &&
    !hud.atScanner &&
    !showShopStandPrompt &&
    !showConveyorDrop;
  const showJustPickedPrompt =
    !isBuildMode &&
    !hud.atScanner &&
    !showShopStandPrompt &&
    hud.showKeepPrompt &&
    hud.receiptsHeld > 0;

  const hasAnyMachine =
    hud.conveyor1Active ||
    hud.placedNodeCount > 0 ||
    Object.values(hud.machines).some((v) => v > 0);
  const showCableButton =
    hud.placedNodeCount > 0 || hud.cableMetersStock > 0 || hud.conveyor1Active;

  const scan = hud.activeScan;
  const inCritSpot = scan.active && isLaserInSweetSpot(scan.laserPos, scan.critMin, scan.critMax);
  const inSweetSpot = scan.active && isLaserInSweetSpot(scan.laserPos, scan.sweetMin, scan.sweetMax);

  const toastTone =
    hud.toastAccent === 'amber'
      ? 'border-amber-400/65 text-amber-200'
      : hud.toastAccent === 'rose'
        ? 'border-rose-400/75 bg-rose-950/95 text-rose-100'
        : hud.toastAccent === 'sky'
          ? 'border-sky-400/60 text-sky-200'
          : 'border-emerald-400/60 text-emerald-200';

  const placementDef = hud.placementKind ? POWER_NODE_DEFS[hud.placementKind] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4">
      {/* Top Bar */}
      <div className="flex items-start justify-between gap-3">
        {/* Left: Compact status cards */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-col rounded-xl border border-amber-400/40 bg-[#120f1e]/94 px-4 py-2 shadow-xl">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/75">
              Cash
            </span>
            <div className="flex items-baseline gap-2">
              <span
                id="hud-cash"
                className="font-mono-hud text-xl leading-none font-bold text-amber-50 tabular-nums sm:text-2xl"
              >
                {formatMoney(hud.cash)}
              </span>
              {hud.cashPerSec > 0 && (
                <span className="font-mono-hud text-xs font-semibold text-emerald-300 tabular-nums">
                  +{formatMoney(hud.cashPerSec)}/s
                </span>
              )}
            </div>
          </div>

          <div className="flex min-w-[148px] flex-col rounded-xl border border-amber-400/25 bg-[#120f1e]/94 px-3.5 py-2 shadow-xl">
            <div className="flex items-center justify-between gap-2 text-[10px]">
              <span className="flex items-center gap-1 font-semibold uppercase tracking-wider text-amber-200/75">
                <ReceiptText className="h-3.5 w-3.5" />
                Bag
              </span>
              <span className="font-mono-hud text-indigo-200/75 tabular-nums">
                {hud.handsFull ? 'Full' : `${hud.totalScanned} scanned`}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <span
                id="hud-held"
                className="font-mono-hud text-sm leading-none font-bold text-amber-50 tabular-nums"
              >
                {hud.receiptsHeld}/{hud.receiptCapacity}
              </span>
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#241f38]">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.handsFull ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </div>
          </div>

          {(hud.trayCount > 0 || hud.totalBots > 0) && (
            <div className="flex flex-col rounded-xl border border-sky-400/30 bg-[#120f1e]/94 px-3.5 py-2 shadow-xl">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-sky-200/80">
                <Inbox className="h-3 w-3" />
                Tray
              </span>
              <span
                id="hud-tray"
                className="font-mono-hud text-sm leading-tight font-bold text-amber-50 tabular-nums"
              >
                {hud.trayCount}/{hud.trayCapacity}
              </span>
            </div>
          )}

          <div className="flex flex-col rounded-xl border border-amber-400/25 bg-[#120f1e]/94 px-3.5 py-2 shadow-xl">
            <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-200/75">
              <Layers className="h-3 w-3" />
              Pile Left
            </span>
            <span
              id="hud-pile-remaining"
              className="font-mono-hud text-sm leading-tight font-bold text-amber-100 tabular-nums"
            >
              {formatCount(hud.pileRemaining)}
            </span>
          </div>

          {hasAnyMachine && (
            <div
              id="hud-power-gauge"
              className={`flex flex-col rounded-xl border px-3.5 py-2 text-left shadow-xl ${
                hud.power.isBrownout
                  ? 'border-rose-400/75 bg-rose-950/94'
                  : hud.power.overdriveTimer > 0
                    ? 'border-amber-300/80 bg-[#2b1530]/94'
                    : 'border-purple-400/35 bg-[#120f1e]/94'
              }`}
            >
              <span
                className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${
                  hud.power.isBrownout ? 'text-rose-200' : 'text-purple-200/90'
                }`}
              >
                <Zap className="h-3 w-3" />
                {hud.power.isBrownout ? 'Low Power' : 'Power'}
              </span>
              <span className="font-mono-hud text-sm leading-tight font-bold text-amber-50 tabular-nums">
                {hud.power.demandWatts}/{hud.power.generatedWatts}W
              </span>
            </div>
          )}

          {hud.goldenTicketsFound > 0 && (
            <div className="flex flex-col rounded-xl border border-yellow-400/45 bg-[#1a1520]/94 px-3 py-2 shadow-xl">
              <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-yellow-200/90">
                <Ticket className="h-3 w-3 text-yellow-300" />
                Tickets
              </span>
              <span
                id="hud-golden-tickets"
                className="font-mono-hud text-sm leading-tight font-bold text-yellow-300 tabular-nums"
              >
                {hud.goldenTicketsFound}
              </span>
            </div>
          )}

          {hud.scanCombo >= 2 && (
            <div className="rounded-xl border border-rose-400/45 bg-[#120f1e]/94 px-3 py-2 font-mono-hud text-xs font-bold text-rose-200 tabular-nums shadow-xl">
              {hud.scanCombo}x Combo
            </div>
          )}
        </div>

        {/* Right: Clean Actions + Active Quest */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            {showCableButton && (
              <button
                id="hud-cable-btn"
                type="button"
                onClick={onToggleCableMode}
                title="Wire Power Cables (X)"
                className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold shadow-xl transition ${
                  hud.cableMode
                    ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                    : 'border-amber-400/40 bg-[#120f1e]/94 text-amber-200 hover:bg-[#1e1933]'
                }`}
              >
                <Cable className="h-4 w-4" />
                <span className="hidden sm:inline">
                  Cable [X]{hud.cableMetersStock > 0 ? ` · ${hud.cableMetersStock.toFixed(0)}m` : ''}
                </span>
              </button>
            )}

            {hud.hasWindSweep && (
              <button
                id="hud-blower-btn"
                type="button"
                onClick={onTriggerBlower}
                title="Gale Sweep (F)"
                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-[#120f1e]/94 px-3 py-2 text-xs font-semibold text-emerald-200 shadow-xl transition hover:bg-[#1e1933]"
              >
                <Wind className="h-4 w-4" />
                <span className="hidden sm:inline">Gust</span>
              </button>
            )}

            {hud.power.overdriveUnlocked && (
              <button
                type="button"
                disabled={hud.power.overdriveCooldown > 0 && hud.power.overdriveTimer <= 0}
                onClick={onTriggerOverdrive}
                className="flex cursor-pointer items-center gap-1 rounded-xl border border-rose-400/55 bg-rose-950/92 px-2.5 py-2 text-xs font-bold text-rose-200 shadow-xl transition hover:bg-rose-900 disabled:opacity-50"
              >
                <Flame className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {hud.power.overdriveTimer > 0
                    ? `${Math.ceil(hud.power.overdriveTimer)}s`
                    : hud.power.overdriveCooldown > 0
                      ? `${Math.ceil(hud.power.overdriveCooldown)}s`
                      : 'Surge [V]'}
                </span>
              </button>
            )}

            {hud.radarUnlocked && (
              <button
                type="button"
                disabled={hud.radarCooldown > 0}
                onClick={onTriggerRadar}
                className="flex cursor-pointer items-center gap-1 rounded-xl border border-yellow-400/55 bg-[#231b11]/94 px-2.5 py-2 text-xs font-bold text-yellow-200 shadow-xl transition hover:bg-[#332717] disabled:opacity-50"
              >
                <Radar className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {hud.radarCooldown > 0 ? `${Math.ceil(hud.radarCooldown)}s` : 'Ping [R]'}
                </span>
              </button>
            )}

            {hud.kittyRevealed && (
              <div
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xl ${
                  hud.kittyUnlocked
                    ? 'border-pink-400/55 bg-[#2a1426]/94 text-pink-200'
                    : 'border-amber-400/35 bg-[#1d1424]/94 text-amber-200'
                }`}
              >
                <Cat className="h-4 w-4" />
                <span className="hidden sm:inline">
                  {hud.kittyUnlocked ? 'Twinkles' : 'Twinkles ($10K)'}
                </span>
              </div>
            )}

            <button
              id="hud-settings-btn"
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-400/25 bg-[#120f1e]/94 text-amber-100 shadow-xl transition hover:bg-[#1e1933]"
            >
              <Settings className="h-4 w-4" />
            </button>

            <button
              id="hud-pause-btn"
              type="button"
              onClick={onPause}
              aria-label="Pause"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-amber-400/25 bg-[#120f1e]/94 text-amber-100 shadow-xl transition hover:bg-[#1e1933]"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {hud.activeGoal && (
            <div className="rounded-xl border border-amber-400/25 bg-[#120f1e]/90 px-3.5 py-2 text-right shadow-md">
              <div className="flex items-center justify-end gap-1.5 text-[11px] font-medium text-amber-200/80">
                <Sparkles className="h-3 w-3 text-amber-400" />
                <span>{hud.activeGoal.title}</span>
              </div>
              <div className="mt-0.5 font-mono-hud text-xs text-indigo-100/85 tabular-nums">
                {hud.activeGoal.current}/{hud.activeGoal.target}
                <span className="mx-1.5 text-amber-400/35">·</span>
                <span className="text-amber-300">+{formatMoney(hud.activeGoal.reward)}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Toast */}
      {hud.toastText && (
        <div
          key={hud.toastSeq}
          className={`pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 rounded-xl border bg-[#120f1e]/96 px-4 py-2 text-xs font-semibold shadow-2xl ${toastTone}`}
        >
          {hud.toastText}
        </div>
      )}

      {/* Floating fixed price badge over the targeted receipt in 3D space */}
      {!scan.active &&
        !isBuildMode &&
        hud.targetedReceiptScreenPos &&
        hud.targetedReceiptScreenPos.visible &&
        hud.targetedReceiptPrice !== null && (
          <div
            id="receipt-world-price-tag"
            className="pointer-events-none fixed z-20 -translate-x-1/2 -translate-y-full"
            style={{
              left: `${hud.targetedReceiptScreenPos.x}%`,
              top: `${Math.max(8, hud.targetedReceiptScreenPos.y - 3.5)}%`,
            }}
          >
            <div className="rounded-lg border-2 border-amber-300/90 bg-[#120e21]/95 px-2.5 py-1 font-mono-hud text-sm font-bold text-amber-200 shadow-[0_6px_22px_rgba(0,0,0,0.85)] tabular-nums">
              {formatMoney(hud.targetedReceiptPrice)}
            </div>
          </div>
        )}

      {/* Floating button directly ON Twinkles sitting on the Scan Altar table */}
      {hud.kittyScreenPos && hud.kittyScreenPos.visible && (
        <div
          className="pointer-events-auto fixed z-20 -translate-x-1/2 -translate-y-full"
          style={{
            left: `${hud.kittyScreenPos.x}%`,
            top: `${hud.kittyScreenPos.y}%`,
          }}
        >
          {hud.kittyUnlocked ? (
            <div className="flex items-center gap-1.5 rounded-full border border-pink-300/80 bg-[#261428]/95 px-3 py-1 text-xs font-bold text-pink-200 shadow-xl">
              <Cat className="h-3.5 w-3.5 text-pink-300" />
              <span>Twinkles</span>
            </div>
          ) : (
            <button
              id="twinkles-world-unlock-btn"
              type="button"
              onClick={onUnlockKitty}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xl border-2 px-3.5 py-2 text-xs font-bold shadow-[0_8px_28px_rgba(0,0,0,0.75)] transition whitespace-nowrap ${
                hud.cash >= KITTY_COST
                  ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                  : 'border-rose-400/75 bg-rose-950/92 text-rose-100 hover:bg-rose-900'
              }`}
            >
              <Cat className="h-4 w-4" />
              <span>
                {hud.cash >= KITTY_COST
                  ? `Unlock Twinkles (${formatMoney(KITTY_COST)})`
                  : `Twinkles · Need ${formatMoney(KITTY_COST)}`}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Center Crosshair */}
      {!scan.active && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div
            className={`rounded-full transition-all duration-100 ${
              hud.placementKind
                ? 'h-4 w-4 border-2 border-purple-300 bg-purple-400/35'
                : hud.cableMode
                  ? 'h-4 w-4 border-2 border-amber-300 bg-amber-400/35'
                  : hud.targetedReceiptTier && !hud.handsFull
                    ? 'h-3.5 w-3.5 border-2 border-amber-300 bg-amber-50/95'
                    : 'h-1.5 w-1.5 bg-amber-50/85 ring-2 ring-[#120f1e]/80'
            }`}
          />
        </div>
      )}

      {/* Bottom: Scanner Deck OR Build Mode OR Context Action */}
      <div className="flex flex-col items-center gap-2 pb-1">
        {/* Unpowered Conveyor Warning when standing beside an unpowered belt */}
        {hud.conveyor1Active && !hud.conveyorPowered && hud.nearConveyor && !isBuildMode && (
          <div
            id="conveyor-unpowered-warning"
            className="flex items-center gap-2 rounded-xl border border-rose-400/80 bg-rose-950/94 px-4 py-1.5 text-xs font-bold text-rose-100 shadow-xl"
          >
            <Zap className="h-3.5 w-3.5 text-rose-300" />
            <span>Conveyor Unpowered — place a Generator or run Cable [X]</span>
          </div>
        )}

        {scan.active ? (
          <div
            id="scanner-deck"
            className="pointer-events-auto flex w-full max-w-md flex-col gap-2.5 rounded-2xl border border-emerald-400/60 bg-[#120f1e]/96 p-4 shadow-[0_18px_46px_rgba(0,0,0,0.75)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ScanBarcode className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-amber-50">{scan.tierName}</span>
                <span className="font-mono-hud text-[11px] text-indigo-200/70 tabular-nums">
                  {scan.remaining} left
                </span>
              </div>
              {scan.autoScanUnlocked && (
                <button
                  id="autoscan-toggle-btn"
                  type="button"
                  onClick={onToggleAutoScan}
                  className={`flex cursor-pointer items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition ${
                    scan.autoScan
                      ? 'border-emerald-400 bg-emerald-600/30 text-emerald-200'
                      : 'border-amber-400/25 bg-[#1b162e] text-indigo-200/75 hover:bg-[#251f3d]'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  Auto {scan.autoScan ? 'On' : 'Off'}
                </button>
              )}
            </div>

            <div
              className="relative h-16 w-full overflow-hidden rounded-lg border border-amber-400/40"
              style={{ backgroundColor: RECEIPT_TIERS[scan.tier].paperColor }}
            >
              <div
                className="absolute inset-y-0 border-x-2 border-emerald-500/85 bg-emerald-400/30"
                style={{
                  left: `${scan.sweetMin * 100}%`,
                  width: `${(scan.sweetMax - scan.sweetMin) * 100}%`,
                }}
              />
              <div
                className="absolute inset-y-0 border-x border-cyan-300 bg-cyan-400/55"
                style={{
                  left: `${scan.critMin * 100}%`,
                  width: `${(scan.critMax - scan.critMin) * 100}%`,
                }}
              />
              <div className="pointer-events-none absolute inset-x-4 top-2 bottom-5 flex items-stretch justify-between opacity-90">
                {[3, 1, 2, 4, 1, 3, 2, 1, 4, 2, 1, 3, 2, 4, 1, 2, 3, 1, 4, 2, 1, 3, 1, 2].map(
                  (w, idx) => (
                    <div key={idx} className="bg-slate-900" style={{ width: `${w * 2.1}px` }} />
                  ),
                )}
              </div>
              <div className="pointer-events-none absolute inset-x-0 bottom-0.5 text-center font-mono-hud text-[10px] font-bold tracking-[0.26em] text-slate-800">
                {scan.barcodeDigits}
              </div>
              <div
                className={`absolute inset-y-0 w-1.5 -translate-x-1/2 ${
                  inCritSpot ? 'bg-cyan-300' : inSweetSpot ? 'bg-emerald-400' : 'bg-rose-500'
                }`}
                style={{ left: `${scan.laserPos * 100}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="font-mono-hud text-xs font-medium text-indigo-100/80">
                {scan.lastResult === 'crit' ? (
                  <span className="font-bold text-cyan-300">
                    CRITICAL! +{formatMoney(scan.lastPayout)}
                  </span>
                ) : scan.lastResult === 'perfect' ? (
                  <span className="text-emerald-300">
                    Perfect +{formatMoney(scan.lastPayout)}
                  </span>
                ) : scan.lastResult === 'good' ? (
                  <span className="text-sky-300">Scanned +{formatMoney(scan.lastPayout)}</span>
                ) : (
                  <span>Cyan = Crit · Green = Perfect</span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {scan.rapidBurstUnlocked && (
                  <button
                    type="button"
                    onClick={onRapidBurstScan}
                    className="cursor-pointer rounded-lg border border-amber-300/70 bg-amber-500 px-3 py-2 text-xs font-bold text-[#120f1e] transition hover:bg-amber-400 whitespace-nowrap"
                  >
                    Burst x8
                  </button>
                )}
                <button
                  id="hud-action-btn"
                  type="button"
                  onClick={onPrimaryAction}
                  className={`cursor-pointer rounded-lg border px-4 py-2 text-xs font-bold transition whitespace-nowrap ${
                    inCritSpot
                      ? 'border-cyan-200 bg-cyan-400 text-[#120f1e] hover:bg-cyan-300'
                      : inSweetSpot
                        ? 'border-emerald-200 bg-emerald-500 text-[#120f1e] hover:bg-emerald-400'
                        : 'border-rose-300/70 bg-rose-600 text-amber-50 hover:bg-rose-500'
                  }`}
                >
                  Scan [E]
                </button>
              </div>
            </div>
          </div>
        ) : placementDef ? (
          <div
            id="placement-mode-banner"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-purple-400/80 bg-[#17102a]/96 px-5 py-3 shadow-2xl"
          >
            <Zap className="h-5 w-5 text-purple-300" />
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-white">Placing {placementDef.name}</span>
              <span className="ml-2 text-purple-200">
                Aim on floor &amp; press [E] to place ({formatMoney(placementDef.cost)})
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelBuildMode}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-rose-400/60 bg-rose-950/80 px-3 py-1.5 text-xs font-bold text-rose-100 hover:bg-rose-900"
            >
              <X className="h-3.5 w-3.5" />
              Cancel [ESC]
            </button>
          </div>
        ) : hud.cableMode ? (
          <div
            id="cable-mode-banner"
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-3 rounded-2xl border-2 border-amber-400/85 bg-[#1a1524]/96 px-5 py-3 shadow-2xl"
          >
            <Cable className="h-5 w-5 text-amber-300" />
            <div className="text-xs sm:text-sm">
              <span className="font-bold text-white">
                Cable Mode ({hud.cableMetersStock.toFixed(1)}m left)
              </span>
              <span className="ml-2 text-amber-200">
                {hud.cableStartLabel
                  ? `From ${hud.cableStartLabel} → aim at plug/node & press [E]`
                  : 'Aim at a Generator, Pole, Conveyor Plug, or Altar Plug & press [E]'}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelBuildMode}
              className="flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300/60 bg-[#2b2247] px-3 py-1.5 text-xs font-bold text-amber-100 hover:bg-[#3a2f60]"
            >
              <X className="h-3.5 w-3.5" />
              Done [ESC]
            </button>
          </div>
        ) : canStartScan ? (
          <button
            id="hud-action-btn"
            type="button"
            onClick={onPrimaryAction}
            className="pointer-events-auto flex cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-300/70 bg-emerald-600 px-6 py-3 text-sm font-bold text-amber-50 shadow-xl transition hover:bg-emerald-500 whitespace-nowrap"
          >
            <ScanBarcode className="h-5 w-5" />
            <span>
              Scan ({hud.receiptsHeld > 0 ? `${hud.receiptsHeld} held` : `${hud.trayCount} tray`}) [E]
            </span>
          </button>
        ) : showShopStandPrompt ? (
          <button
            id="hud-action-btn"
            type="button"
            onClick={onPrimaryAction}
            className="pointer-events-auto flex cursor-pointer items-center gap-2.5 rounded-xl border border-amber-300/85 bg-amber-500 px-6 py-3 text-sm font-bold text-[#120f1e] shadow-xl transition hover:bg-amber-400 whitespace-nowrap"
          >
            <Factory className="h-5 w-5" />
            <span>Open Shop Stand [E]</span>
          </button>
        ) : showConveyorDrop ? (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            <button
              id="hud-action-btn"
              type="button"
              onClick={onPrimaryAction}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-orange-300/85 bg-orange-600 px-5 py-3 text-sm font-bold text-amber-50 shadow-xl transition hover:bg-orange-500 whitespace-nowrap"
            >
              <Inbox className="h-4 w-4" />
              <span>Throw on Conveyor [E]</span>
            </button>
            {hud.showKeepPrompt && (
              <button
                id="hud-keep-btn"
                type="button"
                onClick={onKeepReceipt}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-sky-300/65 bg-[#122033]/96 px-5 py-3 text-sm font-bold text-sky-100 shadow-xl transition hover:bg-[#1a304c] whitespace-nowrap"
              >
                <Hand className="h-4 w-4" />
                <span>Keep in Hand [K]</span>
              </button>
            )}
          </div>
        ) : showJustPickedPrompt ? (
          <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
            {hud.conveyor1Active && (
              <button
                id="hud-throw-prompt-btn"
                type="button"
                onClick={onPrimaryAction}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-orange-300/75 bg-orange-600/92 px-4 py-2.5 text-xs font-bold text-amber-50 shadow-xl transition hover:bg-orange-500 whitespace-nowrap"
              >
                <Inbox className="h-4 w-4" />
                <span>{hud.nearPile && !hud.handsFull ? 'Grab More [E]' : 'Take to Conveyor'}</span>
              </button>
            )}
            <button
              id="hud-keep-btn"
              type="button"
              onClick={onKeepReceipt}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-sky-300/75 bg-[#122033]/96 px-5 py-2.5 text-xs font-bold text-sky-100 shadow-xl transition hover:bg-[#1a304c] whitespace-nowrap"
            >
              <Hand className="h-4 w-4" />
              <span>Keep in Hand [K]</span>
            </button>
          </div>
        ) : showGrabPrompt ? (
          <button
            id="hud-action-btn"
            type="button"
            onClick={onPrimaryAction}
            className="pointer-events-auto flex cursor-pointer items-center gap-2.5 rounded-xl border border-sky-300/70 bg-sky-600 px-6 py-3 text-sm font-bold text-amber-50 shadow-xl transition hover:bg-sky-500 whitespace-nowrap"
          >
            <Hand className="h-4 w-4" />
            <span>
              {hud.targetedReceiptTier && hud.targetedReceiptName
                ? `Take ${hud.targetedReceiptName} (${formatMoney(hud.targetedReceiptPrice ?? RECEIPT_TIERS[hud.targetedReceiptTier].baseValue)}) [E]`
                : 'Grab Receipt [E]'}
            </span>
          </button>
        ) : showFullPrompt ? (
          <div className="rounded-xl border border-amber-300/55 bg-[#120f1e]/94 px-4 py-2 text-xs font-semibold text-amber-200 shadow-xl">
            Bag full ({hud.receiptsHeld}/{hud.receiptCapacity}) — bring to the Scan Altar or buy a
            bigger bag at the Shop Stand
          </div>
        ) : (
          hud.receiptsHeld === 0 && (
            <div className="rounded-xl border border-amber-400/20 bg-[#120f1e]/88 px-4 py-1.5 text-xs text-indigo-100/85 shadow-lg">
              Grab receipts ($0.10–$1.00) with E · Visit the Shop Stand for bags, conveyors &amp; power
            </div>
          )
        )}

        <div className="rounded-lg border border-amber-400/15 bg-[#120f1e]/80 px-3 py-1 font-mono-hud text-[11px] text-indigo-200/75">
          WASD Move · Space Jump · E Grab / Throw · K Keep · X Cable
          {hud.hasWindSweep ? ' · F Gust' : ''}
          {hud.radarUnlocked ? ' · R Radar' : ''}
          {hud.power.overdriveUnlocked ? ' · V Surge' : ''}
        </div>
      </div>
    </div>
  );
}
