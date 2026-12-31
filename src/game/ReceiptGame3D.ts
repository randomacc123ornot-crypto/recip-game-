import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioEngine } from './AudioEngine';
import { buildConveyorLine3D, type ConveyorItem, type ConveyorLineRig } from './ConveyorLine3D';
import { buildFactoryMachines3D, type FactoryMachinesRig } from './FactoryMachines3D';
import { buildFantasyDecor3D, type FantasyDecorRig } from './FantasyDecor3D';
import {
  buildPowerGrid3D,
  getSocketLabel,
  getSocketPos,
  nodeKey,
  type PowerGridRig,
} from './PowerGrid3D';
import { buildShopStandAndKitty3D, type ShopStandAndKittyRig } from './ShopStandAndKitty3D';
import {
  computePowerSnapshot,
  createDefaultMachines,
  getMachineCost,
  getMachineDef,
} from './machines';
import {
  BIG_PILE_POS,
  SCANNER_POS,
  buildBigReceiptPile3D,
  buildBot3D,
  buildFirstPersonHands3D,
  buildMiddleScanner3D,
  buildStoreRoom3D,
  buildTitleHuman3D,
  createReceiptLibrary,
  type BigReceiptPileRig,
  type BotRig,
  type FirstPersonHandsRig,
  type MiddleScannerRig,
  type ReceiptTextures,
  type StoreRoomRig,
  type TitleHumanRig,
} from './ReceiptWorld3D';
import {
  CABLE_ROLL_COST,
  CABLE_ROLL_METERS,
  CONVEYOR_CHUNK_CM,
  CONVEYOR_CHUNK_COST,
  CONVEYOR_MAX_CM,
  GOAL_DEFS,
  KITTY_COST,
  PILE_TOTAL,
  POWER_NODE_DEFS,
  RECEIPT_TIERS,
  STORE_DEPTH,
  STORE_WIDTH,
  TRAY_CAPACITY,
  UPGRADE_DEFS,
  calculateReceiptScanValue,
  computePushImpulse,
  computeStats,
  createDefaultGear,
  createDefaultSave,
  createDefaultSettings,
  formatMoney,
  generateBarcodeDigits,
  getActiveGoalSnapshot,
  getBoostDef,
  getBotCost,
  getBotDef,
  getDeterministicReceiptPrice,
  getGearDef,
  getPileElevationAt,
  getUpgradeCost,
  isLaserInSweetSpot,
  isValidBotOrder,
  pickReceiptTier,
  rollMysteryCrate,
  rollReceiptPrice,
  sanitizeSaveData,
} from './rules';
import {
  computeSkillBonuses,
  getSkillCost,
  getSkillDef,
  isSkillUnlocked,
  type SkillId,
} from './skillTree';
import type {
  ActiveBoostTimers,
  ActiveScanState,
  BoostId,
  BotKind,
  BotOrder,
  GamePhase,
  GameSettings,
  GearId,
  HudSnapshot,
  MachineId,
  OwnedBot,
  PowerNodeKind,
  PowerSnapshot,
  ReceiptTier,
  SaveData,
  UpgradeId,
} from './types';

const SAVE_KEY = 'receipt_rush_fp_save_v2';
const EYE_HEIGHT = 1.66;
const PLAYER_RADIUS = 0.56;
const PARTICLE_COUNT = 220;

const GRAVITY = 21.0;
const JUMP_VEL = 7.6;
const LOOSE_RECEIPT_COUNT = 220;
const MAX_LOOSE_RECEIPTS = 240;
const PALLET_HALF_W = 21.6;
const PALLET_HALF_D = 20.6;
const PALLET_DECK_Y = 0.08;

type TargetedReceipt =
  | { source: 'loose'; index: number; tier: ReceiptTier; price: number; pos: THREE.Vector3; dist: number }
  | { source: 'pile'; tier: ReceiptTier; price: number; instanceId: number; pos: THREE.Vector3; dist: number };

interface LooseReceipt {
  id: number;
  tier: ReceiptTier;
  price: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  vRotX: number;
  vRotZ: number;
  phase: number;
  mesh: THREE.Mesh;
}

interface PickupArc {
  tier: ReceiptTier;
  price: number;
  stage: 'toRightHand' | 'toLeftStack';
  t: number;
  startPos: THREE.Vector3;
  midPos: THREE.Vector3;
  mesh: THREE.Mesh;
}

interface ConveyorDropArc {
  tier: ReceiptTier;
  price: number;
  line: 0 | 1;
  startT: number;
  isGoldenTicket: boolean;
  t: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  mesh: THREE.Mesh;
}

interface FlyingReceipt {
  tier: ReceiptTier;
  stage: 'toGlass' | 'acrossLaser' | 'drop';
  t: number;
  startX: number;
  startY: number;
  startZ: number;
  value: number;
  perfect: boolean;
  scannedNumber: number;
  remainingAfter: number;
  mesh: THREE.Mesh;
}

interface LiveBot {
  id: number;
  kind: BotKind;
  name: string;
  order: BotOrder;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  carried: ReceiptTier[];
  carryCap: number;
  workTimer: number;
  state: 'toPile' | 'loading' | 'toTray' | 'toPlayer' | 'sweeping' | 'scanning' | 'idle';
  stateLabel: string;
  rig: BotRig;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface SpritePopup {
  sprite: THREE.Sprite;
  velY: number;
  life: number;
  maxLife: number;
}

const _tmpMat4 = new THREE.Matrix4();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _handPosA = new THREE.Vector3();
const _handPosB = new THREE.Vector3();

function createIdleScanState(
  autoScan: boolean,
  autoScanUnlocked: boolean,
  rapidBurstUnlocked: boolean,
): ActiveScanState {
  return {
    active: false,
    source: 'hands',
    tier: 'standard',
    tierName: 'Store Receipt',
    baseValue: 0.25,
    barcodeDigits: '0482 1991 8401',
    laserPos: 0.5,
    sweetMin: 0.36,
    sweetMax: 0.64,
    critMin: 0.45,
    critMax: 0.55,
    lastResult: 'none',
    lastPayout: 0,
    remaining: 0,
    autoScan,
    autoScanUnlocked,
    rapidBurstUnlocked,
  };
}

export class ReceiptGame3D {
  private readonly container: HTMLElement;
  private readonly onHudUpdate: (hud: HudSnapshot) => void;
  private readonly onOpenShopRequest?: () => void;
  private readonly audio: AudioEngine;
  private readonly resizeObserver: ResizeObserver;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envMapTexture: THREE.Texture;

  private readonly receiptLib: ReceiptTextures;
  private readonly storeRoom: StoreRoomRig;
  private readonly bigPile: BigReceiptPileRig;
  private readonly scanner: MiddleScannerRig;
  private readonly conveyor: ConveyorLineRig;
  private readonly factoryMachines: FactoryMachinesRig;
  private readonly powerGrid: PowerGridRig;
  private readonly shopAndKitty: ShopStandAndKittyRig;
  private readonly fantasyDecor: FantasyDecorRig;
  private readonly fpHands: FirstPersonHandsRig;
  private readonly titleHuman: TitleHumanRig;
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly maxAniso: number;
  private readonly raycaster = new THREE.Raycaster();
  private readonly centerNdc = new THREE.Vector2(0, 0);
  private readonly extraDisposables: Array<{ dispose: () => void }> = [];

  private phase: GamePhase = 'title';
  private save: SaveData;

  // First-person human state (meters)
  private px = 4.5;
  private py = 0;
  private pz = 20.5;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private onGround = true;
  private yaw = 0.28;
  private pitch = 0.08;
  private walkBobPhase = 0;
  private lastStepSinSign = 1;
  private moundRustleTimer = 0;
  private targetScanAccum = 0;
  private targetedReceipt: TargetedReceipt | null = null;

  // Receipt gameplay state
  private heldReceipts: ReceiptTier[] = [];
  private heldPrices: number[] = [];
  private trayReceipts: ReceiptTier[] = []; // shared drop basket on checkout counter filled by bots/belts!
  private trayPrices: number[] = [];
  private looseRespawnTimer = 0;
  private handsFullNotified = false;
  private nearHopper = false;
  private nearConveyor = false;
  private nearGenerator = false;
  private nearShopStand = false;
  private shopBotMessage: string | null = null;
  private shopThanksTimer = 0;
  private shopErrorText: string | null = null;
  private shopErrorSeq = 0;
  private shopErrorTimer = 0;
  private keepPromptTimer = 0;
  private placementKind: PowerNodeKind | null = null;
  private cableMode = false;
  private cableStartKey: string | null = null;
  private conveyorPowered = false;
  private altarPowered = false;
  private placedPowerWatts = 0;
  private nextNodeId = 1;
  private nextCableId = 1;
  private showKittyReveal = false;
  private kittyCutscenePhase: 'none' | 'alarm' | 'blackout' | 'reveal' = 'none';
  private kittyCutsceneTimer = 0;
  private kittyMeowPlayed = false;
  private kittyAutoScanTimer = 0;
  private eHeld = false;
  private interactCooldown = 0;
  private beltIntakeAccum1 = 0;
  private beltIntakeAccum2 = 0;
  private floorVacAccum = 0;
  private turboScanAccum = 0;
  private crankBoostTimer = 0;
  private overdriveTimer = 0;
  private overdriveCooldown = 0;
  private radarCooldown = 0;
  private archSoundCooldown = 0;
  private lastPickedTier: ReceiptTier | null = null;
  private lastPickedSeq = 0;

  // Interactive real barcode scanning state
  private isScanning = false;
  private autoScan = false;
  private scanSource: 'hands' | 'tray' = 'hands';
  private activeLaserPos = 0.5;
  private activeLaserDir = 1;
  private activeSweetMin = 0.36;
  private activeSweetMax = 0.64;
  private activeCritMin = 0.45;
  private activeCritMax = 0.55;
  private activeBarcodeSeed = 1;
  private activeAutoTimer = 0;
  private lastScanResult: 'none' | 'crit' | 'perfect' | 'good' = 'none';
  private lastScanPayout = 0;
  private scanCombo = 0;
  private scanComboTimer = 0;
  private scanBatchEarned = 0;
  private scanBatchCount = 0;
  private lastScanTotalText = '$0';

  private looseReceipts: LooseReceipt[] = [];
  private pickupArcs: PickupArc[] = [];
  private conveyorDropArcs: ConveyorDropArc[] = [];
  private flyingReceipts: FlyingReceipt[] = [];
  private liveBots: LiveBot[] = [];
  private nextReceiptId = 1;
  private nextBotId = 1;
  private readonly particles: Particle[] = [];
  private readonly popups: SpritePopup[] = [];
  private cashHistory: Array<{ time: number; amount: number }> = [];

  // Boosts, quests & toast state
  private boostTimers: ActiveBoostTimers = { coffee: 0, lucky_spray: 0, frenzy_siren: 0 };
  private jukeboxLightsOn = false;
  private toastText: string | null = null;
  private toastSeq = 0;
  private toastAccent: 'emerald' | 'amber' | 'sky' | 'rose' = 'emerald';
  private toastTimer = 0;
  private rainQueue = 0;
  private rainTimer = 0;
  private blowerCooldown = 0;

  // Input state (iframe-safe drag-to-look + WASD + E interact)
  private readonly keys = new Set<string>();
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private simTime = 0;
  private autosaveTimer = 0;
  private hudEmitAccum = 0;
  private hudDirty = true;
  private lastTimeMs = 0;
  private frameId = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onOpenShopRequest?: () => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onOpenShopRequest = onOpenShopRequest;
    this.audio = new AudioEngine();
    this.save = this.loadSave();
    this.audio.setMuted(this.save.muted);
    this.audio.setMusicMuted(this.save.musicMuted);
    if (!this.save.settings) this.save.settings = createDefaultSettings();
    const initialSkills = computeSkillBonuses(this.save.skills);
    this.autoScan = initialSkills.hasAutoScan && this.save.settings.autoScanDefault;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const highQuality = this.save.settings.graphicsQuality === 'high' && !this.isSoftwareGl;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.setPixelRatio(highQuality ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.renderer.shadowMap.enabled = highQuality;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'receipt-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x161329);
    this.scene.fog = new THREE.Fog(0x1b1733, 46, 138);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTexture;
    pmrem.dispose();

    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(this.save.settings.fov, w / h, 0.08, 195);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.renderer.setSize(w, h);

    // Enchanted twilight cathedral lighting: warm amber key + cool violet-blue fill + arcane rim
    const hemi = new THREE.HemisphereLight(0xa5b4fc, 0x2d2240, 1.05);
    this.scene.add(hemi);

    const keySun = new THREE.DirectionalLight(0xffd280, 2.45);
    keySun.position.set(24, 48, 28);
    keySun.castShadow = true;
    keySun.shadow.mapSize.set(2048, 2048);
    keySun.shadow.camera.left = -48;
    keySun.shadow.camera.right = 48;
    keySun.shadow.camera.top = 36;
    keySun.shadow.camera.bottom = -36;
    keySun.shadow.camera.near = 4;
    keySun.shadow.camera.far = 128;
    keySun.shadow.bias = -0.0005;
    keySun.shadow.normalBias = 0.025;
    this.scene.add(keySun);

    const rimCool = new THREE.DirectionalLight(0xa78bfa, 1.25);
    rimCool.position.set(-32, 28, -20);
    this.scene.add(rimCool);

    // Warm golden sanctuary light crowning the towering 24m scroll mountain
    const pileLight = new THREE.PointLight(0xffc864, 130, 68, 1.4);
    pileLight.position.set(BIG_PILE_POS.x + 4.5, 27.5, BIG_PILE_POS.z + 6.5);
    this.scene.add(pileLight);

    // Mystic emerald-gold altar light over the center rune scanner & companions
    const scanLight = new THREE.PointLight(0x6ee7b7, 74, 38, 1.45);
    scanLight.position.set(SCANNER_POS.x - 1.2, 10.5, SCANNER_POS.z + 3.5);
    this.scene.add(scanLight);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Build grand enchanted cathedral vault & colossal 24m scroll mountain
    this.receiptLib = createReceiptLibrary(this.maxAniso);
    this.storeRoom = buildStoreRoom3D(this.maxAniso);
    this.jukeboxLightsOn = Boolean(this.save.gear?.factory_jukebox);
    this.storeRoom.setDiscoMode(this.jukeboxLightsOn);
    this.scene.add(this.storeRoom.group);

    this.bigPile = buildBigReceiptPile3D(this.receiptLib, this.maxAniso);
    this.bigPile.setPileCount(this.save.pileRemaining);
    this.scene.add(this.bigPile.group);

    this.scanner = buildMiddleScanner3D(this.maxAniso);
    this.scene.add(this.scanner.group);

    this.conveyor = buildConveyorLine3D(this.receiptLib, this.maxAniso);
    this.scene.add(this.conveyor.group);

    this.factoryMachines = buildFactoryMachines3D(this.maxAniso);
    this.scene.add(this.factoryMachines.group);

    this.powerGrid = buildPowerGrid3D();
    this.scene.add(this.powerGrid.group);
    this.nextNodeId = this.save.placedNodes.reduce((m, n) => Math.max(m, n.id), 0) + 1;
    this.nextCableId = this.save.cableLinks.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    this.syncPowerGrid();

    this.shopAndKitty = buildShopStandAndKitty3D(SCANNER_POS, this.maxAniso);
    this.shopAndKitty.setKittyState(
      Boolean(this.save.kittyEventSeen || this.save.totalScanned >= 100),
      Boolean(this.save.kittyUnlocked),
    );
    this.scene.add(this.shopAndKitty.group);
    this.syncConveyorUpgrades();

    this.fantasyDecor = buildFantasyDecor3D(BIG_PILE_POS, SCANNER_POS, this.maxAniso);
    this.scene.add(this.fantasyDecor.group);

    this.fpHands = buildFirstPersonHands3D(this.receiptLib, this.maxAniso);
    this.fpHands.group.visible = false;
    this.camera.add(this.fpHands.group);

    this.titleHuman = buildTitleHuman3D(this.receiptLib, this.maxAniso);
    this.titleHuman.group.position.set(-0.4, 0, 5.2);
    this.scene.add(this.titleHuman.group);

    const pGeo = new THREE.BoxGeometry(1, 1, 1);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_COUNT);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.scene.add(this.particleMesh);
    this.extraDisposables.push(pGeo, pMat);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 0.08,
        color: new THREE.Color(0xf8fafc),
      });
      _tmpMat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _tmpMat4);
    }

    this.rebuildBotsFromSave();
    this.seedLooseReceipts();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
    this.bindEvents();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      this.startGame();
    } else {
      this.syncBodyState();
      this.emitHud(true);
    }

    this.updateCamera(1);
    this.lastTimeMs = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private loadSave(): SaveData {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      return sanitizeSaveData(JSON.parse(raw));
    } catch {
      return createDefaultSave();
    }
  }

  private persistSave(): void {
    try {
      this.save.bots = this.liveBots.map((b) => ({ kind: b.kind, order: b.order }));
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
    } catch {
      // ignore quota errors
    }
  }

  private syncBodyState(): void {
    document.body.dataset.state = this.phase;
  }

  // --- Bots Management ---
  private rebuildBotsFromSave(): void {
    for (const b of this.liveBots) {
      this.scene.remove(b.rig.group);
      b.rig.dispose();
    }
    this.liveBots = [];
    this.nextBotId = 1;
    for (const sb of this.save.bots) {
      this.spawnLiveBot(sb.kind, sb.order);
    }
  }

  private spawnLiveBot(kind: BotKind, order: BotOrder): LiveBot {
    const def = getBotDef(kind);
    const id = this.nextBotId++;
    const idx = this.liveBots.filter((b) => b.kind === kind).length;
    const rig = buildBot3D(kind, this.receiptLib, this.maxAniso);
    const startX = SCANNER_POS.x - 4.2 - idx * 1.1;
    const startZ = SCANNER_POS.z + (kind === 'scanner' ? 2.8 : 3.6 + idx * 0.9);
    rig.group.position.set(startX, 0, startZ);
    this.scene.add(rig.group);

    const skills = computeSkillBonuses(this.save.skills);
    const bot: LiveBot = {
      id,
      kind,
      name: `${def.name} #${idx + 1}`,
      order: isValidBotOrder(kind, order) ? order : def.defaultOrder,
      x: startX,
      z: startZ,
      yaw: 0,
      vx: 0,
      vz: 0,
      carried: [],
      carryCap:
        (kind === 'runner'
          ? 12
          : kind === 'picker'
            ? 6
            : kind === 'shredder'
              ? 8
              : kind === 'drone'
                ? 4
                : 1) + (kind === 'scanner' ? 0 : skills.botCarryBonus),
      workTimer: 0,
      state: 'idle',
      stateLabel: 'Ready',
      rig,
    };
    this.liveBots.push(bot);
    return bot;
  }

  public buyBot(kind: BotKind): boolean {
    this.audio.unlock();
    const skills = computeSkillBonuses(this.save.skills);
    if (kind === 'picker' && !skills.pickerUnlocked) {
      this.showToast('Unlock Picker License in the Skill Tree first!', 'sky');
      return false;
    }
    if (kind === 'runner' && !skills.runnerUnlocked) {
      this.showToast('Unlock Hauler License in the Skill Tree first!', 'sky');
      return false;
    }
    if (kind === 'scanner' && !skills.scannerUnlocked) {
      this.showToast('Unlock Clerk License in the Skill Tree first!', 'sky');
      return false;
    }
    if (kind === 'drone' && !skills.droneUnlocked) {
      this.showToast('Unlock Drone Permit in the Skill Tree first!', 'sky');
      return false;
    }
    const owned = this.liveBots.filter((b) => b.kind === kind).length;
    const cost = getBotCost(kind, owned);
    if (this.save.cash < cost) return false;
    this.save.cash = Math.round((this.save.cash - cost) * 100) / 100;
    const def = getBotDef(kind);
    const bot = this.spawnLiveBot(kind, def.defaultOrder);
    this.audio.playUpgrade();
    this.spawnBurst3D(bot.x, 1.1, bot.z, def.bodyHex, 14, 3.2);
    this.spawnPopup3D(bot.x, 2.0, bot.z, `${bot.name} READY!`, def.accent);
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public setBotOrder(botId: number, order: BotOrder): boolean {
    const bot = this.liveBots.find((b) => b.id === botId);
    if (!bot || !isValidBotOrder(bot.kind, order)) return false;
    this.audio.unlock();
    bot.order = order;
    bot.state = 'idle';
    bot.workTimer = 0;
    this.audio.playBotClick();
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  // --- Public UI Actions ---
  public startGame(): void {
    this.audio.unlock();
    this.heldReceipts = [];
    this.heldPrices = [];
    this.handsFullNotified = false;
    this.isScanning = false;
    this.scanCombo = 0;
    this.scanComboTimer = 0;
    this.scanBatchEarned = 0;
    this.scanBatchCount = 0;
    this.lastScanResult = 'none';
    this.targetedReceipt = null;
    this.eHeld = false;
    this.interactCooldown = 0;
    this.clearPickupArcs();
    this.clearConveyorDropArcs();
    this.clearFlyingReceipts();
    this.bigPile.setPileCount(this.save.pileRemaining);
    this.scanner.setReceiptsLeft(this.save.pileRemaining);
    this.seedLooseReceipts();

    this.px = 4.5;
    this.py = 0;
    this.pz = 20.5;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.onGround = true;
    this.yaw = 0.28;
    this.pitch = 0.08;

    this.phase = 'playing';
    this.fpHands.group.visible = true;
    this.titleHuman.group.visible = false;
    this.keys.clear();
    this.draggingLook = false;
    this.syncBodyState();
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.updateCamera(1);
    this.emitHud(true);
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'paused';
    this.keys.clear();
    this.draggingLook = false;
    this.syncBodyState();
    this.emitHud(true);
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.phase = 'playing';
    this.keys.clear();
    this.syncBodyState();
    this.emitHud(true);
  }

  public returnToTitle(): void {
    this.phase = 'title';
    this.isScanning = false;
    this.fpHands.group.visible = false;
    this.titleHuman.group.visible = true;
    this.keys.clear();
    this.draggingLook = false;
    this.syncBodyState();
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.save.muted = muted;
    this.persistSave();
    this.emitHud(true);
  }

  public toggleMusic(): void {
    this.audio.unlock();
    const musicMuted = this.audio.toggleMusic();
    this.save.musicMuted = musicMuted;
    this.persistSave();
    this.emitHud(true);
  }

  public toggleAutoScan(): void {
    this.audio.unlock();
    const skills = computeSkillBonuses(this.save.skills);
    if (!skills.hasAutoScan) {
      this.showToast('Unlock Auto-Scanner in the Skill Tree first!', 'sky');
      return;
    }
    this.autoScan = !this.autoScan;
    this.audio.playBotClick();
    this.hudDirty = true;
    this.emitHud(true);
  }

  public buySkill(id: SkillId): boolean {
    this.audio.unlock();
    const def = getSkillDef(id);
    if (!isSkillUnlocked(id, this.save.skills)) {
      this.showToast('Unlock the prerequisite skill first!', 'sky');
      return false;
    }
    const curLvl = this.save.skills[id] ?? 0;
    if (curLvl >= def.maxLevel) return false;
    const cost = getSkillCost(id, curLvl);
    if (this.save.cash < cost) return false;
    this.save.cash = Math.round((this.save.cash - cost) * 100) / 100;
    this.save.skills[id] = curLvl + 1;

    if (id === 'bot_packs') {
      const skills = computeSkillBonuses(this.save.skills);
      for (const b of this.liveBots) {
        if (b.kind !== 'scanner') {
          const baseCap = b.kind === 'runner' ? 12 : b.kind === 'picker' ? 6 : b.kind === 'shredder' ? 8 : 4;
          b.carryCap = baseCap + skills.botCarryBonus;
        }
      }
    }
    if (id === 'auto_attune' && this.save.settings.autoScanDefault) {
      this.autoScan = true;
    }
    this.syncConveyorUpgrades();

    this.audio.playUpgrade();
    this.showToast(`Unlocked ${def.name}${def.maxLevel > 1 ? ` Lv.${curLvl + 1}` : ''}!`, 'amber');
    this.spawnBurst3D(this.px, this.py + 1.5, this.pz, 0xfbbf24, 16, 3.6);
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    const next: GameSettings = {
      ...this.save.settings,
      ...partial,
    };
    next.mouseSensitivity = THREE.MathUtils.clamp(Number(next.mouseSensitivity) || 1.0, 0.4, 2.5);
    next.fov = THREE.MathUtils.clamp(Math.round(Number(next.fov) || 68), 55, 90);
    next.graphicsQuality = next.graphicsQuality === 'low' ? 'low' : 'high';
    next.invertY = Boolean(next.invertY);
    next.autoScanDefault = Boolean(next.autoScanDefault);

    const fovChanged = next.fov !== this.save.settings.fov;
    const qualityChanged = next.graphicsQuality !== this.save.settings.graphicsQuality;
    this.save.settings = next;

    if (fovChanged) {
      this.camera.fov = next.fov;
      this.camera.updateProjectionMatrix();
    }
    if (qualityChanged) {
      const high = next.graphicsQuality === 'high' && !this.isSoftwareGl;
      this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio || 1, 2) : 1);
      this.renderer.shadowMap.enabled = high;
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (partial.autoScanDefault !== undefined && computeSkillBonuses(this.save.skills).hasAutoScan) {
      this.autoScan = next.autoScanDefault;
    }
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
  }

  public buyUpgrade(id: UpgradeId): boolean {
    this.audio.unlock();
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    const lvl = this.save.upgrades[id] ?? 0;
    if (!def || lvl >= def.maxLevel) return false;
    const cost = getUpgradeCost(id, lvl);
    if (this.save.cash < cost) {
      this.setShopError(`Can't buy! Need ${formatMoney(cost)} for ${def.name}.`);
      return false;
    }
    this.save.cash = Math.round((this.save.cash - cost) * 100) / 100;
    this.save.upgrades[id] = lvl + 1;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.audio.playUpgrade();
    this.shopBotMessage = 'Thank you for your purchase!';
    this.shopThanksTimer = 3.5;
    this.shopAndKitty.setBotGreeting(this.shopBotMessage);
    this.shopAndKitty.triggerBotHappyJump();
    this.audio.playBotThanksVoice();
    this.showToast(`Upgraded ${def.name} to Lv.${lvl + 1}!`, 'emerald');
    this.spawnPopup3D(this.px, 2.35, this.pz - 2.2, `${def.name} Lv.${lvl + 1}!`, def.accent);
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public buyConveyorSegment(): boolean {
    this.audio.unlock();
    const cur = this.save.conveyorCm ?? 0;
    if (cur >= CONVEYOR_MAX_CM) {
      this.setShopError('Conveyor already reaches the Scan Altar!');
      return false;
    }
    if (this.save.cash < CONVEYOR_CHUNK_COST) {
      this.setShopError(`Can't buy! Need ${formatMoney(CONVEYOR_CHUNK_COST)} for +${CONVEYOR_CHUNK_CM} cm.`);
      return false;
    }
    this.save.cash = Math.round((this.save.cash - CONVEYOR_CHUNK_COST) * 100) / 100;
    const next = Math.min(CONVEYOR_MAX_CM, cur + CONVEYOR_CHUNK_CM);
    this.save.conveyorCm = next;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.syncConveyorUpgrades();
    this.audio.playUpgrade();
    this.shopBotMessage = 'Thank you for your purchase!';
    this.shopThanksTimer = 3.5;
    this.shopAndKitty.setBotGreeting(this.shopBotMessage);
    this.shopAndKitty.triggerBotHappyJump();
    this.audio.playBotThanksVoice();
    this.showToast(`Conveyor extended +${CONVEYOR_CHUNK_CM} cm (${next}/${CONVEYOR_MAX_CM} cm)!`, 'amber');
    this.spawnBurst3D(this.conveyor.hopperWorld.x, 1.2, this.conveyor.hopperWorld.z, 0xfb923c, 12, 3.0);
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public keepReceiptInHand(): void {
    if (this.phase !== 'playing' || this.heldReceipts.length === 0) return;
    this.audio.unlock();
    this.keepPromptTimer = 0;
    this.audio.playBotClick();
    this.showToast(`Keeping ${this.heldReceipts.length} receipt${this.heldReceipts.length === 1 ? '' : 's'} in hand!`, 'sky');
    this.hudDirty = true;
    this.emitHud(true);
  }

  public startPlacePowerNode(kind: PowerNodeKind): boolean {
    this.audio.unlock();
    const def = POWER_NODE_DEFS[kind];
    if (this.save.cash < def.cost) {
      this.setShopError(`Can't buy! Need ${formatMoney(def.cost)} for ${def.name}.`);
      return false;
    }
    this.cableMode = false;
    this.cableStartKey = null;
    this.placementKind = kind;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.showToast(`Placement Mode: aim on floor & press [E] to place ${def.name} (${formatMoney(def.cost)}) · [ESC] Cancel`, 'sky');
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public buyCableRoll(): boolean {
    this.audio.unlock();
    if (this.save.cash < CABLE_ROLL_COST) {
      this.setShopError(`Can't buy! Need ${formatMoney(CABLE_ROLL_COST)} for +${CABLE_ROLL_METERS}m Power Cable.`);
      return false;
    }
    this.save.cash = Math.round((this.save.cash - CABLE_ROLL_COST) * 100) / 100;
    this.save.cableMetersStock = Math.round(((this.save.cableMetersStock ?? 0) + CABLE_ROLL_METERS) * 10) / 10;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.audio.playUpgrade();
    this.shopBotMessage = 'Thank you for your purchase!';
    this.shopThanksTimer = 3.5;
    this.shopAndKitty.setBotGreeting(this.shopBotMessage);
    this.shopAndKitty.triggerBotHappyJump();
    this.speakShopBot('thanks');
    this.showToast(`Bought +${CABLE_ROLL_METERS}m Power Cable! Press [X] to wire generators to machines.`, 'emerald');
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public toggleCableMode(): void {
    this.audio.unlock();
    if (this.cableMode) {
      this.cableMode = false;
      this.cableStartKey = null;
      this.powerGrid.setCablePreview(null, null, false);
      this.showToast('Cable tool put away.', 'sky');
    } else {
      this.placementKind = null;
      this.cableMode = true;
      this.cableStartKey = null;
      this.showToast('Cable Mode: walk near a Generator, Pole, Conveyor, or Altar & press [E] to connect!', 'amber');
    }
    this.hudDirty = true;
    this.emitHud(true);
  }

  public cancelBuildModes(): boolean {
    if (!this.placementKind && !this.cableMode) return false;
    this.placementKind = null;
    this.cableMode = false;
    this.cableStartKey = null;
    this.powerGrid.setPlacementGhost(null, 0, 0, false);
    this.powerGrid.setCablePreview(null, null, false);
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  private getPlacementTarget(): { x: number; z: number; valid: boolean } {
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const x = THREE.MathUtils.clamp(this.px + fwdX * 3.8, -STORE_WIDTH / 2 + 2.5, STORE_WIDTH / 2 - 2.5);
    const z = THREE.MathUtils.clamp(this.pz + fwdZ * 3.8, -STORE_DEPTH / 2 + 2.5, STORE_DEPTH / 2 - 2.5);
    const tooCloseToPile = Math.hypot(x - BIG_PILE_POS.x, z - BIG_PILE_POS.z) < this.bigPile.moundRadius + 0.8;
    const sc = this.scanner.collider;
    const insideScanner = x > sc.minX - 1.2 && x < sc.maxX + 1.2 && z > sc.minZ - 1.2 && z < sc.maxZ + 1.2;
    return { x, z, valid: !tooCloseToPile && !insideScanner };
  }

  private findNearestSocketKey(maxDist = 5.4): { key: string; pos: THREE.Vector3; dist: number } | null {
    const candidates: string[] = this.save.placedNodes.map((n) => nodeKey(n.id));
    if ((this.save.conveyorCm ?? 0) > 0) candidates.push('conveyor');
    candidates.push('altar');
    let best: { key: string; pos: THREE.Vector3; dist: number } | null = null;
    for (const key of candidates) {
      const pos = getSocketPos(key, this.save.placedNodes);
      if (!pos) continue;
      const dist = Math.hypot(this.px - pos.x, this.pz - pos.z);
      if (dist <= maxDist && (!best || dist < best.dist)) {
        best = { key, pos, dist };
      }
    }
    return best;
  }

  private confirmPlacementOrCable(): boolean {
    if (this.placementKind) {
      const def = POWER_NODE_DEFS[this.placementKind];
      const target = this.getPlacementTarget();
      if (!target.valid) {
        this.audio.playErrorBump();
        this.showToast("Can't place there! Move away from the mountain or Scan Altar.", 'rose');
        return false;
      }
      if (this.save.cash < def.cost) {
        this.audio.playErrorBump();
        this.showToast(`Not enough cash! Need ${formatMoney(def.cost)}.`, 'rose');
        this.cancelBuildModes();
        return false;
      }
      this.save.cash = Math.round((this.save.cash - def.cost) * 100) / 100;
      const node = {
        id: this.nextNodeId++,
        kind: this.placementKind,
        x: Math.round(target.x * 10) / 10,
        z: Math.round(target.z * 10) / 10,
        wattsOutput: def.wattsOutput,
        range: def.range,
      };
      this.save.placedNodes.push(node);
      this.placementKind = null;
      this.powerGrid.setPlacementGhost(null, 0, 0, false);
      this.syncPowerGrid();
      this.audio.playUpgrade();
      this.spawnBurst3D(node.x, 1.0, node.z, 0xc084fc, 22, 4.0);
      this.showToast(
        `Placed ${def.name}! ${def.wattsOutput > 0 ? `+${def.wattsOutput}W live!` : 'Ready for cables!'}`,
        'emerald',
      );
      this.persistSave();
      this.hudDirty = true;
      this.emitHud(true);
      return true;
    }

    if (this.cableMode) {
      const sock = this.findNearestSocketKey(5.8);
      if (!sock) {
        this.audio.playErrorBump();
        this.showToast('Walk closer to a Generator, Pole, Conveyor, or Altar plug!', 'rose');
        return false;
      }
      if (!this.cableStartKey) {
        this.cableStartKey = sock.key;
        this.audio.playBotClick();
        this.showToast(`Cable attached to ${getSocketLabel(sock.key)} — walk to next unit & press [E]!`, 'sky');
        this.hudDirty = true;
        this.emitHud(true);
        return true;
      }
      if (this.cableStartKey === sock.key) {
        this.cableStartKey = null;
        this.audio.playBotClick();
        this.showToast('Detached cable end.', 'sky');
        this.hudDirty = true;
        return false;
      }
      const startPos = getSocketPos(this.cableStartKey, this.save.placedNodes);
      if (!startPos) {
        this.cableStartKey = null;
        return false;
      }
      const dist = Math.round(startPos.distanceTo(sock.pos) * 10) / 10;
      const stock = this.save.cableMetersStock ?? 0;
      if (dist > stock + 0.05) {
        this.audio.playErrorBump();
        this.showToast(
          `Too far! Need ${dist.toFixed(1)}m cable (have ${stock.toFixed(1)}m). Buy Cable Roll in Shop!`,
          'rose',
        );
        return false;
      }
      const dup = this.save.cableLinks.some(
        (l) =>
          (l.from === this.cableStartKey && l.to === sock.key) ||
          (l.from === sock.key && l.to === this.cableStartKey),
      );
      if (dup) {
        this.showToast('Already connected with a cable!', 'sky');
        this.cableStartKey = null;
        return false;
      }
      this.save.cableMetersStock = Math.max(0, Math.round((stock - dist) * 10) / 10);
      this.save.cableLinks.push({
        id: this.nextCableId++,
        from: this.cableStartKey,
        to: sock.key,
        lengthM: dist,
      });
      this.cableStartKey = null;
      this.powerGrid.setCablePreview(null, null, false);
      this.syncPowerGrid();
      this.audio.playRegisterBell();
      this.spawnBurst3D(sock.pos.x, sock.pos.y, sock.pos.z, 0x34d399, 14, 3.2);
      this.showToast(`Cable connected! (${dist.toFixed(1)}m used · ${this.save.cableMetersStock.toFixed(1)}m left)`, 'emerald');
      this.persistSave();
      this.hudDirty = true;
      this.emitHud(true);
      return true;
    }

    return false;
  }

  private syncPowerGrid(): void {
    const res = this.powerGrid.syncState(this.save.placedNodes, this.save.cableLinks);
    this.conveyorPowered = res.conveyorPowered;
    this.altarPowered = res.altarPowered;
    this.placedPowerWatts = res.totalWatts;
  }

  private setShopError(text: string): void {
    this.shopErrorText = text;
    this.shopErrorSeq++;
    this.shopErrorTimer = 3.2;
    this.audio.playErrorBump();
    this.showToast(text, 'rose');
    this.hudDirty = true;
    this.emitHud(true);
  }

  public resetSave(): void {
    this.save = createDefaultSave();
    this.autoScan = false;
    this.heldReceipts = [];
    this.heldPrices = [];
    this.trayReceipts = [];
    this.trayPrices = [];
    this.rebuildBotsFromSave();
    this.clearPickupArcs();
    this.clearConveyorDropArcs();
    this.clearFlyingReceipts();
    this.conveyor.clearItems();
    this.crankBoostTimer = 0;
    this.overdriveTimer = 0;
    this.overdriveCooldown = 0;
    this.radarCooldown = 0;
    this.showKittyReveal = false;
    this.kittyCutscenePhase = 'none';
    this.kittyCutsceneTimer = 0;
    this.kittyMeowPlayed = false;
    this.shopBotMessage = null;
    this.shopThanksTimer = 0;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.keepPromptTimer = 0;
    this.placementKind = null;
    this.cableMode = false;
    this.cableStartKey = null;
    this.nextNodeId = 1;
    this.nextCableId = 1;
    this.syncPowerGrid();
    this.shopAndKitty.setBotGreeting(null);
    this.shopAndKitty.setKittyState(false, false);
    this.shopAndKitty.setCutsceneMode('none');
    this.syncConveyorUpgrades();
    this.isScanning = false;
    this.scanCombo = 0;
    this.targetedReceipt = null;
    this.eHeld = false;
    this.interactCooldown = 0;
    this.bigPile.restoreAllInstances();
    this.bigPile.setPileCount(this.save.pileRemaining);
    this.scanner.setReceiptsLeft(this.save.pileRemaining);
    this.seedLooseReceipts();
    this.camera.fov = this.save.settings.fov;
    this.camera.updateProjectionMatrix();
    const high = this.save.settings.graphicsQuality === 'high' && !this.isSoftwareGl;
    this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio || 1, 2) : 1);
    this.renderer.shadowMap.enabled = high;
    this.px = 4.5;
    this.py = 0;
    this.pz = 20.5;
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.onGround = true;
    this.yaw = 0.28;
    this.pitch = 0.08;
    this.persistSave();
    this.phase = 'playing';
    this.fpHands.group.visible = true;
    this.titleHuman.group.visible = false;
    this.syncBodyState();
    this.emitHud(true);
  }

  public buyGear(id: GearId): boolean {
    this.audio.unlock();
    if (!this.save.gear) this.save.gear = createDefaultGear();
    if (this.save.gear[id]) return false;
    const def = getGearDef(id);
    if (this.save.cash < def.cost) return false;
    this.save.cash = Math.round((this.save.cash - def.cost) * 100) / 100;
    this.save.gear[id] = true;
    if (id === 'factory_jukebox') {
      this.jukeboxLightsOn = true;
      this.storeRoom.setDiscoMode(true);
    }
    this.audio.playUpgrade();
    this.showToast(`Unlocked ${def.name}!`, 'amber');
    this.spawnBurst3D(this.px, this.py + 1.5, this.pz, 0xfbbf24, 20, 4.0);
    this.checkGoals();
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public buyBoost(id: BoostId): boolean {
    this.audio.unlock();
    const def = getBoostDef(id);
    if (this.save.cash < def.cost) return false;
    this.save.cash -= def.cost;

    if (id === 'mystery_crate') {
      const outcome = rollMysteryCrate();
      if (outcome.cash > 0) {
        this.awardCash(outcome.cash);
      }
      if (outcome.kind === 'buff_coffee') {
        this.boostTimers.coffee = Math.max(this.boostTimers.coffee, 45);
      } else if (outcome.kind === 'buff_lucky') {
        this.boostTimers.lucky_spray = Math.max(this.boostTimers.lucky_spray, 45);
      } else if (outcome.kind === 'buff_frenzy') {
        this.boostTimers.frenzy_siren = Math.max(this.boostTimers.frenzy_siren, 30);
      } else if (outcome.kind === 'jackpot') {
        this.rainQueue += 24;
      }
      this.showToast(outcome.label, 'amber');
      this.audio.playRegisterBell();
      this.spawnBurst3D(this.px, this.py + 1.8, this.pz, 0xfde047, 26, 4.6);
    } else {
      this.boostTimers[id] = Math.max(this.boostTimers[id], def.durationSec);
      this.showToast(`${def.name} active (${def.durationSec}s)!`, 'emerald');
      this.audio.playUpgrade();
      this.spawnBurst3D(this.px, this.py + 1.5, this.pz, 0x34d399, 16, 3.6);
    }
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public triggerLeafBlower(): boolean {
    const skills = computeSkillBonuses(this.save.skills);
    if (
      this.phase !== 'playing' ||
      (!skills.hasWindSweep && !this.save.gear?.leaf_blower) ||
      this.blowerCooldown > 0
    ) {
      return false;
    }
    this.audio.unlock();
    this.blowerCooldown = 2.0;
    const stats = this.getCurrentStats();
    let pulled = 0;
    const range = 11.0;
    for (let i = this.looseReceipts.length - 1; i >= 0; i--) {
      const lr = this.looseReceipts[i];
      const dx = lr.x - this.px;
      const dz = lr.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > range) continue;
      if (pulled < 6 && this.heldReceipts.length + this.pickupArcs.length < stats.carryCapacity) {
        pulled++;
        this.scene.remove(lr.mesh);
        this.looseReceipts.splice(i, 1);
        this.launchPickupArc(lr.tier, lr.price, lr.x, Math.max(0.14, lr.y), lr.z);
      } else {
        const nx = dist > 0.05 ? dx / dist : 1;
        const nz = dist > 0.05 ? dz / dist : 0;
        lr.vx += nx * 12;
        lr.vz += nz * 12;
        lr.vy = Math.max(lr.vy, 5.8);
      }
    }
    this.audio.playPaperRustle();
    this.spawnBurst3D(this.px - Math.sin(this.yaw) * 2.1, this.py + 1.3, this.pz - Math.cos(this.yaw) * 2.1, 0x34d399, 18, 4.4);
    this.showToast(pulled > 0 ? `Gale Sweep pulled ${pulled} scrolls!` : 'Gale Sweep scattered scrolls!', 'sky');
    this.hudDirty = true;
    return true;
  }

  private getCurrentSkillBonuses() {
    return computeSkillBonuses(this.save.skills);
  }

  private getCurrentStats() {
    const base = computeStats(this.save.upgrades, this.save.gear, this.boostTimers.coffee > 0);
    const sk = this.getCurrentSkillBonuses();
    return {
      carryCapacity: base.carryCapacity + sk.carryBonus,
      grabRatePerSec: base.grabRatePerSec * sk.grabSpeedMult,
      scanRatePerSec: base.scanRatePerSec * sk.autoScanSpeedMult,
      valueMultiplier: base.valueMultiplier * sk.valueMult * sk.scanPayoutMult,
      walkSpeed: base.walkSpeed * sk.walkSpeedMult,
      grabReach: base.grabReach + sk.grabReachBonus,
      shredMultiplier: base.shredMultiplier,
      vipChanceBonus: base.vipChanceBonus + sk.vipChanceBonus + sk.tierShiftBonus * 0.5,
      jumpVelocity: base.jumpVelocity + sk.jumpBonus,
    };
  }

  private computeReceiptValue(
    tier: ReceiptTier,
    combo: number,
    perfect: boolean,
    overridePrice?: number,
  ): number {
    const stats = this.getCurrentStats();
    const sk = this.getCurrentSkillBonuses();
    let tierMult = 1;
    if (tier === 'hardware') tierMult = sk.hardwareMult;
    if (tier === 'vip_gold') tierMult = sk.vipValueMult;
    return calculateReceiptScanValue(
      tier,
      stats.valueMultiplier * tierMult,
      combo,
      perfect,
      this.boostTimers.frenzy_siren > 0,
      sk.perfectBonusMult,
      sk.maxComboBonus,
      overridePrice,
    );
  }

  private pickTierWithSkills(rng: () => number = Math.random, vipBoost = false): ReceiptTier {
    const sk = this.getCurrentSkillBonuses();
    return pickReceiptTier(rng, vipBoost || this.boostTimers.lucky_spray > 0, sk.vipChanceBonus + sk.tierShiftBonus * 0.4);
  }

  private showToast(text: string, accent: 'emerald' | 'amber' | 'sky' | 'rose' = 'emerald'): void {
    this.toastText = text;
    this.toastAccent = accent;
    this.toastSeq++;
    this.toastTimer = 3.2;
    this.hudDirty = true;
  }

  private checkGoals(): void {
    if (!this.save.completedGoals) this.save.completedGoals = [];
    let completedAny = false;
    for (const goal of GOAL_DEFS) {
      if (this.save.completedGoals.includes(goal.id)) continue;
      let val = 0;
      switch (goal.metric) {
        case 'scanned': val = this.save.totalScanned; break;
        case 'shredded': val = this.save.totalShredded ?? 0; break;
        case 'baskets': val = this.save.totalBaskets ?? 0; break;
        case 'airdrops': val = this.save.totalAirdrops ?? 0; break;
        case 'summit': val = this.save.summitReached ?? 0; break;
        case 'bots': val = this.liveBots.length; break;
        case 'combo': val = Math.max(this.save.bestCombo ?? 0, this.scanCombo); break;
        case 'ducks': val = this.save.ducksBooped ?? 0; break;
        case 'gear': val = Object.values(this.save.gear ?? {}).filter(Boolean).length; break;
        case 'lifetimeCash': val = this.save.lifetimeCash; break;
      }
      if (val >= goal.target) {
        this.save.completedGoals.push(goal.id);
        this.save.cash += goal.reward;
        this.save.lifetimeCash += goal.reward;
        this.showToast(`Quest Complete: ${goal.title} (+${formatMoney(goal.reward)})`, 'amber');
        this.audio.playRegisterBell();
        completedAny = true;
      }
    }
    if (completedAny) {
      this.hudDirty = true;
      this.persistSave();
    }
  }

  public triggerPrimaryAction(fromHold = false): boolean {
    if (this.phase !== 'playing' || this.kittyCutscenePhase !== 'none') return false;
    this.audio.unlock();
    if (this.interactCooldown > 0) return false;

    if (this.placementKind || this.cableMode) {
      if (!fromHold) {
        const ok = this.confirmPlacementOrCable();
        if (ok) this.interactCooldown = 0.35;
        return ok;
      }
      return false;
    }
    if (this.isAtScannerBay()) {
      const ok = this.triggerScanOrFire();
      if (ok) this.interactCooldown = 0.42;
      return ok;
    }
    if (this.nearShopStand && !fromHold) {
      this.greetAtShop();
      this.onOpenShopRequest?.();
      this.interactCooldown = 0.35;
      return true;
    }
    if (this.nearConveyor && this.heldReceipts.length > 0 && this.hasConveyor1()) {
      const ok = this.placeOneReceiptOnConveyor();
      if (ok) {
        this.interactCooldown = Math.max(0.24, 0.48 - this.getMachineLv('vacuum_intake') * 0.04);
      }
      return ok;
    }
    if (this.canGrabManual()) {
      const ok = this.triggerGrabFromPile();
      if (ok) {
        const stats = this.getCurrentStats();
        const speedFactor = Math.max(1, stats.grabRatePerSec / 4.5);
        this.interactCooldown = Math.max(0.28, 0.72 / speedFactor);
      }
      return ok;
    }
    return false;
  }

  private getMachineLv(id: MachineId): number {
    return this.save.machines?.[id] ?? 0;
  }

  private hasConveyor1(): boolean {
    return (this.save.conveyorCm ?? 0) > 0;
  }

  private getCurrentPower(): PowerSnapshot {
    const sk = this.getCurrentSkillBonuses();
    return computePowerSnapshot(
      this.save.machines ?? {},
      sk.bonusWatts + this.placedPowerWatts,
      sk.gridEfficiencyDiscount,
      this.crankBoostTimer,
      this.overdriveTimer,
      this.overdriveCooldown,
      sk.hasExcessVoltageBonus,
    );
  }

  private syncConveyorUpgrades(): void {
    const pwr = this.getCurrentPower();
    this.conveyor.setBuiltLengthCm(this.save.conveyorCm ?? 0);
    this.conveyor.setUpgrades({
      line1: this.hasConveyor1(),
      line2: this.getMachineLv('conveyor_belt_2') > 0,
      arch: this.getMachineLv('detector_arch') > 0,
      balerLevel: this.getMachineLv('scroll_baler'),
    });
    this.factoryMachines.setVisualState({
      steamDynamoLv: this.getMachineLv('steam_dynamo'),
      arcTurbineLv: this.getMachineLv('arc_turbine'),
      runeReactorLv: this.getMachineLv('rune_reactor'),
      overdriveCapLv: this.getMachineLv('overdrive_cap'),
      turboScannerLv: this.getMachineLv('turbo_scanner'),
      ticketRadarLv: this.getMachineLv('ticket_radar'),
      isBrownout: pwr.isBrownout,
      overdriveActive: pwr.overdriveTimer > 0,
      efficiency: pwr.efficiency,
    });
  }

  private speakShopBot(kind: 'greet' | 'thanks'): void {
    if (this.audio.isMuted()) return;
    const text = kind === 'thanks' ? 'Thank you for your purchase!' : 'Hi! What do you want to buy?';
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const synth = window.speechSynthesis;
        synth.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const voices = synth.getVoices();
        const preferred =
          voices.find((v) => /Google US English|Samantha|Daniel|Microsoft Aria|Microsoft Guy|Natural|Neural/i.test(v.name)) ??
          voices.find((v) => v.lang.startsWith('en'));
        if (preferred) utter.voice = preferred;
        utter.lang = 'en-US';
        utter.rate = 0.96;
        utter.pitch = 1.0;
        utter.volume = 0.92;
        synth.speak(utter);
        return;
      }
    } catch {
      // Fallback below when speechSynthesis is unavailable
    }
    if (kind === 'thanks') this.audio.playBotThanksVoice();
    else this.audio.playBotGreetVoice();
  }

  public buyMachine(id: MachineId): boolean {
    this.audio.unlock();
    if (!this.save.machines) this.save.machines = createDefaultMachines();
    const def = getMachineDef(id);
    const cur = this.save.machines[id] ?? 0;
    if (cur >= def.maxLevel) return false;
    const cost = getMachineCost(id, cur);
    if (this.save.cash < cost) {
      this.setShopError(`Can't buy! Need ${formatMoney(cost)} for ${def.name}.`);
      return false;
    }
    this.save.cash = Math.round((this.save.cash - cost) * 100) / 100;
    this.save.machines[id] = cur + 1;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.syncConveyorUpgrades();
    this.audio.playUpgrade();
    this.shopBotMessage = 'Thank you for your purchase!';
    this.shopThanksTimer = 4.0;
    this.shopAndKitty.setBotGreeting(this.shopBotMessage);
    this.shopAndKitty.triggerBotHappyJump();
    this.speakShopBot('thanks');
    this.showToast(`Installed ${def.name}${def.maxLevel > 1 ? ` Lv.${cur + 1}` : ''}!`, 'amber');
    this.spawnBurst3D(this.px, this.py + 1.5, this.pz, 0xc084fc, 18, 3.8);
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public greetAtShop(speakVoice = true): void {
    if (this.shopThanksTimer > 0) return;
    this.shopBotMessage = 'Hi! What do you want to buy?';
    this.shopAndKitty.setBotGreeting(this.shopBotMessage);
    if (speakVoice) this.speakShopBot('greet');
    this.hudDirty = true;
  }

  public unlockKitty(): boolean {
    this.audio.unlock();
    if (this.save.kittyUnlocked) return false;
    if (!this.save.kittyEventSeen && this.save.totalScanned < 100) return false;
    if (this.save.cash < KITTY_COST) {
      this.setShopError(`Can't buy! Need ${formatMoney(KITTY_COST)} to unlock Twinkles.`);
      return false;
    }
    this.save.cash = Math.round((this.save.cash - KITTY_COST) * 100) / 100;
    this.save.kittyUnlocked = true;
    this.shopErrorText = null;
    this.shopErrorTimer = 0;
    this.kittyCutscenePhase = 'none';
    this.showKittyReveal = false;
    this.shopAndKitty.setCutsceneMode('none');
    this.shopAndKitty.setKittyState(true, true);
    this.audio.playKittyMeow();
    this.audio.playRegisterBell();
    this.shopBotMessage = 'Thank you for your purchase!';
    this.shopThanksTimer = 4.0;
    this.shopAndKitty.setBotGreeting(this.shopBotMessage);
    this.shopAndKitty.triggerBotHappyJump();
    this.speakShopBot('thanks');
    const kw = this.shopAndKitty.kittyWorld;
    this.spawnBurst3D(kw.x, kw.y + 0.5, kw.z, 0xfda4af, 26, 4.0);
    this.showToast('Twinkles Unlocked! Auto-scans tray & +50% scan value!', 'amber');
    this.persistSave();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public dismissKittyReveal(): void {
    this.showKittyReveal = false;
    this.kittyCutscenePhase = 'none';
    this.shopAndKitty.setCutsceneMode('none');
    this.hudDirty = true;
    this.emitHud(true);
  }

  public playKittyMeow(): void {
    this.audio.unlock();
    this.audio.playKittyMeow();
  }

  public triggerCrankPower(): boolean {
    return false;
  }

  public triggerOverdrive(): boolean {
    if (this.phase !== 'playing') return false;
    const lv = this.getMachineLv('overdrive_cap');
    if (lv <= 0) {
      this.showToast('Build an Overdrive Coil at the Machine Shop Stand first!', 'sky');
      return false;
    }
    if (this.overdriveCooldown > 0) return false;
    this.audio.unlock();
    this.overdriveTimer = 10 + lv * 4;
    this.overdriveCooldown = 28;
    this.audio.playRegisterBell();
    this.showToast('OVERDRIVE! 1.85x ALL Machine & Belt Speed!', 'rose');
    const g = this.factoryMachines.generatorWorld;
    this.spawnBurst3D(g.x, 2.2, g.z, 0xf43f5e, 30, 5.2);
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public triggerTicketRadar(): boolean {
    if (this.phase !== 'playing') return false;
    const lv = this.getMachineLv('ticket_radar');
    if (lv <= 0) {
      this.showToast('Build Golden Ticket Radar at the Machine Shop Stand first!', 'sky');
      return false;
    }
    if (this.radarCooldown > 0) return false;
    this.audio.unlock();
    this.radarCooldown = Math.max(12, 26 - lv * 3);
    this.factoryMachines.triggerSonarPing();
    this.audio.playRegisterBell();
    if (this.hasConveyor1()) {
      this.conveyor.spawnItem(0, 'vip_gold', true, 1.0, 0);
    }
    this.awardGoldenTicket(BIG_PILE_POS.x + 14, 1.8, BIG_PILE_POS.z);
    this.showToast('Radar Ping locked onto a buried Golden Ticket!', 'amber');
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public triggerRapidBurstScan(): boolean {
    if (this.phase !== 'playing' || !this.isAtScannerBay()) return false;
    const sk = this.getCurrentSkillBonuses();
    if (!sk.hasRapidBurst) {
      this.showToast('Unlock Rapid Stamp in the Skill Tree first!', 'sky');
      return false;
    }
    let count = 0;
    for (let i = 0; i < 8; i++) {
      if (this.heldReceipts.length === 0 && this.trayReceipts.length === 0) break;
      if (!this.isScanning) {
        this.triggerScanOrFire();
      }
      if (this.fireCurrentLaserScan(true)) count++;
    }
    if (count > 0) {
      this.showToast(`Rapid Burst scanned ${count} scrolls!`, 'emerald');
    }
    return count > 0;
  }

  private awardGoldenTicket(x: number, y: number, z: number): void {
    const stats = this.getCurrentStats();
    const sk = this.getCurrentSkillBonuses();
    const bonus = Math.max(
      5,
      Math.round(12 * stats.valueMultiplier * sk.goldenTicketValueMult * 100) / 100,
    );
    this.save.goldenTicketsFound = (this.save.goldenTicketsFound ?? 0) + 1;
    this.awardCash(bonus);
    this.audio.playRegisterBell();
    this.spawnBurst3D(x, y + 0.4, z, 0xfde047, 26, 4.8);
    this.spawnPopup3D(x, y + 1.35, z, `GOLDEN TICKET! +${formatMoney(bonus)}`, '#fef08a');
    this.showToast(`Found a rare Golden Ticket! +${formatMoney(bonus)}`, 'amber');
    this.persistSave();
    this.hudDirty = true;
  }

  private maybeRollGoldenTicket(x: number, y: number, z: number): boolean {
    const sk = this.getCurrentSkillBonuses();
    const radarBonus = this.getMachineLv('ticket_radar') * 0.004;
    const luckyMult = this.boostTimers.lucky_spray > 0 ? 1.8 : 1;
    if (Math.random() < (sk.goldenTicketChance + radarBonus) * luckyMult) {
      this.awardGoldenTicket(x, y, z);
      return true;
    }
    return false;
  }

  public placeOneReceiptOnConveyor(): boolean {
    if (!this.hasConveyor1() || this.heldReceipts.length === 0) return false;
    const hasLine2 = this.getMachineLv('conveyor_belt_2') > 0;
    const target = this.conveyor.getBeltDropTarget(this.px, this.pz, hasLine2);
    const hp = this.conveyor.hopperWorld;
    const line: 0 | 1 = target
      ? target.line
      : hasLine2 && this.conveyor.getItemCount(1) < this.conveyor.getItemCount(0)
        ? 1
        : 0;
    const startT = target ? target.t : 0;
    const targetPos = target
      ? target.worldPos.clone()
      : new THREE.Vector3(hp.x + 0.4, this.conveyor.beltSurfaceY + 0.16, hp.z);

    if (this.conveyor.getItemCount(line) + this.conveyorDropArcs.filter((a) => a.line === line).length >= 28) {
      this.showToast('Conveyor belt is full right now!', 'sky');
      return false;
    }

    const tier = this.heldReceipts.pop()!;
    const price = this.heldPrices.pop() ?? rollReceiptPrice();
    this.handsFullNotified = false;
    const sk = this.getCurrentSkillBonuses();
    const radarBonus = this.getMachineLv('ticket_radar') * 0.004;
    const isTicket = Math.random() < (sk.goldenTicketChance + radarBonus) * 0.6;

    // Launch a satisfying 3D toss animation from your left hand stack onto the conveyor belt!
    this.fpHands.getLeftStackWorldPos(_handPosB);
    const mesh = this.receiptLib.createMesh(tier, this.nextReceiptId++ % 3);
    mesh.position.copy(_handPosB);
    mesh.scale.setScalar(0.55);
    this.scene.add(mesh);

    this.conveyorDropArcs.push({
      tier,
      price,
      line,
      startT,
      isGoldenTicket: isTicket,
      t: 0,
      startPos: _handPosB.clone(),
      targetPos,
      mesh,
    });

    this.conveyor.triggerHopperFlash();
    this.keepPromptTimer = 0;
    this.audio.playPaperRustle();
    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  public dumpHandsToHopper(): boolean {
    return this.placeOneReceiptOnConveyor();
  }

  private findNearestLooseReceipt(maxDist = 3.8): number {
    let bestIdx = -1;
    let bestD = maxDist;
    const eyeY = this.py + 1.0;
    for (let i = 0; i < this.looseReceipts.length; i++) {
      const lr = this.looseReceipts[i];
      const d = Math.hypot(lr.x - this.px, (lr.y - eyeY) * 0.55, lr.z - this.pz);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  /**
   * Raycasts strictly from the center crosshair against every loose receipt AND every
   * individual 3D curled slip on the 1,000,000 mountain so you take EXACTLY the one you look at!
   */
  private findCrosshairReceipt(): TargetedReceipt | null {
    this.raycaster.setFromCamera(this.centerNdc, this.camera);
    this.raycaster.far = this.getCurrentStats().grabReach;

    let best: TargetedReceipt | null = null;
    const looseMeshes = this.looseReceipts.map((r) => r.mesh);
    if (looseMeshes.length > 0) {
      const hits = this.raycaster.intersectObjects(looseMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const idx = this.looseReceipts.findIndex((r) => r.mesh === hit.object);
        if (idx !== -1) {
          const lr = this.looseReceipts[idx];
          best = {
            source: 'loose',
            index: idx,
            tier: lr.tier,
            price: lr.price,
            pos: new THREE.Vector3(lr.x, Math.max(0.14, lr.y), lr.z),
            dist: hit.distance,
          };
        }
      }
    }

    const pileMeshes = Object.values(this.bigPile.tierMeshes);
    const pileHits = this.raycaster.intersectObjects(pileMeshes, false);
    if (pileHits.length > 0) {
      const hit = pileHits[0];
      if (hit.instanceId !== undefined && (!best || hit.distance < best.dist)) {
        const tier = this.bigPile.instanceTiers.get(hit.object as THREE.InstancedMesh);
        if (tier) {
          best = {
            source: 'pile',
            tier,
            price: getDeterministicReceiptPrice(hit.instanceId, tier),
            instanceId: hit.instanceId,
            pos: hit.point.clone(),
            dist: hit.distance,
          };
        }
      }
    }

    return best;
  }

  private canGrabManual(): boolean {
    return this.targetedReceipt !== null || this.isNearBigPile() || this.findNearestLooseReceipt(3.8) !== -1;
  }

  public triggerGrabFromPile(): boolean {
    if (this.phase !== 'playing') return false;
    const stats = this.getCurrentStats();
    const pendingInFlight = this.pickupArcs.length;
    if (this.heldReceipts.length + pendingInFlight >= stats.carryCapacity) {
      if (!this.handsFullNotified) {
        this.handsFullNotified = true;
        this.audio.playBagFull();
        this.spawnPopup3D(this.px, this.py + 2.15, this.pz - 1.2, 'HANDS FULL!', '#fde047');
      }
      return false;
    }

    // Re-evaluate fresh raycast right at click/E press so the EXACT receipt under your crosshair is taken!
    const exact = this.findCrosshairReceipt();

    if (exact && exact.source === 'loose') {
      const lr = this.looseReceipts[exact.index];
      if (lr) {
        this.scene.remove(lr.mesh);
        this.looseReceipts.splice(exact.index, 1);
        if (this.save.pileRemaining > 0) {
          this.save.pileRemaining--;
          this.bigPile.setPileCount(this.save.pileRemaining);
        }
        this.launchPickupArc(lr.tier, lr.price, lr.x, Math.max(0.14, lr.y), lr.z);
        this.targetedReceipt = null;
        this.fpHands.triggerGrab();
        this.hudDirty = true;
        this.emitHud(true);
        return true;
      }
    }

    if (exact && exact.source === 'pile') {
      if (this.bigPile.takeInstance(exact.tier, exact.instanceId)) {
        if (this.save.pileRemaining > 0) {
          this.save.pileRemaining--;
          this.bigPile.setPileCount(this.save.pileRemaining);
        }
        this.launchPickupArc(exact.tier, exact.price, exact.pos.x, exact.pos.y, exact.pos.z);
        this.targetedReceipt = null;
        this.fpHands.triggerGrab();
        this.hudDirty = true;
        this.emitHud(true);
        return true;
      }
    }

    // Fallback when looking slightly off a slip while standing beside loose receipts: take nearest exact loose receipt!
    const nearIdx = this.findNearestLooseReceipt(3.8);
    if (nearIdx !== -1) {
      const lr = this.looseReceipts[nearIdx];
      this.scene.remove(lr.mesh);
      this.looseReceipts.splice(nearIdx, 1);
      if (this.save.pileRemaining > 0) {
        this.save.pileRemaining--;
        this.bigPile.setPileCount(this.save.pileRemaining);
      }
      this.launchPickupArc(lr.tier, lr.price, lr.x, Math.max(0.14, lr.y), lr.z);
      this.targetedReceipt = null;
      this.fpHands.triggerGrab();
      this.hudDirty = true;
      this.emitHud(true);
      return true;
    }

    // Fallback right against the 1M mountain surface (still takes 1 exact receipt!)
    if (this.isNearBigPile() && this.save.pileRemaining > 0) {
      this.save.pileRemaining--;
      this.bigPile.setPileCount(this.save.pileRemaining);
      const tier = this.pickTierWithSkills();
      const price = rollReceiptPrice();
      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const sx = THREE.MathUtils.clamp(this.px + fwdX * 1.6, BIG_PILE_POS.x - this.bigPile.moundRadius + 0.4, BIG_PILE_POS.x + this.bigPile.moundRadius - 0.4);
      const sz = THREE.MathUtils.clamp(this.pz + fwdZ * 1.6, BIG_PILE_POS.z - this.bigPile.moundRadius + 0.4, BIG_PILE_POS.z + this.bigPile.moundRadius - 0.4);
      const sy = this.getGroundY(sx, sz) + 0.22;
      this.launchPickupArc(tier, price, sx, sy, sz);
      this.fpHands.triggerGrab();
      this.hudDirty = true;
      this.emitHud(true);
      return true;
    }

    return false;
  }

  public triggerScanOrFire(): boolean {
    if (this.phase !== 'playing' || !this.isAtScannerBay()) return false;
    if (!this.isScanning) {
      const hasHands = this.heldReceipts.length > 0;
      const hasTray = this.trayReceipts.length > 0;
      if (!hasHands && !hasTray) return false;
      this.scanSource = hasHands ? 'hands' : 'tray';
      this.isScanning = true;
      this.scanBatchEarned = 0;
      this.scanBatchCount = 0;
      this.lastScanResult = 'none';
      this.prepareNextBarcodeScan();
      this.audio.playPaperRustle();
      this.hudDirty = true;
      this.emitHud(true);
      return true;
    }

    // Already actively scanning! Fire the optical laser right now!
    return this.fireCurrentLaserScan(false);
  }

  private prepareNextBarcodeScan(): void {
    this.activeBarcodeSeed++;
    this.activeLaserPos = 0.08;
    this.activeLaserDir = 1;
    const sk = this.getCurrentSkillBonuses();
    const halfWidth = Math.min(0.34, (this.save.gear?.neon_watch ? 0.18 : 0.12) + sk.sweetSpotHalfBonus);
    const critHalf = Math.min(0.11, 0.045 + sk.critHalfBonus);
    const center = 0.34 + Math.random() * 0.32;
    this.activeSweetMin = Math.max(0.08, center - halfWidth);
    this.activeSweetMax = Math.min(0.92, center + halfWidth);
    this.activeCritMin = Math.max(this.activeSweetMin + 0.02, center - critHalf);
    this.activeCritMax = Math.min(this.activeSweetMax - 0.02, center + critHalf);
    this.activeAutoTimer = 0;
  }

  private fireCurrentLaserScan(fromAuto: boolean): boolean {
    if (!this.isScanning) return false;
    const activeArr = this.scanSource === 'hands' ? this.heldReceipts : this.trayReceipts;
    if (activeArr.length === 0) {
      const fallbackArr = this.heldReceipts.length > 0 ? this.heldReceipts : this.trayReceipts;
      if (fallbackArr.length === 0) {
        this.isScanning = false;
        this.hudDirty = true;
        return false;
      }
      this.scanSource = this.heldReceipts.length > 0 ? 'hands' : 'tray';
    }
    const list = this.scanSource === 'hands' ? this.heldReceipts : this.trayReceipts;
    const priceList = this.scanSource === 'hands' ? this.heldPrices : this.trayPrices;
    const tier = list.pop()!;
    const receiptPrice = priceList.pop() ?? rollReceiptPrice();
    this.handsFullNotified = false;
    this.scanCombo++;
    this.scanComboTimer = 4.6;
    this.scanBatchCount++;

    const crit = !fromAuto && isLaserInSweetSpot(this.activeLaserPos, this.activeCritMin, this.activeCritMax);
    const perfect = !crit && !fromAuto && isLaserInSweetSpot(this.activeLaserPos, this.activeSweetMin, this.activeSweetMax);
    const rawVal = this.computeReceiptValue(tier, this.scanCombo, perfect || crit, receiptPrice);
    const value = crit ? Math.round(rawVal * 1.9 * 100) / 100 : rawVal;
    if (this.scanCombo > (this.save.bestCombo ?? 0)) {
      this.save.bestCombo = this.scanCombo;
    }
    this.lastScanResult = crit ? 'crit' : perfect ? 'perfect' : 'good';
    this.lastScanPayout = value;

    this.fpHands.triggerScanSwipe();
    const mesh = this.receiptLib.createMesh(tier, this.scanBatchCount % 3);
    const startX = this.px;
    const startY = 1.24;
    const startZ = this.pz - 0.36;
    mesh.position.set(startX, startY, startZ);
    mesh.scale.setScalar(0.85);
    this.scene.add(mesh);

    this.flyingReceipts.push({
      tier,
      stage: 'toGlass',
      t: 0,
      startX,
      startY,
      startZ,
      value,
      perfect,
      scannedNumber: this.scanBatchCount,
      remainingAfter: this.heldReceipts.length + this.trayReceipts.length,
      mesh,
    });

    if (this.heldReceipts.length === 0 && this.trayReceipts.length === 0) {
      this.isScanning = false;
    } else if (list.length === 0) {
      this.scanSource = this.heldReceipts.length > 0 ? 'hands' : 'tray';
      this.prepareNextBarcodeScan();
    } else {
      this.prepareNextBarcodeScan();
    }

    this.hudDirty = true;
    this.emitHud(true);
    return true;
  }

  private isAtScannerBay(): boolean {
    const b = this.scanner.scanBayBounds;
    return this.px >= b.minX - 0.55 && this.px <= b.maxX + 0.55 && this.pz >= b.minZ - 0.35 && this.pz <= b.maxZ + 1.05;
  }

  private getGroundY(x: number, z: number): number {
    const moundElev = getPileElevationAt(
      x,
      z,
      BIG_PILE_POS.x,
      BIG_PILE_POS.z,
      this.bigPile.moundRadius,
      this.bigPile.getCurrentPeakHeight(),
    );
    if (moundElev > 0) {
      return PALLET_DECK_Y + moundElev + 0.04;
    }
    if (
      Math.abs(x - BIG_PILE_POS.x) <= PALLET_HALF_W &&
      Math.abs(z - BIG_PILE_POS.z) <= PALLET_HALF_D
    ) {
      return PALLET_DECK_Y;
    }
    return 0;
  }

  private isNearBigPile(): boolean {
    const halfW = PALLET_HALF_W + 2.6;
    const halfD = PALLET_HALF_D + 2.6;
    return (
      Math.abs(this.px - BIG_PILE_POS.x) <= halfW &&
      Math.abs(this.pz - BIG_PILE_POS.z) <= halfD
    );
  }

  private getHeldValue(): number {
    let sum = 0;
    for (let i = 0; i < this.heldReceipts.length; i++) {
      sum += this.computeReceiptValue(
        this.heldReceipts[i],
        this.scanCombo + i + 1,
        false,
        this.heldPrices[i] ?? 0.5,
      );
    }
    return Math.round(sum * 100) / 100;
  }

  private seedLooseReceipts(): void {
    for (const lr of this.looseReceipts) this.scene.remove(lr.mesh);
    this.looseReceipts = [];
    for (let i = 0; i < LOOSE_RECEIPT_COUNT; i++) {
      this.spawnLooseReceipt(i);
    }
  }

  private spawnLooseReceipt(idx?: number): void {
    if (this.looseReceipts.length >= MAX_LOOSE_RECEIPTS) return;
    const i = idx ?? this.nextReceiptId;
    const ang = (i * 2.39996 + Math.random() * 0.4) % (Math.PI * 2);
    // Spill across both the lower/mid mountain slope AND the wide floor sea around the pallet
    const onSkirt = i % 2 === 0;
    const dist = onSkirt ? 8.5 + Math.random() * 11.5 : 19.0 + Math.random() * 7.5;
    let rx = BIG_PILE_POS.x + Math.cos(ang) * dist;
    let rz = BIG_PILE_POS.z + Math.sin(ang) * dist;
    rx = THREE.MathUtils.clamp(rx, -STORE_WIDTH / 2 + 1.4, SCANNER_POS.x - 4.4);
    rz = THREE.MathUtils.clamp(rz, -STORE_DEPTH / 2 + 1.4, STORE_DEPTH / 2 - 1.4);
    const ry = this.getGroundY(rx, rz) + 0.09 + Math.random() * 0.08;
    const tier = this.pickTierWithSkills();
    const price = rollReceiptPrice();
    const mesh = this.receiptLib.createMesh(tier, i % 3);
    const rotY = Math.random() * Math.PI * 2;
    const rotX = (Math.random() - 0.5) * 0.28;
    const rotZ = (Math.random() - 0.5) * 0.28;
    mesh.position.set(rx, ry, rz);
    mesh.rotation.set(rotX, rotY, rotZ);
    this.scene.add(mesh);
    this.looseReceipts.push({
      id: this.nextReceiptId++,
      tier,
      price,
      x: rx,
      y: ry,
      z: rz,
      vx: 0,
      vy: 0,
      vz: 0,
      rotX,
      rotY,
      rotZ,
      vRotX: 0,
      vRotZ: 0,
      phase: Math.random() * Math.PI * 2,
      mesh,
    });
  }

  private clearPickupArcs(): void {
    for (const a of this.pickupArcs) this.scene.remove(a.mesh);
    this.pickupArcs = [];
  }

  private clearConveyorDropArcs(): void {
    for (const a of this.conveyorDropArcs) this.scene.remove(a.mesh);
    this.conveyorDropArcs = [];
  }

  private clearFlyingReceipts(): void {
    for (const f of this.flyingReceipts) this.scene.remove(f.mesh);
    this.flyingReceipts = [];
  }

  /**
   * Launches a real 3D curled receipt from the pile / floor -> reaching right hand -> left stack!
   */
  private launchPickupArc(tier: ReceiptTier, price: number, sx: number, sy: number, sz: number): void {
    const mesh = this.receiptLib.createMesh(tier, this.nextReceiptId++ % 3);
    mesh.position.set(sx, sy, sz);
    mesh.scale.setScalar(0.75);
    this.scene.add(mesh);
    this.audio.playPaperRustle();
    const pCol =
      tier === 'vip_gold' ? 0xfacc15 : tier === 'hardware' ? 0xf59e0b : tier === 'grocery' ? 0x38bdf8 : 0xf8fafc;
    this.spawnBurst3D(sx, sy, sz, pCol, tier === 'vip_gold' ? 12 : 4, 2.4);

    this.pickupArcs.push({
      tier,
      price,
      stage: 'toRightHand',
      t: 0,
      startPos: new THREE.Vector3(sx, sy, sz),
      midPos: new THREE.Vector3(),
      mesh,
    });
    this.fpHands.triggerGrab();
  }

  private finalizeReceiptInHand(tier: ReceiptTier, price: number): void {
    const stats = this.getCurrentStats();
    if (this.heldReceipts.length >= stats.carryCapacity) return;
    this.heldReceipts.push(tier);
    this.heldPrices.push(price);
    this.lastPickedTier = tier;
    this.lastPickedSeq++;
    this.keepPromptTimer = 5.5;
    this.fpHands.triggerTuck();
    this.spawnPopup3D(this.px, this.py + 2.0, this.pz - 2.2, `+${formatMoney(price)}`, '#fde68a');
    this.maybeRollGoldenTicket(this.px, this.py + 1.4, this.pz);
    this.hudDirty = true;
  }

  private awardCash(amount: number): void {
    const mult = this.boostTimers.frenzy_siren > 0 ? 2 : 1;
    const finalAmount = Math.round(amount * mult * 100) / 100;
    this.save.cash = Math.round((this.save.cash + finalAmount) * 100) / 100;
    this.save.lifetimeCash = Math.round((this.save.lifetimeCash + finalAmount) * 100) / 100;
    this.cashHistory.push({ time: this.simTime, amount: finalAmount });
    this.hudDirty = true;
  }

  // --- Events ---
  private readonly onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startGame();
      }
      return;
    }
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.cancelBuildModes()) return;
      if (this.phase === 'playing') this.pauseGame();
      else if (this.phase === 'paused') this.resumeGame();
      return;
    }
    if (this.phase !== 'playing') return;
    if (code === 'KeyE') {
      e.preventDefault();
      if (e.repeat) return; // Never let OS auto-repeat spam E in <1s!
      this.eHeld = true;
      this.triggerPrimaryAction(false);
      return;
    }
    if (code === 'KeyK') {
      e.preventDefault();
      if (e.repeat) return;
      this.keepReceiptInHand();
      return;
    }
    if (code === 'KeyX') {
      e.preventDefault();
      this.toggleCableMode();
      return;
    }
    if (code === 'KeyF') {
      e.preventDefault();
      this.triggerLeafBlower();
      return;
    }
    if (code === 'KeyV') {
      e.preventDefault();
      this.triggerOverdrive();
      return;
    }
    if (code === 'KeyR') {
      e.preventDefault();
      this.triggerTicketRadar();
      return;
    }
    if (code === 'Space') {
      e.preventDefault();
      if (this.isScanning) {
        this.fireCurrentLaserScan(false);
      } else if (this.onGround && this.kittyCutscenePhase === 'none') {
        this.pvy = Math.max(JUMP_VEL, this.getCurrentStats().jumpVelocity);
        this.onGround = false;
      }
      return;
    }
    if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'ArrowLeft' || code === 'ArrowRight') {
      e.preventDefault();
    }
    this.keys.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    if (e.code === 'KeyE') this.eHeld = false;
    this.keys.delete(e.code);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.draggingLook || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = this.save.settings?.mouseSensitivity ?? 1.0;
    const ySign = this.save.settings?.invertY ? -1 : 1;
    this.yaw -= dx * 0.0046 * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0042 * sens * ySign, -0.85, 0.72);
  };

  private readonly onPointerUp = () => {
    this.draggingLook = false;
  };

  private readonly onContextMenu = (e: MouseEvent) => e.preventDefault();

  private readonly onBlur = () => {
    this.keys.clear();
    this.eHeld = false;
    this.draggingLook = false;
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  private handleResize(): void {
    const w = Math.max(320, this.container.clientWidth || window.innerWidth);
    const h = Math.max(240, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    const high = this.save.settings?.graphicsQuality === 'high' && !this.isSoftwareGl;
    this.renderer.setPixelRatio(high ? Math.min(window.devicePixelRatio || 1, 2) : 1);
  }

  // --- Collisions ---
  private isWalkable(x: number, z: number): boolean {
    const halfW = STORE_WIDTH / 2 - 1.0;
    const halfD = STORE_DEPTH / 2 - 1.0;
    if (x < -halfW || x > halfW || z < -halfD || z > halfD) return false;

    const sc = this.scanner.collider;
    if (
      x > sc.minX - PLAYER_RADIUS &&
      x < sc.maxX + PLAYER_RADIUS &&
      z > sc.minZ - PLAYER_RADIUS &&
      z < sc.maxZ + PLAYER_RADIUS
    ) {
      return false;
    }

    if (this.bigPile.coreRadius > 0 && Math.hypot(x - BIG_PILE_POS.x, z - BIG_PILE_POS.z) < this.bigPile.coreRadius + 0.55) {
      return false;
    }
    return true;
  }

  // --- Simulation Loop ---
  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(this.tick, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 6);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private readonly tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private step(dt: number): void {
    this.simTime += dt;
    if (this.phase === 'paused') return;

    const stats = this.getCurrentStats();

    // Tick down boosts, cooldowns, and toast timers
    if (this.boostTimers.coffee > 0) this.boostTimers.coffee = Math.max(0, this.boostTimers.coffee - dt);
    if (this.boostTimers.lucky_spray > 0) this.boostTimers.lucky_spray = Math.max(0, this.boostTimers.lucky_spray - dt);
    if (this.boostTimers.frenzy_siren > 0) this.boostTimers.frenzy_siren = Math.max(0, this.boostTimers.frenzy_siren - dt);
    if (this.blowerCooldown > 0) this.blowerCooldown = Math.max(0, this.blowerCooldown - dt);
    if (this.crankBoostTimer > 0) this.crankBoostTimer = Math.max(0, this.crankBoostTimer - dt);
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    if (this.overdriveCooldown > 0) this.overdriveCooldown = Math.max(0, this.overdriveCooldown - dt);
    if (this.radarCooldown > 0) this.radarCooldown = Math.max(0, this.radarCooldown - dt);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0 && this.toastText !== null) {
        this.toastText = null;
        this.hudDirty = true;
      }
    }
    if (this.shopErrorTimer > 0) {
      this.shopErrorTimer -= dt;
      if (this.shopErrorTimer <= 0 && this.shopErrorText !== null) {
        this.shopErrorText = null;
        this.hudDirty = true;
      }
    }
    if (this.keepPromptTimer > 0) {
      this.keepPromptTimer = Math.max(0, this.keepPromptTimer - dt);
      if (this.keepPromptTimer <= 0) this.hudDirty = true;
    }
    if (this.heldReceipts.length === 0 && this.keepPromptTimer > 0) {
      this.keepPromptTimer = 0;
      this.hudDirty = true;
    }

    // Mystery Crate rain queue
    if (this.rainQueue > 0) {
      this.rainTimer -= dt;
      if (this.rainTimer <= 0) {
        this.rainTimer = 0.06;
        this.rainQueue--;
        this.spawnLooseReceipt(this.nextReceiptId);
        const lr = this.looseReceipts[this.looseReceipts.length - 1];
        if (lr) {
          lr.y = 26.5 + Math.random() * 4.0;
          lr.vy = -2.5 - Math.random() * 3.0;
          lr.mesh.position.y = lr.y;
          if (this.boostTimers.lucky_spray > 0) {
            lr.tier = this.pickTierWithSkills(Math.random, true);
          }
        }
      }
    }

    this.fantasyDecor.update(dt, this.jukeboxLightsOn || this.boostTimers.frenzy_siren > 0);
    this.factoryMachines.update(dt);
    this.powerGrid.update(dt);
    if (this.phase === 'playing' && this.placementKind) {
      const target = this.getPlacementTarget();
      this.powerGrid.setPlacementGhost(this.placementKind, target.x, target.z, target.valid);
    } else {
      this.powerGrid.setPlacementGhost(null, 0, 0, false);
    }
    if (this.phase === 'playing' && this.cableMode && this.cableStartKey) {
      const near = this.findNearestSocketKey(5.8);
      const handPos = new THREE.Vector3(this.px - Math.sin(this.yaw) * 1.1, this.py + 1.25, this.pz - Math.cos(this.yaw) * 1.1);
      const endPos = near && near.key !== this.cableStartKey ? near.pos : handPos;
      const startPos = getSocketPos(this.cableStartKey, this.save.placedNodes);
      const dist = startPos ? startPos.distanceTo(endPos) : 999;
      this.powerGrid.setCablePreview(this.cableStartKey, endPos, dist <= (this.save.cableMetersStock ?? 0) + 0.05);
    } else {
      this.powerGrid.setCablePreview(null, null, false);
    }
    this.shopAndKitty.update(dt, this.nearShopStand);

    const cutoff = this.simTime - 4.0;
    while (this.cashHistory.length > 0 && this.cashHistory[0].time < cutoff) {
      this.cashHistory.shift();
    }
    if (this.scanComboTimer > 0) {
      this.scanComboTimer -= dt;
      if (this.scanComboTimer <= 0) this.scanCombo = 0;
    }

    if (this.phase === 'title') {
      this.titleHuman.update(dt);
    } else {
      // Advance hold-E deliberate cooldown & trigger only when ready
      if (this.interactCooldown > 0) this.interactCooldown = Math.max(0, this.interactCooldown - dt);
      if (this.eHeld && this.interactCooldown <= 0 && this.kittyCutscenePhase === 'none') {
        this.triggerPrimaryAction(true);
      }

      // Advance cinematic Twinkles 100-receipt cutscene
      if (this.kittyCutscenePhase !== 'none') {
        this.kittyCutsceneTimer += dt;
        if (this.kittyCutscenePhase === 'alarm' && this.kittyCutsceneTimer >= 2.6) {
          this.kittyCutscenePhase = 'blackout';
          this.shopAndKitty.setCutsceneMode('blackout');
          this.hudDirty = true;
        } else if (this.kittyCutscenePhase === 'blackout' && this.kittyCutsceneTimer >= 3.45) {
          this.kittyCutscenePhase = 'reveal';
          this.shopAndKitty.setCutsceneMode('reveal');
          this.shopAndKitty.setKittyState(true, Boolean(this.save.kittyUnlocked));
          if (!this.kittyMeowPlayed) {
            this.kittyMeowPlayed = true;
            this.audio.playKittyMeow();
            const kw = this.shopAndKitty.kittyWorld;
            this.spawnBurst3D(kw.x, kw.y + 0.5, kw.z, 0xfda4af, 26, 3.6);
          }
          this.hudDirty = true;
        } else if (this.kittyCutscenePhase === 'reveal' && this.kittyCutsceneTimer >= 6.8) {
          this.kittyCutscenePhase = 'none';
          this.showKittyReveal = false;
          this.shopAndKitty.setCutsceneMode('none');
          this.showToast('Twinkles is waiting on your Scan Altar table! Click Twinkles to unlock ($10,000)!', 'amber');
          this.hudDirty = true;
        }
      } else {
        // Carrying receipts never slows down walking speed.
        this.stepFirstPersonMovement(dt, stats.walkSpeed);
      }

      // Summit reached tracking for the towering 24m mountain
      if (this.py >= 21.0 && (this.save.summitReached ?? 0) === 0) {
        this.save.summitReached = 1;
        this.showToast('You reached the summit of the 24m mountain!', 'amber');
        this.checkGoals();
      }

      this.stepReceiptPickup(dt, stats);
      this.stepPickupArcs(dt);
      this.stepConveyorDropArcs(dt);
      this.stepActiveScanning(dt, stats);
      this.stepBots(dt, stats);
      this.stepConveyors(dt);
      this.targetScanAccum += dt;
      if (this.targetScanAccum >= 0.08 && !this.isScanning) {
        this.targetScanAccum = 0;
        const prev = this.targetedReceipt;
        const next = this.findCrosshairReceipt();
        this.targetedReceipt = next;
        if (prev?.tier !== next?.tier || (prev === null) !== (next === null)) {
          this.hudDirty = true;
        }
      }
    }

    this.looseRespawnTimer += dt;
    if (this.looseRespawnTimer >= 1.2 && this.looseReceipts.length < LOOSE_RECEIPT_COUNT) {
      this.looseRespawnTimer = 0;
      this.spawnLooseReceipt();
    }

    // Subtle visual fullness tied directly to remaining 1,000,000 pile count
    this.bigPile.setFillRatio(0.92 + (this.save.pileRemaining / PILE_TOTAL) * 0.08);
    this.bigPile.update(dt);

    const topTrayTier = this.trayReceipts.length > 0 ? this.trayReceipts[this.trayReceipts.length - 1] : 'standard';
    this.scanner.setTrayCount(this.trayReceipts.length, TRAY_CAPACITY, topTrayTier);
    this.scanner.setReceiptsLeft(this.save.pileRemaining);

    const atScannerWithReceipts =
      this.phase === 'playing' &&
      this.isAtScannerBay() &&
      (this.heldReceipts.length > 0 || this.trayReceipts.length > 0);
    const screenTotal = this.isScanning
      ? formatMoney(this.scanBatchEarned)
      : this.heldReceipts.length > 0
        ? formatMoney(this.getHeldValue())
        : this.lastScanTotalText;
    this.scanner.update(
      dt,
      atScannerWithReceipts,
      this.isScanning,
      this.heldReceipts.length + this.trayReceipts.length,
      screenTotal,
      this.isScanning ? this.activeLaserPos : null,
    );

    const moveSpeed01 = THREE.MathUtils.clamp(
      Math.hypot(this.pvx, this.pvz) / Math.max(0.1, stats.walkSpeed),
      0,
      1,
    );
    const currentScanTier = this.getActiveScanTier();
    this.fpHands.setScanHover(this.isScanning, currentScanTier, this.activeLaserPos);
    this.fpHands.update(dt, moveSpeed01, this.heldReceipts, stats.carryCapacity);

    this.stepFlyingReceipts(dt);
    this.stepParticlesAndPopups(dt);
    this.updateCamera(dt);

    if (this.phase === 'playing') {
      this.autosaveTimer += dt;
      if (this.autosaveTimer >= 5) {
        this.autosaveTimer = 0;
        this.persistSave();
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudDirty || this.hudEmitAccum >= 0.08) {
      this.emitHud(false);
    }
  }

  private getActiveScanTier(): ReceiptTier {
    if (this.scanSource === 'hands' && this.heldReceipts.length > 0) {
      return this.heldReceipts[this.heldReceipts.length - 1];
    }
    if (this.trayReceipts.length > 0) {
      return this.trayReceipts[this.trayReceipts.length - 1];
    }
    return 'standard';
  }

  private stepFirstPersonMovement(dt: number, walkSpeed: number): void {
    if (this.keys.has('KeyQ')) this.yaw += dt * 1.9;
    if (this.keys.has('KeyC')) this.yaw -= dt * 1.9;

    const inRight =
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) -
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const inFwd =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);

    const cos = Math.cos(this.yaw);
    const sin = Math.sin(this.yaw);
    let vx = inRight * cos - inFwd * sin;
    let vz = -inRight * sin - inFwd * cos;
    const len = Math.hypot(vx, vz);
    if (len > 0.01) {
      vx = (vx / len) * walkSpeed;
      vz = (vz / len) * walkSpeed;
    }

    const accel = 14;
    this.pvx += (vx - this.pvx) * (1 - Math.exp(-accel * dt));
    this.pvz += (vz - this.pvz) * (1 - Math.exp(-accel * dt));

    const nx = this.px + this.pvx * dt;
    const nz = this.pz + this.pvz * dt;
    if (this.isWalkable(nx, this.pz)) this.px = nx;
    if (this.isWalkable(this.px, nz)) this.pz = nz;

    const spd = Math.hypot(this.pvx, this.pvz);
    if (spd > 0.25 && this.onGround) {
      this.walkBobPhase += dt * (4 + spd * 1.15);
      const s = Math.sin(this.walkBobPhase) >= 0 ? 1 : -1;
      if (s !== this.lastStepSinSign) {
        this.lastStepSinSign = s;
        const onPile = this.getGroundY(this.px, this.pz) > PALLET_DECK_Y + 0.15;
        this.audio.playFootstep(onPile);
      }
    }

    // Vertical climbing & jumping physics over the colossal receipt mountain!
    const groundY = this.getGroundY(this.px, this.pz);
    if (!this.onGround || this.py > groundY + 0.02) {
      this.pvy -= GRAVITY * dt;
      this.py += this.pvy * dt;
      if (this.py <= groundY) {
        this.py = groundY;
        this.pvy = 0;
        this.onGround = true;
      }
    } else {
      // Smoothly follow both uphill and downhill mound contours while walking!
      this.py = groundY;
      this.pvy = 0;
      this.onGround = true;
    }

    // Subtle tactile paper rustle + fluttering bursts when wading across the mountain!
    if (groundY > PALLET_DECK_Y + 0.25 && spd > 1.2) {
      this.moundRustleTimer += dt;
      if (this.moundRustleTimer >= 0.34) {
        this.moundRustleTimer = 0;
        this.spawnBurst3D(this.px, this.py + 0.18, this.pz, 0xf8fafc, 3, 2.2);
      }
    }
  }

  private stepReceiptPickup(dt: number, _stats: ReturnType<typeof computeStats>): void {
    // NO AUTO-PICKUP! Players physically push/scatter receipts by walking into them,
    // and press [E] whenever they want to grab slips into their hands.
    const halfW = STORE_WIDTH / 2 - 0.85;
    const halfD = STORE_DEPTH / 2 - 0.85;
    const sc = this.scanner.collider;

    for (let i = 0; i < this.looseReceipts.length; i++) {
      const lr = this.looseReceipts[i];
      lr.phase += dt * 1.8;

      // Apply push impulse when player body passes near the receipt
      const verticalOverlap = Math.abs(this.py - lr.y) < 1.85;
      if (verticalOverlap) {
        const push = computePushImpulse(this.px, this.pz, this.pvx, this.pvz, lr.x, lr.z, 1.35);
        if (push) {
          lr.vx += push.ix * Math.min(1, dt * 10);
          lr.vz += push.iz * Math.min(1, dt * 10);
          lr.vy = Math.max(lr.vy, push.iy * 0.85);
          lr.vRotX += (push.iz * 1.9 + (Math.random() - 0.5) * 1.4) * dt * 6;
          lr.vRotZ -= (push.ix * 1.9 + (Math.random() - 0.5) * 1.4) * dt * 6;
          if (Math.hypot(this.pvx, this.pvz) > 0.6) {
            this.audio.playPushRustle();
          }
        }
      }

      // Gravity + gentle slope slide when airborne or sliding across the colossal mound
      const supportY = this.getGroundY(lr.x, lr.z) + 0.08;
      if (lr.y > supportY + 0.01 || lr.vy > 0) {
        lr.vy -= 14.5 * dt;
        lr.y += lr.vy * dt;
        if (lr.y <= supportY) {
          lr.y = supportY;
          if (lr.vy < -1.4) {
            lr.vy = -lr.vy * 0.24;
          } else {
            lr.vy = 0;
          }
          lr.vx *= 0.82;
          lr.vz *= 0.82;
          lr.vRotX *= 0.55;
          lr.vRotZ *= 0.55;
        }
      } else {
        lr.y = supportY;
        // Let pushed receipts gently settle down steep slopes of the mountain
        const dxM = lr.x - BIG_PILE_POS.x;
        const dzM = lr.z - BIG_PILE_POS.z;
        const rM = Math.hypot(dxM, dzM);
        if (supportY > PALLET_DECK_Y + 0.15 && rM > 0.35 && Math.hypot(lr.vx, lr.vz) > 0.35) {
          lr.vx += (dxM / rM) * 3.8 * dt;
          lr.vz += (dzM / rM) * 3.8 * dt;
        }
      }

      lr.x += lr.vx * dt;
      lr.z += lr.vz * dt;
      lr.vx *= Math.pow(0.86, dt * 60);
      lr.vz *= Math.pow(0.86, dt * 60);

      // Keep inside store walls
      if (lr.x < -halfW) {
        lr.x = -halfW;
        lr.vx = Math.abs(lr.vx) * 0.45;
      } else if (lr.x > halfW) {
        lr.x = halfW;
        lr.vx = -Math.abs(lr.vx) * 0.45;
      }
      if (lr.z < -halfD) {
        lr.z = -halfD;
        lr.vz = Math.abs(lr.vz) * 0.45;
      } else if (lr.z > halfD) {
        lr.z = halfD;
        lr.vz = -Math.abs(lr.vz) * 0.45;
      }

      // Bounce lightly off checkout scanner counter
      if (
        lr.x > sc.minX - 0.28 &&
        lr.x < sc.maxX + 0.28 &&
        lr.z > sc.minZ - 0.28 &&
        lr.z < sc.maxZ + 0.28
      ) {
        lr.x = sc.minX - 0.3;
        lr.vx = -Math.abs(lr.vx) * 0.5 - 0.6;
      }

      // Tumble orientation when pushed/airborne, settle smoothly flat against floor
      const airborne = lr.y > supportY + 0.05;
      if (airborne) {
        lr.rotX += lr.vRotX * dt;
        lr.rotZ += lr.vRotZ * dt;
      } else {
        lr.rotX *= Math.pow(0.82, dt * 60);
        lr.rotZ *= Math.pow(0.82, dt * 60);
      }
      lr.vRotX *= Math.pow(0.88, dt * 60);
      lr.vRotZ *= Math.pow(0.88, dt * 60);

      lr.mesh.position.set(lr.x, lr.y + (airborne ? 0 : Math.sin(lr.phase) * 0.008), lr.z);
      lr.mesh.rotation.set(lr.rotX, lr.rotY, lr.rotZ);
    }
  }

  private stepPickupArcs(dt: number): void {
    this.fpHands.getRightHandWorldPos(_handPosA);
    this.fpHands.getLeftStackWorldPos(_handPosB);

    for (let i = this.pickupArcs.length - 1; i >= 0; i--) {
      const arc = this.pickupArcs[i];
      if (arc.stage === 'toRightHand') {
        arc.t += dt * 4.2;
        const p = Math.min(1, arc.t);
        const e = 1 - Math.pow(1 - p, 2);
        arc.mesh.position.lerpVectors(arc.startPos, _handPosA, e);
        arc.mesh.position.y += Math.sin(p * Math.PI) * 0.32;
        arc.mesh.rotation.set(p * 1.6, this.yaw + p * 0.8, Math.sin(p * Math.PI) * 0.25);
        arc.mesh.scale.setScalar(THREE.MathUtils.lerp(0.68, 0.34, e));
        if (arc.t >= 1) {
          arc.stage = 'toLeftStack';
          arc.t = 0;
          arc.midPos.copy(_handPosA);
        }
      } else {
        arc.t += dt * 5.8;
        const p = Math.min(1, arc.t);
        const e = 1 - Math.pow(1 - p, 2);
        arc.mesh.position.lerpVectors(arc.midPos, _handPosB, e);
        arc.mesh.position.y += Math.sin(p * Math.PI) * 0.12;
        arc.mesh.rotation.set(0.22, this.yaw - 0.18, 0);
        arc.mesh.scale.setScalar(0.32);
        if (arc.t >= 1) {
          this.scene.remove(arc.mesh);
          this.pickupArcs.splice(i, 1);
          this.finalizeReceiptInHand(arc.tier, arc.price);
        }
      }
    }
  }

  private stepConveyorDropArcs(dt: number): void {
    for (let i = this.conveyorDropArcs.length - 1; i >= 0; i--) {
      const arc = this.conveyorDropArcs[i];
      arc.t += dt * 3.1;
      const p = Math.min(1, arc.t);
      const ease = 1 - Math.pow(1 - p, 2);
      arc.mesh.position.lerpVectors(arc.startPos, arc.targetPos, ease);
      arc.mesh.position.y += Math.sin(p * Math.PI) * 0.72;
      arc.mesh.rotation.set(p * 2.2, this.yaw + p * 1.4, Math.sin(p * Math.PI) * 0.35);
      arc.mesh.scale.setScalar(THREE.MathUtils.lerp(0.55, 0.85, ease));
      if (p >= 1) {
        this.scene.remove(arc.mesh);
        this.conveyorDropArcs.splice(i, 1);
        this.conveyor.spawnItem(arc.line, arc.tier, arc.isGoldenTicket, arc.price, arc.startT);
        this.spawnBurst3D(arc.targetPos.x, arc.targetPos.y + 0.1, arc.targetPos.z, 0xfb923c, 5, 2.0);
        this.hudDirty = true;
      }
    }
  }

  private stepActiveScanning(dt: number, stats: ReturnType<typeof computeStats>): void {
    const atScanner = this.isAtScannerBay();
    if (!atScanner || (this.heldReceipts.length === 0 && this.trayReceipts.length === 0)) {
      if (this.isScanning) {
        this.isScanning = false;
        this.hudDirty = true;
      }
      return;
    }

    if (!this.isScanning) return;

    // Sweep real optical laser cleanly back and forth across the barcode!
    const sweepSpeed = 1.0 + Math.min(1.4, (stats.scanRatePerSec - 3.4) * 0.14);
    this.activeLaserPos += this.activeLaserDir * dt * sweepSpeed;
    if (this.activeLaserPos >= 0.96) {
      this.activeLaserPos = 0.96;
      this.activeLaserDir = -1;
    } else if (this.activeLaserPos <= 0.04) {
      this.activeLaserPos = 0.04;
      this.activeLaserDir = 1;
    }

    if (this.autoScan) {
      this.activeAutoTimer += dt * (stats.scanRatePerSec * 0.45);
      if (this.activeAutoTimer >= 1) {
        this.activeAutoTimer = 0;
        this.fireCurrentLaserScan(true);
      }
    }
  }

  private stepFlyingReceipts(dt: number): void {
    const glass = this.scanner.scannerGlassWorld;
    for (let i = this.flyingReceipts.length - 1; i >= 0; i--) {
      const fr = this.flyingReceipts[i];
      if (fr.stage === 'toGlass') {
        fr.t += dt * 4.8;
        const p = Math.min(1, fr.t);
        const e = 1 - Math.pow(1 - p, 2);
        fr.mesh.position.set(
          THREE.MathUtils.lerp(fr.startX, glass.x - 0.55, e),
          THREE.MathUtils.lerp(fr.startY, glass.y + 0.14, e) + Math.sin(p * Math.PI) * 0.42,
          THREE.MathUtils.lerp(fr.startZ, glass.z, e),
        );
        fr.mesh.rotation.set(0, Math.PI / 2, Math.sin(p * Math.PI) * 0.18);
        if (fr.t >= 1) {
          fr.stage = 'acrossLaser';
          fr.t = 0;
        }
      } else if (fr.stage === 'acrossLaser') {
        fr.t += dt * 4.8;
        const p = Math.min(1, fr.t);
        fr.mesh.position.set(
          THREE.MathUtils.lerp(glass.x - 0.55, glass.x + 0.5, p),
          glass.y + 0.08,
          glass.z,
        );
        fr.mesh.rotation.set(0, Math.PI / 2, 0);
        if (fr.t >= 1) {
          fr.stage = 'drop';
          fr.t = 0;
          if (this.phase === 'playing') {
            this.scanBatchEarned += fr.value;
            this.lastScanTotalText = formatMoney(this.scanBatchEarned);
            this.save.totalScanned++;
            this.awardCash(fr.value);
            this.checkGoals();
            if (fr.perfect) {
              this.audio.playPerfectBeep();
            } else {
              this.audio.playBarcodeBeep(this.scanCombo);
            }
            const shortName = fr.tier === 'vip_gold' ? 'VIP GOLD' : fr.tier === 'hardware' ? 'BULK' : fr.tier === 'grocery' ? 'GROCERY' : 'RECEIPT';
            const lineText = `${shortName} +${formatMoney(fr.value)}${fr.perfect ? ' PERFECT' : ''}`;
            this.scanner.triggerBeepFlash(this.lastScanTotalText, fr.scannedNumber, fr.remainingAfter, lineText, fr.perfect);
            const popCol = fr.perfect ? '#4ade80' : fr.tier === 'vip_gold' ? '#fde047' : '#e0f2fe';
            this.spawnPopup3D(
              glass.x,
              glass.y + 0.85,
              glass.z,
              fr.perfect ? `PERFECT! +${formatMoney(fr.value)}` : `BEEP! +${formatMoney(fr.value)}`,
              popCol,
            );
            if (fr.remainingAfter === 0) {
              this.audio.playRegisterBell();
            }
            this.maybeRollGoldenTicket(glass.x, glass.y + 0.3, glass.z);
          }
          this.spawnBurst3D(glass.x, glass.y + 0.12, glass.z, fr.perfect ? 0x4ade80 : 0xfacc15, fr.perfect ? 12 : 7, 2.8);
        }
      } else {
        fr.t += dt * 4.5;
        fr.mesh.position.x += dt * 1.1;
        fr.mesh.position.y -= dt * 0.5;
        fr.mesh.scale.setScalar(Math.max(0.04, 0.85 * (1 - fr.t)));
        if (fr.t >= 1) {
          this.scene.remove(fr.mesh);
          this.flyingReceipts.splice(i, 1);
        }
      }
    }
  }

  private stepBots(dt: number, stats: ReturnType<typeof computeStats>): void {
    const moveToward = (bot: LiveBot, tx: number, tz: number, speed: number): number => {
      const dx = tx - bot.x;
      const dz = tz - bot.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const step = Math.min(dist, speed * dt);
        bot.vx = (dx / dist) * (step / dt);
        bot.vz = (dz / dist) * (step / dt);
        bot.x += (dx / dist) * step;
        bot.z += (dz / dist) * step;
        bot.yaw = Math.atan2(dx, dz);
      } else {
        bot.vx = 0;
        bot.vz = 0;
      }
      return dist;
    };

    const sk = this.getCurrentSkillBonuses();
    const pileSideX = BIG_PILE_POS.x + this.bigPile.palletHalfW + 0.6;
    const pileSideZ = BIG_PILE_POS.z + 1.8;
    const traySideX = SCANNER_POS.x - 1.45;
    const traySideZ = SCANNER_POS.z + 2.0;

    for (let i = 0; i < this.liveBots.length; i++) {
      const b = this.liveBots[i];
      let working = false;

      if (b.order === 'idle') {
        b.state = 'idle';
        b.stateLabel = 'Resting';
        moveToward(b, SCANNER_POS.x - 3.8 - (i % 3) * 0.8, SCANNER_POS.z + 3.6, 3.0 * sk.botSpeedMult);
      } else if (b.kind === 'picker') {
        const speed = 3.8 * sk.botSpeedMult;
        if (b.order === 'follow') {
          const ang = i * 1.4;
          const dist = moveToward(b, this.px + Math.cos(ang) * 1.65, this.pz + Math.sin(ang) * 1.65, 4.4 * sk.botSpeedMult);
          b.workTimer += dt * sk.botSpeedMult;
          if (b.workTimer >= 1.65 && this.heldReceipts.length < stats.carryCapacity) {
            b.workTimer = 0;
            const tier = this.pickTierWithSkills();
            this.launchPickupArc(tier, rollReceiptPrice(), b.x, 1.0, b.z);
            working = true;
            b.stateLabel = 'Handing slip';
          } else {
            b.stateLabel = dist > 2 ? 'Following' : 'Ready beside you';
          }
        } else {
          // gather or vip_hunt -> pile to counter tray!
          const vipBoost = b.order === 'vip_hunt';
          if (b.carried.length < b.carryCap && b.state !== 'toTray') {
            const dist = moveToward(b, pileSideX, pileSideZ + (i % 2) * 1.2, speed);
            if (dist < 0.7) {
              working = true;
              b.stateLabel = vipBoost ? 'Hunting VIP' : 'Grabbing pile';
              b.workTimer += dt * (vipBoost ? 1.0 : 1.7) * sk.botSpeedMult;
              if (b.workTimer >= 1 && this.save.pileRemaining > 0) {
                b.workTimer = 0;
                this.save.pileRemaining = Math.max(0, this.save.pileRemaining - 1);
                this.bigPile.setPileCount(this.save.pileRemaining);
                b.carried.push(this.pickTierWithSkills(Math.random, vipBoost));
                this.hudDirty = true;
              }
            } else {
              b.stateLabel = 'To giant pile';
            }
          } else {
            b.state = 'toTray';
            const dist = moveToward(b, traySideX, traySideZ, speed);
            b.stateLabel = 'Hauling to tray';
            if (dist < 0.75) {
              if (this.trayReceipts.length < TRAY_CAPACITY) {
                while (b.carried.length > 0 && this.trayReceipts.length < TRAY_CAPACITY) {
                  this.trayReceipts.push(b.carried.pop()!);
                }
                this.spawnBurst3D(this.scanner.trayWorld.x, this.scanner.trayWorld.y, this.scanner.trayWorld.z, 0x38bdf8, 6, 2.0);
                b.state = 'toPile';
                this.hudDirty = true;
              } else {
                b.stateLabel = 'Tray full';
              }
            }
          }
        }
      } else if (b.kind === 'runner') {
        const speed = 3.2 * sk.botSpeedMult;
        if (b.order === 'sweep_floor') {
          if (b.carried.length < b.carryCap && this.looseReceipts.length > 0) {
            const target = this.looseReceipts[0];
            const dist = moveToward(b, target.x, target.z, speed + 0.6);
            b.stateLabel = 'Sweeping floor';
            if (dist < 0.85) {
              this.scene.remove(target.mesh);
              this.looseReceipts.shift();
              b.carried.push(target.tier);
              working = true;
            }
          } else if (b.carried.length > 0) {
            const dist = moveToward(b, traySideX, traySideZ + 0.6, speed);
            b.stateLabel = 'Dropping load';
            if (dist < 0.85 && this.trayReceipts.length < TRAY_CAPACITY) {
              while (b.carried.length > 0 && this.trayReceipts.length < TRAY_CAPACITY) {
                this.trayReceipts.push(b.carried.pop()!);
              }
              this.hudDirty = true;
            }
          } else {
            b.stateLabel = 'Patrolling';
          }
        } else {
          // haul_tray
          if (b.carried.length < b.carryCap && b.state !== 'toTray') {
            const dist = moveToward(b, pileSideX + 0.4, pileSideZ - 1.2, speed);
            if (dist < 0.85) {
              working = true;
              b.stateLabel = 'Loading cargo';
              b.workTimer += dt * 2.8 * sk.botSpeedMult;
              if (b.workTimer >= 1 && this.save.pileRemaining > 0) {
                b.workTimer = 0;
                this.save.pileRemaining = Math.max(0, this.save.pileRemaining - 1);
                this.bigPile.setPileCount(this.save.pileRemaining);
                b.carried.push(this.pickTierWithSkills());
                this.hudDirty = true;
              }
            } else {
              b.stateLabel = 'To pile';
            }
          } else {
            b.state = 'toTray';
            const dist = moveToward(b, traySideX, traySideZ + 0.5, speed);
            b.stateLabel = 'Hauling big load';
            if (dist < 0.85 && this.trayReceipts.length < TRAY_CAPACITY) {
              while (b.carried.length > 0 && this.trayReceipts.length < TRAY_CAPACITY) {
                this.trayReceipts.push(b.carried.pop()!);
              }
              b.state = 'toPile';
              this.hudDirty = true;
            }
          }
        }
      } else if (b.kind === 'scanner') {
        const stationX = SCANNER_POS.x + 0.5 + (i % 2) * 0.9;
        const stationZ = SCANNER_POS.z - 1.6;
        const dist = moveToward(b, stationX, stationZ, 3.4 * sk.botSpeedMult);
        if (dist < 0.65 && this.trayReceipts.length > 0) {
          working = true;
          const rate = (b.order === 'fast_scan' ? 1.5 : 1.0) * sk.botSpeedMult;
          b.stateLabel = b.order === 'fast_scan' ? 'Turbo scanning' : 'Scanning tray';
          b.workTimer += dt * rate;
          if (b.workTimer >= 1) {
            b.workTimer = 0;
            const tier = this.trayReceipts.pop()!;
            const val = this.computeReceiptValue(tier, Math.min(8, this.scanCombo + 2), false);
            this.save.totalScanned++;
            this.awardCash(val);
            this.checkGoals();
            const mesh = this.receiptLib.createMesh(tier, this.nextReceiptId++ % 3);
            mesh.position.set(this.scanner.trayWorld.x, this.scanner.trayWorld.y, this.scanner.trayWorld.z);
            mesh.scale.setScalar(0.68);
            this.scene.add(mesh);
            this.flyingReceipts.push({
              tier,
              stage: 'toGlass',
              t: 0,
              startX: mesh.position.x,
              startY: mesh.position.y,
              startZ: mesh.position.z,
              value: val,
              perfect: false,
              scannedNumber: this.save.totalScanned,
              remainingAfter: this.trayReceipts.length,
              mesh,
            });
            this.hudDirty = true;
          }
        } else {
          b.stateLabel = this.trayReceipts.length === 0 ? 'Waiting for tray' : 'Heading to Altar';
        }
      } else if (b.kind === 'shredder') {
        // Legacy shredder bots convert into fast altar haulers in the simplified hall
        b.stateLabel = 'Hauling to altar';
        moveToward(b, traySideX, traySideZ, 3.6 * sk.botSpeedMult);
      } else if (b.kind === 'drone') {
        const orbitCenterX = b.order === 'orbit_tray' ? SCANNER_POS.x : this.px;
        const orbitCenterZ = b.order === 'orbit_tray' ? SCANNER_POS.z + 1.2 : this.pz;
        const a = this.simTime * 1.4 + i * 2.1;
        moveToward(b, orbitCenterX + Math.cos(a) * 2.6, orbitCenterZ + Math.sin(a) * 2.6, 5.2);
        b.workTimer += dt;
        b.stateLabel = b.order === 'orbit_tray' ? 'Feeding altar' : 'Orbiting you';
        if (b.workTimer >= 2.2) {
          b.workTimer = 0;
          const tier = pickReceiptTier(Math.random, this.boostTimers.lucky_spray > 0);
          if (b.order === 'orbit_tray') {
            if (this.trayReceipts.length < TRAY_CAPACITY) {
              this.trayReceipts.push(tier);
              working = true;
              this.hudDirty = true;
            }
          } else if (this.heldReceipts.length + this.pickupArcs.length < stats.carryCapacity) {
            this.launchPickupArc(tier, rollReceiptPrice(), b.x, 2.2, b.z);
            working = true;
          }
        }
      }

      const spd01 = THREE.MathUtils.clamp(Math.hypot(b.vx, b.vz) / 4.2, 0, 1);
      const topTier = b.carried.length > 0 ? b.carried[b.carried.length - 1] : 'standard';
      const hoverY = b.kind === 'drone' ? 2.15 + Math.sin(this.simTime * 3.5 + i) * 0.22 : 0;
      b.rig.group.position.set(b.x, hoverY, b.z);
      b.rig.group.rotation.y = b.yaw;
      b.rig.update(dt, spd01, b.carried.length, b.carryCap, topTier, working);
    }
  }

  private stepConveyors(dt: number): void {
    const sk = this.getCurrentSkillBonuses();
    const pwr = this.getCurrentPower();
    this.factoryMachines.setVisualState({
      steamDynamoLv: this.getMachineLv('steam_dynamo'),
      arcTurbineLv: this.getMachineLv('arc_turbine'),
      runeReactorLv: this.getMachineLv('rune_reactor'),
      overdriveCapLv: this.getMachineLv('overdrive_cap'),
      turboScannerLv: this.getMachineLv('turbo_scanner'),
      ticketRadarLv: this.getMachineLv('ticket_radar'),
      isBrownout: pwr.isBrownout,
      overdriveActive: pwr.overdriveTimer > 0,
      efficiency: pwr.efficiency,
    });

    const hasBelt1 = this.hasConveyor1();
    const hasBelt2 = this.getMachineLv('conveyor_belt_2') > 0;
    const balerLv = this.getMachineLv('scroll_baler');
    const balerMult = (1 + balerLv * 0.6) * sk.balerBonusMult;
    const waxBonus = 1 + this.getMachineLv('floor_vac') * 0.15;
    // Start slow! Upgrade High-Torque Motor (+55%/lv) & Scroll Wax Coating (+25%/lv) to fly!
    const beltSpeed =
      (1 + this.getMachineLv('belt_motor') * 0.55 + this.getMachineLv('floor_vac') * 0.25) *
      sk.beltSpeedMult *
      pwr.efficiency;

    const hp = this.conveyor.hopperWorld;
    const prevNearHopper = this.nearHopper;
    this.nearHopper = hasBelt1 && Math.hypot(this.px - hp.x, this.pz - hp.z) < 4.2;
    const beltTarget = hasBelt1 ? this.conveyor.getBeltDropTarget(this.px, this.pz, hasBelt2) : null;
    const prevNearConveyor = this.nearConveyor;
    this.nearConveyor = hasBelt1 && (this.nearHopper || beltTarget !== null);
    if (prevNearHopper !== this.nearHopper || prevNearConveyor !== this.nearConveyor) this.hudDirty = true;

    // Hand-crank Power Dynamo removed!
    this.nearGenerator = false;

    // Merchant Shop Stand proximity greeting & thank-you timer (wider 8.8m radius so bot clearly speaks!)
    const sw = this.shopAndKitty.shopStandWorld;
    const prevNearShop = this.nearShopStand;
    this.nearShopStand = Math.hypot(this.px - sw.x, this.pz - (sw.z + 1.5)) < 4.6;
    const botGreetZone = Math.hypot(this.px - sw.x, this.pz - (sw.z + 1.5)) < 8.8;
    if (this.shopThanksTimer > 0) {
      this.shopThanksTimer = Math.max(0, this.shopThanksTimer - dt);
      if (this.shopThanksTimer <= 0) {
        const nextMsg = botGreetZone ? 'Hi! What do you want to buy?' : null;
        this.shopBotMessage = nextMsg;
        this.shopAndKitty.setBotGreeting(nextMsg);
        this.hudDirty = true;
      }
    } else if (botGreetZone && !this.shopBotMessage) {
      // Visual bubble greets silently when walking near; voice ONLY speaks when you open the shop!
      this.shopBotMessage = 'Hi! What do you want to buy?';
      this.shopAndKitty.setBotGreeting(this.shopBotMessage);
      this.hudDirty = true;
    } else if (!botGreetZone && this.shopBotMessage && !prevNearShop) {
      this.shopBotMessage = null;
      this.shopAndKitty.setBotGreeting(null);
      this.hudDirty = true;
    } else if (!botGreetZone && this.shopBotMessage) {
      this.shopBotMessage = null;
      this.shopAndKitty.setBotGreeting(null);
      this.hudDirty = true;
    }

    // 100-receipt CINEMATIC red warning -> Twinkles reveal on the Scan Altar table!
    if (this.save.totalScanned >= 100 && !this.save.kittyEventSeen && this.kittyCutscenePhase === 'none') {
      this.save.kittyEventSeen = true;
      this.showKittyReveal = true;
      this.kittyCutscenePhase = 'alarm';
      this.kittyCutsceneTimer = 0;
      this.kittyMeowPlayed = false;
      this.eHeld = false;
      this.keys.clear();
      this.isScanning = false;
      this.shopAndKitty.setCutsceneMode('alarm');
      this.audio.playScarySiren();
      this.persistSave();
      this.hudDirty = true;
    }

    // Twinkles auto-scanner when unlocked for $10,000!
    if (this.save.kittyUnlocked && this.trayReceipts.length > 0) {
      this.kittyAutoScanTimer += dt;
      if (this.kittyAutoScanTimer >= 0.85) {
        this.kittyAutoScanTimer = 0;
        const tier = this.trayReceipts.pop()!;
        const price = this.trayPrices.pop() ?? rollReceiptPrice();
        const val = this.computeReceiptValue(tier, Math.min(10, this.scanCombo + 3), true, price) * 1.5;
        this.save.totalScanned++;
        this.awardCash(val);
        this.checkGoals();
        const kw = this.shopAndKitty.kittyWorld;
        this.spawnBurst3D(kw.x, kw.y + 0.55, kw.z, 0xfda4af, 6, 2.0);
        this.hudDirty = true;
      }
    }

    if (this.archSoundCooldown > 0) this.archSoundCooldown = Math.max(0, this.archSoundCooldown - dt);

    // NO AUTO-TAKING onto the conveyor! Players manually carry & place scrolls onto the belt with [E]!

    // Thermal Turbo-Scanner Tower auto-scans tray scrolls rapidly!
    const turboLv = this.getMachineLv('turbo_scanner');
    if (turboLv > 0 && this.trayReceipts.length > 0) {
      this.turboScanAccum += dt * (0.9 * turboLv) * sk.turboScanSpeedMult * pwr.efficiency;
      if (this.turboScanAccum >= 1) {
        this.turboScanAccum -= 1;
        const tier = this.trayReceipts.pop()!;
        const price = this.trayPrices.pop() ?? rollReceiptPrice();
        const val = this.computeReceiptValue(tier, Math.min(8, this.scanCombo + 2), false, price) * 1.15;
        this.save.totalScanned++;
        this.awardCash(val);
        this.checkGoals();
        this.factoryMachines.triggerTurboFlash();
        const tw = this.factoryMachines.turboWorld;
        this.spawnBurst3D(tw.x, 2.2, tw.z, 0x34d399, 6, 2.2);
        if (this.archSoundCooldown <= 0) {
          this.archSoundCooldown = 0.2;
          this.audio.playBarcodeBeep(Math.min(7, this.scanCombo + 1));
        }
        this.hudDirty = true;
      }
    }

    const handleArchScan = (item: ConveyorItem, worldPos: THREE.Vector3) => {
      if (item.isGoldenTicket) {
        this.awardGoldenTicket(worldPos.x, worldPos.y, worldPos.z);
        return;
      }
      const val =
        this.computeReceiptValue(item.tier, Math.min(6, this.scanCombo + 1), false, item.price) *
        sk.archBonusMult *
        waxBonus;
      this.save.totalScanned++;
      this.awardCash(val);
      this.checkGoals();
      this.spawnBurst3D(
        worldPos.x,
        worldPos.y,
        worldPos.z,
        item.tier === 'vip_gold' ? 0xfacc15 : 0x34d399,
        6,
        2.2,
      );
      if (this.archSoundCooldown <= 0) {
        this.archSoundCooldown = 0.22;
        this.audio.playBarcodeBeep(Math.min(5, this.scanCombo));
      }
      this.hudDirty = true;
    };

    const handleEndReach = (item: ConveyorItem, worldPos: THREE.Vector3) => {
      if (item.isGoldenTicket) {
        if (!item.archScanned) {
          this.awardGoldenTicket(worldPos.x, worldPos.y, worldPos.z);
        }
        return;
      }

      if (item.archScanned) {
        if (item.baled && balerLv > 0) {
          const base = this.computeReceiptValue(item.tier, Math.min(6, this.scanCombo + 1), false, item.price);
          const baleBonus = Math.max(0.05, Math.round(base * (balerMult - 1) * waxBonus * 100) / 100);
          this.awardCash(baleBonus);
          this.spawnBurst3D(worldPos.x, worldPos.y, worldPos.z, 0xfacc15, 5, 2.0);
        }
        return;
      }

      if (this.trayReceipts.length < TRAY_CAPACITY) {
        this.trayReceipts.push(item.tier);
        this.trayPrices.push(item.price);
        this.hudDirty = true;
      } else {
        const val =
          this.computeReceiptValue(item.tier, Math.min(4, this.scanCombo), false, item.price) *
          (item.baled ? balerMult : 1) *
          waxBonus;
        this.save.totalScanned++;
        this.awardCash(val);
        this.checkGoals();
        this.spawnBurst3D(worldPos.x, worldPos.y, worldPos.z, 0xfbbf24, 5, 2.0);
        this.hudDirty = true;
      }
    };

    this.conveyor.update(
      dt,
      beltSpeed,
      this.conveyor.getItemCount() > 0,
      {
        onArchScan: handleArchScan,
        onEndReach: handleEndReach,
      },
      this.conveyorPowered,
    );
  }

  private spawnBurst3D(x: number, y: number, z: number, colorHex: number, count: number, speed: number): void {
    let spawned = 0;
    for (let i = 0; i < PARTICLE_COUNT && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      p.active = true;
      p.pos.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      p.vel.set(Math.cos(a) * spd, 1.4 + Math.random() * speed * 0.8, Math.sin(a) * spd);
      p.maxLife = 0.38 + Math.random() * 0.32;
      p.life = p.maxLife;
      p.size = 0.05 + Math.random() * 0.07;
      p.color.setHex(colorHex);
      this.particleMesh.setColorAt(i, p.color);
      spawned++;
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private spawnPopup3D(x: number, y: number, z: number, text: string, color: string): void {
    const c = document.createElement('canvas');
    const measureCtx = c.getContext('2d')!;
    measureCtx.font = '800 30px "JetBrains Mono", monospace';
    const textW = Math.ceil(measureCtx.measureText(text).width);
    c.width = Math.max(256, Math.min(640, textW + 44));
    c.height = 64;
    const ctx = c.getContext('2d')!;
    ctx.textAlign = 'center';
    ctx.font = '800 30px "JetBrains Mono", monospace';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeText(text, c.width / 2, 42);
    ctx.fillStyle = color;
    ctx.fillText(text, c.width / 2, 42);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    let sx = x + (Math.random() - 0.5) * 0.28;
    let sz = z;
    const dist = Math.hypot(sx - this.px, sz - this.pz);
    if (dist < 2.2) {
      sx = this.px - Math.sin(this.yaw) * 2.4;
      sz = this.pz - Math.cos(this.yaw) * 2.4;
    }
    sprite.position.set(sx, y, sz);
    const scaleH = 0.26;
    sprite.scale.set(scaleH * (c.width / c.height), scaleH, 1);
    sprite.renderOrder = 25;
    this.scene.add(sprite);
    this.popups.push({ sprite, velY: 0.72, life: 0.78, maxLife: 0.78 });
  }

  private stepParticlesAndPopups(dt: number): void {
    let any = false;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _tmpMat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _tmpMat4);
        continue;
      }
      p.vel.y -= 9.5 * dt;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.size * Math.max(0.1, p.life / p.maxLife);
      _tmpScale.set(s, s, s);
      _tmpMat4.compose(p.pos, _tmpQuat, _tmpScale);
      this.particleMesh.setMatrixAt(i, _tmpMat4);
    }
    if (any) this.particleMesh.instanceMatrix.needsUpdate = true;

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= dt;
      pop.sprite.position.y += pop.velY * dt;
      pop.velY *= 0.93;
      (pop.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      if (pop.life <= 0) {
        this.scene.remove(pop.sprite);
        pop.sprite.material.map?.dispose();
        pop.sprite.material.dispose();
        this.popups.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    void dt;
    if (this.phase === 'title') {
      const pan = Math.sin(this.simTime * 0.16) * 1.8;
      this.camera.position.set(5.5 + pan, 13.5, 29.0);
      this.camera.lookAt(-5.5, 9.0, -2.0);
      return;
    }

    // Cinematic 3D camera cuts for the 100-receipt Twinkles reveal!
    if (this.kittyCutscenePhase === 'alarm') {
      const kw = this.shopAndKitty.kittyWorld;
      const shakeX = Math.sin(this.simTime * 52) * 0.11;
      const shakeY = Math.cos(this.simTime * 47) * 0.08;
      const p = Math.min(1, this.kittyCutsceneTimer / 2.6);
      const camX = THREE.MathUtils.lerp(kw.x - 9.0, kw.x - 4.4, p) + shakeX;
      const camY = THREE.MathUtils.lerp(4.4, 2.5, p) + shakeY;
      const camZ = THREE.MathUtils.lerp(kw.z + 7.5, kw.z + 3.2, p);
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(kw.x, kw.y + 0.35, kw.z);
      this.fpHands.group.visible = false;
      return;
    }
    if (this.kittyCutscenePhase === 'reveal') {
      const kw = this.shopAndKitty.kittyWorld;
      const p = Math.min(1, (this.kittyCutsceneTimer - 3.45) / 3.35);
      const orbit = THREE.MathUtils.lerp(-0.45, 0.35, p);
      const dist = THREE.MathUtils.lerp(2.4, 1.55, p);
      this.camera.position.set(
        kw.x + Math.sin(orbit) * dist,
        kw.y + THREE.MathUtils.lerp(0.95, 0.62, p),
        kw.z + Math.cos(orbit) * dist,
      );
      this.camera.lookAt(kw.x, kw.y + 0.34, kw.z);
      this.fpHands.group.visible = false;
      return;
    }
    if (this.kittyCutscenePhase === 'blackout') {
      this.fpHands.group.visible = false;
      return;
    }

    this.fpHands.group.visible = true;
    const spd01 = THREE.MathUtils.clamp(Math.hypot(this.pvx, this.pvz) / 5.4, 0, 1);
    const bobY = this.onGround ? Math.sin(this.walkBobPhase) * 0.036 * spd01 : 0;
    this.camera.position.set(this.px, EYE_HEIGHT + this.py + bobY, this.pz);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
  }

  private emitHud(force: boolean): void {
    if (!force && !this.hudDirty && this.hudEmitAccum < 0.08) return;
    this.hudEmitAccum = 0;
    this.hudDirty = false;
    const stats = this.getCurrentStats();
    const sk = this.getCurrentSkillBonuses();
    const recentCash = this.cashHistory.reduce((acc, e) => acc + e.amount, 0);
    const tier = this.getActiveScanTier();
    const tierDef = RECEIPT_TIERS[tier];

    const activeScan: ActiveScanState = this.isScanning
      ? {
          active: true,
          source: this.scanSource,
          tier,
          tierName: tierDef.name,
          baseValue: tierDef.baseValue,
          barcodeDigits: generateBarcodeDigits(this.activeBarcodeSeed),
          laserPos: this.activeLaserPos,
          sweetMin: this.activeSweetMin,
          sweetMax: this.activeSweetMax,
          critMin: this.activeCritMin,
          critMax: this.activeCritMax,
          lastResult: this.lastScanResult,
          lastPayout: this.lastScanPayout,
          remaining: this.heldReceipts.length + this.trayReceipts.length,
          autoScan: this.autoScan,
          autoScanUnlocked: sk.hasAutoScan,
          rapidBurstUnlocked: sk.hasRapidBurst,
        }
      : createIdleScanState(this.autoScan, sk.hasAutoScan, sk.hasRapidBurst);

    const bots: OwnedBot[] = this.liveBots.map((b) => ({
      id: b.id,
      kind: b.kind,
      name: b.name,
      order: b.order,
      carriedCount: b.carried.length,
      carryCap: b.carryCap,
      stateLabel: b.stateLabel,
    }));

    this.onHudUpdate({
      phase: this.phase,
      cash: this.save.cash,
      lifetimeCash: this.save.lifetimeCash,
      cashPerSec: Math.round((recentCash / 4) * 100) / 100,
      totalScanned: this.save.totalScanned,
      totalShredded: this.save.totalShredded ?? 0,
      totalBaskets: this.save.totalBaskets ?? 0,
      basketStreak: 0,
      goldenTicketsFound: this.save.goldenTicketsFound ?? 0,
      receiptsHeld: this.heldReceipts.length,
      heldTiers: this.heldReceipts.slice(-16),
      receiptCapacity: stats.carryCapacity,
      receiptValue: this.getHeldValue(),
      trayCount: this.trayReceipts.length,
      trayCapacity: TRAY_CAPACITY,
      handsFull: this.heldReceipts.length >= stats.carryCapacity,
      scanCombo: this.scanCombo,
      nearPile: this.phase === 'playing' && this.canGrabManual(),
      nearHopper: this.phase === 'playing' && this.nearHopper,
      nearConveyor: this.phase === 'playing' && this.nearConveyor,
      nearGenerator: false,
      nearShopStand: this.phase === 'playing' && this.nearShopStand,
      atScanner: this.phase === 'playing' && this.isAtScannerBay(),
      carrySlowMult: 1,
      shopBotMessage: this.shopBotMessage,
      shopErrorText: this.shopErrorText,
      shopErrorSeq: this.shopErrorSeq,
      conveyorCm: this.save.conveyorCm ?? 0,
      conveyorMaxCm: CONVEYOR_MAX_CM,
      kittyRevealed: Boolean(this.save.kittyEventSeen || this.save.totalScanned >= 100),
      kittyUnlocked: Boolean(this.save.kittyUnlocked),
      showKittyReveal: this.showKittyReveal,
      kittyCutscenePhase: this.kittyCutscenePhase,
      kittyScreenPos: (() => {
        const revealed = Boolean(this.save.kittyEventSeen || this.save.totalScanned >= 100);
        if (!revealed || this.phase !== 'playing' || this.kittyCutscenePhase !== 'none') return null;
        const kw = this.shopAndKitty.kittyWorld;
        const dist = Math.hypot(this.px - kw.x, this.pz - kw.z);
        if (dist > 28) return null;
        const proj = new THREE.Vector3(kw.x, kw.y + 0.92, kw.z).project(this.camera);
        const visible = proj.z >= -1 && proj.z <= 1 && Math.abs(proj.x) <= 0.95 && Math.abs(proj.y) <= 0.92;
        if (!visible) return null;
        return {
          x: (proj.x * 0.5 + 0.5) * 100,
          y: (-proj.y * 0.5 + 0.5) * 100,
          visible: true,
        };
      })(),
      nearStation: null,
      nearStationLabel: null,
      nearStationCost: null,
      airdropCooldown: 0,
      duckReady: false,
      conveyor1Active: this.hasConveyor1(),
      conveyor2Active: this.getMachineLv('conveyor_belt_2') > 0,
      scannerArchActive: this.getMachineLv('detector_arch') > 0,
      balerLevel: this.getMachineLv('scroll_baler'),
      turboScannerLevel: this.getMachineLv('turbo_scanner'),
      isScanning: this.isScanning,
      activeScan,
      pileRemaining: this.save.pileRemaining,
      pileTotal: PILE_TOTAL,
      playerHeight: Math.max(0, Math.round(this.py * 10) / 10),
      targetedReceiptTier: this.targetedReceipt?.tier ?? null,
      targetedReceiptName: this.targetedReceipt ? RECEIPT_TIERS[this.targetedReceipt.tier].name : null,
      targetedReceiptPrice: this.targetedReceipt?.price ?? null,
      targetedReceiptScreenPos: (() => {
        if (!this.targetedReceipt || this.phase !== 'playing' || this.isScanning) return null;
        const proj = this.targetedReceipt.pos.clone().add(new THREE.Vector3(0, 0.28, 0)).project(this.camera);
        const visible = proj.z >= -1 && proj.z <= 1 && Math.abs(proj.x) <= 0.92 && Math.abs(proj.y) <= 0.9;
        if (!visible) return null;
        return {
          x: (proj.x * 0.5 + 0.5) * 100,
          y: (-proj.y * 0.5 + 0.5) * 100,
          visible: true,
        };
      })(),
      showKeepPrompt: this.keepPromptTimer > 0 && this.heldReceipts.length > 0,
      placementKind: this.placementKind,
      cableMode: this.cableMode,
      cableStartLabel: this.cableStartKey ? getSocketLabel(this.cableStartKey) : null,
      cableMetersStock: this.save.cableMetersStock ?? 0,
      placedNodeCount: this.save.placedNodes.length,
      cableLinkCount: this.save.cableLinks.length,
      conveyorPowered: this.conveyorPowered,
      altarPowered: this.altarPowered,
      lastPickedTier: this.lastPickedTier,
      lastPickedSeq: this.lastPickedSeq,
      toastText: this.toastText,
      toastSeq: this.toastSeq,
      toastAccent: this.toastAccent,
      upgrades: { ...this.save.upgrades },
      skills: { ...this.save.skills },
      machines: { ...(this.save.machines ?? createDefaultMachines()) },
      power: this.getCurrentPower(),
      hasWindSweep: sk.hasWindSweep || Boolean(this.save.gear?.leaf_blower),
      radarUnlocked: this.getMachineLv('ticket_radar') > 0,
      radarCooldown: this.radarCooldown,
      gear: this.save.gear ? { ...this.save.gear } : createDefaultGear(),
      boosts: { ...this.boostTimers },
      bots,
      totalBots: bots.length,
      activeGoal: getActiveGoalSnapshot(this.save),
      completedGoalCount: this.save.completedGoals?.length ?? 0,
      totalGoalCount: GOAL_DEFS.length,
      settings: { ...this.save.settings },
      muted: this.audio.isMuted(),
      musicMuted: this.audio.isMusicMuted(),
      stats,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);

    this.persistSave();
    this.audio.dispose();
    this.storeRoom.dispose();
    this.bigPile.dispose();
    this.scanner.dispose();
    this.conveyor.dispose();
    this.factoryMachines.dispose();
    this.powerGrid.dispose();
    this.shopAndKitty.dispose();
    this.fantasyDecor.dispose();
    this.fpHands.dispose();
    this.titleHuman.dispose();
    for (const b of this.liveBots) b.rig.dispose();
    this.receiptLib.dispose();
    this.envMapTexture.dispose();
    for (const pop of this.popups) {
      pop.sprite.material.map?.dispose();
      pop.sprite.material.dispose();
    }
    for (const d of this.extraDisposables) d.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) this.container.removeChild(dom);
  }
}
