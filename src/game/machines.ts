import type { MachineId, PowerSnapshot } from './types';

export type MachineCategory = 'conveyor' | 'scanner' | 'power';

export interface MachineDef {
  id: MachineId;
  name: string;
  category: MachineCategory;
  shortDesc: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  wattsGenerated: number; // positive per level for power generators
  wattsDraw: number; // positive per level drawn when active
  accent: string;
}

export const MACHINE_DEFS: readonly MachineDef[] = [
  // === CONVEYORS & LOGISTICS ===
  {
    id: 'conveyor_belt_1',
    name: 'Conveyor Line 1',
    category: 'conveyor',
    shortDesc: 'Builds a slow 3D belt from the mountain to the Scan Altar. Carry scrolls & press [E] to place them on!',
    baseCost: 6,
    costScale: 1,
    maxLevel: 1,
    wattsGenerated: 0,
    wattsDraw: 12,
    accent: '#f97316',
  },
  {
    id: 'belt_motor',
    name: 'High-Torque Motor',
    category: 'conveyor',
    shortDesc: '+55% faster conveyor rolling speed per level (starts slow!).',
    baseCost: 14,
    costScale: 1.85,
    maxLevel: 6,
    wattsGenerated: 0,
    wattsDraw: 6,
    accent: '#fb923c',
  },
  {
    id: 'vacuum_intake',
    name: 'Belt Feed Chute',
    category: 'conveyor',
    shortDesc: 'Wider hopper rollers let you load scrolls faster onto the belt (+15% placement speed/lv).',
    baseCost: 18,
    costScale: 1.88,
    maxLevel: 6,
    wattsGenerated: 0,
    wattsDraw: 8,
    accent: '#fdba74',
  },
  {
    id: 'conveyor_belt_2',
    name: 'Express Line 2',
    category: 'conveyor',
    shortDesc: 'Parallel second conveyor belt doubling how many scrolls can ride at once.',
    baseCost: 48,
    costScale: 1,
    maxLevel: 1,
    wattsGenerated: 0,
    wattsDraw: 18,
    accent: '#38bdf8',
  },
  {
    id: 'floor_vac',
    name: 'Scroll Wax Coating',
    category: 'conveyor',
    shortDesc: 'Slicker belt deck adds +25% bonus speed & +15% value for manually loaded scrolls.',
    baseCost: 42,
    costScale: 1.95,
    maxLevel: 4,
    wattsGenerated: 0,
    wattsDraw: 12,
    accent: '#22d3ee',
  },

  // === INVENTED SCANNING & PROCESSING MACHINES ===
  {
    id: 'detector_arch',
    name: 'Optical Scan Arch',
    category: 'scanner',
    shortDesc: 'Laser archway over both belts that automatically scans every passing scroll.',
    baseCost: 32,
    costScale: 1,
    maxLevel: 1,
    wattsGenerated: 0,
    wattsDraw: 20,
    accent: '#10b981',
  },
  {
    id: 'scroll_baler',
    name: 'Scroll Baler Press',
    category: 'scanner',
    shortDesc: 'Hydraulic press turning belt scrolls into gold-ribbon bales (+60% value/lv).',
    baseCost: 55,
    costScale: 1.98,
    maxLevel: 5,
    wattsGenerated: 0,
    wattsDraw: 14,
    accent: '#f59e0b',
  },
  {
    id: 'turbo_scanner',
    name: 'Thermal Turbo-Scan',
    category: 'scanner',
    shortDesc: '3D rapid scanner tower beside the altar that auto-scans tray scrolls super fast.',
    baseCost: 75,
    costScale: 2.0,
    maxLevel: 5,
    wattsGenerated: 0,
    wattsDraw: 22,
    accent: '#34d399',
  },
  {
    id: 'ticket_radar',
    name: 'Golden Ticket Radar',
    category: 'scanner',
    shortDesc: 'Unlocks [R] Sonar Ping to locate buried tickets & massively boosts drop odds.',
    baseCost: 85,
    costScale: 2.05,
    maxLevel: 4,
    wattsGenerated: 0,
    wattsDraw: 16,
    accent: '#facc15',
  },

  // === ELECTRICITY & POWER GENERATORS ===
  {
    id: 'steam_dynamo',
    name: 'Steam Dynamo',
    category: 'power',
    shortDesc: 'Generates +30W of clean electricity per level to power your belts & scanners.',
    baseCost: 10,
    costScale: 1.78,
    maxLevel: 8,
    wattsGenerated: 30,
    wattsDraw: 0,
    accent: '#a78bfa',
  },
  {
    id: 'arc_turbine',
    name: 'Arc Turbine',
    category: 'power',
    shortDesc: 'High-output spinning brass turbine producing +110W per level.',
    baseCost: 65,
    costScale: 2.0,
    maxLevel: 5,
    wattsGenerated: 110,
    wattsDraw: 0,
    accent: '#c084fc',
  },
  {
    id: 'overdrive_cap',
    name: 'Overdrive Coil',
    category: 'power',
    shortDesc: 'Unlocks [V] Overdrive Surge (1.85x ALL machine & belt speeds) +25W/lv.',
    baseCost: 95,
    costScale: 2.1,
    maxLevel: 3,
    wattsGenerated: 25,
    wattsDraw: 0,
    accent: '#f43f5e',
  },
  {
    id: 'rune_reactor',
    name: 'Rune Reactor',
    category: 'power',
    shortDesc: 'Endgame arcane core outputting a massive +320W per level.',
    baseCost: 260,
    costScale: 2.35,
    maxLevel: 3,
    wattsGenerated: 320,
    wattsDraw: 0,
    accent: '#38bdf8',
  },
];

export const MACHINE_CATEGORY_META: Record<
  MachineCategory,
  { label: string; color: string; desc: string }
> = {
  conveyor: {
    label: 'Conveyors',
    color: '#fb923c',
    desc: 'Belts, motors, feeders & floor vacuums',
  },
  scanner: {
    label: 'Machines',
    color: '#34d399',
    desc: 'Auto-scan arches, balers, turbo towers & ticket radar',
  },
  power: {
    label: 'Electricity',
    color: '#c084fc',
    desc: 'Generators & overdrive coils powering the hall',
  },
};

export function createDefaultMachines(): Record<MachineId, number> {
  const map = {} as Record<MachineId, number>;
  for (const m of MACHINE_DEFS) {
    map[m.id] = 0;
  }
  return map;
}

export function getMachineDef(id: MachineId): MachineDef {
  return MACHINE_DEFS.find((m) => m.id === id) ?? MACHINE_DEFS[0];
}

export function getMachineCost(id: MachineId, currentLevel: number): number {
  const def = getMachineDef(id);
  if (currentLevel >= def.maxLevel) return Infinity;
  const raw = def.baseCost * Math.pow(def.costScale, currentLevel);
  return Math.round(raw * 2) / 2;
}

export function computePowerSnapshot(
  machines: Partial<Record<MachineId, number>>,
  bonusWatts: number,
  efficiencyDiscount: number, // 0..0.45
  crankBoostTimer: number,
  overdriveTimer: number,
  overdriveCooldown: number,
  hasOverchargeSurplusBonus: boolean,
): PowerSnapshot {
  const lv = (id: MachineId) => machines[id] ?? 0;

  let generatedWatts = 25 + bonusWatts; // free starter Hand Dynamo = 25W
  let rawDemand = 0;

  for (const def of MACHINE_DEFS) {
    const level = lv(def.id);
    if (level <= 0) continue;
    if (def.wattsGenerated > 0) generatedWatts += def.wattsGenerated * level;
    if (def.wattsDraw > 0) rawDemand += def.wattsDraw * level;
  }

  if (crankBoostTimer > 0) generatedWatts += 50;

  const demandWatts = Math.round(rawDemand * (1 - Math.min(0.45, efficiencyDiscount)));
  const isBrownout = demandWatts > generatedWatts;

  let efficiency = 1.0;
  if (demandWatts > 0 && isBrownout) {
    efficiency = Math.max(0.28, generatedWatts / demandWatts);
  } else if (hasOverchargeSurplusBonus && generatedWatts > demandWatts + 20) {
    efficiency = Math.min(1.35, 1 + (generatedWatts - demandWatts) / 400);
  }

  if (overdriveTimer > 0) {
    efficiency *= 1.85;
  }

  return {
    generatedWatts: Math.round(generatedWatts),
    demandWatts,
    efficiency,
    isBrownout,
    crankBoostTimer,
    overdriveTimer,
    overdriveCooldown,
    overdriveUnlocked: lv('overdrive_cap') > 0,
  };
}
