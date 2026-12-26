import {
  Project,
  Room,
  FloorData,
  PlotDetails,
  RoomCategory,
  FacingDirection,
  FlooringType,
  FloorPlanStyle,
  FurnitureItem,
  DoorItem,
  WindowItem,
  VastuPlanningMode,
  StaircasePosition,
  KitchenPositionPreference,
  HouseLayoutType,
  DuplexFloorOptions,
  SecondFloorOptions,
  ThirdFloorOptions
} from '../types';
import {
  getCompassDirectionAtPoint,
  getWallCompassDirection,
  ensureVastuBalancedSetbacks,
  ROOM_VASTU_RULES
} from './vastuEngine';

export interface PlanGenerationOptions {
  title: string;
  clientName: string;
  plot: PlotDetails;
  bhkType: '1BHK' | '2BHK' | '3BHK' | '4BHK' | 'Villa' | 'Duplex';
  houseLayoutType?: HouseLayoutType;
  floorPlanStyle?: FloorPlanStyle;
  floorsCount: number;
  includeLiving?: boolean;
  includeKitchen?: boolean;
  includePooja: boolean;
  includeBalcony: boolean;
  includeCarPorch: boolean;
  includeDining: boolean;
  includeStudy: boolean;
  includeUtility?: boolean;
  additionalFeatures?: string[];
  groundFloorBedrooms?: number;
  firstFloorBedrooms?: number;
  groundWashrooms?: number;
  firstFloorWashrooms?: number;
  includeFamilyLounge?: boolean;
  includeTerrace?: boolean;
  duplexOptions?: DuplexFloorOptions;
  secondFloorOptions?: SecondFloorOptions;
  thirdFloorOptions?: ThirdFloorOptions;
  vastuMode?: VastuPlanningMode;
  staircasePosition?: StaircasePosition;
  kitchenPreference?: KitchenPositionPreference;
}

interface GridCell {
  col: number; // 0, 1, 2
  row: number; // 0 (front road), 1 (middle), 2 (rear)
  x: number;
  y: number;
  w: number;
  h: number;
  dir: FacingDirection;
  occupied: boolean;
}

function getStyleFlooringForCategory(
  category: RoomCategory,
  style: FloorPlanStyle = 'Modern'
): FlooringType {
  if (category === 'bathroom' || category === 'common_toilet' || category === 'utility') {
    return style === 'Luxury' ? 'marble' : 'ceramic_tile';
  }
  if (category === 'car_porch' || category === 'balcony' || category === 'garden') {
    return style === 'Luxury' ? 'granite' : 'slate';
  }
  if (category === 'staircase') {
    return style === 'Traditional' ? 'hardwood' : 'granite';
  }
  if (style === 'Luxury') {
    return ['master_bedroom', 'bedroom'].includes(category) ? 'hardwood' : 'marble';
  }
  if (style === 'Traditional') {
    return ['living', 'dining', 'pooja', 'foyer'].includes(category) ? 'ceramic_tile' : 'hardwood';
  }
  if (style === 'Minimal') {
    return ['master_bedroom', 'bedroom', 'study'].includes(category) ? 'hardwood' : 'ceramic_tile';
  }
  if (style === 'PremiumVilla') {
    return ['living', 'dining', 'pooja', 'foyer', 'kitchen'].includes(category) ? 'marble' : 'hardwood';
  }
  if (style === 'ModernTraditional') {
    return ['living', 'dining', 'pooja'].includes(category) ? 'marble' : 'hardwood';
  }
  // Modern default
  if (['living', 'dining', 'pooja', 'foyer'].includes(category)) return 'marble';
  if (category === 'kitchen') return 'ceramic_tile';
  return 'hardwood';
}

function buildMandalaGrid(plot: PlotDetails): {
  usableX: number;
  usableY: number;
  usableW: number;
  usableH: number;
  cells: GridCell[];
} {
  const usableX = plot.setbacks.left;
  const usableY = plot.setbacks.front;
  const usableW = Math.max(18, plot.width - plot.setbacks.left - plot.setbacks.right);
  const usableH = Math.max(22, plot.length - plot.setbacks.front - plot.setbacks.rear);

  const w0 = Math.max(6, Math.round(usableW * 0.35));
  const w1 = Math.max(6, Math.round(usableW * 0.30));
  const w2 = Math.max(6, usableW - w0 - w1);
  const colW = [w0, w1, w2];
  const colX = [usableX, usableX + w0, usableX + w0 + w1];

  const h0 = Math.max(7, Math.round(usableH * 0.30));
  const h1 = Math.max(7, Math.round(usableH * 0.35));
  const h2 = Math.max(7, usableH - h0 - h1);
  const rowH = [h0, h1, h2];
  const rowY = [usableY, usableY + h0, usableY + h0 + h1];

  const cells: GridCell[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const cx = colX[c] + colW[c] / 2;
      const cy = rowY[r] + rowH[r] / 2;
      const dir = getCompassDirectionAtPoint(cx, cy, plot.width, plot.length, plot.facing);
      cells.push({
        col: c,
        row: r,
        x: colX[c],
        y: rowY[r],
        w: colW[c],
        h: rowH[r],
        dir,
        occupied: false
      });
    }
  }

  return { usableX, usableY, usableW, usableH, cells };
}

function createRoomDoorsAndWindows(
  idPrefix: string,
  category: RoomCategory,
  cell: { col: number; row: number; w: number; h: number },
  plotFacing: FacingDirection
): { doors: DoorItem[]; windows: WindowItem[] } {
  const doors: DoorItem[] = [];
  const windows: WindowItem[] = [];

  const allWalls: Array<'top' | 'right' | 'bottom' | 'left'> = ['top', 'right', 'bottom', 'left'];

  // Sort walls by Vastu solar preference (N, NE, E first)
  const solarSortedWalls = [...allWalls].sort((a, b) => {
    const da = getWallCompassDirection(a, plotFacing);
    const db = getWallCompassDirection(b, plotFacing);
    const rank = (d: FacingDirection) =>
      ['N', 'NE', 'E'].includes(d) ? 0 : d === 'NW' ? 1 : ['W', 'SE'].includes(d) ? 2 : 3;
    return rank(da) - rank(db);
  });

  if (!['car_porch', 'garden', 'staircase'].includes(category)) {
    let doorWall: 'top' | 'bottom' | 'left' | 'right' = solarSortedWalls[0];
    if (category !== 'foyer') {
      // Prefer internal circulation wall facing N/NE/E when possible
      const internalCandidates: Array<'top' | 'bottom' | 'left' | 'right'> = [];
      if (cell.row === 0) internalCandidates.push('bottom');
      if (cell.row === 2) internalCandidates.push('top');
      if (cell.col === 0) internalCandidates.push('right');
      if (cell.col === 2) internalCandidates.push('left');
      if (internalCandidates.length === 0) internalCandidates.push('top', 'right');

      internalCandidates.sort((a, b) => {
        const da = getWallCompassDirection(a, plotFacing);
        const db = getWallCompassDirection(b, plotFacing);
        const sA = ['N', 'NE', 'E'].includes(da) ? 0 : da === 'SW' ? 2 : 1;
        const sB = ['N', 'NE', 'E'].includes(db) ? 0 : db === 'SW' ? 2 : 1;
        return sA - sB;
      });
      doorWall = internalCandidates[0];
    }

    const wallSpan = doorWall === 'top' || doorWall === 'bottom' ? cell.w : cell.h;
    const doorWidth =
      category === 'bathroom' || category === 'common_toilet' || category === 'pooja' ? 2.5 : 3;
    if (wallSpan >= doorWidth + 0.6) {
      doors.push({
        id: `d-${idPrefix}`,
        wall: doorWall,
        position: Math.max(0.6, Math.round((wallSpan * 0.18) * 2) / 2),
        width: doorWidth,
        swingDirection: category === 'balcony' ? 'outside' : 'inside'
      });
    }
  }

  // Ensure every habitable & sanitary room gets solar/ventilation windows (prioritizing N/NE/E walls!)
  if (!['car_porch', 'staircase', 'garden'].includes(category)) {
    const candidateWalls: Array<'top' | 'bottom' | 'left' | 'right'> = [];
    if (cell.row === 0) candidateWalls.push('top');
    if (cell.row === 2) candidateWalls.push('bottom');
    if (cell.col === 0) candidateWalls.push('left');
    if (cell.col === 2) candidateWalls.push('right');
    // Also allow solar N/E wall for cross-ventilation / clerestory if interior cell
    if (candidateWalls.length === 0) {
      candidateWalls.push(solarSortedWalls[0]);
    }

    candidateWalls.sort((a, b) => {
      const da = getWallCompassDirection(a, plotFacing);
      const db = getWallCompassDirection(b, plotFacing);
      const rank = (d: FacingDirection) =>
        ['N', 'NE', 'E'].includes(d) ? 0 : d === 'NW' ? 1 : ['W', 'SE'].includes(d) ? 2 : 3;
      return rank(da) - rank(db);
    });

    // If none of the exterior walls face N/NE/E/NW, prefer adding N/E clerestory/courtyard window first
    const bestWinWall =
      candidateWalls.find((w) =>
        ['N', 'NE', 'E', 'NW'].includes(getWallCompassDirection(w, plotFacing))
      ) || solarSortedWalls[0];

    const wallsToPlace =
      ['living', 'master_bedroom'].includes(category) && candidateWalls.length >= 2
        ? Array.from(new Set([bestWinWall, candidateWalls[0]])).slice(0, 2)
        : [bestWinWall];

    wallsToPlace.forEach((wWall, idx) => {
      const span = wWall === 'top' || wWall === 'bottom' ? cell.w : cell.h;
      const hasDoorOnSameWall = doors.some((d) => d.wall === wWall);
      const winW =
        category === 'bathroom' || category === 'common_toilet' || category === 'pooja'
          ? Math.min(2, Math.max(1.5, span * 0.3))
          : Math.min(3.8, Math.max(2.0, span * (hasDoorOnSameWall ? 0.3 : 0.42)));

      if (span >= winW + 1.0) {
        const pos = hasDoorOnSameWall
          ? Math.max(0.8, Math.min(span - winW - 0.5, span - winW - 0.8))
          : Math.max(0.8, Math.round(((span - winW) / 2) * 2) / 2);

        windows.push({
          id: `w-${idPrefix}-${idx}`,
          wall: wWall,
          position: Math.round(pos * 2) / 2,
          width: Math.round(winW * 2) / 2
        });
      }
    });
  }

  return { doors, windows };
}

function defaultFurnitureForRoom(
  idPrefix: string,
  category: RoomCategory,
  w: number,
  h: number
): FurnitureItem[] {
  if (category === 'living' && w >= 7 && h >= 7) {
    return [
      {
        id: `f-${idPrefix}-sofa`,
        type: 'sofa',
        name: 'Sectional Sofa',
        x: 1.0,
        y: 1.0,
        width: Math.min(6.2, w - 2.0),
        height: Math.min(2.8, h * 0.32),
        rotation: 0
      },
      {
        id: `f-${idPrefix}-tv`,
        type: 'tv_unit',
        name: 'Media Console',
        x: Math.max(1.0, (w - Math.min(4.5, w - 2.2)) / 2),
        y: Math.max(1.2, h - 1.8),
        width: Math.min(4.5, w - 2.2),
        height: 1.1,
        rotation: 0
      }
    ];
  }
  if (category === 'master_bedroom' || category === 'bedroom' || category === 'guest_room') {
    if (w >= 7 && h >= 7) {
      return [
        {
          id: `f-${idPrefix}-bed`,
          type: 'bed',
          name: category === 'master_bedroom' ? 'King Bed' : 'Queen Bed',
          x: Math.max(0.9, Math.round(((w - Math.min(6, w - 2.2)) / 2) * 2) / 2),
          y: Math.max(0.9, h - Math.min(6.2, h - 2) - 0.7),
          width: Math.min(6, w - 2.2),
          height: Math.min(6.2, h - 2.0),
          rotation: 0
        },
        {
          id: `f-${idPrefix}-wardrobe`,
          type: 'wardrobe',
          name: 'Wardrobe',
          x: 0.6,
          y: 0.7,
          width: Math.min(4.2, w * 0.45),
          height: 1.6,
          rotation: 0
        }
      ];
    }
  }
  if (category === 'kitchen' && w >= 6 && h >= 6) {
    return [
      {
        id: `f-${idPrefix}-cntr`,
        type: 'kitchen_counter',
        name: 'Modular Kitchen Hob & Sink',
        x: 0.7,
        y: 0.7,
        width: Math.max(3, w - 1.4),
        height: Math.min(2.1, h * 0.3),
        rotation: 0
      }
    ];
  }
  if (category === 'dining' && w >= 6.5 && h >= 6.5) {
    return [
      {
        id: `f-${idPrefix}-tbl`,
        type: 'dining_table',
        name: 'Dining Table Set',
        x: Math.max(1, (w - Math.min(5, w - 2)) / 2),
        y: Math.max(1, (h - Math.min(3.4, h - 2)) / 2),
        width: Math.min(5, w - 2),
        height: Math.min(3.4, h - 2),
        rotation: 0
      }
    ];
  }
  if (category === 'study' && w >= 6 && h >= 6) {
    return [
      {
        id: `f-${idPrefix}-desk`,
        type: 'desk',
        name: 'Workstation Desk',
        x: 1,
        y: 1,
        width: Math.min(4.5, w - 2),
        height: Math.min(2.2, h * 0.28),
        rotation: 0
      }
    ];
  }
  if ((category === 'bathroom' || category === 'common_toilet') && w >= 4 && h >= 4) {
    return [
      {
        id: `f-${idPrefix}-wc`,
        type: 'toilet',
        name: 'WC & Vanity',
        x: 0.8,
        y: 0.8,
        width: Math.min(1.8, w - 1.6),
        height: Math.min(2.2, h - 1.6),
        rotation: 0
      }
    ];
  }
  if (category === 'car_porch' && w >= 7 && h >= 8) {
    return [
      {
        id: `f-${idPrefix}-car`,
        type: 'car',
        name: 'Vehicle',
        x: Math.max(0.8, (w - Math.min(6.2, w - 1.6)) / 2),
        y: Math.max(0.8, (h - Math.min(10.5, h - 1.6)) / 2),
        width: Math.min(6.2, w - 1.6),
        height: Math.min(10.5, h - 1.6),
        rotation: 0
      }
    ];
  }
  if ((category === 'garden' || category === 'balcony') && w >= 5 && h >= 5) {
    return [
      {
        id: `f-${idPrefix}-plant`,
        type: 'plant',
        name: 'Planter',
        x: 0.8,
        y: 0.8,
        width: 1.6,
        height: 1.6,
        rotation: 0
      }
    ];
  }
  return [];
}

interface RoomSpec {
  id: string;
  name: string;
  category: RoomCategory;
  color: string;
  flooring: FlooringType;
  preferredDirs: FacingDirection[];
  avoidCenter?: boolean;
  preferFrontRow?: boolean;
}

function allocateRoomsOnGrid(
  specs: RoomSpec[],
  floorNum: number,
  plot: PlotDetails,
  vastuMode: VastuPlanningMode
): Room[] {
  const { cells } = buildMandalaGrid(plot);

  // Place corner-critical Vastu rooms FIRST so SE Kitchen, SW Master, NE Pooja, NW Bath/Guest always claim exact primary slots!
  const allocationPriority: RoomCategory[] = [
    'pooja',
    'kitchen',
    'master_bedroom',
    'staircase',
    'bathroom',
    'common_toilet',
    'car_porch',
    'foyer',
    'living',
    'dining',
    'bedroom',
    'guest_room',
    'study',
    'balcony',
    'utility',
    'garden'
  ];

  const orderedSpecs =
    vastuMode === 'custom'
      ? specs
      : [...specs].sort(
          (a, b) => allocationPriority.indexOf(a.category) - allocationPriority.indexOf(b.category)
        );

  const claimCell = (spec: RoomSpec): GridCell | null => {
    const rule = ROOM_VASTU_RULES[spec.category] || ROOM_VASTU_RULES.bedroom;
    const free = cells.filter((c) => {
      if (c.occupied) return false;
      if (spec.avoidCenter && c.col === 1 && c.row === 1) return false;
      return true;
    });

    if (free.length === 0) {
      const anyFree = cells.find((c) => !c.occupied);
      if (anyFree) {
        anyFree.occupied = true;
        return anyFree;
      }
      return null;
    }

    if (spec.preferFrontRow) {
      const idealFront = free.find(
        (c) => c.row === 0 && spec.preferredDirs.includes(c.dir) && rule.ideal.includes(c.dir)
      );
      if (idealFront) {
        idealFront.occupied = true;
        return idealFront;
      }
    }

    if (vastuMode !== 'custom') {
      // 1. Exact preferred & Vastu-ideal direction
      for (const dir of spec.preferredDirs) {
        const match = free.find((c) => c.dir === dir && rule.ideal.includes(c.dir));
        if (match) {
          match.occupied = true;
          return match;
        }
      }
      // 2. Any Vastu-ideal direction
      for (const dir of rule.ideal) {
        const match = free.find((c) => c.dir === dir);
        if (match) {
          match.occupied = true;
          return match;
        }
      }
      // 3. Preferred direction
      for (const dir of spec.preferredDirs) {
        const match = free.find((c) => c.dir === dir);
        if (match) {
          match.occupied = true;
          return match;
        }
      }
      // 4. Non-avoid direction
      const safe = free.find((c) => !rule.avoid.includes(c.dir));
      if (safe) {
        safe.occupied = true;
        return safe;
      }
    } else if (spec.preferredDirs.length > 0) {
      const firstPref = free.find((c) => c.dir === spec.preferredDirs[0]);
      if (firstPref) {
        firstPref.occupied = true;
        return firstPref;
      }
    }

    const chosen = free[0];
    chosen.occupied = true;
    return chosen;
  };

  const placed: Array<{ spec: RoomSpec; cells: GridCell[] }> = [];
  for (const spec of orderedSpecs) {
    const cell = claimCell(spec);
    if (cell) {
      placed.push({ spec, cells: [cell] });
    }
  }

  // Expand rooms into adjacent free cells ONLY IF expansion keeps the room's geometric center inside its Vastu-ideal compass direction!
  const expandPriority: RoomCategory[] = [
    'living',
    'dining',
    'master_bedroom',
    'bedroom',
    'guest_room',
    'study',
    'balcony',
    'garden',
    'foyer',
    'car_porch',
    'utility'
  ];

  const sortedForExpansion = [...placed].sort((a, b) => {
    const ia = expandPriority.indexOf(a.spec.category);
    const ib = expandPriority.indexOf(b.spec.category);
    return (ia >= 0 ? ia : 99) - (ib >= 0 ? ib : 99);
  });

  const canSafelyExpand = (item: { spec: RoomSpec; cells: GridCell[] }, extra: GridCell[]): boolean => {
    if (extra.length === 0) return false;
    const isRestrictedCenter = ['bathroom', 'common_toilet', 'kitchen', 'staircase'].includes(
      item.spec.category
    );
    if (isRestrictedCenter && extra.some((c) => c.col === 1 && c.row === 1)) {
      return false;
    }
    if (vastuMode === 'custom') return true;

    const rule = ROOM_VASTU_RULES[item.spec.category] || ROOM_VASTU_RULES.bedroom;
    // Never shift single-corner sacred/fire rooms out of their exact corner quadrant
    if (['pooja', 'kitchen'].includes(item.spec.category)) {
      const combined = [...item.cells, ...extra];
      const nx = Math.min(...combined.map((c) => c.x));
      const ny = Math.min(...combined.map((c) => c.y));
      const nw = Math.max(...combined.map((c) => c.x + c.w)) - nx;
      const nh = Math.max(...combined.map((c) => c.y + c.h)) - ny;
      const newDir = getCompassDirectionAtPoint(nx + nw / 2, ny + nh / 2, plot.width, plot.length, plot.facing);
      return newDir === item.cells[0].dir;
    }

    const combined = [...item.cells, ...extra];
    const nx = Math.min(...combined.map((c) => c.x));
    const ny = Math.min(...combined.map((c) => c.y));
    const nw = Math.max(...combined.map((c) => c.x + c.w)) - nx;
    const nh = Math.max(...combined.map((c) => c.y + c.h)) - ny;
    const newDir = getCompassDirectionAtPoint(nx + nw / 2, ny + nh / 2, plot.width, plot.length, plot.facing);
    return rule.ideal.includes(newDir);
  };

  let changed = true;
  while (changed) {
    changed = false;
    for (const item of sortedForExpansion) {
      const minCol = Math.min(...item.cells.map((c) => c.col));
      const maxCol = Math.max(...item.cells.map((c) => c.col));
      const minRow = Math.min(...item.cells.map((c) => c.row));
      const maxRow = Math.max(...item.cells.map((c) => c.row));

      const tryCols = [maxCol + 1, minCol - 1].filter((c) => c >= 0 && c <= 2);
      let expanded = false;
      for (const tc of tryCols) {
        const needed: GridCell[] = [];
        let allFree = true;
        for (let r = minRow; r <= maxRow; r++) {
          const found = cells.find((c) => c.col === tc && c.row === r);
          if (!found || found.occupied) {
            allFree = false;
            break;
          }
          needed.push(found);
        }
        if (allFree && canSafelyExpand(item, needed)) {
          needed.forEach((n) => {
            n.occupied = true;
          });
          item.cells.push(...needed);
          changed = true;
          expanded = true;
          break;
        }
      }
      if (expanded) break;

      const tryRows = [maxRow + 1, minRow - 1].filter((r) => r >= 0 && r <= 2);
      for (const tr of tryRows) {
        const needed: GridCell[] = [];
        let allFree = true;
        for (let c = minCol; c <= maxCol; c++) {
          const found = cells.find((cl) => cl.col === c && cl.row === tr);
          if (!found || found.occupied) {
            allFree = false;
            break;
          }
          needed.push(found);
        }
        if (allFree && canSafelyExpand(item, needed)) {
          needed.forEach((n) => {
            n.occupied = true;
          });
          item.cells.push(...needed);
          changed = true;
          break;
        }
      }
    }
  }

  // Pass 2: Proportionally expand existing user-requested rooms into any remaining adjacent cells
  // without ever adding unrequested rooms, gardens, or empty filler spaces!
  const canProportionallyExpand = (
    item: { spec: RoomSpec; cells: GridCell[] },
    extra: GridCell[],
    relaxZoneCheck: boolean
  ): boolean => {
    if (extra.length === 0) return false;
    const isRestrictedCenter = ['bathroom', 'common_toilet', 'staircase'].includes(item.spec.category);
    if (isRestrictedCenter && extra.some((c) => c.col === 1 && c.row === 1)) {
      return false;
    }
    if (!relaxZoneCheck) {
      // Keep small sacred/sanitary rooms reasonably proportioned while main rooms take generous spans
      if (['pooja', 'bathroom', 'common_toilet'].includes(item.spec.category) && item.cells.length >= 2) {
        return false;
      }
      const rule = ROOM_VASTU_RULES[item.spec.category] || ROOM_VASTU_RULES.bedroom;
      const combined = [...item.cells, ...extra];
      const nx = Math.min(...combined.map((c) => c.x));
      const ny = Math.min(...combined.map((c) => c.y));
      const nw = Math.max(...combined.map((c) => c.x + c.w)) - nx;
      const nh = Math.max(...combined.map((c) => c.y + c.h)) - ny;
      const newDir = getCompassDirectionAtPoint(nx + nw / 2, ny + nh / 2, plot.width, plot.length, plot.facing);
      return !rule.avoid.includes(newDir);
    }
    return true;
  };

  for (const relax of [false, true]) {
    let passChanged = true;
    while (passChanged && cells.some((c) => !c.occupied)) {
      passChanged = false;
      for (const item of sortedForExpansion) {
        const minCol = Math.min(...item.cells.map((c) => c.col));
        const maxCol = Math.max(...item.cells.map((c) => c.col));
        const minRow = Math.min(...item.cells.map((c) => c.row));
        const maxRow = Math.max(...item.cells.map((c) => c.row));

        const tryCols = [maxCol + 1, minCol - 1].filter((c) => c >= 0 && c <= 2);
        let didExpand = false;
        for (const tc of tryCols) {
          const needed: GridCell[] = [];
          let allFree = true;
          for (let r = minRow; r <= maxRow; r++) {
            const found = cells.find((c) => c.col === tc && c.row === r);
            if (!found || found.occupied) {
              allFree = false;
              break;
            }
            needed.push(found);
          }
          if (allFree && canProportionallyExpand(item, needed, relax)) {
            needed.forEach((n) => {
              n.occupied = true;
            });
            item.cells.push(...needed);
            passChanged = true;
            didExpand = true;
            break;
          }
        }
        if (didExpand) break;

        const tryRows = [maxRow + 1, minRow - 1].filter((r) => r >= 0 && r <= 2);
        for (const tr of tryRows) {
          const needed: GridCell[] = [];
          let allFree = true;
          for (let c = minCol; c <= maxCol; c++) {
            const found = cells.find((cl) => cl.col === c && cl.row === tr);
            if (!found || found.occupied) {
              allFree = false;
              break;
            }
            needed.push(found);
          }
          if (allFree && canProportionallyExpand(item, needed, relax)) {
            needed.forEach((n) => {
              n.occupied = true;
            });
            item.cells.push(...needed);
            passChanged = true;
            break;
          }
        }
      }
    }
  }

  // If a pinwheel geometry ever traps the center cell (1,1), release one non-critical domino wing and merge cleanly so zero unrequested rooms are ever added
  const stillFree = cells.filter((c) => !c.occupied);
  if (stillFree.length > 0 && placed.length > 0) {
    for (const orphan of stillFree) {
      const donor = placed.find(
        (p) =>
          p.cells.length === 2 &&
          p.cells.some(
            (c) => Math.abs(c.col - orphan.col) + Math.abs(c.row - orphan.row) === 1
          )
      );
      if (donor) {
        const adjCell = donor.cells.find(
          (c) => Math.abs(c.col - orphan.col) + Math.abs(c.row - orphan.row) === 1
        )!;
        const otherCell = donor.cells.find((c) => c !== adjCell)!;
        // Find another neighbor that can absorb otherCell into a 2x1 or 2x2 rectangle
        const receiver = placed.find(
          (p) =>
            p !== donor &&
            p.cells.length === 1 &&
            Math.abs(p.cells[0].col - otherCell.col) + Math.abs(p.cells[0].row - otherCell.row) === 1
        );
        if (receiver) {
          donor.cells = [adjCell, orphan];
          orphan.occupied = true;
          receiver.cells.push(otherCell);
        }
      }
    }
  }

  return placed.map(({ spec, cells: rCells }) => {
    const minX = Math.min(...rCells.map((c) => c.x));
    const minY = Math.min(...rCells.map((c) => c.y));
    const maxX = Math.max(...rCells.map((c) => c.x + c.w));
    const maxY = Math.max(...rCells.map((c) => c.y + c.h));
    const width = maxX - minX;
    const height = maxY - minY;
    const minCol = Math.min(...rCells.map((c) => c.col));
    const minRow = Math.min(...rCells.map((c) => c.row));
    const maxCol = Math.max(...rCells.map((c) => c.col));
    const maxRow = Math.max(...rCells.map((c) => c.row));

    const pseudoCell = {
      col: minCol === 0 ? 0 : maxCol === 2 ? 2 : 1,
      row: minRow === 0 ? 0 : maxRow === 2 ? 2 : 1,
      w: width,
      h: height
    };

    const { doors, windows } = createRoomDoorsAndWindows(
      spec.id,
      spec.category,
      pseudoCell,
      plot.facing
    );
    const furniture = defaultFurnitureForRoom(spec.id, spec.category, width, height);

    return {
      id: spec.id,
      name: spec.name,
      category: spec.category,
      floor: floorNum,
      x: minX,
      y: minY,
      width,
      height,
      color: spec.color,
      flooring: spec.flooring,
      doors,
      windows,
      furniture
    };
  });
}

export function generateSingleUpperFloorRooms(
  flIdx: number,
  options: {
    plot: PlotDetails;
    vastuMode: VastuPlanningMode;
    staircasePosition: StaircasePosition;
    houseLayoutType: HouseLayoutType;
    floorPlanStyle?: FloorPlanStyle;
    firstFloorBedrooms: number;
    firstFloorWashrooms: number;
    includeFamilyLounge: boolean;
    includeStudy: boolean;
    includeBalcony: boolean;
    includeTerrace?: boolean;
    duplexOptions?: DuplexFloorOptions;
    secondFloorOptions?: SecondFloorOptions;
    thirdFloorOptions?: ThirdFloorOptions;
  }
): FloorData {
  const {
    plot,
    vastuMode,
    staircasePosition,
    houseLayoutType,
    floorPlanStyle = 'Modern',
    firstFloorBedrooms,
    firstFloorWashrooms,
    includeFamilyLounge,
    includeStudy,
    includeBalcony,
    includeTerrace = false,
    duplexOptions,
    secondFloorOptions,
    thirdFloorOptions
  } = options;

  const stairDirs: FacingDirection[] =
    vastuMode === 'strict'
      ? ['S', 'W', 'SW', 'NW']
      : [staircasePosition as FacingDirection, 'S', 'W', 'SW'];

  const ufSpecs: RoomSpec[] = [];

  if (flIdx === 1) {
    const isDuplex = houseLayoutType === 'duplex' || houseLayoutType === 'triplex_villa';
    const dOpts: DuplexFloorOptions = duplexOptions || {
      internalStaircase: true,
      doubleHeightCutout: true,
      upperFamilyLounge: true,
      walkInWardrobe: true,
      privateSitoutBalcony: true
    };

    ufSpecs.push({
      id: 'f1-staircase',
      name: isDuplex && dOpts.internalStaircase ? 'DUPLEX STAIRCASE' : 'STAIRCASE',
      category: 'staircase',
      color: '#64748b',
      flooring: getStyleFlooringForCategory('staircase', floorPlanStyle),
      preferredDirs: stairDirs,
      avoidCenter: true
    });

    if (firstFloorBedrooms >= 1) {
      ufSpecs.push({
        id: 'f1-master-upper',
        name: isDuplex ? 'DUPLEX MASTER SUITE' : 'BEDROOM 2',
        category: isDuplex ? 'master_bedroom' : 'bedroom',
        color: '#4338ca',
        flooring: getStyleFlooringForCategory('master_bedroom', floorPlanStyle),
        preferredDirs: ['SW', 'S', 'W'],
        avoidCenter: true
      });
    }

    if (firstFloorBedrooms >= 2) {
      ufSpecs.push({
        id: 'f1-bed-3',
        name: isDuplex ? 'BEDROOM 2' : 'BEDROOM 3',
        category: 'bedroom',
        color: '#2563eb',
        flooring: getStyleFlooringForCategory('bedroom', floorPlanStyle),
        preferredDirs: ['NW', 'W', 'S'],
        avoidCenter: true
      });
    }

    if (firstFloorBedrooms >= 3 && ufSpecs.length < 8) {
      ufSpecs.push({
        id: 'f1-guest',
        name: 'GUEST ROOM',
        category: 'guest_room',
        color: '#1d4ed8',
        flooring: getStyleFlooringForCategory('guest_room', floorPlanStyle),
        preferredDirs: ['NW', 'E', 'W'],
        avoidCenter: true
      });
    }

    if (firstFloorWashrooms >= 1) {
      ufSpecs.push({
        id: 'f1-bath-1',
        name: 'BATHROOM',
        category: 'bathroom',
        color: '#0891b2',
        flooring: getStyleFlooringForCategory('bathroom', floorPlanStyle),
        preferredDirs: ['NW', 'W', 'S'],
        avoidCenter: true
      });
    }

    if (firstFloorWashrooms >= 2 && ufSpecs.length < 8) {
      ufSpecs.push({
        id: 'f1-toilet-2',
        name: 'COMMON TOILET',
        category: 'common_toilet',
        color: '#0e7490',
        flooring: getStyleFlooringForCategory('common_toilet', floorPlanStyle),
        preferredDirs: ['W', 'NW', 'S'],
        avoidCenter: true
      });
    }

    if (isDuplex && dOpts.doubleHeightCutout && ufSpecs.length < 9) {
      ufSpecs.push({
        id: 'f1-double-height',
        name: 'DOUBLE-HEIGHT CUTOUT',
        category: 'foyer',
        color: '#0f766e',
        flooring: getStyleFlooringForCategory('foyer', floorPlanStyle),
        preferredDirs: ['N', 'E', 'NE']
      });
    }

    if ((includeFamilyLounge || (isDuplex && dOpts.upperFamilyLounge)) && ufSpecs.length < 9) {
      ufSpecs.push({
        id: 'f1-lounge',
        name: isDuplex ? 'DUPLEX FAMILY LOUNGE' : 'FAMILY LOUNGE',
        category: 'living',
        color: '#1e3a8a',
        flooring: getStyleFlooringForCategory('living', floorPlanStyle),
        preferredDirs: ['N', 'E', 'NE']
      });
    }

    if (isDuplex && dOpts.walkInWardrobe && ufSpecs.length < 9) {
      ufSpecs.push({
        id: 'f1-wardrobe',
        name: 'WALK-IN WARDROBE & STUDY',
        category: 'study',
        color: '#6366f1',
        flooring: getStyleFlooringForCategory('study', floorPlanStyle),
        preferredDirs: ['E', 'W', 'N']
      });
    } else if (includeStudy && ufSpecs.length < 9) {
      ufSpecs.push({
        id: 'f1-study',
        name: 'STUDY ROOM',
        category: 'study',
        color: '#6366f1',
        flooring: getStyleFlooringForCategory('study', floorPlanStyle),
        preferredDirs: ['E', 'NE', 'N', 'W']
      });
    }

    if ((includeBalcony || includeTerrace || (isDuplex && dOpts.privateSitoutBalcony)) && ufSpecs.length < 9) {
      ufSpecs.push({
        id: 'f1-balcony',
        name: isDuplex ? 'DUPLEX SIT-OUT BALCONY' : 'BALCONY',
        category: 'balcony',
        color: '#059669',
        flooring: getStyleFlooringForCategory('balcony', floorPlanStyle),
        preferredDirs: ['N', 'NE', 'E'],
        preferFrontRow: true
      });
    }

    const rooms = allocateRoomsOnGrid(ufSpecs.slice(0, 9), 1, plot, vastuMode);
    return {
      floorNumber: 1,
      floorName: isDuplex ? 'First Floor (Upper Duplex)' : 'First Floor Level',
      rooms,
      wallHeight: floorPlanStyle === 'Luxury' ? 11 : 10,
      wallThickness: floorPlanStyle === 'Minimal' ? 0.55 : 0.75
    };
  }

  if (flIdx === 2) {
    const sOpts: SecondFloorOptions = secondFloorOptions || {
      bedrooms: 1,
      washrooms: 1,
      homeTheater: true,
      gymStudio: true,
      homeLibrary: true,
      skyTerrace: true,
      entertainmentPantry: true
    };

    ufSpecs.push({
      id: 'f2-staircase',
      name: 'STAIRCASE',
      category: 'staircase',
      color: '#64748b',
      flooring: getStyleFlooringForCategory('staircase', floorPlanStyle),
      preferredDirs: stairDirs,
      avoidCenter: true
    });

    if (sOpts.homeTheater) {
      ufSpecs.push({
        id: 'f2-theater',
        name: 'HOME THEATER',
        category: 'master_bedroom',
        color: '#312e81',
        flooring: 'carpet',
        preferredDirs: ['SW', 'S', 'W'],
        avoidCenter: true
      });
    }

    if (sOpts.bedrooms >= 1) {
      ufSpecs.push({
        id: 'f2-guest-suite',
        name: 'GUEST ROOM',
        category: 'guest_room',
        color: '#2563eb',
        flooring: getStyleFlooringForCategory('guest_room', floorPlanStyle),
        preferredDirs: ['NW', 'S', 'W'],
        avoidCenter: true
      });
    }

    if (sOpts.bedrooms >= 2 && ufSpecs.length < 8) {
      ufSpecs.push({
        id: 'f2-bed-4',
        name: 'BEDROOM 4',
        category: 'bedroom',
        color: '#3b82f6',
        flooring: getStyleFlooringForCategory('bedroom', floorPlanStyle),
        preferredDirs: ['S', 'W'],
        avoidCenter: true
      });
    }

    if (sOpts.gymStudio && ufSpecs.length < 8) {
      ufSpecs.push({
        id: 'f2-gym',
        name: 'GYM & FITNESS STUDIO',
        category: 'study',
        color: '#0d9488',
        flooring: getStyleFlooringForCategory('study', floorPlanStyle),
        preferredDirs: ['E', 'N', 'NW']
      });
    }

    if (sOpts.homeLibrary && ufSpecs.length < 8) {
      ufSpecs.push({
        id: 'f2-library',
        name: 'HOME LIBRARY & OFFICE',
        category: 'study',
        color: '#4f46e5',
        flooring: getStyleFlooringForCategory('study', floorPlanStyle),
        preferredDirs: ['NE', 'E', 'N']
      });
    }

    if (sOpts.entertainmentPantry && ufSpecs.length < 8) {
      ufSpecs.push({
        id: 'f2-pantry',
        name: 'LOUNGE PANTRY',
        category: 'kitchen',
        color: '#b45309',
        flooring: getStyleFlooringForCategory('kitchen', floorPlanStyle),
        preferredDirs: ['SE', 'NW'],
        avoidCenter: true
      });
    }

    if (sOpts.washrooms >= 1) {
      ufSpecs.push({
        id: 'f2-bath',
        name: 'BATHROOM',
        category: 'bathroom',
        color: '#0891b2',
        flooring: getStyleFlooringForCategory('bathroom', floorPlanStyle),
        preferredDirs: ['NW', 'W', 'S'],
        avoidCenter: true
      });
    }

    if (sOpts.skyTerrace && ufSpecs.length < 9) {
      ufSpecs.push({
        id: 'f2-sky-terrace',
        name: 'SKY TERRACE',
        category: 'balcony',
        color: '#059669',
        flooring: getStyleFlooringForCategory('balcony', floorPlanStyle),
        preferredDirs: ['N', 'NE', 'E'],
        preferFrontRow: true
      });
    }

    const rooms = allocateRoomsOnGrid(ufSpecs.slice(0, 9), 2, plot, vastuMode);
    return {
      floorNumber: 2,
      floorName: 'Second Floor Level',
      rooms,
      wallHeight: floorPlanStyle === 'Luxury' ? 11 : 10,
      wallThickness: floorPlanStyle === 'Minimal' ? 0.55 : 0.75
    };
  }

  const tOpts: ThirdFloorOptions = thirdFloorOptions || {
    penthouseStudio: true,
    meditationYogaDeck: true,
    rooftopGarden: true,
    solarLaundryUtility: true,
    washrooms: 1,
    openStarDeck: true
  };

  ufSpecs.push({
    id: `f${flIdx}-staircase`,
    name: 'STAIRCASE',
    category: 'staircase',
    color: '#64748b',
    flooring: getStyleFlooringForCategory('staircase', floorPlanStyle),
    preferredDirs: stairDirs,
    avoidCenter: true
  });

  if (tOpts.penthouseStudio) {
    ufSpecs.push({
      id: `f${flIdx}-penthouse`,
      name: flIdx === 3 ? 'PENTHOUSE STUDIO' : `LEVEL ${flIdx} LOUNGE`,
      category: 'master_bedroom',
      color: '#4338ca',
      flooring: getStyleFlooringForCategory('master_bedroom', floorPlanStyle),
      preferredDirs: ['SW', 'S', 'W'],
      avoidCenter: true
    });
  }

  if (tOpts.meditationYogaDeck) {
    ufSpecs.push({
      id: `f${flIdx}-meditation`,
      name: 'YOGA & MEDITATION DECK',
      category: 'pooja',
      color: '#d97706',
      flooring: getStyleFlooringForCategory('pooja', floorPlanStyle),
      preferredDirs: ['NE', 'E', 'N']
    });
  }

  if (tOpts.solarLaundryUtility) {
    ufSpecs.push({
      id: `f${flIdx}-solar-utility`,
      name: 'SOLAR & LAUNDRY UTILITY',
      category: 'utility',
      color: '#475569',
      flooring: getStyleFlooringForCategory('utility', floorPlanStyle),
      preferredDirs: ['SE', 'S', 'NW'],
      avoidCenter: true
    });
  }

  if (tOpts.washrooms >= 1) {
    ufSpecs.push({
      id: `f${flIdx}-bath`,
      name: 'BATHROOM',
      category: 'bathroom',
      color: '#0891b2',
      flooring: getStyleFlooringForCategory('bathroom', floorPlanStyle),
      preferredDirs: ['NW', 'W', 'S'],
      avoidCenter: true
    });
  }

  if (tOpts.rooftopGarden) {
    ufSpecs.push({
      id: `f${flIdx}-rooftop-garden`,
      name: 'ROOFTOP GARDEN',
      category: 'garden',
      color: '#16a34a',
      flooring: getStyleFlooringForCategory('garden', floorPlanStyle),
      preferredDirs: ['N', 'NE', 'E'],
      preferFrontRow: true
    });
  }

  if (tOpts.openStarDeck && ufSpecs.length < 9) {
    ufSpecs.push({
      id: `f${flIdx}-star-deck`,
      name: 'OPEN STAR DECK',
      category: 'balcony',
      color: '#059669',
      flooring: getStyleFlooringForCategory('balcony', floorPlanStyle),
      preferredDirs: ['E', 'N', 'NE']
    });
  }

  const rooms = allocateRoomsOnGrid(ufSpecs.slice(0, 9), flIdx, plot, vastuMode);
  return {
    floorNumber: flIdx,
    floorName: flIdx === 3 ? 'Third Floor (Penthouse)' : `Floor ${flIdx} Level`,
    rooms,
    wallHeight: floorPlanStyle === 'Luxury' ? 11 : 10,
    wallThickness: floorPlanStyle === 'Minimal' ? 0.55 : 0.75
  };
}

export function generateArchitecturalFloorPlan(options: PlanGenerationOptions): Project {
  const {
    bhkType,
    houseLayoutType = bhkType === 'Duplex' ? 'duplex' : bhkType === 'Villa' ? 'triplex_villa' : 'standard',
    floorPlanStyle = 'Modern',
    floorsCount,
    includeLiving = true,
    includeKitchen = true,
    includePooja,
    includeBalcony,
    includeCarPorch,
    includeDining,
    includeStudy,
    includeUtility = false,
    additionalFeatures = [],
    groundFloorBedrooms,
    firstFloorBedrooms,
    groundWashrooms = 1,
    firstFloorWashrooms = 1,
    includeFamilyLounge = true,
    includeTerrace = false,
    duplexOptions,
    secondFloorOptions,
    thirdFloorOptions,
    vastuMode = 'strict',
    staircasePosition = 'SW',
    kitchenPreference = 'SE'
  } = options;

  // Balance setbacks for 100% Vastu solar compliance when in strict or flexible Vastu mode
  const resolvedSetbacks =
    vastuMode === 'custom'
      ? options.plot.setbacks
      : ensureVastuBalancedSetbacks(options.plot.facing, options.plot.setbacks);

  const plot: PlotDetails = {
    ...options.plot,
    setbacks: resolvedSetbacks,
    waterStorageDirection:
      vastuMode === 'strict' && !['NE', 'N', 'E'].includes(options.plot.waterStorageDirection || '')
        ? 'NE'
        : options.plot.waterStorageDirection || 'NE'
  };

  const isDuplex = houseLayoutType === 'duplex' || bhkType === 'Duplex';

  const defaultGfBeds =
    typeof groundFloorBedrooms === 'number'
      ? groundFloorBedrooms
      : bhkType === '1BHK'
        ? 1
        : floorsCount === 1 && (bhkType === '3BHK' || bhkType === '4BHK')
          ? 2
          : 1;

  const floors: FloorData[] = [];
  const gfSpecs: RoomSpec[] = [];

  if (includePooja) {
    gfSpecs.push({
      id: 'gf-pooja',
      name: 'POOJA ROOM',
      category: 'pooja',
      color: '#d97706',
      flooring: getStyleFlooringForCategory('pooja', floorPlanStyle),
      preferredDirs: ['NE', 'E', 'N'],
      avoidCenter: true
    });
  }

  if (includeKitchen) {
    const kitchenDirs: FacingDirection[] =
      kitchenPreference === 'NW'
        ? ['NW', 'SE']
        : kitchenPreference === 'other' && vastuMode !== 'strict'
          ? ['S', 'W', 'SW']
          : ['SE', 'NW'];
    gfSpecs.push({
      id: 'gf-kitchen',
      name: additionalFeatures.includes('Modular Kitchen') ? 'MODULAR KITCHEN' : 'KITCHEN',
      category: 'kitchen',
      color: '#b45309',
      flooring: getStyleFlooringForCategory('kitchen', floorPlanStyle),
      preferredDirs: kitchenDirs,
      avoidCenter: true
    });
  }

  if (defaultGfBeds >= 1) {
    gfSpecs.push({
      id: 'gf-master-bed',
      name: 'MASTER BEDROOM',
      category: 'master_bedroom',
      color: '#4338ca',
      flooring: getStyleFlooringForCategory('master_bedroom', floorPlanStyle),
      preferredDirs: ['SW', 'S', 'W'],
      avoidCenter: true
    });
  }

  if (floorsCount >= 2) {
    const stairDirs: FacingDirection[] =
      vastuMode === 'strict'
        ? ['S', 'W', 'SW', 'NW']
        : [staircasePosition as FacingDirection, 'S', 'W', 'SW'];
    gfSpecs.push({
      id: 'gf-staircase',
      name: isDuplex ? 'DUPLEX STAIRCASE' : 'STAIRCASE',
      category: 'staircase',
      color: '#64748b',
      flooring: getStyleFlooringForCategory('staircase', floorPlanStyle),
      preferredDirs: stairDirs,
      avoidCenter: true
    });
  }

  if (groundWashrooms >= 1) {
    gfSpecs.push({
      id: 'gf-bathroom',
      name: 'BATHROOM',
      category: 'bathroom',
      color: '#0891b2',
      flooring: getStyleFlooringForCategory('bathroom', floorPlanStyle),
      preferredDirs: ['NW', 'W', 'S'],
      avoidCenter: true
    });
  }

  if (groundWashrooms >= 2 && gfSpecs.length < 8) {
    gfSpecs.push({
      id: 'gf-common-toilet',
      name: 'COMMON TOILET',
      category: 'common_toilet',
      color: '#0e7490',
      flooring: getStyleFlooringForCategory('common_toilet', floorPlanStyle),
      preferredDirs: ['W', 'NW', 'S'],
      avoidCenter: true
    });
  }

  if (includeCarPorch && plot.width >= 20 && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-parking',
      name: 'PARKING',
      category: 'car_porch',
      color: '#475569',
      flooring: getStyleFlooringForCategory('car_porch', floorPlanStyle),
      preferredDirs: ['NW', 'N', 'E', 'SE'],
      avoidCenter: true,
      preferFrontRow: true
    });
  }

  if (includeLiving && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-living',
      name: isDuplex ? 'DUPLEX LIVING HALL' : 'LIVING ROOM',
      category: 'living',
      color: '#1e3a8a',
      flooring: getStyleFlooringForCategory('living', floorPlanStyle),
      preferredDirs: ['N', 'E', 'NE', 'NW'],
      preferFrontRow: !includeCarPorch
    });
  }

  if (defaultGfBeds >= 2 && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-guest-room',
      name: 'GUEST ROOM',
      category: 'guest_room',
      color: '#2563eb',
      flooring: getStyleFlooringForCategory('guest_room', floorPlanStyle),
      preferredDirs: ['NW', 'W', 'S'],
      avoidCenter: true
    });
  }

  if (includeDining && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-dining',
      name: 'DINING AREA',
      category: 'dining',
      color: '#0d9488',
      flooring: getStyleFlooringForCategory('dining', floorPlanStyle),
      preferredDirs: ['W', 'E', 'N', 'SE']
    });
  }

  if ((additionalFeatures.includes('Home Office / Study Room') || (includeStudy && floorsCount === 1)) && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-study',
      name: 'STUDY ROOM',
      category: 'study',
      color: '#6366f1',
      flooring: getStyleFlooringForCategory('study', floorPlanStyle),
      preferredDirs: ['E', 'N', 'NE', 'W']
    });
  }

  if ((includeUtility || additionalFeatures.includes('Store Room')) && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-utility',
      name: additionalFeatures.includes('Store Room') && !includeUtility ? 'STORE & UTILITY' : 'UTILITY ROOM',
      category: 'utility',
      color: '#475569',
      flooring: getStyleFlooringForCategory('utility', floorPlanStyle),
      preferredDirs: ['SE', 'NW', 'S', 'W'],
      avoidCenter: true
    });
  }

  if (additionalFeatures.includes('Entrance Verandah') && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-verandah',
      name: 'ENTRANCE FOYER',
      category: 'foyer',
      color: '#059669',
      flooring: getStyleFlooringForCategory('foyer', floorPlanStyle),
      preferredDirs: ['N', 'NE', 'E'],
      preferFrontRow: true
    });
  }

  if (floorsCount === 1 && includeBalcony && !additionalFeatures.includes('Entrance Verandah') && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-sitout',
      name: 'SIT-OUT VERANDAH',
      category: 'balcony',
      color: '#059669',
      flooring: getStyleFlooringForCategory('balcony', floorPlanStyle),
      preferredDirs: ['N', 'NE', 'E'],
      preferFrontRow: true
    });
  }

  if (additionalFeatures.includes('Garden / Open Space') && gfSpecs.length < 9) {
    gfSpecs.push({
      id: 'gf-garden',
      name: 'COURTYARD GARDEN',
      category: 'garden',
      color: '#16a34a',
      flooring: getStyleFlooringForCategory('garden', floorPlanStyle),
      preferredDirs: ['NE', 'N', 'E'],
      preferFrontRow: true
    });
  }

  const groundFloorRooms = allocateRoomsOnGrid(gfSpecs.slice(0, 9), 0, plot, vastuMode);
  floors.push({
    floorNumber: 0,
    floorName: 'Ground Floor Level',
    rooms: groundFloorRooms,
    wallHeight: floorPlanStyle === 'Luxury' ? 11 : 10,
    wallThickness: floorPlanStyle === 'Minimal' ? 0.55 : 0.75
  });

  for (let flIdx = 1; flIdx < floorsCount; flIdx++) {
    const upperFloorData = generateSingleUpperFloorRooms(flIdx, {
      plot,
      vastuMode,
      staircasePosition,
      houseLayoutType,
      floorPlanStyle,
      firstFloorBedrooms: typeof firstFloorBedrooms === 'number' ? firstFloorBedrooms : 2,
      firstFloorWashrooms,
      includeFamilyLounge,
      includeStudy,
      includeBalcony,
      includeTerrace,
      duplexOptions,
      secondFloorOptions,
      thirdFloorOptions
    });
    floors.push(upperFloorData);
  }

  return {
    id: `proj-${Date.now()}`,
    title: options.title || `${options.bhkType} Residential Blueprint`,
    clientName: options.clientName || 'Sahana.C.J & Shruthi.M',
    architectName: 'NIVASA Vastu Architectural Engine',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    plot,
    floors,
    activeFloorNumber: 0,
    houseLayoutType,
    vastuMode,
    requirements: {
      numBedrooms: defaultGfBeds,
      numWashrooms: groundWashrooms,
      livingRoom: includeLiving,
      diningArea: includeDining,
      kitchen: includeKitchen,
      carParking: includeCarPorch,
      poojaRoom: includePooja,
      utilityArea: Boolean(includeUtility),
      balcony: includeBalcony,
      additionalFeatures
    },
    advancedOptions: {
      floorPlanStyle,
      staircasePosition,
      kitchenPreference,
      budgetRange: floorPlanStyle === 'Luxury' ? 'Luxury' : 'Medium',
      vastuMode,
      strictVastu: vastuMode === 'strict',
      allowAlternatives: true,
      showRemedies: true,
      houseLayoutType,
      duplexOptions,
      secondFloorOptions,
      thirdFloorOptions
    },
    overriddenCriterionIds: [],
    notes: `${floorPlanStyle} ${isDuplex ? 'Duplex' : 'Vastu'} ${options.bhkType} · ${floorsCount} ${
      floorsCount === 1 ? 'Floor' : 'Floors'
    } · ${plot.facing}-Facing`,
    estimatedCostPerSqFt:
      floorPlanStyle === 'PremiumVilla' || floorPlanStyle === 'Luxury'
        ? 3400
        : floorPlanStyle === 'ModernTraditional'
          ? 2600
          : floorPlanStyle === 'Traditional'
            ? 2400
            : floorPlanStyle === 'Minimal'
              ? 1950
              : 2200,
    currency: 'INR'
  };
}
