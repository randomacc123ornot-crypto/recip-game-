export type SkillBranch =
  | 'root'
  | 'harvest'
  | 'conveyors'
  | 'altar'
  | 'fortune'
  | 'electricity'
  | 'helpers';

export type SkillId =
  | 'guild_initiate'
  // Harvest & Capacity (West — 10 nodes)
  | 'firm_grip'
  | 'pocket_expand'
  | 'swift_reach'
  | 'mountain_stride'
  | 'nimble_fingers'
  | 'deep_satchel'
  | 'magnet_gloves'
  | 'pack_mule'
  | 'wind_sweep'
  | 'vortex_harvest'
  // Conveyors & Factory (North-West — 9 nodes)
  | 'belt_blueprint'
  | 'belt_speed'
  | 'intake_rate'
  | 'express_permit'
  | 'bale_mastery'
  | 'arch_optics'
  | 'vacuum_tuning'
  | 'golden_radar'
  | 'factory_titan'
  // Scanning Machines & Altar (North-East — 9 nodes)
  | 'steady_eye'
  | 'rapid_stamp'
  | 'calibrated_lens'
  | 'quick_rune'
  | 'auto_attune'
  | 'crit_window'
  | 'resonance_chain'
  | 'turbo_thermal'
  | 'prism_beam'
  // Fortune & Economy (East — 9 nodes)
  | 'sharp_appraisal'
  | 'coupon_sense'
  | 'merchant_eye'
  | 'gold_sense'
  | 'heavy_ledger'
  | 'gilded_seal'
  | 'ticket_value'
  | 'guild_contract'
  | 'vault_interest'
  // Electricity & Grid (South-West — 7 nodes)
  | 'spark_basics'
  | 'dynamo_output'
  | 'grid_efficiency'
  | 'crank_torque'
  | 'watt_surge'
  | 'excess_voltage'
  | 'infinite_coil'
  // Helpers & Fleet (South-East — 8 nodes)
  | 'recruit_picker'
  | 'recruit_runner'
  | 'recruit_scanner'
  | 'bot_boots'
  | 'bot_packs'
  | 'drone_license'
  | 'auto_dispatch'
  | 'archmage_surge';

export interface SkillNodeDef {
  id: SkillId;
  name: string;
  shortDesc: string;
  branch: SkillBranch;
  x: number; // logical coords in 2400 x 1520 fog-of-war canvas (center = 1200, 760)
  y: number;
  requires: SkillId[];
  baseCost: number;
  costScale: number;
  maxLevel: number;
  isCapstone?: boolean;
}

export interface ComputedSkillBonuses {
  // Harvest
  carryBonus: number;
  grabReachBonus: number;
  grabSpeedMult: number;
  walkSpeedMult: number;
  jumpBonus: number;
  hasWindSweep: boolean;
  hasVortexHarvest: boolean;
  // Conveyors & Machines
  hasConveyorBlueprint: boolean;
  beltSpeedMult: number;
  intakeBonusPerSec: number;
  balerBonusMult: number;
  archBonusMult: number;
  floorVacMult: number;
  goldenTicketChance: number;
  // Altar & Scanning
  sweetSpotHalfBonus: number;
  critHalfBonus: number;
  perfectBonusMult: number;
  autoScanSpeedMult: number;
  hasAutoScan: boolean;
  hasRapidBurst: boolean;
  maxComboBonus: number;
  scanPayoutMult: number;
  turboScanSpeedMult: number;
  // Fortune
  valueMult: number;
  vipChanceBonus: number;
  tierShiftBonus: number;
  hardwareMult: number;
  vipValueMult: number;
  goldenTicketValueMult: number;
  // Electricity
  bonusWatts: number;
  gridEfficiencyDiscount: number;
  crankDurationBonus: number;
  hasExcessVoltageBonus: boolean;
  // Helpers
  botSpeedMult: number;
  botCarryBonus: number;
  pickerUnlocked: boolean;
  runnerUnlocked: boolean;
  scannerUnlocked: boolean;
  droneUnlocked: boolean;
}

export const SKILL_CANVAS_W = 2400;
export const SKILL_CANVAS_H = 1520;

export const SKILL_BRANCH_META: Record<
  SkillBranch,
  { label: string; color: string; stroke: string; bgTint: string; focusX: number; focusY: number }
> = {
  root: {
    label: 'Core',
    color: '#fde68a',
    stroke: '#f59e0b',
    bgTint: 'rgba(245,158,11,0.16)',
    focusX: 1200,
    focusY: 760,
  },
  harvest: {
    label: 'Harvest',
    color: '#7dd3fc',
    stroke: '#0ea5e9',
    bgTint: 'rgba(14,165,233,0.14)',
    focusX: 470,
    focusY: 760,
  },
  conveyors: {
    label: 'Factory',
    color: '#fdba74',
    stroke: '#f97316',
    bgTint: 'rgba(249,115,22,0.16)',
    focusX: 700,
    focusY: 310,
  },
  altar: {
    label: 'Scanning',
    color: '#6ee7b7',
    stroke: '#10b981',
    bgTint: 'rgba(16,185,129,0.15)',
    focusX: 1690,
    focusY: 310,
  },
  fortune: {
    label: 'Fortune',
    color: '#fde047',
    stroke: '#eab308',
    bgTint: 'rgba(234,179,8,0.15)',
    focusX: 1930,
    focusY: 760,
  },
  electricity: {
    label: 'Power',
    color: '#e879f9',
    stroke: '#c026d3',
    bgTint: 'rgba(192,38,211,0.15)',
    focusX: 720,
    focusY: 1210,
  },
  helpers: {
    label: 'Helpers',
    color: '#c4b5fd',
    stroke: '#8b5cf6',
    bgTint: 'rgba(139,92,246,0.15)',
    focusX: 1690,
    focusY: 1210,
  },
};

export const SKILL_TREE_NODES: readonly SkillNodeDef[] = [
  // === CENTER ROOT ===
  {
    id: 'guild_initiate',
    name: 'Scroll Apprentice',
    shortDesc: 'Your starting point. Unlock adjacent skills to reveal deeper branches!',
    branch: 'root',
    x: 1200,
    y: 760,
    requires: [],
    baseCost: 0,
    costScale: 1,
    maxLevel: 1,
  },

  // === WEST: HARVEST & CAPACITY (10 nodes) ===
  {
    id: 'firm_grip',
    name: 'Firm Grip',
    shortDesc: '+4 carry capacity per rank.',
    branch: 'harvest',
    x: 910,
    y: 760,
    requires: ['guild_initiate'],
    baseCost: 2.5,
    costScale: 1.85,
    maxLevel: 6,
  },
  {
    id: 'pocket_expand',
    name: 'Deep Pockets',
    shortDesc: '+8 carry capacity per rank.',
    branch: 'harvest',
    x: 690,
    y: 760,
    requires: ['firm_grip'],
    baseCost: 12,
    costScale: 1.95,
    maxLevel: 5,
  },
  {
    id: 'swift_reach',
    name: 'Long Reach',
    shortDesc: '+1.2m grab distance on the mountain.',
    branch: 'harvest',
    x: 690,
    y: 620,
    requires: ['firm_grip'],
    baseCost: 9,
    costScale: 1.9,
    maxLevel: 5,
  },
  {
    id: 'mountain_stride',
    name: 'Mountain Stride',
    shortDesc: '+12% move speed & jump power per rank.',
    branch: 'harvest',
    x: 690,
    y: 900,
    requires: ['firm_grip'],
    baseCost: 10,
    costScale: 1.9,
    maxLevel: 5,
  },
  {
    id: 'nimble_fingers',
    name: 'Nimble Fingers',
    shortDesc: '+20% grab pickup speed per rank.',
    branch: 'harvest',
    x: 470,
    y: 620,
    requires: ['swift_reach'],
    baseCost: 24,
    costScale: 2.0,
    maxLevel: 5,
  },
  {
    id: 'deep_satchel',
    name: 'Woven Satchel',
    shortDesc: '+16 max scroll capacity per rank.',
    branch: 'harvest',
    x: 470,
    y: 760,
    requires: ['pocket_expand'],
    baseCost: 35,
    costScale: 2.05,
    maxLevel: 5,
  },
  {
    id: 'magnet_gloves',
    name: 'Magnet Gloves',
    shortDesc: '+2.0m huge grab distance per rank.',
    branch: 'harvest',
    x: 470,
    y: 900,
    requires: ['mountain_stride'],
    baseCost: 38,
    costScale: 2.05,
    maxLevel: 3,
  },
  {
    id: 'pack_mule',
    name: 'Vault Backpack',
    shortDesc: '+40 massive scroll carry capacity per rank!',
    branch: 'harvest',
    x: 255,
    y: 760,
    requires: ['deep_satchel'],
    baseCost: 120,
    costScale: 2.25,
    maxLevel: 4,
  },
  {
    id: 'wind_sweep',
    name: 'Gale Sweep',
    shortDesc: 'Unlocks [F] wind gust pulling nearby scrolls straight to your hands.',
    branch: 'harvest',
    x: 255,
    y: 620,
    requires: ['nimble_fingers'],
    baseCost: 95,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'vortex_harvest',
    name: 'Storm Harvest',
    shortDesc: 'Capstone: Supercharges [F] Gale Sweep range & adds +50 carry capacity.',
    branch: 'harvest',
    x: 95,
    y: 690,
    requires: ['wind_sweep', 'pack_mule'],
    baseCost: 420,
    costScale: 1,
    maxLevel: 1,
    isCapstone: true,
  },

  // === NORTH-WEST: FACTORY & CONVEYORS (9 nodes) ===
  {
    id: 'belt_blueprint',
    name: 'Conveyor Charter',
    shortDesc: 'Unlocks free blueprint + boosts Machine Shop belts (+10% speed).',
    branch: 'conveyors',
    x: 970,
    y: 530,
    requires: ['guild_initiate'],
    baseCost: 4,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'belt_speed',
    name: 'Roller Bearings',
    shortDesc: '+22% faster belt travel speed per rank.',
    branch: 'conveyors',
    x: 760,
    y: 440,
    requires: ['belt_blueprint'],
    baseCost: 16,
    costScale: 1.9,
    maxLevel: 5,
  },
  {
    id: 'intake_rate',
    name: 'Chute Hydraulics',
    shortDesc: '+0.45 scrolls/sec pulled automatically onto your belts.',
    branch: 'conveyors',
    x: 950,
    y: 350,
    requires: ['belt_blueprint'],
    baseCost: 22,
    costScale: 1.95,
    maxLevel: 5,
  },
  {
    id: 'bale_mastery',
    name: 'Golden Straps',
    shortDesc: '+35% extra value on compressed Scroll Baler bundles per rank.',
    branch: 'conveyors',
    x: 540,
    y: 440,
    requires: ['belt_speed'],
    baseCost: 48,
    costScale: 2.05,
    maxLevel: 4,
  },
  {
    id: 'express_permit',
    name: 'Express Timing',
    shortDesc: '+35% throughput speed on Line 1 & Line 2 per rank.',
    branch: 'conveyors',
    x: 740,
    y: 280,
    requires: ['belt_speed', 'intake_rate'],
    baseCost: 65,
    costScale: 2.1,
    maxLevel: 3,
  },
  {
    id: 'arch_optics',
    name: 'Arch Prism',
    shortDesc: '+25% payout on scrolls auto-scanned by the Optical Arch.',
    branch: 'conveyors',
    x: 520,
    y: 280,
    requires: ['bale_mastery'],
    baseCost: 90,
    costScale: 2.1,
    maxLevel: 3,
  },
  {
    id: 'vacuum_tuning',
    name: 'Cyclone Intake',
    shortDesc: 'Boosts Floor Sweeper Vac speed & suction power by +40%/lv.',
    branch: 'conveyors',
    x: 920,
    y: 185,
    requires: ['intake_rate'],
    baseCost: 110,
    costScale: 2.1,
    maxLevel: 3,
  },
  {
    id: 'golden_radar',
    name: 'Ticket Magnet',
    shortDesc: 'Doubles rare Golden Ticket discovery odds across piles & belts!',
    branch: 'conveyors',
    x: 710,
    y: 130,
    requires: ['express_permit'],
    baseCost: 185,
    costScale: 2.2,
    maxLevel: 3,
  },
  {
    id: 'factory_titan',
    name: 'Automation Titan',
    shortDesc: 'Capstone: +60% belt speed, +1.5/s auto-pull, +50% bale value.',
    branch: 'conveyors',
    x: 495,
    y: 120,
    requires: ['arch_optics', 'golden_radar'],
    baseCost: 680,
    costScale: 1,
    maxLevel: 1,
    isCapstone: true,
  },

  // === NORTH-EAST: SCANNING MACHINES & ALTAR (9 nodes) ===
  {
    id: 'steady_eye',
    name: 'Steady Eye',
    shortDesc: 'Widens the green Perfect scan zone on the barcode deck.',
    branch: 'altar',
    x: 1430,
    y: 530,
    requires: ['guild_initiate'],
    baseCost: 3.5,
    costScale: 1.9,
    maxLevel: 4,
  },
  {
    id: 'rapid_stamp',
    name: 'Rapid Stamp',
    shortDesc: 'Unlocks Rapid Burst scanning button on the altar desk!',
    branch: 'altar',
    x: 1450,
    y: 350,
    requires: ['steady_eye'],
    baseCost: 18,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'calibrated_lens',
    name: 'Focused Lens',
    shortDesc: '+15% bonus gold on Perfect scans per rank.',
    branch: 'altar',
    x: 1640,
    y: 440,
    requires: ['steady_eye'],
    baseCost: 20,
    costScale: 1.95,
    maxLevel: 5,
  },
  {
    id: 'quick_rune',
    name: 'Swift Beam',
    shortDesc: '+25% faster scanning rhythm & auto-scan cadence.',
    branch: 'altar',
    x: 1860,
    y: 440,
    requires: ['calibrated_lens'],
    baseCost: 45,
    costScale: 2.0,
    maxLevel: 5,
  },
  {
    id: 'auto_attune',
    name: 'Auto-Scanner',
    shortDesc: 'Unlocks hands-free Auto-Scan toggle right at the Scan Altar.',
    branch: 'altar',
    x: 1660,
    y: 280,
    requires: ['rapid_stamp', 'calibrated_lens'],
    baseCost: 58,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'crit_window',
    name: 'Critical Optics',
    shortDesc: 'Widens the electric-cyan Critical (+150%!) center scan zone.',
    branch: 'altar',
    x: 1480,
    y: 185,
    requires: ['rapid_stamp'],
    baseCost: 85,
    costScale: 2.1,
    maxLevel: 3,
  },
  {
    id: 'resonance_chain',
    name: 'Streak Capacitor',
    shortDesc: '+3 max combo multiplier cap per rank.',
    branch: 'altar',
    x: 1880,
    y: 280,
    requires: ['quick_rune'],
    baseCost: 92,
    costScale: 2.1,
    maxLevel: 4,
  },
  {
    id: 'turbo_thermal',
    name: 'Thermal Overclock',
    shortDesc: '+35% faster Thermal Turbo-Scan machine speed per rank.',
    branch: 'altar',
    x: 1690,
    y: 130,
    requires: ['auto_attune', 'crit_window'],
    baseCost: 195,
    costScale: 2.2,
    maxLevel: 3,
  },
  {
    id: 'prism_beam',
    name: 'Prism Laser',
    shortDesc: 'Capstone: +45% payout on ALL scanned scrolls across the vault.',
    branch: 'altar',
    x: 1905,
    y: 120,
    requires: ['resonance_chain', 'turbo_thermal'],
    baseCost: 650,
    costScale: 1,
    maxLevel: 1,
    isCapstone: true,
  },

  // === EAST: FORTUNE & ECONOMY (9 nodes) ===
  {
    id: 'sharp_appraisal',
    name: 'Appraisal',
    shortDesc: '+12% base scroll payout per rank.',
    branch: 'fortune',
    x: 1490,
    y: 760,
    requires: ['guild_initiate'],
    baseCost: 3.5,
    costScale: 1.9,
    maxLevel: 6,
  },
  {
    id: 'coupon_sense',
    name: 'Coupon Craft',
    shortDesc: '+15% payout multiplier on every tier per rank.',
    branch: 'fortune',
    x: 1710,
    y: 760,
    requires: ['sharp_appraisal'],
    baseCost: 19,
    costScale: 2.0,
    maxLevel: 5,
  },
  {
    id: 'merchant_eye',
    name: 'Rare Eye',
    shortDesc: 'Shifts mountain drops toward Grocery & Bulk receipts.',
    branch: 'fortune',
    x: 1710,
    y: 620,
    requires: ['sharp_appraisal'],
    baseCost: 16,
    costScale: 1.95,
    maxLevel: 5,
  },
  {
    id: 'gold_sense',
    name: 'Gold Sense',
    shortDesc: '+2.5% higher VIP Gold scroll chance per rank.',
    branch: 'fortune',
    x: 1710,
    y: 900,
    requires: ['sharp_appraisal'],
    baseCost: 22,
    costScale: 2.0,
    maxLevel: 5,
  },
  {
    id: 'heavy_ledger',
    name: 'Heavy Ledger',
    shortDesc: '+28% payout for Bulk / Hardware receipts per rank.',
    branch: 'fortune',
    x: 1930,
    y: 620,
    requires: ['merchant_eye'],
    baseCost: 52,
    costScale: 2.05,
    maxLevel: 4,
  },
  {
    id: 'gilded_seal',
    name: 'Gilded Seal',
    shortDesc: '+32% payout for VIP Gold scrolls per rank.',
    branch: 'fortune',
    x: 1930,
    y: 900,
    requires: ['gold_sense'],
    baseCost: 68,
    costScale: 2.1,
    maxLevel: 4,
  },
  {
    id: 'ticket_value',
    name: 'Ticket Bounty',
    shortDesc: '+50% bigger jackpot payout on every Golden Ticket found!',
    branch: 'fortune',
    x: 1930,
    y: 760,
    requires: ['coupon_sense'],
    baseCost: 95,
    costScale: 2.15,
    maxLevel: 4,
  },
  {
    id: 'guild_contract',
    name: 'Guild Contracts',
    shortDesc: '+25% global gold multiplier per rank.',
    branch: 'fortune',
    x: 2145,
    y: 760,
    requires: ['ticket_value'],
    baseCost: 220,
    costScale: 2.3,
    maxLevel: 3,
  },
  {
    id: 'vault_interest',
    name: 'Vault Dividend',
    shortDesc: 'Capstone: Doubles all scroll & Golden Ticket payouts permanently!',
    branch: 'fortune',
    x: 2305,
    y: 760,
    requires: ['heavy_ledger', 'gilded_seal', 'guild_contract'],
    baseCost: 850,
    costScale: 1,
    maxLevel: 1,
    isCapstone: true,
  },

  // === SOUTH-WEST: ELECTRICITY & POWER GRID (7 nodes) ===
  {
    id: 'spark_basics',
    name: 'Copper Wiring',
    shortDesc: '+15W free baseline electricity per rank.',
    branch: 'electricity',
    x: 970,
    y: 990,
    requires: ['guild_initiate'],
    baseCost: 5,
    costScale: 1.9,
    maxLevel: 4,
  },
  {
    id: 'dynamo_output',
    name: 'Dynamo Coils',
    shortDesc: '+35W permanent power output per rank.',
    branch: 'electricity',
    x: 780,
    y: 1110,
    requires: ['spark_basics'],
    baseCost: 18,
    costScale: 1.95,
    maxLevel: 5,
  },
  {
    id: 'grid_efficiency',
    name: 'Insulation',
    shortDesc: '-8% electricity draw on ALL machines per rank (up to -40%).',
    branch: 'electricity',
    x: 980,
    y: 1180,
    requires: ['spark_basics'],
    baseCost: 28,
    costScale: 2.0,
    maxLevel: 5,
  },
  {
    id: 'crank_torque',
    name: 'Flywheel Crank',
    shortDesc: '+6s longer Power Dynamo [E] surge duration per rank.',
    branch: 'electricity',
    x: 570,
    y: 1110,
    requires: ['dynamo_output'],
    baseCost: 42,
    costScale: 2.0,
    maxLevel: 4,
  },
  {
    id: 'watt_surge',
    name: 'High Voltage',
    shortDesc: '+90W massive power capacity per rank.',
    branch: 'electricity',
    x: 780,
    y: 1290,
    requires: ['dynamo_output', 'grid_efficiency'],
    baseCost: 88,
    costScale: 2.15,
    maxLevel: 4,
  },
  {
    id: 'excess_voltage',
    name: 'Overcharge Grid',
    shortDesc: 'Surplus unused Watts speed up ALL belts & machines up to 1.35x!',
    branch: 'electricity',
    x: 570,
    y: 1290,
    requires: ['crank_torque'],
    baseCost: 135,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'infinite_coil',
    name: 'Arc Singularity',
    shortDesc: 'Capstone: +350W free clean electricity forever!',
    branch: 'electricity',
    x: 760,
    y: 1435,
    requires: ['watt_surge', 'excess_voltage'],
    baseCost: 580,
    costScale: 1,
    maxLevel: 1,
    isCapstone: true,
  },

  // === SOUTH-EAST: HELPERS & FLEET (8 nodes) ===
  {
    id: 'recruit_picker',
    name: 'Picker License',
    shortDesc: 'Unlocks hiring Picker Bots to haul scrolls from the mountain.',
    branch: 'helpers',
    x: 1430,
    y: 990,
    requires: ['guild_initiate'],
    baseCost: 8,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'recruit_runner',
    name: 'Hauler License',
    shortDesc: 'Unlocks hiring heavy Runner Bots to sweep & haul big loads.',
    branch: 'helpers',
    x: 1410,
    y: 1180,
    requires: ['recruit_picker'],
    baseCost: 26,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'recruit_scanner',
    name: 'Clerk License',
    shortDesc: 'Unlocks hiring Scanner Bots to auto-scan the altar tray.',
    branch: 'helpers',
    x: 1620,
    y: 1110,
    requires: ['recruit_picker'],
    baseCost: 34,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'bot_boots',
    name: 'Swift Servos',
    shortDesc: '+20% movement & work speed for every helper bot.',
    branch: 'helpers',
    x: 1410,
    y: 1320,
    requires: ['recruit_runner'],
    baseCost: 48,
    costScale: 2.0,
    maxLevel: 5,
  },
  {
    id: 'bot_packs',
    name: 'Wide Packs',
    shortDesc: '+5 carry capacity for every Picker & Runner bot.',
    branch: 'helpers',
    x: 1640,
    y: 1290,
    requires: ['recruit_scanner'],
    baseCost: 54,
    costScale: 2.0,
    maxLevel: 4,
  },
  {
    id: 'drone_license',
    name: 'Drone Permit',
    shortDesc: 'Unlocks flying Magnet Drones orbiting the 24m mountain!',
    branch: 'helpers',
    x: 1840,
    y: 1110,
    requires: ['recruit_scanner'],
    baseCost: 110,
    costScale: 1,
    maxLevel: 1,
  },
  {
    id: 'auto_dispatch',
    name: 'Swarm Tuning',
    shortDesc: '+35% faster helper bot cycle speed per rank.',
    branch: 'helpers',
    x: 1840,
    y: 1290,
    requires: ['drone_license', 'bot_packs'],
    baseCost: 165,
    costScale: 2.15,
    maxLevel: 3,
  },
  {
    id: 'archmage_surge',
    name: 'Grand Curator',
    shortDesc: 'Capstone: +50% value, +25 carry, +40% bot & belt speed!',
    branch: 'helpers',
    x: 1630,
    y: 1435,
    requires: ['bot_boots', 'auto_dispatch'],
    baseCost: 720,
    costScale: 1,
    maxLevel: 1,
    isCapstone: true,
  },
];

export function createDefaultSkills(): Record<SkillId, number> {
  const map = {} as Record<SkillId, number>;
  for (const n of SKILL_TREE_NODES) {
    map[n.id] = n.id === 'guild_initiate' ? 1 : 0;
  }
  return map;
}

export function getSkillDef(id: SkillId): SkillNodeDef {
  return SKILL_TREE_NODES.find((n) => n.id === id) ?? SKILL_TREE_NODES[0];
}

export function getSkillCost(id: SkillId, currentLevel: number): number {
  const def = getSkillDef(id);
  if (currentLevel >= def.maxLevel) return Infinity;
  const raw = def.baseCost * Math.pow(def.costScale, currentLevel);
  return Math.round(raw * 4) / 4;
}

export function isSkillUnlocked(id: SkillId, levels: Partial<Record<SkillId, number>>): boolean {
  const def = getSkillDef(id);
  if (def.requires.length === 0) return true;
  return def.requires.every((req) => (levels[req] ?? 0) > 0);
}

/**
 * Fog-of-war progressive visibility:
 * A node is visible ONLY if it is the root, already owned, OR ALL its prerequisites are owned!
 * This lets players discover the huge 52-node tree organically outward as they unlock upgrades.
 */
export function isSkillVisible(id: SkillId, levels: Partial<Record<SkillId, number>>): boolean {
  const def = getSkillDef(id);
  if (def.id === 'guild_initiate') return true;
  if ((levels[id] ?? 0) > 0) return true;
  return def.requires.some((req) => (levels[req] ?? 0) > 0);
}

export function computeSkillBonuses(
  levels: Partial<Record<SkillId, number>> | undefined,
): ComputedSkillBonuses {
  const lv = (id: SkillId) => levels?.[id] ?? (id === 'guild_initiate' ? 1 : 0);
  const curator = lv('archmage_surge') > 0;
  const titan = lv('factory_titan') > 0;
  const vortex = lv('vortex_harvest') > 0;
  const dividend = lv('vault_interest') > 0;
  const prism = lv('prism_beam') > 0;

  return {
    // Harvest
    carryBonus:
      lv('firm_grip') * 4 +
      lv('pocket_expand') * 8 +
      lv('deep_satchel') * 16 +
      lv('pack_mule') * 40 +
      (vortex ? 50 : 0) +
      (curator ? 25 : 0),
    grabReachBonus: lv('swift_reach') * 1.2 + lv('magnet_gloves') * 2.0,
    grabSpeedMult: 1 + lv('nimble_fingers') * 0.2,
    walkSpeedMult: 1 + lv('mountain_stride') * 0.12,
    jumpBonus: lv('mountain_stride') * 0.65,
    hasWindSweep: lv('wind_sweep') > 0,
    hasVortexHarvest: vortex,

    // Conveyors & Machines
    hasConveyorBlueprint: lv('belt_blueprint') > 0,
    beltSpeedMult:
      (lv('belt_blueprint') > 0 ? 1.1 : 1) *
      (1 + lv('belt_speed') * 0.22 + lv('express_permit') * 0.35 + (titan ? 0.6 : 0) + (curator ? 0.4 : 0)),
    intakeBonusPerSec: lv('intake_rate') * 0.45 + (titan ? 1.5 : 0),
    balerBonusMult: 1 + lv('bale_mastery') * 0.35 + (titan ? 0.5 : 0),
    archBonusMult: 1 + lv('arch_optics') * 0.25,
    floorVacMult: 1 + lv('vacuum_tuning') * 0.4,
    goldenTicketChance: 0.0025 + lv('golden_radar') * 0.0035,

    // Altar & Scanning
    sweetSpotHalfBonus: lv('steady_eye') * 0.028,
    critHalfBonus: lv('crit_window') * 0.018,
    perfectBonusMult: 1.25 + lv('calibrated_lens') * 0.15,
    autoScanSpeedMult: 1 + lv('quick_rune') * 0.25,
    hasAutoScan: lv('auto_attune') > 0,
    hasRapidBurst: lv('rapid_stamp') > 0,
    maxComboBonus: lv('resonance_chain') * 3,
    scanPayoutMult: prism ? 1.45 : 1,
    turboScanSpeedMult: 1 + lv('turbo_thermal') * 0.35,

    // Fortune
    valueMult:
      (1 + lv('sharp_appraisal') * 0.12) *
      (1 + lv('coupon_sense') * 0.15) *
      (1 + lv('guild_contract') * 0.25) *
      (curator ? 1.5 : 1) *
      (dividend ? 2.0 : 1),
    vipChanceBonus: lv('gold_sense') * 0.025,
    tierShiftBonus: lv('merchant_eye') * 0.03,
    hardwareMult: 1 + lv('heavy_ledger') * 0.28,
    vipValueMult: 1 + lv('gilded_seal') * 0.32,
    goldenTicketValueMult: (1 + lv('ticket_value') * 0.5) * (dividend ? 2.0 : 1),

    // Electricity
    bonusWatts:
      lv('spark_basics') * 15 +
      lv('dynamo_output') * 35 +
      lv('watt_surge') * 90 +
      (lv('infinite_coil') > 0 ? 350 : 0),
    gridEfficiencyDiscount: Math.min(0.4, lv('grid_efficiency') * 0.08),
    crankDurationBonus: lv('crank_torque') * 6,
    hasExcessVoltageBonus: lv('excess_voltage') > 0,

    // Helpers
    botSpeedMult:
      (1 + lv('bot_boots') * 0.2) *
      (1 + lv('auto_dispatch') * 0.35) *
      (curator ? 1.4 : 1),
    botCarryBonus: lv('bot_packs') * 5,
    pickerUnlocked: lv('recruit_picker') > 0,
    runnerUnlocked: lv('recruit_runner') > 0,
    scannerUnlocked: lv('recruit_scanner') > 0,
    droneUnlocked: lv('drone_license') > 0,
  };
}
