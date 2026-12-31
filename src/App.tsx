import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { KittyRevealOverlay } from './components/KittyRevealOverlay';
import { MachineShopModal } from './components/MachineShopModal';
import { PauseModal } from './components/PauseModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleOverlay } from './components/TitleOverlay';
import { ReceiptGame3D } from './game/ReceiptGame3D';
import { createDefaultMachines } from './game/machines';
import {
  CONVEYOR_MAX_CM,
  GOAL_DEFS,
  PILE_TOTAL,
  TRAY_CAPACITY,
  computeStats,
  createDefaultGear,
  createDefaultSave,
  createDefaultSettings,
  getActiveGoalSnapshot,
} from './game/rules';
import type { GameSettings, HudSnapshot, MachineId, PowerNodeKind, UpgradeId } from './game/types';

const DEFAULT_SAVE = createDefaultSave();

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  cash: 0,
  lifetimeCash: 0,
  cashPerSec: 0,
  totalScanned: 0,
  totalShredded: 0,
  totalBaskets: 0,
  basketStreak: 0,
  goldenTicketsFound: 0,
  pileRemaining: PILE_TOTAL,
  pileTotal: PILE_TOTAL,
  playerHeight: 0,
  receiptsHeld: 0,
  heldTiers: [],
  receiptCapacity: computeStats(DEFAULT_SAVE.upgrades).carryCapacity,
  receiptValue: 0,
  trayCount: 0,
  trayCapacity: TRAY_CAPACITY,
  handsFull: false,
  scanCombo: 0,
  nearPile: false,
  nearHopper: false,
  nearConveyor: false,
  nearGenerator: false,
  nearShopStand: false,
  carrySlowMult: 1,
  shopBotMessage: null,
  shopErrorText: null,
  shopErrorSeq: 0,
  conveyorCm: 0,
  conveyorMaxCm: CONVEYOR_MAX_CM,
  kittyRevealed: false,
  kittyUnlocked: false,
  showKittyReveal: false,
  kittyCutscenePhase: 'none',
  kittyScreenPos: null,
  nearStation: null,
  nearStationLabel: null,
  nearStationCost: null,
  airdropCooldown: 0,
  duckReady: false,
  conveyor1Active: false,
  conveyor2Active: false,
  scannerArchActive: false,
  balerLevel: 0,
  turboScannerLevel: 0,
  targetedReceiptTier: null,
  targetedReceiptName: null,
  targetedReceiptPrice: null,
  targetedReceiptScreenPos: null,
  showKeepPrompt: false,
  placementKind: null,
  cableMode: false,
  cableStartLabel: null,
  cableMetersStock: 0,
  placedNodeCount: 0,
  cableLinkCount: 0,
  conveyorPowered: false,
  altarPowered: false,
  atScanner: false,
  isScanning: false,
  activeScan: {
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
    autoScan: false,
    autoScanUnlocked: false,
    rapidBurstUnlocked: false,
  },
  lastPickedTier: null,
  lastPickedSeq: 0,
  toastText: null,
  toastSeq: 0,
  toastAccent: 'emerald',
  upgrades: { ...DEFAULT_SAVE.upgrades },
  skills: { ...DEFAULT_SAVE.skills },
  machines: createDefaultMachines(),
  power: {
    generatedWatts: 25,
    demandWatts: 0,
    efficiency: 1,
    isBrownout: false,
    crankBoostTimer: 0,
    overdriveTimer: 0,
    overdriveCooldown: 0,
    overdriveUnlocked: false,
  },
  hasWindSweep: false,
  radarUnlocked: false,
  radarCooldown: 0,
  gear: createDefaultGear(),
  boosts: { coffee: 0, lucky_spray: 0, frenzy_siren: 0 },
  bots: [],
  totalBots: 0,
  activeGoal: getActiveGoalSnapshot(DEFAULT_SAVE),
  completedGoalCount: 0,
  totalGoalCount: GOAL_DEFS.length,
  settings: createDefaultSettings(),
  muted: false,
  musicMuted: false,
  stats: computeStats(DEFAULT_SAVE.upgrades),
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<ReceiptGame3D | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [machinesOpen, setMachinesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const game = new ReceiptGame3D(
      mount,
      (snap) => {
        setHud(snap);
      },
      () => {
        // Triggered when player presses [E] at the 3D Shop Stand
        setSettingsOpen(false);
        setMachinesOpen(true);
      },
    );
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        if (machinesOpen) {
          setMachinesOpen(false);
          return;
        }
        const phase = gameRef.current ? hud.phase : 'title';
        if (phase === 'playing') {
          if (gameRef.current?.cancelBuildModes()) return;
          gameRef.current?.pauseGame();
        } else if (phase === 'paused') {
          gameRef.current?.resumeGame();
        }
        return;
      }

      if ((e.code === 'Enter' || e.code === 'Space') && hud.phase === 'title') {
        e.preventDefault();
        gameRef.current?.startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hud.phase, machinesOpen, settingsOpen]);

  const handlePlay = () => {
    setMachinesOpen(false);
    setSettingsOpen(false);
    gameRef.current?.startGame();
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#120f1e] select-none">
      {/* Full-viewport 3D Enchanted Scroll Vault */}
      <div ref={mountRef} className="fixed inset-0 h-full w-full" />

      {hud.phase === 'title' && (
        <TitleOverlay
          hasProgress={hud.lifetimeCash > 0 || hud.totalScanned > 0}
          lifetimeCash={hud.lifetimeCash}
          totalScanned={hud.totalScanned}
          onPlay={handlePlay}
        />
      )}

      {hud.phase === 'playing' && (
        <GameHUD
          hud={hud}
          onOpenSettings={() => {
            setMachinesOpen(false);
            setSettingsOpen(true);
          }}
          onPause={() => {
            setMachinesOpen(false);
            setSettingsOpen(false);
            gameRef.current?.pauseGame();
          }}
          onPrimaryAction={() => gameRef.current?.triggerPrimaryAction()}
          onKeepReceipt={() => gameRef.current?.keepReceiptInHand()}
          onToggleCableMode={() => gameRef.current?.toggleCableMode()}
          onCancelBuildMode={() => {
            gameRef.current?.cancelBuildModes();
          }}
          onUnlockKitty={() => gameRef.current?.unlockKitty()}
          onToggleAutoScan={() => gameRef.current?.toggleAutoScan()}
          onRapidBurstScan={() => gameRef.current?.triggerRapidBurstScan()}
          onTriggerBlower={() => gameRef.current?.triggerLeafBlower()}
          onTriggerOverdrive={() => gameRef.current?.triggerOverdrive()}
          onTriggerRadar={() => gameRef.current?.triggerTicketRadar()}
        />
      )}

      {hud.phase === 'playing' && machinesOpen && (
        <MachineShopModal
          hud={hud}
          onBuyUpgrade={(id: UpgradeId) => gameRef.current?.buyUpgrade(id)}
          onBuyConveyorSegment={() => gameRef.current?.buyConveyorSegment()}
          onBuyMachine={(id: MachineId) => gameRef.current?.buyMachine(id)}
          onPlacePowerNode={(kind: PowerNodeKind) =>
            gameRef.current?.startPlacePowerNode(kind) ?? false
          }
          onBuyCableRoll={() => gameRef.current?.buyCableRoll()}
          onToggleCableMode={() => gameRef.current?.toggleCableMode()}
          onUnlockKitty={() => gameRef.current?.unlockKitty()}
          onTriggerOverdrive={() => gameRef.current?.triggerOverdrive()}
          onTriggerRadar={() => gameRef.current?.triggerTicketRadar()}
          onClose={() => setMachinesOpen(false)}
        />
      )}

      {hud.phase === 'playing' && hud.kittyCutscenePhase !== 'none' && (
        <KittyRevealOverlay
          phase={hud.kittyCutscenePhase}
          cash={hud.cash}
          kittyUnlocked={hud.kittyUnlocked}
          onUnlockKitty={() => gameRef.current?.unlockKitty()}
          onSkip={() => gameRef.current?.dismissKittyReveal()}
        />
      )}

      {hud.phase === 'paused' && !settingsOpen && (
        <PauseModal
          cash={hud.cash}
          lifetimeCash={hud.lifetimeCash}
          totalScanned={hud.totalScanned}
          onResume={() => gameRef.current?.resumeGame()}
          onOpenSettings={() => setSettingsOpen(true)}
          onTitle={() => {
            setMachinesOpen(false);
            setSettingsOpen(false);
            gameRef.current?.returnToTitle();
          }}
          onResetSave={() => {
            setMachinesOpen(false);
            setSettingsOpen(false);
            gameRef.current?.resetSave();
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={hud.settings}
          muted={hud.muted}
          musicMuted={hud.musicMuted}
          autoScanUnlocked={hud.activeScan.autoScanUnlocked}
          onUpdateSettings={(partial: Partial<GameSettings>) =>
            gameRef.current?.updateSettings(partial)
          }
          onToggleMute={() => gameRef.current?.toggleMute()}
          onToggleMusic={() => gameRef.current?.toggleMusic()}
          onResetSave={() => {
            setSettingsOpen(false);
            setMachinesOpen(false);
            gameRef.current?.resetSave();
          }}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}
