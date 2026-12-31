import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Coins,
  Compass,
  Crown,
  EyeOff,
  Factory,
  Hand,
  Lock,
  Maximize2,
  Minus,
  Plus,
  ScanBarcode,
  Ticket,
  X,
  Zap,
} from 'lucide-react';
import { formatMoney } from '../game/rules';
import {
  computeSkillBonuses,
  getSkillCost,
  getSkillDef,
  isSkillUnlocked,
  isSkillVisible,
  SKILL_BRANCH_META,
  SKILL_CANVAS_H,
  SKILL_CANVAS_W,
  SKILL_TREE_NODES,
  type SkillBranch,
  type SkillId,
  type SkillNodeDef,
} from '../game/skillTree';
import type { HudSnapshot } from '../game/types';

interface SkillTreeModalProps {
  hud: HudSnapshot;
  onBuySkill: (id: SkillId) => void;
  onClose: () => void;
}

const BRANCH_ORDER: SkillBranch[] = [
  'harvest',
  'conveyors',
  'altar',
  'fortune',
  'electricity',
  'helpers',
];

const CARD_W = 168;
const CARD_H = 74;

function BranchIcon({ branch, className }: { branch: SkillBranch; className?: string }) {
  switch (branch) {
    case 'harvest':
      return <Hand className={className} />;
    case 'conveyors':
      return <Factory className={className} />;
    case 'altar':
      return <ScanBarcode className={className} />;
    case 'fortune':
      return <Coins className={className} />;
    case 'electricity':
      return <Zap className={className} />;
    case 'helpers':
      return <Bot className={className} />;
    default:
      return <Compass className={className} />;
  }
}

export function SkillTreeModal({ hud, onBuySkill, onClose }: SkillTreeModalProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [selectedId, setSelectedId] = useState<SkillId>('firm_grip');
  const [activeBranch, setActiveBranch] = useState<SkillBranch | 'all'>('all');
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.88);
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; px: number; py: number }>({
    active: false,
    sx: 0,
    sy: 0,
    px: 0,
    py: 0,
  });

  const skills = hud.skills;
  const bonuses = useMemo(() => computeSkillBonuses(skills), [skills]);

  // Fog-of-war: ONLY show root, owned nodes, and directly adjacent unlockable nodes!
  const visibleNodes = useMemo(
    () => SKILL_TREE_NODES.filter((n) => isSkillVisible(n.id, skills)),
    [skills],
  );
  const visibleIdSet = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  const hiddenCount = SKILL_TREE_NODES.length - visibleNodes.length;

  const focusPoint = useCallback((cx: number, cy: number, targetZoom: number) => {
    const dx = SKILL_CANVAS_W / 2 - cx;
    const dy = SKILL_CANVAS_H / 2 - cy;
    setZoom(targetZoom);
    setPan({ x: dx * targetZoom, y: dy * targetZoom });
  }, []);

  // Auto-fit strictly around the currently revealed fog-of-war region!
  const focusRevealed = useCallback(() => {
    const el = viewportRef.current;
    if (!el || visibleNodes.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of visibleNodes) {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }
    const padX = 240;
    const padY = 180;
    const bw = Math.max(760, maxX - minX + padX * 2);
    const bh = Math.max(520, maxY - minY + padY * 2);
    const rect = el.getBoundingClientRect();
    const z = Math.max(0.36, Math.min(1.05, Math.min(rect.width / bw, rect.height / bh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    setActiveBranch('all');
    focusPoint(cx, cy, z);
  }, [focusPoint, visibleNodes]);

  const focusBranch = useCallback(
    (branch: SkillBranch) => {
      const branchVis = visibleNodes.filter((n) => n.branch === branch);
      if (branchVis.length === 0) return;
      let cx = 0;
      let cy = 0;
      for (const n of branchVis) {
        cx += n.x;
        cy += n.y;
      }
      cx /= branchVis.length;
      cy /= branchVis.length;
      setActiveBranch(branch);
      focusPoint(cx, cy, 0.92);
      setSelectedId(branchVis[0].id);
    },
    [focusPoint, visibleNodes],
  );

  // Center nicely on the revealed tree on mount
  useEffect(() => {
    const raf = requestAnimationFrame(() => focusRevealed());
    return () => cancelAnimationFrame(raf);
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedDef = getSkillDef(selectedId);
  const selectedLvl = skills[selectedId] ?? 0;
  const selectedUnlocked = isSkillUnlocked(selectedId, skills);
  const selectedMaxed = selectedLvl >= selectedDef.maxLevel;
  const selectedCost = getSkillCost(selectedId, selectedLvl);
  const canAffordSelected = selectedUnlocked && !selectedMaxed && hud.cash >= selectedCost;

  const totalUnlockedLevels = useMemo(
    () =>
      SKILL_TREE_NODES.reduce(
        (acc, n) => acc + (n.id === 'guild_initiate' ? 0 : (skills[n.id] ?? 0)),
        0,
      ),
    [skills],
  );
  const totalMaxLevels = useMemo(
    () =>
      SKILL_TREE_NODES.reduce(
        (acc, n) => acc + (n.id === 'guild_initiate' ? 0 : n.maxLevel),
        0,
      ),
    [],
  );

  const edges = useMemo(() => {
    const list: Array<{ from: SkillNodeDef; to: SkillNodeDef; key: string }> = [];
    for (const node of visibleNodes) {
      for (const reqId of node.requires) {
        if (!visibleIdSet.has(reqId)) continue;
        const from = getSkillDef(reqId);
        list.push({ from, to: node, key: `${from.id}->${node.id}` });
      }
    }
    return list;
  }, [visibleNodes, visibleIdSet]);

  const branchStats = useMemo(() => {
    const map: Record<SkillBranch, { visible: number; affordable: number }> = {
      root: { visible: 1, affordable: 0 },
      harvest: { visible: 0, affordable: 0 },
      conveyors: { visible: 0, affordable: 0 },
      altar: { visible: 0, affordable: 0 },
      fortune: { visible: 0, affordable: 0 },
      electricity: { visible: 0, affordable: 0 },
      helpers: { visible: 0, affordable: 0 },
    };
    for (const n of visibleNodes) {
      map[n.branch].visible++;
      const lv = skills[n.id] ?? 0;
      if (lv < n.maxLevel && isSkillUnlocked(n.id, skills) && hud.cash >= getSkillCost(n.id, lv)) {
        map[n.branch].affordable++;
      }
    }
    return map;
  }, [visibleNodes, skills, hud.cash]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button[data-skill-node]')) return;
    dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    setPan({
      x: dragRef.current.px + (e.clientX - dragRef.current.sx),
      y: dragRef.current.py + (e.clientY - dragRef.current.sy),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.32, Math.min(1.45, z * factor)));
  };

  const selectedMeta = SKILL_BRANCH_META[selectedDef.branch];

  return (
    <div
      id="skill-tree-modal"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090714]/92 p-2 sm:p-4"
    >
      <div className="flex h-[94vh] w-full max-w-[1480px] flex-col overflow-hidden rounded-2xl border border-amber-400/45 bg-[#120e21] shadow-[0_28px_90px_rgba(0,0,0,0.88)]">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-[#17122a] px-4 py-2.5 sm:px-5">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold tracking-wide text-amber-100 sm:text-xl">
              Skill Tree
            </h2>
            <span className="rounded-md border border-amber-400/35 bg-[#231b3d] px-2.5 py-0.5 font-mono-hud text-xs font-bold text-amber-300 tabular-nums">
              {formatMoney(hud.cash)}
            </span>
            <span className="hidden rounded-md border border-indigo-400/25 bg-[#1d1733] px-2 py-0.5 font-mono-hud text-[11px] text-indigo-200 tabular-nums md:inline">
              {totalUnlockedLevels}/{totalMaxLevels} Ranks
            </span>
            {hiddenCount > 0 && (
              <span className="hidden items-center gap-1 rounded-md border border-purple-400/25 bg-[#1d1733] px-2 py-0.5 font-mono-hud text-[11px] text-purple-200/85 tabular-nums lg:inline-flex">
                <EyeOff className="h-3 w-3" />
                {hiddenCount} undiscovered
              </span>
            )}
          </div>

          {/* Branch Quick-Jump Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={focusRevealed}
              className={`cursor-pointer rounded-md border px-2.5 py-1 text-xs font-semibold transition ${
                activeBranch === 'all'
                  ? 'border-amber-300 bg-amber-500 text-[#120e21]'
                  : 'border-amber-400/25 bg-[#211a38] text-amber-100 hover:bg-[#2c234a]'
              }`}
            >
              All
            </button>
            {BRANCH_ORDER.map((b) => {
              const meta = SKILL_BRANCH_META[b];
              const stats = branchStats[b];
              const isAct = activeBranch === b;
              return (
                <button
                  key={b}
                  type="button"
                  disabled={stats.visible === 0}
                  onClick={() => focusBranch(b)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold transition disabled:opacity-40 ${
                    isAct
                      ? 'bg-[#2a2245] text-white'
                      : 'border-[#392e59] bg-[#1c1630] text-slate-200 hover:bg-[#271f42]'
                  }`}
                  style={{
                    borderColor: isAct
                      ? meta.stroke
                      : stats.affordable > 0
                        ? `${meta.stroke}99`
                        : undefined,
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: meta.stroke }}
                  />
                  <span>{meta.label}</span>
                  {stats.affordable > 0 && (
                    <span
                      className="rounded px-1 font-mono-hud text-[10px] font-bold text-[#120e21] tabular-nums"
                      style={{ backgroundColor: meta.color }}
                    >
                      {stats.affordable}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.32, z * 0.84))}
              aria-label="Zoom out"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-amber-400/25 bg-[#211b38] text-amber-100 hover:bg-[#2d254c]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={focusRevealed}
              title="Center on discovered skills"
              className="flex h-8 cursor-pointer items-center gap-1 rounded-md border border-amber-400/25 bg-[#211b38] px-2 font-mono-hud text-[11px] text-amber-100 tabular-nums hover:bg-[#2d254c]"
            >
              <Maximize2 className="h-3 w-3" />
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.45, z * 1.18))}
              aria-label="Zoom in"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-amber-400/25 bg-[#211b38] text-amber-100 hover:bg-[#2d254c]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              id="skill-tree-close-btn"
              type="button"
              onClick={onClose}
              aria-label="Close skill tree"
              className="ml-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-amber-400/35 bg-[#2b2247] text-amber-100 hover:bg-[#3a2f60]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Graph + Inspector */}
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            className="relative flex-1 cursor-grab overflow-hidden bg-[#0c0918] active:cursor-grabbing"
          >
            <div
              className="absolute top-1/2 left-1/2 origin-center"
              style={{
                width: SKILL_CANVAS_W,
                height: SKILL_CANVAS_H,
                transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})`,
                backgroundImage:
                  'radial-gradient(rgba(167,139,250,0.16) 1.5px, transparent 1.5px)',
                backgroundSize: '46px 46px',
              }}
            >
              {/* Soft halos only around branches with revealed nodes */}
              {BRANCH_ORDER.map((b) => {
                if (branchStats[b].visible === 0) return null;
                const meta = SKILL_BRANCH_META[b];
                return (
                  <div
                    key={b}
                    className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      left: meta.focusX,
                      top: meta.focusY,
                      width: 680,
                      height: 440,
                      background: `radial-gradient(circle, ${meta.bgTint} 0%, transparent 72%)`,
                    }}
                  />
                );
              })}

              {/* Thick Curved Glowing SVG Pipes */}
              <svg
                width={SKILL_CANVAS_W}
                height={SKILL_CANVAS_H}
                className="pointer-events-none absolute inset-0"
              >
                {edges.map(({ from, to, key }) => {
                  const fromOwned = (skills[from.id] ?? 0) > 0;
                  const toOwned = (skills[to.id] ?? 0) > 0;
                  const meta = SKILL_BRANCH_META[to.branch];
                  const mx = (from.x + to.x) / 2;
                  const my = (from.y + to.y) / 2;
                  const dx = to.x - from.x;
                  const dy = to.y - from.y;
                  const cx = Math.abs(dx) > Math.abs(dy) ? mx : from.x + dx * 0.2;
                  const cy = Math.abs(dx) > Math.abs(dy) ? from.y + dy * 0.2 : my;
                  const d = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
                  return (
                    <path
                      key={key}
                      d={d}
                      fill="none"
                      stroke={toOwned ? meta.color : fromOwned ? meta.stroke : '#473c6b'}
                      strokeWidth={toOwned ? 6 : 4.2}
                      strokeOpacity={toOwned ? 0.96 : 0.85}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>

              {/* Revealed Card Nodes Only (Fog-of-War!) */}
              {visibleNodes.map((node) => {
                const lv = skills[node.id] ?? 0;
                const unlocked = isSkillUnlocked(node.id, skills);
                const maxed = lv >= node.maxLevel;
                const cost = getSkillCost(node.id, lv);
                const affordable = unlocked && !maxed && hud.cash >= cost;
                const isSelected = selectedId === node.id;
                const meta = SKILL_BRANCH_META[node.branch];

                const borderColor = isSelected
                  ? '#ffffff'
                  : maxed
                    ? '#34d399'
                    : affordable
                      ? meta.color
                      : lv > 0
                        ? meta.stroke
                        : '#63538e';

                const bgClass = maxed
                  ? 'bg-[#102b24]'
                  : lv > 0
                    ? 'bg-[#211b3b]'
                    : affordable
                      ? 'bg-[#2a1f45]'
                      : 'bg-[#1a152f]';

                return (
                  <button
                    key={node.id}
                    type="button"
                    data-skill-node={node.id}
                    onClick={() => setSelectedId(node.id)}
                    className={`absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col justify-between rounded-xl border-2 px-3 py-2 text-left shadow-xl transition hover:brightness-115 ${bgClass}`}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: node.isCapstone ? CARD_W + 16 : CARD_W,
                      height: node.isCapstone ? CARD_H + 8 : CARD_H,
                      borderColor,
                      boxShadow: isSelected
                        ? `0 0 0 4px ${meta.stroke}88, 0 10px 28px rgba(0,0,0,0.65)`
                        : affordable
                          ? `0 0 18px ${meta.stroke}66`
                          : '0 6px 18px rgba(0,0,0,0.55)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                          style={{
                            backgroundColor: `${meta.stroke}2b`,
                            color: unlocked || lv > 0 ? meta.color : '#a59ec2',
                          }}
                        >
                          {node.isCapstone ? (
                            <Crown className="h-3.5 w-3.5" />
                          ) : (
                            <BranchIcon branch={node.branch} className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="truncate text-[13px] leading-tight font-bold text-white">
                          {node.name}
                        </span>
                      </div>
                      {maxed && node.id !== 'guild_initiate' ? (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : !unlocked ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 font-mono-hud text-[11px] tabular-nums">
                      <span className="font-semibold text-indigo-200/90">
                        {node.id === 'guild_initiate' ? 'START' : `Lv ${lv}/${node.maxLevel}`}
                      </span>
                      {node.id === 'guild_initiate' ? (
                        <span className="rounded bg-amber-500/25 px-1.5 py-0.5 font-bold text-amber-200">
                          ROOT
                        </span>
                      ) : maxed ? (
                        <span className="rounded bg-emerald-500/25 px-1.5 py-0.5 font-bold text-emerald-300">
                          MAX
                        </span>
                      ) : unlocked ? (
                        <span
                          className={`rounded px-1.5 py-0.5 font-bold ${
                            affordable
                              ? 'bg-amber-400 text-[#120e21]'
                              : 'bg-[#2a2244] text-amber-200/90'
                          }`}
                        >
                          {formatMoney(cost)}
                        </span>
                      ) : (
                        <span className="font-medium text-slate-400">{formatMoney(cost)}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-amber-400/20 bg-[#120e21]/92 px-3 py-1 font-mono-hud text-[11px] text-indigo-200/85">
              Unlock skills to reveal deeper branches · Drag to pan · Scroll to zoom
            </div>
          </div>

          {/* Right Inspector Panel */}
          <div className="flex w-full shrink-0 flex-col justify-between gap-4 border-t border-amber-400/25 bg-[#17122a] p-5 md:w-[320px] md:border-t-0 md:border-l">
            <div className="flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase"
                  style={{
                    borderColor: `${selectedMeta.stroke}80`,
                    backgroundColor: `${selectedMeta.stroke}22`,
                    color: selectedMeta.color,
                  }}
                >
                  <BranchIcon branch={selectedDef.branch} className="h-3.5 w-3.5" />
                  {selectedMeta.label}
                </span>
                {selectedDef.isCapstone && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 uppercase">
                    <Crown className="h-3 w-3" />
                    Capstone
                  </span>
                )}
              </div>

              <div>
                <h3 className="font-display text-xl font-bold text-amber-50">{selectedDef.name}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-indigo-100/85">
                  {selectedDef.shortDesc}
                </p>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-amber-400/25 bg-[#110d20] px-3.5 py-2.5">
                <span className="text-xs font-medium text-indigo-200/75">Rank</span>
                <span className="font-mono-hud text-sm font-bold text-amber-100 tabular-nums">
                  {selectedLvl} / {selectedDef.maxLevel}
                </span>
              </div>

              {selectedDef.requires.length > 0 && (
                <div className="rounded-lg border border-amber-400/20 bg-[#110d20] p-3">
                  <span className="text-[11px] font-semibold tracking-wide text-indigo-200/65 uppercase">
                    Requires
                  </span>
                  <div className="mt-2 flex flex-col gap-1.5">
                    {selectedDef.requires.map((reqId) => {
                      const reqDef = getSkillDef(reqId);
                      const done = (skills[reqId] ?? 0) > 0;
                      const reqVisible = visibleIdSet.has(reqId);
                      return (
                        <button
                          key={reqId}
                          type="button"
                          disabled={!reqVisible}
                          onClick={() => {
                            setSelectedId(reqId);
                            focusPoint(reqDef.x, reqDef.y, Math.max(0.85, zoom));
                          }}
                          className="flex cursor-pointer items-center justify-between rounded-md border border-white/10 bg-[#1a1530] px-2.5 py-1.5 text-xs transition hover:border-amber-400/45 disabled:opacity-55"
                        >
                          <span className={done ? 'text-emerald-300' : 'text-amber-100'}>
                            {reqVisible ? reqDef.name : 'Undiscovered Skill'}
                          </span>
                          {done ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Summary Stats */}
              <div className="rounded-lg border border-amber-400/20 bg-[#110d20] p-3">
                <span className="text-[11px] font-semibold tracking-wide text-amber-200/75 uppercase">
                  Vault Stats
                </span>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono-hud text-xs tabular-nums">
                  <span className="text-indigo-200/65">Carry Cap</span>
                  <span className="text-right font-bold text-amber-100">
                    {hud.receiptCapacity}
                  </span>
                  <span className="text-indigo-200/65">Value Mult</span>
                  <span className="text-right font-bold text-emerald-300">
                    {hud.stats.valueMultiplier.toFixed(2)}x
                  </span>
                  <span className="text-indigo-200/65">Power Grid</span>
                  <span className="text-right font-bold text-purple-300">
                    {hud.power.demandWatts}/{hud.power.generatedWatts}W
                  </span>
                  <span className="text-indigo-200/65">Bonus Watts</span>
                  <span className="text-right font-bold text-purple-200">
                    +{bonuses.bonusWatts}W
                  </span>
                  <span className="flex items-center gap-1 text-amber-200/80">
                    <Ticket className="h-3 w-3" />
                    Tickets
                  </span>
                  <span className="text-right font-bold text-yellow-300">
                    {hud.goldenTicketsFound}
                  </span>
                </div>
              </div>
            </div>

            <button
              id="skill-buy-btn"
              type="button"
              disabled={!canAffordSelected}
              onClick={() => onBuySkill(selectedId)}
              className={`w-full cursor-pointer rounded-xl border px-4 py-3 text-sm font-bold shadow-lg transition disabled:cursor-not-allowed ${
                selectedMaxed
                  ? 'border-emerald-400/50 bg-emerald-950/70 text-emerald-300'
                  : !selectedUnlocked
                    ? 'border-slate-600/60 bg-[#231d3a] text-slate-300'
                    : canAffordSelected
                      ? 'border-amber-200 bg-amber-400 text-[#120e21] hover:bg-amber-300'
                      : 'border-amber-400/30 bg-[#261f3f] text-amber-200/70'
              }`}
            >
              {selectedMaxed
                ? 'Mastered'
                : !selectedUnlocked
                  ? 'Unlock Prerequisite First'
                  : `Unlock for ${formatMoney(selectedCost)}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
