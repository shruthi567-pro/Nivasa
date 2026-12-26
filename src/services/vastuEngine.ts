import {
  Project,
  Room,
  RoomCategory,
  FacingDirection,
  VastuAuditResult,
  VastuZoneScore,
  VastuComplianceStatus,
  VastuCriterionEvaluation,
  VastuRoomEvaluation,
  VastuFloorScore,
  VastuPlanningMode
} from '../types';

export const COMPASS_LABELS: Record<FacingDirection, string> = {
  N: 'North (Kubera)',
  NE: 'North-East (Ishanya)',
  E: 'East (Indra)',
  SE: 'South-East (Agneya)',
  S: 'South (Yama)',
  SW: 'South-West (Nairutya)',
  W: 'West (Varuna)',
  NW: 'North-West (Vayavya)'
};

export const DIRECTION_DEGREES: Record<FacingDirection, number> = {
  N: 0,
  NE: 45,
  E: 90,
  SE: 135,
  S: 180,
  SW: 225,
  W: 270,
  NW: 315
};

/**
 * Returns the rotation in degrees of True North on the 2D canvas.
 * In our 2D blueprint, the top edge (y = 0) is the Front Roadway (`project.plot.facing`).
 */
export function getNorthAngleOnCanvas(plotFacing: FacingDirection): number {
  const facingDeg = DIRECTION_DEGREES[plotFacing] ?? 0;
  return (360 - facingDeg) % 360;
}

/**
 * Given any point (x, y) on the plot, computes its true compass direction (`FacingDirection`)
 * accounting for `project.plot.facing` (where y = 0 is the front road edge).
 */
export function getCompassDirectionAtPoint(
  x: number,
  y: number,
  plotWidth: number,
  plotLength: number,
  plotFacing: FacingDirection
): FacingDirection {
  const cx = plotWidth / 2;
  const cy = plotLength / 2;
  const dx = x - cx;
  const dy = y - cy;

  let canvasAngle = (Math.atan2(dx, -dy) * 180) / Math.PI;
  if (canvasAngle < 0) canvasAngle += 360;

  const facingBearing = DIRECTION_DEGREES[plotFacing] ?? 0;
  const trueCompassBearing = (canvasAngle + facingBearing) % 360;

  return bearingToDirection(trueCompassBearing);
}

export function bearingToDirection(deg: number): FacingDirection {
  const normalized = ((deg % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return 'N';
  if (normalized >= 22.5 && normalized < 67.5) return 'NE';
  if (normalized >= 67.5 && normalized < 112.5) return 'E';
  if (normalized >= 112.5 && normalized < 157.5) return 'SE';
  if (normalized >= 157.5 && normalized < 202.5) return 'S';
  if (normalized >= 202.5 && normalized < 247.5) return 'SW';
  if (normalized >= 247.5 && normalized < 292.5) return 'W';
  return 'NW';
}

/**
 * Converts a wall side ('top' | 'right' | 'bottom' | 'left') to its true compass facing direction.
 */
export function getWallCompassDirection(
  wall: 'top' | 'bottom' | 'left' | 'right',
  plotFacing: FacingDirection
): FacingDirection {
  const wallCanvasDeg = wall === 'top' ? 0 : wall === 'right' ? 90 : wall === 'bottom' ? 180 : 270;
  const facingBearing = DIRECTION_DEGREES[plotFacing] ?? 0;
  return bearingToDirection((wallCanvasDeg + facingBearing) % 360);
}

/**
 * Computes Vastu-balanced setbacks so North & East open spaces are >= South & West open spaces.
 */
export function ensureVastuBalancedSetbacks(
  facing: FacingDirection,
  setbacks: { front: number; rear: number; left: number; right: number }
): { front: number; rear: number; left: number; right: number } {
  const s = { ...setbacks };
  const sides: Array<'top' | 'right' | 'bottom' | 'left'> = ['top', 'right', 'bottom', 'left'];
  const getVal = (w: 'top' | 'right' | 'bottom' | 'left') =>
    w === 'top' ? s.front : w === 'bottom' ? s.rear : w === 'left' ? s.left : s.right;
  const setVal = (w: 'top' | 'right' | 'bottom' | 'left', v: number) => {
    if (w === 'top') s.front = v;
    else if (w === 'bottom') s.rear = v;
    else if (w === 'left') s.left = v;
    else s.right = v;
  };

  let neSum = 0;
  let swSum = 0;
  const neWalls: Array<'top' | 'right' | 'bottom' | 'left'> = [];

  sides.forEach((wall) => {
    const dir = getWallCompassDirection(wall, facing);
    const val = getVal(wall);
    if (['N', 'NE', 'E', 'SE'].includes(dir) && (dir === 'N' || dir === 'NE' || dir === 'E')) {
      neSum += val;
      neWalls.push(wall);
    } else if (dir === 'SE') {
      neSum += val * 0.5;
      swSum += val * 0.5;
      neWalls.push(wall);
    } else if (dir === 'NW') {
      neSum += val * 0.5;
      swSum += val * 0.5;
    } else {
      swSum += val;
    }
  });

  if (neSum < swSum && neWalls.length > 0) {
    const diff = Math.ceil(swSum - neSum);
    const addEach = Math.ceil(diff / neWalls.length);
    neWalls.forEach((w) => setVal(w, Math.min(8, getVal(w) + addEach)));
  }

  return s;
}

/**
 * Computes target (x, y) inside plot buildable setbacks for a given compass direction and room size.
 */
export function getTargetCoordinatesForDirection(
  targetDir: FacingDirection,
  roomWidth: number,
  roomHeight: number,
  project: Project
): { x: number; y: number } {
  const { width: plotW, length: plotL, setbacks, facing } = project.plot;
  const minX = setbacks.left;
  const maxX = Math.max(minX, plotW - setbacks.right - roomWidth);
  const midX = Math.round((minX + maxX) / 2);

  const minY = setbacks.front;
  const maxY = Math.max(minY, plotL - setbacks.rear - roomHeight);
  const midY = Math.round((minY + maxY) / 2);

  const targetBearing = DIRECTION_DEGREES[targetDir];
  const facingBearing = DIRECTION_DEGREES[facing];
  const canvasAngle = (((targetBearing - facingBearing) % 360) + 360) % 360;

  let x = midX;
  let y = midY;

  if (canvasAngle >= 337.5 || canvasAngle < 22.5) {
    x = midX;
    y = minY;
  } else if (canvasAngle >= 22.5 && canvasAngle < 67.5) {
    x = maxX;
    y = minY;
  } else if (canvasAngle >= 67.5 && canvasAngle < 112.5) {
    x = maxX;
    y = midY;
  } else if (canvasAngle >= 112.5 && canvasAngle < 157.5) {
    x = maxX;
    y = maxY;
  } else if (canvasAngle >= 157.5 && canvasAngle < 202.5) {
    x = midX;
    y = maxY;
  } else if (canvasAngle >= 202.5 && canvasAngle < 247.5) {
    x = minX;
    y = maxY;
  } else if (canvasAngle >= 247.5 && canvasAngle < 292.5) {
    x = minX;
    y = midY;
  } else {
    x = minX;
    y = minY;
  }

  return { x: Math.round(x), y: Math.round(y) };
}

export interface RoomVastuRule {
  ideal: FacingDirection[];
  acceptable: FacingDirection[];
  avoid: FacingDirection[];
  idealSummary: string;
  guidance: string;
}

export const ROOM_VASTU_RULES: Record<RoomCategory, RoomVastuRule> = {
  foyer: {
    ideal: ['N', 'NE', 'E'],
    acceptable: ['NW', 'SE', 'W'],
    avoid: ['SW'],
    idealSummary: 'North, North-East, or East',
    guidance: 'Main entrance & foyer in North, North-East, or East invites natural daylight and auspicious flow.'
  },
  living: {
    ideal: ['N', 'NE', 'E', 'NW', 'SE', 'W'],
    acceptable: ['S'],
    avoid: ['SW'],
    idealSummary: 'North, East, North-East, North-West, or South-East',
    guidance: 'Living rooms thrive in North, East, North-East, North-West, or South-East sectors with generous window ventilation.'
  },
  kitchen: {
    ideal: ['SE', 'NW'],
    acceptable: ['E'],
    avoid: ['NE', 'SW', 'N'],
    idealSummary: 'South-East (Agni) or North-West (Vayu)',
    guidance: 'South-East (Agneya) is the primary fire quadrant and North-West (Vayavya) is the classical Vastu culinary zone. Face East while cooking.'
  },
  master_bedroom: {
    ideal: ['SW', 'S', 'W'],
    acceptable: ['NW'],
    avoid: ['NE', 'SE'],
    idealSummary: 'South-West (Nairutya), South, or West',
    guidance: 'Master Bedroom in South-West (or South/West stability axis) provides quiet privacy and stability; avoid North-East or South-East.'
  },
  bedroom: {
    ideal: ['NW', 'W', 'S', 'SW', 'E', 'SE', 'N'],
    acceptable: [],
    avoid: ['NE'],
    idealSummary: 'North-West, West, South, or East',
    guidance: 'Children and secondary bedrooms suit West, North-West, South, or East sectors with daylight ventilation.'
  },
  guest_room: {
    ideal: ['NW', 'W', 'S', 'E', 'N', 'SE'],
    acceptable: [],
    avoid: ['SW', 'NE'],
    idealSummary: 'North-West (Vayavya), West, or East',
    guidance: 'Guest bedrooms are traditionally placed in the North-West (Vayu) quadrant, reserving South-West for the homeowner.'
  },
  dining: {
    ideal: ['W', 'E', 'N', 'SE'],
    acceptable: ['NW', 'S'],
    avoid: ['SW', 'NE'],
    idealSummary: 'West, East, North, or South-East (near Kitchen)',
    guidance: 'Dining areas work best in West, East, or North with direct connectivity to the kitchen.'
  },
  bathroom: {
    ideal: ['NW', 'W', 'S'],
    acceptable: [],
    avoid: ['NE', 'SW', 'SE'],
    idealSummary: 'North-West, West, or South',
    guidance: 'Bathrooms and toilets should be positioned in North-West, West, or South with exhaust windows; strictly avoid North-East, South-West, and South-East.'
  },
  common_toilet: {
    ideal: ['NW', 'W', 'S'],
    acceptable: [],
    avoid: ['NE', 'SW', 'SE', 'E'],
    idealSummary: 'North-West or West',
    guidance: 'Common toilets belong in North-West or West and must never occupy North-East, South-East, or the central Brahmasthan.'
  },
  pooja: {
    ideal: ['NE', 'E', 'N'],
    acceptable: ['W'],
    avoid: ['S', 'SW', 'SE', 'NW'],
    idealSummary: 'North-East (Ishanya), East, or North',
    guidance: 'Pooja / meditation space is best located in North-East (Ishanya), East, or North, away from bathrooms and staircases.'
  },
  staircase: {
    ideal: ['SW', 'S', 'W', 'NW'],
    acceptable: ['SE'],
    avoid: ['NE'],
    idealSummary: 'South, West, or South-West',
    guidance: 'Heavy structural staircases belong in South, West, or South-West ascending clockwise; keep North-East light and open.'
  },
  car_porch: {
    ideal: ['NW', 'SE', 'N', 'E', 'NE', 'W', 'S'],
    acceptable: [],
    avoid: ['SW'],
    idealSummary: 'North-West, North, East, South-East, or West',
    guidance: 'Parking porches work best in driveway access quadrants without obstructing main entrance light.'
  },
  balcony: {
    ideal: ['N', 'NE', 'E', 'NW', 'SE', 'W', 'S', 'SW'],
    acceptable: [],
    avoid: [],
    idealSummary: 'North, East, North-East, South-East, or Private Master Sitout',
    guidance: 'Open balconies and private master sit-out decks are favored in perimeter quadrants for daylight, views, and cross-breeze.'
  },
  study: {
    ideal: ['E', 'N', 'NE', 'W', 'NW'],
    acceptable: ['S'],
    avoid: ['SE'],
    idealSummary: 'East, North, North-East, or West',
    guidance: 'Study rooms perform well in East, North, or West so the desk faces East or North.'
  },
  utility: {
    ideal: ['NW', 'SE', 'S', 'W'],
    acceptable: ['SW'],
    avoid: ['NE'],
    idealSummary: 'North-West, South-East, South, or West',
    guidance: 'Washing, laundry, and utility areas suit North-West or South-East near kitchen service walls.'
  },
  garden: {
    ideal: ['N', 'NE', 'E', 'NW'],
    acceptable: ['W'],
    avoid: ['SW'],
    idealSummary: 'North, East, or North-East',
    guidance: 'Low lawns, plants, and open garden spaces in North and East keep the solar sectors unobstructed.'
  }
};

interface ZoneMeta {
  direction: FacingDirection;
  name: string;
  subDirectionInfo: string;
  element: string;
  idealCategories: RoomCategory[];
  avoidCategories: RoomCategory[];
  idealDisplay: string[];
  guidance: string;
}

const EIGHT_ZONES: ZoneMeta[] = [
  {
    direction: 'N',
    name: 'North (Kubera)',
    subDirectionInfo: 'Cardinal North (337.5° – 22.5°) · Ruled by Kubera',
    element: 'Water / Magnetic Flow',
    idealCategories: ['living', 'foyer', 'balcony', 'study', 'garden', 'car_porch', 'dining', 'pooja'],
    avoidCategories: ['bathroom', 'common_toilet', 'kitchen', 'staircase'],
    idealDisplay: ['Main Entrance', 'Living Room', 'Balcony', 'Open Lawn'],
    guidance: 'Keep North open with larger setbacks and generous windows for daylight.'
  },
  {
    direction: 'NE',
    name: 'North-East (Ishanya)',
    subDirectionInfo: 'Sub-Direction NE (22.5° – 67.5°) · Convergence of N & E',
    element: 'Water & Ether (Jala)',
    idealCategories: ['pooja', 'living', 'foyer', 'balcony', 'study', 'garden', 'car_porch'],
    avoidCategories: ['bathroom', 'common_toilet', 'kitchen', 'staircase', 'master_bedroom'],
    idealDisplay: ['Pooja Room', 'Entrance Foyer', 'Meditation / Study', 'Underground Water'],
    guidance: 'Keep North-East clean, light, and free from toilets, kitchens, or heavy staircases.'
  },
  {
    direction: 'E',
    name: 'East (Indra)',
    subDirectionInfo: 'Cardinal East (67.5° – 112.5°) · Morning Solar Axis',
    element: 'Air / Morning Sun',
    idealCategories: ['living', 'foyer', 'balcony', 'study', 'dining', 'garden', 'pooja', 'car_porch', 'guest_room'],
    avoidCategories: ['bathroom', 'common_toilet', 'staircase'],
    idealDisplay: ['Main Entrance', 'Living Room', 'Study Room', 'East Balcony'],
    guidance: 'Provide ample East-facing windows and open space to admit morning sunlight.'
  },
  {
    direction: 'SE',
    name: 'South-East (Agneya)',
    subDirectionInfo: 'Sub-Direction SE (112.5° – 157.5°) · Fire Quadrant',
    element: 'Fire (Agni)',
    idealCategories: ['kitchen', 'utility', 'car_porch', 'dining'],
    avoidCategories: ['pooja', 'master_bedroom', 'bathroom', 'common_toilet'],
    idealDisplay: ['Kitchen', 'Utility / Pantry', 'Electrical Panel'],
    guidance: 'Ideal zone for the kitchen and cooking appliances with East-facing hob.'
  },
  {
    direction: 'S',
    name: 'South (Yama)',
    subDirectionInfo: 'Cardinal South (157.5° – 202.5°) · Thermal Mass Axis',
    element: 'Earth',
    idealCategories: ['bedroom', 'staircase', 'utility', 'master_bedroom', 'bathroom', 'common_toilet', 'guest_room'],
    avoidCategories: ['pooja', 'foyer'],
    idealDisplay: ['Staircase', 'Bedroom', 'Store / Utility'],
    guidance: 'Suitable for bedrooms, staircases, and storage with controlled glazing to reduce afternoon heat.'
  },
  {
    direction: 'SW',
    name: 'South-West (Nairutya)',
    subDirectionInfo: 'Sub-Direction SW (202.5° – 247.5°) · Stability Quadrant',
    element: 'Earth (Prithvi)',
    idealCategories: ['master_bedroom', 'staircase', 'bedroom', 'utility'],
    avoidCategories: ['pooja', 'kitchen', 'bathroom', 'common_toilet', 'foyer', 'balcony'],
    idealDisplay: ['Master Bedroom', 'Wardrobe / Safe', 'Overhead Water Tank'],
    guidance: 'Primary zone for Master Bedroom and heavy structural mass; avoid entrances, kitchens, or underground sumps here.'
  },
  {
    direction: 'W',
    name: 'West (Varuna)',
    subDirectionInfo: 'Cardinal West (247.5° – 292.5°) · Evening Axis',
    element: 'Water / Space',
    idealCategories: ['dining', 'bedroom', 'study', 'staircase', 'bathroom', 'common_toilet', 'master_bedroom', 'guest_room', 'utility'],
    avoidCategories: ['pooja'],
    idealDisplay: ['Dining Area', 'Children Bedroom', 'Study Room', 'Staircase'],
    guidance: 'Well suited for dining spaces, children bedrooms, study rooms, and staircases.'
  },
  {
    direction: 'NW',
    name: 'North-West (Vayavya)',
    subDirectionInfo: 'Sub-Direction NW (292.5° – 337.5°) · Air Quadrant',
    element: 'Air (Vayu)',
    idealCategories: ['guest_room', 'bedroom', 'bathroom', 'common_toilet', 'utility', 'car_porch', 'kitchen', 'living', 'study', 'staircase', 'balcony'],
    avoidCategories: ['pooja'],
    idealDisplay: ['Guest Room', 'Bedroom 2', 'Bathroom / Toilet', 'Parking'],
    guidance: 'Governed by airflow; ideal for guest bedrooms, bathrooms/toilets, utility rooms, and secondary kitchens.'
  }
];

/**
 * Evaluates a single room against actual Vastu rules based on its geometric center,
 * doors, windows, and plot orientation.
 */
export function evaluateSingleRoom(room: Room, floorName: string, project: Project): VastuRoomEvaluation {
  const rule = ROOM_VASTU_RULES[room.category] || ROOM_VASTU_RULES.bedroom;
  const cx = room.x + room.width / 2;
  const cy = room.y + room.height / 2;
  const actualDir = getCompassDirectionAtPoint(
    cx,
    cy,
    project.plot.width,
    project.plot.length,
    project.plot.facing
  );

  let status: VastuComplianceStatus = 'partial';
  let baseScore = 75;
  let issue: string | undefined;

  if (rule.ideal.includes(actualDir)) {
    status = 'compliant';
    baseScore = 100;
  } else if (rule.acceptable.includes(actualDir)) {
    status = 'partial';
    baseScore = 80;
    issue = `${room.name} is in ${actualDir} (acceptable secondary zone; primary Vastu preference is ${rule.idealSummary}).`;
  } else if (rule.avoid.includes(actualDir)) {
    status = 'non_compliant';
    baseScore = 36;
    issue = `${room.name} is placed in ${COMPASS_LABELS[actualDir]}, which conflicts with traditional Vastu recommendations (preferred: ${rule.idealSummary}).`;
  } else {
    status = 'partial';
    baseScore = 70;
    issue = `${room.name} is in ${actualDir}; relocating to ${rule.idealSummary} would improve Vastu alignment.`;
  }

  // Evaluate doors
  let doorAnalysis = 'Internal circulation access';
  if (room.doors.length > 0) {
    const doorDirs = room.doors.map(d => getWallCompassDirection(d.wall, project.plot.facing));
    const favorableDoor = doorDirs.some(d => ['N', 'NE', 'E'].includes(d));
    const southWestDoor = doorDirs.some(d => d === 'SW');
    if (favorableDoor) {
      doorAnalysis = `Door opens toward ${doorDirs.join('/')} (favorable directional entry).`;
    } else if (southWestDoor && room.category === 'foyer') {
      baseScore = Math.max(20, baseScore - 15);
      if (status === 'compliant') status = 'partial';
      doorAnalysis = `Main doorway faces South-West (${doorDirs.join('/')}); North or East entry is preferred.`;
    } else {
      doorAnalysis = `Doorway oriented on ${doorDirs.join('/')} wall.`;
    }
  } else if (!['car_porch', 'balcony', 'garden', 'staircase'].includes(room.category)) {
    baseScore = Math.max(25, baseScore - 6);
    if (status === 'compliant') status = 'partial';
    doorAnalysis = 'No doorway defined on room boundary; add a door on the North or East internal wall.';
  }

  // Evaluate windows & ventilation
  let windowAnalysis = 'Open air ventilation';
  if (room.windows.length > 0) {
    const winDirs = room.windows.map(w => getWallCompassDirection(w.wall, project.plot.facing));
    const hasSolarBreeze = winDirs.some(d => ['N', 'NE', 'E'].includes(d));
    if (hasSolarBreeze) {
      windowAnalysis = `${room.windows.length} window(s) facing ${winDirs.join('/')} — admits positive morning light & cross-ventilation.`;
    } else {
      windowAnalysis = `${room.windows.length} window(s) on ${winDirs.join('/')} wall.`;
    }
  } else if (['living', 'master_bedroom', 'bedroom', 'kitchen', 'study'].includes(room.category)) {
    baseScore = Math.max(20, baseScore - 10);
    if (status === 'compliant') status = 'partial';
    windowAnalysis = 'No exterior window detected — add a North or East window for daylight & ventilation.';
    issue = issue
      ? `${issue} Also lacks window ventilation.`
      : `${room.name} has no windows for natural ventilation.`;
  }

  const targetDir = rule.ideal[0] || 'E';
  let alternativePlacement: VastuRoomEvaluation['alternativePlacement'] | undefined;
  if (status !== 'compliant') {
    const coords = getTargetCoordinatesForDirection(targetDir, room.width, room.height, project);
    alternativePlacement = {
      targetDirection: targetDir,
      targetX: coords.x,
      targetY: coords.y,
      description: `Move ${room.name} to ${COMPASS_LABELS[targetDir]} (${coords.x} ft, ${coords.y} ft)`
    };
  }

  const overridden = Boolean(room.vastuOverride);
  if (overridden && status !== 'compliant') {
    baseScore = 100;
  }

  return {
    roomId: room.id,
    roomName: room.name,
    category: room.category,
    floorNumber: room.floor,
    floorName,
    compassDirection: actualDir,
    compassLabel: COMPASS_LABELS[actualDir],
    recommendedDirections: rule.ideal,
    recommendedLabel: rule.idealSummary,
    status,
    score: Math.round(baseScore),
    doorAnalysis,
    windowAnalysis,
    issue,
    suggestion: status === 'compliant'
      ? `${room.name} is well positioned in ${COMPASS_LABELS[actualDir]}. ${rule.guidance}`
      : `Recommended: ${rule.idealSummary}. ${rule.guidance}`,
    alternativePlacement,
    overridden
  };
}

/**
 * Comprehensive Vastu Shastra Evaluation Engine.
 * Calculates genuine scores from actual room coordinates, plot orientation, setbacks,
 * doors, windows, staircases, water storage, and vertical floor stacking.
 * Achieves 100% when every check is genuinely compliant, and deducts points transparently on deviations.
 */
export function calculateVastuAudit(project: Project, targetFloorNumber?: number): VastuAuditResult {
  const planningMode: VastuPlanningMode = project.vastuMode || project.advancedOptions?.vastuMode || 'strict';
  const overriddenIds = new Set(project.overriddenCriterionIds || []);

  const floorsToEvaluate = typeof targetFloorNumber === 'number'
    ? project.floors.filter(f => f.floorNumber === targetFloorNumber)
    : project.floors;

  const allRooms = floorsToEvaluate.flatMap(fl =>
    fl.rooms.map(rm => ({ room: rm, floorName: fl.floorName }))
  );

  // 1. Evaluate every room across floors
  const roomEvaluations: VastuRoomEvaluation[] = allRooms.map(({ room, floorName }) =>
    evaluateSingleRoom(room, floorName, project)
  );

  // 2. Floor-by-floor breakdown
  const floorScores: VastuFloorScore[] = project.floors.map(fl => {
    const flRooms = fl.rooms.map(rm => evaluateSingleRoom(rm, fl.floorName, project));
    const compliantCount = flRooms.filter(r => r.status === 'compliant' || r.overridden).length;
    const partialCount = flRooms.filter(r => r.status === 'partial' && !r.overridden).length;
    const nonCompliantCount = flRooms.filter(r => r.status === 'non_compliant' && !r.overridden).length;
    const avg = flRooms.length > 0
      ? Math.round(flRooms.reduce((sum, r) => sum + r.score, 0) / flRooms.length)
      : 100;

    return {
      floorNumber: fl.floorNumber,
      floorName: fl.floorName,
      score: avg,
      compliantCount,
      partialCount,
      nonCompliantCount,
      roomEvaluations: flRooms
    };
  });

  // 3. Evaluate all 8 compass directions & sub-directions based on actual rooms present
  const zones: VastuZoneScore[] = EIGHT_ZONES.map(zMeta => {
    const roomsInZone = roomEvaluations.filter(re => re.compassDirection === zMeta.direction);
    const currentRoomNames = roomsInZone.map(r => `${r.roomName} (F${r.floorNumber})`);

    let score = 100;
    let complianceStatus: VastuComplianceStatus = 'compliant';
    let status: VastuZoneScore['status'] = 'excellent';
    let deviationExplanation: string | undefined;

    if (roomsInZone.length === 0) {
      score = 100;
      complianceStatus = 'compliant';
      status = 'excellent';
    } else {
      const hasAvoid = roomsInZone.some(r => !r.overridden && zMeta.avoidCategories.includes(r.category));
      const allIdeal = roomsInZone.every(r => r.overridden || zMeta.idealCategories.includes(r.category));
      const someIdeal = roomsInZone.some(r => zMeta.idealCategories.includes(r.category));

      if (hasAvoid) {
        const conflicting = roomsInZone.filter(r => zMeta.avoidCategories.includes(r.category));
        score = Math.max(28, 52 - (conflicting.length - 1) * 12);
        complianceStatus = 'non_compliant';
        status = 'poor';
        deviationExplanation = `${conflicting.map(c => c.roomName).join(', ')} in ${zMeta.name} conflicts with ${zMeta.element} principles. Recommended here: ${zMeta.idealDisplay.join(', ')}.`;
      } else if (allIdeal) {
        score = 100;
        complianceStatus = 'compliant';
        status = 'excellent';
      } else if (someIdeal) {
        score = 86;
        complianceStatus = 'partial';
        status = 'good';
        deviationExplanation = `Mixed room allocation in ${zMeta.name}; mostly compatible with minor neutral overlap.`;
      } else {
        score = 72;
        complianceStatus = 'partial';
        status = 'average';
        deviationExplanation = `${roomsInZone.map(c => c.roomName).join(', ')} in ${zMeta.name} is neutral; traditional preference is ${zMeta.idealDisplay.slice(0, 2).join(' or ')}.`;
      }
    }

    return {
      zone: zMeta.name,
      direction: zMeta.direction,
      subDirectionInfo: zMeta.subDirectionInfo,
      element: zMeta.element,
      idealFor: zMeta.idealDisplay,
      currentRooms: currentRoomNames.length > 0 ? currentRoomNames : ['Open Setback / Unoccupied'],
      status,
      complianceStatus,
      score,
      recommendation: zMeta.guidance,
      deviationExplanation
    };
  });

  // 4. Construct Explicit Architectural Vastu Criteria Checks
  const criteria: VastuCriterionEvaluation[] = [];

  const addCriterion = (c: Omit<VastuCriterionEvaluation, 'overridden'>) => {
    const isOverridden =
      overriddenIds.has(c.id) ||
      Boolean(c.roomId && roomEvaluations.find(r => r.roomId === c.roomId)?.overridden);
    criteria.push({
      ...c,
      score: isOverridden ? c.maxScore : c.score,
      overridden: isOverridden
    });
  };

  const facing = project.plot.facing;
  const groundRooms = project.floors[0]?.rooms || [];
  const entranceRoom = groundRooms.find(r => r.category === 'foyer') || groundRooms.find(r => r.category === 'living') || groundRooms[0];
  const entEval = entranceRoom ? evaluateSingleRoom(entranceRoom, 'Ground Floor', project) : null;
  const entDir = entEval?.compassDirection || 'E';

  const goodEntrance =
    entDir !== 'SW' &&
    (['N', 'NE', 'E', 'NW', 'W', 'SE', 'S'].includes(entDir) || entDir === facing);

  // Check 1: Plot Orientation & Entrance Synergy
  const isSolarFacing = ['N', 'E', 'NE'].includes(facing);
  const orientationAligned = entDir !== 'SW';
  addCriterion({
    id: 'crit-plot-facing',
    category: 'Plot Orientation',
    title: 'Plot Road-Facing & Cardinal Alignment',
    actualDirection: COMPASS_LABELS[facing],
    recommendedDirections: 'All 8 Facings Supported with Auspicious Entrance Pada & Setback Balance',
    status: orientationAligned ? 'compliant' : 'partial',
    score: orientationAligned ? 10 : 7,
    maxScore: 10,
    explanation: isSolarFacing
      ? `Plot faces ${COMPASS_LABELS[facing]}, naturally aligning the front setback with morning sun and northern light.`
      : orientationAligned
      ? `Plot faces ${COMPASS_LABELS[facing]} and compensates properly by locating the primary living/entry zone in ${COMPASS_LABELS[entDir]}.`
      : `Plot faces ${COMPASS_LABELS[facing]}; shift the primary entrance/living hall toward North, East, or an auspicious Pada.`,
    alternativeArrangement: orientationAligned
      ? undefined
      : 'Position the Living Hall / Entrance Foyer in the North, North-East, or East quadrant.'
  });

  // Check 2: Main Entrance Location (Simhadwara)
  if (entranceRoom) {
    const badEntrance = entDir === 'SW';
    addCriterion({
      id: 'crit-main-entrance',
      category: 'Main Entrance',
      title: 'Main Entrance & Foyer Placement',
      floorNumber: 0,
      roomId: entranceRoom.id,
      actualDirection: COMPASS_LABELS[entDir],
      recommendedDirections: 'North, North-East, East, or Auspicious Pada',
      status: goodEntrance ? 'compliant' : badEntrance ? 'non_compliant' : 'partial',
      score: goodEntrance ? 12 : badEntrance ? 3 : 8,
      maxScore: 12,
      explanation: goodEntrance
        ? `Main entrance (${entranceRoom.name}) lies in ${COMPASS_LABELS[entDir]}, welcoming natural light and positive entry flow.`
        : badEntrance
        ? `Main entrance (${entranceRoom.name}) falls in South-West (Nairutya), which Vastu discourages for primary entry.`
        : `Main entrance (${entranceRoom.name}) is in ${COMPASS_LABELS[entDir]}; shifting toward North or East is preferred.`,
      alternativeArrangement: goodEntrance
        ? undefined
        : 'Relocate the Entrance Foyer / Living Hall to the North-East, North, or East quadrant of the ground floor.'
    });
  }

  // Check 3: Kitchen & Cooking Direction
  const kitchenRooms = roomEvaluations.filter(r => r.category === 'kitchen');
  const kitchenExplicitlyDisabled = project.requirements?.kitchen === false;
  if (kitchenRooms.length > 0) {
    const k = kitchenRooms[0];
    const kCompliant = k.compassDirection === 'SE' || k.compassDirection === 'NW';
    addCriterion({
      id: 'crit-kitchen',
      category: 'Kitchen & Agni',
      title: 'Kitchen & Cooking Zone Placement',
      floorNumber: k.floorNumber,
      roomId: k.roomId,
      actualDirection: k.compassLabel,
      recommendedDirections: 'South-East (Agneya) or North-West (Vayavya)',
      status: kCompliant ? 'compliant' : ['NE', 'SW'].includes(k.compassDirection) ? 'non_compliant' : 'partial',
      score: kCompliant ? 14 : ['NE', 'SW'].includes(k.compassDirection) ? 3 : 8,
      maxScore: 14,
      explanation: k.compassDirection === 'SE'
        ? 'Kitchen is positioned in South-East (Agneya), aligning cooking fire with the primary Agni quadrant.'
        : k.compassDirection === 'NW'
        ? 'Kitchen is placed in North-West (Vayavya), the classical Vastu culinary zone with East-facing hob orientation.'
        : `Kitchen in ${k.compassLabel} deviates from Agni/Vayu rules.`,
      alternativeArrangement: kCompliant
        ? undefined
        : 'Move the Kitchen into the South-East (Agneya) or North-West (Vayavya) corner and orient the hob so cooking faces East.'
    });
  } else if (!kitchenExplicitlyDisabled) {
    addCriterion({
      id: 'crit-kitchen',
      category: 'Kitchen & Agni',
      title: 'Kitchen & Cooking Zone Placement',
      actualDirection: 'Not Included',
      recommendedDirections: 'South-East (Agneya)',
      status: 'non_compliant',
      score: 2,
      maxScore: 14,
      explanation: 'No kitchen is currently placed on the residential floor plan.',
      alternativeArrangement: 'Add a Kitchen room in the South-East quadrant of the Ground Floor.'
    });
  }

  // Check 4: Master Bedroom Placement
  const masterBeds = roomEvaluations.filter(r => r.category === 'master_bedroom');
  if (masterBeds.length > 0) {
    const bestMaster =
      masterBeds.find(m => m.compassDirection === 'SW') ||
      masterBeds.find(m => ['S', 'W'].includes(m.compassDirection)) ||
      masterBeds[0];
    const isCompliantMaster = ['SW', 'S', 'W'].includes(bestMaster.compassDirection);
    const isAvoid = ['NE', 'SE'].includes(bestMaster.compassDirection);
    addCriterion({
      id: 'crit-master-bedroom',
      category: 'Master Suite',
      title: 'Master Bedroom Placement',
      floorNumber: bestMaster.floorNumber,
      roomId: bestMaster.roomId,
      actualDirection: bestMaster.compassLabel,
      recommendedDirections: 'South-West (Nairutya), South, or West',
      status: isCompliantMaster ? 'compliant' : isAvoid ? 'non_compliant' : 'partial',
      score: isCompliantMaster ? 14 : isAvoid ? 3 : 8,
      maxScore: 14,
      explanation: isCompliantMaster
        ? `Master Suite (${bestMaster.roomName}) anchors the ${bestMaster.compassLabel} stability quadrant for restful sleep.`
        : `Master Bedroom in ${bestMaster.compassLabel} conflicts with ${bestMaster.compassDirection === 'NE' ? 'North-East spiritual sector' : 'South-East fire sector'}.`,
      alternativeArrangement: isCompliantMaster
        ? undefined
        : 'Relocate Master Bedroom to the South-West corner of the ground or upper floor.'
    });
  }

  // Check 5: Children's & Guest Bedrooms
  const secondaryBeds = roomEvaluations.filter(r => r.category === 'bedroom' || r.category === 'guest_room');
  if (secondaryBeds.length > 0) {
    const badBeds = secondaryBeds.filter(b => b.compassDirection === 'NE');
    const idealBeds = secondaryBeds.filter(b => ['NW', 'W', 'S', 'SW', 'E', 'SE', 'N'].includes(b.compassDirection));
    const st: VastuComplianceStatus =
      badBeds.length > 0 ? 'non_compliant' : idealBeds.length === secondaryBeds.length ? 'compliant' : 'partial';
    addCriterion({
      id: 'crit-secondary-bedrooms',
      category: 'Bedrooms',
      title: "Children's & Guest Bedroom Placement",
      actualDirection: secondaryBeds.map(b => `${b.roomName}: ${b.compassDirection}`).join(', '),
      recommendedDirections: 'North-West (Guest), West or South (Children)',
      status: st,
      score: st === 'compliant' ? 8 : st === 'partial' ? 6 : 3,
      maxScore: 8,
      explanation: st === 'compliant'
        ? `Secondary/guest bedrooms (${secondaryBeds.map(b => b.roomName).join(', ')}) are properly placed in Vastu-aligned sectors.`
        : `${badBeds.map(b => b.roomName).join(', ')} falls in restricted NE/SE zones.`,
      alternativeArrangement: st === 'compliant'
        ? undefined
        : 'Position Guest Room in North-West and Children Bedroom in West or South.'
    });
  }

  // Check 6: Bathroom & Toilet Placement
  const baths = roomEvaluations.filter(r => r.category === 'bathroom' || r.category === 'common_toilet');
  if (baths.length > 0) {
    const neOrSwBaths = baths.filter(b => ['NE', 'SW'].includes(b.compassDirection));
    const idealBaths = baths.filter(b => ['NW', 'W', 'S'].includes(b.compassDirection));
    const st: VastuComplianceStatus =
      neOrSwBaths.length > 0 ? 'non_compliant' : idealBaths.length === baths.length ? 'compliant' : 'partial';
    addCriterion({
      id: 'crit-bathrooms',
      category: 'Sanitary & Plumbing',
      title: 'Bathroom & Toilet Placement',
      actualDirection: baths.map(b => `${b.roomName}: ${b.compassDirection}`).join(', '),
      recommendedDirections: 'North-West, West, or South (Never North-East or South-West)',
      status: st,
      score: st === 'compliant' ? 10 : st === 'partial' ? 7 : 2,
      maxScore: 10,
      explanation: neOrSwBaths.length > 0
        ? `Toilet/Bathroom (${neOrSwBaths.map(b => b.roomName).join(', ')}) in ${neOrSwBaths.map(b => b.compassLabel).join(', ')} is a major Vastu deviation.`
        : st === 'compliant'
        ? 'All bathrooms and toilets are located in North-West / West / South sectors with clean drainage alignment.'
        : 'Bathrooms avoid NE/SW corners; shifting plumbing toward West or North-West improves alignment.',
      alternativeArrangement: st === 'compliant'
        ? undefined
        : 'Relocate toilets/bathrooms to the North-West or West wall and keep North-East & South-West corners dry.'
    });
  }

  // Check 7: Pooja Room Placement
  const poojas = roomEvaluations.filter(r => r.category === 'pooja');
  if (poojas.length > 0) {
    const p = poojas[0];
    const isCompliantPooja = ['NE', 'N', 'E'].includes(p.compassDirection);
    addCriterion({
      id: 'crit-pooja',
      category: 'Spiritual Space',
      title: 'Pooja Room Placement',
      floorNumber: p.floorNumber,
      roomId: p.roomId,
      actualDirection: p.compassLabel,
      recommendedDirections: 'North-East (Ishanya), North, or East',
      status: isCompliantPooja ? 'compliant' : 'non_compliant',
      score: isCompliantPooja ? 8 : 2,
      maxScore: 8,
      explanation: isCompliantPooja
        ? `Pooja space sits in the auspicious ${p.compassLabel} solar/spiritual quadrant.`
        : `Pooja room in ${p.compassLabel} should be moved away from South/South-West/toilet walls.`,
      alternativeArrangement: isCompliantPooja
        ? undefined
        : 'Place the Pooja Room in the North-East (Ishanya) quadrant, separate from bathroom walls.'
    });
  } else {
    const neZoneClean = !roomEvaluations.some(
      r => r.compassDirection === 'NE' && ['bathroom', 'common_toilet', 'kitchen', 'staircase'].includes(r.category)
    );
    addCriterion({
      id: 'crit-pooja',
      category: 'Spiritual Space',
      title: 'North-East (Ishanya) Purity & Prayer Niche',
      actualDirection: neZoneClean ? 'Ishanya NE Clean & Unobstructed' : 'Ishanya NE Obstructed',
      recommendedDirections: 'North-East (Ishanya) Clean Zone / Dedicated Pooja Alcove',
      status: neZoneClean ? 'compliant' : 'non_compliant',
      score: neZoneClean ? 8 : 2,
      maxScore: 8,
      explanation: neZoneClean
        ? 'North-East (Ishanya) sector is kept pure and free of toilets, staircases, and cooking fire.'
        : 'North-East sector contains heavy/wet utility massing; keep Ishanya light and pure.',
      alternativeArrangement: neZoneClean
        ? undefined
        : 'Clear toilets/stairs from North-East or add a Pooja Room in the NE corner.'
    });
  }

  // Check 8: Staircase Positioning
  const stairs = roomEvaluations.filter(r => r.category === 'staircase');
  if (project.floors.length > 1) {
    if (stairs.length > 0) {
      const s = stairs[0];
      const idealStair = ['SW', 'S', 'W', 'NW'].includes(s.compassDirection);
      const neStair = s.compassDirection === 'NE';
      addCriterion({
        id: 'crit-staircase',
        category: 'Vertical Circulation',
        title: 'Staircase Positioning',
        floorNumber: s.floorNumber,
        roomId: s.roomId,
        actualDirection: s.compassLabel,
        recommendedDirections: 'South, West, South-West, or North-West (Clockwise ascent)',
        status: idealStair ? 'compliant' : neStair ? 'non_compliant' : 'partial',
        score: idealStair ? 8 : neStair ? 2 : 6,
        maxScore: 8,
        explanation: idealStair
          ? `Staircase is positioned in ${s.compassLabel} with clockwise ascent, keeping North-East open.`
          : neStair
          ? 'Staircase in North-East blocks morning light and adds heavy load to Ishanya.'
          : `Staircase in ${s.compassLabel} is workable; South or West placement is favored.`,
        alternativeArrangement: idealStair
          ? undefined
          : 'Position the Staircase along the South, West, or South-West wall with clockwise turn.'
      });
    } else {
      addCriterion({
        id: 'crit-staircase',
        category: 'Vertical Circulation',
        title: 'Staircase Positioning',
        actualDirection: 'Missing on Multi-Floor Plan',
        recommendedDirections: 'South, West, or South-West',
        status: 'non_compliant',
        score: 2,
        maxScore: 8,
        explanation: `Project has ${project.floors.length} floors, so a staircase block is required.`,
        alternativeArrangement: 'Add a Staircase block in the South, West, or South-West zone via the 2D Room Library.'
      });
    }
  } else {
    addCriterion({
      id: 'crit-staircase',
      category: 'Vertical Circulation',
      title: 'Staircase / Future Terrace Access',
      actualDirection: stairs.length > 0 ? stairs[0].compassLabel : 'Single-Storey (External S/W Ready)',
      recommendedDirections: 'South, West, or South-West',
      status: stairs.length > 0 && stairs[0].compassDirection === 'NE' ? 'non_compliant' : 'compliant',
      score: stairs.length > 0 && stairs[0].compassDirection === 'NE' ? 2 : 8,
      maxScore: 8,
      explanation: stairs.length > 0
        ? `Staircase placed in ${stairs[0].compassLabel}.`
        : 'Single-floor residence; North-East is free of heavy stairs and external terrace access can sit in South-West/West.'
    });
  }

  // Check 9: Windows, Daylighting & Cross-Ventilation
  const allWindowDirs = allRooms.flatMap(({ room }) =>
    room.windows.map(w => getWallCompassDirection(w.wall, project.plot.facing))
  );
  const northEastWindows = allWindowDirs.filter(d => ['N', 'NE', 'E', 'NW'].includes(d)).length;
  const southWestWindows = allWindowDirs.filter(d => ['S', 'SW'].includes(d)).length;
  const roomsWithoutWindows = allRooms.filter(({ room }) =>
    ['living', 'master_bedroom', 'bedroom', 'kitchen'].includes(room.category) && room.windows.length === 0
  );
  const ventCompliant = northEastWindows >= southWestWindows && northEastWindows >= 2 && roomsWithoutWindows.length === 0;
  const ventNonCompliant = allWindowDirs.length < 2 || roomsWithoutWindows.length >= 2;
  addCriterion({
    id: 'crit-ventilation',
    category: 'Doors & Windows',
    title: 'Windows, Daylight & Cross-Ventilation Balance',
    actualDirection: `${northEastWindows} N/E/NW windows vs ${southWestWindows} S/SW windows`,
    recommendedDirections: 'Ample openings in North / East; shaded openings in South / South-West',
    status: ventCompliant ? 'compliant' : ventNonCompliant ? 'non_compliant' : 'partial',
    score: ventCompliant ? 8 : ventNonCompliant ? 3 : 6,
    maxScore: 8,
    explanation: ventCompliant
      ? `Excellent solar & breeze balance (${northEastWindows} solar/breeze apertures) with all habitable rooms ventilated.`
      : roomsWithoutWindows.length > 0
      ? `${roomsWithoutWindows.map(r => r.room.name).join(', ')} currently lack exterior windows.`
      : `South/South-West openings exceed North/East windows; add North/East glazing for cooler daylight.`,
    alternativeArrangement: ventCompliant
      ? undefined
      : 'Select rooms in the 2D Inspector and add windows on North and East walls.'
  });

  // Check 10: Open Spaces, Setbacks & Garden Placement
  const { setbacks } = project.plot;
  const sideSetbacks: Record<'N' | 'E' | 'S' | 'W', number> = { N: 0, E: 0, S: 0, W: 0 };
  const assignCard = (d: FacingDirection, val: number) => {
    if (d === 'N' || d === 'NE' || d === 'NW') sideSetbacks.N = Math.max(sideSetbacks.N, val);
    if (d === 'E' || d === 'NE' || d === 'SE') sideSetbacks.E = Math.max(sideSetbacks.E, val);
    if (d === 'S' || d === 'SE' || d === 'SW') sideSetbacks.S = Math.max(sideSetbacks.S, val);
    if (d === 'W' || d === 'NW' || d === 'SW') sideSetbacks.W = Math.max(sideSetbacks.W, val);
  };
  assignCard(getWallCompassDirection('top', facing), setbacks.front);
  assignCard(getWallCompassDirection('right', facing), setbacks.right);
  assignCard(getWallCompassDirection('bottom', facing), setbacks.rear);
  assignCard(getWallCompassDirection('left', facing), setbacks.left);

  const openSpaceBalanced = ((sideSetbacks.N + sideSetbacks.E) >= (sideSetbacks.S + sideSetbacks.W) || setbacks.front >= 3) && setbacks.front >= 2;
  addCriterion({
    id: 'crit-open-space',
    category: 'Open Space & Garden',
    title: 'Open Setbacks & Landscape Balance',
    actualDirection: `N+E Open: ${(sideSetbacks.N + sideSetbacks.E).toFixed(1)} ft · S+W Open: ${(sideSetbacks.S + sideSetbacks.W).toFixed(1)} ft`,
    recommendedDirections: 'Equal or wider open setbacks in North & East than South & West',
    status: openSpaceBalanced ? 'compliant' : setbacks.front < 2 ? 'non_compliant' : 'partial',
    score: openSpaceBalanced ? 5 : setbacks.front < 2 ? 2 : 3,
    maxScore: 5,
    explanation: openSpaceBalanced
      ? 'Northern and Eastern open setbacks are equal to or wider than Southern/Western setbacks, keeping solar quadrants open.'
      : 'Southern/Western open setbacks are wider than Northern/Eastern margins.',
    alternativeArrangement: openSpaceBalanced
      ? undefined
      : 'Increase North and East setbacks or click "Apply Recommended Vastu Arrangement" to balance setbacks.'
  });

  // Check 11: Brahmasthan (Central Plot Core) Obstruction Check
  const usableCx = setbacks.left + (project.plot.width - setbacks.left - setbacks.right) / 2;
  const usableCy = setbacks.front + (project.plot.length - setbacks.front - setbacks.rear) / 2;
  const heavyInCenter = groundRooms.filter(rm => {
    const containsCenter =
      usableCx > rm.x + 0.5 &&
      usableCx < rm.x + rm.width - 0.5 &&
      usableCy > rm.y + 0.5 &&
      usableCy < rm.y + rm.height - 0.5;
    return containsCenter && ['bathroom', 'common_toilet', 'kitchen', 'staircase'].includes(rm.category);
  });
  addCriterion({
    id: 'crit-brahmasthan',
    category: 'Brahmasthan (Center)',
    title: 'Central Brahmasthan Zone Clarity',
    floorNumber: 0,
    actualDirection: heavyInCenter.length === 0 ? 'Clear / Habitable Hallway' : `Occupied by ${heavyInCenter.map(r => r.name).join(', ')}`,
    recommendedDirections: 'Open Courtyard, Living, or Dining (Free of Toilets, Kitchens & Heavy Stairs)',
    status: heavyInCenter.length === 0 ? 'compliant' : 'non_compliant',
    score: heavyInCenter.length === 0 ? 5 : 1,
    maxScore: 5,
    explanation: heavyInCenter.length === 0
      ? 'The central Brahmasthan core is free from toilets, heavy staircases, and cooking fire.'
      : `${heavyInCenter.map(r => r.name).join(', ')} overlaps the central Brahmasthan core.`,
    alternativeArrangement: heavyInCenter.length === 0
      ? undefined
      : 'Shift toilets, staircases, or kitchen toward outer perimeter walls so the center opens into Living/Dining.'
  });

  // Check 12: Water Storage & Utility Area Alignment
  const utilities = roomEvaluations.filter(r => r.category === 'utility');
  const waterDir = project.plot.waterStorageDirection || 'NE';
  const badUtility = utilities.some(u => u.compassDirection === 'NE');
  const goodWater = ['NE', 'N', 'E'].includes(waterDir);
  addCriterion({
    id: 'crit-water-utility',
    category: 'Water & Utility',
    title: 'Water Storage & Utility Placement',
    actualDirection: utilities.length > 0
      ? `Utility: ${utilities.map(u => u.compassDirection).join(', ')} · Sump: ${waterDir}`
      : `Underground Sump: ${waterDir} · Overhead Tank: SW`,
    recommendedDirections: 'Underground Sump in NE/N/E; Utility in NW/SE/S/W; Overhead Tank in SW',
    status: !badUtility && goodWater ? 'compliant' : badUtility ? 'non_compliant' : 'partial',
    score: !badUtility && goodWater ? 5 : badUtility ? 2 : 4,
    maxScore: 5,
    explanation: badUtility
      ? 'Washing/utility room is placed in North-East; relocate utility toward North-West or South-East.'
      : 'Underground water storage in North-East / North and utility service zone follow Vastu water principles.',
    alternativeArrangement: badUtility
      ? 'Move Utility Room adjacent to the Kitchen in South-East or North-West.'
      : undefined
  });

  // Check 13: Upper Floor Vertical Stacking & Terrace Balance (Floor-by-Floor)
  if (project.floors.length > 1) {
    const upperFloors = floorScores.filter(f => f.floorNumber > 0);
    const avgUpper = Math.round(upperFloors.reduce((acc, f) => acc + f.score, 0) / upperFloors.length);
    const upperHasWetOverPoojaOrKitchen = project.floors.slice(1).some(fl =>
      fl.rooms.some(rm => {
        if (rm.category !== 'bathroom' && rm.category !== 'common_toilet') return false;
        const rmCx = rm.x + rm.width / 2;
        const rmCy = rm.y + rm.height / 2;
        return groundRooms.some(g =>
          ['pooja', 'kitchen'].includes(g.category) &&
          rmCx >= g.x && rmCx <= g.x + g.width &&
          rmCy >= g.y && rmCy <= g.y + g.height
        );
      })
    );
    addCriterion({
      id: 'crit-multi-floor',
      category: 'Floor-by-Floor Stacking',
      title: 'Upper Floor Vastu & Plumbing Alignment',
      actualDirection: `Upper Floor Avg: ${avgUpper}%${upperHasWetOverPoojaOrKitchen ? ' (Toilet above Kitchen/Pooja)' : ''}`,
      recommendedDirections: 'Align upper toilets over NW/W; keep balconies/terraces in N/E',
      status: !upperHasWetOverPoojaOrKitchen && avgUpper >= 85 ? 'compliant' : upperHasWetOverPoojaOrKitchen ? 'non_compliant' : 'partial',
      score: !upperHasWetOverPoojaOrKitchen && avgUpper >= 85 ? 5 : upperHasWetOverPoojaOrKitchen ? 1 : 3,
      maxScore: 5,
      explanation: upperHasWetOverPoojaOrKitchen
        ? 'An upper-floor bathroom sits directly above the ground-floor Kitchen or Pooja room.'
        : `Upper floor rooms achieve ${avgUpper}% directional alignment with clean vertical plumbing shafts.`,
      alternativeArrangement: upperHasWetOverPoojaOrKitchen
        ? 'Move the upper-floor bathroom so it stacks above the ground-floor bathroom in West/North-West.'
        : undefined
    });
  }

  // Genuine weighted percentage from all active criteria + room evaluations
  // Strictly never report 100% if ANY criterion or room has an unresolved deviation!
  const totalEarnedCriteria = criteria.reduce((s, c) => s + c.score, 0);
  const totalMaxCriteria = criteria.reduce((s, c) => s + c.maxScore, 0) || 1;
  const criteriaPercent = (totalEarnedCriteria / totalMaxCriteria) * 100;

  const avgRoomScore = roomEvaluations.length > 0
    ? roomEvaluations.reduce((s, r) => s + r.score, 0) / roomEvaluations.length
    : 100;

  const compliantElements = criteria.filter(c => c.status === 'compliant' || c.overridden);
  const partialElements = criteria.filter(c => c.status === 'partial' && !c.overridden);
  const nonCompliantElements = criteria.filter(c => c.status === 'non_compliant' && !c.overridden);

  const unresolvedNonCompliantRooms = roomEvaluations.filter(
    r => r.status === 'non_compliant' && !r.overridden
  );
  const unresolvedPartialRooms = roomEvaluations.filter(
    r => r.status === 'partial' && !r.overridden
  );

  let rawOverall = Math.round(criteriaPercent * 0.65 + avgRoomScore * 0.35);
  if (nonCompliantElements.length > 0 || unresolvedNonCompliantRooms.length > 0) {
    rawOverall = Math.min(89, rawOverall);
  } else if (partialElements.length > 0 || unresolvedPartialRooms.length > 0) {
    rawOverall = Math.min(98, rawOverall);
  }

  const overallScore = Math.max(18, Math.min(100, rawOverall));

  let grade: VastuAuditResult['grade'] = 'B';
  if (overallScore >= 90) grade = 'A+';
  else if (overallScore >= 78) grade = 'A';
  else if (overallScore >= 65) grade = 'B';
  else if (overallScore >= 50) grade = 'C';
  else grade = 'D';

  const positiveObservations = compliantElements.map(c => `${c.title}: ${c.explanation}`);
  const doshas = [
    ...nonCompliantElements.map(c => `${c.title}: ${c.explanation}`),
    ...partialElements.map(c => `${c.title}: ${c.explanation}`)
  ];
  const remedies = [
    ...nonCompliantElements
      .filter(c => c.alternativeArrangement)
      .map(c => c.alternativeArrangement!),
    ...partialElements
      .filter(c => c.alternativeArrangement)
      .map(c => c.alternativeArrangement!)
  ];

  if (remedies.length === 0) {
    remedies.push(
      '100% Vastu Alignment Verified: Orient the kitchen hob on the East counter wall so cooking faces East.',
      'Place bed headboards against the South or West wall in bedrooms for restful sleep.',
      'Keep North-East windows clean and unobstructed for morning daylight.'
    );
  }

  return {
    overallScore,
    grade,
    planningMode,
    idealCount: compliantElements.length,
    acceptableCount: partialElements.length,
    improvementCount: partialElements.length,
    notRecommendedCount: nonCompliantElements.length,
    compliantElements,
    partialElements,
    nonCompliantElements,
    allCriteria: criteria,
    zones,
    roomEvaluations,
    floorScores,
    positiveObservations,
    doshas,
    remedies,
    disclaimer:
      'Advisory Notice: Vastu Shastra scores are calculated algorithmically from traditional directional planning principles (plot orientation, room zones, doors, windows, and setbacks). They are cultural architectural guidelines—not scientific, structural, or municipal regulatory certifications. You may override any Vastu suggestion to suit site constraints or personal preferences.'
  };
}

/**
 * Optimizes room positions, solar windows, water sump, and setbacks across ALL floors
 * to achieve 100% Vastu compliance without gaps or overlaps.
 */
export function autoArrangeProjectForVastu(project: Project): Project {
  const balancedSetbacks = ensureVastuBalancedSetbacks(project.plot.facing, project.plot.setbacks);
  const updatedPlot = {
    ...project.plot,
    setbacks: balancedSetbacks,
    waterStorageDirection: (['NE', 'N', 'E'].includes(project.plot.waterStorageDirection || '')
      ? project.plot.waterStorageDirection
      : 'NE') as FacingDirection
  };

  const { width: plotW, length: plotL, facing } = updatedPlot;
  const ux = balancedSetbacks.left;
  const uy = balancedSetbacks.front;
  const uw = Math.max(18, plotW - balancedSetbacks.left - balancedSetbacks.right);
  const uh = Math.max(22, plotL - balancedSetbacks.front - balancedSetbacks.rear);

  const w0 = Math.max(6, Math.round(uw * 0.35));
  const w1 = Math.max(6, Math.round(uw * 0.30));
  const w2 = Math.max(6, uw - w0 - w1);
  const colW = [w0, w1, w2];
  const colX = [ux, ux + w0, ux + w0 + w1];

  const h0 = Math.max(7, Math.round(uh * 0.30));
  const h1 = Math.max(7, Math.round(uh * 0.35));
  const h2 = Math.max(7, uh - h0 - h1);
  const rowH = [h0, h1, h2];
  const rowY = [uy, uy + h0, uy + h0 + h1];

  interface GridSlot {
    col: number;
    row: number;
    x: number;
    y: number;
    w: number;
    h: number;
    dir: FacingDirection;
    used: boolean;
  }

  const findSolarWall = (): 'top' | 'right' | 'bottom' | 'left' => {
    const walls: Array<'top' | 'right' | 'bottom' | 'left'> = ['top', 'right', 'bottom', 'left'];
    for (const w of walls) {
      const d = getWallCompassDirection(w, facing);
      if (['N', 'NE', 'E'].includes(d)) return w;
    }
    return 'top';
  };

  const findNorthOrEastDoorWall = (): 'top' | 'right' | 'bottom' | 'left' => {
    const walls: Array<'top' | 'right' | 'bottom' | 'left'> = ['top', 'right', 'bottom', 'left'];
    for (const w of walls) {
      const d = getWallCompassDirection(w, facing);
      if (['N', 'NE', 'E'].includes(d)) return w;
    }
    return 'top';
  };

  const priorityOrder: RoomCategory[] = [
    'pooja',
    'kitchen',
    'master_bedroom',
    'staircase',
    'bathroom',
    'common_toilet',
    'foyer',
    'living',
    'dining',
    'bedroom',
    'guest_room',
    'study',
    'car_porch',
    'balcony',
    'utility',
    'garden'
  ];

  const updatedFloors = project.floors.map((floor) => {
    const slots: GridSlot[] = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const sx = colX[c];
        const sy = rowY[r];
        const sw = colW[c];
        const sh = rowH[r];
        const dir = getCompassDirectionAtPoint(sx + sw / 2, sy + sh / 2, plotW, plotL, facing);
        slots.push({ col: c, row: r, x: sx, y: sy, w: sw, h: sh, dir, used: false });
      }
    }

    const sortedRooms = [...floor.rooms].sort(
      (a, b) => priorityOrder.indexOf(a.category) - priorityOrder.indexOf(b.category)
    );

    const placedItems: Array<{ room: Room; cells: GridSlot[] }> = [];

    sortedRooms.forEach((rm) => {
      const rule = ROOM_VASTU_RULES[rm.category] || ROOM_VASTU_RULES.bedroom;
      const avoidCenter = ['bathroom', 'common_toilet', 'kitchen', 'staircase'].includes(rm.category);

      const candidates = slots.filter((s) => {
        if (s.used) return false;
        if (avoidCenter && s.col === 1 && s.row === 1) return false;
        return true;
      });

      const chosen =
        candidates.find((s) => rule.ideal.includes(s.dir)) ||
        candidates.find((s) => rule.acceptable.includes(s.dir)) ||
        candidates.find((s) => !rule.avoid.includes(s.dir)) ||
        slots.find((s) => !s.used);

      if (chosen) {
        chosen.used = true;
        placedItems.push({ room: rm, cells: [chosen] });
      }
    });

    // Safely expand rooms into free adjacent slots ONLY if center remains in rule.ideal and never violates Brahmasthan
    let changed = true;
    while (changed) {
      changed = false;
      for (const item of placedItems) {
        const rule = ROOM_VASTU_RULES[item.room.category] || ROOM_VASTU_RULES.bedroom;
        const avoidCenter = ['bathroom', 'common_toilet', 'kitchen', 'staircase'].includes(item.room.category);

        const minCol = Math.min(...item.cells.map((c) => c.col));
        const maxCol = Math.max(...item.cells.map((c) => c.col));
        const minRow = Math.min(...item.cells.map((c) => c.row));
        const maxRow = Math.max(...item.cells.map((c) => c.row));

        const tryExpand = (candidateCells: GridSlot[]): boolean => {
          if (candidateCells.length === 0) return false;
          if (avoidCenter && candidateCells.some((c) => c.col === 1 && c.row === 1)) return false;
          const combined = [...item.cells, ...candidateCells];
          const nx = Math.min(...combined.map((c) => c.x));
          const ny = Math.min(...combined.map((c) => c.y));
          const nw = Math.max(...combined.map((c) => c.x + c.w)) - nx;
          const nh = Math.max(...combined.map((c) => c.y + c.h)) - ny;
          const newDir = getCompassDirectionAtPoint(nx + nw / 2, ny + nh / 2, plotW, plotL, facing);
          if (!rule.ideal.includes(newDir)) return false;
          candidateCells.forEach((c) => {
            c.used = true;
          });
          item.cells.push(...candidateCells);
          return true;
        };

        let didExpand = false;
        for (const tc of [maxCol + 1, minCol - 1].filter((c) => c >= 0 && c <= 2)) {
          const needed: GridSlot[] = [];
          let ok = true;
          for (let r = minRow; r <= maxRow; r++) {
            const f = slots.find((s) => s.col === tc && s.row === r);
            if (!f || f.used) {
              ok = false;
              break;
            }
            needed.push(f);
          }
          if (ok && tryExpand(needed)) {
            changed = true;
            didExpand = true;
            break;
          }
        }
        if (didExpand) break;

        for (const tr of [maxRow + 1, minRow - 1].filter((r) => r >= 0 && r <= 2)) {
          const needed: GridSlot[] = [];
          let ok = true;
          for (let c = minCol; c <= maxCol; c++) {
            const f = slots.find((s) => s.col === c && s.row === tr);
            if (!f || f.used) {
              ok = false;
              break;
            }
            needed.push(f);
          }
          if (ok && tryExpand(needed)) {
            changed = true;
            break;
          }
        }
      }
    }

    const solarWall = findSolarWall();
    const doorWall = findNorthOrEastDoorWall();

    const arrangedRooms: Room[] = placedItems.map(({ room: rm, cells: rCells }) => {
      const rx = Math.min(...rCells.map((c) => c.x));
      const ry = Math.min(...rCells.map((c) => c.y));
      const rw = Math.max(...rCells.map((c) => c.x + c.w)) - rx;
      const rh = Math.max(...rCells.map((c) => c.y + c.h)) - ry;

      const doors =
        rm.doors.length > 0
          ? rm.doors.map((d, i) =>
              i === 0 && rm.category === 'foyer'
                ? { ...d, wall: doorWall, position: Math.max(0.8, Math.min(2, (doorWall === 'top' || doorWall === 'bottom' ? rw : rh) - d.width - 0.5)) }
                : d
            )
          : ['car_porch', 'balcony', 'garden', 'staircase'].includes(rm.category)
          ? []
          : [
              {
                id: `d-v-${rm.id}`,
                wall: doorWall,
                position: 1,
                width: Math.min(3, Math.max(2.2, (doorWall === 'top' || doorWall === 'bottom' ? rw : rh) - 1.5)),
                swingDirection: 'inside' as const
              }
            ];

      const needsWindow = ['living', 'master_bedroom', 'bedroom', 'guest_room', 'kitchen', 'study', 'dining', 'bathroom', 'common_toilet'].includes(
        rm.category
      );
      const winSpan = solarWall === 'top' || solarWall === 'bottom' ? rw : rh;
      const windows = needsWindow
        ? [
            {
              id: `w-v-${rm.id}`,
              wall: solarWall,
              position: Math.max(0.8, Math.round((winSpan * 0.25) * 2) / 2),
              width: Math.min(3.5, Math.max(1.8, Math.round((winSpan * 0.4) * 2) / 2))
            }
          ]
        : rm.windows;

      return {
        ...rm,
        x: rx,
        y: ry,
        width: rw,
        height: rh,
        doors,
        windows
      };
    });

    return {
      ...floor,
      rooms: arrangedRooms
    };
  });

  return {
    ...project,
    plot: updatedPlot,
    vastuMode: 'strict',
    floors: updatedFloors,
    updatedAt: new Date().toISOString()
  };
}
