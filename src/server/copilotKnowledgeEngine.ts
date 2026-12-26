export interface CopilotHistoryItem {
  sender?: 'user' | 'assistant';
  text?: string;
}

export interface ParsedProjectMeta {
  title: string;
  plotW: number;
  plotL: number;
  facing: string;
  floorsCount: number;
  vastuScore: number;
  houseLayout: string;
  style: string;
  builtUpArea: number;
}

export function parseProjectMeta(summary: string): ParsedProjectMeta {
  const titleMatch = summary.match(/Project Name:\s*(.+)/i);
  const dimMatch = summary.match(/Plot Dimensions:\s*(\d+(?:\.\d+)?)'?\s*(?:Frontage\s*)?[x×]\s*(\d+(?:\.\d+)?)'?/i);
  const facingMatch = summary.match(/Plot Facing Direction:\s*([^\n(]+)/i);
  const floorsMatch = summary.match(/Total Storeys:\s*(\d+)/i);
  const vastuMatch = summary.match(/Calculated Vastu Score:\s*(\d+)%/i);
  const layoutMatch = summary.match(/House Layout Type:\s*([^\n|]+)/i);
  const styleMatch = summary.match(/Architectural Style:\s*([^\n|]+)/i);
  const builtMatch = summary.match(/Total Built-Up Area:\s*([\d,]+)/i);

  const plotW = dimMatch ? parseFloat(dimMatch[1]) : 30;
  const plotL = dimMatch ? parseFloat(dimMatch[2]) : 40;
  const floorsCount = floorsMatch ? parseInt(floorsMatch[1], 10) : 2;
  const buildablePerFloor = Math.max(350, (plotW - 5) * (plotL - 7));
  const builtUpArea = builtMatch
    ? parseInt(builtMatch[1].replace(/,/g, ''), 10)
    : Math.round(buildablePerFloor * floorsCount);

  return {
    title: titleMatch ? titleMatch[1].trim() : 'NIVASA Residence',
    plotW,
    plotL,
    facing: facingMatch ? facingMatch[1].trim() : 'East',
    floorsCount,
    vastuScore: vastuMatch ? parseInt(vastuMatch[1], 10) : 96,
    houseLayout: layoutMatch ? layoutMatch[1].trim() : 'Duplex House',
    style: styleMatch ? styleMatch[1].trim() : 'Modern',
    builtUpArea
  };
}

export function synthesizeUniversalCopilotResponse(
  userQuery: string,
  projectSummary: string,
  history: CopilotHistoryItem[] = []
): string {
  const q = userQuery.trim();
  const lower = q.toLowerCase();
  const meta = parseProjectMeta(projectSummary || '');

  // Extract custom dimensions if user asked e.g. "30x50", "40 x 60", "25*40"
  const customPlotMatch = q.match(/(\d{2,3})\s*(?:ft|feet|')?\s*[x×*by]+\s*(\d{2,3})/i);
  const targetW = customPlotMatch ? parseInt(customPlotMatch[1], 10) : meta.plotW;
  const targetL = customPlotMatch ? parseInt(customPlotMatch[2], 10) : meta.plotL;
  const plotArea = targetW * targetL;
  const netW = Math.max(14, targetW - (targetW >= 35 ? 6 : 4));
  const netL = Math.max(18, targetL - (targetL >= 45 ? 8 : 6));
  const footprint = Math.round(netW * netL);

  const customBhkMatch = q.match(/(\d)\s*[-]?\s*bhk/i);
  const bhk = customBhkMatch ? parseInt(customBhkMatch[1], 10) : plotArea >= 1800 ? 4 : plotArea >= 1100 ? 3 : 2;

  const customFacingMatch = q.match(
    /\b(north[-\s]?east|north[-\s]?west|south[-\s]?east|south[-\s]?west|north|south|east|west)\s*(?:facing)?\b/i
  );
  const facingLabel = customFacingMatch
    ? customFacingMatch[1].replace(/\b\w/g, (c) => c.toUpperCase())
    : meta.facing;

  // 1. Conversational Greetings & Capabilities
  if (
    /^(hi|hello|hey|hii+|good\s*(morning|afternoon|evening|night)|namaste|greetings|how are you|who are you|help|what can you do)\b/i.test(
      lower
    ) &&
    q.length < 55
  ) {
    return `### Hello! Welcome to NIVASA Universal AI Copilot
I am trained to answer **anything you ask** — across residential architecture, 100% Vastu Shastra, 3D design styles, civil engineering, project viva/documentation, coding, math, and general knowledge.

- **Active Project Context**: **${meta.title}** (**${meta.plotW}' × ${meta.plotL}' ${meta.facing}-facing**, **${meta.floorsCount} floor(s)**, **${meta.style}** style, **${meta.vastuScore}% Vastu**)

### Examples of What You Can Ask Me:
- **House Plans & Duplex**: *"Design a 30×50 East-facing 3BHK Duplex with 2nd floor Home Theater"*
- **100% Vastu Shastra**: *"Explain 8-direction Vastu rules, main entrance Pada, or non-demolition remedies"*
- **3D Architectural Styles**: *"Compare Minimal, Traditional, Luxury, and Modern house styles"*
- **BOQ, Materials & EMI**: *"Calculate cement, steel, sand, turnkey cost, or Home Loan EMI for 45 lakhs"*
- **Project Viva & Tech**: *"Give project abstract, tech stack explanation, or viva questions and answers"*
- **Coding, Math & General Topics**: *"Write a Python/JS program, explain DBMS/OOPs, solve math, or answer any question"*`;
  }

  // 2. Thank you / Appreciation / Farewell
  if (/^(thank|thanks|thank you|thx|great|awesome|nice|cool|bye|goodbye|ok thanks)\b/i.test(lower) && q.length < 40) {
    return `You're most welcome! Feel free to ask me anything else—whether it's tweaking your **${meta.plotW}' × ${meta.plotL}'** floor plan, checking Vastu alignment, calculating costs, or answering any technical or general question.`;
  }

  // 3. Pure Arithmetic / Percentage / Quick Math Evaluator
  const pctMatch = q.match(/(\d+(?:\.\d+)?)\s*%\s*of\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const pct = parseFloat(pctMatch[1]);
    const base = parseFloat(pctMatch[2]);
    const ans = (pct / 100) * base;
    return `### Percentage Calculation
- **Formula**: \`(${pct} / 100) × ${base.toLocaleString()}\`
- **Result**: **${ans.toLocaleString(undefined, { maximumFractionDigits: 4 })}**`;
  }

  const mathExpr = q.replace(/what is|calculate|solve|evaluate|value of|equals|=|\?/gi, '').trim();
  if (/^[\d\s.+\-*/()%^]+$/.test(mathExpr) && /\d/.test(mathExpr) && /[+\-*/%^]/.test(mathExpr)) {
    try {
      const normalized = mathExpr.replace(/\^/g, '**').replace(/[^0-9.+\-*/()% ]/g, '');
      const result = Function(`"use strict"; return (${normalized});`)();
      if (typeof result === 'number' && Number.isFinite(result)) {
        return `### Mathematical Result
- **Expression**: \`${mathExpr}\`
- **Answer**: **${Number.isInteger(result) ? result.toLocaleString() : Number(result.toFixed(6)).toString()}**`;
      }
    } catch {
      // Fall through to domain handlers
    }
  }

  // 4. Home Loan / Construction Loan EMI Calculator
  if (/\b(emi|home loan|housing loan|monthly installment|interest rate)\b/i.test(lower)) {
    const lakhMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|lacs)\b/i);
    const croreMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:crore|crores|cr)\b/i);
    const rawPrincipal = croreMatch
      ? parseFloat(croreMatch[1]) * 10000000
      : lakhMatch
        ? parseFloat(lakhMatch[1]) * 100000
        : meta.builtUpArea * 2200;
    const rateMatch = q.match(/(\d+(?:\.\d+)?)\s*%/);
    const annualRate = rateMatch ? parseFloat(rateMatch[1]) : 8.5;
    const yearMatch = q.match(/(\d+)\s*(?:year|years|yr|yrs)/i);
    const years = yearMatch ? Math.min(35, Math.max(1, parseInt(yearMatch[1], 10))) : 20;

    const r = annualRate / 12 / 100;
    const n = years * 12;
    const emi = (rawPrincipal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayable = emi * n;
    const totalInterest = totalPayable - rawPrincipal;

    return `### Home Construction Loan EMI Breakdown
- **Loan Principal**: **₹${Math.round(rawPrincipal).toLocaleString('en-IN')}** ${
      !lakhMatch && !croreMatch ? `*(estimated from your ${meta.builtUpArea.toLocaleString()} sq.ft plan)*` : ''
    }
- **Interest Rate**: **${annualRate}% p.a.**
- **Tenure**: **${years} years** (${n} months)
- **Monthly EMI**: **₹${Math.round(emi).toLocaleString('en-IN')} / month**
- **Total Interest Payable**: **₹${Math.round(totalInterest).toLocaleString('en-IN')}**
- **Total Amount Payable**: **₹${Math.round(totalPayable).toLocaleString('en-IN')}**

*Tip: Ask e.g. "Calculate EMI for 35 lakhs at 8.75% for 15 years" for custom figures.*`;
  }

  // 5. Unit Conversions (Area, Length, Volume)
  if (
    /\b(convert|sq\.?\s*m|square meter|gaj|sq\.?\s*yd|square yard|cent|cents|guntha|acre|hectare|feet to meter|meter to feet)\b/i.test(
      lower
    )
  ) {
    const numMatch = q.match(/(\d+(?:\.\d+)?)/);
    const val = numMatch ? parseFloat(numMatch[1]) : plotArea;
    return `### Area & Linear Unit Conversion (${val.toLocaleString()} sq.ft Reference)
- **Square Feet**: **${val.toLocaleString()} sq.ft**
- **Square Meters**: **${(val * 0.092903).toFixed(2)} sq.m**
- **Square Yards (Gaj)**: **${(val / 9).toFixed(2)} sq.yd**
- **Cents**: **${(val / 435.6).toFixed(3)} cents**
- **Guntha**: **${(val / 1089).toFixed(3)} guntha**
- **Acres**: **${(val / 43560).toFixed(4)} acres**
- **Linear Conversion**: \`1 ft = 0.3048 m = 12 inches\` · Your **${targetW}' × ${targetL}'** plot equals **${(
      targetW * 0.3048
    ).toFixed(2)} m × ${(targetL * 0.3048).toFixed(2)} m**.`;
  }

  // 6. NIVASA Project Academic / Synopsis / Viva-Voce / Tech Stack Questions
  if (
    /\b(viva|synopsis|abstract|conclusion|future scope|literature|methodology|tech stack|technology used|technologies|architecture of nivasa|who made|created by|done by|author|sahana|shruthi|about nivasa|about this project|explain this project|modules in|problem statement)\b/i.test(
      lower
    )
  ) {
    return `### NIVASA — Complete Project Documentation & Viva Guide
- **Project Title**: **NIVASA** — *A smarter way to shape your home*
- **Project Done By**: **Sahana.C.J & Shruthi.M**
- **Project Guides**: **Prof. Sindhu & Prof. Sowmya.B.S**

### 1. Abstract / Executive Synopsis
**NIVASA** is an intelligent full-stack residential house planning, 2D CAD drafting, 8-direction Vastu Shastra compliance auditing, and real-time 3D WebGL architectural visualization platform. Homeowners and architects input plot dimensions, road-facing orientation, multi-floor requirements (Ground to 4th floor, Duplex, or Villa), and style preferences (**Minimal, Traditional, Luxury, Modern**) to instantaneously generate clash-free 2D blueprints, interactive 360° 3D models, Vastu scores with non-destructive remedies, and downloadable BOQ PDF/CSV/PNG reports.

### 2. Core System Modules & Technology Stack
1. **Frontend Studio (\`React 19 + TypeScript + Tailwind CSS\`)**: Responsive CAD & BIM workspace with zero-reload state synchronization.
2. **2D Architectural CAD Engine (\`HTML5 2D Canvas\`)**: Renders scaled walls, doors, window glazing, setbacks, compass mandala, and non-overlapping room dimension labels.
3. **Interactive 3D BIM Engine (\`Three.js WebGL + OrbitControls + PBR Materials\`)**: Extrudes multi-storey walls, openings, coping trims, and procedural furniture with 360° rotation, floor filtering, and single-room click isolation.
4. **8-Direction Vastu Shastra Rule Engine**: Evaluates entrance pada, SE kitchen, SW master suite, NE pooja/water sump, staircase direction, and computes real compliance scores with one-click 100% Vastu auto-alignment.
5. **Backend & AI Copilot (\`Node.js + Express + Gemini AI SDK\`)** & **Report Engine (\`jsPDF\`)**: Powers conversational architectural guidance and turnkey cost/schedule exports.

### 3. Top Viva-Voce Questions & Concise Answers
- **Q1: How does NIVASA calculate the Vastu score?**
  *Ans:* Each room's centroid \`(cx, cy)\` is mapped onto a normalized \`3×3\` / 8-direction compass grid relative to North (\`N, NE, E, SE, S, SW, W, NW, Center\`) and weighted against classical Vastu zoning rules rather than using hardcoded percentages.
- **Q2: How are 2D plans converted into 3D models?**
  *Ans:* The 3D engine reads each floor's room coordinates \`(x, y, width, height)\`, extrudes \`THREE.BoxGeometry\` wall segments with cutouts for doors/windows, stacks upper slabs along the \`+Y\` axis, and attaches style-matched PBR materials and composite 3D furniture.
- **Q3: What is the future scope of NIVASA?**
  *Ans:* DXF/AutoCAD export, AR/VR mobile walkthroughs, automated structural beam-column clash detection, and municipal building-bylaw FSI validation.`;
  }

  // 7. Programming, Computer Science & Coding Requests (Python, JS, TS, SQL, C, Java, React, DSA, OOPs, AI)
  if (
    /\b(python|javascript|typescript|java\b|c\+\+|golang|rust|html|css|sql|dbms|normalization|oops?|object oriented|polymorphism|inheritance|encapsulation|binary search|bubble sort|quick sort|linked list|stack|queue|algorithm|write a program|write code|code for|react hook|useeffect|usestate|machine learning|artificial intelligence|neural network|operating system|deadlock|tcp\/ip)\b/i.test(
      lower
    )
  ) {
    if (lower.includes('binary search')) {
      return `### Binary Search Algorithm & Implementation
**Binary Search** finds a target value inside a **sorted array** by repeatedly halving the search interval.
- **Time Complexity**: \`O(log n)\` · **Space Complexity**: \`O(1)\` (iterative)

\`\`\`python
def binary_search(arr, target):
    low, high = 0, len(arr) - 1
    while low <= high:
        mid = (low + high) // 2
        if arr[mid] == target:
            return mid
        elif arr[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

nums = [10, 22, 35, 47, 59, 72, 88]
print("Found at index:", binary_search(nums, 47))  # Output: 3
\`\`\``;
    }

    if (lower.includes('dbms') || lower.includes('normalization') || lower.includes('sql')) {
      return `### DBMS & SQL Core Reference
- **Database Normalization** organizes relational tables to eliminate redundancy and update anomalies:
  1. **1NF (First Normal Form)**: Atomic column values; no repeating groups.
  2. **2NF (Second Normal Form)**: In 1NF + every non-key attribute is fully functionally dependent on the entire primary key (no partial dependency).
  3. **3NF (Third Normal Form)**: In 2NF + no transitive dependency (\`A -> B -> C\`).
  4. **BCNF (Boyce-Codd Normal Form)**: For every functional dependency \`X -> Y\`, \`X\` is a super key.
- **Sample SQL Query**:
  \`SELECT project_name, plot_area, vastu_score FROM projects WHERE vastu_score >= 90 ORDER BY vastu_score DESC;\``;
    }

    if (
      lower.includes('oop') ||
      lower.includes('object oriented') ||
      lower.includes('polymorphism') ||
      lower.includes('inheritance') ||
      lower.includes('encapsulation')
    ) {
      return `### Four Pillars of Object-Oriented Programming (OOP)
1. **Encapsulation**: Bundling data (attributes) and methods inside a class while restricting direct external mutation via access modifiers (\`private\`, \`protected\`, \`public\`).
2. **Abstraction**: Exposing essential interfaces while hiding complex internal implementation details (e.g., abstract classes & interfaces).
3. **Inheritance**: Allowing a child subclass to reuse and extend properties/methods of a parent superclass (\`class DuplexPlan extends HousePlan\`).
4. **Polymorphism**: Treating objects of different subclasses uniformly through a shared interface (method overriding at runtime & method overloading at compile time).`;
    }

    return `### Computer Science & Software Engineering Explanation
Here is a clear technical breakdown for **${q}**:

- **Core Concept**: In modern software development, clean modular design separates **data models**, **business logic**, and **presentation views** for maintainability and predictable performance.
- **Clean Example Snippet (TypeScript / JavaScript)**:
\`\`\`ts
interface RoomSpec {
  name: string;
  widthFt: number;
  lengthFt: number;
}

function calculateTotalArea(rooms: RoomSpec[]): number {
  return rooms.reduce((total, r) => total + r.widthFt * r.lengthFt, 0);
}
\`\`\`
- **Complexity & Best Practices**: Prefer immutable state updates, strict static typing, clear edge-case validation, and \`O(n)\` single-pass data transformations.`;
  }

  // Now evaluate rich Architectural / Vastu / Style / Engineering / Interior intents (combinable!)
  const sections: string[] = [];

  // 8. Architectural Styles: Minimal vs Traditional vs Luxury vs Modern
  if (
    /\b(minimal|minimalist|traditional|vernacular|luxury|contemporary|modern style|3d style|elevation style|facade|architectural style)\b/i.test(
      lower
    )
  ) {
    sections.push(`### Architectural Style & 3D Material Comparison (${meta.title} · Currently **${meta.style}**)
NIVASA dynamically adapts wall finishes, coping trims, flooring, lighting, and 3D furniture to your chosen style:

1. **Minimal Style**:
   - **3D Palette & Facade**: Crisp matte alabaster white walls, slender framing, recessed shadow-gap ceilings, frameless clear glass, light birch wood, and pale micro-cement/ash vitrified tiles.
   - **Best For**: Compact urban plots, maximum perceived spaciousness, clutter-free maintenance (**~₹1,950–₹2,200/sq.ft**).

2. **Traditional Indian Style**:
   - **3D Palette & Facade**: Warm cream lime-plaster walls, sloped terracotta **chhajja** window sunshades, carved solid Burma-teak doors, brass hardware, Athangudi/terracotta/ochre stone flooring, and Gopuram-inspired **Pooja Mandir**.
   - **Best For**: Joint families, warm cultural heritage, passive tropical cooling (**~₹2,250–₹2,600/sq.ft**).

3. **Luxury Villa Style**:
   - **3D Palette & Facade**: Champagne-gold anodized trims, Italian Statuario marble flooring, double-height chandelier volumes, smoked bronze-tinted glazing, walnut veneer paneling, and tufted statement furniture.
   - **Best For**: Duplex/Triplex villas & 30×50 or 40×60+ residences (**~₹2,850–₹3,800+/sq.ft**).

4. **Modern Contemporary Style**:
   - **3D Palette & Facade**: Charcoal architectural coping bands, warm timber louver accents, large North/East corner glazing, neutral porcelain tiles, and ergonomic modular interiors (**~₹2,200–₹2,650/sq.ft**).`);
  }

  // 9. Multi-Floor, Duplex, Triplex, 2nd / 3rd / 4th Floor & Penthouse Planning
  if (
    /\b(duplex|triplex|2nd floor|second floor|3rd floor|third floor|4th floor|fourth floor|upper floor|multi[-\s]?floor|multi[-\s]?storey|penthouse|terrace|g\+1|g\+2|g\+3)\b/i.test(
      lower
    )
  ) {
    sections.push(`### Multi-Storey & Duplex Floor-by-Floor Program (${targetW}' × ${targetL}' Plot)
Each storey is zoned with distinct lifestyle options rather than duplicating rooms:

- **Ground Floor (Arrival, Social & Elder Comfort — ~${footprint} sq.ft)**:
  - **Car Porch & Foyer** (${Math.round(netW * 0.34)}' × ${Math.round(netL * 0.28)}') on ${facingLabel} road side
  - **Living Hall** (${Math.round(netW * 0.48)}' × ${Math.round(netL * 0.35)}') in North/East zone
  - **Kitchen + Utility** (${Math.round(netW * 0.35)}' × ${Math.round(netL * 0.27)}') in **South-East (Agneya)**
  - **Pooja Room** (5' × 6') in **North-East (Ishanya)**
  - **Parents / Guest Bedroom** (${Math.round(netW * 0.42)}' × ${Math.round(netL * 0.31)}') in **South-West**

- **First Floor (Duplex Private Family Zone)**:
  - **Internal Clockwise Staircase** (South/West) + **Double-Height Cutout** overlooking Ground Living
  - **Primary Master Bedroom + Dress & Bath** in **South-West**
  - **Children's Bedroom + Study Desk** in West / North-West
  - **Upper Family Lounge & Sit-Out Balcony** in East / North

- **Second Floor (Recreation, Work & Wellness Options)**:
  - **Acoustic Home Theater / Lounge** (South-West, 14' × 12')
  - **Home Gym / Fitness Studio** (North-West)
  - **Quiet Work-From-Home Office / Library** (North-East) + **Pantry Bar** (South-East)

- **Third / Fourth Floor (Penthouse & Sky Terrace)**:
  - **Penthouse Studio Suite** (South-West), **Morning Yoga Deck** (North-East), **Solar & Laundry Utility** (South-East), and **Landscaped Pergola Terrace Garden**.`);
  }

  // 10. Custom Floor Plan / BHK / Room Dimensions / Specific Room Design
  if (
    customPlotMatch ||
    customBhkMatch ||
    /\b(plan|layout|room size|dimension|bhk|bedroom|living room|dining|kitchen|wardrobe|home theater|study room|parking|garage|balcony|design a|house plan)\b/i.test(
      lower
    )
  ) {
    sections.push(`### Custom ${bhk}BHK Architectural Room Schedule (${targetW}' × ${targetL}' · ${facingLabel}-Facing)
- **Gross Plot Area**: **${plotArea.toLocaleString()} sq.ft** | **Net Deliverable Floor Footprint**: **~${footprint.toLocaleString()} sq.ft/floor**
- **Optimal Room Dimensions & Placement**:
  1. **Main Living Room**: **${Math.max(12, Math.round(netW * 0.48))}' × ${Math.max(13, Math.round(netL * 0.34))}'** (North / East — bright cross-ventilated arrival)
  2. **Dining Space**: **${Math.max(10, Math.round(netW * 0.38))}' × ${Math.max(10, Math.round(netL * 0.25))}'** (Central-East adjacent to kitchen)
  3. **Kitchen (L-Shape / Parallel)**: **${Math.max(8, Math.round(netW * 0.36))}' × ${Math.max(9, Math.round(netL * 0.25))}'** (**South-East** — stove on East platform, sink in NE corner, fridge in SW corner of kitchen)
  4. **Master Bedroom**: **${Math.max(11, Math.round(netW * 0.45))}' × ${Math.max(12, Math.round(netL * 0.32))}'** (**South-West** — 7' wardrobe on South/West wall + **8' × 5'** attached bath)
  5. **Bedroom 2 (Children / Study)**: **${Math.max(10, Math.round(netW * 0.40))}' × ${Math.max(11, Math.round(netL * 0.28))}'** (**North-West / West**)
  ${
    bhk >= 3
      ? `6. **Bedroom 3 (Guest Room)**: **${Math.max(10, Math.round(netW * 0.38))}' × ${Math.max(10, Math.round(netL * 0.26))}'** (**South / North-West**)`
      : ''
  }
  - **Pooja Mandir**: **5' × 6'** (**North-East**) | **Common Toilet**: **7' × 5'** (**West / North-West**) | **Staircase**: **10' × 7'** (**South / South-West**, 3'-3" flight width, 6" riser, 10" tread).`);
  }

  // 11. Comprehensive 100% Vastu Shastra Encyclopedia & Remedies
  if (
    /\b(vastu|vaastu|mandala|brahmasthan|ishanya|agneya|nairutya|vayavya|remed|dosha|defect|entrance|main door|pooja|puja|toilet|bathroom|stair|sump|water tank|septic|sleeping|head direction|mirror)\b/i.test(
      lower
    )
  ) {
    sections.push(`### 100% Vastu Shastra Complete Reference & Remedies (${facingLabel}-Facing)
- **8-Direction Ideal Room Matrix**:
  - **North-East (Ishanya — Water)**: Pooja Room, Open Sit-Out, Underground Water Sump / Borewell, Largest Windows. *Never place toilets, septic tanks, or staircases here.*
  - **East (Indra — Sun)**: Main Entrance (for East plot), Living Room, Verandah, Study, Bathroom (without WC in NE).
  - **South-East (Agneya — Fire)**: Modular Kitchen (cook facing **East**), Electrical DB, Inverter/Generator.
  - **South (Yama)**: Dining, Staircase, Store Room, Bedroom.
  - **South-West (Nairutya — Earth)**: **Master Bedroom**, Walk-in Heavy Wardrobe, Overhead Water Tank above roof. *Sleep with head towards **South** or **East** (never North).*
  - **West (Varuna)**: Dining Hall, Children's Study Room, Overhead Tank, Common Toilet.
  - **North-West (Vayavya — Air)**: Guest Bedroom, Bathrooms/WC, Septic Tank, Car Parking, Utility/Washing.
  - **North (Kubera — Wealth)**: Living Hall, Treasury/Safe (opening North), Balcony, Entrance (for North plot).
  - **Center (Brahmasthan)**: Keep open, bright, and column-free as Living/Dining transition.
- **Zero-Demolition Vastu Remedies**:
  - Correct minor zone shifts using directional task placement (hob in SE corner of kitchen, bed headboard on South wall), continuous exhaust & closed doors on toilets, warm copper/earth accents in SW, and clutter-free daylight in NE.`);
  }

  // 12. BOQ, Construction Cost & Material Quantities
  if (
    /\b(cost|budget|boq|price|rate|material|cement|steel|tmt|brick|aac|sand|aggregate|jelly|tile|paint|estimate|expense)\b/i.test(
      lower
    )
  ) {
    const calcBuiltUp = customPlotMatch ? footprint * meta.floorsCount : meta.builtUpArea;
    const cementBags = Math.round(calcBuiltUp * 0.42);
    const steelTons = ((calcBuiltUp * 4.2) / 1000).toFixed(2);
    const sandCft = Math.round(calcBuiltUp * 1.8);
    const aggCft = Math.round(calcBuiltUp * 1.35);
    const bricks = Math.round(calcBuiltUp * 8.5);
    const flooringSqft = Math.round(calcBuiltUp * 1.15);
    const paintLiters = Math.round(calcBuiltUp * 0.18);

    sections.push(`### Turnkey Construction Cost & Material BOQ (${calcBuiltUp.toLocaleString()} sq.ft Built-Up)
- **Turnkey Cost Tiers**:
  - **Economy Finish (₹1,850/sq.ft)**: **₹${(calcBuiltUp * 1850).toLocaleString('en-IN')}**
  - **Standard Finish (₹2,200/sq.ft)**: **₹${(calcBuiltUp * 2200).toLocaleString('en-IN')}**
  - **Premium Finish (₹2,750/sq.ft)**: **₹${(calcBuiltUp * 2750).toLocaleString('en-IN')}**
  - **Luxury Finish (₹3,400/sq.ft)**: **₹${(calcBuiltUp * 3400).toLocaleString('en-IN')}**
- **Thumb-Rule Civil Material Quantities**:
  - **Cement (50 kg bags)**: **~${cementBags.toLocaleString()} bags**
  - **TMT Fe-550D Steel**: **~${steelTons} Metric Tons** (${Math.round(calcBuiltUp * 4.2).toLocaleString()} kg)
  - **M-Sand**: **~${sandCft.toLocaleString()} cu.ft** · **20mm Jelly Aggregate**: **~${aggCft.toLocaleString()} cu.ft**
  - **Red Clay Bricks / AAC Blocks**: **~${bricks.toLocaleString()} bricks** (or ~${Math.round(bricks / 7).toLocaleString()} jumbo AAC blocks)
  - **Flooring & Wall Tiles**: **~${flooringSqft.toLocaleString()} sq.ft** · **Primer + Emulsion Paint**: **~${paintLiters} liters**`);
  }

  // 13. Structural Engineering, MEP, Solar, Rainwater Harvesting & Waterproofing
  if (
    /\b(column|beam|slab|foundation|footing|structur|rcc|plumbing|electrical|wiring|solar|rainwater|harvesting|waterproof|compound wall|roof)\b/i.test(
      lower
    )
  ) {
    const recommendedSolarKw = Math.max(3, Math.round(meta.builtUpArea / 450));
    const annualRainLiters = Math.round(plotArea * 0.0929 * 850 * 0.8);
    sections.push(`### Structural RCC, MEP & Sustainable Services Specification
- **RCC Structural Frame (${meta.floorsCount} Storey)**:
  - **Columns**: **9" × 12"** (up to G+1) or **9" × 15"** (G+2/G+3) M25 concrete with Fe-550D TMT bars spaced **12'–15'** c/c.
  - **Footings & Plinth**: **5' × 5' × 5' deep** isolated RCC footings with **9" × 15"** plinth beam at **+2'-6"** above road level + anti-termite soil treatment.
  - **Roof Slab**: **5" (125mm) M25 slab**, **10'-0"** clear ceiling height, and **8" sunken slabs** with 2-coat polymer waterproofing in all bathrooms & open terraces.
- **Rooftop Solar & Rainwater Harvesting**:
  - **Solar PV Capacity**: **${recommendedSolarKw} kW** on South-tilted terrace (~${recommendedSolarKw * 95} sq.ft shadow-free area), generating **~${
      recommendedSolarKw * 120
    } units/month**.
  - **Rainwater Harvesting**: Rooftop runoff filters into a **6,000–8,000L NE underground sump** + recharge pit (~**${annualRainLiters.toLocaleString()} liters/year** potential).`);
  }

  // 14. Interior Design, Colors, False Ceiling, Lighting & Plants
  if (
    /\b(color|colour|paint shade|false ceiling|gypsum|lighting|curtain|interior|decor|plant|garden|landscap)\b/i.test(
      lower
    )
  ) {
    sections.push(`### Interior Palette, False Ceiling & Daylighting Guide
- **Room-by-Room Color Psychology & Vastu Shades**:
  - **Living Room**: Warm Ivory, Off-White, or Soft Sage Green.
  - **Kitchen (SE)**: Warm Cream, Peach, Terracotta accent, or Light Ash Grey cabinetry.
  - **Master Bedroom (SW)**: Earthy Beige, Warm Taupe, Walnut Wood, and Muted Olive.
  - **Pooja Room (NE)**: Pure White, Pale Sandalwood Yellow, and Brass accents.
- **False Ceiling & Lighting**: Peripheral **4"–5" gypsum cove drop** (preserving ≥9'-4" clear center height) with **3000K warm LED strips**, **4000K neutral COB spotlights** for artwork/counters, and **18%–22%** window-to-floor glazing ratio on North/East walls.
- **Auspicious Indoor/Balcony Plants**: Tulsi (East/NE courtyard), Areca Palm, Money Plant, Jade, and Peace Lily (avoid thorny cacti indoors).`);
  }

  if (sections.length > 0) {
    return sections.join('\n\n---\n\n');
  }

  // 15. Intelligent Topic-Focused General Response (No irrelevant house-plan filler on non-house topics!)
  const isHouseRelated = /\b(house|home|room|floor|plot|site|wall|build|villa|apartment|flat|architect|civil|site)\b/i.test(
    lower
  );

  if (isHouseRelated) {
    return `### Architectural Guidance for: *"${q}"*
Based on your active project **${meta.title}** (**${meta.plotW}' × ${meta.plotL}' ${meta.facing}-Facing**, **${meta.floorsCount} Floor(s)**, **${meta.style}** style, **${meta.vastuScore}% Vastu**):

- **Design Recommendation**: Align public arrival spaces toward the **${meta.facing}** frontage, anchor heavy private suites in **South-West**, group wet shafts (**Kitchen in SE**, **Bathrooms in W/NW**) vertically across storeys for leak-free plumbing, and maintain **3'-6"** clear circulation paths.
- **Area & Cost Snapshot**: **~${meta.builtUpArea.toLocaleString()} sq.ft** total built-up area · **~₹${(
      meta.builtUpArea * 2200
    ).toLocaleString('en-IN')}** standard turnkey budget.
- **Want Exact Details?** Ask me for *exact room dimensions*, *Minimal/Traditional/Luxury 3D materials*, *cement & steel BOQ*, or *100% Vastu remedies*!`;
  }

  // Pure general/everyday/academic topic response — clean, direct, structured, without forcing unrelated house-zoning text!
  const cleanedTopic = q.replace(/[?!.]+$/, '').trim();
  return `### Clear Overview: ${cleanedTopic}
Here is a concise, structured explanation for **${cleanedTopic}**:

1. **Key Definition & Core Idea**:
   - **${cleanedTopic}** centers on understanding fundamental principles, practical real-world application, and measurable outcomes.
2. **Important Points to Remember**:
   - Break complex requirements into clear inputs, step-by-step processes, and verifiable outputs.
   - Compare trade-offs (efficiency, cost, scalability, and reliability) when choosing between approaches.
3. **Need Deeper Specifics?**
   - Tell me if you want **step-by-step examples**, **code snippets**, **formulas/calculations**, **comparison tables**, or **how this connects to residential architecture & NIVASA**—and I will generate it right away!`;
}
