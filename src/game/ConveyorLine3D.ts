import * as THREE from 'three';
import type { ReceiptTextures } from './ReceiptWorld3D';
import type { ReceiptTier } from './types';

export interface ConveyorUpgradeState {
  line1: boolean;
  line2: boolean;
  arch: boolean;
  balerLevel: number;
}

export interface ConveyorItem {
  id: number;
  line: 0 | 1;
  t: number; // 0 = mountain intake edge -> 1 = altar tray end
  tier: ReceiptTier;
  price: number;
  isGoldenTicket: boolean;
  baled: boolean;
  archScanned: boolean;
  mesh: THREE.Object3D;
}

export interface ConveyorCallbacks {
  onArchScan: (item: ConveyorItem, worldPos: THREE.Vector3) => void;
  onEndReach: (item: ConveyorItem, worldPos: THREE.Vector3) => void;
}

export interface ConveyorLineRig {
  group: THREE.Group;
  hopperWorld: THREE.Vector3;
  archWorld: THREE.Vector3;
  balerWorld: THREE.Vector3;
  beltSurfaceY: number;
  setUpgrades: (state: ConveyorUpgradeState) => void;
  setBuiltLengthCm: (cm: number) => void;
  spawnItem: (
    line: 0 | 1,
    tier: ReceiptTier,
    isGoldenTicket?: boolean,
    price?: number,
    startT?: number,
  ) => ConveyorItem | null;
  getBeltDropTarget: (
    px: number,
    pz: number,
    line2Active: boolean,
  ) => { line: 0 | 1; t: number; worldPos: THREE.Vector3; dist: number } | null;
  getItemCount: (line?: 0 | 1) => number;
  clearItems: () => void;
  triggerHopperFlash: () => void;
  triggerArchFlash: (isGold?: boolean) => void;
  update: (
    dt: number,
    speedMult: number,
    intakeActive: boolean,
    callbacks: ConveyorCallbacks,
    powered?: boolean,
  ) => void;
  dispose: () => void;
}

const BELT_Y = 0.78;
const BELT_WIDTH = 1.32;
const LINE1_START_X = -2.2;
const LINE1_END_X = 16.4;
const LINE1_Z = -2.0;
const LINE2_START_X = -1.8;
const LINE2_END_X = 16.4;
const LINE2_Z = 1.9;
const ARCH_X = 7.4;
const BALER_X = 11.8;
const ARCH_T = (ARCH_X - LINE1_START_X) / (LINE1_END_X - LINE1_START_X);
const BALER_T = (BALER_X - LINE1_START_X) / (LINE1_END_X - LINE1_START_X);
const MAX_ITEMS_PER_LINE = 28;

function createBeltTexture(maxAniso: number, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  // Dark rubber deck
  ctx.fillStyle = '#1f2333';
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle stitched edge trims
  ctx.fillStyle = '#333a54';
  ctx.fillRect(0, 0, c.width, 10);
  ctx.fillRect(0, c.height - 10, c.width, 10);

  // Ribbed tread bars + glowing directional chevrons pointing +X (toward Altar)
  for (let x = 0; x < c.width; x += 64) {
    ctx.fillStyle = '#171a27';
    ctx.fillRect(x, 10, 8, c.height - 20);

    ctx.strokeStyle = accentHex;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + 22, 30);
    ctx.lineTo(x + 44, 64);
    ctx.lineTo(x + 22, 98);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createGuideTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Faint blueprint dashes with directional chevron hint
  ctx.fillStyle = 'rgba(245, 184, 72, 0.34)';
  for (let x = 0; x < c.width; x += 48) {
    ctx.fillRect(x, 4, 28, 6);
    ctx.fillRect(x, c.height - 10, 28, 6);
    ctx.beginPath();
    ctx.moveTo(x + 12, 19);
    ctx.lineTo(x + 28, 32);
    ctx.lineTo(x + 12, 45);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(245, 184, 72, 0.28)';
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(8, 1);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createHopperSignTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181326';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);

  ctx.textAlign = 'center';
  ctx.font = '800 36px "Cinzel", serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('LOAD BELT [E]', c.width / 2, 62);

  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#fb923c';
  ctx.fillText('PLACE SCROLLS MANUALLY', c.width / 2, 100);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function createArchSignTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0e1b21';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

  ctx.textAlign = 'center';
  ctx.font = '800 34px "Cinzel", serif';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText('DETECTOR ARCH', c.width / 2, 60);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function buildConveyorLine3D(
  receipts: ReceiptTextures,
  maxAniso: number,
): ConveyorLineRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Shared PBR Materials
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b3554,
      roughness: 0.42,
      metalness: 0.72,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a13b,
      roughness: 0.34,
      metalness: 0.78,
    }),
  );
  const darkIronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e1a2e,
      roughness: 0.58,
      metalness: 0.65,
    }),
  );
  const hopperAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xc2410c,
      emissiveIntensity: 0.45,
      roughness: 0.35,
      metalness: 0.5,
    }),
  );
  const archLaserMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const archLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );
  const hopperRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfb923c,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const balePaperMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf3ebd8,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const baleRibbonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xb45309,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.85,
    }),
  );
  const goldenTicketMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfff08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 2.2,
      roughness: 0.16,
      metalness: 0.92,
    }),
  );

  // Blueprint floor guides (always visible before unlock so players see the factory layout!)
  const guideTex = track(createGuideTexture(maxAniso));
  const guideMat = track(
    new THREE.MeshBasicMaterial({
      map: guideTex,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
  );
  const guide1 = new THREE.Mesh(
    track(new THREE.PlaneGeometry(LINE1_END_X - LINE1_START_X, BELT_WIDTH + 0.3)),
    guideMat,
  );
  guide1.rotation.x = -Math.PI / 2;
  guide1.position.set((LINE1_START_X + LINE1_END_X) / 2, 0.025, LINE1_Z);
  group.add(guide1);

  const guide2 = new THREE.Mesh(
    track(new THREE.PlaneGeometry(LINE2_END_X - LINE2_START_X, BELT_WIDTH + 0.3)),
    guideMat,
  );
  guide2.rotation.x = -Math.PI / 2;
  guide2.position.set((LINE2_START_X + LINE2_END_X) / 2, 0.025, LINE2_Z);
  group.add(guide2);

  // Helper to construct a full 3D steel-framed conveyor belt
  const beltTex1 = track(createBeltTexture(maxAniso, '#fb923c'));
  const beltTex2 = track(createBeltTexture(maxAniso, '#38bdf8'));

  const buildBeltAssembly = (
    startX: number,
    endX: number,
    z: number,
    tex: THREE.CanvasTexture,
    railColor: number,
  ) => {
    const sub = new THREE.Group();
    const len = endX - startX;
    const midX = (startX + endX) / 2;

    // Scalable group anchored at startX so Belt 1 can grow smoothly in 10cm chunks!
    const stretchGroup = new THREE.Group();
    stretchGroup.position.set(startX, 0, z);
    sub.add(stretchGroup);

    // Moving belt deck (local X: 0..len)
    const deckMat = track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.78,
        metalness: 0.15,
      }),
    );
    const deck = new THREE.Mesh(track(new THREE.BoxGeometry(len, 0.14, BELT_WIDTH)), deckMat);
    deck.position.set(len / 2, BELT_Y - 0.07, 0);
    deck.receiveShadow = true;
    deck.castShadow = true;
    stretchGroup.add(deck);

    // Steel side rails
    const railGeo = track(new THREE.BoxGeometry(len + 0.15, 0.24, 0.11));
    const railAccentMat = track(
      new THREE.MeshStandardMaterial({
        color: railColor,
        roughness: 0.38,
        metalness: 0.72,
      }),
    );
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, steelMat);
      rail.position.set(len / 2, BELT_Y + 0.02, side * (BELT_WIDTH / 2 + 0.06));
      rail.castShadow = true;
      stretchGroup.add(rail);

      const trim = new THREE.Mesh(
        track(new THREE.BoxGeometry(len + 0.15, 0.05, 0.13)),
        railAccentMat,
      );
      trim.position.set(len / 2, BELT_Y + 0.145, side * (BELT_WIDTH / 2 + 0.06));
      stretchGroup.add(trim);
    }

    // End rollers & drive motor drums (endRoller moves with built length!)
    const rollerGeo = track(new THREE.CylinderGeometry(0.14, 0.14, BELT_WIDTH + 0.2, 16));
    rollerGeo.rotateX(Math.PI / 2);
    const startRoller = new THREE.Mesh(rollerGeo, brassMat);
    startRoller.position.set(startX, BELT_Y - 0.08, z);
    sub.add(startRoller);

    const endRoller = new THREE.Mesh(rollerGeo, brassMat);
    endRoller.position.set(endX, BELT_Y - 0.08, z);
    sub.add(endRoller);

    // Support legs spaced cleanly along belt (visibility toggled by built length)
    const legGeo = track(new THREE.BoxGeometry(0.16, BELT_Y - 0.06, 0.16));
    const footGeo = track(new THREE.BoxGeometry(0.32, 0.06, 0.32));
    const crossGeo = track(new THREE.BoxGeometry(0.1, 0.1, BELT_WIDTH + 0.18));
    const legEntries: Array<{ x: number; group: THREE.Group }> = [];
    for (let lx = startX + 0.6; lx <= endX - 0.4; lx += 3.6) {
      const lg = new THREE.Group();
      const cross = new THREE.Mesh(crossGeo, darkIronMat);
      cross.position.set(lx, BELT_Y - 0.22, z);
      lg.add(cross);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, darkIronMat);
        leg.position.set(lx, (BELT_Y - 0.06) / 2, z + side * (BELT_WIDTH / 2));
        leg.castShadow = true;
        lg.add(leg);

        const foot = new THREE.Mesh(footGeo, steelMat);
        foot.position.set(lx, 0.03, z + side * (BELT_WIDTH / 2));
        lg.add(foot);
      }
      sub.add(lg);
      legEntries.push({ x: lx, group: lg });
    }

    // Starter leg at midX for short 10cm starter segments so it never floats
    void midX;
    return { sub, stretchGroup, endRoller, legEntries };
  };

  const belt1Asm = buildBeltAssembly(LINE1_START_X, LINE1_END_X, LINE1_Z, beltTex1, 0xf97316);
  const belt1Group = belt1Asm.sub;
  const belt2Asm = buildBeltAssembly(LINE2_START_X, LINE2_END_X, LINE2_Z, beltTex2, 0x38bdf8);
  const belt2Group = belt2Asm.sub;

  // === Intake Vacuum / Dump Hopper at mountain east edge ===
  const hopperGroup = new THREE.Group();
  hopperGroup.position.set(-2.4, 0, LINE1_Z);

  const hopperStand = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 0.86, 2.2)), darkIronMat);
  hopperStand.position.y = 0.43;
  hopperStand.castShadow = true;
  hopperGroup.add(hopperStand);

  // Flared intake funnel open upward & slightly toward the 24m mountain
  const funnelGeo = track(new THREE.CylinderGeometry(1.48, 0.72, 1.5, 4, 1, true));
  funnelGeo.rotateY(Math.PI / 4);
  const funnel = new THREE.Mesh(funnelGeo, steelMat);
  funnel.material.side = THREE.DoubleSide;
  funnel.position.set(-0.2, 1.58, 0);
  funnel.rotation.z = 0.16;
  funnel.castShadow = true;
  hopperGroup.add(funnel);

  const funnelRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.12, 0.07, 10, 4)),
    hopperAccentMat,
  );
  funnelRim.rotation.x = Math.PI / 2;
  funnelRim.rotation.z = Math.PI / 4;
  funnelRim.position.set(-0.32, 2.3, 0);
  hopperGroup.add(funnelRim);

  // Rotating brass vacuum fan blades visible inside the hopper throat
  const fanGroup = new THREE.Group();
  fanGroup.position.set(-0.08, 1.32, 0);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(track(new THREE.BoxGeometry(1.05, 0.04, 0.16)), brassMat);
    blade.rotation.y = (i * Math.PI) / 4;
    fanGroup.add(blade);
  }
  hopperGroup.add(fanGroup);

  // Sign board hovering on brass post behind hopper
  const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.07, 2.9, 10)), brassMat);
  post.position.set(0.35, 2.0, -1.35);
  hopperGroup.add(post);

  const signTex = track(createHopperSignTexture(maxAniso));
  const signMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 0.62, 0.09)),
    track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })),
  );
  signMesh.position.set(0.35, 3.25, -1.35);
  hopperGroup.add(signMesh);

  // Glowing ground ring inviting players to press [E] to dump held scrolls
  const hopperRing = new THREE.Mesh(track(new THREE.RingGeometry(2.2, 2.55, 40)), hopperRingMat);
  hopperRing.rotation.x = -Math.PI / 2;
  hopperRing.position.set(0.0, 0.04, 0.0);
  hopperGroup.add(hopperRing);

  // Power Plug Socket & Status Beacon (Green = Powered, Pulsing Red = Needs Generator/Cable!)
  const plugSocket = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.28, 12)), brassMat);
  plugSocket.position.set(0.0, 1.25, 1.05);
  plugSocket.rotation.x = Math.PI / 2;
  hopperGroup.add(plugSocket);

  const powerBulbMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xbe123c,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );
  const powerBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.16, 12, 10)), powerBulbMat);
  powerBulb.position.set(0.0, 1.56, 1.02);
  hopperGroup.add(powerBulb);

  belt1Group.add(hopperGroup);

  // Branch chute from hopper to Line 2 when Express Line 2 is unlocked
  const branchChute = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.2, 0.42, 4.1)),
    steelMat,
  );
  branchChute.position.set(-2.0, 0.92, 0.0);
  belt2Group.add(branchChute);

  // === Detector / Scanner Arch (spans both belts!) ===
  const archGroup = new THREE.Group();
  archGroup.position.set(ARCH_X, 0, -0.05);

  const archSpanZ = 6.2;
  for (const sz of [-archSpanZ / 2, archSpanZ / 2]) {
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 3.9, 0.68)), steelMat);
    pillar.position.set(0, 1.95, sz);
    pillar.castShadow = true;
    archGroup.add(pillar);

    const base = new THREE.Mesh(track(new THREE.BoxGeometry(1.0, 0.24, 1.0)), brassMat);
    base.position.set(0, 0.12, sz);
    archGroup.add(base);
  }

  const archHeader = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.9, archSpanZ + 0.8)),
    steelMat,
  );
  archHeader.position.set(0, 3.95, 0);
  archHeader.castShadow = true;
  archGroup.add(archHeader);

  const archLightBar = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.76, 0.16, archSpanZ - 0.5)),
    archLightMat,
  );
  archLightBar.position.set(0, 3.44, 0);
  archGroup.add(archLightBar);

  // Soft vertical laser curtains
  const curtainGeo = track(new THREE.PlaneGeometry(archSpanZ - 0.8, 2.65));
  curtainGeo.rotateY(Math.PI / 2);
  const curtain = new THREE.Mesh(curtainGeo, archLaserMat);
  curtain.position.set(0, 2.1, 0);
  archGroup.add(curtain);

  // Arch sign facing west & east
  const archSignTex = track(createArchSignTexture(maxAniso));
  const archSignMat = track(new THREE.MeshStandardMaterial({ map: archSignTex, roughness: 0.35 }));
  const archSign = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 0.65, 3.5)), archSignMat);
  archSign.position.set(-0.5, 4.02, 0);
  archGroup.add(archSign);
  const archSignEast = archSign.clone();
  archSignEast.position.set(0.5, 4.02, 0);
  archGroup.add(archSignEast);

  // === Scroll Baler / Compressor (pumps down onto belts to make gold-ribbon bundles!) ===
  const balerGroup = new THREE.Group();
  balerGroup.position.set(BALER_X, 0, -0.05);

  for (const sz of [-archSpanZ / 2, archSpanZ / 2]) {
    const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 3.6, 0.72)), darkIronMat);
    leg.position.set(0, 1.8, sz);
    leg.castShadow = true;
    balerGroup.add(leg);
  }
  const balerTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.4, 0.75, archSpanZ + 0.9)),
    brassMat,
  );
  balerTop.position.set(0, 3.55, 0);
  balerTop.castShadow = true;
  balerGroup.add(balerTop);

  // Moving hydraulic ram heads over Line 1 and Line 2
  const ram1 = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.42, BELT_WIDTH + 0.12)),
    hopperAccentMat,
  );
  ram1.position.set(0, 2.35, LINE1_Z + 0.05);
  balerGroup.add(ram1);

  const ram2 = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.95, 0.42, BELT_WIDTH + 0.12)),
    hopperAccentMat,
  );
  ram2.position.set(0, 2.35, LINE2_Z + 0.05);
  balerGroup.add(ram2);

  // Connecting pistons
  const pistonGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 12));
  const piston1 = new THREE.Mesh(pistonGeo, steelMat);
  piston1.position.set(0, 2.95, LINE1_Z + 0.05);
  balerGroup.add(piston1);

  const piston2 = new THREE.Mesh(pistonGeo, steelMat);
  piston2.position.set(0, 2.95, LINE2_Z + 0.05);
  balerGroup.add(piston2);

  // Initially hidden until player unlocks nodes in the Skill Tree
  belt1Group.visible = false;
  belt2Group.visible = false;
  archGroup.visible = false;
  balerGroup.visible = false;

  group.add(belt1Group);
  group.add(belt2Group);
  group.add(archGroup);
  group.add(balerGroup);

  // Shared geometries for bales & Golden Tickets
  const baleBoxGeo = track(new THREE.BoxGeometry(0.46, 0.24, 0.34));
  const baleRibbonGeo = track(new THREE.BoxGeometry(0.48, 0.26, 0.07));
  const ticketGeo = track(new THREE.BoxGeometry(0.48, 0.05, 0.28));
  const ticketHaloGeo = track(new THREE.TorusGeometry(0.32, 0.03, 8, 24));

  const createBaleMesh = (): THREE.Group => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(baleBoxGeo, balePaperMat);
    body.castShadow = true;
    g.add(body);
    const rib = new THREE.Mesh(baleRibbonGeo, baleRibbonMat);
    g.add(rib);
    return g;
  };

  const createGoldenTicketMesh = (): THREE.Group => {
    const g = new THREE.Group();
    const card = new THREE.Mesh(ticketGeo, goldenTicketMat);
    g.add(card);
    const halo = new THREE.Mesh(ticketHaloGeo, baleRibbonMat);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    return g;
  };

  const LINE1_MAX_LEN = LINE1_END_X - LINE1_START_X; // 18.6m = 1860cm
  let upgrades: ConveyorUpgradeState = { line1: false, line2: false, arch: false, balerLevel: 0 };
  let builtLengthCm = 0;
  let builtLenM = 0;
  let builtEndT = 0;
  let items: ConveyorItem[] = [];
  let nextItemId = 1;
  let hopperFlash = 0;
  let archFlash = 0;
  let archFlashGold = false;
  let animTime = 0;

  const syncBelt1Visual = () => {
    const active = builtLengthCm > 0;
    upgrades.line1 = active;
    belt1Group.visible = active;
    guide1.visible = builtLengthCm < 1860;
    if (active) {
      builtLenM = Math.max(0.45, (Math.min(1860, builtLengthCm) / 1860) * LINE1_MAX_LEN);
      builtEndT = Math.min(1, builtLenM / LINE1_MAX_LEN);
      const scaleX = Math.max(0.02, builtLenM / LINE1_MAX_LEN);
      belt1Asm.stretchGroup.scale.set(scaleX, 1, 1);
      belt1Asm.endRoller.position.x = LINE1_START_X + builtLenM;
      beltTex1.repeat.set(Math.max(0.4, scaleX * 6), 1);
      for (const leg of belt1Asm.legEntries) {
        leg.group.visible = leg.x <= LINE1_START_X + builtLenM - 0.12;
      }
    } else {
      builtLenM = 0;
      builtEndT = 0;
    }
  };

  const setBuiltLengthCm = (cm: number) => {
    builtLengthCm = Math.max(0, Math.min(1860, Math.round(cm)));
    syncBelt1Visual();
  };

  const setUpgrades = (next: ConveyorUpgradeState) => {
    upgrades = { ...next };
    syncBelt1Visual();
    belt2Group.visible = upgrades.line2;
    guide2.visible = !upgrades.line2;
    archGroup.visible = upgrades.arch;
    balerGroup.visible = upgrades.balerLevel > 0;
    ram2.visible = upgrades.line2;
    piston2.visible = upgrades.line2;
  };

  const getItemCount = (line?: 0 | 1): number => {
    if (line === undefined) return items.length;
    return items.filter((it) => it.line === line).length;
  };

  const clearItems = () => {
    for (const it of items) {
      group.remove(it.mesh);
    }
    items = [];
  };

  const spawnItem = (
    line: 0 | 1,
    tier: ReceiptTier,
    isGoldenTicket = false,
    price = 0.25,
    startT = 0,
  ): ConveyorItem | null => {
    if (line === 0 && !upgrades.line1) return null;
    if (line === 1 && !upgrades.line2) return null;
    if (getItemCount(line) >= MAX_ITEMS_PER_LINE) return null;

    const startX = line === 0 ? LINE1_START_X : LINE2_START_X;
    const endX = line === 0 ? LINE1_END_X : LINE2_END_X;
    const z = line === 0 ? LINE1_Z : LINE2_Z;
    const clampedT = THREE.MathUtils.clamp(startT, 0, 0.92);
    const mesh: THREE.Object3D = isGoldenTicket
      ? createGoldenTicketMesh()
      : receipts.createMesh(tier, nextItemId % 3);

    mesh.position.set(
      startX + (endX - startX) * clampedT,
      BELT_Y + (isGoldenTicket ? 0.24 : 0.08),
      z + (Math.random() - 0.5) * 0.34,
    );
    mesh.scale.setScalar(isGoldenTicket ? 1.15 : 0.85);
    group.add(mesh);

    const item: ConveyorItem = {
      id: nextItemId++,
      line,
      t: clampedT,
      tier,
      price,
      isGoldenTicket,
      baled: false,
      archScanned: false,
      mesh,
    };
    items.push(item);
    return item;
  };

  const getBeltDropTarget = (
    px: number,
    pz: number,
    line2Active: boolean,
  ): { line: 0 | 1; t: number; worldPos: THREE.Vector3; dist: number } | null => {
    if (!upgrades.line1) return null;
    let best: { line: 0 | 1; t: number; worldPos: THREE.Vector3; dist: number } | null = null;
    const lines: Array<{ line: 0 | 1; sx: number; ex: number; z: number }> = [
      { line: 0, sx: LINE1_START_X, ex: LINE1_START_X + Math.max(0.45, builtLenM), z: LINE1_Z },
    ];
    if (line2Active && upgrades.line2) {
      lines.push({ line: 1, sx: LINE2_START_X, ex: LINE2_END_X, z: LINE2_Z });
    }
    for (const ln of lines) {
      const clampedX = THREE.MathUtils.clamp(px, ln.sx, Math.max(ln.sx, ln.ex - 0.3));
      const dist = Math.hypot(px - clampedX, pz - ln.z);
      if (dist <= 3.8 && (!best || dist < best.dist)) {
        const fullLen = ln.line === 0 ? LINE1_MAX_LEN : LINE2_END_X - LINE2_START_X;
        const maxDropT = ln.line === 0 ? Math.max(0, builtEndT * 0.85) : 0.88;
        const t = THREE.MathUtils.clamp((clampedX - ln.sx) / fullLen, 0, maxDropT);
        best = {
          line: ln.line,
          t,
          worldPos: new THREE.Vector3(clampedX, BELT_Y + 0.14, ln.z),
          dist,
        };
      }
    }
    return best;
  };

  const _tmpPos = new THREE.Vector3();

  const update = (
    dt: number,
    speedMult: number,
    intakeActive: boolean,
    callbacks: ConveyorCallbacks,
    powered = true,
  ) => {
    animTime += dt;

    // Subtle animated guide dashes before built
    guideTex.offset.x -= dt * 0.25;

    // Live power beacon: green when wired to a generator, pulsing red when unpowered!
    if (powered) {
      powerBulbMat.color.setHex(0x4ade80);
      powerBulbMat.emissive.setHex(0x10b981);
      powerBulbMat.emissiveIntensity = 1.65;
    } else {
      powerBulbMat.color.setHex(0xf43f5e);
      powerBulbMat.emissive.setHex(0xbe123c);
      powerBulbMat.emissiveIntensity = 0.8 + Math.abs(Math.sin(animTime * 5.0)) * 1.4;
    }

    const effSpeed = powered ? speedMult : 0;

    if (upgrades.line1) {
      const scroll = dt * 0.22 * effSpeed;
      beltTex1.offset.x -= scroll;
      if (upgrades.line2) beltTex2.offset.x -= scroll * 1.1;

      fanGroup.rotation.y += dt * (intakeActive ? 3.5 : 1.0) * effSpeed;

      if (hopperFlash > 0) {
        hopperFlash = Math.max(0, hopperFlash - dt * 3.2);
      }
      hopperRingMat.opacity = 0.35 + Math.sin(animTime * 3.6) * 0.14 + hopperFlash * 0.55;
      hopperAccentMat.emissiveIntensity = powered ? 0.45 + hopperFlash * 1.8 : 0.12;
    }

    if (upgrades.arch) {
      if (archFlash > 0) {
        archFlash = Math.max(0, archFlash - dt * 4.0);
      }
      const col = archFlashGold ? 0xfacc15 : 0x34d399;
      archLaserMat.color.setHex(powered ? col : 0x475569);
      archLightMat.emissive.setHex(powered ? col : 0x334155);
      archLaserMat.opacity = powered ? 0.22 + archFlash * 0.55 + Math.sin(animTime * 6.0) * 0.06 : 0.06;
      archLightMat.emissiveIntensity = powered ? 1.2 + archFlash * 2.4 : 0.2;
    }

    if (upgrades.balerLevel > 0 && powered) {
      const cycle = Math.sin(animTime * 3.2 * effSpeed);
      const y1 = 1.68 + Math.max(0, cycle) * 0.72;
      const y2 = 1.68 + Math.max(0, -cycle) * 0.72;
      ram1.position.y = y1;
      piston1.position.y = (y1 + 3.4) / 2;
      ram2.position.y = y2;
      piston2.position.y = (y2 + 3.4) / 2;
    }

    // Advance belt items VERY slowly at base level (~31s end-to-end) so motor upgrades shine!
    const progressRate = 0.032 * effSpeed;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      const startX = it.line === 0 ? LINE1_START_X : LINE2_START_X;
      const endX = it.line === 0 ? LINE1_END_X : LINE2_END_X;
      const z = it.line === 0 ? LINE1_Z : LINE2_Z;

      const lineEndT = it.line === 0 ? Math.max(0.03, builtEndT) : 1.0;
      it.t += dt * progressRate;
      const clampedT = Math.min(lineEndT, it.t);
      const wx = startX + (endX - startX) * clampedT;
      it.mesh.position.x = wx;

      if (it.isGoldenTicket) {
        it.mesh.position.y = BELT_Y + 0.28 + Math.sin(animTime * 5.0 + it.id) * 0.06;
        it.mesh.rotation.y += dt * 3.0;
      } else if (it.baled) {
        it.mesh.position.y = BELT_Y + 0.13;
        it.mesh.rotation.y = Math.sin(it.id) * 0.1;
      } else {
        it.mesh.position.y = BELT_Y + 0.08;
        it.mesh.rotation.y = Math.sin(it.id * 1.7) * 0.45;
      }

      // Detector Arch auto-scan trigger
      if (upgrades.arch && !it.archScanned && it.t >= ARCH_T) {
        it.archScanned = true;
        _tmpPos.set(ARCH_X, BELT_Y + 0.5, z);
        archFlash = 1.0;
        archFlashGold = it.isGoldenTicket || it.tier === 'vip_gold';
        callbacks.onArchScan(it, _tmpPos);
      }

      // Scroll Baler compression -> transforms loose scroll into gold-ribbon banded bale!
      if (upgrades.balerLevel > 0 && !it.baled && !it.isGoldenTicket && it.t >= BALER_T) {
        it.baled = true;
        const oldPos = it.mesh.position.clone();
        group.remove(it.mesh);
        const bale = createBaleMesh();
        bale.position.copy(oldPos);
        bale.position.y = BELT_Y + 0.13;
        group.add(bale);
        it.mesh = bale;
      }

      // Reached built end of belt -> deposit into Altar tray or finish
      if (it.t >= lineEndT) {
        _tmpPos.set(startX + (endX - startX) * lineEndT, BELT_Y + 0.3, z);
        group.remove(it.mesh);
        items.splice(i, 1);
        callbacks.onEndReach(it, _tmpPos);
      }
    }
  };

  return {
    group,
    hopperWorld: new THREE.Vector3(-2.4, 0, LINE1_Z),
    archWorld: new THREE.Vector3(ARCH_X, 0, -0.05),
    balerWorld: new THREE.Vector3(BALER_X, 0, -0.05),
    beltSurfaceY: BELT_Y,
    setUpgrades,
    setBuiltLengthCm,
    spawnItem,
    getBeltDropTarget,
    getItemCount,
    clearItems,
    triggerHopperFlash: () => {
      hopperFlash = 1.0;
    },
    triggerArchFlash: (isGold = false) => {
      archFlash = 1.0;
      archFlashGold = isGold;
    },
    update,
    dispose: () => {
      clearItems();
      for (const d of disposables) d.dispose();
    },
  };
}
