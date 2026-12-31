export type GamePhase = 'title' | 'playing' | 'paused';

export type ReceiptTier = 'standard' | 'grocery' | 'hardware' | 'vip_gold';

export type UpgradeId =
  | 'carry_capacity'
  | 'grab_speed'
  | 'scan_speed'
  | 'receipt_value'
  | 'walk_speed'
  | 'magnet_reach'
  | 'shredder_power'
  | 'vip_radar'
  | 'jump_boost';

export type MachineId =
  | 'steam_dynamo'
  | 'arc_turbine'
  | 'rune_reactor'
  | 'overdrive_cap'
  | 'conveyor_belt_1'
  | 'conveyor_belt_2'
  | 'belt_motor'
  | 'vacuum_intake'
  | 'floor_vac'
  | 'detector_arch'
  | 'scroll_baler'
  | 'turbo_scanner'
  | 'ticket_radar';

export type BotKind = 'picker' | 'scanner' | 'runner' | 'shredder' | 'drone';

export type BotOrder =
  | 'gather'
  | 'vip_hunt'
  | 'follow'
  | 'scan_tray'
  | 'fast_scan'
  | 'haul_tray'
  | 'sweep_floor'
  | 'shred_pile'
  | 'shred_floor'
  | 'orbit_hands'
  | 'orbit_tray'
  | 'idle';

export type GearId =
  | 'leaf_blower'
  | 'golden_scanner'
  | 'neon_watch'
  | 'pro_gloves'
  | 'factory_jukebox'
  | 'vip_chute';

export type BoostId = 'coffee' | 'lucky_spray' | 'frenzy_siren' | 'mystery_crate';

export type StationKind =
  | 'shredder'
  | 'hoop'
  | 'airdrop'
  | 'vending'
  | 'bell'
  | 'duck'
  | 'kiosk'
  | 'boombox'
  | 'bounce_pad';

export interface BotOrderOption {
  id: BotOrder;
  label: string;
  shortDesc: string;
}

export interface BotDef {
  kind: BotKind;
  name: string;
  shortDesc: string;
  baseCost: number;
  costScale: number;
  maxCount: number;
  accent: string;
  bodyHex: number;
  defaultOrder: BotOrder;
  orders: readonly BotOrderOption[];
}

export interface GearDef {
  id: GearId;
  name: string;
  shortDesc: string;
  cost: number;
  accent: string;
}

export interface BoostDef {
  id: BoostId;
  name: string;
  shortDesc: string;
  cost: number;
  durationSec: number;
  accent: string;
}

export interface GoalDef {
  id: string;
  title: string;
  target: number;
  reward: number;
  metric:
    | 'scanned'
    | 'shredded'
    | 'baskets'
    | 'airdrops'
    | 'summit'
    | 'bots'
    | 'combo'
    | 'ducks'
    | 'gear'
    | 'lifetimeCash';
}

export interface OwnedBot {
  id: number;
  kind: BotKind;
  name: string;
  order: BotOrder;
  carriedCount: number;
  carryCap: number;
  stateLabel: string;
}

export interface ReceiptTierDef {
  tier: ReceiptTier;
  name: string;
  baseValue: number;
  weight: number;
  paperColor: string;
  accentColor: string;
  spawnChance: number;
}

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  shortDesc: string;
  baseCost: number;
  costScale: number;
  maxLevel: number;
  accent: string;
}

export interface ComputedStats {
  carryCapacity: number;
  grabRatePerSec: number;
  scanRatePerSec: number;
  valueMultiplier: number;
  walkSpeed: number;
  grabReach: number;
  shredMultiplier: number;
  vipChanceBonus: number;
  jumpVelocity: number;
}

export interface SavedBot {
  kind: BotKind;
  order: BotOrder;
}

export interface GameSettings {
  mouseSensitivity: number; // 0.4 - 2.5
  fov: number; // 55 - 90
  invertY: boolean;
  graphicsQuality: 'high' | 'low';
  autoScanDefault: boolean;
}

export type PowerNodeKind = 'generator' | 'pole' | 'arc_gen' | 'reactor';

export interface PlacedPowerNode {
  id: number;
  kind: PowerNodeKind;
  x: number;
  z: number;
  wattsOutput: number;
  range: number;
}

export interface PowerCableLink {
  id: number;
  from: string; // 'n:<id>' | 'conveyor' | 'altar'
  to: string;   // 'n:<id>' | 'conveyor' | 'altar'
  lengthM: number;
}

export interface SaveData {
  version: 6;
  cash: number;
  lifetimeCash: number;
  totalScanned: number;
  totalShredded: number;
  totalBaskets: number;
  bestBasketStreak: number;
  totalAirdrops: number;
  ducksBooped: number;
  summitReached: number;
  bestCombo: number;
  goldenTicketsFound: number;
  kittyEventSeen: boolean;
  kittyUnlocked: boolean;
  conveyorCm: number;
  placedNodes: PlacedPowerNode[];
  cableLinks: PowerCableLink[];
  cableMetersStock: number;
  completedGoals: string[];
  pileRemaining: number;
  upgrades: Record<UpgradeId, number>;
  skills: Record<string, number>;
  machines: Record<MachineId, number>;
  gear: Record<GearId, boolean>;
  bots: SavedBot[];
  settings: GameSettings;
  muted: boolean;
  musicMuted: boolean;
}

export interface ActiveScanState {
  active: boolean;
  source: 'hands' | 'tray';
  tier: ReceiptTier;
  tierName: string;
  baseValue: number;
  barcodeDigits: string;
  laserPos: number;
  sweetMin: number;
  sweetMax: number;
  critMin: number;
  critMax: number;
  lastResult: 'none' | 'crit' | 'perfect' | 'good';
  lastPayout: number;
  remaining: number;
  autoScan: boolean;
  autoScanUnlocked: boolean;
  rapidBurstUnlocked: boolean;
}

export interface ActiveBoostTimers {
  coffee: number;
  lucky_spray: number;
  frenzy_siren: number;
}

export interface ActiveGoalSnapshot {
  id: string;
  title: string;
  current: number;
  target: number;
  reward: number;
}

export interface PowerSnapshot {
  generatedWatts: number;
  demandWatts: number;
  efficiency: number; // 0.28..1.85
  isBrownout: boolean;
  crankBoostTimer: number;
  overdriveTimer: number;
  overdriveCooldown: number;
  overdriveUnlocked: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  cash: number;
  lifetimeCash: number;
  cashPerSec: number;
  totalScanned: number;
  totalShredded: number;
  totalBaskets: number;
  basketStreak: number;
  receiptsHeld: number;
  heldTiers: ReceiptTier[];
  receiptCapacity: number;
  receiptValue: number;
  trayCount: number;
  trayCapacity: number;
  handsFull: boolean;
  scanCombo: number;
  nearPile: boolean;
  nearHopper: boolean;
  nearConveyor: boolean;
  nearGenerator: boolean;
  nearShopStand: boolean;
  atScanner: boolean;
  carrySlowMult: number; // Always 1.0 (carrying never slows movement)
  shopBotMessage: string | null;
  shopErrorText: string | null;
  shopErrorSeq: number;
  kittyRevealed: boolean;
  kittyUnlocked: boolean;
  showKittyReveal: boolean;
  kittyCutscenePhase: 'none' | 'alarm' | 'blackout' | 'reveal';
  kittyScreenPos: { x: number; y: number; visible: boolean } | null;
  nearStation: StationKind | null;
  nearStationLabel: string | null;
  nearStationCost: number | null;
  airdropCooldown: number;
  duckReady: boolean;
  isScanning: boolean;
  activeScan: ActiveScanState;
  pileRemaining: number;
  pileTotal: number;
  playerHeight: number;
  targetedReceiptTier: ReceiptTier | null;
  targetedReceiptName: string | null;
  targetedReceiptPrice: number | null;
  targetedReceiptScreenPos: { x: number; y: number; visible: boolean } | null;
  showKeepPrompt: boolean;
  placementKind: PowerNodeKind | null;
  cableMode: boolean;
  cableStartLabel: string | null;
  cableMetersStock: number;
  placedNodeCount: number;
  cableLinkCount: number;
  conveyorPowered: boolean;
  altarPowered: boolean;
  lastPickedTier: ReceiptTier | null;
  lastPickedSeq: number;
  toastText: string | null;
  toastSeq: number;
  toastAccent: 'emerald' | 'amber' | 'sky' | 'rose';
  upgrades: Record<UpgradeId, number>;
  skills: Record<string, number>;
  machines: Record<MachineId, number>;
  power: PowerSnapshot;
  hasWindSweep: boolean;
  radarUnlocked: boolean;
  radarCooldown: number;
  gear: Record<GearId, boolean>;
  boosts: ActiveBoostTimers;
  bots: OwnedBot[];
  totalBots: number;
  activeGoal: ActiveGoalSnapshot | null;
  completedGoalCount: number;
  totalGoalCount: number;
  goldenTicketsFound: number;
  conveyor1Active: boolean;
  conveyor2Active: boolean;
  conveyorCm: number;
  conveyorMaxCm: number;
  scannerArchActive: boolean;
  balerLevel: number;
  turboScannerLevel: number;
  settings: GameSettings;
  muted: boolean;
  musicMuted: boolean;
  stats: ComputedStats;
}
