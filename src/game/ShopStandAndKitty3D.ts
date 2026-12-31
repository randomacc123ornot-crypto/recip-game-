import * as THREE from 'three';

export interface ShopStandAndKittyRig {
  group: THREE.Group;
  shopStandWorld: THREE.Vector3;
  kittyWorld: THREE.Vector3;
  setBotGreeting: (text: string | null) => void;
  triggerBotHappyJump: () => void;
  setKittyState: (revealed: boolean, unlocked: boolean) => void;
  setCutsceneMode: (mode: 'none' | 'alarm' | 'blackout' | 'reveal') => void;
  update: (dt: number, playerNearShop: boolean) => void;
  dispose: () => void;
}

function makeAwningTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const stripeW = 64;
  for (let x = 0; x < c.width; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#f59e0b' : '#261a42';
    ctx.fillRect(x, 0, stripeW, c.height);
  }
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(0, c.height - 14, c.width, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeShopSignTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#140f24';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.textAlign = 'center';
  ctx.font = '800 38px "Cinzel", serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText('MACHINE SHOP', c.width / 2, 62);
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#fb923c';
  ctx.fillText('CONVEYORS & MORE [E]', c.width / 2, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

function makeSpeechBubbleTexture(text: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 156;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);

  // Rounded speech bubble card
  const x = 18;
  const y = 14;
  const w = c.width - 36;
  const h = 104;
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(c.width / 2 + 20, y + h);
  ctx.lineTo(c.width / 2, y + h + 28);
  ctx.lineTo(c.width / 2 - 20, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = '#18122b';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fffbeb';
  ctx.fillText(text, c.width / 2, y + h / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeBotFaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  // Happy glowing arched eyes + smile
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(82, 56, 20, Math.PI, 0, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(174, 56, 20, Math.PI, 0, false);
  ctx.stroke();
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(128, 72, 26, 0.2, Math.PI - 0.2, false);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildShopStandAndKitty3D(
  scannerPos: THREE.Vector3,
  maxAniso: number,
): ShopStandAndKittyRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Clear prominent floor location right beside the Power Dynamo & Conveyor Line
  const shopStandWorld = new THREE.Vector3(11.4, 0, -10.8);
  // Flush on top of the Scan Altar counter (cH = 0.96)
  const kittyWorld = new THREE.Vector3(scannerPos.x + 1.5, 0.96, scannerPos.z + 0.65);

  const woodMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2640, roughness: 0.72, metalness: 0.1 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.28, metalness: 0.85 }));
  const darkTrimMat = track(new THREE.MeshStandardMaterial({ color: 0x1c152e, roughness: 0.55, metalness: 0.55 }));
  const botTealMat = track(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.65 }));
  const botGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    }),
  );
  const ringMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // === 1. 3D MACHINE SHOP STAND ===
  const standGroup = new THREE.Group();
  standGroup.position.copy(shopStandWorld);

  // Wooden base platform
  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(5.6, 0.18, 3.6)), darkTrimMat);
  deck.position.y = 0.09;
  deck.receiveShadow = true;
  standGroup.add(deck);

  // Front merchant counter facing +Z (toward conveyor & player)
  const counter = new THREE.Mesh(track(new THREE.BoxGeometry(4.8, 1.15, 1.1)), woodMat);
  counter.position.set(0, 0.74, 0.75);
  counter.castShadow = true;
  counter.receiveShadow = true;
  standGroup.add(counter);

  const counterTop = new THREE.Mesh(track(new THREE.BoxGeometry(5.05, 0.14, 1.32)), brassMat);
  counterTop.position.set(0, 1.35, 0.75);
  counterTop.castShadow = true;
  standGroup.add(counterTop);

  // Mini spinning display conveyor / gear ornament sitting on the counter corner
  const displayGear = new THREE.Mesh(track(new THREE.TorusGeometry(0.28, 0.08, 10, 12)), brassMat);
  displayGear.position.set(-1.75, 1.72, 0.75);
  standGroup.add(displayGear);

  // Four corner canopy posts
  const postGeo = track(new THREE.CylinderGeometry(0.08, 0.09, 3.55, 10));
  for (const px of [-2.25, 2.25]) {
    for (const pz of [-1.25, 1.15]) {
      const p = new THREE.Mesh(postGeo, brassMat);
      p.position.set(px, 1.9, pz);
      p.castShadow = true;
      standGroup.add(p);
    }
  }

  // Striped fantasy awning roof (raised cleanly above the waving bot & speech bubble!)
  const awningTex = track(makeAwningTexture(maxAniso));
  const awning = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.4, 0.28, 3.25)),
    track(new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.6 })),
  );
  awning.position.set(0, 4.08, 0.05);
  awning.rotation.x = 0.14;
  awning.castShadow = true;
  standGroup.add(awning);

  // Shop sign board mounted on front awning
  const signTex = track(makeShopSignTexture(maxAniso));
  const sign = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.5, 0.85, 0.12)),
    track(new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.35 })),
  );
  sign.position.set(0, 4.72, 1.25);
  standGroup.add(sign);

  // Glowing floor invite ring
  const ring = new THREE.Mesh(track(new THREE.RingGeometry(2.8, 3.25, 42)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(0, 0.03, 1.35);
  standGroup.add(ring);

  // === 2. CUTE MERCHANT BOT BEHIND THE COUNTER ===
  const botGroup = new THREE.Group();
  botGroup.position.set(0, 0.2, -0.45);

  const botTorso = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.56, 1.18, 16)), botTealMat);
  botTorso.position.y = 1.18;
  botTorso.castShadow = true;
  botGroup.add(botTorso);

  const botNeck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 12)), brassMat);
  botNeck.position.y = 1.84;
  botGroup.add(botNeck);

  const botHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.95, 0.64, 0.72)), brassMat);
  botHead.position.y = 2.24;
  botHead.castShadow = true;
  botGroup.add(botHead);

  const faceTex = track(makeBotFaceTexture());
  const faceScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(0.78, 0.44)),
    track(new THREE.MeshBasicMaterial({ map: faceTex })),
  );
  faceScreen.position.set(0, 2.24, 0.365);
  botGroup.add(faceScreen);

  // Glowing antenna bobble
  const antStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 8)), brassMat);
  antStem.position.y = 2.74;
  botGroup.add(antStem);
  const antBulb = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 14, 14)), botGlowMat);
  antBulb.position.y = 2.94;
  botGroup.add(antBulb);

  // Waving right arm
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.58, 1.56, 0.08);
  const armMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.68, 0.18)), botTealMat);
  armMesh.position.y = -0.26;
  rightArmPivot.add(armMesh);
  const handBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 12, 12)), brassMat);
  handBall.position.y = -0.62;
  rightArmPivot.add(handBall);
  botGroup.add(rightArmPivot);

  // Speech bubble mounted cleanly IN FRONT of the counter/awning so it is never hidden!
  let bubbleTex: THREE.CanvasTexture | null = null;
  const bubbleMat = track(
    new THREE.SpriteMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  const bubbleSprite = new THREE.Sprite(bubbleMat);
  bubbleSprite.position.set(0, 3.15, 1.85);
  bubbleSprite.scale.set(4.9, 1.0, 1);
  bubbleSprite.visible = false;
  bubbleSprite.renderOrder = 60;
  botGroup.add(bubbleSprite);

  standGroup.add(botGroup);
  group.add(standGroup);

  // === 3. ADORABLE 3D TABLE KITTY (Revealed after 100 receipts!) ===
  const kittyGroup = new THREE.Group();
  kittyGroup.position.copy(kittyWorld);
  kittyGroup.rotation.y = -Math.PI * 0.45; // faces player standing at Scan Altar

  const furMat = track(new THREE.MeshStandardMaterial({ color: 0xfde6d2, roughness: 0.82 }));
  const patchMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e6b, roughness: 0.8 }));
  const pinkMat = track(new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.65 }));
  const eyeMat = track(new THREE.MeshBasicMaterial({ color: 0x1e1b2e }));
  const collarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    }),
  );
  const bellMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.2,
    }),
  );

  // Cute chunky seated body
  const kBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 18, 16)), furMat);
  kBody.scale.set(1.0, 1.15, 1.08);
  kBody.position.y = 0.24;
  kBody.castShadow = true;
  kittyGroup.add(kBody);

  // Tiny front paws
  const pawGeo = track(new THREE.SphereGeometry(0.065, 12, 10));
  for (const px of [-0.09, 0.09]) {
    const paw = new THREE.Mesh(pawGeo, furMat);
    paw.position.set(px, 0.06, 0.19);
    kittyGroup.add(paw);
  }

  // Collar + golden bell
  const collar = new THREE.Mesh(track(new THREE.TorusGeometry(0.16, 0.025, 10, 20)), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.42;
  kittyGroup.add(collar);
  const bell = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 12, 12)), bellMat);
  bell.position.set(0, 0.4, 0.17);
  kittyGroup.add(bell);

  // Bobbing head group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, 0.06);
  const kHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.21, 18, 16)), furMat);
  kHead.scale.set(1.12, 0.95, 0.96);
  headGroup.add(kHead);

  // Orange tabby patch on forehead
  const patch = new THREE.Mesh(track(new THREE.SphereGeometry(0.1, 12, 10)), patchMat);
  patch.position.set(0.08, 0.13, 0.08);
  headGroup.add(patch);

  // Pointed ears + pink inner ear
  const earGeo = track(new THREE.ConeGeometry(0.075, 0.15, 4));
  const innerEarGeo = track(new THREE.ConeGeometry(0.04, 0.09, 4));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, side === 1 ? patchMat : furMat);
    ear.position.set(side * 0.13, 0.19, -0.02);
    ear.rotation.z = side * -0.25;
    ear.rotation.y = Math.PI / 4;
    headGroup.add(ear);

    const inner = new THREE.Mesh(innerEarGeo, pinkMat);
    inner.position.set(side * 0.13, 0.185, 0.01);
    inner.rotation.z = side * -0.25;
    inner.rotation.y = Math.PI / 4;
    headGroup.add(inner);
  }

  // Big cute eyes + tiny pink nose
  const eyeGeo = track(new THREE.SphereGeometry(0.036, 10, 10));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.085, 0.02, 0.18);
    headGroup.add(eye);
  }
  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.024, 10, 10)), pinkMat);
  nose.position.set(0, -0.03, 0.2);
  headGroup.add(nose);
  kittyGroup.add(headGroup);

  // Swishing curved tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.14, -0.22);
  const tailMesh = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.045, 0.38, 10)), patchMat);
  tailMesh.position.set(0, 0.18, -0.08);
  tailMesh.rotation.x = -0.45;
  tailPivot.add(tailMesh);
  kittyGroup.add(tailPivot);

  // Cinematic spotlight beam & pulsing red alarm light around Twinkles!
  const beamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const spotlightCone = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.18, 1.55, 7.5, 24, 1, true)),
    beamMat,
  );
  spotlightCone.position.set(kittyWorld.x, kittyWorld.y + 3.75, kittyWorld.z);
  spotlightCone.visible = false;
  group.add(spotlightCone);

  const revealPointLight = new THREE.PointLight(0xffd788, 0, 14, 1.5);
  revealPointLight.position.set(kittyWorld.x, kittyWorld.y + 2.4, kittyWorld.z + 0.6);
  group.add(revealPointLight);

  const alarmPointLight = new THREE.PointLight(0xff1e2d, 0, 28, 1.2);
  alarmPointLight.position.set(kittyWorld.x - 1.0, kittyWorld.y + 3.6, kittyWorld.z + 1.2);
  group.add(alarmPointLight);

  kittyGroup.visible = false;
  group.add(kittyGroup);

  let currentBubbleText: string | null = null;
  let botJumpTimer = 0;
  let animT = 0;
  let kittyRevealed = false;
  let kittyUnlocked = false;
  let cutsceneMode: 'none' | 'alarm' | 'blackout' | 'reveal' = 'none';

  const setBotGreeting = (text: string | null) => {
    if (text === currentBubbleText) return;
    currentBubbleText = text;
    if (!text) {
      bubbleSprite.visible = false;
      return;
    }
    if (bubbleTex) bubbleTex.dispose();
    bubbleTex = makeSpeechBubbleTexture(text);
    bubbleMat.map = bubbleTex;
    bubbleMat.needsUpdate = true;
    bubbleSprite.visible = true;
  };

  const setKittyState = (revealed: boolean, unlocked: boolean) => {
    kittyRevealed = revealed;
    kittyUnlocked = unlocked;
    kittyGroup.visible = revealed;
    collarMat.emissiveIntensity = unlocked ? 1.8 : 0.2;
    bellMat.emissiveIntensity = unlocked ? 2.2 : 0.4;
  };

  const setCutsceneMode = (mode: 'none' | 'alarm' | 'blackout' | 'reveal') => {
    cutsceneMode = mode;
    if (mode === 'reveal') {
      kittyGroup.visible = true;
      spotlightCone.visible = true;
    } else if (mode === 'none') {
      spotlightCone.visible = false;
      beamMat.opacity = 0;
      revealPointLight.intensity = kittyUnlocked ? 12 : 4;
      alarmPointLight.intensity = 0;
    }
  };

  const update = (dt: number, playerNearShop: boolean) => {
    animT += dt;
    displayGear.rotation.z += dt * 1.4;
    ringMat.opacity = playerNearShop ? 0.65 + Math.sin(animT * 6) * 0.2 : 0.3 + Math.sin(animT * 3) * 0.12;

    if (bubbleSprite.visible) {
      bubbleSprite.position.y = 3.15 + Math.sin(animT * 3.4) * 0.08;
    }

    // Merchant bot bounce & wave!
    if (botJumpTimer > 0) {
      botJumpTimer = Math.max(0, botJumpTimer - dt);
      botGroup.position.y = 0.2 + Math.abs(Math.sin(botJumpTimer * Math.PI * 3)) * 0.42;
      rightArmPivot.rotation.z = -2.4 + Math.sin(animT * 18) * 0.35;
    } else {
      botGroup.position.y = 0.2 + Math.sin(animT * 2.8) * 0.04;
      rightArmPivot.rotation.z = playerNearShop
        ? -2.1 + Math.sin(animT * 9.5) * 0.45
        : -0.2 + Math.sin(animT * 2.2) * 0.08;
    }

    if (cutsceneMode === 'alarm') {
      alarmPointLight.intensity = Math.sin(animT * 18) > 0 ? 110 : 12;
      revealPointLight.intensity = 0;
      beamMat.opacity = 0;
    } else if (cutsceneMode === 'reveal') {
      alarmPointLight.intensity = 0;
      spotlightCone.visible = true;
      beamMat.opacity = 0.19 + Math.sin(animT * 3.2) * 0.04;
      revealPointLight.intensity = 28;
    } else if (cutsceneMode === 'blackout') {
      alarmPointLight.intensity = 0;
      revealPointLight.intensity = 0;
      beamMat.opacity = 0;
    }

    if (kittyRevealed || cutsceneMode === 'reveal') {
      headGroup.rotation.y = Math.sin(animT * 1.8) * 0.26;
      headGroup.rotation.z = Math.sin(animT * 2.5) * 0.09;
      tailPivot.rotation.z = Math.sin(animT * (kittyUnlocked || cutsceneMode === 'reveal' ? 5.6 : 2.6)) * 0.58;
      if (kittyUnlocked || cutsceneMode === 'reveal') {
        kittyGroup.position.y = kittyWorld.y + Math.abs(Math.sin(animT * 4.4)) * 0.06;
      } else {
        kittyGroup.position.y = kittyWorld.y;
      }
    }
  };

  return {
    group,
    shopStandWorld,
    kittyWorld,
    setBotGreeting,
    triggerBotHappyJump: () => {
      botJumpTimer = 1.1;
    },
    setKittyState,
    setCutsceneMode,
    update,
    dispose: () => {
      if (bubbleTex) bubbleTex.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
