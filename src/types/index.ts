export type MeasurementUnit = 'ft' | 'm';

export type FacingDirection = 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW';

export type VastuPlanningMode = 'strict' | 'flexible' | 'custom';

export type RoomCategory = 
  | 'living'
  | 'master_bedroom'
  | 'bedroom'
  | 'guest_room'
  | 'kitchen'
  | 'dining'
  | 'bathroom'
  | 'common_toilet'
  | 'balcony'
  | 'pooja'
  | 'staircase'
  | 'car_porch'
  | 'study'
  | 'utility'
  | 'foyer'
  | 'garden';

export type FlooringType = 'hardwood' | 'marble' | 'ceramic_tile' | 'slate' | 'granite' | 'carpet';

export interface FurnitureItem {
  id: string;
  type: 'bed' | 'sofa' | 'dining_table' | 'kitchen_counter' | 'tv_unit' | 'wardrobe' | 'desk' | 'toilet' | 'sink' | 'car' | 'plant';
  name: string;
  x: number; // offset relative to room top-left in feet/meters
  y: number;
  width: number;
  height: number;
  rotation: number; // in degrees
}

export interface WindowItem {
  id: string;
  wall: 'top' | 'bottom' | 'left' | 'right';
  position: number; // offset along the wall
  width: number;
}

export interface DoorItem {
  id: string;
  wall: 'top' | 'bottom' | 'left' | 'right';
  position: number; // offset along the wall
  width: number;
  swingDirection: 'inside' | 'outside';
}

export interface Room {
  id: string;
  name: string;
  category: RoomCategory;
  floor: number; // 0 = Ground, 1 = First, etc.
  x: number; // position in feet/meters from plot origin (inside setbacks)
  y: number;
  width: number;
  height: number;
  color: string;
  flooring: FlooringType;
  wallColor?: string;
  furniture: FurnitureItem[];
  windows: WindowItem[];
  doors: DoorItem[];
  notes?: string;
  vastuOverride?: boolean; // Allows user to explicitly override Vastu suggestion for this room
}

export interface PlotSetbacks {
  front: number;
  rear: number;
  left: number;
  right: number;
}

export interface PlotDetails {
  width: number; // Frontage width
  length: number; // Depth length
  unit: MeasurementUnit;
  facing: FacingDirection;
  setbacks: PlotSetbacks;
  shape: 'rectangular' | 'corner_plot';
  roadWidth?: number;
  waterStorageDirection?: FacingDirection;
}

export interface FloorData {
  floorNumber: number;
  floorName: string;
  rooms: Room[];
  wallHeight: number; // in feet (standard 10ft) or meters (3m)
  wallThickness: number; // in feet (standard 0.75ft = 9 inches) or meters (0.23m)
}

export type VastuComplianceStatus = 'compliant' | 'partial' | 'non_compliant';

export interface VastuCriterionEvaluation {
  id: string;
  category: string;
  title: string;
  floorNumber?: number;
  actualDirection: string;
  recommendedDirections: string;
  status: VastuComplianceStatus;
  score: number;
  maxScore: number;
  explanation: string;
  alternativeArrangement?: string;
  roomId?: string;
  overridden?: boolean;
}

export interface VastuRoomEvaluation {
  roomId: string;
  roomName: string;
  category: RoomCategory;
  floorNumber: number;
  floorName: string;
  compassDirection: FacingDirection;
  compassLabel: string;
  recommendedDirections: FacingDirection[];
  recommendedLabel: string;
  status: VastuComplianceStatus;
  score: number;
  doorAnalysis: string;
  windowAnalysis: string;
  issue?: string;
  suggestion: string;
  alternativePlacement?: {
    targetDirection: FacingDirection;
    targetX: number;
    targetY: number;
    description: string;
  };
  overridden?: boolean;
}

export interface VastuZoneScore {
  zone: string;
  direction: FacingDirection;
  subDirectionInfo: string;
  element: string;
  idealFor: string[];
  currentRooms: string[];
  status: 'excellent' | 'good' | 'average' | 'poor';
  complianceStatus: VastuComplianceStatus;
  score: number;
  recommendation: string;
  deviationExplanation?: string;
}

export interface VastuFloorScore {
  floorNumber: number;
  floorName: string;
  score: number;
  compliantCount: number;
  partialCount: number;
  nonCompliantCount: number;
  roomEvaluations: VastuRoomEvaluation[];
}

export interface VastuAuditResult {
  overallScore: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  planningMode: VastuPlanningMode;
  idealCount: number; // compliant count
  acceptableCount: number; // partially compliant count
  improvementCount: number; // partial / minor deviations
  notRecommendedCount: number; // non-compliant count
  compliantElements: VastuCriterionEvaluation[];
  partialElements: VastuCriterionEvaluation[];
  nonCompliantElements: VastuCriterionEvaluation[];
  allCriteria: VastuCriterionEvaluation[];
  zones: VastuZoneScore[];
  roomEvaluations: VastuRoomEvaluation[];
  floorScores: VastuFloorScore[];
  positiveObservations: string[];
  doshas: string[];
  remedies: string[];
  disclaimer: string;
}

export type FloorPlanStyle =
  | 'Modern'
  | 'Traditional'
  | 'Minimal'
  | 'Luxury'
  | 'ModernTraditional'
  | 'PremiumVilla';
export type StaircasePosition = 'NE' | 'NW' | 'SE' | 'SW' | 'S' | 'W';
export type KitchenPositionPreference = 'SE' | 'NW' | 'other';
export type BudgetRange = 'Low' | 'Medium' | 'High' | 'Luxury';

export interface ProjectRequirements {
  numBedrooms: number;
  numWashrooms: number;
  livingRoom: boolean;
  diningArea: boolean;
  kitchen: boolean;
  carParking: boolean;
  poojaRoom: boolean;
  utilityArea: boolean;
  balcony: boolean;
  additionalFeatures: string[];
}

export type HouseLayoutType = 'standard' | 'duplex' | 'triplex_villa';

export interface DuplexFloorOptions {
  internalStaircase: boolean;
  doubleHeightCutout: boolean;
  upperFamilyLounge: boolean;
  walkInWardrobe: boolean;
  privateSitoutBalcony: boolean;
}

export interface SecondFloorOptions {
  bedrooms: number;
  washrooms: number;
  homeTheater: boolean;
  gymStudio: boolean;
  homeLibrary: boolean;
  skyTerrace: boolean;
  entertainmentPantry: boolean;
}

export interface ThirdFloorOptions {
  penthouseStudio: boolean;
  meditationYogaDeck: boolean;
  rooftopGarden: boolean;
  solarLaundryUtility: boolean;
  washrooms: number;
  openStarDeck: boolean;
}

export interface AdvancedOptions {
  floorPlanStyle: FloorPlanStyle;
  staircasePosition: StaircasePosition;
  kitchenPreference: KitchenPositionPreference;
  budgetRange: BudgetRange;
  vastuMode: VastuPlanningMode;
  strictVastu: boolean;
  allowAlternatives: boolean;
  showRemedies: boolean;
  houseLayoutType?: HouseLayoutType;
  duplexOptions?: DuplexFloorOptions;
  secondFloorOptions?: SecondFloorOptions;
  thirdFloorOptions?: ThirdFloorOptions;
}

export interface Project {
  id: string;
  title: string;
  clientName: string;
  architectName: string;
  thumbnailUrl?: string;
  createdAt: string;
  updatedAt: string;
  plot: PlotDetails;
  floors: FloorData[];
  activeFloorNumber: number;
  houseLayoutType?: HouseLayoutType;
  bhkType?: string;
  vastuMode?: VastuPlanningMode;
  overriddenCriterionIds?: string[];
  requirements?: ProjectRequirements;
  advancedOptions?: AdvancedOptions;
  notes?: string;
  estimatedCostPerSqFt?: number;
  currency?: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: 'Architect' | 'Client' | 'Civil Engineer' | 'Student';
  preferredUnit: MeasurementUnit;
  currency: string;
  avatar?: string;
}

export interface AIChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type AppScreen = 
  | 'login'
  | 'dashboard'
  | 'setup_plot'
  | 'setup_requirements'
  | 'setup_advanced'
  | 'blueprint_2d'
  | 'threed'
  | 'vastu_analysis'
  | 'room_analysis'
  | 'reports'
  | 'saved_projects'
  | 'settings';
