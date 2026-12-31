import { GitBranch, Lock, X } from 'lucide-react';
import { BOT_DEFS, formatMoney, getBotCost, getBotDef } from '../game/rules';
import { computeSkillBonuses } from '../game/skillTree';
import type { BotKind, BotOrder, HudSnapshot } from '../game/types';

export type ShopTab = 'bots';

interface ShopPanelProps {
  hud: HudSnapshot;
  onBuyBot: (kind: BotKind) => void;
  onSetBotOrder: (botId: number, order: BotOrder) => void;
  onOpenSkills: () => void;
  onClose: () => void;
}

const CORE_BOT_KINDS: BotKind[] = ['picker', 'runner', 'scanner'];

export function ShopPanel({
  hud,
  onBuyBot,
  onSetBotOrder,
  onOpenSkills,
  onClose,
}: ShopPanelProps) {
  const bonuses = computeSkillBonuses(hud.skills);
  const coreBots = BOT_DEFS.filter((b) => CORE_BOT_KINDS.includes(b.kind));

  const isUnlocked = (kind: BotKind): { ok: boolean; reqLabel: string } => {
    if (kind === 'picker') return { ok: bonuses.pickerUnlocked, reqLabel: 'Picker License' };
    if (kind === 'runner') return { ok: bonuses.runnerUnlocked, reqLabel: 'Hauler License' };
    if (kind === 'scanner') return { ok: bonuses.scannerUnlocked, reqLabel: 'Clerk License' };
    return { ok: true, reqLabel: '' };
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0916]/78 p-4"
      onClick={onClose}
    >
      <div
        id="shop-panel"
        className="flex max-h-[84vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-amber-400/35 bg-[#161224] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-amber-400/20 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-wide text-amber-50">
              Helper Bots
            </h2>
            <p className="font-mono-hud text-xs text-amber-300 tabular-nums">
              Gold: {formatMoney(hud.cash)}
              <span className="mx-2 text-amber-400/35">·</span>
              Active: {hud.totalBots}
            </p>
          </div>
          <button
            id="shop-close-btn"
            type="button"
            onClick={onClose}
            aria-label="Close bots panel"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-amber-400/25 bg-[#221c38] text-amber-100 transition hover:bg-[#2d254a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Bot List */}
        <div className="shop-scroll flex-1 overflow-y-auto p-5">
          <div className="flex flex-col divide-y divide-amber-400/12">
            {coreBots.map((def) => {
              const owned = hud.bots.filter((b) => b.kind === def.kind).length;
              const maxed = owned >= def.maxCount;
              const cost = getBotCost(def.kind, owned);
              const lock = isUnlocked(def.kind);
              const affordable = lock.ok && !maxed && hud.cash >= cost;

              return (
                <div
                  key={def.kind}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2 text-sm">
                      <span className="font-semibold text-amber-50">{def.name}</span>
                      <span className="font-mono-hud text-[11px] text-indigo-200/65 tabular-nums">
                        {owned}/{def.maxCount}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-indigo-200/70">{def.shortDesc}</p>
                    {!lock.ok && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenSkills();
                        }}
                        className="mt-1.5 inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-amber-300 hover:text-amber-200"
                      >
                        <GitBranch className="h-3 w-3" />
                        <span>Requires {lock.reqLabel} in Skill Tree</span>
                      </button>
                    )}
                  </div>

                  <button
                    id={`buy-bot-${def.kind}`}
                    type="button"
                    disabled={!affordable}
                    onClick={() => onBuyBot(def.kind)}
                    className={`flex shrink-0 items-center gap-1.5 rounded-lg border px-4 py-2 font-mono-hud text-xs font-bold tabular-nums transition whitespace-nowrap ${
                      !lock.ok
                        ? 'cursor-not-allowed border-amber-400/15 bg-[#120e1e] text-indigo-200/45'
                        : maxed
                          ? 'cursor-default border-amber-400/15 bg-[#1c172e] text-indigo-300/45'
                          : affordable
                            ? 'cursor-pointer border-sky-400/65 bg-sky-600 text-amber-50 hover:bg-sky-500'
                            : 'cursor-not-allowed border-amber-400/15 bg-[#191529] text-indigo-200/45'
                    }`}
                  >
                    {!lock.ok ? (
                      <>
                        <Lock className="h-3 w-3" />
                        <span>Locked</span>
                      </>
                    ) : maxed ? (
                      'Max'
                    ) : (
                      formatMoney(cost)
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {hud.bots.length > 0 && (
            <div className="mt-5 flex flex-col gap-3 border-t border-amber-400/20 pt-4">
              <div className="text-xs font-semibold text-amber-200/90">Assigned Orders</div>
              {hud.bots.map((bot) => {
                const def = getBotDef(bot.kind);
                return (
                  <div
                    key={bot.id}
                    className="rounded-lg border border-amber-400/15 bg-[#120e1e] p-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-baseline gap-2">
                        <span className="font-semibold text-amber-50">{bot.name}</span>
                        <span className="text-indigo-200/60">{bot.stateLabel}</span>
                      </div>
                      {bot.kind !== 'scanner' && (
                        <span className="font-mono-hud text-[11px] text-amber-300 tabular-nums">
                          {bot.carriedCount}/{bot.carryCap}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {def.orders.map((opt) => {
                        const active = bot.order === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onSetBotOrder(bot.id, opt.id)}
                            title={opt.shortDesc}
                            className={`cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-medium transition ${
                              active
                                ? 'border-emerald-400/70 bg-emerald-600/90 text-amber-50'
                                : 'border-amber-400/20 bg-[#1a162b] text-indigo-100/80 hover:bg-[#262040]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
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
