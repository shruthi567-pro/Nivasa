import React, { useState } from 'react';
import {
  Project,
  FacingDirection,
  FloorPlanStyle,
  StaircasePosition,
  KitchenPositionPreference,
  BudgetRange,
  VastuPlanningMode,
  HouseLayoutType,
  DuplexFloorOptions,
  SecondFloorOptions,
  ThirdFloorOptions
} from '../../types';
import { generateArchitecturalFloorPlan } from '../../services/blueprintGenerator';
import { getNorthAngleOnCanvas, COMPASS_LABELS, ensureVastuBalancedSetbacks } from '../../services/vastuEngine';
import {
  Compass,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  Check,
  ShieldCheck,
  Droplets,
  Layers,
  AlertTriangle,
  Ruler
} from 'lucide-react';
import { APP_IMAGES } from '../../assets/projectImages';

interface ProjectSetupStepperProps {
  onPlanGenerated: (project: Project) => void;
  onCancel: () => void;
}

const EIGHT_DIRECTIONS: Array<{ id: FacingDirection; label: string; arrow: string }> = [
  { id: 'N', label: 'North', arrow: '↑' },
  { id: 'NE', label: 'North-East', arrow: '↗' },
  { id: 'E', label: 'East', arrow: '→' },
  { id: 'SE', label: 'South-East', arrow: '↘' },
  { id: 'S', label: 'South', arrow: '↓' },
  { id: 'SW', label: 'South-West', arrow: '↙' },
  { id: 'W', label: 'West', arrow: '←' },
  { id: 'NW', label: 'North-West', arrow: '↖' }
];

const PLANNING_STYLE_OPTIONS: Array<{
  id: FloorPlanStyle;
  title: string;
  badge: string;
  swatch: string;
  desc: string;
}> = [
  {
    id: 'Luxury',
    title: 'Modern Luxury',
    badge: 'Luxury Cutaway',
    swatch: 'bg-amber-300 border-amber-500',
    desc: 'Italian veined marble floors, dark-walnut timber siding, brushed gold trims & floor-to-ceiling glass.'
  },
  {
    id: 'Minimal',
    title: 'Minimalist Contemporary',
    badge: 'Clean & Open',
    swatch: 'bg-slate-200 border-slate-400',
    desc: 'Alabaster micro-cement walls, frameless glass, pale birch wood & clutter-free open layout.'
  },
  {
    id: 'Traditional',
    title: 'Traditional Indian',
    badge: 'Heritage Vastu',
    swatch: 'bg-orange-700 border-amber-700',
    desc: 'Warm sandstone masonry, sloped terracotta roof tiles, carved teakwood joinery & Athangudi floors.'
  },
  {
    id: 'ModernTraditional',
    title: 'Modern Traditional',
    badge: 'Fusion Living',
    swatch: 'bg-amber-700 border-amber-900',
    desc: 'Harmonious blend of clean modern cantilevered geometry with rich carved teakwood & warm terracotta accents.'
  },
  {
    id: 'PremiumVilla',
    title: 'Premium Villa',
    badge: 'Grand Estate',
    swatch: 'bg-emerald-700 border-emerald-900',
    desc: 'Statuario waterfall marble slabs, smoked oak timber decks, double-height atriums & champagne brass.'
  },
  {
    id: 'Modern',
    title: 'Modern Architecture',
    badge: 'Contemporary',
    swatch: 'bg-slate-800 border-emerald-500',
    desc: 'Crisp architectural stucco, anodized charcoal curtain wall frames, warm oak planks & glass balconies.'
  }
];

export const ProjectSetupStepper: React.FC<ProjectSetupStepperProps> = ({
  onPlanGenerated,
  onCancel
}) => {
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);

  // Step 1: Plot Details & House Type
  const [plotWidth, setPlotWidth] = useState<number>(30);
  const [plotLength, setPlotLength] = useState<number>(40);
  const [plotShape, setPlotShape] = useState<'rectangular' | 'corner_plot'>('rectangular');
  const [roadWidth, setRoadWidth] = useState<number>(30);
  const [plotFacing, setPlotFacing] = useState<FacingDirection>('N');
  const [numFloors, setNumFloors] = useState<number>(2);
  const [houseLayoutType, setHouseLayoutType] = useState<HouseLayoutType>('duplex');
  const [waterStorageDirection, setWaterStorageDirection] = useState<FacingDirection>('NE');

  // Setbacks
  const [frontSetback, setFrontSetback] = useState<number>(5);
  const [backSetback, setBackSetback] = useState<number>(3);
  const [leftSetback, setLeftSetback] = useState<number>(3);
  const [rightSetback, setRightSetback] = useState<number>(3);

  const maxFront = Math.floor(plotLength * 0.35);
  const maxBack = Math.floor(plotLength * 0.25);
  const maxSide = Math.floor(plotWidth * 0.22);

  const usableW = Math.max(12, plotWidth - leftSetback - rightSetback);
  const usableL = Math.max(14, plotLength - frontSetback - backSetback);
  const buildableArea = usableW * usableL;

  // Step 2: Per-Floor House Requirements (Ground, 1st, 2nd, 3rd+ & Duplex)
  const [activeReqFloorTab, setActiveReqFloorTab] = useState<'ground' | 'first' | 'second' | 'third'>('ground');

  // Ground Floor
  const [numBedrooms, setNumBedrooms] = useState<number>(1);
  const [numWashrooms, setNumWashrooms] = useState<number>(2);
  const [livingRoom, setLivingRoom] = useState<boolean>(true);
  const [diningArea, setDiningArea] = useState<boolean>(true);
  const [kitchen, setKitchen] = useState<boolean>(true);
  const [carParking, setCarParking] = useState<boolean>(true);
  const [poojaRoom, setPoojaRoom] = useState<boolean>(true);
  const [utilityArea, setUtilityArea] = useState<boolean>(true);
  const [balcony] = useState<boolean>(true);

  // First Floor (Standard + Duplex Options)
  const [firstFloorBedrooms, setFirstFloorBedrooms] = useState<number>(2);
  const [firstFloorLounge, setFirstFloorLounge] = useState<boolean>(true);
  const [firstFloorStudy, setFirstFloorStudy] = useState<boolean>(true);
  const [firstFloorBalcony, setFirstFloorBalcony] = useState<boolean>(true);
  const [firstFloorWashrooms, setFirstFloorWashrooms] = useState<number>(2);
  const [firstFloorTerrace, setFirstFloorTerrace] = useState<boolean>(true);

  const [duplexOptions, setDuplexOptions] = useState<DuplexFloorOptions>({
    internalStaircase: true,
    doubleHeightCutout: true,
    upperFamilyLounge: true,
    walkInWardrobe: true,
    privateSitoutBalcony: true
  });

  // Second Floor (G+2) Distinct Options
  const [secondFloorOptions, setSecondFloorOptions] = useState<SecondFloorOptions>({
    bedrooms: 1,
    washrooms: 1,
    homeTheater: true,
    gymStudio: true,
    homeLibrary: true,
    skyTerrace: true,
    entertainmentPantry: true
  });

  // Third+ Floor (G+3 / G+4 Penthouse & Rooftop) Distinct Options
  const [thirdFloorOptions, setThirdFloorOptions] = useState<ThirdFloorOptions>({
    penthouseStudio: true,
    meditationYogaDeck: true,
    rooftopGarden: true,
    solarLaundryUtility: true,
    washrooms: 1,
    openStarDeck: true
  });

  const [additionalFeatures, setAdditionalFeatures] = useState<string[]>([
    'Modular Kitchen'
  ]);

  const toggleFeature = (feat: string) => {
    setAdditionalFeatures((prev) =>
      prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]
    );
  };

  // Step 3: Vastu Planning Mode & Advanced Options
  const [vastuMode, setVastuMode] = useState<VastuPlanningMode>('strict');
  const [floorPlanStyle, setFloorPlanStyle] = useState<FloorPlanStyle>('Modern');
  const [hasSelectedPlanningStyle, setHasSelectedPlanningStyle] = useState<boolean>(false);
  const [isStylePromptOpen, setIsStylePromptOpen] = useState<boolean>(false);
  const [isVastuConflictModalOpen, setIsVastuConflictModalOpen] = useState<boolean>(false);
  const [staircasePosition, setStaircasePosition] = useState<StaircasePosition>('SW');
  const [kitchenPreference, setKitchenPreference] = useState<KitchenPositionPreference>('SE');
  const [budgetRange, setBudgetRange] = useState<BudgetRange>('Medium');
  const [allowAlternatives, setAllowAlternatives] = useState<boolean>(true);
  const [showRemedies, setShowRemedies] = useState<boolean>(true);

  const northAngle = getNorthAngleOnCanvas(plotFacing);

  // Detect any Vastu Shastra conflicts in user inputs BEFORE finalizing the plan
  const detectedVastuConflicts = (() => {
    const conflicts: Array<{
      id: string;
      title: string;
      detail: string;
      alternativeLabel: string;
      applyFix: () => void;
    }> = [];

    if (numFloors >= 2 && staircasePosition === 'NE') {
      conflicts.push({
        id: 'stair-ne',
        title: 'Staircase in North-East (Ishanya) Conflicts with Vastu',
        detail:
          'Heavy staircase mass in North-East blocks morning solar flow and burdens the sacred Ishanya water quadrant.',
        alternativeLabel: 'Move Staircase to South-West (SW)',
        applyFix: () => setStaircasePosition('SW')
      });
    }

    if (kitchen && kitchenPreference === 'other') {
      conflicts.push({
        id: 'kitchen-zone',
        title: 'Custom Kitchen Zone Deviates from Agni / Vayu Quadrants',
        detail:
          'Placing the cooking fire outside South-East (Agneya) or North-West (Vayavya) creates a thermal & Vastu conflict.',
        alternativeLabel: 'Place Kitchen in South-East (Agni)',
        applyFix: () => setKitchenPreference('SE')
      });
    }

    if (!['NE', 'N', 'E'].includes(waterStorageDirection)) {
      conflicts.push({
        id: 'sump-zone',
        title: `Underground Water Sump in ${waterStorageDirection} is Sub-Optimal`,
        detail:
          'Classical Vastu places underground water storage in North-East (Ishanya), North, or East.',
        alternativeLabel: 'Move Water Sump to North-East (NE)',
        applyFix: () => setWaterStorageDirection('NE')
      });
    }

    const balancedSb = ensureVastuBalancedSetbacks(plotFacing, {
      front: frontSetback,
      rear: backSetback,
      left: leftSetback,
      right: rightSetback
    });
    if (
      balancedSb.front !== frontSetback ||
      balancedSb.rear !== backSetback ||
      balancedSb.left !== leftSetback ||
      balancedSb.right !== rightSetback
    ) {
      conflicts.push({
        id: 'setback-balance',
        title: 'Setbacks Have Wider Margins in South/West Than North/East',
        detail:
          'Vastu recommends equal or wider open setbacks on the North and East sides than on South and West.',
        alternativeLabel: `Balance Setbacks (F:${balancedSb.front}' R:${balancedSb.rear}' L:${balancedSb.left}' Rt:${balancedSb.right}')`,
        applyFix: () => {
          setFrontSetback(balancedSb.front);
          setBackSetback(balancedSb.rear);
          setLeftSetback(balancedSb.left);
          setRightSetback(balancedSb.right);
        }
      });
    }

    return conflicts;
  })();

  const applyAllVastuFixes = () => {
    if (numFloors >= 2 && staircasePosition === 'NE') setStaircasePosition('SW');
    if (kitchen && kitchenPreference === 'other') setKitchenPreference('SE');
    if (!['NE', 'N', 'E'].includes(waterStorageDirection)) setWaterStorageDirection('NE');
    const balancedSb = ensureVastuBalancedSetbacks(plotFacing, {
      front: frontSetback,
      rear: backSetback,
      left: leftSetback,
      right: rightSetback
    });
    setFrontSetback(balancedSb.front);
    setBackSetback(balancedSb.rear);
    setLeftSetback(balancedSb.left);
    setRightSetback(balancedSb.right);
    if (vastuMode === 'custom') setVastuMode('strict');
  };

  const selectPlanningStyle = (style: FloorPlanStyle) => {
    setFloorPlanStyle(style);
    setHasSelectedPlanningStyle(true);
    if (style === 'Luxury') setBudgetRange('Luxury');
    else if (style === 'Minimal') setBudgetRange('Medium');
    else if (style === 'Traditional') setBudgetRange('High');
    else setBudgetRange('Medium');
  };

  const handleSelectFloorCount = (count: number) => {
    setNumFloors(count);
    if (count === 1) {
      setHouseLayoutType('standard');
      setActiveReqFloorTab('ground');
    } else if (count >= 3 && houseLayoutType === 'duplex') {
      // Keep duplex or allow triplex_villa seamlessly
    }
  };

  const executeGeneratePlan = (chosenStyle: FloorPlanStyle) => {
    const effectiveBudget: BudgetRange =
      chosenStyle === 'Luxury'
        ? 'Luxury'
        : chosenStyle === 'Traditional' && budgetRange === 'Medium'
          ? 'High'
          : budgetRange;

    const totalBeds =
      numBedrooms +
      (numFloors >= 2 ? firstFloorBedrooms : 0) +
      (numFloors >= 3 ? secondFloorOptions.bedrooms : 0) +
      (numFloors >= 4 && thirdFloorOptions.penthouseStudio ? 1 : 0);

    const facingShort = EIGHT_DIRECTIONS.find((d) => d.id === plotFacing)?.label || plotFacing;
    const resolvedBhk =
      houseLayoutType === 'duplex'
        ? 'Duplex'
        : houseLayoutType === 'triplex_villa'
          ? 'Villa'
          : totalBeds >= 4
            ? '4BHK'
            : totalBeds === 3
              ? '3BHK'
              : totalBeds === 2
                ? '2BHK'
                : '1BHK';

    const project = generateArchitecturalFloorPlan({
      title: `${plotWidth}x${plotLength} ${facingShort} ${chosenStyle} ${houseLayoutType === 'duplex' ? 'Duplex' : 'Home'}`,
      clientName: 'Sahana.C.J & Shruthi.M',
      plot: {
        width: plotWidth,
        length: plotLength,
        unit: 'ft',
        facing: plotFacing,
        setbacks: {
          front: frontSetback,
          rear: backSetback,
          left: leftSetback,
          right: rightSetback
        },
        shape: plotShape,
        roadWidth,
        waterStorageDirection
      },
      bhkType: resolvedBhk,
      houseLayoutType,
      floorPlanStyle: chosenStyle,
      floorsCount: numFloors,
      includeLiving: livingRoom,
      includeKitchen: kitchen,
      includePooja: poojaRoom,
      includeBalcony: balcony || firstFloorBalcony,
      includeCarPorch: carParking,
      includeDining: diningArea,
      includeStudy: additionalFeatures.includes('Home Office / Study Room') || firstFloorStudy,
      includeUtility: utilityArea,
      additionalFeatures,
      groundFloorBedrooms: numBedrooms,
      firstFloorBedrooms,
      groundWashrooms: numWashrooms,
      firstFloorWashrooms,
      includeFamilyLounge: firstFloorLounge,
      includeTerrace: firstFloorTerrace,
      duplexOptions,
      secondFloorOptions,
      thirdFloorOptions,
      vastuMode: detectedVastuConflicts.length > 0 && !allowAlternatives ? 'custom' : vastuMode,
      staircasePosition,
      kitchenPreference
    });

    project.thumbnailUrl =
      chosenStyle === 'Traditional'
        ? APP_IMAGES.duplexContemporary
        : chosenStyle === 'Minimal'
          ? APP_IMAGES.urbanCompact
          : chosenStyle === 'Luxury'
            ? APP_IMAGES.villaModern
            : APP_IMAGES.modernHousePlan;
    project.houseLayoutType = houseLayoutType;
    project.vastuMode = detectedVastuConflicts.length > 0 && !allowAlternatives ? 'custom' : vastuMode;
    project.requirements = {
      numBedrooms: totalBeds,
      numWashrooms: numWashrooms + (numFloors >= 2 ? firstFloorWashrooms : 0),
      livingRoom,
      diningArea,
      kitchen,
      carParking,
      poojaRoom,
      utilityArea,
      balcony: balcony || firstFloorBalcony,
      additionalFeatures
    };
    project.advancedOptions = {
      floorPlanStyle: chosenStyle,
      staircasePosition,
      kitchenPreference,
      budgetRange: effectiveBudget,
      vastuMode: project.vastuMode,
      strictVastu: project.vastuMode === 'strict',
      allowAlternatives,
      showRemedies,
      houseLayoutType,
      duplexOptions,
      secondFloorOptions,
      thirdFloorOptions
    };
    project.estimatedCostPerSqFt =
      effectiveBudget === 'Low'
        ? 1800
        : effectiveBudget === 'Medium'
          ? 2200
          : effectiveBudget === 'High'
            ? 2800
            : 3600;
    project.notes = `${chosenStyle} Style · ${
      houseLayoutType === 'duplex'
        ? 'Duplex'
        : houseLayoutType === 'triplex_villa'
          ? 'Triplex Villa'
          : 'Multi-Floor'
    } · ${numFloors} Floor${numFloors > 1 ? 's' : ''} · ${totalBeds} BHK · ${plotFacing}-Facing`;

    setIsStylePromptOpen(false);
    setIsVastuConflictModalOpen(false);
    onPlanGenerated(project);
  };

  const handleRequestGeneratePlan = () => {
    if (!hasSelectedPlanningStyle) {
      setIsStylePromptOpen(true);
      return;
    }
    if (detectedVastuConflicts.length > 0) {
      setIsVastuConflictModalOpen(true);
      return;
    }
    executeGeneratePlan(floorPlanStyle);
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 architect-canvas-bg font-sans flex flex-col items-center">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden flex flex-col md:flex-row min-h-[590px]">
        {/* Left Vertical Stepper Navigation */}
        <div className="w-full md:w-60 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 p-5 flex flex-col justify-between shrink-0">
          <div>
            <h2 className="text-xs uppercase font-mono tracking-wider text-slate-500 mb-5 font-bold">
              NIVASA Plan Wizard
            </h2>

            <div className="grid grid-cols-3 md:grid-cols-1 gap-4 md:space-y-2">
              {[
                { step: 1, title: 'Style, Plot & Storeys', sub: 'Minimal / Luxury / Trad / Modern' },
                { step: 2, title: 'Floor Options', sub: 'G, 1st, 2nd, 3rd+ & Duplex' },
                { step: 3, title: 'Vastu & Finalize', sub: 'Strict / Flexible / Custom' }
              ].map((item) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setCurrentStep(item.step as 1 | 2 | 3)}
                  className="flex items-center gap-3 text-left group"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-colors ${
                      currentStep === item.step
                        ? 'bg-emerald-600 text-white ring-4 ring-emerald-100 shadow-sm'
                        : currentStep > item.step
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {currentStep > item.step ? <Check className="w-4 h-4 text-emerald-700" /> : item.step}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-bold truncate ${
                        currentStep === item.step ? 'text-slate-900' : 'text-slate-500'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="hidden md:block text-[11px] text-slate-400 truncate">{item.sub}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="hidden md:block pt-5 border-t border-slate-200 space-y-3">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5 text-emerald-600" />
                <span>Facing: {COMPASS_LABELS[plotFacing]}</span>
              </div>
              <div className="text-emerald-700 font-medium">
                {numFloors} Floor{numFloors > 1 ? 's' : ''} ·{' '}
                {houseLayoutType === 'duplex'
                  ? 'Duplex House'
                  : houseLayoutType === 'triplex_villa'
                    ? 'Triplex Villa'
                    : 'Standard Multi-Floor'}
              </div>
              <div className="pt-1 border-t border-emerald-200/70 font-bold text-slate-900 flex items-center justify-between">
                <span>Planning Style:</span>
                <span className="px-1.5 py-0.5 rounded bg-slate-900 text-amber-300 text-[10px] font-mono">
                  {floorPlanStyle.toUpperCase()}
                </span>
              </div>
            </div>
            <button
              onClick={onCancel}
              className="text-xs text-slate-500 hover:text-slate-800 font-semibold transition-colors"
            >
              ← Return to Dashboard
            </button>
          </div>
        </div>

        {/* Right Step Content Form */}
        <div className="flex-1 p-5 sm:p-7 flex flex-col justify-between overflow-y-auto bg-white min-w-0">
          {/* STEP 1: Planning Style (Minimal / Luxury / Traditional / Modern), Plot Details & Storeys */}
          {currentStep === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Planning Style, Plot Dimensions &amp; Storeys
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  First select your preferred Planning Style (Minimal, Luxury, Traditional, or Modern), then configure plot dimensions and storeys.
                </p>
              </div>

              {/* Prominent Pre-Generation Planning Style Selector right at the start */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>1. Select House Planning Style (Minimal · Luxury · Traditional · Modern)</span>
                  </label>
                  <span className="text-[11px] text-emerald-700 font-semibold">
                    Shapes your 2D floor plan &amp; realistic 3D house architecture
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {PLANNING_STYLE_OPTIONS.map((st) => {
                    const isSelected = floorPlanStyle === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => selectPlanningStyle(st.id)}
                        className={`p-3 rounded-xl border text-left transition-all ${
                          isSelected
                            ? 'bg-slate-900 text-white border-emerald-500 ring-2 ring-emerald-500/30 shadow-md'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-2">
                            <span className={`w-3 h-3 rounded-full border ${st.swatch}`} />
                            <span className="font-bold text-xs">{st.title}</span>
                          </div>
                          <span
                            className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded font-bold ${
                              isSelected
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isSelected ? 'SELECTED' : st.badge}
                          </span>
                        </div>
                        <p
                          className={`text-[10.5px] mt-1.5 leading-snug ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {st.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Plot Width (ft)
                      </label>
                      <input
                        type="number"
                        min="20"
                        max="100"
                        value={plotWidth}
                        onChange={(e) =>
                          setPlotWidth(Math.max(20, Math.min(100, parseFloat(e.target.value) || 20)))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-sm text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Plot Length (ft)
                      </label>
                      <input
                        type="number"
                        min="25"
                        max="150"
                        value={plotLength}
                        onChange={(e) =>
                          setPlotLength(Math.max(25, Math.min(150, parseFloat(e.target.value) || 25)))
                        }
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-sm text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Plot Shape
                      </label>
                      <select
                        value={plotShape}
                        onChange={(e) => setPlotShape(e.target.value as 'rectangular' | 'corner_plot')}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-xs text-slate-900 font-bold focus:outline-none focus:border-emerald-600"
                      >
                        <option value="rectangular">Rectangular</option>
                        <option value="corner_plot">Corner Plot (2 Roads)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Front Road (ft)
                      </label>
                      <select
                        value={roadWidth}
                        onChange={(e) => setRoadWidth(parseInt(e.target.value, 10))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-2 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:border-emerald-600"
                      >
                        <option value="20">20 ft Road</option>
                        <option value="30">30 ft Road</option>
                        <option value="40">40 ft Road</option>
                        <option value="60">60 ft Avenue</option>
                      </select>
                    </div>
                  </div>

                  {/* All 8 Plot Facing Directions */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Plot Road-Facing Direction (All 8 Directions)
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {EIGHT_DIRECTIONS.map((dir) => (
                        <button
                          key={dir.id}
                          type="button"
                          onClick={() => setPlotFacing(dir.id)}
                          className={`py-2 px-1.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-0.5 ${
                            plotFacing === dir.id
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="font-bold text-sm leading-none">{dir.arrow}</span>
                          <span className="text-[10.5px] font-bold leading-tight">{dir.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Storeys (Ground, 1st, 2nd, 3rd, 4th Floor) */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Number of Floors (Ground, 1st, 2nd, 3rd &amp; 4th Floor)
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[
                        { n: 1, label: 'Ground', sub: '1 Floor' },
                        { n: 2, label: 'G + 1', sub: '1st Floor' },
                        { n: 3, label: 'G + 2', sub: '2nd Floor' },
                        { n: 4, label: 'G + 3', sub: '3rd Floor' },
                        { n: 5, label: 'G + 4', sub: '4th Floor' }
                      ].map((fl) => (
                        <button
                          key={fl.n}
                          type="button"
                          onClick={() => handleSelectFloorCount(fl.n)}
                          className={`py-2 px-1 rounded-xl border text-center transition-all ${
                            numFloors === fl.n
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <div className="text-xs font-extrabold">{fl.label}</div>
                          <div
                            className={`text-[9.5px] ${
                              numFloors === fl.n ? 'text-emerald-100' : 'text-slate-500'
                            }`}
                          >
                            {fl.sub}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* House Configuration Type (Standard vs Duplex vs Triplex Villa) */}
                  {numFloors >= 2 && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-emerald-600" />
                        <span>House Layout Type (Unlocks Custom Floor Options in Next Step)</span>
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {[
                          {
                            id: 'duplex' as HouseLayoutType,
                            title: 'Duplex House',
                            sub: 'Internal Stair & Cutout'
                          },
                          {
                            id: 'standard' as HouseLayoutType,
                            title: 'Standard Floors',
                            sub: 'Independent Levels'
                          },
                          {
                            id: 'triplex_villa' as HouseLayoutType,
                            title: 'Triplex / Villa',
                            sub: 'Theater, Gym & Sky Deck'
                          }
                        ].map((ht) => (
                          <button
                            key={ht.id}
                            type="button"
                            onClick={() => setHouseLayoutType(ht.id)}
                            className={`p-2.5 rounded-xl border text-left transition-all ${
                              houseLayoutType === ht.id
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <div className="text-xs font-bold">{ht.title}</div>
                            <div
                              className={`text-[10px] mt-0.5 ${
                                houseLayoutType === ht.id ? 'text-emerald-100' : 'text-slate-500'
                              }`}
                            >
                              {ht.sub}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Setbacks & Water Sump */}
                  <div className="pt-2 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                          <Ruler className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Setbacks (Front / Rear / Left / Right)</span>
                        </span>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          F:{frontSetback}ft · R:{backSetback}ft · L:{leftSetback}ft · Rt:{rightSetback}ft
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        {/* Front Setback */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold mb-1.5">
                            <span>Front Road</span>
                            <span className="font-mono text-emerald-700 font-extrabold text-sm">{frontSetback} ft</span>
                          </div>
                          <div className="flex items-center justify-between gap-1 bg-white border border-slate-300 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => setFrontSetback((v) => Math.max(1, v - 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Decrease Front Setback"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(15, maxFront)}
                              step={1}
                              value={frontSetback}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v) && v >= 0) setFrontSetback(v);
                              }}
                              className="w-10 bg-transparent text-xs font-mono font-bold text-slate-900 text-center focus:outline-none"
                              title="Front Setback (feet)"
                            />
                            <button
                              type="button"
                              onClick={() => setFrontSetback((v) => Math.min(Math.max(15, maxFront), v + 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Increase Front Setback"
                            >
                              +
                            </button>
                          </div>
                          <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-200/60 justify-center">
                            {[3, 5, 8, 10].map((num) => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setFrontSetback(num)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                  frontSetback === num
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                }`}
                              >
                                {num}&apos;
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Rear Setback */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold mb-1.5">
                            <span>Rear Yard</span>
                            <span className="font-mono text-emerald-700 font-extrabold text-sm">{backSetback} ft</span>
                          </div>
                          <div className="flex items-center justify-between gap-1 bg-white border border-slate-300 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => setBackSetback((v) => Math.max(1, v - 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Decrease Rear Setback"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(12, maxBack)}
                              step={1}
                              value={backSetback}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v) && v >= 0) setBackSetback(v);
                              }}
                              className="w-10 bg-transparent text-xs font-mono font-bold text-slate-900 text-center focus:outline-none"
                              title="Rear Setback (feet)"
                            />
                            <button
                              type="button"
                              onClick={() => setBackSetback((v) => Math.min(Math.max(12, maxBack), v + 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Increase Rear Setback"
                            >
                              +
                            </button>
                          </div>
                          <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-200/60 justify-center">
                            {[2, 3, 4, 5].map((num) => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setBackSetback(num)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                  backSetback === num
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                }`}
                              >
                                {num}&apos;
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Left Setback */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold mb-1.5">
                            <span>Left Side</span>
                            <span className="font-mono text-emerald-700 font-extrabold text-sm">{leftSetback} ft</span>
                          </div>
                          <div className="flex items-center justify-between gap-1 bg-white border border-slate-300 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => setLeftSetback((v) => Math.max(1, v - 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Decrease Left Setback"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(12, maxSide)}
                              step={1}
                              value={leftSetback}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v) && v >= 0) setLeftSetback(v);
                              }}
                              className="w-10 bg-transparent text-xs font-mono font-bold text-slate-900 text-center focus:outline-none"
                              title="Left Setback (feet)"
                            />
                            <button
                              type="button"
                              onClick={() => setLeftSetback((v) => Math.min(Math.max(12, maxSide), v + 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Increase Left Setback"
                            >
                              +
                            </button>
                          </div>
                          <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-200/60 justify-center">
                            {[2, 3, 4, 5].map((num) => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setLeftSetback(num)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                  leftSetback === num
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                }`}
                              >
                                {num}&apos;
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Right Setback */}
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-col focus-within:border-emerald-500 focus-within:ring-1 focus-within:ring-emerald-500 transition-all">
                          <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold mb-1.5">
                            <span>Right Side</span>
                            <span className="font-mono text-emerald-700 font-extrabold text-sm">{rightSetback} ft</span>
                          </div>
                          <div className="flex items-center justify-between gap-1 bg-white border border-slate-300 rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => setRightSetback((v) => Math.max(1, v - 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Decrease Right Setback"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(12, maxSide)}
                              step={1}
                              value={rightSetback}
                              onChange={(e) => {
                                const v = parseInt(e.target.value, 10);
                                if (!isNaN(v) && v >= 0) setRightSetback(v);
                              }}
                              className="w-10 bg-transparent text-xs font-mono font-bold text-slate-900 text-center focus:outline-none"
                              title="Right Setback (feet)"
                            />
                            <button
                              type="button"
                              onClick={() => setRightSetback((v) => Math.min(Math.max(12, maxSide), v + 1))}
                              className="w-6 h-6 flex items-center justify-center rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs"
                              title="Increase Right Setback"
                            >
                              +
                            </button>
                          </div>
                          <div className="flex items-center gap-1 mt-1.5 pt-1 border-t border-slate-200/60 justify-center">
                            {[2, 3, 4, 5].map((num) => (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setRightSetback(num)}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold transition-colors ${
                                  rightSetback === num
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                                }`}
                              >
                                {num}&apos;
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="sm:col-span-5">
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                        <Droplets className="w-3.5 h-3.5 text-sky-600" />
                        <span>Water Sump Zone</span>
                      </label>
                      <select
                        value={waterStorageDirection}
                        onChange={(e) => setWaterStorageDirection(e.target.value as FacingDirection)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1.5 text-xs text-slate-900 font-semibold"
                      >
                        <option value="NE">NE (Ishanya · Best)</option>
                        <option value="N">N (Kubera · Ideal)</option>
                        <option value="E">E (Indra · Good)</option>
                        <option value="NW">NW (Secondary)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Right Live Orientation Preview */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center bg-slate-50 rounded-2xl p-4 border border-slate-200">
                  <span className="text-[11px] font-bold text-slate-700 uppercase font-mono mb-2">
                    Live Orientation &amp; Envelope
                  </span>

                  <div className="relative w-60 h-68 bg-white rounded-xl border-2 border-slate-300 flex flex-col items-center justify-between p-3 shadow-sm overflow-hidden">
                    {/* Top / Front Roadway Indicator with Front Setback */}
                    <div className="w-full bg-slate-800 text-white py-1 text-center text-[10px] font-mono font-bold rounded flex items-center justify-between px-2">
                      <span>{plotFacing} ROADWAY (30ft)</span>
                      <span className="text-emerald-400 bg-slate-900 px-1.5 py-0.5 rounded text-[9px]">Front: {frontSetback}ft</span>
                    </div>

                    <div className="w-full flex-1 my-1.5 bg-emerald-50/80 border-2 border-dashed border-emerald-600 rounded-lg flex flex-col items-center justify-center p-2 relative">
                      {/* Left and Right side setback indicators */}
                      <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[9px] font-mono font-bold text-slate-500 bg-white/90 px-1 py-0.5 rounded shadow-xs border border-slate-200">
                        L: {leftSetback}ft
                      </span>
                      <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] font-mono font-bold text-slate-500 bg-white/90 px-1 py-0.5 rounded shadow-xs border border-slate-200">
                        Rt: {rightSetback}ft
                      </span>

                      <span className="text-emerald-800 font-extrabold text-sm font-mono">
                        {usableW} ft × {usableL} ft
                      </span>
                      <span className="text-[10px] text-emerald-700 font-medium">
                        {buildableArea} sq.ft / Floor × {numFloors}
                      </span>

                      <div className="mt-2 flex flex-col items-center bg-white/95 px-3 py-1.5 rounded-xl border border-slate-200 shadow-sm">
                        <div
                          className="w-8 h-8 relative flex items-center justify-center transition-transform duration-300"
                          style={{ transform: `rotate(${northAngle}deg)` }}
                        >
                          <div className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[12px] border-b-red-600 -translate-y-1" />
                          <span className="absolute -top-1 text-[8px] font-mono font-extrabold text-red-600">
                            N
                          </span>
                        </div>
                        <span className="text-[9px] font-mono text-slate-500 mt-0.5">
                          True North ({northAngle}°)
                        </span>
                      </div>
                    </div>

                    {/* Bottom / Rear Setback Tag */}
                    <div className="text-[10px] font-mono text-slate-600 font-bold flex justify-between items-center w-full bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      <span>W: {plotWidth} ft</span>
                      <span className="text-emerald-700 bg-white px-1.5 py-0.2 rounded border border-slate-200">Rear: {backSetback}ft</span>
                      <span>L: {plotLength} ft</span>
                    </div>
                  </div>

                  <div className="mt-3 w-full p-2 bg-emerald-50 rounded-lg border border-emerald-200 text-[11px] text-emerald-800 flex items-center justify-center gap-1.5 font-medium">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Total Built-up ~<strong>{(buildableArea * numFloors).toLocaleString()} sq.ft</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Dedicated Per-Floor & Duplex Room Options */}
          {currentStep === 2 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    Floor-by-Floor Custom Room Options
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Distinct architectural &amp; lifestyle spaces tailored for Ground, Duplex 1st, 2nd, and 3rd+ Floors
                  </p>
                </div>

                {/* Dynamic Floor Selector Tabs */}
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveReqFloorTab('ground')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeReqFloorTab === 'ground'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ground Floor
                  </button>
                  {numFloors >= 2 && (
                    <button
                      type="button"
                      onClick={() => setActiveReqFloorTab('first')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeReqFloorTab === 'first'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {houseLayoutType === 'duplex' ? '1st Floor (Duplex)' : '1st Floor'}
                    </button>
                  )}
                  {numFloors >= 3 && (
                    <button
                      type="button"
                      onClick={() => setActiveReqFloorTab('second')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeReqFloorTab === 'second'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      2nd Floor
                    </button>
                  )}
                  {numFloors >= 4 && (
                    <button
                      type="button"
                      onClick={() => setActiveReqFloorTab('third')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        activeReqFloorTab === 'third'
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {numFloors >= 5 ? '3rd & 4th Floor' : '3rd Floor'}
                    </button>
                  )}
                </div>
              </div>

              {/* TAB A: GROUND FLOOR OPTIONS */}
              {(activeReqFloorTab === 'ground' || numFloors === 1) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3.5">
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                      Ground Floor Program
                    </h3>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Ground Bedrooms
                        </label>
                        <select
                          value={numBedrooms}
                          onChange={(e) => setNumBedrooms(parseInt(e.target.value, 10))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold"
                        >
                          <option value="1">1 (Master Bedroom · SW)</option>
                          <option value="2">2 (Master SW + Guest NW)</option>
                          <option value="0">0 (Grand Living &amp; Kitchen)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Ground Washrooms
                        </label>
                        <select
                          value={numWashrooms}
                          onChange={(e) => setNumWashrooms(parseInt(e.target.value, 10))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold"
                        >
                          {[1, 2, 3].map((n) => (
                            <option key={n} value={n}>
                              {n} Washroom{n > 1 ? 's' : ''} (NW/W)
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {houseLayoutType === 'duplex' ? 'Duplex Living Hall' : 'Living Room'}
                        </label>
                        <select
                          value={livingRoom ? 'yes' : 'no'}
                          onChange={(e) => setLivingRoom(e.target.value === 'yes')}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="yes">Yes (North / East)</option>
                          <option value="no">No</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Dining Area
                        </label>
                        <select
                          value={diningArea ? 'yes' : 'no'}
                          onChange={(e) => setDiningArea(e.target.value === 'yes')}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="yes">Yes (West / East)</option>
                          <option value="no">No</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Kitchen (SE / NW)
                        </label>
                        <select
                          value={kitchen ? 'yes' : 'no'}
                          onChange={(e) => setKitchen(e.target.value === 'yes')}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="yes">Yes (SE Agni / NW)</option>
                          <option value="no">No</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Car Parking Porch
                        </label>
                        <select
                          value={carParking ? 'yes' : 'no'}
                          onChange={(e) => setCarParking(e.target.value === 'yes')}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="yes">Yes (Front Porch)</option>
                          <option value="no">No</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Pooja Room
                        </label>
                        <select
                          value={poojaRoom ? 'yes' : 'no'}
                          onChange={(e) => setPoojaRoom(e.target.value === 'yes')}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="yes">Yes (Ishanya NE)</option>
                          <option value="no">No</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Utility Room
                        </label>
                        <select
                          value={utilityArea ? 'yes' : 'no'}
                          onChange={(e) => setUtilityArea(e.target.value === 'yes')}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                        >
                          <option value="yes">Yes (Service Zone)</option>
                          <option value="no">No</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider mb-2">
                      Ground Features
                    </h3>
                    <div className="space-y-2.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      {[
                        'Garden / Open Space',
                        'Modular Kitchen',
                        'Entrance Verandah',
                        'Home Office / Study Room',
                        'Store Room'
                      ].map((feat) => (
                        <label
                          key={feat}
                          className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer hover:text-slate-950 font-medium"
                        >
                          <input
                            type="checkbox"
                            checked={additionalFeatures.includes(feat)}
                            onChange={() => toggleFeature(feat)}
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>{feat}</span>
                        </label>
                      ))}
                    </div>

                    {numFloors >= 2 && (
                      <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center justify-between">
                        <span>
                          Customize{' '}
                          {houseLayoutType === 'duplex'
                            ? 'Duplex 1st Floor'
                            : `Upper Floors (${numFloors - 1})`}:
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveReqFloorTab('first')}
                          className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-[11px]"
                        >
                          1st Floor Options →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB B: FIRST FLOOR OPTIONS (DUPLEX SPECIFIC OR STANDARD) */}
              {activeReqFloorTab === 'first' && numFloors >= 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                        {houseLayoutType === 'duplex'
                          ? '1st Floor · Duplex Upper Suite Options'
                          : '1st Floor · Standard Room Layout'}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          setHouseLayoutType(houseLayoutType === 'duplex' ? 'standard' : 'duplex')
                        }
                        className="text-[11px] font-bold text-emerald-700 hover:underline"
                      >
                        Switch to {houseLayoutType === 'duplex' ? 'Standard' : 'Duplex'} Mode
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          1st Floor Bedrooms
                        </label>
                        <select
                          value={firstFloorBedrooms}
                          onChange={(e) => setFirstFloorBedrooms(parseInt(e.target.value, 10))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold"
                        >
                          <option value="2">2 Suites (Master + Bed 2)</option>
                          <option value="3">3 Suites (+ Guest Room)</option>
                          <option value="1">1 Master Suite + Lounge</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          1st Floor Bathrooms
                        </label>
                        <select
                          value={firstFloorWashrooms}
                          onChange={(e) => setFirstFloorWashrooms(parseInt(e.target.value, 10))}
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold"
                        >
                          <option value="2">2 Bathrooms (Attached + Common)</option>
                          <option value="1">1 Attached Bathroom</option>
                        </select>
                      </div>
                    </div>

                    {houseLayoutType === 'duplex' || houseLayoutType === 'triplex_villa' ? (
                      <div className="space-y-2.5 bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200">
                        <div className="text-xs font-bold text-emerald-900 mb-1">
                          Exclusive Duplex House Features (1st Floor)
                        </div>
                        {[
                          {
                            key: 'internalStaircase' as const,
                            label: 'Internal Duplex Feature Staircase (Connects Living to Upper Lounge)'
                          },
                          {
                            key: 'doubleHeightCutout' as const,
                            label: 'Double-Height Living Room Overlook / Cutout Bridge'
                          },
                          {
                            key: 'upperFamilyLounge' as const,
                            label: 'Private Upper Family TV Lounge'
                          },
                          {
                            key: 'walkInWardrobe' as const,
                            label: 'Walk-in Wardrobe & Dressing Study'
                          },
                          {
                            key: 'privateSitoutBalcony' as const,
                            label: 'Sunrise Sit-Out Balcony (North / East)'
                          }
                        ].map((opt) => (
                          <label
                            key={opt.key}
                            className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer font-medium"
                          >
                            <input
                              type="checkbox"
                              checked={duplexOptions[opt.key]}
                              onChange={(e) =>
                                setDuplexOptions({ ...duplexOptions, [opt.key]: e.target.checked })
                              }
                              className="rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Family Lounge
                          </label>
                          <select
                            value={firstFloorLounge ? 'yes' : 'no'}
                            onChange={(e) => setFirstFloorLounge(e.target.value === 'yes')}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Study Room
                          </label>
                          <select
                            value={firstFloorStudy ? 'yes' : 'no'}
                            onChange={(e) => setFirstFloorStudy(e.target.value === 'yes')}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="yes">Yes (East / North)</option>
                            <option value="no">No</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Front Balcony
                          </label>
                          <select
                            value={firstFloorBalcony ? 'yes' : 'no'}
                            onChange={(e) => setFirstFloorBalcony(e.target.value === 'yes')}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Terrace Access
                          </label>
                          <select
                            value={firstFloorTerrace ? 'yes' : 'no'}
                            onChange={(e) => setFirstFloorTerrace(e.target.value === 'yes')}
                            className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900"
                          >
                            <option value="yes">Yes</option>
                            <option value="no">No</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 text-xs text-slate-600 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="font-bold text-slate-900">
                        Complete Multi-Room Upper Floor Plate
                      </div>
                      <p className="leading-relaxed">
                        First Floor generates a full contiguous 6–7 room architectural layout aligned with Vastu zones, keeping wet bathrooms over NW/W and bedrooms anchored in SW/S.
                      </p>
                    </div>
                    {numFloors >= 3 && (
                      <button
                        type="button"
                        onClick={() => setActiveReqFloorTab('second')}
                        className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs"
                      >
                        Configure 2nd Floor Lifestyle Options →
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB C: SECOND FLOOR DISTINCT OPTIONS (G+2) */}
              {activeReqFloorTab === 'second' && numFloors >= 3 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3.5">
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                      2nd Floor · Media, Fitness, Guest &amp; Sky Terrace Options
                    </h3>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          2nd Floor Guest / Bedrooms
                        </label>
                        <select
                          value={secondFloorOptions.bedrooms}
                          onChange={(e) =>
                            setSecondFloorOptions({
                              ...secondFloorOptions,
                              bedrooms: parseInt(e.target.value, 10)
                            })
                          }
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold"
                        >
                          <option value="1">1 Guest Suite</option>
                          <option value="2">2 Bedrooms (Guest + Bed 4)</option>
                          <option value="0">0 (Pure Leisure &amp; Studio Floor)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          2nd Floor Washrooms
                        </label>
                        <select
                          value={secondFloorOptions.washrooms}
                          onChange={(e) =>
                            setSecondFloorOptions({
                              ...secondFloorOptions,
                              washrooms: parseInt(e.target.value, 10)
                            })
                          }
                          className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-900 font-bold"
                        >
                          <option value="1">1 Bathroom</option>
                          <option value="2">2 Bathrooms</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                      <div className="text-xs font-bold text-slate-900 mb-1">
                        Dedicated 2nd Floor Zones
                      </div>
                      {[
                        {
                          key: 'homeTheater' as const,
                          label: 'Acoustic Home Theater / Cinema Lounge (SW)'
                        },
                        {
                          key: 'gymStudio' as const,
                          label: 'Private Gym & Fitness Studio (East / North)'
                        },
                        {
                          key: 'homeLibrary' as const,
                          label: 'Executive Home Library & Co-Working Office (NE)'
                        },
                        {
                          key: 'entertainmentPantry' as const,
                          label: 'Refreshment Bar / Lounge Pantry (SE)'
                        },
                        {
                          key: 'skyTerrace' as const,
                          label: 'Semi-Open Pergola Sky Terrace (North / East)'
                        }
                      ].map((opt) => (
                        <label
                          key={opt.key}
                          className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer font-medium"
                        >
                          <input
                            type="checkbox"
                            checked={secondFloorOptions[opt.key]}
                            onChange={(e) =>
                              setSecondFloorOptions({
                                ...secondFloorOptions,
                                [opt.key]: e.target.checked
                              })
                            }
                            className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 text-xs text-slate-600 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="font-bold text-slate-900">2nd Floor Architectural Zoning</div>
                      <p className="leading-relaxed">
                        Unlike Ground &amp; 1st Floors, your 2nd Floor is tailored for recreation, guest hospitality, home theater acoustics in the heavy SW sector, and an open NE/N Sky Terrace.
                      </p>
                    </div>
                    {numFloors >= 4 && (
                      <button
                        type="button"
                        onClick={() => setActiveReqFloorTab('third')}
                        className="w-full py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold text-xs"
                      >
                        Configure 3rd+ Floor Penthouse Options →
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* TAB D: THIRD & FOURTH FLOOR PENTHOUSE / ROOFTOP OPTIONS (G+3 / G+4) */}
              {activeReqFloorTab === 'third' && numFloors >= 4 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3.5">
                    <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                      {numFloors >= 5 ? '3rd & 4th Floor' : '3rd Floor'} · Penthouse &amp; Rooftop Terrace Options
                    </h3>

                    <div className="space-y-2.5 bg-amber-50/60 p-4 rounded-2xl border border-amber-200">
                      <div className="text-xs font-bold text-amber-950 mb-1">
                        Penthouse, Wellness &amp; Sustainable Rooftop Program
                      </div>
                      {[
                        {
                          key: 'penthouseStudio' as const,
                          label: 'Luxury Penthouse Studio / Multipurpose Hall (SW)'
                        },
                        {
                          key: 'meditationYogaDeck' as const,
                          label: 'Sunrise Yoga & Meditation Pavilion (Ishanya NE)'
                        },
                        {
                          key: 'rooftopGarden' as const,
                          label: 'Landscaped Rooftop Terrace Garden (North / East)'
                        },
                        {
                          key: 'solarLaundryUtility' as const,
                          label: 'Solar Inverter, Laundry & Drying Utility Room (SE)'
                        },
                        {
                          key: 'openStarDeck' as const,
                          label: 'Open-to-Sky Evening Sit-Out & Star Deck'
                        }
                      ].map((opt) => (
                        <label
                          key={opt.key}
                          className="flex items-center gap-2.5 text-xs text-slate-800 cursor-pointer font-medium"
                        >
                          <input
                            type="checkbox"
                            checked={thirdFloorOptions[opt.key]}
                            onChange={(e) =>
                              setThirdFloorOptions({
                                ...thirdFloorOptions,
                                [opt.key]: e.target.checked
                              })
                            }
                            className="rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
                          />
                          <span>{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2 text-xs text-slate-600">
                    <div className="font-bold text-slate-900">Top-Storey Vastu Massing</div>
                    <p className="leading-relaxed">
                      Heavy Penthouse enclosed rooms are anchored toward South-West while North and North-East remain open landscaped terrace decks, preserving classical Vastu height &amp; light slope.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Planning Style Confirmation, Vastu Planning Mode & Preferences */}
          {currentStep === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Confirm Planning Style &amp; Vastu Preferences
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirm your Planning Option (Minimal, Luxury, Traditional, Modern) and Vastu strategy before generating your 2D &amp; realistic 3D plan.
                </p>
              </div>

              {/* Top-of-Step-3 Planning Style Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                    Planning Style Option (Minimal · Luxury · Traditional · Modern)
                  </label>
                  <span className="text-[11px] text-emerald-700 font-semibold">
                    Active: {floorPlanStyle}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {PLANNING_STYLE_OPTIONS.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => selectPlanningStyle(st.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        floorPlanStyle === st.id
                          ? 'bg-slate-900 text-white border-emerald-500 ring-2 ring-emerald-500/30 shadow-md'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`w-3 h-3 rounded-full border ${st.swatch}`} />
                          <span className="font-bold text-xs">{st.title}</span>
                        </div>
                        {floorPlanStyle === st.id && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[10.5px] mt-1 leading-snug ${
                          floorPlanStyle === st.id ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {st.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                  Vastu Planning Strategy
                </label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {[
                    {
                      id: 'strict' as VastuPlanningMode,
                      title: 'Strict Vastu-Based Planning',
                      desc: 'Prioritizes primary directional quadrants (SE Kitchen, SW Master, NE Pooja, S/W Stairs).'
                    },
                    {
                      id: 'flexible' as VastuPlanningMode,
                      title: 'Flexible Vastu Planning',
                      desc: 'Balances primary and accepted secondary Vastu zones (e.g. NW Kitchen) with spatial flow.'
                    },
                    {
                      id: 'custom' as VastuPlanningMode,
                      title: 'Custom + Vastu Suggestions',
                      desc: 'Honors custom staircase/kitchen choices and highlights advisory Vastu suggestions & overrides.'
                    }
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setVastuMode(m.id)}
                      className={`p-3.5 rounded-xl border text-left transition-all ${
                        vastuMode === m.id
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-md'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="font-bold text-xs">{m.title}</div>
                      <div
                        className={`text-[11px] mt-1 leading-snug ${
                          vastuMode === m.id ? 'text-emerald-50' : 'text-slate-500'
                        }`}
                      >
                        {m.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Staircase Zone Preference
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'SW' as StaircasePosition, label: 'South-West' },
                      { id: 'S' as StaircasePosition, label: 'South' },
                      { id: 'W' as StaircasePosition, label: 'West' },
                      { id: 'NW' as StaircasePosition, label: 'North-West' },
                      { id: 'SE' as StaircasePosition, label: 'South-East' },
                      { id: 'NE' as StaircasePosition, label: 'North-East (!)' }
                    ].map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => setStaircasePosition(pos.id)}
                        className={`py-2 px-2 rounded-lg border text-[11px] font-bold text-center transition-colors ${
                          staircasePosition === pos.id
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                    Kitchen Cooking Zone
                  </label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer font-medium">
                      <input
                        type="radio"
                        name="kitchenPref"
                        checked={kitchenPreference === 'SE'}
                        onChange={() => setKitchenPreference('SE')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>South-East (Agni Corner · Primary Vastu)</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer font-medium">
                      <input
                        type="radio"
                        name="kitchenPref"
                        checked={kitchenPreference === 'NW'}
                        onChange={() => setKitchenPreference('NW')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>North-West (Vayavya · Accepted Alternative)</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer font-medium">
                      <input
                        type="radio"
                        name="kitchenPref"
                        checked={kitchenPreference === 'other'}
                        onChange={() => setKitchenPreference('other')}
                        className="text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>Custom Placement (Evaluate &amp; Suggest Alternatives)</span>
                    </label>
                  </div>
                </div>
              </div>

              {detectedVastuConflicts.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-amber-900 font-bold text-xs">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>
                        {detectedVastuConflicts.length} Vastu Shastra Conflict{detectedVastuConflicts.length > 1 ? 's' : ''} Detected in Selected Requirements
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={applyAllVastuFixes}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
                    >
                      Apply All Recommended Vastu Alternatives
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {detectedVastuConflicts.map((conf) => (
                      <div
                        key={conf.id}
                        className="flex flex-wrap items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-amber-200 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-slate-900">{conf.title}</div>
                          <div className="text-[11px] text-slate-600">{conf.detail}</div>
                        </div>
                        <button
                          type="button"
                          onClick={conf.applyFix}
                          className="px-2.5 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] shrink-0"
                        >
                          {conf.alternativeLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Construction Budget Tier
                  </label>
                  <select
                    value={budgetRange}
                    onChange={(e) => setBudgetRange(e.target.value as BudgetRange)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-900 font-medium"
                  >
                    <option value="Low">Economy (₹1,800/sqft)</option>
                    <option value="Medium">Standard (₹2,200/sqft)</option>
                    <option value="High">Premium (₹2,800/sqft)</option>
                    <option value="Luxury">Luxury (₹3,600/sqft)</option>
                  </select>
                </div>

                <div className="space-y-1.5 text-xs text-slate-700 font-medium pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowAlternatives}
                      onChange={(e) => setAllowAlternatives(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Suggest Vastu-compliant zone alternatives when conflicts arise</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showRemedies}
                      onChange={(e) => setShowRemedies(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Allow manual overrides on any Vastu suggestion</span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Stepper Navigation Buttons Bottom */}
          <div className="pt-5 mt-4 border-t border-slate-200 flex items-center justify-between">
            {currentStep > 1 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((s) => (s - 1) as 1 | 2 | 3)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onCancel}
                className="md:hidden text-xs text-slate-500 hover:text-slate-800 font-semibold"
              >
                Cancel
              </button>
            )}

            {currentStep < 3 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((s) => (s + 1) as 1 | 2 | 3)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors shadow-md shadow-emerald-600/20"
              >
                <span>Next Step</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRequestGeneratePlan}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-lg shadow-emerald-600/25"
              >
                <Sparkles className="w-4 h-4" />
                <span>Generate {floorPlanStyle} Plan &amp; Run Vastu Audit →</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Pre-Generation Planning Option Prompt Modal (Minimal · Luxury · Traditional · Modern) */}
      {isStylePromptOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold tracking-tight">
                  Choose Your Planning Style Before Generating Plan
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Select Minimal, Luxury, Traditional, or Modern to shape your 2D floor plan and realistic 3D house view.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {PLANNING_STYLE_OPTIONS.map((st) => {
                  const active = floorPlanStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => selectPlanningStyle(st.id)}
                      className={`p-4 rounded-xl border text-left transition-all ${
                        active
                          ? 'bg-slate-900 text-white border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={`w-3.5 h-3.5 rounded-full border ${st.swatch}`} />
                          <span className="font-extrabold text-sm">{st.title}</span>
                        </div>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
                            active ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {active ? 'SELECTED' : st.badge}
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-2 leading-relaxed ${
                          active ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {st.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setIsStylePromptOpen(false)}
                  className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHasSelectedPlanningStyle(true);
                    if (detectedVastuConflicts.length > 0) {
                      setIsStylePromptOpen(false);
                      setIsVastuConflictModalOpen(true);
                      return;
                    }
                    executeGeneratePlan(floorPlanStyle);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-2 shadow-md shadow-emerald-600/20 transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Generate {floorPlanStyle} 2D &amp; 3D Plan Now →</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pre-Finalization Vastu Conflict & Alternative Suggestion Modal */}
      {isVastuConflictModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-amber-900 text-white flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0" />
              <div>
                <h3 className="text-sm font-extrabold">
                  Vastu Shastra Conflict Detected Before Finalizing Plan
                </h3>
                <p className="text-xs text-amber-100 mt-0.5">
                  Review suggested Vastu-compliant alternatives or proceed with your custom layout (scored honestly).
                </p>
              </div>
            </div>

            <div className="p-6 space-y-3">
              {detectedVastuConflicts.map((c) => (
                <div key={c.id} className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1">
                  <div className="text-xs font-bold text-slate-900">{c.title}</div>
                  <p className="text-[11px] text-slate-600">{c.detail}</p>
                  <div className="text-[11px] font-bold text-emerald-700">
                    Recommended Alternative: {c.alternativeLabel}
                  </div>
                </div>
              ))}

              <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsVastuConflictModalOpen(false)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
                >
                  Back to Edit
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAllowAlternatives(false);
                      executeGeneratePlan(floorPlanStyle);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
                  >
                    Keep Custom Layout (Honest Score)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      applyAllVastuFixes();
                      setAllowAlternatives(true);
                      setTimeout(() => executeGeneratePlan(floorPlanStyle), 0);
                    }}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-sm"
                  >
                    Accept Vastu Alternatives &amp; Finalize →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
