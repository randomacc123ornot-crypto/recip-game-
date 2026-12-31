import * as THREE from 'three';
import type { PlacedPowerNode, PowerCableLink, PowerNodeKind } from './types';

export const CONVEYOR_PLUG_POS = new THREE.Vector3(-2.4, 1.35, -2.0);
export const ALTAR_PLUG_POS = new THREE.Vector3(18.6, 1.55, -1.5);

export interface PowerPropagationResult {
  poweredKeys: Set<string>;
  conveyorPowered: boolean;
  altarPowered: boolean;
  totalWatts: number;
}

export function nodeKey(id: number): string {
  return `n:${id}`;
}

export function getSocketPos(
  key: string,
  nodes: readonly PlacedPowerNode[],
): THREE.Vector3 | null {
  if (key === 'conveyor') return CONVEYOR_PLUG_POS.clone();
  if (key === 'altar') return ALTAR_PLUG_POS.clone();
  if (key.startsWith('n:')) {
    const id = Number(key.slice(2));
    const node = nodes.find((n) => n.id === id);
    if (!node) return null;
    const h = node.kind === 'pole' ? 2.65 : node.kind === 'reactor' ? 2.1 : node.kind === 'arc_gen' ? 1.55 : 1.18;
    return new THREE.Vector3(node.x, h, node.z);
  }
  return null;
}

export function getSocketLabel(key: string): string {
  if (key === 'conveyor') return 'Conveyor Plug';
  if (key === 'altar') return 'Scan Altar Plug';
  if (key.startsWith('n:')) return `Power Unit #${key.slice(2)}`;
  return 'Socket';
}

export function computePowerPropagation(
  nodes: readonly PlacedPowerNode[],
  links: readonly PowerCableLink[],
): PowerPropagationResult {
  const poweredKeys = new Set<string>();
  const adj = new Map<string, string[]>();
  const addEdge = (a: string, b: string) => {
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push(b);
    adj.get(b)!.push(a);
  };

  for (const l of links) {
    addEdge(l.from, l.to);
  }

  // Also allow close wireless/plug-in range between nodes and machine plugs!
  for (const n of nodes) {
    const nk = nodeKey(n.id);
    if (n.wattsOutput <= 0) continue;
    const distConv = Math.hypot(n.x - CONVEYOR_PLUG_POS.x, n.z - CONVEYOR_PLUG_POS.z);
    if (distConv <= n.range) addEdge(nk, 'conveyor');
    const distAltar = Math.hypot(n.x - ALTAR_PLUG_POS.x, n.z - ALTAR_PLUG_POS.z);
    if (distAltar <= n.range) addEdge(nk, 'altar');
  }

  // Seed BFS from every live power-generating unit
  const queue: string[] = [];
  let totalWatts = 0;
  for (const n of nodes) {
    if (n.wattsOutput > 0) {
      totalWatts += n.wattsOutput;
      const nk = nodeKey(n.id);
      if (!poweredKeys.has(nk)) {
        poweredKeys.add(nk);
        queue.push(nk);
      }
    }
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    const neighbors = adj.get(cur) ?? [];
    for (const next of neighbors) {
      if (!poweredKeys.has(next)) {
        poweredKeys.add(next);
        queue.push(next);
      }
    }
  }

  return {
    poweredKeys,
    conveyorPowered: poweredKeys.has('conveyor'),
    altarPowered: poweredKeys.has('altar'),
    totalWatts,
  };
}

export interface PowerGridRig {
  group: THREE.Group;
  syncState: (nodes: readonly PlacedPowerNode[], links: readonly PowerCableLink[]) => PowerPropagationResult;
  setPlacementGhost: (kind: PowerNodeKind | null, x: number, z: number, valid: boolean) => void;
  setCablePreview: (startKey: string | null, endPos: THREE.Vector3 | null, valid: boolean) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export function buildPowerGrid3D(): PowerGridRig {
  const group = new THREE.Group();
  const nodesGroup = new THREE.Group();
  const cablesGroup = new THREE.Group();
  group.add(nodesGroup, cablesGroup);

  const sharedDisposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    sharedDisposables.push(d);
    return d;
  };

  // Shared PBR Materials
  const steelMat = track(new THREE.MeshStandardMaterial({ color: 0x3b3554, roughness: 0.42, metalness: 0.78 }));
  const darkCageMat = track(new THREE.MeshStandardMaterial({ color: 0x1b172a, roughness: 0.52, metalness: 0.72 }));
  const brassMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.28, metalness: 0.88 }));
  const coreVioletMat = track(new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 1.6, roughness: 0.2 }));
  const coreArcMat = track(new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xa21caf, emissiveIntensity: 1.9, roughness: 0.16 }));
  const coreReactorMat = track(new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x0284c7, emissiveIntensity: 2.2, roughness: 0.12 }));
  const ledOnMat = track(new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x10b981, emissiveIntensity: 2.0, roughness: 0.2 }));
  const ledOffMat = track(new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 1.3, roughness: 0.3 }));
  const cableOnMat = track(new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0x10b981, emissiveIntensity: 0.75, roughness: 0.35, metalness: 0.3 }));
  const cableOffMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75, metalness: 0.2 }));

  // Placement ghost preview
  const ghostMat = track(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.45, wireframe: false }));
  const ghostGroup = new THREE.Group();
  const ghostBox = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 1.1, 0.95)), ghostMat);
  ghostBox.position.y = 0.55;
  const ghostRing = new THREE.Mesh(
    track(new THREE.RingGeometry(4.35, 4.55, 36)),
    track(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })),
  );
  ghostRing.rotation.x = -Math.PI / 2;
  ghostRing.position.y = 0.04;
  ghostGroup.add(ghostBox, ghostRing);
  ghostGroup.visible = false;
  group.add(ghostGroup);

  // Live stretching cable preview while wiring!
  const previewCableMat = track(new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }));
  let previewMesh: THREE.Mesh | null = null;
  let currentNodes: PlacedPowerNode[] = [];
  let spinners: THREE.Object3D[] = [];
  let lastStructureHash = '';
  let nodeDisposables: Array<{ dispose: () => void }> = [];
  let cableDisposables: Array<{ dispose: () => void }> = [];

  const clearGroup = (g: THREE.Group, list: Array<{ dispose: () => void }>) => {
    while (g.children.length > 0) g.remove(g.children[0]);
    for (const d of list) d.dispose();
    list.length = 0;
  };

  const makeNodeMesh = (node: PlacedPowerNode, powered: boolean): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(node.x, 0, node.z);

    if (node.kind === 'pole') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.2, 10), darkCageMat);
      base.position.y = 0.1;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.55, 10), steelMat);
      mast.position.y = 1.38;
      mast.castShadow = true;
      const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.14), brassMat);
      crossbar.position.y = 2.58;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), powered ? ledOnMat : ledOffMat);
      bulb.position.y = 2.78;
      g.add(base, mast, crossbar, bulb);
      nodeDisposables.push(base.geometry, mast.geometry, crossbar.geometry, bulb.geometry);
    } else if (node.kind === 'generator') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.96), darkCageMat);
      base.position.y = 0.07;
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.72, 0.76), steelMat);
      body.position.y = 0.5;
      body.castShadow = true;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.8, 16), coreVioletMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 0.54, 0);
      const railGeo = new THREE.BoxGeometry(1.18, 0.06, 0.06);
      const rTop = new THREE.Mesh(railGeo, brassMat);
      rTop.position.set(0, 0.98, 0.42);
      const rTop2 = new THREE.Mesh(railGeo, brassMat);
      rTop2.position.set(0, 0.98, -0.42);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), ledOnMat);
      bulb.position.set(0.32, 0.94, 0.34);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(node.range - 0.08, node.range, 36),
        new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(base, body, core, rTop, rTop2, bulb, ring);
      spinners.push(core);
      nodeDisposables.push(base.geometry, body.geometry, core.geometry, railGeo, bulb.geometry, ring.geometry, ring.material as THREE.Material);
    } else if (node.kind === 'arc_gen') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.98, 0.24, 14), darkCageMat);
      base.position.y = 0.12;
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 1.35, 16), brassMat);
      coil.position.y = 0.85;
      coil.castShadow = true;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 1), coreArcMat);
      orb.position.y = 1.72;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(node.range - 0.1, node.range, 40),
        new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(base, coil, orb, ring);
      spinners.push(orb);
      nodeDisposables.push(base.geometry, coil.geometry, orb.geometry, ring.geometry, ring.material as THREE.Material);
    } else {
      // Reactor
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.32, 16), darkCageMat);
      base.position.y = 0.16;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 1.8, 16), steelMat);
      pillar.position.y = 1.15;
      pillar.castShadow = true;
      const core = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 10, 24), coreReactorMat);
      core.position.y = 1.65;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(node.range - 0.12, node.range, 44),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      g.add(base, pillar, core, ring);
      spinners.push(core);
      nodeDisposables.push(base.geometry, pillar.geometry, core.geometry, ring.geometry, ring.material as THREE.Material);
    }

    return g;
  };

  const makeCableTube = (a: THREE.Vector3, b: THREE.Vector3, powered: boolean): THREE.Mesh => {
    const mid = a.clone().lerp(b, 0.5);
    const dist = a.distanceTo(b);
    mid.y = Math.max(0.28, mid.y - Math.min(1.15, dist * 0.11));
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    const geo = new THREE.TubeGeometry(curve, 14, 0.048, 6, false);
    const mesh = new THREE.Mesh(geo, powered ? cableOnMat : cableOffMat);
    cableDisposables.push(geo);
    return mesh;
  };

  const syncState = (
    nodes: readonly PlacedPowerNode[],
    links: readonly PowerCableLink[],
  ): PowerPropagationResult => {
    const res = computePowerPropagation(nodes, links);
    const hash =
      nodes.map((n) => `${n.id}:${n.kind}:${n.x.toFixed(1)}:${n.z.toFixed(1)}:${res.poweredKeys.has(nodeKey(n.id)) ? 1 : 0}`).join('|') +
      '#' +
      links.map((l) => `${l.id}:${l.from}->${l.to}:${res.poweredKeys.has(l.from) && res.poweredKeys.has(l.to) ? 1 : 0}`).join('|');

    currentNodes = nodes.map((n) => ({ ...n }));
    if (hash !== lastStructureHash) {
      lastStructureHash = hash;
      spinners = [];
      clearGroup(nodesGroup, nodeDisposables);
      clearGroup(cablesGroup, cableDisposables);

      for (const n of nodes) {
        nodesGroup.add(makeNodeMesh(n, res.poweredKeys.has(nodeKey(n.id))));
      }
      for (const l of links) {
        const a = getSocketPos(l.from, nodes);
        const b = getSocketPos(l.to, nodes);
        if (!a || !b) continue;
        const energized = res.poweredKeys.has(l.from) || res.poweredKeys.has(l.to);
        cablesGroup.add(makeCableTube(a, b, energized));
      }
    }
    return res;
  };

  const setPlacementGhost = (kind: PowerNodeKind | null, x: number, z: number, valid: boolean) => {
    if (!kind) {
      ghostGroup.visible = false;
      return;
    }
    ghostGroup.visible = true;
    ghostGroup.position.set(x, 0, z);
    const col = valid ? 0x34d399 : 0xf43f5e;
    ghostMat.color.setHex(col);
    (ghostRing.material as THREE.MeshBasicMaterial).color.setHex(col);
    const r = kind === 'reactor' ? 8.0 : kind === 'arc_gen' ? 6.0 : kind === 'pole' ? 3.5 : 4.5;
    ghostRing.scale.setScalar(r / 4.45);
    ghostBox.scale.set(
      kind === 'pole' ? 0.35 : kind === 'reactor' ? 1.55 : 1.0,
      kind === 'pole' ? 2.3 : kind === 'reactor' ? 1.85 : 1.0,
      kind === 'pole' ? 0.35 : kind === 'reactor' ? 1.55 : 1.0,
    );
    ghostBox.position.y = kind === 'pole' ? 1.28 : kind === 'reactor' ? 1.0 : 0.55;
  };

  const setCablePreview = (startKey: string | null, endPos: THREE.Vector3 | null, valid: boolean) => {
    if (previewMesh) {
      group.remove(previewMesh);
      previewMesh.geometry.dispose();
      previewMesh = null;
    }
    if (!startKey || !endPos) return;
    const a = getSocketPos(startKey, currentNodes);
    if (!a) return;
    const mid = a.clone().lerp(endPos, 0.5);
    mid.y = Math.max(0.25, mid.y - 0.55);
    const curve = new THREE.CatmullRomCurve3([a, mid, endPos]);
    const geo = new THREE.TubeGeometry(curve, 12, 0.042, 6, false);
    previewCableMat.color.setHex(valid ? 0x34d399 : 0xf43f5e);
    previewMesh = new THREE.Mesh(geo, previewCableMat);
    group.add(previewMesh);
  };

  let animTime = 0;
  const update = (dt: number) => {
    animTime += dt;
    for (const s of spinners) {
      s.rotation.y += dt * 1.8;
      s.rotation.z += dt * 0.4;
    }
    const pulse = 1.6 + Math.sin(animTime * 4.2) * 0.45;
    coreVioletMat.emissiveIntensity = pulse;
    coreArcMat.emissiveIntensity = pulse + 0.3;
    coreReactorMat.emissiveIntensity = pulse + 0.6;
  };

  return {
    group,
    syncState,
    setPlacementGhost,
    setCablePreview,
    update,
    dispose: () => {
      clearGroup(nodesGroup, nodeDisposables);
      clearGroup(cablesGroup, cableDisposables);
      if (previewMesh) {
        group.remove(previewMesh);
        previewMesh.geometry.dispose();
      }
      for (const d of sharedDisposables) d.dispose();
    },
  };
}
