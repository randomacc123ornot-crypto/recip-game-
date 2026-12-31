import * as THREE from 'three';
import { STORE_DEPTH, STORE_WIDTH } from './rules';

export interface FantasyDecorRig {
  group: THREE.Group;
  update: (dt: number, jukeboxActive: boolean) => void;
  dispose: () => void;
}

const _tmpMat4 = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpScale = new THREE.Vector3();
const _tmpEuler = new THREE.Euler();

function makeRuneCircleTexture(
  size: number,
  primary: string,
  secondary: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.46;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(cx, cy);

  // Outer double rings
  ctx.strokeStyle = primary;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.91, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = primary;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  // 8-point arcane star
  for (let pass = 0; pass < 2; pass++) {
    ctx.save();
    ctx.rotate((pass * Math.PI) / 4);
    ctx.strokeStyle = pass === 0 ? primary : secondary;
    ctx.lineWidth = pass === 0 ? 5 : 3;
    ctx.strokeRect(-r * 0.51, -r * 0.51, r * 1.02, r * 1.02);
    ctx.restore();
  }

  // Radial rune glyph ticks between outer and inner ring
  const glyphCount = 24;
  ctx.strokeStyle = primary;
  ctx.fillStyle = primary;
  for (let i = 0; i < glyphCount; i++) {
    const a = (i / glyphCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.lineWidth = i % 3 === 0 ? 6 : 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(0, -r * 0.74);
    ctx.stroke();

    // Small arcane rune diamond/bar glyph
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.arc(0, -r * 0.82, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-10, -r * 0.82);
      ctx.lineTo(10, -r * 0.82);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  return tex;
}

function makeRoseWindowTexture(size: number, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.47;

  const bg = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  bg.addColorStop(0, '#fef08a');
  bg.addColorStop(0.28, '#f59e0b');
  bg.addColorStop(0.58, '#6d28d9');
  bg.addColorStop(0.84, '#0f766e');
  bg.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  const petals = 12;
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < petals; i++) {
    ctx.save();
    ctx.rotate((i / petals) * Math.PI * 2);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(253, 224, 71, 0.72)'
        : i % 3 === 1
          ? 'rgba(52, 211, 153, 0.68)'
          : 'rgba(167, 139, 250, 0.72)';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.16);
    ctx.quadraticCurveTo(r * 0.18, -r * 0.56, 0, -r * 0.92);
    ctx.quadraticCurveTo(-r * 0.18, -r * 0.56, 0, -r * 0.16);
    ctx.fill();
    ctx.strokeStyle = '#120d1f';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();
  }

  // Dark iron lead tracery rings
  ctx.strokeStyle = '#120d1f';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.95, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  return tex;
}

function makeBannerTexture(
  primaryHex: string,
  trimHex: string,
  emblemType: 'star' | 'scroll' | 'moon',
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, primaryHex);
  grad.addColorStop(1, '#120e1f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  // Gold embroidered border
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, 220, 464);
  ctx.lineWidth = 4;
  ctx.strokeRect(32, 32, 192, 436);

  // Center crest
  ctx.save();
  ctx.translate(128, 230);
  ctx.strokeStyle = trimHex;
  ctx.fillStyle = trimHex;
  if (emblemType === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? 64 : 26;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  } else if (emblemType === 'moon') {
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = primaryHex;
    ctx.beginPath();
    ctx.arc(22, -10, 46, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#f5ead2';
    ctx.fillRect(-38, -54, 76, 108);
    ctx.fillStyle = trimHex;
    ctx.fillRect(-48, -62, 96, 14);
    ctx.fillRect(-48, 48, 96, 14);
    ctx.fillStyle = '#312e81';
    ctx.fillRect(-24, -26, 48, 6);
    ctx.fillRect(-24, -6, 40, 6);
    ctx.fillRect(-24, 14, 48, 6);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  return tex;
}

/**
 * Procedural Fantasy Cathedral Atmosphere & Architecture:
 * - Glowing concentric arcane rune circles on the floor
 * - Floating crystal chandeliers with orbiting shards
 * - Carved mossy stone pillars topped with flickering golden braziers
 * - Faceted emerald, sapphire, amethyst & amber crystal clusters
 * - Velvet hanging guild banners & cathedral stained-glass rose window
 * - Orbiting enchanted spellbooks & drifting golden firefly motes
 */
export function buildFantasyDecor3D(
  pilePos: THREE.Vector3,
  scannerPos: THREE.Vector3,
  maxAniso: number,
): FantasyDecorRig {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const tg = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const tm = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const tt = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  const stoneMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x454155,
      roughness: 0.88,
      metalness: 0.08,
    }),
  );
  const mossStoneMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d44,
      roughness: 0.92,
      metalness: 0.04,
    }),
  );
  const goldMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0xd9a13b,
      roughness: 0.28,
      metalness: 0.9,
    }),
  );
  const darkIronMat = tm(
    new THREE.MeshStandardMaterial({
      color: 0x201d2e,
      roughness: 0.5,
      metalness: 0.78,
    }),
  );
  const flameOuterMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xff8c1a,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  const flameCoreMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  );

  // =========================================================================
  // 1. GLOWING ARCANE RUNE CIRCLES (floor overlays with polygonOffset)
  // =========================================================================
  const pileRuneTex = tt(makeRuneCircleTexture(1024, '#fbbf24', '#34d399', maxAniso));
  const pileRuneMat = tm(
    new THREE.MeshBasicMaterial({
      map: pileRuneTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const pileRune = new THREE.Mesh(tg(new THREE.PlaneGeometry(46, 46)), pileRuneMat);
  pileRune.rotation.x = -Math.PI / 2;
  pileRune.position.set(pilePos.x, 0.035, pilePos.z);
  group.add(pileRune);

  const altarRuneTex = tt(makeRuneCircleTexture(512, '#38bdf8', '#a78bfa', maxAniso));
  const altarRuneMat = tm(
    new THREE.MeshBasicMaterial({
      map: altarRuneTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const altarRune = new THREE.Mesh(tg(new THREE.PlaneGeometry(13.5, 13.5)), altarRuneMat);
  altarRune.rotation.x = -Math.PI / 2;
  altarRune.position.set(scannerPos.x, 0.038, scannerPos.z + 1.0);
  group.add(altarRune);

  // =========================================================================
  // 2. STAINED-GLASS ROSE WINDOW (high on north cathedral wall)
  // =========================================================================
  const roseTex = tt(makeRoseWindowTexture(512, maxAniso));
  const roseMat = tm(
    new THREE.MeshBasicMaterial({
      map: roseTex,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const roseFrame = new THREE.Mesh(tg(new THREE.TorusGeometry(8.2, 0.62, 12, 36)), goldMat);
  roseFrame.position.set(0, 23.2, -STORE_DEPTH / 2 + 0.52);
  const roseDisc = new THREE.Mesh(tg(new THREE.CircleGeometry(7.9, 36)), roseMat);
  roseDisc.position.set(0, 23.2, -STORE_DEPTH / 2 + 0.58);
  group.add(roseFrame, roseDisc);

  // Warm tinted moon-beam glow light pouring from the rose window
  const roseGlow = new THREE.PointLight(0xfbbf24, 72, 54, 1.45);
  roseGlow.position.set(0, 22.8, -STORE_DEPTH / 2 + 5.0);
  group.add(roseGlow);

  // =========================================================================
  // 3. FLOATING CRYSTAL CHANDELIERS (composite brass rings + crystal prisms)
  // =========================================================================
  const chandelierRigs: Array<{
    root: THREE.Group;
    orbitRing: THREE.Group;
    baseY: number;
    phase: number;
  }> = [];
  const chandelierSpots: Array<{ x: number; y: number; z: number; color: number }> = [
    { x: -16, y: 27.6, z: -12, color: 0xa78bfa },
    { x: 18, y: 26.8, z: -10, color: 0x34d399 },
    { x: 20, y: 26.2, z: 12, color: 0xfbbf24 },
    { x: -20, y: 27.2, z: 16, color: 0x38bdf8 },
  ];

  const shardGeo = tg(new THREE.OctahedronGeometry(0.42, 0));
  const coreGeo = tg(new THREE.OctahedronGeometry(0.95, 0));
  const outerRingGeo = tg(new THREE.TorusGeometry(2.3, 0.09, 10, 28));
  const innerRingGeo = tg(new THREE.TorusGeometry(1.45, 0.06, 8, 22));
  const chainGeo = tg(new THREE.CylinderGeometry(0.04, 0.04, 4.2, 6));

  for (let i = 0; i < chandelierSpots.length; i++) {
    const spot = chandelierSpots[i];
    const root = new THREE.Group();
    root.position.set(spot.x, spot.y, spot.z);

    const crystalMat = tm(
      new THREE.MeshPhysicalMaterial({
        color: spot.color,
        emissive: spot.color,
        emissiveIntensity: 1.15,
        roughness: 0.14,
        metalness: 0.12,
        clearcoat: 1.0,
      }),
    );

    const chain = new THREE.Mesh(chainGeo, darkIronMat);
    chain.position.y = 2.6;
    const crownRing = new THREE.Mesh(outerRingGeo, goldMat);
    crownRing.rotation.x = Math.PI / 2;
    const subRing = new THREE.Mesh(innerRingGeo, goldMat);
    subRing.rotation.x = Math.PI / 2;
    subRing.position.y = -0.55;
    const core = new THREE.Mesh(coreGeo, crystalMat);
    core.scale.set(0.85, 1.45, 0.85);
    core.position.y = -0.35;

    const orbitRing = new THREE.Group();
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const shard = new THREE.Mesh(shardGeo, crystalMat);
      shard.scale.set(0.7, 1.55, 0.7);
      shard.position.set(Math.cos(a) * 2.3, -0.35 + (s % 2) * 0.35, Math.sin(a) * 2.3);
      orbitRing.add(shard);
    }

    root.add(chain, crownRing, subRing, core, orbitRing);
    group.add(root);
    chandelierRigs.push({ root, orbitRing, baseY: spot.y, phase: i * 1.6 });
  }

  // =========================================================================
  // 4. MOSSY RUNESTONE PILLARS WITH FLICKERING BRAZIER TORCHES
  // =========================================================================
  const flames: Array<{ outer: THREE.Mesh; core: THREE.Mesh; phase: number; baseY: number }> = [];
  const pillarCoords: Array<[number, number]> = [
    [-44, -18],
    [-44, 18],
    [43, -18],
    [43, 18],
    [-22, -29],
    [22, -29],
    [-22, 29],
    [22, 29],
  ];

  const basePlinthGeo = tg(new THREE.BoxGeometry(2.8, 1.4, 2.8));
  const shaftGeo = tg(new THREE.CylinderGeometry(1.0, 1.2, 31.2, 8));
  const capGeo = tg(new THREE.BoxGeometry(3.1, 1.2, 3.1));
  const bandGeo = tg(new THREE.TorusGeometry(1.12, 0.14, 8, 8));
  const bowlGeo = tg(new THREE.CylinderGeometry(0.62, 0.34, 0.42, 10));
  const flameOuterGeo = tg(new THREE.ConeGeometry(0.42, 1.15, 8));
  const flameCoreGeo = tg(new THREE.ConeGeometry(0.22, 0.72, 8));

  for (let i = 0; i < pillarCoords.length; i++) {
    const [px, pz] = pillarCoords[i];
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);

    const plinth = new THREE.Mesh(basePlinthGeo, mossStoneMat);
    plinth.position.y = 0.7;
    plinth.receiveShadow = true;
    const shaft = new THREE.Mesh(shaftGeo, stoneMat);
    shaft.position.y = 16.8;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    const cap = new THREE.Mesh(capGeo, mossStoneMat);
    cap.position.y = 32.8;

    const bandLow = new THREE.Mesh(bandGeo, goldMat);
    bandLow.rotation.x = Math.PI / 2;
    bandLow.position.y = 3.6;
    const bandHigh = new THREE.Mesh(bandGeo, goldMat);
    bandHigh.rotation.x = Math.PI / 2;
    bandHigh.position.y = 24.4;

    // Iron brazier mounted facing hall center
    const toCenterAngle = Math.atan2(-px, -pz);
    const arm = new THREE.Group();
    arm.rotation.y = toCenterAngle;
    const bracket = new THREE.Mesh(tg(new THREE.BoxGeometry(0.18, 0.24, 1.3)), darkIronMat);
    bracket.position.set(0, 4.1, 1.2);
    const bowl = new THREE.Mesh(bowlGeo, darkIronMat);
    bowl.position.set(0, 4.42, 1.65);
    const fOuter = new THREE.Mesh(flameOuterGeo, flameOuterMat);
    fOuter.position.set(0, 5.05, 1.65);
    const fCore = new THREE.Mesh(flameCoreGeo, flameCoreMat);
    fCore.position.set(0, 4.92, 1.65);
    arm.add(bracket, bowl, fOuter, fCore);

    flames.push({ outer: fOuter, core: fCore, phase: i * 1.13, baseY: 5.05 });
    pg.add(plinth, shaft, cap, bandLow, bandHigh, arm);
    group.add(pg);
  }

  // Two subtle warm brazier pool lights on opposite flanks
  const brazierLightA = new THREE.PointLight(0xffa94d, 42, 30, 1.6);
  brazierLightA.position.set(-28, 6.2, 8);
  const brazierLightB = new THREE.PointLight(0xffa94d, 42, 30, 1.6);
  brazierLightB.position.set(28, 6.2, -8);
  group.add(brazierLightA, brazierLightB);

  // =========================================================================
  // 5. GLOWING CRYSTAL CLUSTERS (faceted emerald, amethyst, sapphire, amber)
  // =========================================================================
  const crystalPalette = [0x34d399, 0xa78bfa, 0x38bdf8, 0xfbbf24];
  const crystalMats = crystalPalette.map((hex) =>
    tm(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.72,
        roughness: 0.18,
        metalness: 0.15,
        clearcoat: 1.0,
      }),
    ),
  );
  const clusterSpots: Array<[number, number, number]> = [
    [-38, -23, 1.4],
    [-39, -3, 1.1],
    [-38, 22, 1.5],
    [38, -22, 1.4],
    [39, -1, 1.2],
    [38, 23, 1.5],
    [-25, 25, 0.95],
    [13, -24, 1.15],
  ];
  const spireGeo = tg(new THREE.ConeGeometry(0.55, 3.2, 6));
  const boulderGeo = tg(new THREE.DodecahedronGeometry(1.15, 0));

  for (let i = 0; i < clusterSpots.length; i++) {
    const [cx, cz, scale] = clusterSpots[i];
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.scale.setScalar(scale);

    const rock = new THREE.Mesh(boulderGeo, mossStoneMat);
    rock.position.y = 0.52;
    rock.scale.set(1.25, 0.65, 1.15);
    cg.add(rock);

    const mat = crystalMats[i % crystalMats.length];
    for (let s = 0; s < 5; s++) {
      const a = (s / 5) * Math.PI * 2 + i * 0.4;
      const spire = new THREE.Mesh(spireGeo, mat);
      const h = s === 0 ? 1.35 : 0.65 + (s % 3) * 0.24;
      spire.scale.set(0.65 + (s % 2) * 0.25, h, 0.65 + (s % 2) * 0.25);
      spire.position.set(Math.cos(a) * (s === 0 ? 0 : 0.58), h * 1.35, Math.sin(a) * (s === 0 ? 0 : 0.58));
      spire.rotation.set(
        s === 0 ? 0.08 : Math.sin(a) * 0.38,
        a,
        s === 0 ? -0.05 : -Math.cos(a) * 0.38,
      );
      cg.add(spire);
    }
    group.add(cg);
  }

  // =========================================================================
  // 6. VELVET GUILD BANNERS (east/west walls)
  // =========================================================================
  const bannerTexs = [
    tt(makeBannerTexture('#312e81', '#fbbf24', 'star', maxAniso)),
    tt(makeBannerTexture('#065f46', '#fde047', 'scroll', maxAniso)),
    tt(makeBannerTexture('#581c87', '#e9d5ff', 'moon', maxAniso)),
  ];
  const bannerMats = bannerTexs.map((t) =>
    tm(new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, side: THREE.DoubleSide })),
  );
  const bannerGeo = tg(new THREE.PlaneGeometry(3.2, 7.2));
  const rodGeo = tg(new THREE.CylinderGeometry(0.11, 0.11, 3.8, 8));

  const zList = [-16, 0, 16];
  for (let i = 0; i < zList.length; i++) {
    const bz = zList[i];
    // West wall
    const wRod = new THREE.Mesh(rodGeo, goldMat);
    wRod.rotation.x = Math.PI / 2;
    wRod.position.set(-STORE_WIDTH / 2 + 0.58, 22.8, bz);
    const wCloth = new THREE.Mesh(bannerGeo, bannerMats[i % bannerMats.length]);
    wCloth.rotation.y = Math.PI / 2;
    wCloth.position.set(-STORE_WIDTH / 2 + 0.62, 19.1, bz);
    // East wall
    const eRod = new THREE.Mesh(rodGeo, goldMat);
    eRod.rotation.x = Math.PI / 2;
    eRod.position.set(STORE_WIDTH / 2 - 0.58, 22.8, bz);
    const eCloth = new THREE.Mesh(bannerGeo, bannerMats[(i + 1) % bannerMats.length]);
    eCloth.rotation.y = -Math.PI / 2;
    eCloth.position.set(STORE_WIDTH / 2 - 0.62, 19.1, bz);
    group.add(wRod, wCloth, eRod, eCloth);
  }

  // =========================================================================
  // 7. ORBITING ENCHANTED SPELLBOOKS (hovering around the scanner altar)
  // =========================================================================
  const books: Array<{ root: THREE.Group; center: THREE.Vector3; radius: number; speed: number; phase: number }> = [];
  const bookCoverColors = [0x6d28d9, 0x0f766e, 0x9f1239, 0x1d4ed8];
  const bookPageMat = tm(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.9 }));
  const coverGeo = tg(new THREE.BoxGeometry(0.62, 0.08, 0.85));
  const pagesGeo = tg(new THREE.BoxGeometry(0.56, 0.14, 0.78));

  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group();
    const coverMat = tm(
      new THREE.MeshStandardMaterial({ color: bookCoverColors[i], roughness: 0.55, metalness: 0.2 }),
    );
    const cTop = new THREE.Mesh(coverGeo, coverMat);
    cTop.position.y = 0.09;
    const cBot = new THREE.Mesh(coverGeo, coverMat);
    cBot.position.y = -0.09;
    const pages = new THREE.Mesh(pagesGeo, bookPageMat);
    const clasp = new THREE.Mesh(tg(new THREE.BoxGeometry(0.18, 0.24, 0.12)), goldMat);
    clasp.position.x = 0.31;
    bg.add(cTop, cBot, pages, clasp);
    group.add(bg);
    books.push({
      root: bg,
      center: new THREE.Vector3(scannerPos.x, 4.4 + (i % 2) * 1.1, scannerPos.z + 0.5),
      radius: 4.5 + i * 0.55,
      speed: 0.35 + i * 0.08,
      phase: (i / 4) * Math.PI * 2,
    });
  }

  // =========================================================================
  // 8. DRIFTING GOLDEN FIREFLY / MANA MOTE CLOUD (InstancedMesh, zero GC)
  // =========================================================================
  const moteCount = 120;
  const moteGeo = tg(new THREE.OctahedronGeometry(0.085, 0));
  const moteMat = tm(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const moteMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
  moteMesh.frustumCulled = false;

  const moteBaseX = new Float32Array(moteCount);
  const moteBaseY = new Float32Array(moteCount);
  const moteBaseZ = new Float32Array(moteCount);
  const motePhase = new Float32Array(moteCount);
  const moteSpeed = new Float32Array(moteCount);
  const tmpColor = new THREE.Color();

  for (let i = 0; i < moteCount; i++) {
    moteBaseX[i] = (Math.random() - 0.5) * (STORE_WIDTH - 8);
    moteBaseY[i] = 1.4 + Math.random() * 27.5;
    moteBaseZ[i] = (Math.random() - 0.5) * (STORE_DEPTH - 8);
    motePhase[i] = Math.random() * Math.PI * 2;
    moteSpeed[i] = 0.4 + Math.random() * 0.8;
    const tintHex = crystalPalette[i % crystalPalette.length];
    tmpColor.setHex(i % 2 === 0 ? 0xfde68a : tintHex);
    moteMesh.setColorAt(i, tmpColor);
  }
  if (moteMesh.instanceColor) moteMesh.instanceColor.needsUpdate = true;
  group.add(moteMesh);

  let anim = 0;

  return {
    group,
    update: (dt: number, jukeboxActive: boolean) => {
      anim += dt;
      pileRune.rotation.z += dt * (jukeboxActive ? 0.35 : 0.12);
      altarRune.rotation.z -= dt * (jukeboxActive ? 0.55 : 0.22);
      pileRuneMat.opacity = 0.52 + Math.sin(anim * 1.6) * 0.14;
      altarRuneMat.opacity = 0.58 + Math.sin(anim * 2.2) * 0.16;

      for (let i = 0; i < chandelierRigs.length; i++) {
        const ch = chandelierRigs[i];
        ch.root.position.y = ch.baseY + Math.sin(anim * 0.9 + ch.phase) * 0.28;
        ch.orbitRing.rotation.y += dt * (jukeboxActive ? 1.2 : 0.42);
      }

      for (let i = 0; i < flames.length; i++) {
        const fl = flames[i];
        const flicker = 0.86 + Math.sin(anim * 13 + fl.phase) * 0.14 + Math.cos(anim * 23 + fl.phase) * 0.08;
        fl.outer.scale.set(1, flicker, 1);
        fl.core.scale.set(1, 0.9 + Math.sin(anim * 17 + fl.phase) * 0.14, 1);
      }

      for (let i = 0; i < books.length; i++) {
        const b = books[i];
        const a = anim * b.speed + b.phase;
        b.root.position.set(
          b.center.x + Math.cos(a) * b.radius,
          b.center.y + Math.sin(anim * 1.8 + b.phase) * 0.4,
          b.center.z + Math.sin(a) * b.radius,
        );
        b.root.rotation.y = -a;
        b.root.rotation.z = Math.sin(anim * 1.2 + b.phase) * 0.16;
      }

      for (let i = 0; i < moteCount; i++) {
        const p = motePhase[i] + anim * moteSpeed[i];
        _tmpPos.set(
          moteBaseX[i] + Math.sin(p * 0.7) * 0.9,
          moteBaseY[i] + Math.sin(p) * 0.65,
          moteBaseZ[i] + Math.cos(p * 0.55) * 0.9,
        );
        const pulse = 0.55 + Math.sin(p * 2.2) * 0.45;
        _tmpScale.setScalar(pulse * (jukeboxActive ? 1.35 : 1));
        _tmpEuler.set(p, p * 0.8, 0);
        _tmpQuat.setFromEuler(_tmpEuler);
        _tmpMat4.compose(_tmpPos, _tmpQuat, _tmpScale);
        moteMesh.setMatrixAt(i, _tmpMat4);
      }
      moteMesh.instanceMatrix.needsUpdate = true;
    },
    dispose: () => {
      for (const t of texs) t.dispose();
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
