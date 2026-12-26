import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Project, Room, FloorPlanStyle, FacingDirection } from '../../types';
import {
  Sun,
  Moon,
  Tag,
  Layers,
  FileText,
  ShieldCheck,
  Sparkles,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
  X,
  Video,
  Play,
  Pause,
  Compass,
  HardHat,
  Grid,
  Box,
  FileSpreadsheet,
  Info
} from 'lucide-react';
import { ProjectReportModal } from '../modals/ProjectReportModal';
import {
  calculateVastuAudit,
  autoArrangeProjectForVastu,
  getWallCompassDirection,
  getCompassDirectionAtPoint,
  getNorthAngleOnCanvas,
  COMPASS_LABELS
} from '../../services/vastuEngine';

interface House3DScreenProps {
  project: Project;
  onUpdateProject?: (project: Project) => void;
  onNavigateTo2D: () => void;
}

interface CutawayStyleTheme {
  id: FloorPlanStyle;
  wallHex: string;
  wallAccentHex: string;
  wallCapColor: number;
  extCladBaseHex: string;
  extCladDarkHex: string;
  deckBaseHex: string;
  deckGrooveHex: string;
  mullionColor: number;
  mullionMetalness: number;
  sofaColor: number;
  sofaCushionColor: number;
  woodFurnitureColor: number;
  cabinetColor: number;
  metalAccentColor: number;
  livingFloor: 'wood' | 'marble' | 'terracotta';
  woodFloorBase: string;
  woodFloorGrain: string;
  marbleBase: string;
  marbleVein: string;
}

const DIRECTION_NAMES: Record<FacingDirection, string> = {
  N: 'NORTH',
  NE: 'NORTH-EAST',
  E: 'EAST',
  SE: 'SOUTH-EAST',
  S: 'SOUTH',
  SW: 'SOUTH-WEST',
  W: 'WEST',
  NW: 'NORTH-WEST'
};

const OPEN_PLAN_CATEGORIES = new Set<string>([
  'living',
  'dining',
  'foyer',
  'kitchen',
  'staircase'
]);

/**
 * Architectural 3D BIM cutaway palettes calibrated directly to the NIVASA reference render:
 * - Warm gallery-white interior plaster walls with crisp dark-anthracite cutaway coping caps
 * - Rich horizontal dark-walnut exterior timber cladding + slim matte-black aluminum curtain walls
 * - Seamless warm oak plank flooring across open-concept Living, Dining & Kitchen spaces
 * - Veined white Carrara marble waterfall kitchen island & upper luxury bathroom finishes
 * - Grooved walnut wrap-around timber deck, cast-concrete entrance steps & polygonal flagstones
 */
const CUTAWAY_THEMES: Record<FloorPlanStyle, CutawayStyleTheme> = {
  Modern: {
    id: 'Modern',
    wallHex: '#f4f3ef',
    wallAccentHex: '#e6e4dd',
    wallCapColor: 0x1b1f26,
    extCladBaseHex: '#563924',
    extCladDarkHex: '#382213',
    deckBaseHex: '#8d5d38',
    deckGrooveHex: '#54341b',
    mullionColor: 0x1c2026,
    mullionMetalness: 0.52,
    sofaColor: 0x767a82,
    sofaCushionColor: 0xd8d2c7,
    woodFurnitureColor: 0x875835,
    cabinetColor: 0x573823,
    metalAccentColor: 0x20242c,
    livingFloor: 'wood',
    woodFloorBase: '#b58457',
    woodFloorGrain: '#825833',
    marbleBase: '#f7f6f3',
    marbleVein: '#c2bdb3'
  },
  Minimal: {
    id: 'Minimal',
    wallHex: '#fbfaf8',
    wallAccentHex: '#efece6',
    wallCapColor: 0x252a33,
    extCladBaseHex: '#8e6b48',
    extCladDarkHex: '#63482d',
    deckBaseHex: '#a87f56',
    deckGrooveHex: '#6e4f30',
    mullionColor: 0x262b34,
    mullionMetalness: 0.4,
    sofaColor: 0xd9d3c8,
    sofaCushionColor: 0xbcb3a4,
    woodFurnitureColor: 0xb38e66,
    cabinetColor: 0x9b7852,
    metalAccentColor: 0x353b46,
    livingFloor: 'wood',
    woodFloorBase: '#caa780',
    woodFloorGrain: '#9b7953',
    marbleBase: '#fcfbf9',
    marbleVein: '#d8d2c7'
  },
  Luxury: {
    id: 'Luxury',
    wallHex: '#f9f7f2',
    wallAccentHex: '#ece6da',
    wallCapColor: 0x181716,
    extCladBaseHex: '#4b2e1b',
    extCladDarkHex: '#2c190d',
    deckBaseHex: '#7d4f2d',
    deckGrooveHex: '#4a2b15',
    mullionColor: 0x1e1b19,
    mullionMetalness: 0.68,
    sofaColor: 0xcfc7ba,
    sofaCushionColor: 0xad926c,
    woodFurnitureColor: 0x6c4324,
    cabinetColor: 0x422816,
    metalAccentColor: 0xbfa054,
    livingFloor: 'wood',
    woodFloorBase: '#a37146',
    woodFloorGrain: '#704927',
    marbleBase: '#fbfaf6',
    marbleVein: '#c9beaa'
  },
  Traditional: {
    id: 'Traditional',
    wallHex: '#fbf7ee',
    wallAccentHex: '#ede4d4',
    wallCapColor: 0x2e190e,
    extCladBaseHex: '#5e3218',
    extCladDarkHex: '#3a1b0a',
    deckBaseHex: '#7a4220',
    deckGrooveHex: '#48240f',
    mullionColor: 0x30190d,
    mullionMetalness: 0.35,
    sofaColor: 0xdfd3be,
    sofaCushionColor: 0xa84824,
    woodFurnitureColor: 0x6e3617,
    cabinetColor: 0x54260e,
    metalAccentColor: 0xc89632,
    livingFloor: 'wood',
    woodFloorBase: '#a86f40',
    woodFloorGrain: '#764621',
    marbleBase: '#fdf9f0',
    marbleVein: '#d3b27b'
  },
  ModernTraditional: {
    id: 'ModernTraditional',
    wallHex: '#f8f5ee',
    wallAccentHex: '#ebe3d2',
    wallCapColor: 0x2d1b11,
    extCladBaseHex: '#6d391c',
    extCladDarkHex: '#47220e',
    deckBaseHex: '#844d28',
    deckGrooveHex: '#522b13',
    mullionColor: 0x2c1a10,
    mullionMetalness: 0.42,
    sofaColor: 0xd6ccb9,
    sofaCushionColor: 0xb35328,
    woodFurnitureColor: 0x753b19,
    cabinetColor: 0x59290f,
    metalAccentColor: 0xd4af37,
    livingFloor: 'wood',
    woodFloorBase: '#b0794c',
    woodFloorGrain: '#7e4f2b',
    marbleBase: '#faf6ee',
    marbleVein: '#c8ad81'
  },
  PremiumVilla: {
    id: 'PremiumVilla',
    wallHex: '#faf9f5',
    wallAccentHex: '#ece9e1',
    wallCapColor: 0x141416,
    extCladBaseHex: '#3d342d',
    extCladDarkHex: '#25201b',
    deckBaseHex: '#6b5341',
    deckGrooveHex: '#3e2f24',
    mullionColor: 0x161517,
    mullionMetalness: 0.75,
    sofaColor: 0xc4beaf,
    sofaCushionColor: 0x937c62,
    woodFurnitureColor: 0x524134,
    cabinetColor: 0x332820,
    metalAccentColor: 0xc6a760,
    livingFloor: 'marble',
    woodFloorBase: '#967b61',
    woodFloorGrain: '#634e3b',
    marbleBase: '#fdfdfb',
    marbleVein: '#a8a8a4'
  }
};

// Reusable module-scope math helpers (zero GC pressure in render loop)
const _projVec = new THREE.Vector3();
const _camDirXZ = new THREE.Vector2();
const _zoomVec = new THREE.Vector3();

function intervalsOverlapLen(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

function createSkyBackdropTexture(isNight: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    if (isNight) {
      grad.addColorStop(0, '#091326');
      grad.addColorStop(0.55, '#152742');
      grad.addColorStop(1, '#1e324c');
    } else {
      grad.addColorStop(0, '#8dc4f0');
      grad.addColorStop(0.45, '#c7e3f9');
      grad.addColorStop(0.82, '#eaf4fc');
      grad.addColorStop(1, '#dcebd8');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 16, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArchitecturalTexture(
  kind:
    | 'lawn'
    | 'wood_planks'
    | 'wood_slats'
    | 'marble'
    | 'terracotta'
    | 'flagstone_irregular'
    | 'stucco'
    | 'deck_planks'
    | 'gravel'
    | 'art_landscape',
  baseHex: string,
  accentHex: string,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    if (kind === 'lawn') {
      for (let band = 0; band < 8; band++) {
        ctx.fillStyle = band % 2 === 0 ? baseHex : accentHex;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(0, band * 32, 256, 32);
      }
      for (let i = 0; i < 2000; i++) {
        const x = (i * 67 + (i % 7) * 13) % 256;
        const y = (i * 131 + (i % 11) * 7) % 256;
        ctx.fillStyle = i % 3 === 0 ? '#6bb451' : i % 3 === 1 ? accentHex : '#386f28';
        ctx.globalAlpha = 0.34;
        ctx.fillRect(x, y, 2, 4);
      }
    } else if (kind === 'wood_planks' || kind === 'deck_planks') {
      const rows = kind === 'deck_planks' ? 16 : 9;
      const plankH = 256 / rows;
      for (let r = 0; r < rows; r++) {
        const y = r * plankH;
        ctx.fillStyle = r % 2 === 0 ? baseHex : accentHex;
        ctx.globalAlpha = r % 3 === 0 ? 0.18 : 0.07;
        ctx.fillRect(0, y, 256, plankH);

        ctx.strokeStyle = accentHex;
        ctx.globalAlpha = 0.26;
        ctx.lineWidth = 1;
        for (let g = 3; g < plankH - 2; g += 4.5) {
          ctx.beginPath();
          ctx.moveTo(0, y + g);
          ctx.bezierCurveTo(82, y + g + 1.5, 174, y + g - 1.5, 256, y + g);
          ctx.stroke();
        }

        ctx.globalAlpha = kind === 'deck_planks' ? 0.68 : 0.32;
        ctx.strokeStyle = '#261509';
        ctx.lineWidth = kind === 'deck_planks' ? 2.1 : 1.0;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(256, y);
        ctx.stroke();

        if (kind === 'wood_planks') {
          const jointX = ((r * 97) % 192) + 30;
          ctx.beginPath();
          ctx.moveTo(jointX, y);
          ctx.lineTo(jointX, y + plankH);
          ctx.stroke();
        }
      }
    } else if (kind === 'wood_slats') {
      const slats = 18;
      const slatW = 256 / slats;
      for (let s = 0; s < slats; s++) {
        const x = s * slatW;
        ctx.fillStyle = '#221208';
        ctx.globalAlpha = 0.56;
        ctx.fillRect(x, 0, 2.5, 256);
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.18;
        ctx.fillRect(x + 2.5, 0, slatW - 2.5, 256);
      }
    } else if (kind === 'marble') {
      ctx.strokeStyle = accentHex;
      for (let v = 0; v < 11; v++) {
        ctx.globalAlpha = v % 2 === 0 ? 0.36 : 0.18;
        ctx.lineWidth = v % 2 === 0 ? 2.1 : 0.9;
        ctx.beginPath();
        let x = (v * 33) % 256;
        ctx.moveTo(x, 0);
        for (let y = 16; y <= 256; y += 28) {
          x += Math.sin(y * 0.048 + v) * 22;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.15;
      ctx.lineWidth = 1;
      ctx.strokeRect(1, 1, 126, 126);
      ctx.strokeRect(129, 1, 126, 126);
      ctx.strokeRect(1, 129, 126, 126);
      ctx.strokeRect(129, 129, 126, 126);
    } else if (kind === 'terracotta') {
      const step = 64;
      for (let gx = 0; gx < 256; gx += step) {
        for (let gy = 0; gy < 256; gy += step) {
          ctx.globalAlpha = 0.45;
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 2;
          ctx.strokeRect(gx + 2, gy + 2, step - 4, step - 4);
        }
      }
    } else if (kind === 'flagstone_irregular') {
      ctx.fillStyle = '#537a42';
      ctx.fillRect(0, 0, 256, 256);
      const stones: Array<Array<[number, number]>> = [
        [[8, 8], [88, 6], [102, 54], [72, 82], [12, 70]],
        [[98, 8], [182, 10], [190, 62], [112, 58]],
        [[192, 8], [248, 12], [246, 78], [200, 70]],
        [[10, 82], [76, 92], [90, 158], [14, 164]],
        [[88, 70], [188, 72], [176, 148], [100, 154]],
        [[196, 82], [248, 88], [246, 168], [186, 156]],
        [[12, 174], [94, 168], [86, 246], [10, 246]],
        [[104, 166], [180, 160], [188, 246], [98, 246]],
        [[192, 168], [248, 178], [248, 248], [198, 246]]
      ];
      stones.forEach((poly, idx) => {
        ctx.beginPath();
        poly.forEach(([px, py], i) => {
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = idx % 3 === 0 ? baseHex : idx % 3 === 1 ? accentHex : '#cdc6b8';
        ctx.globalAlpha = 0.97;
        ctx.fill();
        ctx.strokeStyle = '#686b5e';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      });
    } else if (kind === 'gravel') {
      for (let i = 0; i < 1800; i++) {
        const x = (i * 47 + (i % 9) * 17) % 256;
        const y = (i * 89 + (i % 13) * 11) % 256;
        ctx.fillStyle = i % 3 === 0 ? '#cbd5e1' : i % 3 === 1 ? '#94a3b8' : '#64748b';
        ctx.globalAlpha = 0.65;
        ctx.fillRect(x, y, 3, 3);
      }
    } else if (kind === 'art_landscape') {
      // Framed modern minimalist horizon artwork matching fireplace & bedroom paintings in reference
      ctx.fillStyle = '#f5f2eb';
      ctx.fillRect(0, 0, 256, 256);
      const skyG = ctx.createLinearGradient(0, 24, 0, 150);
      skyG.addColorStop(0, '#dfd8cc');
      skyG.addColorStop(1, '#efeae0');
      ctx.fillStyle = skyG;
      ctx.fillRect(20, 20, 216, 130);
      ctx.fillStyle = '#8b6e53';
      ctx.beginPath();
      ctx.moveTo(20, 145);
      ctx.bezierCurveTo(85, 118, 165, 162, 236, 134);
      ctx.lineTo(236, 236);
      ctx.lineTo(20, 236);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4a3a2c';
      ctx.fillRect(20, 168, 216, 36);
      ctx.fillStyle = '#c8baa6';
      ctx.fillRect(20, 198, 216, 38);
    } else if (kind === 'stucco') {
      for (let i = 0; i < 420; i++) {
        const x = (i * 53) % 256;
        const y = (i * 97) % 256;
        ctx.fillStyle = accentHex;
        ctx.globalAlpha = 0.05;
        ctx.fillRect(x, y, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(1, repeatX), Math.max(1, repeatY));
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildLandscapeTree(scale = 1.0, seed = 0): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x563c26, roughness: 0.88 });
  const leafColors = [0x39762e, 0x4b8f3c, 0x5ca34b, 0x2f6425];

  const trunkH = 6.2 * scale;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * scale, 0.42 * scale, trunkH, 8),
    trunkMat
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  tree.add(trunk);

  // Secondary forked branches
  [-0.35, 0.38].forEach((bx, bi) => {
    const branch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1 * scale, 0.16 * scale, 2.2 * scale, 6),
      trunkMat
    );
    branch.position.set(bx * scale, trunkH * 0.78, (bi === 0 ? 0.25 : -0.22) * scale);
    branch.rotation.z = bi === 0 ? 0.48 : -0.45;
    tree.add(branch);
  });

  const puffs: Array<[number, number, number, number]> = [
    [0, trunkH + 1.65 * scale, 0, 2.45 * scale],
    [-1.25 * scale, trunkH + 0.9 * scale, 0.7 * scale, 1.85 * scale],
    [1.2 * scale, trunkH + 0.95 * scale, -0.6 * scale, 1.88 * scale],
    [0.3 * scale, trunkH + 2.8 * scale, 0.25 * scale, 1.72 * scale],
    [-0.5 * scale, trunkH + 1.35 * scale, -1.1 * scale, 1.68 * scale],
    [0.75 * scale, trunkH + 1.75 * scale, 0.95 * scale, 1.52 * scale]
  ];

  puffs.forEach(([px, py, pz, rad], idx) => {
    const col = leafColors[(idx + seed) % leafColors.length];
    const canopy = new THREE.Mesh(
      new THREE.DodecahedronGeometry(rad, 1),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.82 })
    );
    canopy.position.set(px, py, pz);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    tree.add(canopy);
  });

  return tree;
}

function buildGardenBedCluster(radius = 1.0, seed = 0): THREE.Group {
  const group = new THREE.Group();
  const bushMat = new THREE.MeshStandardMaterial({
    color: seed % 2 === 0 ? 0x3b7b31 : 0x4c903f,
    roughness: 0.85
  });
  const main = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 1), bushMat);
  main.scale.set(1.22, 0.72, 1.1);
  main.position.y = radius * 0.52;
  main.castShadow = true;
  group.add(main);

  const side = new THREE.Mesh(new THREE.DodecahedronGeometry(radius * 0.7, 1), bushMat);
  side.position.set(radius * 0.72, radius * 0.4, radius * 0.3);
  side.castShadow = true;
  group.add(side);

  // Subtle flowering perennial accents (soft rose/cream like reference garden borders)
  const bloomColor = seed % 3 === 0 ? 0xd8a29d : 0xece8dc;
  const bloom = new THREE.Mesh(
    new THREE.DodecahedronGeometry(radius * 0.44, 0),
    new THREE.MeshStandardMaterial({ color: bloomColor, roughness: 0.78 })
  );
  bloom.position.set(-radius * 0.55, radius * 0.38, radius * 0.42);
  group.add(bloom);

  return group;
}

function buildIndoorPottedPlant(yFloor: number, scale = 1.0, lightPot = false): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46 * scale, 0.36 * scale, 0.84 * scale, 14),
    new THREE.MeshStandardMaterial({
      color: lightPot ? 0xd6d0c4 : 0x2f333b,
      roughness: 0.52
    })
  );
  pot.position.y = yFloor + 0.42 * scale;
  pot.castShadow = true;
  g.add(pot);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05 * scale, 0.07 * scale, 1.65 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x4d3522, roughness: 0.8 })
  );
  stem.position.y = yFloor + 1.38 * scale;
  g.add(stem);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6f36, roughness: 0.62 });
  [
    [0, 2.2, 0, 0.65],
    [-0.36, 1.85, 0.24, 0.48],
    [0.36, 1.92, -0.22, 0.5],
    [0.12, 2.58, 0.14, 0.44]
  ].forEach(([lx, ly, lz, lr]) => {
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(lr * scale, 1), leafMat);
    foliage.scale.set(1, 1.15, 1);
    foliage.position.set(lx * scale, yFloor + ly * scale, lz * scale);
    foliage.castShadow = true;
    g.add(foliage);
  });

  return g;
}

function buildFloatingGlassStaircase(
  cx: number,
  startZ: number,
  endZ: number,
  yBottom: number,
  yTop: number,
  theme: CutawayStyleTheme,
  isSoftwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  const steps = 14;
  const spanZ = Math.max(4.8, Math.abs(endZ - startZ));
  const dirZ = endZ >= startZ ? 1 : -1;
  const stepDepth = spanZ / steps;
  const treadW = 3.6;
  const totalRise = yTop - yBottom;

  const oakMat = new THREE.MeshStandardMaterial({
    color: theme.woodFurnitureColor,
    roughness: 0.34,
    metalness: 0.04
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: theme.metalAccentColor,
    metalness: 0.72,
    roughness: 0.24
  });
  const atriumGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff3ff,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 0.32,
    roughness: 0.04,
    metalness: 0.08,
    clearcoat: 1.0,
    depthWrite: false
  });

  const stringerLen = Math.hypot(spanZ, totalRise);
  [-treadW * 0.34, treadW * 0.34].forEach((sx) => {
    const stringer = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.28, stringerLen),
      darkSteelMat
    );
    stringer.position.set(cx + sx, yBottom + totalRise / 2 - 0.16, (startZ + endZ) / 2);
    stringer.rotation.x = -dirZ * Math.atan2(totalRise, spanZ);
    group.add(stringer);
  });

  for (let s = 0; s < steps; s++) {
    const stepY = yBottom + ((s + 1) / steps) * totalRise;
    const stepZ = startZ + dirZ * (s * stepDepth + stepDepth / 2);
    const tread = new THREE.Mesh(
      new THREE.BoxGeometry(treadW, 0.22, stepDepth * 0.9),
      oakMat
    );
    tread.position.set(cx, stepY, stepZ);
    tread.castShadow = true;
    tread.receiveShadow = true;
    group.add(tread);
  }

  // Tall frameless glass atrium walls flanking the floating oak staircase (signature look of reference!)
  const atriumH = totalRise + 2.8;
  [-treadW / 2 - 0.06, treadW / 2 + 0.06].forEach((gx) => {
    const glassPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, atriumH, spanZ * 0.98),
      atriumGlassMat
    );
    glassPanel.position.set(cx + gx, yBottom + atriumH / 2, (startZ + endZ) / 2);
    glassPanel.renderOrder = 4;
    group.add(glassPanel);

    const topCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.1, stringerLen),
      darkSteelMat
    );
    topCap.position.set(cx + gx, yBottom + totalRise / 2 + 3.0, (startZ + endZ) / 2);
    topCap.rotation.x = -dirZ * Math.atan2(totalRise, spanZ);
    group.add(topCap);
  });

  return group;
}

/**
 * Dynamically builds photorealistic 3D BIM interior furniture & architectural fixtures
 * calibrated to match the NIVASA reference render for every room in the user's plan.
 */
function buildCutawayRoomInterior(
  room: Room,
  yFloor: number,
  theme: CutawayStyleTheme,
  slatTex: THREE.Texture,
  marbleTex: THREE.Texture,
  artTex: THREE.Texture,
  isSoftwareGl: boolean
): THREE.Group {
  const group = new THREE.Group();
  const cx = room.x + room.width / 2;
  const cz = room.y + room.height / 2;

  const woodMat = new THREE.MeshStandardMaterial({
    color: theme.woodFurnitureColor,
    roughness: 0.34,
    metalness: 0.04
  });
  const cabinetMat = new THREE.MeshStandardMaterial({
    color: theme.cabinetColor,
    roughness: 0.36,
    metalness: 0.05
  });
  const sofaMat = new THREE.MeshStandardMaterial({
    color: theme.sofaColor,
    roughness: 0.85
  });
  const cushionMat = new THREE.MeshStandardMaterial({
    color: theme.sofaCushionColor,
    roughness: 0.8
  });
  const crispWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfbfaf8,
    roughness: 0.66
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: marbleTex,
    roughness: 0.16,
    metalness: 0.04
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: theme.metalAccentColor,
    metalness: 0.72,
    roughness: 0.25
  });
  const stainlessMat = new THREE.MeshStandardMaterial({
    color: 0xd4d7dd,
    metalness: 0.82,
    roughness: 0.2
  });
  const artCanvasMat = new THREE.MeshStandardMaterial({
    map: artTex,
    roughness: 0.55
  });
  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff2fe,
    transparent: true,
    opacity: isSoftwareGl ? 0.3 : 0.34,
    roughness: 0.05,
    metalness: 0.08,
    clearcoat: 1.0,
    depthWrite: false
  });

  if (
    room.category === 'master_bedroom' ||
    room.category === 'bedroom' ||
    room.category === 'guest_room'
  ) {
    const bedW = Math.min(6.2, room.width * 0.52);
    const bedD = Math.min(6.6, room.height * 0.56);
    // Headboard anchored against rear wall (+Z) facing toward front cutaway (-Z), matching reference!
    const headZ = room.y + room.height - 0.65;
    const bedCenterZ = headZ - bedD / 2;

    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(
        Math.min(room.width - 1.0, bedW + 2.6),
        0.04,
        Math.min(room.height - 1.0, bedD + 1.8)
      ),
      new THREE.MeshStandardMaterial({ color: 0xd9d4ca, roughness: 0.92 })
    );
    rug.position.set(cx, yFloor + 0.02, bedCenterZ - 0.2);
    group.add(rug);

    // Framed Landscape Painting Above Headboard on Rear Wall
    const frameW = Math.min(3.8, bedW * 0.68);
    const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(frameW, 2.15, 0.1), darkMetalMat);
    frameOuter.position.set(cx, yFloor + 4.85, room.y + room.height - 0.42);
    const artPlane = new THREE.Mesh(
      new THREE.BoxGeometry(frameW - 0.18, 1.97, 0.12),
      artCanvasMat
    );
    artPlane.position.set(cx, yFloor + 4.85, room.y + room.height - 0.44);
    group.add(frameOuter, artPlane);

    // Upholstered Designer Bed + Crisp Linens + Charcoal Quilted Duvet + Layered Pillows
    const bedBase = new THREE.Mesh(new THREE.BoxGeometry(bedW, 0.82, bedD), woodMat);
    bedBase.position.set(cx, yFloor + 0.41, bedCenterZ);
    bedBase.castShadow = true;
    group.add(bedBase);

    const mattress = new THREE.Mesh(
      new THREE.BoxGeometry(bedW * 0.94, 0.68, bedD * 0.93),
      crispWhiteMat
    );
    mattress.position.set(cx, yFloor + 1.12, bedCenterZ - 0.08);
    mattress.castShadow = true;
    group.add(mattress);

    const duvet = new THREE.Mesh(
      new THREE.BoxGeometry(bedW * 0.95, 0.72, bedD * 0.54),
      sofaMat
    );
    duvet.position.set(cx, yFloor + 1.15, bedCenterZ - bedD * 0.19);
    group.add(duvet);

    const headboard = new THREE.Mesh(
      new THREE.BoxGeometry(bedW + 0.36, 3.25, 0.3),
      sofaMat
    );
    headboard.position.set(cx, yFloor + 1.62, headZ - 0.15);
    headboard.castShadow = true;
    group.add(headboard);

    [-bedW * 0.24, bedW * 0.24].forEach((px) => {
      const backPillow = new THREE.Mesh(
        new THREE.BoxGeometry(bedW * 0.36, 0.44, 0.82),
        crispWhiteMat
      );
      backPillow.position.set(cx + px, yFloor + 1.64, headZ - 0.72);
      backPillow.castShadow = true;
      group.add(backPillow);

      const accentPillow = new THREE.Mesh(
        new THREE.BoxGeometry(bedW * 0.26, 0.36, 0.62),
        cushionMat
      );
      accentPillow.position.set(cx + px, yFloor + 1.66, headZ - 1.24);
      group.add(accentPillow);
    });

    // Warm Glowing Bedside Nightstands
    if (room.width >= 8.5) {
      const lampGlowMat = new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.65,
        roughness: 0.35
      });
      [-bedW / 2 - 0.88, bedW / 2 + 0.88].forEach((nx) => {
        if (Math.abs(nx) + 0.65 < room.width / 2 - 0.3) {
          const ns = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.25, 1.25), cabinetMat);
          ns.position.set(cx + nx, yFloor + 0.63, headZ - 0.75);
          ns.castShadow = true;
          group.add(ns);

          const shade = new THREE.Mesh(
            new THREE.CylinderGeometry(0.24, 0.34, 0.48, 12),
            lampGlowMat
          );
          shade.position.set(cx + nx, yFloor + 1.66, headZ - 0.75);
          group.add(shade);
        }
      });
    }

    // Full-Height Bespoke Walnut Wardrobe + Side Study/Vanity Desk (Matches both reference bedrooms!)
    if (room.width >= 8.8) {
      const wardOnRight = cx > 15;
      const wardX = wardOnRight ? room.x + 1.05 : room.x + room.width - 1.05;
      const wardD = Math.min(4.2, room.height * 0.38);
      const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 6.6, wardD), cabinetMat);
      wardrobe.position.set(wardX, yFloor + 3.3, room.y + wardD / 2 + 0.55);
      wardrobe.castShadow = true;
      group.add(wardrobe);

      // Subtle vertical recessed wardrobe door seam + handles
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.4, 0.08), darkMetalMat);
      handle.position.set(
        wardX + (wardOnRight ? 0.88 : -0.88),
        yFloor + 3.3,
        room.y + wardD / 2 + 0.55
      );
      group.add(handle);

      if (room.height >= 9.5) {
        const deskW = 1.45;
        const deskL = Math.min(3.2, room.height * 0.3);
        const desk = new THREE.Mesh(new THREE.BoxGeometry(deskW, 2.35, deskL), woodMat);
        desk.position.set(wardX, yFloor + 1.18, headZ - 2.2);
        desk.castShadow = true;
        group.add(desk);
      }
    }
  } else if (room.category === 'living') {
    const sofaW = Math.min(7.8, room.width * 0.64);
    const sofaD = Math.min(2.9, room.height * 0.26);

    const rugW = Math.min(room.width - 1.0, sofaW + 2.8);
    const rugD = Math.min(room.height - 1.2, 7.6);
    const rug = new THREE.Mesh(
      new THREE.BoxGeometry(rugW, 0.04, rugD),
      new THREE.MeshStandardMaterial({ color: 0xd0cac0, roughness: 0.92 })
    );
    rug.position.set(cx, yFloor + 0.02, cz);
    group.add(rug);

    // Plush L-Shaped Grey Sectional Sofa Facing Foreground/Patio (Matches reference!)
    const mainSeat = new THREE.Mesh(new THREE.BoxGeometry(sofaW, 0.92, sofaD), sofaMat);
    mainSeat.position.set(cx, yFloor + 0.48, cz + 0.85);
    mainSeat.castShadow = true;
    group.add(mainSeat);

    const mainBack = new THREE.Mesh(new THREE.BoxGeometry(sofaW, 2.05, 0.55), sofaMat);
    mainBack.position.set(cx, yFloor + 1.05, cz + 0.85 + sofaD / 2 - 0.27);
    mainBack.castShadow = true;
    group.add(mainBack);

    if (room.width >= 8.0 && room.height >= 8.0) {
      const chaiseLen = Math.min(5.0, room.height * 0.44);
      const chaiseX = cx - sofaW / 2 + 1.25;
      const chaiseZ = cz + 0.85 - chaiseLen / 2 + sofaD / 2;
      const chaise = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.92, chaiseLen), sofaMat);
      chaise.position.set(chaiseX, yFloor + 0.48, chaiseZ);
      chaise.castShadow = true;
      group.add(chaise);

      const chaiseBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.05, chaiseLen), sofaMat);
      chaiseBack.position.set(cx - sofaW / 2 + 0.26, yFloor + 1.05, chaiseZ);
      group.add(chaiseBack);
    }

    [-sofaW * 0.3, 0, sofaW * 0.3].forEach((px, idx) => {
      const p = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.82, 0.36),
        idx % 2 === 0 ? cushionMat : crispWhiteMat
      );
      p.position.set(cx + px, yFloor + 1.35, cz + 0.85 + sofaD / 2 - 0.72);
      p.rotation.x = -0.18;
      group.add(p);
    });

    // Dark-Walnut & Black-Steel Coffee Table + Decorative Tray & Books
    const ctW = Math.min(3.6, sofaW * 0.5);
    const ctD = Math.min(2.2, room.height * 0.2);
    const coffeeTop = new THREE.Mesh(new THREE.BoxGeometry(ctW, 0.18, ctD), cabinetMat);
    coffeeTop.position.set(cx + 0.55, yFloor + 1.02, cz - 1.15);
    coffeeTop.castShadow = true;
    group.add(coffeeTop);

    const coffeeFrame = new THREE.Mesh(
      new THREE.BoxGeometry(ctW * 0.9, 0.88, ctD * 0.88),
      darkMetalMat
    );
    coffeeFrame.position.set(cx + 0.55, yFloor + 0.46, cz - 1.15);
    group.add(coffeeFrame);

    const bookStack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.14, 0.62), crispWhiteMat);
    bookStack.position.set(cx + 0.25, yFloor + 1.18, cz - 1.15);
    group.add(bookStack);

    // Low Walnut Media Unit Along Front Sill
    if (room.width >= 8.5) {
      const consoleW = Math.min(4.4, room.width * 0.44);
      const tvStand = new THREE.Mesh(new THREE.BoxGeometry(consoleW, 1.05, 1.15), cabinetMat);
      tvStand.position.set(cx + 0.4, yFloor + 0.54, room.y + 0.95);
      tvStand.castShadow = true;
      group.add(tvStand);
    }

    // Architectural Fireplace Hearth + Framed Landscape Painting + Potted Fiddle-Leaf Tree on Rear Spine Wall
    if (room.width >= 8.5 && room.height >= 8.5) {
      const hearthZ = room.y + room.height - 0.58;
      const surround = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.35, 0.78),
        new THREE.MeshStandardMaterial({ color: 0xdedad2, roughness: 0.65 })
      );
      surround.position.set(cx + 0.2, yFloor + 1.18, hearthZ);
      surround.castShadow = true;
      group.add(surround);

      const firebox = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.18, 0.84),
        new THREE.MeshStandardMaterial({ color: 0x141619, roughness: 0.4 })
      );
      firebox.position.set(cx + 0.2, yFloor + 1.15, hearthZ - 0.04);
      group.add(firebox);

      const flameGlow = new THREE.Mesh(
        new THREE.BoxGeometry(1.65, 0.56, 0.18),
        new THREE.MeshStandardMaterial({
          color: 0xfef08a,
          emissive: 0xf97316,
          emissiveIntensity: 1.4
        })
      );
      flameGlow.position.set(cx + 0.2, yFloor + 1.08, hearthZ - 0.38);
      group.add(flameGlow);

      const artFrame = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.25, 0.1), darkMetalMat);
      artFrame.position.set(cx + 0.2, yFloor + 4.75, hearthZ - 0.22);
      const artInner = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.05, 0.12), artCanvasMat);
      artInner.position.set(cx + 0.2, yFloor + 4.75, hearthZ - 0.24);
      group.add(artFrame, artInner);

      const plant = buildIndoorPottedPlant(yFloor, 1.12, false);
      plant.position.set(room.x + room.width - 1.35, 0, hearthZ - 0.6);
      group.add(plant);
    }
  } else if (room.category === 'foyer') {
    const plant = buildIndoorPottedPlant(yFloor, 0.95, true);
    plant.position.set(room.x + Math.min(1.2, room.width * 0.25), 0, cz);
    group.add(plant);
  } else if (room.category === 'dining') {
    const tblW = Math.min(5.8, Math.max(3.8, room.width * 0.62));
    const tblD = Math.min(3.2, Math.max(2.4, room.height * 0.44));

    const top = new THREE.Mesh(new THREE.BoxGeometry(tblW, 0.2, tblD), woodMat);
    top.position.set(cx, yFloor + 2.45, cz);
    top.castShadow = true;
    group.add(top);

    [
      [-tblW * 0.42, -tblD * 0.38],
      [tblW * 0.42, -tblD * 0.38],
      [-tblW * 0.42, tblD * 0.38],
      [tblW * 0.42, tblD * 0.38]
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.38, 0.22), woodMat);
      leg.position.set(cx + lx, yFloor + 1.19, cz + lz);
      leg.castShadow = true;
      group.add(leg);
    });

    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.44, 12), crispWhiteMat);
    vase.position.set(cx, yFloor + 2.76, cz);
    const greenery = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.42, 1),
      new THREE.MeshStandardMaterial({ color: 0x3f8039, roughness: 0.75 })
    );
    greenery.position.set(cx, yFloor + 3.14, cz);
    group.add(vase, greenery);

    // Glowing Ring Pendant Chandelier Above Dining Space (Matches reference!)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.72, 0.09, 10, 24),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfde68a,
        emissiveIntensity: 0.85,
        roughness: 0.25
      })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, yFloor + 5.75, cz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.6, 6), darkMetalMat);
    cord.position.set(cx, yFloor + 7.05, cz);
    group.add(ring, cord);

    const chairCols = tblW >= 4.6 ? [-tblW * 0.3, 0, tblW * 0.3] : [-tblW * 0.24, tblW * 0.24];
    chairCols.forEach((ox) => {
      [
        [-tblD / 2 - 0.62, 0],
        [tblD / 2 + 0.62, Math.PI]
      ].forEach(([oz, rot]) => {
        const ch = new THREE.Group();
        const seat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.18, 1.18), cushionMat);
        seat.position.y = 1.48;
        const back = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.28, 0.18), sofaMat);
        back.position.set(0, 2.12, -0.5);
        const legFrame = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.36, 1.42, 6),
          darkMetalMat
        );
        legFrame.position.y = 0.71;
        ch.add(seat, back, legFrame);
        ch.position.set(cx + ox, yFloor, cz + oz);
        ch.rotation.y = rot;
        ch.castShadow = true;
        group.add(ch);
      });
    });
  } else if (room.category === 'kitchen') {
    const totalW = Math.max(4.5, room.width - 0.9);
    const backZ = room.y + room.height - 1.15;

    // 1. Tall Left/Right Walnut Pantry & Built-In Double Stainless Wall Oven Tower
    const towerW = Math.min(2.2, totalW * 0.24);
    const fridgeW = room.width >= 7.5 ? Math.min(2.35, totalW * 0.25) : 0;
    const midRunW = Math.max(2.4, totalW - towerW - fridgeW - 0.2);

    const towerX = cx + totalW / 2 - towerW / 2;
    const fridgeX = cx - totalW / 2 + fridgeW / 2;
    const midX = cx + (fridgeW - towerW) / 2;

    const ovenTower = new THREE.Mesh(new THREE.BoxGeometry(towerW, 7.4, 2.15), cabinetMat);
    ovenTower.position.set(towerX, yFloor + 3.7, backZ);
    ovenTower.castShadow = true;
    group.add(ovenTower);

    // Dual Built-In Stainless & Black Glass Wall Ovens
    [2.6, 4.35].forEach((oy) => {
      const ovenFrame = new THREE.Mesh(
        new THREE.BoxGeometry(towerW * 0.84, 1.38, 0.12),
        stainlessMat
      );
      ovenFrame.position.set(towerX, yFloor + oy, backZ - 1.08);
      const ovenGlass = new THREE.Mesh(
        new THREE.BoxGeometry(towerW * 0.7, 0.92, 0.14),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.12, metalness: 0.8 })
      );
      ovenGlass.position.set(towerX, yFloor + oy - 0.05, backZ - 1.09);
      group.add(ovenFrame, ovenGlass);
    });

    // 2. Center Walnut Base Cabinets + Veined Carrara Marble Countertop & Backsplash + Range + Hood
    const baseCab = new THREE.Mesh(new THREE.BoxGeometry(midRunW, 2.9, 2.05), cabinetMat);
    baseCab.position.set(midX, yFloor + 1.45, backZ);
    baseCab.castShadow = true;
    group.add(baseCab);

    const counterSlab = new THREE.Mesh(
      new THREE.BoxGeometry(midRunW + 0.08, 0.16, 2.16),
      marbleMat
    );
    counterSlab.position.set(midX, yFloor + 2.98, backZ);
    group.add(counterSlab);

    const backsplash = new THREE.Mesh(
      new THREE.BoxGeometry(midRunW, 2.25, 0.1),
      marbleMat
    );
    backsplash.position.set(midX, yFloor + 4.15, backZ + 0.96);
    group.add(backsplash);

    // Upper Walnut Cabinets Flanking Brushed Steel Chimney Hood
    const sideCabW = Math.max(0.8, (midRunW - 2.2) / 2);
    [-midRunW / 2 + sideCabW / 2, midRunW / 2 - sideCabW / 2].forEach((ux) => {
      const uCab = new THREE.Mesh(new THREE.BoxGeometry(sideCabW, 2.2, 1.2), cabinetMat);
      uCab.position.set(midX + ux, yFloor + 6.3, backZ + 0.42);
      uCab.castShadow = true;
      group.add(uCab);
    });

    const hoodCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.22, 1.45), stainlessMat);
    hoodCanopy.position.set(midX, yFloor + 5.35, backZ + 0.3);
    const hoodFlue = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.95, 0.72), stainlessMat);
    hoodFlue.position.set(midX, yFloor + 6.42, backZ + 0.58);
    group.add(hoodCanopy, hoodFlue);

    const cooktop = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.06, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.85, roughness: 0.14 })
    );
    cooktop.position.set(midX, yFloor + 3.08, backZ);
    const rangeFront = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.1, 0.1), stainlessMat);
    rangeFront.position.set(midX, yFloor + 1.55, backZ - 1.04);
    group.add(cooktop, rangeFront);

    // 3. Brushed Stainless French-Door Refrigerator
    if (fridgeW > 0) {
      const fridge = new THREE.Mesh(new THREE.BoxGeometry(fridgeW, 6.8, 2.2), stainlessMat);
      fridge.position.set(fridgeX, yFloor + 3.4, backZ);
      fridge.castShadow = true;
      group.add(fridge);
    }

    // 4. Veined White Carrara Marble Waterfall Island + Undermount Sink + 3 Barstools (Reference Hero!)
    if (room.width >= 6.8 && room.height >= 7.2) {
      const islW = Math.min(5.8, totalW * 0.78);
      const islD = 2.45;
      const islZ = Math.max(room.y + 2.4, backZ - 4.4);

      const islCore = new THREE.Mesh(
        new THREE.BoxGeometry(islW - 0.24, 2.86, islD - 0.24),
        cabinetMat
      );
      islCore.position.set(cx, yFloor + 1.43, islZ);
      islCore.castShadow = true;
      group.add(islCore);

      const islTop = new THREE.Mesh(new THREE.BoxGeometry(islW, 0.2, islD), marbleMat);
      islTop.position.set(cx, yFloor + 2.94, islZ);
      islTop.castShadow = true;
      group.add(islTop);

      // Left, Right & Front Mitered Carrara Marble Waterfall Panels
      [-islW / 2 + 0.1, islW / 2 - 0.1].forEach((wx) => {
        const wf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.96, islD), marbleMat);
        wf.position.set(cx + wx, yFloor + 1.48, islZ);
        wf.castShadow = true;
        group.add(wf);
      });
      const frontMarbleApron = new THREE.Mesh(
        new THREE.BoxGeometry(islW - 0.36, 2.86, 0.12),
        marbleMat
      );
      frontMarbleApron.position.set(cx, yFloor + 1.43, islZ - islD / 2 + 0.18);
      group.add(frontMarbleApron);

      const sink = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.05), stainlessMat);
      sink.position.set(cx - 0.35, yFloor + 3.05, islZ);
      const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 8), stainlessMat);
      faucet.position.set(cx - 0.35, yFloor + 3.42, islZ + 0.58);
      const fruitBowl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.22, 0.2, 12),
        new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.45 })
      );
      fruitBowl.position.set(cx + 1.15, yFloor + 3.14, islZ);
      group.add(sink, faucet, fruitBowl);

      const stoolCount = islW >= 4.4 ? 3 : 2;
      for (let s = 0; s < stoolCount; s++) {
        const sx =
          cx - islW * 0.31 + (stoolCount > 1 ? (s / (stoolCount - 1)) * (islW * 0.62) : 0);
        const sz = islZ - islD / 2 - 0.68;
        const stoolSeat = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.52, 0.22, 14),
          new THREE.MeshStandardMaterial({ color: 0x2d3139, roughness: 0.75 })
        );
        stoolSeat.position.set(sx, yFloor + 2.1, sz);
        stoolSeat.castShadow = true;
        group.add(stoolSeat);

        [
          [-0.26, -0.26],
          [0.26, -0.26],
          [-0.26, 0.26],
          [0.26, 0.26]
        ].forEach(([lx, lz]) => {
          const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 2.02, 6), woodMat);
          sLeg.position.set(sx + lx, yFloor + 1.01, sz + lz);
          group.add(sLeg);
        });
      }
    }
  } else if (room.category === 'bathroom' || room.category === 'common_toilet') {
    const porcelainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.1,
      metalness: 0.02
    });

    // Floating Fluted Walnut Vanity + Vessel Sink + Backlit Mirror on Rear Wall
    const vanW = Math.min(3.2, room.width * 0.44);
    const vanX = room.x + Math.min(2.1, room.width * 0.28);
    const vanZ = room.y + room.height - 0.95;
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(vanW, 1.45, 1.45), woodMat);
    vanity.position.set(vanX, yFloor + 1.55, vanZ);
    vanity.castShadow = true;
    group.add(vanity);

    const vanityTop = new THREE.Mesh(new THREE.BoxGeometry(vanW + 0.08, 0.14, 1.52), marbleMat);
    vanityTop.position.set(vanX, yFloor + 2.34, vanZ);
    group.add(vanityTop);

    const basin = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.28, 0.85), porcelainMat);
    basin.position.set(vanX, yFloor + 2.54, vanZ);
    group.add(basin);

    const mirror = new THREE.Mesh(
      new THREE.BoxGeometry(vanW * 0.92, 2.1, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0xfef3c7,
        emissiveIntensity: 0.25,
        metalness: 0.85,
        roughness: 0.08
      })
    );
    mirror.position.set(vanX, yFloor + 4.2, room.y + room.height - 0.42);
    group.add(mirror);

    // Frameless Tempered Glass Walk-In Rain Shower Enclosure
    if (room.width >= 5.0 && room.height >= 5.0) {
      const shW = Math.min(3.4, room.width * 0.44);
      const shD = Math.min(3.4, room.height * 0.46);
      const shX = room.x + room.width - shW / 2 - 0.35;
      const shZ = room.y + room.height - shD / 2 - 0.35;

      const glassFront = new THREE.Mesh(new THREE.BoxGeometry(shW, 6.5, 0.08), clearGlassMat);
      glassFront.position.set(shX, yFloor + 3.25, shZ - shD / 2);
      glassFront.renderOrder = 4;
      const glassSide = new THREE.Mesh(new THREE.BoxGeometry(0.08, 6.5, shD), clearGlassMat);
      glassSide.position.set(shX - shW / 2, yFloor + 3.25, shZ);
      glassSide.renderOrder = 4;
      group.add(glassFront, glassSide);

      const rainHead = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 12), stainlessMat);
      rainHead.position.set(shX, yFloor + 6.2, shZ + shD * 0.22);
      group.add(rainHead);
    }

    // Sculptural Oval Freestanding White Soaking Bathtub (Matches center upper bath in reference!)
    if (room.width >= 6.5 && room.height >= 6.5) {
      const tubOuter = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18, 0.98, 1.85, 20),
        porcelainMat
      );
      tubOuter.scale.set(1.65, 1, 0.82);
      tubOuter.position.set(cx, yFloor + 0.92, room.y + 1.65);
      tubOuter.castShadow = true;
      group.add(tubOuter);
    }

    // Modern White Porcelain WC
    const wcTank = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.38, 0.56), porcelainMat);
    wcTank.position.set(cx + 0.2, yFloor + 1.45, room.y + room.height - 0.72);
    const wcBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 1.15, 14), porcelainMat);
    wcBowl.position.set(cx + 0.2, yFloor + 0.58, room.y + room.height - 1.38);
    group.add(wcTank, wcBowl);
  } else if (room.category === 'staircase') {
    group.add(
      buildFloatingGlassStaircase(
        cx,
        room.y + 0.6,
        room.y + room.height - 0.6,
        yFloor,
        yFloor + 9.4,
        theme,
        isSoftwareGl
      )
    );
  } else if (room.category === 'pooja') {
    const mandirW = Math.min(3.4, room.width * 0.6);
    const mandirD = Math.min(2.2, room.height * 0.45);

    const step = new THREE.Mesh(
      new THREE.BoxGeometry(mandirW + 0.5, 0.26, mandirD + 0.5),
      marbleMat
    );
    step.position.set(cx, yFloor + 0.13, cz);
    group.add(step);

    const altar = new THREE.Mesh(new THREE.BoxGeometry(mandirW, 1.7, mandirD), woodMat);
    altar.position.set(cx, yFloor + 1.1, cz);
    altar.castShadow = true;
    group.add(altar);

    const aura = new THREE.Mesh(
      new THREE.BoxGeometry(mandirW * 0.88, 2.5, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xd97706,
        emissiveIntensity: 0.65,
        roughness: 0.3
      })
    );
    aura.position.set(cx, yFloor + 3.05, cz + mandirD * 0.38);
    group.add(aura);

    const dome = new THREE.Mesh(
      new THREE.ConeGeometry(mandirW * 0.36, 1.6, 4),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.85, roughness: 0.2 })
    );
    dome.position.set(cx, yFloor + 4.15, cz + mandirD * 0.15);
    dome.rotation.y = Math.PI / 4;
    group.add(dome);
  } else if (room.category === 'car_porch') {
    if (room.width >= 7.0 && room.height >= 9.0) {
      const carW = Math.min(5.6, room.width * 0.58);
      const carL = Math.min(11.6, room.height * 0.68);
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: theme.id === 'Luxury' ? 0x1e293b : 0xf8fafc,
        metalness: 0.65,
        roughness: 0.16,
        clearcoat: 1.0
      });
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(carW, 1.52, carL), bodyMat);
      chassis.position.set(cx, yFloor + 1.22, cz);
      chassis.castShadow = true;
      group.add(chassis);

      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(carW * 0.84, 1.35, carL * 0.52),
        new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, clearcoat: 1.0 })
      );
      cabin.position.set(cx, yFloor + 2.52, cz + carL * 0.04);
      cabin.castShadow = true;
      group.add(cabin);

      const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.85, roughness: 0.2 });
      [
        [-carW / 2 - 0.05, -carL * 0.31],
        [carW / 2 + 0.05, -carL * 0.31],
        [-carW / 2 - 0.05, carL * 0.31],
        [carW / 2 + 0.05, carL * 0.31]
      ].forEach(([wx, wz]) => {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.44, 16), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(cx + wx, yFloor + 0.66, cz + wz);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.47, 12), rimMat);
        rim.rotation.z = Math.PI / 2;
        rim.position.set(cx + wx, yFloor + 0.66, cz + wz);
        group.add(wheel, rim);
      });
    }
  } else if (room.category === 'study') {
    const deskW = Math.min(4.5, room.width * 0.56);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(deskW, 2.4, 1.95), woodMat);
    desk.position.set(cx, yFloor + 1.2, cz + 0.4);
    desk.castShadow = true;
    group.add(desk);

    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 1.05, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.6, roughness: 0.2 })
    );
    monitor.position.set(cx, yFloor + 2.92, cz + 0.72);
    group.add(monitor);

    const chair = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.4, 1.45), sofaMat);
    chair.position.set(cx, yFloor + 1.2, cz - 1.15);
    group.add(chair);
  } else if (room.category === 'utility') {
    [-0.95, 0.95].forEach((ox, idx) => {
      if (Math.abs(ox) + 0.9 < room.width / 2) {
        const machine = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.75, 1.9), crispWhiteMat);
        machine.position.set(cx + ox, yFloor + 1.38, cz);
        machine.castShadow = true;
        group.add(machine);
        if (idx === 0) {
          const drum = new THREE.Mesh(
            new THREE.CylinderGeometry(0.55, 0.55, 0.1, 14),
            darkMetalMat
          );
          drum.rotation.x = Math.PI / 2;
          drum.position.set(cx + ox, yFloor + 1.5, cz - 0.94);
          group.add(drum);
        }
      }
    });
  } else if (room.category === 'balcony' || room.category === 'garden') {
    const plant = buildIndoorPottedPlant(yFloor, 1.02, false);
    plant.position.set(cx, 0, cz);
    group.add(plant);
  }

  return group;
}

export const House3DScreen: React.FC<House3DScreenProps> = ({
  project,
  onUpdateProject,
  onNavigateTo2D
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelOverlayRef = useRef<HTMLDivElement | null>(null);
  const labelDomMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const dirDomMapRef = useRef<Map<string, HTMLDivElement>>(new Map());
  const compassDialRef = useRef<HTMLDivElement | null>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const houseGroupRef = useRef<THREE.Group | null>(null);
  const generatedTexturesRef = useRef<THREE.Texture[]>([]);
  const requestRenderRef = useRef<() => void>(() => {});
  const isSoftwareGlRef = useRef<boolean>(false);

  const cameraGoalPosRef = useRef<THREE.Vector3 | null>(null);
  const cameraGoalTargetRef = useRef<THREE.Vector3 | null>(null);

  const [focusedFloorOnly, setFocusedFloorOnly] = useState<'all' | number>('all');
  const [hiddenFloors, setHiddenFloors] = useState<Set<number>>(new Set());
  const [localStyle, setLocalStyle] = useState<FloorPlanStyle>(
    project.advancedOptions?.floorPlanStyle || 'Modern'
  );
  const [showLabels, setShowLabels] = useState<boolean>(false);
  const [isNightMode, setIsNightMode] = useState<boolean>(false);
  const [isVastuDrawerOpen, setIsVastuDrawerOpen] = useState<boolean>(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);
  // 3D BIM (Building Information Modeling) State & Analysis
  const [isBimMode, setIsBimMode] = useState<boolean>(true);
  const [showBimGrid, setShowBimGrid] = useState<boolean>(true);
  const [isBimStructuralXray, setIsBimStructuralXray] = useState<boolean>(false);
  const [selectedBimRoomId, setSelectedBimRoomId] = useState<string | null>(null);
  const [isBimTableOpen, setIsBimTableOpen] = useState<boolean>(false);

  const totalCarpetArea = useMemo(() => {
    return project.floors
      .flatMap((f) => f.rooms)
      .reduce((sum, r) => sum + r.width * r.height, 0);
  }, [project.floors]);

  const totalBuiltUpArea = useMemo(() => {
    return Math.round(totalCarpetArea * 1.18);
  }, [totalCarpetArea]);

  const selectedBimRoom = useMemo(() => {
    if (!selectedBimRoomId) return null;
    for (const fl of project.floors) {
      const rm = fl.rooms.find((r) => r.id === selectedBimRoomId);
      if (rm) return { room: rm, floor: fl };
    }
    return null;
  }, [project.floors, selectedBimRoomId]);

  // Continuous 360° Architectural Presentation Rotation & Idle Resume
  const [isAutoRotate, setIsAutoRotate] = useState<boolean>(true);
  const isAutoRotateRef = useRef<boolean>(true);
  const idleResumeTimerRef = useRef<number | null>(null);

  const [viewPreset, setViewPreset] = useState<
    'isometric' | 'cutaway' | 'top' | 'front' | 'side' | 'inside' | 'outside'
  >('isometric');

  useEffect(() => {
    isAutoRotateRef.current = isAutoRotate;
    if (isAutoRotate) {
      requestRenderRef.current();
    }
  }, [isAutoRotate]);

  useEffect(() => {
    setLocalStyle(project.advancedOptions?.floorPlanStyle || 'Modern');
  }, [project.id, project.advancedOptions?.floorPlanStyle]);

  useEffect(() => {
    setFocusedFloorOnly('all');
    setHiddenFloors(new Set());
  }, [project.id]);

  const vastuAudit = useMemo(() => calculateVastuAudit(project), [project]);
  const theme = CUTAWAY_THEMES[localStyle] || CUTAWAY_THEMES.Modern;

  const topCompass = getWallCompassDirection('top', project.plot.facing);
  const rightCompass = getWallCompassDirection('right', project.plot.facing);
  const bottomCompass = getWallCompassDirection('bottom', project.plot.facing);
  const leftCompass = getWallCompassDirection('left', project.plot.facing);
  const northBaseAngle = getNorthAngleOnCanvas(project.plot.facing);

  const handleSelectStyle = (style: FloorPlanStyle) => {
    setLocalStyle(style);
    if (onUpdateProject) {
      onUpdateProject({
        ...project,
        advancedOptions: {
          floorPlanStyle: style,
          staircasePosition: project.advancedOptions?.staircasePosition || 'SW',
          kitchenPreference: project.advancedOptions?.kitchenPreference || 'SE',
          budgetRange: project.advancedOptions?.budgetRange || 'Medium',
          vastuMode: project.advancedOptions?.vastuMode || project.vastuMode || 'strict',
          strictVastu: project.advancedOptions?.strictVastu ?? true,
          allowAlternatives: project.advancedOptions?.allowAlternatives ?? true,
          showRemedies: project.advancedOptions?.showRemedies ?? true,
          houseLayoutType: project.advancedOptions?.houseLayoutType || project.houseLayoutType,
          duplexOptions: project.advancedOptions?.duplexOptions,
          secondFloorOptions: project.advancedOptions?.secondFloorOptions,
          thirdFloorOptions: project.advancedOptions?.thirdFloorOptions
        },
        updatedAt: new Date().toISOString()
      });
    }
  };

  const handleAutoAlignVastu = () => {
    if (!onUpdateProject) return;
    const aligned = autoArrangeProjectForVastu(project);
    onUpdateProject(aligned);
  };

  const toggleFloorVisibility = (flNum: number) => {
    setFocusedFloorOnly('all');
    setHiddenFloors((prev) => {
      const next = new Set(prev);
      if (next.has(flNum)) {
        next.delete(flNum);
      } else if (next.size < project.floors.length - 1) {
        next.add(flNum);
      }
      return next;
    });
  };

  const visibleFloorEntries = useMemo(() => {
    return project.floors
      .map((floor, storeyIndex) => ({ floor, storeyIndex }))
      .filter(({ floor }) => {
        if (focusedFloorOnly !== 'all') return floor.floorNumber === focusedFloorOnly;
        return !hiddenFloors.has(floor.floorNumber);
      });
  }, [project.floors, focusedFloorOnly, hiddenFloors]);

  /**
   * Transform rooms for 3D Architectural Cutaway Synchronization:
   * - Single-floor view (`focusedFloorOnly !== 'all'` or 1-storey house): exact 1:1 2D coordinates.
   * - Multi-floor Cutaway (`All Floors`): Ground Floor occupies the unified villa plinth, while Upper Floor
   *   rooms map cleanly onto the rear upper duplex terrace (`spineZ .. plinthMaxZ`, with cantilevered side
   *   balcony over the wrap-around timber deck) so BOTH Ground Floor open-concept spaces AND Upper Floor
   *   rooms are 100% visible simultaneously inside one cohesive luxury architectural villa (zero stilts!).
   */
  const cutawayLayout = useMemo(() => {
    const plotW = project.plot.width;
    const plotL = project.plot.length;
    const sb = project.plot.setbacks;

    const allBaseRooms = visibleFloorEntries.flatMap((e) => e.floor.rooms);
    const houseMinX =
      allBaseRooms.length > 0 ? Math.min(...allBaseRooms.map((r) => r.x)) : sb.left;
    const houseMaxX =
      allBaseRooms.length > 0 ? Math.max(...allBaseRooms.map((r) => r.x + r.width)) : plotW - sb.right;
    const houseMinZ =
      allBaseRooms.length > 0 ? Math.min(...allBaseRooms.map((r) => r.y)) : sb.front;
    const houseMaxZ =
      allBaseRooms.length > 0 ? Math.max(...allBaseRooms.map((r) => r.y + r.height)) : plotL - sb.rear;

    const houseSpanZ = Math.max(18, houseMaxZ - houseMinZ);
    const isMultiCutaway = focusedFloorOnly === 'all' && visibleFloorEntries.length > 1;

    // Central architectural spine separating sunlit front Great Room from rear Upper Duplex
    const spineZ = isMultiCutaway ? houseMinZ + houseSpanZ * 0.52 : houseMaxZ;
    const plinthMaxZ = isMultiCutaway
      ? houseMaxZ + Math.min(4.5, houseSpanZ * 0.14)
      : houseMaxZ;

    const transformedFloors = visibleFloorEntries.map(({ floor, storeyIndex }, visIdx) => {
      if (!isMultiCutaway) {
        return { floor, storeyIndex, visIdx, rooms: floor.rooms };
      }

      if (visIdx === 0) {
        // Ground Floor: keep all user rooms in their exact horizontal Vastu zones; if Kitchen or Dining
        // was placed in the rear row, extend/pull its front zone to `spineZ` so the walnut kitchen &
        // waterfall marble island open directly into the sunlit cutaway Great Room!
        const gfAdjusted = floor.rooms.map((r) => {
          if (
            (r.category === 'kitchen' || r.category === 'dining') &&
            r.y >= spineZ - 1.5
          ) {
            const newY = Math.max(houseMinZ + 4.0, spineZ - Math.min(10.5, r.height * 0.85));
            const newEnd = Math.min(plinthMaxZ, Math.max(spineZ + 2.4, newY + r.height));
            return { ...r, y: newY, height: Math.max(7.8, newEnd - newY) };
          }
          if (Math.abs(r.y + r.height - houseMaxZ) < 0.8) {
            return { ...r, height: plinthMaxZ - r.y };
          }
          return r;
        });
        return { floor, storeyIndex, visIdx, rooms: gfAdjusted };
      }

      // Upper Floor(s): map rooms proportionally onto the elevated rear duplex volume `[tierStartZ .. plinthMaxZ]`
      // and cantilever any Balcony room cleanly over the side wrap-around timber deck!
      const tierOffset = (visIdx - 1) * 3.2;
      const tierStartZ = Math.min(plinthMaxZ - 10, spineZ + tierOffset);
      const tierDepth = Math.max(10.5, plinthMaxZ - tierStartZ);

      let uMinZ = Infinity;
      let uMaxZ = -Infinity;
      const nonBalcony = floor.rooms.filter((r) => r.category !== 'balcony');
      const refSet = nonBalcony.length > 0 ? nonBalcony : floor.rooms;
      refSet.forEach((r) => {
        uMinZ = Math.min(uMinZ, r.y);
        uMaxZ = Math.max(uMaxZ, r.y + r.height);
      });
      const rawDepth = Math.max(8, uMaxZ - uMinZ);

      // Sort non-balcony rooms so primary bedrooms & central marble bath align cleanly across the cutaway facade
      const mappedRooms: Room[] = floor.rooms.map((r) => {
        if (r.category === 'balcony') {
          // Cantilevered grooved-walnut balcony projecting over the side wrap-around timber deck (matches reference!)
          const onLeftX = r.x + r.width / 2 <= (houseMinX + houseMaxX) / 2;
          const balcW = 4.4;
          const balcD = Math.min(11.5, tierDepth * 0.72);
          return {
            ...r,
            x: onLeftX ? houseMinX - balcW : houseMaxX,
            y: tierStartZ + 0.4,
            width: balcW,
            height: balcD
          };
        }

        const normStart = THREE.MathUtils.clamp((r.y - uMinZ) / rawDepth, 0, 0.85);
        const normEnd = THREE.MathUtils.clamp((r.y + r.height - uMinZ) / rawDepth, 0.15, 1);
        const z0 = tierStartZ + normStart * tierDepth;
        const z1 = Math.max(z0 + 6.8, tierStartZ + normEnd * tierDepth);
        const clampedZ1 = Math.min(plinthMaxZ, z1);
        const clampedZ0 = Math.min(clampedZ1 - 6.5, Math.max(tierStartZ, z0));

        return {
          ...r,
          y: clampedZ0,
          height: Math.max(6.5, clampedZ1 - clampedZ0)
        };
      });

      return { floor, storeyIndex, visIdx, rooms: mappedRooms };
    });

    return {
      houseMinX,
      houseMaxX,
      houseMinZ,
      houseMaxZ,
      plinthMaxZ,
      spineZ,
      isMultiCutaway,
      transformedFloors
    };
  }, [project.plot, visibleFloorEntries, focusedFloorOnly]);

  // 4 Clean Outer-Perimeter 3D Cardinal Direction Markers (Never cover or clutter the 3D house!)
  const worldDirectionMarkers = useMemo(() => {
    const plotW = project.plot.width;
    const zSpan = Math.max(project.plot.length, cutawayLayout.plinthMaxZ + 2);
    const pad = 14.5;

    return [
      {
        id: 'front',
        label: `${DIRECTION_NAMES[topCompass]} (${topCompass}) · FRONT`,
        isFront: true,
        x: plotW / 2,
        y: 0.6,
        z: -pad
      },
      {
        id: 'rear',
        label: `${DIRECTION_NAMES[bottomCompass]} (${bottomCompass})`,
        isFront: false,
        x: plotW / 2,
        y: 0.6,
        z: zSpan + pad
      },
      {
        id: 'left',
        label: `${DIRECTION_NAMES[leftCompass]} (${leftCompass})`,
        isFront: false,
        x: -pad,
        y: 0.6,
        z: zSpan / 2
      },
      {
        id: 'right',
        label: `${DIRECTION_NAMES[rightCompass]} (${rightCompass})`,
        isFront: false,
        x: plotW + pad,
        y: 0.6,
        z: zSpan / 2
      }
    ];
  }, [
    project.plot.width,
    project.plot.length,
    cutawayLayout.plinthMaxZ,
    topCompass,
    bottomCompass,
    leftCompass,
    rightCompass
  ]);

  const labeledRooms = useMemo(() => {
    return cutawayLayout.transformedFloors.flatMap(({ floor, visIdx, rooms }) => {
      const yLabel = 0.95 + visIdx * 9.5 + 4.8;
      return rooms.map((room) => ({
        key: `${floor.floorNumber}-${room.id}`,
        room,
        worldX: room.x + room.width / 2,
        worldZ: room.y + room.height / 2,
        yLabel
      }));
    });
  }, [cutawayLayout.transformedFloors]);

  const switchViewPreset = useCallback(
    (preset: 'isometric' | 'cutaway' | 'top' | 'front' | 'side' | 'inside' | 'outside') => {
      setViewPreset(preset);
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      const container = containerRef.current;
      if (!camera || !controls || !container) return;

      const cx = (cutawayLayout.houseMinX + cutawayLayout.houseMaxX) / 2;
      const cz = (cutawayLayout.houseMinZ + cutawayLayout.plinthMaxZ) / 2;
      const spanW = cutawayLayout.houseMaxX - cutawayLayout.houseMinX + 12;
      const spanL = cutawayLayout.plinthMaxZ - cutawayLayout.houseMinZ + 12;
      const activeFloors = Math.max(1, visibleFloorEntries.length);
      const totalH = 1.0 + activeFloors * 9.5;

      let target = new THREE.Vector3(cx, totalH * 0.35, cz - 1.2);
      let nextPos = new THREE.Vector3();

      if (preset === 'inside') {
        // Classic Interior View: Eye-level perspective inside the Living / Great Room looking toward Fireplace, Dining & Upper Atrium
        target = new THREE.Vector3(cx - 1.2, 4.0, cz + 1.2);
        nextPos.set(cx + 4.5, 4.8, cutawayLayout.houseMinZ + 4.5);
      } else if (preset === 'outside') {
        // Classic Exterior Front Elevation: Sweeping eye-level lawn view looking at front steps, entrance & wrap-around decks
        target = new THREE.Vector3(cx, 4.5, cz - 2.5);
        nextPos.set(cx - spanW * 0.42, 5.8, cutawayLayout.houseMinZ - 28);
      } else if (preset === 'top') {
        // Top-Down Plan View (Bird's-Eye 2D-to-3D View)
        target = new THREE.Vector3(cx, 0, cz);
        nextPos.set(cx, Math.max(spanW, spanL) * 2.2, cz + 0.001);
      } else if (preset === 'front') {
        // Front Elevation View: Straight-on facing the front roadway & facade
        target = new THREE.Vector3(cx, totalH * 0.45, cz);
        const dist = Math.max(spanW, spanL) * 1.45;
        nextPos.set(cx, totalH * 0.45, cutawayLayout.houseMinZ - dist);
      } else if (preset === 'side') {
        // Side Elevation View: Straight-on facing the side facade & wrap-around timber deck
        target = new THREE.Vector3(cx, totalH * 0.45, cz);
        const dist = Math.max(spanW, spanL) * 1.45;
        nextPos.set(cutawayLayout.houseMaxX + dist, totalH * 0.45, cz);
      } else {
        // Isometric Cutaway Perspective (Default elevated diagonal angle matching reference image)
        const azRad = THREE.MathUtils.degToRad(-31);
        const polar = 0.95;
        const radius = Math.max(38, Math.hypot(spanW, spanL) * 1.06 + totalH * 0.65);
        const sinP = Math.sin(polar);
        nextPos.set(
          target.x + radius * sinP * Math.sin(azRad),
          target.y + radius * Math.cos(polar),
          target.z - radius * sinP * Math.cos(azRad)
        );
      }

      cameraGoalTargetRef.current = target;
      cameraGoalPosRef.current = nextPos;
      requestRenderRef.current();
    },
    [cutawayLayout, visibleFloorEntries.length]
  );

  const resetIsometricCamera = useCallback(
    (instant = false) => {
      switchViewPreset('cutaway');
      if (instant) {
        const camera = cameraRef.current;
        const controls = controlsRef.current;
        if (camera && controls && cameraGoalPosRef.current && cameraGoalTargetRef.current) {
          controls.target.copy(cameraGoalTargetRef.current);
          camera.position.copy(cameraGoalPosRef.current);
          cameraGoalPosRef.current = null;
          cameraGoalTargetRef.current = null;
          controls.update();
        }
      }
      requestRenderRef.current();
    },
    [switchViewPreset]
  );

  const resetCameraRef = useRef(resetIsometricCamera);
  useEffect(() => {
    resetCameraRef.current = resetIsometricCamera;
  }, [resetIsometricCamera]);

  const handleZoomStep = (factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    cameraGoalPosRef.current = null;
    cameraGoalTargetRef.current = null;
    _zoomVec.copy(camera.position).sub(controls.target);
    const nextLen = THREE.MathUtils.clamp(_zoomVec.length() * factor, 14, 750);
    _zoomVec.setLength(nextLen);
    camera.position.copy(controls.target).add(_zoomVec);
    controls.update();
    requestRenderRef.current();
  };

  // Live Synchronize 3D Compass Rose (Exact Vector Projection) + Perimeter Direction Markers + Optional Labels
  const updateProjectedOverlays = useCallback(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const container = containerRef.current;
    if (!camera || !controls || !container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;

    // 1. Exact Right-Handed 3D Vector Projection of True North onto Screen Basis
    if (compassDialRef.current) {
      _camDirXZ.set(
        controls.target.x - camera.position.x,
        controls.target.z - camera.position.z
      );
      if (_camDirXZ.lengthSq() > 1e-6) {
        _camDirXZ.normalize();
        const fx = _camDirXZ.x;
        const fz = _camDirXZ.y;
        const rx = -fz;
        const rz = fx;

        const nRad = THREE.MathUtils.degToRad(northBaseAngle);
        const nx = Math.sin(nRad);
        const nz = -Math.cos(nRad);

        const northScreenX = nx * rx + nz * rz;
        const northScreenUp = nx * fx + nz * fz;
        const dialDeg = THREE.MathUtils.radToDeg(Math.atan2(northScreenX, northScreenUp));
        compassDialRef.current.style.transform = `rotate(${dialDeg.toFixed(1)}deg)`;
      }
    }

    // 2. Project 4 Outer-Perimeter Cardinal Direction Markers
    worldDirectionMarkers.forEach((m) => {
      const el = dirDomMapRef.current.get(m.id);
      if (!el) return;

      _projVec.set(m.x, m.y, m.z);
      _projVec.project(camera);

      if (
        _projVec.z > 1 ||
        _projVec.x < -1.02 ||
        _projVec.x > 1.02 ||
        _projVec.y < -1.02 ||
        _projVec.y > 1.02
      ) {
        el.style.opacity = '0';
        return;
      }

      const sx = THREE.MathUtils.clamp((_projVec.x * 0.5 + 0.5) * width, 54, width - 54);
      const sy = THREE.MathUtils.clamp((-_projVec.y * 0.5 + 0.5) * height, 22, height - 22);
      el.style.opacity = '1';
      el.style.transform = `translate(-50%, -50%) translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    });

    // 3. Project Optional Room Labels
    if (showLabels) {
      labeledRooms.forEach(({ key, worldX, worldZ, yLabel }) => {
        const badge = labelDomMapRef.current.get(key);
        if (!badge) return;

        _projVec.set(worldX, yLabel, worldZ);
        _projVec.project(camera);

        if (
          _projVec.z > 1 ||
          _projVec.x < -1.05 ||
          _projVec.x > 1.05 ||
          _projVec.y < -1.05 ||
          _projVec.y > 1.05
        ) {
          badge.style.opacity = '0';
          return;
        }

        const rawX = (_projVec.x * 0.5 + 0.5) * width;
        const rawY = (-_projVec.y * 0.5 + 0.5) * height;
        badge.style.opacity = '1';
        badge.style.transform = `translate(-50%, -50%) translate(${rawX.toFixed(1)}px, ${rawY.toFixed(1)}px)`;
      });
    }
  }, [northBaseAngle, worldDirectionMarkers, labeledRooms, showLabels]);

  const updateOverlayRef = useRef(updateProjectedOverlays);
  useEffect(() => {
    updateOverlayRef.current = updateProjectedOverlays;
    requestRenderRef.current();
  }, [updateProjectedOverlays]);

  // Initialize Three.js WebGLRenderer, RoomEnvironment Studio IBL & Unrestricted 360° Drag OrbitControls
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();
    isSoftwareGlRef.current = isSoftwareGl;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(260, container.clientHeight);

    const camera = new THREE.PerspectiveCamera(27, width / height, 0.5, 3200);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.setAttribute('data-nivasa-3d', 'true');

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enableRotate = true;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.9;
    controls.panSpeed = 0.9;
    controls.zoomSpeed = 1.05;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.minPolarAngle = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 2;
    controls.maxDistance = 900;
    controlsRef.current = controls;

    let animFrameId = 0;
    let isTimeout = false;
    let renderQueued = false;
    let prevTime = performance.now();
    const gl = renderer.getContext() as WebGL2RenderingContext;

    const afterDraw = (cb: () => void) => {
      if (!gl || typeof gl.fenceSync !== 'function') {
        isTimeout = true;
        animFrameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          isTimeout = true;
          animFrameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          isTimeout = true;
          animFrameId = window.setTimeout(cb, 80);
        }
      };
      isTimeout = true;
      animFrameId = window.setTimeout(poll, 5);
    };

    const renderFrame = () => {
      renderQueued = false;
      const now = performance.now();
      const dt = Math.min(0.08, (now - prevTime) / 1000);
      prevTime = now;

      let needsMoreFrames = false;

      if (cameraGoalPosRef.current && cameraGoalTargetRef.current) {
        const lambda = 8.0;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          cameraGoalPosRef.current.x,
          lambda,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          cameraGoalPosRef.current.y,
          lambda,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          cameraGoalPosRef.current.z,
          lambda,
          dt
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          cameraGoalTargetRef.current.x,
          lambda,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          cameraGoalTargetRef.current.y,
          lambda,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          cameraGoalTargetRef.current.z,
          lambda,
          dt
        );

        if (
          camera.position.distanceTo(cameraGoalPosRef.current) < 0.08 &&
          controls.target.distanceTo(cameraGoalTargetRef.current) < 0.08
        ) {
          camera.position.copy(cameraGoalPosRef.current);
          controls.target.copy(cameraGoalTargetRef.current);
          cameraGoalPosRef.current = null;
          cameraGoalTargetRef.current = null;
        } else {
          needsMoreFrames = true;
        }
      }

      // Smooth Continuous 360° Architectural Presentation Rotation
      if (isAutoRotateRef.current) {
        controls.autoRotate = true;
        controls.autoRotateSpeed = 0.85;
        needsMoreFrames = true;
      } else {
        controls.autoRotate = false;
      }

      const dampedChanged = controls.update();
      if (!isSoftwareGl && (dampedChanged || isAutoRotateRef.current)) {
        needsMoreFrames = true;
      }

      renderer.render(scene, camera);
      updateOverlayRef.current();

      if (needsMoreFrames) {
        renderQueued = true;
        if (isSoftwareGl) {
          afterDraw(renderFrame);
        } else {
          isTimeout = false;
          animFrameId = requestAnimationFrame(renderFrame);
        }
      }
    };

    const requestRender = () => {
      if (renderQueued) return;
      renderQueued = true;
      prevTime = performance.now();
      isTimeout = false;
      animFrameId = requestAnimationFrame(renderFrame);
    };
    requestRenderRef.current = requestRender;

    const handleControlsStart = () => {
      cameraGoalPosRef.current = null;
      cameraGoalTargetRef.current = null;
      isAutoRotateRef.current = false;
      if (idleResumeTimerRef.current) {
        window.clearTimeout(idleResumeTimerRef.current);
        idleResumeTimerRef.current = null;
      }
      requestRender();
    };

    const handleControlsEnd = () => {
      if (idleResumeTimerRef.current) {
        window.clearTimeout(idleResumeTimerRef.current);
      }
      idleResumeTimerRef.current = window.setTimeout(() => {
        isAutoRotateRef.current = true;
        requestRender();
      }, 3200);
    };

    controls.addEventListener('start', handleControlsStart);
    controls.addEventListener('end', handleControlsEnd);
    controls.addEventListener('change', requestRender);

    requestRender();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(scene.children, true);
      let foundRoomId: string | null = null;
      for (const hit of hits) {
        let cur: THREE.Object3D | null = hit.object;
        while (cur) {
          if (cur.userData?.roomId) {
            foundRoomId = cur.userData.roomId;
            break;
          }
          cur = cur.parent;
        }
        if (foundRoomId) break;
      }
      setSelectedBimRoomId((prev) => (prev === foundRoomId ? null : foundRoomId));
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w < 10 || h < 10) return;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    return () => {
      if (isTimeout) clearTimeout(animFrameId);
      else cancelAnimationFrame(animFrameId);
      if (idleResumeTimerRef.current) {
        window.clearTimeout(idleResumeTimerRef.current);
      }
      resizeObserver.disconnect();
      controls.removeEventListener('start', handleControlsStart);
      controls.removeEventListener('end', handleControlsEnd);
      controls.removeEventListener('change', requestRender);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  // Build Photorealistic Open-Plan 3D BIM Cutaway Villa Matching `image_5631c624.png`
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    generatedTexturesRef.current.forEach((t) => t.dispose());
    generatedTexturesRef.current = [];
    const registerTex = <T extends THREE.Texture>(tex: T): T => {
      generatedTexturesRef.current.push(tex);
      return tex;
    };

    scene.background = registerTex(createSkyBackdropTexture(isNightMode));
    scene.fog = new THREE.FogExp2(
      isNightMode ? 0x152742 : 0xdbeaf6,
      isNightMode ? 0.002 : 0.0009
    );

    if (houseGroupRef.current) {
      scene.remove(houseGroupRef.current);
      houseGroupRef.current.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        if (mesh.material) {
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material.dispose();
        }
      });
    }

    scene.children
      .filter((c) => c instanceof THREE.Light || c.name === 'estate_ground')
      .forEach((o) => scene.remove(o));

    const plotW = project.plot.width;
    const plotL = project.plot.length;
    const {
      houseMinX,
      houseMaxX,
      houseMinZ,
      plinthMaxZ,
      spineZ,
      isMultiCutaway,
      transformedFloors
    } = cutawayLayout;
    const zSpan = Math.max(plotL, plinthMaxZ + 2);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const isSoftwareGl = isSoftwareGlRef.current;

    // 1. Crisp Morning/Midday Architectural Sunlight Casting Diagonal Shadows (Matches reference!)
    const hemiLight = new THREE.HemisphereLight(
      isNightMode ? 0x60a5fa : 0xffffff,
      isNightMode ? 0x14261c : 0x4b7d3b,
      isNightMode ? 0.6 : 1.05
    );
    scene.add(hemiLight);

    // Sun positioned from upper-left (`+X, +Y, -Z` in our camera basis) to cast crisp diagonal shadows across lawn & interiors!
    const sunLight = new THREE.DirectionalLight(
      isNightMode ? 0x93c5fd : 0xfff9ed,
      isNightMode ? 0.7 : 1.85
    );
    sunLight.position.set(plotW * 1.55 + 34, 88, -zSpan * 0.45 - 18);
    sunLight.target.position.set(plotW / 2, 3, zSpan / 2);
    scene.add(sunLight.target);
    sunLight.castShadow = renderer.shadowMap.enabled;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 360;
    const sBound = Math.max(plotW, zSpan) * 1.35 + 26;
    sunLight.shadow.camera.left = -sBound;
    sunLight.shadow.camera.right = sBound;
    sunLight.shadow.camera.top = sBound;
    sunLight.shadow.camera.bottom = -sBound;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimFillLight = new THREE.DirectionalLight(
      isNightMode ? 0x475569 : 0xe0f2fe,
      isNightMode ? 0.42 : 0.72
    );
    rimFillLight.position.set(-plotW * 1.25 - 24, 56, zSpan * 1.2 + 20);
    scene.add(rimFillLight);

    // 2. Vibrant Manicured Estate Turf
    const lawnTex = registerTex(
      createArchitecturalTexture('lawn', '#4d8e3c', '#3b732c', 38, 38, maxAniso)
    );
    const estateGround = new THREE.Mesh(
      new THREE.PlaneGeometry(680, 680),
      new THREE.MeshStandardMaterial({
        map: lawnTex,
        color: isNightMode ? 0x475569 : 0xffffff,
        roughness: 0.9,
        metalness: 0.0
      })
    );
    estateGround.name = 'estate_ground';
    estateGround.rotation.x = -Math.PI / 2;
    estateGround.position.set(plotW / 2, -0.02, zSpan / 2);
    estateGround.receiveShadow = renderer.shadowMap.enabled;
    scene.add(estateGround);

    const houseGroup = new THREE.Group();

    // Shared PBR Materials & Procedural Textures
    const stuccoTex = registerTex(
      createArchitecturalTexture('stucco', theme.wallHex, theme.wallAccentHex, 3, 2, maxAniso)
    );
    const interiorWallMat = new THREE.MeshStandardMaterial({
      map: stuccoTex,
      color: isNightMode ? 0xe2e8f0 : 0xffffff,
      roughness: 0.54,
      transparent: isBimStructuralXray,
      opacity: isBimStructuralXray ? 0.32 : 1.0,
      depthWrite: !isBimStructuralXray
    });

    const extCladTex = registerTex(
      createArchitecturalTexture(
        'wood_planks',
        theme.extCladBaseHex,
        theme.extCladDarkHex,
        3,
        3,
        maxAniso
      )
    );
    const extCladMat = new THREE.MeshStandardMaterial({
      map: extCladTex,
      roughness: 0.42,
      transparent: isBimStructuralXray,
      opacity: isBimStructuralXray ? 0.35 : 1.0,
      depthWrite: !isBimStructuralXray
    });

    const wallCapMat = new THREE.MeshStandardMaterial({
      color: theme.wallCapColor,
      roughness: 0.34,
      metalness: 0.28
    });

    const slatWallTex = registerTex(
      createArchitecturalTexture(
        'wood_slats',
        theme.extCladBaseHex,
        theme.extCladDarkHex,
        2,
        1,
        maxAniso
      )
    );

    const deckTex = registerTex(
      createArchitecturalTexture(
        'deck_planks',
        theme.deckBaseHex,
        theme.deckGrooveHex,
        6,
        6,
        maxAniso
      )
    );
    const deckMat = new THREE.MeshStandardMaterial({
      map: deckTex,
      roughness: 0.46
    });

    const flagstoneTex = registerTex(
      createArchitecturalTexture('flagstone_irregular', '#d6d0c2', '#b8b0a0', 2, 2, maxAniso)
    );
    const flagstoneMat = new THREE.MeshStandardMaterial({
      map: flagstoneTex,
      roughness: 0.72
    });

    const gravelTex = registerTex(
      createArchitecturalTexture('gravel', '#9ca3af', '#cbd5e1', 8, 8, maxAniso)
    );
    const gravelMat = new THREE.MeshStandardMaterial({
      map: gravelTex,
      roughness: 0.88
    });

    const artSharedTex = registerTex(
      createArchitecturalTexture('art_landscape', '#f5f2eb', '#8b6e53', 1, 1, maxAniso)
    );

    const marbleSharedTex = registerTex(
      createArchitecturalTexture('marble', theme.marbleBase, theme.marbleVein, 2, 2, maxAniso)
    );
    const marbleWallMat = new THREE.MeshStandardMaterial({
      map: marbleSharedTex,
      roughness: 0.18,
      metalness: 0.04,
      transparent: isBimStructuralXray,
      opacity: isBimStructuralXray ? 0.35 : 1.0,
      depthWrite: !isBimStructuralXray
    });

    const mullionMat = new THREE.MeshStandardMaterial({
      color: theme.mullionColor,
      metalness: theme.mullionMetalness,
      roughness: 0.26
    });

    const concretePlinthMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.72
    });

    const curtainGlassMat = new THREE.MeshPhysicalMaterial({
      color: isNightMode ? 0xfef3c7 : 0xdff2fe,
      transparent: true,
      opacity: isNightMode ? 0.3 : 0.16,
      roughness: 0.04,
      metalness: 0.08,
      clearcoat: 1.0,
      envMapIntensity: 1.5,
      depthWrite: false
    });

    const balconyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff2fe,
      transparent: true,
      opacity: 0.32,
      roughness: 0.05,
      metalness: 0.1,
      clearcoat: 1.0,
      depthWrite: false
    });

    const doorWoodMat = new THREE.MeshStandardMaterial({
      map: extCladTex,
      roughness: 0.36
    });

    const floorMatCache = new Map<string, THREE.MeshStandardMaterial>();
    const getRoomFloorMat = (category: string, rW: number, rH: number) => {
      const cacheKey = `${category}-${Math.round(rW / 3)}-${Math.round(rH / 3)}`;
      if (floorMatCache.has(cacheKey)) return floorMatCache.get(cacheKey)!;

      let kind: 'wood_planks' | 'marble' | 'terracotta' | 'deck_planks' | 'flagstone_irregular' =
        'wood_planks';
      let base = theme.woodFloorBase;
      let accent = theme.woodFloorGrain;
      let rough = 0.3;

      if (category === 'bathroom' || category === 'common_toilet' || category === 'utility') {
        kind = 'marble';
        base = theme.marbleBase;
        accent = theme.marbleVein;
        rough = 0.18;
      } else if (category === 'pooja') {
        kind = 'marble';
        base = '#fffdf7';
        accent = '#d4af37';
        rough = 0.16;
      } else if (category === 'balcony' || category === 'garden') {
        kind = 'deck_planks';
        base = theme.deckBaseHex;
        accent = theme.deckGrooveHex;
        rough = 0.45;
      } else if (category === 'car_porch') {
        kind = 'flagstone_irregular';
        base = '#d6d0c2';
        accent = '#b8b0a0';
        rough = 0.68;
      } else if (OPEN_PLAN_CATEGORIES.has(category) && theme.livingFloor !== 'wood') {
        kind = theme.livingFloor === 'marble' ? 'marble' : 'terracotta';
        base = theme.livingFloor === 'marble' ? theme.marbleBase : '#d28254';
        accent = theme.livingFloor === 'marble' ? theme.marbleVein : '#efb88b';
        rough = theme.livingFloor === 'marble' ? 0.16 : 0.38;
      }

      const tex = registerTex(
        createArchitecturalTexture(
          kind,
          base,
          accent,
          Math.max(1, rW / 4.0),
          Math.max(1, rH / 4.0),
          maxAniso
        )
      );
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: isNightMode ? 0xe2e8f0 : 0xffffff,
        roughness: rough,
        metalness: kind === 'marble' ? 0.06 : 0.02
      });
      floorMatCache.set(cacheKey, mat);
      return mat;
    };

    // 3. Estate Perimeter Hedges, Trees, Wrap-Around Walnut Decks, Gravel Trim & Irregular Flagstones
    const estateMargin = 10.5;
    const estMinX = -estateMargin;
    const estMaxX = plotW + estateMargin;
    const estMinZ = -estateMargin;
    const estMaxZ = zSpan + estateMargin;

    const gfRooms = transformedFloors[0]?.rooms || [];
    const entryRoom =
      gfRooms.find((r) => r.category === 'foyer' && Math.abs(r.y - houseMinZ) < 2.5) ||
      gfRooms.find((r) => r.category === 'dining' && Math.abs(r.y - houseMinZ) < 2.5) ||
      gfRooms.find((r) => r.category === 'living' && Math.abs(r.y - houseMinZ) < 2.5) ||
      gfRooms[0];
    const entryX = entryRoom
      ? entryRoom.x + entryRoom.width / 2
      : (houseMinX + houseMaxX) * 0.56;

    // Trimmed Green Perimeter Boxwood Hedges (Rear + Sides, leaving Front Lawn open like reference!)
    const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x356b2a, roughness: 0.88 });
    const hedgeH = 3.2;
    const hedgeT = 1.65;
    const rearHedge = new THREE.Mesh(
      new THREE.BoxGeometry(estMaxX - estMinX, hedgeH, hedgeT),
      hedgeMat
    );
    rearHedge.position.set(plotW / 2, hedgeH / 2, estMaxZ);
    rearHedge.castShadow = renderer.shadowMap.enabled;
    houseGroup.add(rearHedge);

    const leftHedge = new THREE.Mesh(
      new THREE.BoxGeometry(hedgeT, hedgeH, estMaxZ - estMinZ * 0.35),
      hedgeMat
    );
    leftHedge.position.set(estMinX, hedgeH / 2, (estMinZ * 0.35 + estMaxZ) / 2);
    leftHedge.castShadow = renderer.shadowMap.enabled;
    houseGroup.add(leftHedge);

    const rightHedge = new THREE.Mesh(
      new THREE.BoxGeometry(hedgeT, hedgeH, estMaxZ - estMinZ * 0.35),
      hedgeMat
    );
    rightHedge.position.set(estMaxX, hedgeH / 2, (estMinZ * 0.35 + estMaxZ) / 2);
    rightHedge.castShadow = renderer.shadowMap.enabled;
    houseGroup.add(rightHedge);

    // Multi-Part Deciduous Landscape Trees & Flowering Border Shrubs
    const treePlacements: Array<[number, number, number, number]> = [
      [estMaxX - 2.6, estMaxZ - 3.2, 1.25, 0],
      [estMaxX - 3.8, zSpan * 0.35, 1.15, 1],
      [estMinX + 2.8, estMaxZ - 3.4, 1.22, 2],
      [estMinX + 3.0, estMinZ + 1.5, 0.92, 3]
    ];
    treePlacements.forEach(([tx, tz, sc, sd]) => {
      const tree = buildLandscapeTree(sc, sd);
      tree.position.set(tx, 0, tz);
      houseGroup.add(tree);
    });

    const gardenBeds: Array<[number, number, number]> = [
      [entryX - 3.9, houseMinZ - 1.5, 0.92],
      [entryX + 4.1, houseMinZ - 1.5, 0.92],
      [houseMaxX + 2.2, houseMinZ - 0.6, 0.95],
      [estMinX + 2.6, zSpan * 0.62, 1.05],
      [estMaxX - 2.6, zSpan * 0.68, 1.0]
    ];
    gardenBeds.forEach(([gx, gz, gr], idx) => {
      const bed = buildGardenBedCluster(gr, idx);
      bed.position.set(gx, 0, gz);
      houseGroup.add(bed);
    });

    // Unified Architectural Concrete Plinth + Dark Walnut Skirt + Crushed Gravel French Drain
    const hSpanX = houseMaxX - houseMinX;
    const hSpanZ = plinthMaxZ - houseMinZ;
    const hCenterX = (houseMinX + houseMaxX) / 2;
    const hCenterZ = (houseMinZ + plinthMaxZ) / 2;

    const gravelBorder = new THREE.Mesh(
      new THREE.BoxGeometry(hSpanX + 2.4, 0.06, hSpanZ + 2.4),
      gravelMat
    );
    gravelBorder.position.set(hCenterX, 0.03, hCenterZ);
    gravelBorder.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(gravelBorder);

    const concretePlinth = new THREE.Mesh(
      new THREE.BoxGeometry(hSpanX + 0.85, 0.56, hSpanZ + 0.85),
      concretePlinthMat
    );
    concretePlinth.position.set(hCenterX, 0.28, hCenterZ);
    concretePlinth.castShadow = renderer.shadowMap.enabled;
    concretePlinth.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(concretePlinth);

    const walnutPlinthSkirt = new THREE.Mesh(
      new THREE.BoxGeometry(hSpanX + 0.95, 0.42, hSpanZ + 0.95),
      extCladMat
    );
    walnutPlinthSkirt.position.set(hCenterX, 0.74, hCenterZ);
    walnutPlinthSkirt.castShadow = renderer.shadowMap.enabled;
    houseGroup.add(walnutPlinthSkirt);

    // 2-Tier Cast-Concrete Entrance Landing & Steps + Irregular Polygonal Flagstone Garden Path
    const stepConcreteMat = new THREE.MeshStandardMaterial({
      color: 0xd5d2ca,
      roughness: 0.64
    });
    const upperStep = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.78, 2.35), stepConcreteMat);
    upperStep.position.set(entryX, 0.39, houseMinZ - 1.15);
    upperStep.castShadow = renderer.shadowMap.enabled;
    upperStep.receiveShadow = renderer.shadowMap.enabled;
    const lowerStep = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.42, 3.15), stepConcreteMat);
    lowerStep.position.set(entryX, 0.21, houseMinZ - 1.65);
    lowerStep.castShadow = renderer.shadowMap.enabled;
    lowerStep.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(upperStep, lowerStep);

    const walkStartZ = estMinZ + 0.5;
    const walkEndZ = houseMinZ - 3.0;
    if (walkEndZ > walkStartZ + 0.8) {
      const walkLen = walkEndZ - walkStartZ;
      const frontFlagstones = new THREE.Mesh(
        new THREE.BoxGeometry(4.8, 0.07, walkLen),
        flagstoneMat
      );
      frontFlagstones.position.set(entryX + 0.35, 0.035, walkStartZ + walkLen / 2);
      frontFlagstones.rotation.y = 0.08;
      frontFlagstones.receiveShadow = renderer.shadowMap.enabled;
      houseGroup.add(frontFlagstones);
    }

    // Wrap-Around Grooved Walnut Timber Decks (Both Sides!) + Outdoor Patio Lounge Furniture
    const outdoorCushionMat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.78 });
    const outdoorWickerMat = new THREE.MeshStandardMaterial({ color: 0x5c5349, roughness: 0.82 });

    // Side 1 (`+X`, appears on Left of Isometric View): Grooved Timber Deck + Limestone Patio Pad + 3 Chairs + Round Table
    const leftScreenDeckW = 4.5;
    const leftScreenDeckL = Math.max(12, hSpanZ * 0.56);
    const leftScreenDeck = new THREE.Mesh(
      new THREE.BoxGeometry(leftScreenDeckW, 0.46, leftScreenDeckL),
      deckMat
    );
    leftScreenDeck.position.set(
      houseMaxX + leftScreenDeckW / 2 + 0.15,
      0.23,
      houseMinZ + leftScreenDeckL / 2
    );
    leftScreenDeck.castShadow = renderer.shadowMap.enabled;
    leftScreenDeck.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(leftScreenDeck);

    const patioPad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 7.6), stepConcreteMat);
    patioPad.position.set(
      houseMaxX + leftScreenDeckW + 2.4,
      0.06,
      houseMinZ + leftScreenDeckL * 0.45
    );
    patioPad.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(patioPad);

    const patioRoundTable = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.14, 18),
      mullionMat
    );
    patioRoundTable.position.set(
      houseMaxX + leftScreenDeckW + 2.1,
      1.08,
      houseMinZ + leftScreenDeckL * 0.45
    );
    const patioTablePed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.52, 1.0, 10),
      mullionMat
    );
    patioTablePed.position.set(
      houseMaxX + leftScreenDeckW + 2.1,
      0.55,
      houseMinZ + leftScreenDeckL * 0.45
    );
    houseGroup.add(patioRoundTable, patioTablePed);

    [
      [1.8, -1.9, -0.5],
      [2.1, 1.85, -2.5],
      [3.9, 0.0, -1.57]
    ].forEach(([ox, oz, rot]) => {
      const chair = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.72, 1.65), outdoorWickerMat);
      base.position.y = 0.42;
      const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.5), outdoorCushionMat);
      seat.position.y = 0.92;
      const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.05, 0.28), outdoorWickerMat);
      back.position.set(0, 1.25, -0.68);
      chair.add(base, seat, back);
      chair.position.set(
        houseMaxX + leftScreenDeckW + ox * 0.85,
        0.06,
        houseMinZ + leftScreenDeckL * 0.45 + oz
      );
      chair.rotation.y = rot;
      chair.castShadow = true;
      houseGroup.add(chair);
    });

    // Side 2 (`-X`, appears on Bottom-Right of Isometric View under Cantilevered Balcony): Timber Deck + Loveseat + Flagstone Spur
    const rightScreenDeckW = 4.6;
    const rightScreenDeckL = Math.max(14, hSpanZ * 0.88);
    const rightScreenDeck = new THREE.Mesh(
      new THREE.BoxGeometry(rightScreenDeckW, 0.46, rightScreenDeckL),
      deckMat
    );
    rightScreenDeck.position.set(
      houseMinX - rightScreenDeckW / 2 - 0.15,
      0.23,
      houseMinZ + rightScreenDeckL / 2 + 0.5
    );
    rightScreenDeck.castShadow = renderer.shadowMap.enabled;
    rightScreenDeck.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(rightScreenDeck);

    // Outdoor Woven Loveseat with Crisp Off-White Cushions on Right Deck
    const loveseat = new THREE.Group();
    const lsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.76, 4.1), outdoorWickerMat);
    lsFrame.position.y = 0.38;
    const lsPad = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.3, 3.85), outdoorCushionMat);
    lsPad.position.y = 0.9;
    const lsBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.25, 4.1), outdoorWickerMat);
    lsBack.position.set(-0.79, 1.12, 0);
    loveseat.add(lsFrame, lsPad, lsBack);
    loveseat.position.set(houseMinX - rightScreenDeckW * 0.54, 0.46, houseMinZ + 4.4);
    loveseat.rotation.y = Math.PI;
    loveseat.castShadow = true;
    houseGroup.add(loveseat);

    const sideStoneSpur = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.07, 3.6), flagstoneMat);
    sideStoneSpur.position.set(
      houseMinX - rightScreenDeckW - 2.6,
      0.035,
      houseMinZ + rightScreenDeckL * 0.66
    );
    sideStoneSpur.receiveShadow = renderer.shadowMap.enabled;
    houseGroup.add(sideStoneSpur);

    // 4. Build Every Visible Storey with Open-Plan Great Room Logic & Shared-Wall Deduplication
    const storeyPitch = 9.5;

    transformedFloors.forEach(({ floor, visIdx, rooms }) => {
      const yBase = 0.96 + visIdx * storeyPitch;
      const fullStoreyH = 8.9;
      const wallThick = Math.max(0.54, (floor.wallThickness || 0.72) * 0.82);

      const nonBalconyRooms = rooms.filter((r) => r.category !== 'balcony');
      const boundSource = nonBalconyRooms.length > 0 ? nonBalconyRooms : rooms;

      let minRX = Infinity;
      let minRZ = Infinity;
      let maxRX = -Infinity;
      let maxRZ = -Infinity;
      boundSource.forEach((r) => {
        minRX = Math.min(minRX, r.x);
        minRZ = Math.min(minRZ, r.y);
        maxRX = Math.max(maxRX, r.x + r.width);
        maxRZ = Math.max(maxRZ, r.y + r.height);
      });
      if (!Number.isFinite(minRX)) return;

      const fSpanX = maxRX - minRX;
      const fSpanZ = maxRZ - minRZ;
      const fCenterX = (minRX + maxRX) / 2;
      const fCenterZ = (minRZ + maxRZ) / 2;

      if (visIdx >= 1) {
        // Elevated Upper Floor Structural Slab + Matte-Black Rim + Warm Walnut Fascia
        const interSlab = new THREE.Mesh(
          new THREE.BoxGeometry(fSpanX + 0.9, 0.56, fSpanZ + 0.9),
          mullionMat
        );
        interSlab.position.set(fCenterX, yBase - 0.28, fCenterZ);
        interSlab.castShadow = renderer.shadowMap.enabled;
        interSlab.receiveShadow = renderer.shadowMap.enabled;
        houseGroup.add(interSlab);

        const woodFascia = new THREE.Mesh(
          new THREE.BoxGeometry(fSpanX + 0.98, 0.24, fSpanZ + 0.98),
          extCladMat
        );
        woodFascia.position.set(fCenterX, yBase - 0.14, fCenterZ);
        houseGroup.add(woodFascia);

        // Central Connecting Floating Oak-and-Glass Atrium Staircase if Ground Floor had no separate stair room
        const hasDedicatedStair = gfRooms.some((r) => r.category === 'staircase');
        if (!hasDedicatedStair && visIdx === 1) {
          houseGroup.add(
            buildFloatingGlassStaircase(
              fCenterX,
              minRZ - 5.6,
              minRZ + 1.2,
              1.1,
              yBase + 0.12,
              theme,
              isSoftwareGl
            )
          );
        }
      }

      // Add Signature Double Black-Framed Clear Glass Entrance Doors on Ground Floor Front Facade!
      if (visIdx === 0) {
        const doorPortalW = 4.6;
        const doorPortalH = 8.4;
        const portalGroup = new THREE.Group();

        const outerFrameTop = new THREE.Mesh(
          new THREE.BoxGeometry(doorPortalW + 0.5, 0.34, 0.48),
          mullionMat
        );
        outerFrameTop.position.set(entryX, yBase + doorPortalH + 0.12, minRZ);
        portalGroup.add(outerFrameTop);

        [-doorPortalW / 2 - 0.16, 0, doorPortalW / 2 + 0.16].forEach((px, idx) => {
          const jamb = new THREE.Mesh(
            new THREE.BoxGeometry(idx === 1 ? 0.16 : 0.32, doorPortalH + 0.2, 0.46),
            mullionMat
          );
          jamb.position.set(entryX + px, yBase + doorPortalH / 2, minRZ);
          jamb.castShadow = renderer.shadowMap.enabled;
          portalGroup.add(jamb);
        });

        [-doorPortalW * 0.25, doorPortalW * 0.25].forEach((gx, idx) => {
          const leafGlass = new THREE.Mesh(
            new THREE.BoxGeometry(doorPortalW * 0.46, doorPortalH - 0.3, 0.1),
            curtainGlassMat
          );
          leafGlass.position.set(entryX + gx, yBase + doorPortalH / 2, minRZ);
          const pullBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.08, 1.5, 0.22),
            mullionMat
          );
          pullBar.position.set(
            entryX + (idx === 0 ? -0.22 : 0.22),
            yBase + 3.8,
            minRZ
          );
          portalGroup.add(leafGlass, pullBar);
        });

        houseGroup.add(portalGroup);

        // Foreground TV Console + Widescreen TV + Indoor Potted Plant at Front-Right Open Lounge Corner
        const tvCornerX = minRX + Math.min(5.2, fSpanX * 0.22);
        const tvConsole = new THREE.Mesh(
          new THREE.BoxGeometry(4.2, 1.05, 1.15),
          new THREE.MeshStandardMaterial({ color: theme.cabinetColor, roughness: 0.38 })
        );
        tvConsole.position.set(tvCornerX, yBase + 0.65, minRZ + 1.15);
        tvConsole.castShadow = true;
        const tvPanel = new THREE.Mesh(
          new THREE.BoxGeometry(3.4, 2.0, 0.12),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.15 })
        );
        tvPanel.position.set(tvCornerX, yBase + 2.25, minRZ + 1.1);
        const cornerPlant = buildIndoorPottedPlant(yBase + 0.14, 0.96, true);
        cornerPlant.position.set(minRX + 1.35, 0, minRZ + 1.35);
        houseGroup.add(tvConsole, tvPanel, cornerPlant);
      }

      // Deduplicate Shared Interior Edges so Adjacent Rooms Never Build Double-Thick Walls
      const builtInteriorEdges = new Set<string>();

      rooms.forEach((room) => {
        const rGroup = new THREE.Group();
        rGroup.userData = { roomId: room.id, room, floorNumber: floor.floorNumber };

        const rFloorMat = getRoomFloorMat(room.category, room.width, room.height);
        const floorPlate = new THREE.Mesh(
          new THREE.BoxGeometry(
            Math.max(0.5, room.width + 0.02),
            0.14,
            Math.max(0.5, room.height + 0.02)
          ),
          rFloorMat
        );
        floorPlate.position.set(room.x + room.width / 2, yBase + 0.07, room.y + room.height / 2);
        floorPlate.receiveShadow = renderer.shadowMap.enabled;
        floorPlate.userData = { roomId: room.id, room, floorNumber: floor.floorNumber };
        rGroup.add(floorPlate);

        // BIM Element Selection Highlight Wireframe Box
        if (selectedBimRoomId === room.id) {
          const selBimBorder = new THREE.Mesh(
            new THREE.BoxGeometry(room.width + 0.35, 0.28, room.height + 0.35),
            new THREE.MeshBasicMaterial({
              color: 0x10b981,
              wireframe: true
            })
          );
          selBimBorder.position.set(room.x + room.width / 2, yBase + 0.14, room.y + room.height / 2);
          rGroup.add(selBimBorder);
        }

        const isBalconyOrGarden = room.category === 'balcony' || room.category === 'garden';
        const isCarPorch = room.category === 'car_porch';
        const isBathroom = room.category === 'bathroom' || room.category === 'common_toilet';

        if (isBalconyOrGarden) {
          // Cantilevered Grooved-Walnut Balcony Slab + 2 Support Columns to Deck Below + Glass Balustrade
          if (visIdx >= 1) {
            const balcSlab = new THREE.Mesh(
              new THREE.BoxGeometry(room.width + 0.3, 0.48, room.height + 0.3),
              extCladMat
            );
            balcSlab.position.set(
              room.x + room.width / 2,
              yBase - 0.2,
              room.y + room.height / 2
            );
            balcSlab.castShadow = renderer.shadowMap.enabled;
            rGroup.add(balcSlab);

            const colH = yBase - 0.44;
            const outerX =
              room.x < minRX ? room.x + 0.35 : room.x + room.width - 0.35;
            [room.y + 0.45, room.y + room.height - 0.45].forEach((czCol) => {
              const supportCol = new THREE.Mesh(
                new THREE.BoxGeometry(0.46, colH, 0.46),
                extCladMat
              );
              supportCol.position.set(outerX, colH / 2 + 0.22, czCol);
              supportCol.castShadow = renderer.shadowMap.enabled;
              rGroup.add(supportCol);
            });
          }

          const railH = 3.35;
          const addGlassBalustrade = (
            isH: boolean,
            fixedCoord: number,
            startCoord: number,
            len: number
          ) => {
            const topBar = new THREE.Mesh(
              isH
                ? new THREE.BoxGeometry(len, 0.12, 0.15)
                : new THREE.BoxGeometry(0.15, 0.12, len),
              mullionMat
            );
            if (isH) topBar.position.set(startCoord + len / 2, yBase + railH, fixedCoord);
            else topBar.position.set(fixedCoord, yBase + railH, startCoord + len / 2);
            rGroup.add(topBar);

            const glassPane = new THREE.Mesh(
              isH
                ? new THREE.BoxGeometry(Math.max(0.4, len - 0.16), railH - 0.26, 0.08)
                : new THREE.BoxGeometry(0.08, railH - 0.26, Math.max(0.4, len - 0.16)),
              balconyGlassMat
            );
            glassPane.renderOrder = 5;
            if (isH) glassPane.position.set(startCoord + len / 2, yBase + railH * 0.48, fixedCoord);
            else glassPane.position.set(fixedCoord, yBase + railH * 0.48, startCoord + len / 2);
            rGroup.add(glassPane);

            const posts = Math.max(2, Math.ceil(len / 4.2));
            for (let p = 0; p <= posts; p++) {
              const off = (p / posts) * len;
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.13, railH, 0.13), mullionMat);
              if (isH) post.position.set(startCoord + off, yBase + railH / 2, fixedCoord);
              else post.position.set(fixedCoord, yBase + railH / 2, startCoord + off);
              rGroup.add(post);
            }
          };

          addGlassBalustrade(true, room.y, room.x, room.width);
          addGlassBalustrade(true, room.y + room.height, room.x, room.width);
          if (room.x < minRX) addGlassBalustrade(false, room.x, room.y, room.height);
          if (room.x + room.width > maxRX) {
            addGlassBalustrade(false, room.x + room.width, room.y, room.height);
          }
        } else if (isCarPorch) {
          const colSize = 0.52;
          [
            [room.x + colSize / 2, room.y + colSize / 2],
            [room.x + room.width - colSize / 2, room.y + colSize / 2],
            [room.x + colSize / 2, room.y + room.height - colSize / 2],
            [room.x + room.width - colSize / 2, room.y + room.height - colSize / 2]
          ].forEach(([px, pz]) => {
            const col = new THREE.Mesh(
              new THREE.BoxGeometry(colSize, fullStoreyH, colSize),
              mullionMat
            );
            col.position.set(px, yBase + fullStoreyH / 2, pz);
            col.castShadow = renderer.shadowMap.enabled;
            rGroup.add(col);
          });
        } else {
          const activeWallMat = isBathroom ? marbleWallMat : interiorWallMat;

          const buildCutawayWall = (side: 'N' | 'S' | 'E' | 'W') => {
            const isH = side === 'N' || side === 'S';
            const totalLen = isH ? room.width : room.height;
            const wallFixed =
              side === 'N'
                ? room.y
                : side === 'S'
                  ? room.y + room.height
                  : side === 'W'
                    ? room.x
                    : room.x + room.width;

            const isFrontExt = side === 'N' && Math.abs(room.y - minRZ) < 0.7;
            const isRearExt = side === 'S' && Math.abs(room.y + room.height - maxRZ) < 0.7;
            const isLeftExt = side === 'W' && Math.abs(room.x - minRX) < 0.7;
            const isRightExt = side === 'E' && Math.abs(room.x + room.width - maxRX) < 0.7;
            const isExterior = isFrontExt || isRearExt || isLeftExt || isRightExt;

            // Check neighbor along this edge for Open-Plan Great Room continuity & shared-wall deduplication!
            if (!isExterior) {
              const span0 = isH ? room.x : room.y;
              const span1 = span0 + totalLen;
              const neighbors = rooms.filter((other) => {
                if (other.id === room.id || other.category === 'balcony') return false;
                if (isH) {
                  const otherEdge = side === 'N' ? other.y + other.height : other.y;
                  return (
                    Math.abs(otherEdge - wallFixed) < 0.85 &&
                    intervalsOverlapLen(span0, span1, other.x, other.x + other.width) > 1.2
                  );
                } else {
                  const otherEdge = side === 'W' ? other.x + other.width : other.x;
                  return (
                    Math.abs(otherEdge - wallFixed) < 0.85 &&
                    intervalsOverlapLen(span0, span1, other.y, other.y + other.height) > 1.2
                  );
                }
              });

              // OPEN-CONCEPT GREAT ROOM: Zero interior walls between Living, Dining, Foyer, Kitchen & Staircase!
              if (
                OPEN_PLAN_CATEGORIES.has(room.category) &&
                neighbors.length > 0 &&
                neighbors.every((nb) => OPEN_PLAN_CATEGORIES.has(nb.category))
              ) {
                return;
              }

              // Also omit front cutaway wall (`side === 'N'`) of Kitchen/Dining/Living if facing open Great Room!
              if (side === 'N' && OPEN_PLAN_CATEGORIES.has(room.category)) {
                return;
              }

              // Deduplicate shared interior partition walls so we never render thick double walls
              const edgeKey = `${isH ? 'H' : 'V'}:${Math.round(wallFixed * 2)}:${Math.round(span0)}:${Math.round(span1)}`;
              if (builtInteriorEdges.has(edgeKey)) {
                return;
              }
              builtInteriorEdges.add(edgeKey);
            }

            // Upper-Floor Front Cutaway Edge (`visIdx >= 1 && isFrontExt`):
            // Open cutaway view with low sleek glass/parapet lip so Upper Bedrooms & Marble Bath are 100% visible!
            if (visIdx >= 1 && isFrontExt) {
              const lipH = isBathroom ? 1.85 : 0.42;
              const lipMat = isBathroom ? interiorWallMat : extCladMat;
              const lip = new THREE.Mesh(
                new THREE.BoxGeometry(totalLen, lipH, wallThick * 0.85),
                lipMat
              );
              lip.position.set(room.x + totalLen / 2, yBase + lipH / 2, wallFixed);
              rGroup.add(lip);

              const lipCap = new THREE.Mesh(
                new THREE.BoxGeometry(totalLen + 0.2, 0.14, wallThick * 0.95),
                wallCapMat
              );
              lipCap.position.set(room.x + totalLen / 2, yBase + lipH + 0.07, wallFixed);
              rGroup.add(lipCap);
              return;
            }

            // Ground-Floor Open Architectural Portal & Clear Glass Curtain Walls (Matches reference!)
            const adjacentBalcony =
              visIdx >= 1 &&
              rooms.some(
                (b) =>
                  b.category === 'balcony' &&
                  ((isLeftExt && Math.abs(b.x + b.width - room.x) < 1.0) ||
                    (isRightExt && Math.abs(b.x - (room.x + room.width)) < 1.0))
              );

            const isOpenPortalCurtainWall =
              (visIdx === 0 &&
                (isFrontExt || isLeftExt || isRightExt) &&
                (OPEN_PLAN_CATEGORIES.has(room.category) ||
                  (isFrontExt && room.y < spineZ))) ||
              adjacentBalcony ||
              (visIdx >= 1 &&
                (isLeftExt || isRightExt) &&
                ['master_bedroom', 'bedroom', 'guest_room'].includes(room.category));

            if (isOpenPortalCurtainWall && totalLen >= 3.2) {
              const portalH = fullStoreyH;
              // Top Dark-Walnut + Matte-Black Architectural Portal Beam
              const walnutHeader = new THREE.Mesh(
                isH
                  ? new THREE.BoxGeometry(totalLen + wallThick, 0.46, 0.48)
                  : new THREE.BoxGeometry(0.48, 0.46, totalLen + wallThick),
                extCladMat
              );
              const blackCap = new THREE.Mesh(
                isH
                  ? new THREE.BoxGeometry(totalLen + wallThick, 0.14, 0.52)
                  : new THREE.BoxGeometry(0.52, 0.14, totalLen + wallThick),
                wallCapMat
              );
              if (isH) {
                walnutHeader.position.set(room.x + totalLen / 2, yBase + portalH - 0.23, wallFixed);
                blackCap.position.set(room.x + totalLen / 2, yBase + portalH + 0.07, wallFixed);
              } else {
                walnutHeader.position.set(wallFixed, yBase + portalH - 0.23, room.y + totalLen / 2);
                blackCap.position.set(wallFixed, yBase + portalH + 0.07, room.y + totalLen / 2);
              }
              walnutHeader.castShadow = renderer.shadowMap.enabled;
              rGroup.add(walnutHeader, blackCap);

              // Low Walnut Sill Parapet on Front Facade (leaving gap around Double Glass Entrance Doors)
              const hasSill = visIdx === 0 && isFrontExt;
              const sillH = hasSill ? 1.05 : 0.14;
              if (hasSill) {
                const segLeftEnd = Math.min(totalLen, Math.max(0, entryX - 2.5 - room.x));
                const segRightStart = Math.max(0, Math.min(totalLen, entryX + 2.5 - room.x));
                if (segLeftEnd > 0.6) {
                  const sillL = new THREE.Mesh(
                    new THREE.BoxGeometry(segLeftEnd, sillH, 0.44),
                    extCladMat
                  );
                  sillL.position.set(room.x + segLeftEnd / 2, yBase + sillH / 2, wallFixed);
                  const sillCapL = new THREE.Mesh(
                    new THREE.BoxGeometry(segLeftEnd, 0.1, 0.48),
                    wallCapMat
                  );
                  sillCapL.position.set(room.x + segLeftEnd / 2, yBase + sillH + 0.05, wallFixed);
                  rGroup.add(sillL, sillCapL);
                }
                if (totalLen - segRightStart > 0.6) {
                  const wR = totalLen - segRightStart;
                  const sillR = new THREE.Mesh(
                    new THREE.BoxGeometry(wR, sillH, 0.44),
                    extCladMat
                  );
                  sillR.position.set(room.x + segRightStart + wR / 2, yBase + sillH / 2, wallFixed);
                  const sillCapR = new THREE.Mesh(
                    new THREE.BoxGeometry(wR, 0.1, 0.48),
                    wallCapMat
                  );
                  sillCapR.position.set(
                    room.x + segRightStart + wR / 2,
                    yBase + sillH + 0.05,
                    wallFixed
                  );
                  rGroup.add(sillR, sillCapR);
                }
              }

              // Crystal-Clear Floor-to-Ceiling Sliding Glass Sheet
              const glassH = portalH - sillH - 0.46;
              const glassSheet = new THREE.Mesh(
                isH
                  ? new THREE.BoxGeometry(Math.max(0.5, totalLen - 0.3), glassH, 0.08)
                  : new THREE.BoxGeometry(0.08, glassH, Math.max(0.5, totalLen - 0.3)),
                curtainGlassMat
              );
              glassSheet.renderOrder = 3;
              if (isH) {
                glassSheet.position.set(
                  room.x + totalLen / 2,
                  yBase + sillH + glassH / 2,
                  wallFixed
                );
              } else {
                glassSheet.position.set(
                  wallFixed,
                  yBase + sillH + glassH / 2,
                  room.y + totalLen / 2
                );
              }
              rGroup.add(glassSheet);

              // Corner Walnut Posts + Slim Matte-Black Sliding Glass Mullions
              const bays = Math.max(2, Math.min(4, Math.round(totalLen / 4.8)));
              for (let b = 0; b <= bays; b++) {
                const off = (b / bays) * totalLen;
                if (
                  isH &&
                  visIdx === 0 &&
                  isFrontExt &&
                  Math.abs(room.x + off - entryX) < 2.35
                ) {
                  continue;
                }
                const isCorner = b === 0 || b === bays;
                const postThick = isCorner ? 0.42 : 0.14;
                const vPost = new THREE.Mesh(
                  isH
                    ? new THREE.BoxGeometry(postThick, portalH, isCorner ? 0.46 : 0.24)
                    : new THREE.BoxGeometry(isCorner ? 0.46 : 0.24, portalH, postThick),
                  isCorner ? extCladMat : mullionMat
                );
                if (isH) vPost.position.set(room.x + off, yBase + portalH / 2, wallFixed);
                else vPost.position.set(wallFixed, yBase + portalH / 2, room.y + off);
                vPost.castShadow = renderer.shadowMap.enabled;
                rGroup.add(vPost);
              }
              return;
            }

            const sideWallH = isExterior ? fullStoreyH : 8.2;
            const wallKey: 'top' | 'bottom' | 'left' | 'right' =
              side === 'N' ? 'top' : side === 'S' ? 'bottom' : side === 'W' ? 'left' : 'right';
            const doorOnWall = room.doors.find((d) => d.wall === wallKey);
            const winOnWall = room.windows.find((w) => w.wall === wallKey);

            const addSolidSegment = (
              segStart: number,
              segEnd: number,
              yBot: number,
              yTop: number
            ) => {
              const segLen = segEnd - segStart;
              const segH = yTop - yBot;
              if (segLen <= 0.08 || segH <= 0.08) return;

              const mid = (segStart + segEnd) / 2;
              if (isExterior) {
                // Two-layer wall: Gallery-White/Marble interior + Rich Walnut Timber exterior cladding!
                const halfT = wallThick * 0.5;
                const outSign = side === 'N' || side === 'W' ? -1 : 1;

                const innerMesh = new THREE.Mesh(
                  isH
                    ? new THREE.BoxGeometry(segLen, segH, halfT)
                    : new THREE.BoxGeometry(halfT, segH, segLen),
                  activeWallMat
                );
                const outerMesh = new THREE.Mesh(
                  isH
                    ? new THREE.BoxGeometry(segLen + 0.08, segH, halfT)
                    : new THREE.BoxGeometry(halfT, segH, segLen + 0.08),
                  extCladMat
                );

                if (isH) {
                  innerMesh.position.set(
                    room.x + mid,
                    yBot + segH / 2,
                    wallFixed - outSign * (halfT * 0.5)
                  );
                  outerMesh.position.set(
                    room.x + mid,
                    yBot + segH / 2,
                    wallFixed + outSign * (halfT * 0.5)
                  );
                } else {
                  innerMesh.position.set(
                    wallFixed - outSign * (halfT * 0.5),
                    yBot + segH / 2,
                    room.y + mid
                  );
                  outerMesh.position.set(
                    wallFixed + outSign * (halfT * 0.5),
                    yBot + segH / 2,
                    room.y + mid
                  );
                }
                innerMesh.castShadow = renderer.shadowMap.enabled;
                innerMesh.receiveShadow = renderer.shadowMap.enabled;
                outerMesh.castShadow = renderer.shadowMap.enabled;
                outerMesh.receiveShadow = renderer.shadowMap.enabled;
                rGroup.add(innerMesh, outerMesh);
              } else {
                const mesh = new THREE.Mesh(
                  isH
                    ? new THREE.BoxGeometry(segLen, segH, wallThick)
                    : new THREE.BoxGeometry(wallThick, segH, segLen),
                  activeWallMat
                );
                if (isH) mesh.position.set(room.x + mid, yBot + segH / 2, wallFixed);
                else mesh.position.set(wallFixed, yBot + segH / 2, room.y + mid);
                mesh.castShadow = renderer.shadowMap.enabled;
                mesh.receiveShadow = renderer.shadowMap.enabled;
                rGroup.add(mesh);
              }
            };

            if (doorOnWall && !isRearExt) {
              const doorW = Math.min(doorOnWall.width || 3.0, totalLen * 0.56);
              const rawPos =
                doorOnWall.position <= 1.0
                  ? doorOnWall.position * totalLen - doorW / 2
                  : doorOnWall.position;
              const dStart = Math.max(0.35, Math.min(totalLen - doorW - 0.35, rawPos));
              const dEnd = dStart + doorW;
              const doorH = Math.min(sideWallH - 0.4, 7.0);

              addSolidSegment(0, dStart, yBase, yBase + sideWallH);
              addSolidSegment(dEnd, totalLen, yBase, yBase + sideWallH);
              if (sideWallH > doorH + 0.12) {
                addSolidSegment(dStart, dEnd, yBase + doorH, yBase + sideWallH);
              }

              const dMid = (dStart + dEnd) / 2;
              const lintel = new THREE.Mesh(
                isH
                  ? new THREE.BoxGeometry(doorW + 0.24, 0.16, wallThick * 1.12)
                  : new THREE.BoxGeometry(wallThick * 1.12, 0.16, doorW + 0.24),
                mullionMat
              );
              if (isH) lintel.position.set(room.x + dMid, yBase + doorH, wallFixed);
              else lintel.position.set(wallFixed, yBase + doorH, room.y + dMid);
              rGroup.add(lintel);

              const leaf = new THREE.Mesh(
                new THREE.BoxGeometry(doorW * 0.84, doorH - 0.2, 0.14),
                doorWoodMat
              );
              if (isH) {
                leaf.position.set(room.x + dStart + 0.35, yBase + doorH / 2, wallFixed + 0.55);
                leaf.rotation.y = Math.PI / 3;
              } else {
                leaf.position.set(wallFixed + 0.55, yBase + doorH / 2, room.y + dStart + 0.35);
                leaf.rotation.y = Math.PI / 6;
              }
              rGroup.add(leaf);
            } else if (isExterior && Boolean(winOnWall) && !isRearExt && totalLen >= 4.4) {
              const winW = Math.min(
                totalLen - 1.8,
                Math.max(3.6, winOnWall?.width || totalLen * 0.54)
              );
              const wStart = (totalLen - winW) / 2;
              const wEnd = wStart + winW;
              const sillH = 1.6;
              const winTop = Math.min(sideWallH - 0.75, 7.9);
              const glassH = Math.max(1.5, winTop - sillH);
              const wMid = (wStart + wEnd) / 2;

              addSolidSegment(0, wStart, yBase, yBase + sideWallH);
              addSolidSegment(wEnd, totalLen, yBase, yBase + sideWallH);
              addSolidSegment(wStart, wEnd, yBase, yBase + sillH);
              if (sideWallH > winTop) {
                addSolidSegment(wStart, wEnd, yBase + winTop, yBase + sideWallH);
              }

              const glassPane = new THREE.Mesh(
                isH
                  ? new THREE.BoxGeometry(winW, glassH, 0.09)
                  : new THREE.BoxGeometry(0.09, glassH, winW),
                curtainGlassMat
              );
              glassPane.renderOrder = 3;
              if (isH) glassPane.position.set(room.x + wMid, yBase + sillH + glassH / 2, wallFixed);
              else glassPane.position.set(wallFixed, yBase + sillH + glassH / 2, room.y + wMid);
              rGroup.add(glassPane);
            } else {
              addSolidSegment(0, totalLen, yBase, yBase + sideWallH);
            }

            // Signature Dark-Anthracite Cutaway Wall-Top Coping Bar (Matches `image_5631c624.png`!)
            const cap = new THREE.Mesh(
              isH
                ? new THREE.BoxGeometry(totalLen + wallThick, 0.18, wallThick * 1.1)
                : new THREE.BoxGeometry(wallThick * 1.1, 0.18, totalLen + wallThick),
              wallCapMat
            );
            if (isH) cap.position.set(room.x + totalLen / 2, yBase + sideWallH + 0.09, wallFixed);
            else cap.position.set(wallFixed, yBase + sideWallH + 0.09, room.y + totalLen / 2);
            rGroup.add(cap);
          };

          (['N', 'S', 'E', 'W'] as const).forEach(buildCutawayWall);
        }

        // Dynamic Room Interior Furniture & Fixtures
        const skipCoveredFurn =
          isMultiCutaway &&
          visIdx === 0 &&
          !OPEN_PLAN_CATEGORIES.has(room.category) &&
          room.y >= spineZ - 0.5 &&
          room.category !== 'car_porch';

        if (!skipCoveredFurn) {
          const interiorGroup = buildCutawayRoomInterior(
            room,
            yBase + 0.14,
            theme,
            slatWallTex,
            marbleSharedTex,
            artSharedTex,
            isSoftwareGl
          );
          rGroup.add(interiorGroup);
        }

        if (isNightMode) {
          const warmLight = new THREE.PointLight(
            0xffe4b5,
            1.35,
            Math.max(room.width, room.height) * 1.9,
            1.8
          );
          warmLight.position.set(room.x + room.width / 2, yBase + 5.6, room.y + room.height / 2);
          rGroup.add(warmLight);
        }

        houseGroup.add(rGroup);
      });
    });

    // 3D BIM Structural RCC Column Grid & Foundation Axis Markers
    if (showBimGrid) {
      const bimGridGroup = new THREE.Group();
      bimGridGroup.name = 'bim_structural_grid';

      const colMat = new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.5,
        metalness: 0.25
      });

      const colCapMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.35,
        metalness: 0.6
      });

      const colXCoords = new Set<number>();
      const colZCoords = new Set<number>();
      const allRooms = visibleFloorEntries.flatMap((e) => e.floor.rooms);
      allRooms.forEach((r) => {
        colXCoords.add(Math.round(r.x * 10) / 10);
        colXCoords.add(Math.round((r.x + r.width) * 10) / 10);
        colZCoords.add(Math.round(r.y * 10) / 10);
        colZCoords.add(Math.round((r.y + r.height) * 10) / 10);
      });

      const sortedXs = Array.from(colXCoords).sort((a, b) => a - b);
      const sortedZs = Array.from(colZCoords).sort((a, b) => a - b);
      const totalColH = 1.0 + Math.max(1, visibleFloorEntries.length) * 9.6;

      let colCount = 1;
      sortedXs.forEach((colX) => {
        sortedZs.forEach((colZ) => {
          const isAtCorner = allRooms.some(
            (r) =>
              (Math.abs(r.x - colX) < 0.6 || Math.abs(r.x + r.width - colX) < 0.6) &&
              (Math.abs(r.y - colZ) < 0.6 || Math.abs(r.y + r.height - colZ) < 0.6)
          );
          if (isAtCorner) {
            const col = new THREE.Mesh(
              new THREE.BoxGeometry(0.75, totalColH, 0.75),
              colMat
            );
            col.position.set(colX, totalColH / 2 + 0.2, colZ);
            col.castShadow = renderer.shadowMap.enabled;
            col.userData = {
              bimType: 'RCC_COLUMN',
              label: `C${colCount}`,
              spec: '9" × 9" (230×230mm) M25 RCC Structural Column'
            };
            bimGridGroup.add(col);

            const colCap = new THREE.Mesh(
              new THREE.BoxGeometry(0.85, 0.18, 0.85),
              colCapMat
            );
            colCap.position.set(colX, totalColH + 0.28, colZ);
            bimGridGroup.add(colCap);

            colCount++;
          }
        });
      });

      const gridMat = new THREE.LineDashedMaterial({
        color: 0x38bdf8,
        dashSize: 1.5,
        gapSize: 0.8,
        linewidth: 1
      });

      sortedXs.forEach((gx) => {
        const lineGeom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(gx, 0.08, cutawayLayout.houseMinZ - 4),
          new THREE.Vector3(gx, 0.08, cutawayLayout.plinthMaxZ + 4)
        ]);
        const line = new THREE.Line(lineGeom, gridMat);
        line.computeLineDistances();
        bimGridGroup.add(line);
      });

      sortedZs.forEach((gz) => {
        const lineGeom = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(cutawayLayout.houseMinX - 4, 0.08, gz),
          new THREE.Vector3(cutawayLayout.houseMaxX + 4, 0.08, gz)
        ]);
        const line = new THREE.Line(lineGeom, gridMat);
        line.computeLineDistances();
        bimGridGroup.add(line);
      });

      houseGroup.add(bimGridGroup);
    }

    scene.add(houseGroup);
    houseGroupRef.current = houseGroup;

    resetCameraRef.current(true);
    requestRenderRef.current();
  }, [project, cutawayLayout, theme, isNightMode, showBimGrid, isBimStructuralXray, selectedBimRoomId]);

  useEffect(() => {
    return () => {
      generatedTexturesRef.current.forEach((t) => t.dispose());
      generatedTexturesRef.current = [];
    };
  }, []);

  const frontCompassLabel = COMPASS_LABELS[topCompass];

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden bg-slate-100 text-slate-900 select-none">
      {/* CLEAN ARCHITECTURAL HEADER BAR (Zero extra 360° spin/slider buttons) */}
      <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 z-20">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <span>{project.title}</span>
            <span className="text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-medium text-slate-600 tabular-nums">
              {project.plot.width}&apos; × {project.plot.length}&apos; · {frontCompassLabel} Facing
            </span>
          </div>

          {/* Floor Selector */}
          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5 gap-0.5">
            {project.floors.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setFocusedFloorOnly('all');
                  setHiddenFloors(new Set());
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  focusedFloorOnly === 'all' && hiddenFloors.size === 0
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>All Floors ({project.floors.length})</span>
              </button>
            )}

            {project.floors.map((fl) => {
              const isIsolated = focusedFloorOnly === fl.floorNumber;
              const isHidden = focusedFloorOnly === 'all' && hiddenFloors.has(fl.floorNumber);
              const label =
                fl.floorNumber === 0
                  ? 'Ground Floor'
                  : `${fl.floorNumber}${
                      fl.floorNumber === 1
                        ? 'st'
                        : fl.floorNumber === 2
                          ? 'nd'
                          : fl.floorNumber === 3
                            ? 'rd'
                            : 'th'
                    } Floor`;

              return (
                <div key={fl.floorNumber} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setFocusedFloorOnly((prev) =>
                        prev === fl.floorNumber ? 'all' : fl.floorNumber
                      );
                    }}
                    className={`px-2.5 py-1 rounded-l-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isIsolated
                        ? 'bg-slate-900 text-white'
                        : isHidden
                          ? 'text-slate-400 line-through'
                          : 'text-slate-700 hover:text-slate-900'
                    }`}
                    title={`Isolate ${label} in 3D`}
                  >
                    {label}
                  </button>
                  {project.floors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => toggleFloorVisibility(fl.floorNumber)}
                      className="px-1 py-1 rounded-r-md text-slate-500 hover:text-slate-900 border-l border-slate-200 transition-colors"
                      title={isHidden ? `Show ${fl.floorName}` : `Hide ${fl.floorName}`}
                    >
                      {isHidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Actions: Architectural Style, View Angles, Vastu Audit, 2D Plan & Report */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Architectural Styles (Modern Luxury, Minimal, Traditional, Fusion, Villa, Modern) */}
          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
            {[
              { id: 'Luxury' as FloorPlanStyle, label: 'Luxury' },
              { id: 'Minimal' as FloorPlanStyle, label: 'Minimal' },
              { id: 'Traditional' as FloorPlanStyle, label: 'Traditional' },
              { id: 'ModernTraditional' as FloorPlanStyle, label: 'Fusion' },
              { id: 'PremiumVilla' as FloorPlanStyle, label: 'Villa' },
              { id: 'Modern' as FloorPlanStyle, label: 'Modern' }
            ].map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectStyle(id)}
                className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  localStyle === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title={`Select Style: ${label}`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Perspective Multi-Angle Views: Isometric, Top, Front, Side, Inside, Outside */}
          <div className="flex items-center bg-slate-100 border border-slate-200 rounded-lg p-0.5">
            {[
              { id: 'isometric', label: 'Isometric' },
              { id: 'top', label: 'Top' },
              { id: 'front', label: 'Front' },
              { id: 'side', label: 'Side' },
              { id: 'inside', label: 'Inside' },
              { id: 'outside', label: 'Outside' }
            ].map(({ id, label }) => {
              const isActive =
                viewPreset === id || (id === 'isometric' && viewPreset === 'cutaway');
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchViewPreset(id as any)}
                  className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  title={`${label} View`}
                >
                  {label}
                </button>
              );
            })}
          </div>


          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 border ${
                showLabels
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
              title="Show or hide room labels"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>Labels</span>
            </button>

            <button
              type="button"
              onClick={() => setIsNightMode((v) => !v)}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition-colors"
              title={isNightMode ? 'Switch to Daylight' : 'Switch to Evening Lighting'}
            >
              {isNightMode ? (
                <Sun className="w-4 h-4 text-amber-500" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleZoomStep(0.82)}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition-colors"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => handleZoomStep(1.22)}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition-colors"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => resetIsometricCamera(false)}
              className="p-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 transition-colors"
              title="Reset Isometric View"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* 3D BIM Architectural & Structural Mode Toggle */}
          <button
            type="button"
            onClick={() => setIsBimMode((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 border ${
              isBimMode
                ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            title="Toggle 3D BIM Architectural Visualization & Analysis Mode"
          >
            <HardHat className={`w-3.5 h-3.5 ${isBimMode ? 'text-emerald-400' : 'text-slate-600'}`} />
            <span>3D BIM</span>
          </button>

          <button
            type="button"
            onClick={() => setIsVastuDrawerOpen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              vastuAudit.overallScore === 100
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
            }`}
          >
            {vastuAudit.overallScore === 100 ? (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
            )}
            <span className="tabular-nums">Vastu {vastuAudit.overallScore}%</span>
          </button>

          <button
            type="button"
            onClick={onNavigateTo2D}
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
          >
            Edit 2D Plan
          </button>

          <button
            type="button"
            onClick={() => setIsReportModalOpen(true)}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Report</span>
          </button>
        </div>
      </div>

      {/* 3D BIM DOSSIER HEADER (Matches reference PDF page 3 / image_5631c624.png) */}
      {isBimMode && (
        <div className="bg-[#0f172a] text-white border-b-2 border-emerald-500 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md shrink-0 z-20">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-slate-950">
                BIM Level-2
              </span>
              <h2 className="text-xs md:text-sm font-extrabold tracking-tight text-white uppercase">
                3D BIM VISUALIZATION &amp; FLOOR-BY-FLOOR ANALYSIS
              </h2>
            </div>
            <p className="text-[11px] text-slate-300 mt-0.5">
              3D Architectural Perspective · Multi-Level Vastu Breakdown · Structural Specifications
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Live Area Takeoffs matching image_5631c624.png */}
            <div className="flex items-center gap-2 bg-slate-800/90 border border-slate-700 rounded-lg px-2.5 py-1 text-xs">
              <span className="text-slate-400 font-medium">Total Carpet Area:</span>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                {totalCarpetArea.toFixed(1)} sq.ft
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-400 font-medium">Built-Up:</span>
              <span className="font-mono font-semibold text-sky-300 tabular-nums">
                {totalBuiltUpArea.toLocaleString()} sq.ft
              </span>
            </div>

            {/* BIM Controls: RCC Columns Grid, BIM X-Ray, Floor Breakdown Table */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowBimGrid((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                  showBimGrid
                    ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm font-bold'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
                title="Toggle RCC Structural Columns (C1..C8) & Foundation Axis Grid"
              >
                <Grid className="w-3.5 h-3.5" />
                <span>RCC Grid (C1..C8)</span>
              </button>

              <button
                type="button"
                onClick={() => setIsBimStructuralXray((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                  isBimStructuralXray
                    ? 'bg-sky-400 text-slate-950 border-sky-300 shadow-sm font-bold'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
                title="Toggle Structural X-Ray Transparency to inspect interior core & slabs"
              >
                <Box className="w-3.5 h-3.5" />
                <span>BIM X-Ray</span>
              </button>

              <button
                type="button"
                onClick={() => setIsBimTableOpen((v) => !v)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                  isBimTableOpen
                    ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                }`}
                title="Toggle Floor-by-Floor Vastu Compliance Summary Table (from PDF dossier)"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Floor Breakdown</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UNOBSTRUCTED PHOTOREALISTIC 3D BIM CUTAWAY VIEWPORT */}
      <div className="relative flex-1 min-w-0 min-h-0 overflow-hidden">
        {webglLost && (
          <div className="absolute inset-0 z-30 bg-slate-100 flex flex-col items-center justify-center p-6 text-center">
            <p className="text-sm font-bold text-slate-900">Restoring 3D Viewport...</p>
            <p className="text-xs text-slate-600 mt-1">
              Graphics context paused; your synchronized 3D house model is preserved.
            </p>
          </div>
        )}

        {/* Dedicated Isolated WebGL Canvas Mount */}
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* ARCHITECTURAL PLOT BADGE (Matches reference image e.g. 40' × 60' · E) */}
        <div className="absolute top-3 left-3 z-20 pointer-events-none bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-emerald-500/40 shadow-xl text-emerald-950 font-mono font-bold text-xs flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
          <span>{project.plot.width}&apos; × {project.plot.length}&apos; · {project.plot.facing}</span>
        </div>

        {/* 4 Clean Outer-Perimeter 3D Cardinal Direction Markers (Orbit Live Without Covering House) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
          {worldDirectionMarkers.map((m) => (
            <div
              key={m.id}
              ref={(el) => {
                if (el) dirDomMapRef.current.set(m.id, el);
                else dirDomMapRef.current.delete(m.id);
              }}
              className={
                m.isFront
                  ? 'pointer-events-none absolute top-0 left-0 px-2.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-400/80 text-emerald-50 text-[10px] font-mono font-bold tracking-wide shadow whitespace-nowrap'
                  : 'pointer-events-none absolute top-0 left-0 px-2 py-0.5 rounded bg-slate-900/85 border border-slate-600 text-slate-100 text-[10px] font-mono font-semibold tracking-wide shadow whitespace-nowrap'
              }
            >
              {m.label}
            </div>
          ))}
        </div>

        {/* LIVE SYNCHRONIZED 3D 8-DIRECTION COMPASS ROSE (Top-Right, Zero Backdrop-Blur) */}
        <div className="pointer-events-none absolute top-3 right-3 z-20 bg-slate-900/95 border border-slate-700 px-3 py-2 rounded-xl flex flex-col items-center shadow-lg">
          <div className="relative w-14 h-14 flex items-center justify-center">
            <div
              ref={compassDialRef}
              className="w-full h-full relative flex items-center justify-center"
            >
              <div className="w-10 h-10 rounded-full border border-slate-600" />
              <div className="absolute top-2.5 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[13px] border-b-red-500" />
              <div className="absolute bottom-2.5 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[13px] border-t-slate-500" />
              <span className="absolute -top-1 font-mono text-[10px] font-extrabold text-red-400">
                N
              </span>
              <span className="absolute top-1 right-0.5 font-mono text-[7px] font-semibold text-slate-400">
                NE
              </span>
              <span className="absolute -right-0.5 font-mono text-[9px] font-bold text-sky-300">
                E
              </span>
              <span className="absolute bottom-1 right-0.5 font-mono text-[7px] font-semibold text-slate-400">
                SE
              </span>
              <span className="absolute -bottom-1 font-mono text-[9px] font-bold text-amber-300">
                S
              </span>
              <span className="absolute bottom-1 left-0.5 font-mono text-[7px] font-semibold text-slate-400">
                SW
              </span>
              <span className="absolute -left-0.5 font-mono text-[9px] font-bold text-sky-300">
                W
              </span>
              <span className="absolute top-1 left-0.5 font-mono text-[7px] font-semibold text-slate-400">
                NW
              </span>
            </div>
          </div>
          <span className="text-[10px] font-mono font-bold text-emerald-400 mt-1 tabular-nums">
            Facing: {DIRECTION_NAMES[topCompass]} ({topCompass})
          </span>
        </div>

        {/* Optional Room Name & Dimension Labels Overlay */}
        {showLabels && (
          <div
            ref={labelOverlayRef}
            className="pointer-events-none absolute inset-0 overflow-hidden z-10"
          >
            {labeledRooms.map(({ key, room }) => (
              <div
                key={key}
                ref={(el) => {
                  if (el) labelDomMapRef.current.set(key, el);
                  else labelDomMapRef.current.delete(key);
                }}
                className="pointer-events-none absolute top-0 left-0 px-2 py-0.5 rounded-md border bg-slate-900/90 border-slate-700 text-white text-center shadow-sm"
              >
                <div className="text-[10px] font-semibold leading-tight whitespace-nowrap">
                  {room.name}
                </div>
                <div className="text-[9px] font-mono text-emerald-300 leading-tight whitespace-nowrap tabular-nums">
                  {Math.round(room.width * 10) / 10}&apos; × {Math.round(room.height * 10) / 10}&apos;
                </div>
              </div>
            ))}
          </div>
        )}

        {/* BIM ELEMENT PROPERTY INSPECTOR (Floating Card on 3D Room Raycast Click) */}
        {selectedBimRoom && (
          <div className="absolute top-3 left-3 z-20 w-80 max-w-[calc(100vw-24px)] bg-slate-900/95 border border-emerald-500/80 rounded-xl p-3.5 shadow-2xl text-white">
            <div className="flex items-start justify-between gap-2 border-b border-slate-700/80 pb-2.5">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase bg-emerald-500 text-slate-950">
                    BIM Element
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Level {selectedBimRoom.floor.floorNumber}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-white mt-1">
                  {selectedBimRoom.room.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBimRoomId(null)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Close Inspector"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="mt-2.5 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2 bg-slate-800/80 p-2 rounded-lg border border-slate-700/60">
                <div>
                  <span className="text-[10px] text-slate-400 block">Dimensions</span>
                  <span className="font-mono font-bold text-white">
                    {Math.round(selectedBimRoom.room.width * 10) / 10}&apos; × {Math.round(selectedBimRoom.room.height * 10) / 10}&apos;
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">Carpet Area</span>
                  <span className="font-mono font-bold text-emerald-400">
                    {(selectedBimRoom.room.width * selectedBimRoom.room.height).toFixed(1)} sq.ft
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-1 text-[11px]">
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Structural Wall:</span>
                  <span className="font-medium text-slate-200">9&quot; AAC Block + Plaster</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">RCC Framing:</span>
                  <span className="font-medium text-slate-200">M25 Grade Columns (C1–C8)</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Flooring:</span>
                  <span className="font-medium text-slate-200 capitalize">
                    {localStyle === 'Luxury' || localStyle === 'PremiumVilla' ? 'Italian Marble' : 'Vitrified Tile'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Floor Level:</span>
                  <span className="font-medium text-slate-200">
                    {selectedBimRoom.floor.floorName} (+{selectedBimRoom.floor.floorNumber * 10.5}&apos; LVL)
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span className="text-slate-400">Vastu Zone:</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {getCompassDirectionAtPoint(
                      selectedBimRoom.room.x + selectedBimRoom.room.width / 2,
                      selectedBimRoom.room.y + selectedBimRoom.room.height / 2,
                      project.plot.width,
                      project.plot.length,
                      project.plot.facing
                    )} (Zone Aligned)
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFocusedFloorOnly(selectedBimRoom.floor.floorNumber)}
                  className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] transition-colors"
                >
                  Isolate This Floor
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBimRoomId(null)}
                  className="py-1 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-[11px] transition-colors"
                >
                  Deselect
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FLOOR-BY-FLOOR VASTU & STRUCTURAL BIM SCHEDULE (Exact reproduction of image_5631c624.png) */}
        {isBimTableOpen && (
          <div className="absolute bottom-16 left-4 right-4 max-w-4xl mx-auto z-20 bg-slate-900/95 border border-slate-700 rounded-xl shadow-2xl p-4 text-white">
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-2.5 mb-3">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>Floor-by-Floor Vastu Compliance Summary</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/60 text-emerald-400 font-semibold">
                    BIM Multi-Level Audit
                  </span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Synchronized architectural zoning breakdown across all residential tiers
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBimTableOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                title="Close Summary Table"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-700 bg-slate-800/60 text-slate-300 font-semibold">
                    <th className="py-2.5 px-3">Floor Level</th>
                    <th className="py-2.5 px-3">Score</th>
                    <th className="py-2.5 px-3">Compliant / Partial / Non-Compliant</th>
                    <th className="py-2.5 px-3">Level Assessment</th>
                    <th className="py-2.5 px-3">Carpet / Built-Up</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 font-medium">
                  {project.floors.map((fl) => {
                    const floorEvals = vastuAudit.roomEvaluations.filter(
                      (e) => e.floorNumber === fl.floorNumber
                    );
                    const compliant = floorEvals.filter((e) => e.status === 'compliant').length;
                    const partial = floorEvals.filter((e) => e.status === 'partial').length;
                    const nonCompliant = floorEvals.filter(
                      (e) => e.status === 'non_compliant'
                    ).length;
                    const score =
                      floorEvals.length > 0
                        ? Math.round(
                            floorEvals.reduce((acc, e) => acc + e.score, 0) /
                              floorEvals.length
                          )
                        : 100;
                    const assessment =
                      score >= 90 ? 'Well Aligned' : score >= 75 ? 'Optimized' : 'Needs Review';
                    const floorCarpet = fl.rooms.reduce(
                      (sum, r) => sum + r.width * r.height,
                      0
                    );
                    const floorBuiltUp = Math.round(floorCarpet * 1.18);
                    const isIsolated = focusedFloorOnly === fl.floorNumber;

                    const floorTitle =
                      fl.floorNumber === 0
                        ? 'Ground Floor Level'
                        : fl.floorNumber === 1
                          ? 'First Floor (Upper Duplex)'
                          : `${fl.floorName} Level`;

                    return (
                      <tr key={fl.floorNumber} className="hover:bg-slate-800/50 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-white">
                          {floorTitle}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`font-mono font-bold tabular-nums ${
                              score >= 90
                                ? 'text-emerald-400'
                                : score >= 75
                                  ? 'text-amber-400'
                                  : 'text-red-400'
                            }`}
                          >
                            {score}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-300 font-mono text-[11px]">
                          <span className="text-emerald-400">{compliant} Compliant</span>
                          <span className="text-slate-500"> · </span>
                          <span className="text-amber-400">{partial} Partial</span>
                          <span className="text-slate-500"> · </span>
                          <span
                            className={nonCompliant > 0 ? 'text-red-400' : 'text-slate-400'}
                          >
                            {nonCompliant} Deviations
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-950/80 text-emerald-300 border border-emerald-600/50">
                            {assessment}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-300 text-[11px] tabular-nums">
                          {floorCarpet.toFixed(1)} / {floorBuiltUp} sq.ft
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setFocusedFloorOnly(isIsolated ? 'all' : fl.floorNumber);
                            }}
                            className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                              isIsolated
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                            }`}
                          >
                            {isIsolated ? 'Isolating' : 'View in 3D'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* FLOATING VIEWPORT PERSPECTIVE DOCK & 360° SHOWCASE REEL */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 p-1.5 bg-slate-900/90 border border-slate-700/80 rounded-2xl shadow-2xl text-white">
          <div className="flex items-center gap-0.5 bg-slate-800/90 rounded-xl p-0.5">
            {[
              { id: 'isometric', label: 'Isometric' },
              { id: 'top', label: 'Top' },
              { id: 'front', label: 'Front' },
              { id: 'side', label: 'Side' },
              { id: 'inside', label: 'Inside' },
              { id: 'outside', label: 'Outside' }
            ].map(({ id, label }) => {
              const isActive =
                viewPreset === id || (id === 'isometric' && viewPreset === 'cutaway');
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchViewPreset(id as any)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                  title={`${label} Perspective View`}
                >
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vastu Compliance Slide-Over Drawer */}
        {isVastuDrawerOpen && (
          <div className="absolute top-0 right-0 bottom-0 w-full max-w-md bg-white border-l border-slate-200 z-30 flex flex-col shadow-2xl">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Vastu Shastra Placement Audit
                </h3>
                <p className="text-xs text-slate-500 tabular-nums">
                  {frontCompassLabel}-Facing Plot · Grade {vastuAudit.grade} ({vastuAudit.overallScore}% Score)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsVastuDrawerOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {vastuAudit.overallScore < 100 ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <div className="font-bold text-amber-900 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>
                      {vastuAudit.nonCompliantElements.length + vastuAudit.partialElements.length}{' '}
                      Vastu Deviation(s) Found
                    </span>
                  </div>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    Review room placements below or align rooms automatically to recommended Vastu quadrants.
                  </p>
                  {onUpdateProject && (
                    <button
                      type="button"
                      onClick={handleAutoAlignVastu}
                      className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Align Vastu Zones</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>All rooms, setbacks, doors &amp; windows pass Vastu verification.</span>
                </div>
              )}

              <div className="font-semibold text-slate-700 text-xs pt-1">
                Room-by-Room Placement ({vastuAudit.roomEvaluations.length} Rooms)
              </div>

              <div className="space-y-2">
                {vastuAudit.roomEvaluations.map((ev) => (
                  <div
                    key={ev.roomId}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {ev.roomName}{' '}
                        <span className="text-xs font-normal text-slate-500">
                          (F{ev.floorNumber})
                        </span>
                      </span>
                      <span
                        className={`text-xs font-mono font-semibold tabular-nums ${
                          ev.status === 'compliant'
                            ? 'text-emerald-700'
                            : ev.status === 'partial'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {ev.compassDirection} · {ev.score}%
                      </span>
                    </div>
                    <div className="text-xs text-slate-600">
                      Placed in <strong className="text-slate-800">{ev.compassLabel}</strong> · Ideal:{' '}
                      {ev.recommendedLabel}
                    </div>
                    {ev.issue && (
                      <div className="text-xs text-amber-700 leading-snug">{ev.issue}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <ProjectReportModal
        project={project}
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
      />
    </div>
  );
};
