import { Project, AIChatMessage } from '../types';
import { calculateVastuAudit, COMPASS_LABELS } from './vastuEngine';

export async function askAICopilot(
  message: string,
  project: Project,
  history: AIChatMessage[] = []
): Promise<string> {
  const vastu = calculateVastuAudit(project);
  const currentFloor =
    project.floors.find((f) => f.floorNumber === project.activeFloorNumber) || project.floors[0];

  const allFloorsBreakdown = project.floors
    .map((fl) => {
      const floorArea = Math.round(fl.rooms.reduce((sum, r) => sum + r.width * r.height, 0));
      const roomsList = fl.rooms
        .map((r) => {
          const rEval = vastu.roomEvaluations.find((re) => re.roomId === r.id);
          return `  • ${r.name} (${r.category}): ${r.width.toFixed(1)}' × ${r.height.toFixed(1)}' (${Math.round(
            r.width * r.height
          )} sq.ft) [Zone: ${rEval?.compassDirection || 'N/A'}, Vastu: ${rEval?.status || 'evaluated'}]`;
        })
        .join('\n');
      return `${fl.floorName} (Level ${fl.floorNumber} — ${fl.rooms.length} rooms, ~${floorArea} sq.ft):\n${roomsList}`;
    })
    .join('\n\n');

  const totalBuiltUp = Math.round(
    project.floors.reduce(
      (sum, fl) => sum + fl.rooms.reduce((fSum, r) => fSum + r.width * r.height, 0),
      0
    )
  );

  const deviationsSummary =
    vastu.nonCompliantElements.length > 0
      ? vastu.nonCompliantElements.map((c) => `- ${c.title}: ${c.explanation}`).join('\n')
      : 'No critical Vastu deviations detected.';

  const remediesSummary =
    vastu.remedies.length > 0
      ? vastu.remedies.slice(0, 5).map((r) => `- ${r}`).join('\n')
      : 'Maintain clear North-East daylighting and cross-ventilation.';

  const layoutLabel =
    project.houseLayoutType === 'duplex'
      ? 'Duplex House (Internal Stair & Double-Height Cutout)'
      : project.houseLayoutType === 'triplex_villa'
      ? 'Triplex / Luxury Villa'
      : 'Standard Multi-Floor Residence';

  const activeStyle = project.advancedOptions?.floorPlanStyle || 'Modern';

  const projectSummary = `
Project Name: ${project.title}
Project Done By / Client: ${project.clientName || 'Sahana.C.J & Shruthi.M'}
Plot Dimensions: ${project.plot.width}' Frontage x ${project.plot.length}' Depth (${project.plot.width * project.plot.length} sq.ft)
Plot Facing Direction: ${COMPASS_LABELS[project.plot.facing]} (${project.plot.facing})
House Layout Type: ${layoutLabel} | Total Storeys: ${project.floors.length}
Architectural Style: ${activeStyle}
Total Built-Up Area: ${totalBuiltUp.toLocaleString()} sq.ft | Est. Standard Cost: ₹${(totalBuiltUp * 2200).toLocaleString('en-IN')}
Vastu Planning Mode: ${vastu.planningMode} | Calculated Vastu Score: ${vastu.overallScore}% (Grade ${vastu.grade})
Setbacks: Front ${project.plot.setbacks.front}', Rear ${project.plot.setbacks.rear}', Left ${project.plot.setbacks.left}', Right ${project.plot.setbacks.right}'
Currently Viewing Floor: ${currentFloor?.floorName || 'Ground Floor'}

Complete Multi-Floor Room Schedule:
${allFloorsBreakdown}

Current Vastu Deviations:
${deviationsSummary}

Recommended Vastu Improvements:
${remediesSummary}
`.trim();

  try {
    const res = await fetch('/api/ai/copilot', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        message,
        projectSummary,
        history: history.map((h) => ({
          sender: h.sender,
          text: h.text
        }))
      })
    });

    if (!res.ok) {
      throw new Error(`HTTP error ${res.status}`);
    }

    const data = await res.json();
    return data.reply || 'Analysis completed.';
  } catch (err: any) {
    console.warn('API call fallback:', err);
    return `### NIVASA Architectural & Vastu Copilot Assessment
- **Project**: **${project.title}** (${project.plot.width}' × ${project.plot.length}', **${COMPASS_LABELS[project.plot.facing]}** facing, **${project.floors.length} storey(s)**)
- **Total Built-Up Area**: **${totalBuiltUp.toLocaleString()} sq.ft** | **Estimated Turnkey Cost**: **₹${(totalBuiltUp * 2200).toLocaleString('en-IN')}**
- **Vastu Score**: **${vastu.overallScore}%** (${vastu.compliantElements.length} compliant, ${vastu.partialElements.length} partial, ${vastu.nonCompliantElements.length} deviations)
- **Top Recommendation**: ${vastu.remedies[0] || 'Keep North and East windows unobstructed for daylight and natural ventilation.'}`;
  }
}
