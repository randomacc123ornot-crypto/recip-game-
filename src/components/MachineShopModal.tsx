import { useState } from 'react';
import {
  AlertCircle,
  Cable,
  Cat,
  Check,
  DollarSign,
  Factory,
  Flame,
  Hand,
  Radar,
  ScanBarcode,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import conveyorImg from '../assets/images/shop_conveyor_belt_1798696384611.jpg';
import generatorImg from '../assets/images/shop_generator_unit_1798696384134.jpg';
import cableImg from '../assets/images/shop_power_cable_1798696383912.jpg';
import bagImg from '../assets/images/shop_receipt_bag_1798696384527.jpg';
import archImg from '../assets/images/shop_scanner_arch_1798696384670.jpg';
import balerImg from '../assets/images/shop_scroll_baler_1798696385423.jpg';
import {
  MACHINE_DEFS,
  getMachineCost,
  type MachineCategory,
} from '../game/machines';
import {
  CABLE_ROLL_COST,
  CABLE_ROLL_METERS,
  CONVEYOR_CHUNK_CM,
  CONVEYOR_CHUNK_COST,
  KITTY_COST,
  POWER_NODE_DEFS,
  UPGRADE_DEFS,
  formatMoney,
  getUpgradeCost,
} from '../game/rules';
import type { HudSnapshot, MachineId, PowerNodeKind, UpgradeId } from '../game/types';

interface MachineShopModalProps {
  hud: HudSnapshot;
  onBuyUpgrade: (id: UpgradeId) => void;
  onBuyConveyorSegment: () => void;
  onBuyMachine: (id: MachineId) => void;
  onPlacePowerNode: (kind: PowerNodeKind) => boolean;
  onBuyCableRoll: () => void;
  onToggleCableMode: () => void;
  onUnlockKitty: () => void;
  onTriggerOverdrive: () => void;
  onTriggerRadar: () => void;
  onClose: () => void;
}

type ShopTab = 'hands' | MachineCategory;

const SHOP_TABS: Array<{ id: ShopTab; label: string }> = [
  { id: 'hands', label: 'Bags & Hands' },
  { id: 'conveyor', label: 'Conveyors' },
  { id: 'scanner', label: 'Scanners' },
  { id: 'power', label: 'Power' },
];

const HAND_UPGRADE_IDS: UpgradeId[] = [
  'carry_capacity',
  'grab_speed',
  'scan_speed',
  'receipt_value',
  'walk_speed',
  'magnet_reach',
];

const PLACEABLE_NODE_ORDER: PowerNodeKind[] = ['generator', 'pole', 'arc_gen', 'reactor'];

function getMachineImage(id: MachineId): string {
  switch (id) {
    case 'conveyor_belt_1':
    case 'conveyor_belt_2':
    case 'belt_motor':
    case 'vacuum_intake':
    case 'floor_vac':
      return conveyorImg;
    case 'detector_arch':
    case 'turbo_scanner':
      return archImg;
    case 'scroll_baler':
    case 'ticket_radar':
      return balerImg;
    case 'steam_dynamo':
    case 'arc_turbine':
    case 'overdrive_cap':
    case 'rune_reactor':
      return generatorImg;
  }
}

function getUpgradeImage(id: UpgradeId): string {
  if (id === 'scan_speed') return archImg;
  return bagImg;
}

function EnergyBadge({
  wattsGenerated = 0,
  wattsDraw = 0,
  perLevel = false,
}: {
  wattsGenerated?: number;
  wattsDraw?: number;
  perLevel?: boolean;
}) {
  const suffix = perLevel ? ' / lv' : '';
  if (wattsGenerated > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-purple-400/40 bg-purple-500/20 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-purple-200 tabular-nums">
        <Zap className="h-3 w-3 text-purple-300" />
        +{wattsGenerated}W{suffix}
      </span>
    );
  }
  if (wattsDraw > 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/18 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-rose-200 tabular-nums">
        <Zap className="h-3 w-3 text-rose-300" />
        -{wattsDraw}W{suffix}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/25 bg-emerald-500/12 px-2 py-0.5 font-mono-hud text-[11px] font-semibold text-emerald-200/90 tabular-nums">
      <Zap className="h-3 w-3 text-emerald-300/80" />
      0W
    </span>
  );
}

function PriceBadge({ cost, canAfford }: { cost: number; canAfford: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-md border px-2 py-0.5 font-mono-hud text-[11px] font-bold tabular-nums ${
        canAfford
          ? 'border-amber-400/45 bg-amber-500/18 text-amber-200'
          : 'border-rose-400/45 bg-rose-500/18 text-rose-200'
      }`}
    >
      <DollarSign className="h-3 w-3" />
      {Number.isFinite(cost) ? cost.toFixed(2).replace(/\.00$/, '') : 'MAX'}
    </span>
  );
}

export function MachineShopModal({
  hud,
  onBuyUpgrade,
  onBuyConveyorSegment,
  onBuyMachine,
  onPlacePowerNode,
  onBuyCableRoll,
  onToggleCableMode,
  onUnlockKitty,
  onTriggerOverdrive,
  onTriggerRadar,
  onClose,
}: MachineShopModalProps) {
  const [tab, setTab] = useState<ShopTab>('hands');
  const pwr = hud.power;
  const pct = Math.min(100, Math.round((pwr.demandWatts / Math.max(1, pwr.generatedWatts)) * 100));
  const convPct = Math.min(100, Math.round((hud.conveyorCm / Math.max(1, hud.conveyorMaxCm)) * 100));
  const convMaxed = hud.conveyorCm >= hud.conveyorMaxCm;
  const canAffordConv = !convMaxed && hud.cash >= CONVEYOR_CHUNK_COST;
  const canAffordCable = hud.cash >= CABLE_ROLL_COST;

  const handUpgrades = HAND_UPGRADE_IDS.map((id) => UPGRADE_DEFS.find((u) => u.id === id)!).filter(
    Boolean,
  );
  const machines =
    tab === 'hands'
      ? []
      : MACHINE_DEFS.filter((m) => m.category === tab && m.id !== 'conveyor_belt_1');

  const hasAnyMachine =
    hud.conveyorCm > 0 ||
    hud.placedNodeCount > 0 ||
    Object.values(hud.machines).some((v) => v > 0);

  return (
    <div
      id="machine-shop-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090714]/92 p-3 sm:p-5"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-[#120e21] shadow-[0_28px_80px_rgba(0,0,0,0.88)]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/25 bg-[#17122a] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-xl font-bold text-amber-50">Shop Stand</h2>
            <span className="rounded-md border border-amber-400/35 bg-[#231b3d] px-2.5 py-0.5 font-mono-hud text-sm font-bold text-amber-300 tabular-nums">
              {formatMoney(hud.cash)}
            </span>
          </div>

          <button
            id="machine-shop-close-btn"
            type="button"
            onClick={onClose}
            aria-label="Close shop"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-amber-400/35 bg-[#2b2247] text-amber-100 hover:bg-[#3a2f60]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Friendly Merchant Bot Speech Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-400/25 bg-[#122030] px-5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-sky-300/60 bg-sky-500/25 text-xs font-bold text-sky-200">
              BOT
            </span>
            <span className="text-sm font-semibold text-amber-100">
              Shop Bot:{' '}
              <span className="text-sky-200">
                &ldquo;{hud.shopBotMessage ?? 'Hi! What do you want to buy?'}&rdquo;
              </span>
            </span>
          </div>

          {hud.kittyRevealed && (
            <button
              type="button"
              onClick={onUnlockKitty}
              className={`flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                hud.kittyUnlocked
                  ? 'border-emerald-400/60 bg-emerald-950/60 text-emerald-300'
                  : hud.cash >= KITTY_COST
                    ? 'border-pink-200 bg-pink-400 text-[#120e21] hover:bg-pink-300'
                    : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
              }`}
            >
              <Cat className="h-3.5 w-3.5" />
              {hud.kittyUnlocked
                ? 'Twinkles Active!'
                : hud.cash >= KITTY_COST
                  ? `Twinkles · ${formatMoney(KITTY_COST)}`
                  : `Can't buy · ${formatMoney(KITTY_COST)}`}
            </button>
          )}
        </div>

        {/* Bold Red Error Banner when player tries to buy something they can't afford */}
        {hud.shopErrorText && (
          <div
            key={hud.shopErrorSeq}
            id="shop-error-banner"
            className="flex items-center gap-2 border-b border-rose-400/50 bg-rose-950/90 px-5 py-2.5 text-xs font-bold text-rose-100"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
            <span>{hud.shopErrorText}</span>
          </div>
        )}

        {/* Live Electricity Bar (shown once any belt/generator/machine exists) */}
        {hasAnyMachine && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-purple-400/20 bg-[#151026] px-5 py-2.5">
            <div className="flex min-w-[220px] flex-1 flex-col gap-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={`flex items-center gap-1.5 font-semibold ${
                    pwr.isBrownout ? 'text-rose-300' : 'text-purple-200'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  {pwr.isBrownout ? 'Low Power! Place Generators' : 'Grid Power'}
                </span>
                <span className="font-mono-hud text-xs font-bold text-amber-50 tabular-nums">
                  {pwr.demandWatts}W / {pwr.generatedWatts}W · {hud.cableMetersStock.toFixed(1)}m cable
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#241c3d]">
                <div
                  className={`h-full transition-all duration-200 ${
                    pwr.isBrownout
                      ? 'bg-rose-500'
                      : pwr.overdriveTimer > 0
                        ? 'bg-amber-400'
                        : 'bg-purple-400'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onToggleCableMode();
                  onClose();
                }}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/60 bg-amber-500/25 px-3 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/40"
              >
                <Cable className="h-3.5 w-3.5" />
                Wire Cables [X]
              </button>
              {pwr.overdriveUnlocked && (
                <button
                  type="button"
                  disabled={pwr.overdriveCooldown > 0 && pwr.overdriveTimer <= 0}
                  onClick={onTriggerOverdrive}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-rose-400/60 bg-rose-600/35 px-3 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-600/55 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Flame className="h-3.5 w-3.5" />
                  {pwr.overdriveTimer > 0
                    ? `ACTIVE ${Math.ceil(pwr.overdriveTimer)}s`
                    : pwr.overdriveCooldown > 0
                      ? `${Math.ceil(pwr.overdriveCooldown)}s`
                      : 'Surge [V]'}
                </button>
              )}
              {hud.radarUnlocked && (
                <button
                  type="button"
                  disabled={hud.radarCooldown > 0}
                  onClick={onTriggerRadar}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-yellow-400/60 bg-yellow-600/30 px-3 py-1.5 text-xs font-bold text-yellow-100 transition hover:bg-yellow-600/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Radar className="h-3.5 w-3.5" />
                  {hud.radarCooldown > 0 ? `${Math.ceil(hud.radarCooldown)}s` : 'Ping [R]'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-amber-400/15 bg-[#120e21] px-5 pt-3">
          {SHOP_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                id={`shop-tab-${t.id}`}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-t-lg border-x border-t px-4 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-amber-400/45 bg-[#1a1430] text-white'
                    : 'border-transparent bg-transparent text-indigo-200/70 hover:text-amber-100'
                }`}
              >
                {t.id === 'hands' ? (
                  <Hand className="h-3.5 w-3.5 text-sky-400" />
                ) : t.id === 'conveyor' ? (
                  <Factory className="h-3.5 w-3.5 text-orange-400" />
                ) : t.id === 'scanner' ? (
                  <ScanBarcode className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Zap className="h-3.5 w-3.5 text-purple-400" />
                )}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Shop Content Grid */}
        <div className="flex-1 overflow-y-auto bg-[#1a1430] p-5">
          {tab === 'hands' && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {handUpgrades.map((def) => {
                const lv = hud.upgrades[def.id] ?? 0;
                const maxed = lv >= def.maxLevel;
                const cost = getUpgradeCost(def.id, lv);
                const canAfford = !maxed && hud.cash >= cost;
                const barPct = Math.min(100, Math.round((lv / Math.max(1, def.maxLevel)) * 100));

                return (
                  <div
                    key={def.id}
                    className="flex flex-col overflow-hidden rounded-xl border-2 bg-[#120e21] shadow-lg"
                    style={{
                      borderColor: maxed
                        ? '#10b98188'
                        : canAfford
                          ? `${def.accent}bb`
                          : '#4c1d2e',
                    }}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18]">
                      <img
                        src={getUpgradeImage(def.id)}
                        alt={def.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-2 right-2 rounded-md border border-black/40 bg-[#120e21]/90 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-amber-100 tabular-nums">
                        {maxed ? 'MAX' : `Lv ${lv}/${def.maxLevel}`}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-sm font-bold text-white">{def.name}</h3>
                        <p className="text-xs leading-relaxed text-indigo-100/80">
                          {def.shortDesc}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <PriceBadge cost={cost} canAfford={canAfford || maxed} />
                          <EnergyBadge wattsDraw={0} />
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#241c3d]">
                          <div
                            className="h-full transition-all duration-200"
                            style={{ width: `${barPct}%`, backgroundColor: def.accent }}
                          />
                        </div>
                      </div>

                      <button
                        id={`buy-upgrade-${def.id}`}
                        type="button"
                        disabled={maxed}
                        onClick={() => onBuyUpgrade(def.id)}
                        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-default ${
                          maxed
                            ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                            : canAfford
                              ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                              : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
                        }`}
                      >
                        {maxed ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Maxed Out
                          </>
                        ) : canAfford ? (
                          `Buy · ${formatMoney(cost)}`
                        ) : (
                          `Can't buy · ${formatMoney(cost)}`
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'conveyor' && (
            <div className="flex flex-col gap-4">
              {/* Featured Incremental +10 cm ($5) Conveyor Builder Card */}
              <div
                className="grid grid-cols-1 overflow-hidden rounded-xl border-2 bg-[#161029] shadow-lg sm:grid-cols-[240px_1fr]"
                style={{
                  borderColor: convMaxed ? '#10b98188' : canAffordConv ? '#fb923c' : '#be123c',
                }}
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18] sm:aspect-auto sm:h-full sm:border-r sm:border-b-0">
                  <img
                    src={conveyorImg}
                    alt="Conveyor Belt Line"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  {hud.conveyor1Active && (
                    <span
                      className={`absolute bottom-2 left-2 rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                        hud.conveyorPowered
                          ? 'border-emerald-300/70 bg-emerald-950/90 text-emerald-200'
                          : 'border-rose-300/70 bg-rose-950/92 text-rose-200'
                      }`}
                    >
                      {hud.conveyorPowered ? 'Powered' : 'Needs Generator / Cable!'}
                    </span>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-3 p-4">
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-white">
                          Build Conveyor (+{CONVEYOR_CHUNK_CM} cm)
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-indigo-100/80">
                          Grow the belt from the pile toward the Scan Altar. Place a Generator nearby
                          or wire a Power Cable to power the rollers.
                        </p>
                      </div>
                      <span className="rounded-md bg-[#231b3d] px-2.5 py-1 font-mono-hud text-xs font-bold text-orange-200 tabular-nums">
                        {hud.conveyorCm} / {hud.conveyorMaxCm} cm
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <PriceBadge cost={CONVEYOR_CHUNK_COST} canAfford={canAffordConv || convMaxed} />
                      <EnergyBadge wattsDraw={12} />
                    </div>

                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#241c3d]">
                      <div
                        className="h-full bg-orange-400 transition-all duration-200"
                        style={{ width: `${convPct}%` }}
                      />
                    </div>
                  </div>

                  <button
                    id="buy-conveyor-10cm-btn"
                    type="button"
                    disabled={convMaxed}
                    onClick={onBuyConveyorSegment}
                    className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-bold transition disabled:cursor-default ${
                      convMaxed
                        ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                        : canAffordConv
                          ? 'border-orange-200 bg-orange-500 text-[#120e21] hover:bg-orange-400'
                          : 'border-rose-500/80 bg-rose-950/80 text-rose-200 hover:bg-rose-900/85'
                    }`}
                  >
                    {convMaxed ? (
                      <>
                        <Check className="h-4 w-4" />
                        Full Conveyor Built!
                      </>
                    ) : canAffordConv ? (
                      `Buy +${CONVEYOR_CHUNK_CM} cm · ${formatMoney(CONVEYOR_CHUNK_COST)}`
                    ) : (
                      `Can't buy +${CONVEYOR_CHUNK_CM} cm · Need ${formatMoney(CONVEYOR_CHUNK_COST)}`
                    )}
                  </button>
                </div>
              </div>

              {/* Conveyor Upgrades Grid */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {machines.map((def) => {
                  const lv = hud.machines[def.id] ?? 0;
                  const maxed = lv >= def.maxLevel;
                  const cost = getMachineCost(def.id, lv);
                  const canAfford = !maxed && hud.cash >= cost;

                  return (
                    <div
                      key={def.id}
                      className="flex flex-col overflow-hidden rounded-xl border-2 bg-[#120e21] shadow-lg"
                      style={{
                        borderColor: maxed
                          ? '#10b98188'
                          : canAfford
                            ? `${def.accent}bb`
                            : '#4c1d2e',
                      }}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18]">
                        <img
                          src={getMachineImage(def.id)}
                          alt={def.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute top-2 right-2 rounded-md border border-black/40 bg-[#120e21]/90 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-amber-100 tabular-nums">
                          {maxed ? 'MAX' : `Lv ${lv}/${def.maxLevel}`}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                        <div className="flex flex-col gap-1.5">
                          <h3 className="text-sm font-bold text-white">{def.name}</h3>
                          <p className="text-xs leading-relaxed text-indigo-100/80">
                            {def.shortDesc}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <PriceBadge cost={cost} canAfford={canAfford || maxed} />
                            <EnergyBadge
                              wattsGenerated={def.wattsGenerated}
                              wattsDraw={def.wattsDraw}
                              perLevel
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={maxed}
                          onClick={() => onBuyMachine(def.id)}
                          className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-default ${
                            maxed
                              ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                              : canAfford
                                ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                                : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
                          }`}
                        >
                          {maxed ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Installed
                            </>
                          ) : canAfford ? (
                            `${lv > 0 ? 'Upgrade' : 'Build'} · ${formatMoney(cost)}`
                          ) : (
                            `Can't buy · ${formatMoney(cost)}`
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'power' && (
            <div className="flex flex-col gap-4">
              {/* Placeable Electricity & Cable Grid */}
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {/* Power Cable Roll Card */}
                <div
                  className="flex flex-col overflow-hidden rounded-xl border-2 bg-[#161029] shadow-lg"
                  style={{
                    borderColor: canAffordCable ? '#fbbf24bb' : '#4c1d2e',
                  }}
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18]">
                    <img
                      src={cableImg}
                      alt="Power Cable Roll"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute top-2 right-2 rounded-md border border-amber-400/40 bg-[#120e21]/92 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-amber-200 tabular-nums">
                      {hud.cableMetersStock.toFixed(1)}m owned
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-sm font-bold text-white">
                        Power Cable Roll (+{CABLE_ROLL_METERS}m)
                      </h3>
                      <p className="text-xs leading-relaxed text-indigo-100/80">
                        Run braided cables from Generators to Relay Poles, the Conveyor plug, or the
                        Scan Altar plug.
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <PriceBadge cost={CABLE_ROLL_COST} canAfford={canAffordCable} />
                        <EnergyBadge wattsDraw={0} />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <button
                        id="buy-cable-roll-btn"
                        type="button"
                        onClick={onBuyCableRoll}
                        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                          canAffordCable
                            ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                            : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
                        }`}
                      >
                        <Cable className="h-3.5 w-3.5" />
                        {canAffordCable
                          ? `Buy +${CABLE_ROLL_METERS}m · ${formatMoney(CABLE_ROLL_COST)}`
                          : `Can't buy · ${formatMoney(CABLE_ROLL_COST)}`}
                      </button>

                      <button
                        id="shop-wire-cables-btn"
                        type="button"
                        onClick={() => {
                          onToggleCableMode();
                          onClose();
                        }}
                        className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-sky-400/55 bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/35"
                      >
                        Wire Cables [X]
                      </button>
                    </div>
                  </div>
                </div>

                {/* Placeable Power Nodes */}
                {PLACEABLE_NODE_ORDER.map((kind) => {
                  const def = POWER_NODE_DEFS[kind];
                  const canAfford = hud.cash >= def.cost;
                  const img = kind === 'pole' ? cableImg : generatorImg;

                  return (
                    <div
                      key={kind}
                      className="flex flex-col overflow-hidden rounded-xl border-2 bg-[#161029] shadow-lg"
                      style={{
                        borderColor: canAfford ? `${def.accent}bb` : '#4c1d2e',
                      }}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18]">
                        <img
                          src={img}
                          alt={def.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-md border border-purple-300/40 bg-[#120e21]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-purple-200">
                          Place Anywhere
                        </span>
                        <span className="absolute top-2 right-2 rounded-md border border-black/40 bg-[#120e21]/90 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-sky-200 tabular-nums">
                          {def.range}m range
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                        <div className="flex flex-col gap-1.5">
                          <h3 className="text-sm font-bold text-white">{def.name}</h3>
                          <p className="text-xs leading-relaxed text-indigo-100/80">
                            {def.shortDesc}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <PriceBadge cost={def.cost} canAfford={canAfford} />
                            <EnergyBadge wattsGenerated={def.wattsOutput} />
                          </div>
                        </div>

                        <button
                          id={`place-power-${kind}-btn`}
                          type="button"
                          onClick={() => {
                            const started = onPlacePowerNode(kind);
                            if (started) onClose();
                          }}
                          className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition ${
                            canAfford
                              ? 'border-purple-200 bg-purple-400 text-[#120e21] hover:bg-purple-300'
                              : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
                          }`}
                        >
                          <Zap className="h-3.5 w-3.5" />
                          {canAfford
                            ? `Buy & Place · ${formatMoney(def.cost)}`
                            : `Can't buy · ${formatMoney(def.cost)}`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Stationary Power Upgrades */}
              <div className="pt-1">
                <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-purple-200/80">
                  Grid Upgrades
                </h4>
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {machines.map((def) => {
                    const lv = hud.machines[def.id] ?? 0;
                    const maxed = lv >= def.maxLevel;
                    const cost = getMachineCost(def.id, lv);
                    const canAfford = !maxed && hud.cash >= cost;

                    return (
                      <div
                        key={def.id}
                        className="flex flex-col overflow-hidden rounded-xl border-2 bg-[#120e21] shadow-lg"
                        style={{
                          borderColor: maxed
                            ? '#10b98188'
                            : canAfford
                              ? `${def.accent}bb`
                              : '#4c1d2e',
                        }}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18]">
                          <img
                            src={getMachineImage(def.id)}
                            alt={def.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute top-2 right-2 rounded-md border border-black/40 bg-[#120e21]/90 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-amber-100 tabular-nums">
                            {maxed ? 'MAX' : `Lv ${lv}/${def.maxLevel}`}
                          </span>
                        </div>

                        <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                          <div className="flex flex-col gap-1.5">
                            <h3 className="text-sm font-bold text-white">{def.name}</h3>
                            <p className="text-xs leading-relaxed text-indigo-100/80">
                              {def.shortDesc}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <PriceBadge cost={cost} canAfford={canAfford || maxed} />
                              <EnergyBadge
                                wattsGenerated={def.wattsGenerated}
                                wattsDraw={def.wattsDraw}
                                perLevel
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={maxed}
                            onClick={() => onBuyMachine(def.id)}
                            className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-default ${
                              maxed
                                ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                                : canAfford
                                  ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                                  : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
                            }`}
                          >
                            {maxed ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                Installed
                              </>
                            ) : canAfford ? (
                              `${lv > 0 ? 'Upgrade' : 'Build'} · ${formatMoney(cost)}`
                            ) : (
                              `Can't buy · ${formatMoney(cost)}`
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'scanner' && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {machines.map((def) => {
                const lv = hud.machines[def.id] ?? 0;
                const maxed = lv >= def.maxLevel;
                const cost = getMachineCost(def.id, lv);
                const canAfford = !maxed && hud.cash >= cost;

                return (
                  <div
                    key={def.id}
                    className="flex flex-col overflow-hidden rounded-xl border-2 bg-[#120e21] shadow-lg"
                    style={{
                      borderColor: maxed
                        ? '#10b98188'
                        : canAfford
                          ? `${def.accent}bb`
                          : '#4c1d2e',
                    }}
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-white/10 bg-[#0d0a18]">
                      <img
                        src={getMachineImage(def.id)}
                        alt={def.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute top-2 right-2 rounded-md border border-black/40 bg-[#120e21]/90 px-2 py-0.5 font-mono-hud text-[11px] font-bold text-amber-100 tabular-nums">
                        {maxed ? 'MAX' : `Lv ${lv}/${def.maxLevel}`}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
                      <div className="flex flex-col gap-1.5">
                        <h3 className="text-sm font-bold text-white">{def.name}</h3>
                        <p className="text-xs leading-relaxed text-indigo-100/80">
                          {def.shortDesc}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <PriceBadge cost={cost} canAfford={canAfford || maxed} />
                          <EnergyBadge
                            wattsGenerated={def.wattsGenerated}
                            wattsDraw={def.wattsDraw}
                            perLevel
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={maxed}
                        onClick={() => onBuyMachine(def.id)}
                        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition disabled:cursor-default ${
                          maxed
                            ? 'border-emerald-400/50 bg-emerald-950/60 text-emerald-300'
                            : canAfford
                              ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                              : 'border-rose-500/70 bg-rose-950/75 text-rose-200 hover:bg-rose-900/80'
                        }`}
                      >
                        {maxed ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Installed
                          </>
                        ) : canAfford ? (
                          `${lv > 0 ? 'Upgrade' : 'Build'} · ${formatMoney(cost)}`
                        ) : (
                          `Can't buy · ${formatMoney(cost)}`
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
