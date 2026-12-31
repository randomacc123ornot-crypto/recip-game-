import * as THREE from 'three';

export interface FactoryMachineVisualState {
  steamDynamoLv: number;
  arcTurbineLv: number;
  runeReactorLv: number;
  overdriveCapLv: number;
  turboScannerLv: number;
  ticketRadarLv: number;
  isBrownout: boolean;
  overdriveActive: boolean;
  efficiency: number;
}

export interface FactoryMachinesRig {
  group: THREE.Group;
  generatorWorld: THREE.Vector3;
  turboWorld: THREE.Vector3;
  radarWorld: THREE.Vector3;
  setVisualState: (s: FactoryMachineVisualState) => void;
  triggerCrankFlash: () => void;
  triggerSonarPing: () => void;
  triggerTurboFlash: () => void;
  update: (dt: number) => void;
  dispose: () => void;
}

function makeSignTexture(title: string, subtitle: string, accent: string, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#151026';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.textAlign = 'center';
  ctx.font = '800 34px "Cinzel", serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(title, c.width / 2, 60);
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = accent;
  ctx.fillText(subtitle, c.width / 2, 99);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function buildFactoryMachines3D(maxAniso: number): FactoryMachinesRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const generatorWorld = new THREE.Vector3(5.0, 0, -8.2);
  const turboWorld = new THREE.Vector3(17.8, 0, -6.4);
  const radarWorld = new THREE.Vector3(10.5, 0, 8.6);

  const steelMat = track(
    new THREE.MeshStandardMaterial({ color: 0x352e4f, roughness: 0.42, metalness: 0.72 }),
  );
  const darkIronMat = track(
    new THREE.MeshStandardMaterial({ color: 0x1b162a, roughness: 0.56, metalness: 0.65 }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.3, metalness: 0.82 }),
  );
  const plasmaMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0xa855f7,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
  );
  const cableMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.9,
      roughness: 0.35,
    }),
  );
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xc084fc,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const turboGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6ee7b7,
      emissive: 0x10b981,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );
  const radarGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    }),
  );
  const sonarMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // === 1. POWER GRID JUNCTION PAD (Hosts purchased Steam Dynamo, Arc Turbine & Rune Reactor) ===
  const genGroup = new THREE.Group();
  genGroup.position.copy(generatorWorld);

  const genPad = new THREE.Mesh(track(new THREE.CylinderGeometry(3.2, 3.5, 0.2, 24)), darkIronMat);
  genPad.position.y = 0.1;
  genPad.receiveShadow = true;
  genGroup.add(genPad);

  // Subtle brass hub plate indicating where purchased power generators mount
  const hubBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.9, 1.15, 0.26, 16)), steelMat);
  hubBase.position.y = 0.22;
  genGroup.add(hubBase);

  const hubGlow = new THREE.Mesh(track(new THREE.TorusGeometry(0.98, 0.055, 10, 24)), plasmaMat);
  hubGlow.rotation.x = Math.PI / 2;
  hubGlow.position.y = 0.26;
  genGroup.add(hubGlow);

  // Empty dummy refs kept minimal for animation hooks (no hand-crank machine!)
  const crankWheel = new THREE.Group();
  genGroup.add(crankWheel);
  const genRing = new THREE.Mesh(track(new THREE.RingGeometry(2.9, 3.1, 36)), ringMat);
  genRing.rotation.x = -Math.PI / 2;
  genRing.position.y = 0.04;
  genRing.visible = false;
  genGroup.add(genRing);

  const genSignTex = track(makeSignTexture('POWER GRID', 'BUY IN SHOP STAND', '#c084fc', maxAniso));
  const genSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 0.72, 0.1)),
    track(new THREE.MeshStandardMaterial({ map: genSignTex, roughness: 0.35 })),
  );
  genSign.position.set(0, 3.25, -1.6);
  genGroup.add(genSign);
  const genPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.08, 3.0, 10)), brassMat);
  genPost.position.set(0, 1.7, -1.6);
  genGroup.add(genPost);

  // Upgrade visual tier: Steam Dynamo tank
  const steamGroup = new THREE.Group();
  const steamTank = new THREE.Mesh(track(new THREE.CylinderGeometry(0.68, 0.68, 2.2, 18)), brassMat);
  steamTank.position.set(-2.0, 1.22, -0.4);
  steamTank.castShadow = true;
  steamGroup.add(steamTank);
  const steamCoil = new THREE.Mesh(track(new THREE.TorusGeometry(0.75, 0.07, 10, 20)), plasmaMat);
  steamCoil.rotation.x = Math.PI / 2;
  steamCoil.position.set(-2.0, 1.8, -0.4);
  steamGroup.add(steamCoil);
  steamGroup.visible = false;
  genGroup.add(steamGroup);

  // Upgrade visual tier: Arc Turbine tall rotor
  const turbineGroup = new THREE.Group();
  const turbineBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.9, 1.0, 16)), darkIronMat);
  turbineBase.position.set(2.05, 0.62, -0.35);
  turbineGroup.add(turbineBase);
  const turbineRotor = new THREE.Group();
  turbineRotor.position.set(2.05, 2.1, -0.35);
  const tCore = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.28, 2.2, 14)), steelMat);
  turbineRotor.add(tCore);
  for (let i = 0; i < 3; i++) {
    const tRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.72, 0.06, 10, 24)), plasmaMat);
    tRing.position.y = (i - 1) * 0.68;
    tRing.rotation.x = Math.PI / 2;
    turbineRotor.add(tRing);
  }
  turbineGroup.add(turbineRotor);
  turbineGroup.visible = false;
  genGroup.add(turbineGroup);

  // Upgrade visual tier: Rune Reactor floating crystal pylon
  const reactorGroup = new THREE.Group();
  const reactorCrystal = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.95, 0)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        emissive: 0x0ea5e9,
        emissiveIntensity: 2.0,
        roughness: 0.14,
        metalness: 0.4,
      }),
    ),
  );
  reactorCrystal.position.set(0, 4.9, 0);
  reactorGroup.add(reactorCrystal);
  const reactorRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.38, 0.07, 10, 28)), brassMat);
  reactorRing.position.set(0, 4.9, 0);
  reactorGroup.add(reactorRing);
  reactorGroup.visible = false;
  genGroup.add(reactorGroup);

  // Floor glowing power conduit cable connecting Dynamo -> Conveyor Line
  const cable = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.08, 6.2)), cableMat);
  cable.position.set(generatorWorld.x, 0.04, -5.1);
  group.add(cable);

  group.add(genGroup);

  // === 2. THERMAL TURBO-SCANNER TOWER ===
  const turboGroup = new THREE.Group();
  turboGroup.position.copy(turboWorld);

  const turboBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.3, 1.5, 0.9, 18)), darkIronMat);
  turboBase.position.y = 0.45;
  turboGroup.add(turboBase);
  const turboColumn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.75, 0.85, 3.2, 16)), steelMat);
  turboColumn.position.y = 2.4;
  turboColumn.castShadow = true;
  turboGroup.add(turboColumn);

  const turboRingGroup = new THREE.Group();
  turboRingGroup.position.y = 2.5;
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.05, 0.07, 10, 24)), turboGlowMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = (i - 1) * 0.85;
    turboRingGroup.add(ring);
  }
  turboGroup.add(turboRingGroup);

  // Glowing laser beam shooting down to the Scan Altar tray
  const turboBeam = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.06, 0.14, 5.2, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45 })),
  );
  turboBeam.position.set(1.2, 2.2, 2.5);
  turboBeam.rotation.z = -0.35;
  turboBeam.rotation.x = 0.82;
  turboGroup.add(turboBeam);

  const turboSignTex = track(makeSignTexture('TURBO SCANNER', 'AUTO-SCANS TRAY', '#34d399', maxAniso));
  const turboSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 0.62, 0.09)),
    track(new THREE.MeshStandardMaterial({ map: turboSignTex, roughness: 0.35 })),
  );
  turboSign.position.set(0, 4.55, 0);
  turboGroup.add(turboSign);

  turboGroup.visible = false;
  group.add(turboGroup);

  // === 3. GOLDEN TICKET RADAR DISH ===
  const radarGroup = new THREE.Group();
  radarGroup.position.copy(radarWorld);

  const radarBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.1, 1.4, 1.4, 16)), steelMat);
  radarBase.position.y = 0.7;
  radarGroup.add(radarBase);

  const radarHead = new THREE.Group();
  radarHead.position.y = 1.9;
  const dishGeo = track(new THREE.SphereGeometry(1.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.42));
  const dishMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd9a13b,
      roughness: 0.28,
      metalness: 0.82,
      side: THREE.DoubleSide,
    }),
  );
  const dish = new THREE.Mesh(dishGeo, dishMat);
  dish.rotation.x = -Math.PI * 0.35;
  radarHead.add(dish);
  const tip = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 14, 14)), radarGlowMat);
  tip.position.set(0, 0.9, -1.1);
  radarHead.add(tip);
  radarGroup.add(radarHead);

  const radarSignTex = track(makeSignTexture('TICKET RADAR', 'PRESS [R] TO PING', '#facc15', maxAniso));
  const radarSign = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 0.62, 0.09)),
    track(new THREE.MeshStandardMaterial({ map: radarSignTex, roughness: 0.35 })),
  );
  radarSign.position.set(0, 3.85, 0);
  radarGroup.add(radarSign);

  radarGroup.visible = false;
  group.add(radarGroup);

  // Expanding 3D sonar pulse ring centered on the 24m mountain
  const sonarRing = new THREE.Mesh(track(new THREE.RingGeometry(0.85, 1.0, 56)), sonarMat);
  sonarRing.rotation.x = -Math.PI / 2;
  sonarRing.position.set(-22, 0.25, -2.5);
  group.add(sonarRing);

  let state: FactoryMachineVisualState = {
    steamDynamoLv: 0,
    arcTurbineLv: 0,
    runeReactorLv: 0,
    overdriveCapLv: 0,
    turboScannerLv: 0,
    ticketRadarLv: 0,
    isBrownout: false,
    overdriveActive: false,
    efficiency: 1.0,
  };
  let crankFlash = 0;
  let turboFlash = 0;
  let sonarAge = -1;
  let animT = 0;

  const setVisualState = (next: FactoryMachineVisualState) => {
    state = { ...next };
    steamGroup.visible = state.steamDynamoLv > 0;
    turbineGroup.visible = state.arcTurbineLv > 0;
    reactorGroup.visible = state.runeReactorLv > 0;
    turboGroup.visible = state.turboScannerLv > 0;
    radarGroup.visible = state.ticketRadarLv > 0;
  };

  const update = (dt: number) => {
    animT += dt;
    if (crankFlash > 0) crankFlash = Math.max(0, crankFlash - dt * 2.2);
    if (turboFlash > 0) turboFlash = Math.max(0, turboFlash - dt * 3.5);

    const spinRate = (state.overdriveActive ? 4.2 : 1.0 + state.efficiency * 0.5) + crankFlash * 6.0;
    crankWheel.rotation.z -= dt * 1.4 * spinRate;
    if (turbineGroup.visible) turbineRotor.rotation.y += dt * 3.2 * spinRate;
    if (reactorGroup.visible) {
      reactorCrystal.rotation.y += dt * 1.2 * spinRate;
      reactorCrystal.rotation.x = Math.sin(animT * 2.1) * 0.3;
      reactorCrystal.position.y = 4.9 + Math.sin(animT * 2.6) * 0.22;
      reactorRing.rotation.x += dt * 1.8 * spinRate;
      reactorRing.rotation.y -= dt * 1.1 * spinRate;
    }

    const col = state.isBrownout
      ? Math.sin(animT * 9.0) > 0
        ? 0xf43f5e
        : 0xf59e0b
      : state.overdriveActive
        ? 0xf43f5e
        : 0xc084fc;
    plasmaMat.emissive.setHex(col);
    plasmaMat.emissiveIntensity = (state.overdriveActive ? 2.8 : 1.4) + crankFlash * 2.0;
    cableMat.emissive.setHex(state.isBrownout ? 0xf59e0b : state.overdriveActive ? 0xf43f5e : 0x9333ea);
    ringMat.color.setHex(col);
    ringMat.opacity = 0.35 + Math.sin(animT * 4.0) * 0.12 + crankFlash * 0.5;

    if (turboGroup.visible) {
      turboRingGroup.rotation.y += dt * 2.4 * spinRate;
      turboGlowMat.emissiveIntensity = 1.2 + turboFlash * 2.4;
      (turboBeam.material as THREE.MeshBasicMaterial).opacity = 0.2 + turboFlash * 0.65;
    }

    if (radarGroup.visible) {
      radarHead.rotation.y += dt * 1.1;
    }

    if (sonarAge >= 0) {
      sonarAge += dt;
      const p = sonarAge / 1.8;
      if (p >= 1) {
        sonarAge = -1;
        sonarMat.opacity = 0;
      } else {
        const sc = 1 + p * 32;
        sonarRing.scale.set(sc, sc, 1);
        sonarRing.position.y = 0.3 + Math.sin(p * Math.PI) * 18.0;
        sonarMat.opacity = (1 - p) * 0.88;
      }
    }
  };

  return {
    group,
    generatorWorld,
    turboWorld,
    radarWorld,
    setVisualState,
    triggerCrankFlash: () => {
      crankFlash = 1.0;
    },
    triggerSonarPing: () => {
      sonarAge = 0;
    },
    triggerTurboFlash: () => {
      turboFlash = 1.0;
    },
    update,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
