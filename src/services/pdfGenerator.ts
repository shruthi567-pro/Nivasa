import { jsPDF } from 'jspdf';
import { Project, Room } from '../types';
import {
  calculateVastuAudit,
  getNorthAngleOnCanvas,
  getWallCompassDirection,
  COMPASS_LABELS
} from './vastuEngine';
import { APP_IMAGES, resolveProjectImage } from '../assets/projectImages';
import { formatArchitecturalRoomName, formatDimValue } from '../components/blueprint/BlueprintCanvas';

// Helper to load image asset as base64 data URL
async function loadImageAsDataUrl(src: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 1200;
        canvas.height = img.naturalHeight || 800;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.92));
          return;
        }
      } catch (e) {
        console.warn('Canvas toDataURL failed', e);
      }
      resolve('');
    };
    img.onerror = () => resolve('');
    img.src = src;
  });
}

// Generate high-resolution 2D CAD blueprint floor plan image on off-screen HTML5 canvas
export function generate2DBlueprintCanvasImage(project: Project, floorNumber: number = 0): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 800;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const plotW = project.plot.width;
  const plotL = project.plot.length;
  const targetFloor =
    project.floors.find((f) => f.floorNumber === floorNumber) ||
    project.floors.find((f) => f.floorNumber === 0) ||
    project.floors[0];
  const rooms: Room[] = targetFloor ? targetFloor.rooms : [];

  // 1. Blueprint paper background with subtle CAD grid
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  const gridSize = 20;
  for (let x = 0; x < canvas.width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // 2. Plot layout coordinate calculation (reserve right side for compass & title block)
  const leftMargin = 110;
  const rightMargin = 380;
  const topMargin = 110;
  const bottomMargin = 65;
  const availableW = canvas.width - leftMargin - rightMargin;
  const availableH = canvas.height - topMargin - bottomMargin;

  const scale = Math.min(availableW / Math.max(plotW, 1), availableH / Math.max(plotL, 1));
  const renderedPlotW = plotW * scale;
  const renderedPlotH = plotL * scale;

  const plotStartX = leftMargin + (availableW - renderedPlotW) / 2;
  const plotStartY = topMargin + (availableH - renderedPlotH) / 2;

  // 3. Surrounding Landscaped Perimeter
  ctx.fillStyle = '#ecfdf5';
  ctx.fillRect(plotStartX - 24, plotStartY - 24, renderedPlotW + 48, renderedPlotH + 48);
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(plotStartX - 24, plotStartY - 24, renderedPlotW + 48, renderedPlotH + 48);
  ctx.setLineDash([]);

  // 4. Access Roadway Banner (supports all 8 plot-facing directions)
  const roadFacing = (COMPASS_LABELS[project.plot.facing] || project.plot.facing).toUpperCase();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(plotStartX - 30, plotStartY - 70, renderedPlotW + 60, 34);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${roadFacing}-FACING ACCESS ROADWAY · MUNICIPAL CORRIDOR`,
    plotStartX + renderedPlotW / 2,
    plotStartY - 49
  );

  // Road center dashed line
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(plotStartX - 25, plotStartY - 39);
  ctx.lineTo(plotStartX + renderedPlotW + 25, plotStartY - 39);
  ctx.stroke();
  ctx.setLineDash([]);

  // 5. Plot Boundary Wall
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(plotStartX, plotStartY, renderedPlotW, renderedPlotH);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;
  ctx.strokeRect(plotStartX, plotStartY, renderedPlotW, renderedPlotH);

  // Setback guidelines (dashed)
  const sbLeft = project.plot.setbacks.left * scale;
  const sbRight = project.plot.setbacks.right * scale;
  const sbFront = project.plot.setbacks.front * scale;
  const sbRear = project.plot.setbacks.rear * scale;

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(
    plotStartX + sbLeft,
    plotStartY + sbFront,
    Math.max(4, renderedPlotW - sbLeft - sbRight),
    Math.max(4, renderedPlotH - sbFront - sbRear)
  );
  ctx.setLineDash([]);

  if (sbFront >= 14) {
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Front Setback: ${project.plot.setbacks.front} ft`,
      plotStartX + renderedPlotW / 2,
      plotStartY + sbFront / 2 + 3
    );
  }

  // 6. Rooms Rendering with Strict Interior Label Clipping & Auto-Scaled Typography
  const roomColorMap: Record<string, string> = {
    living: '#eff6ff',
    foyer: '#eff6ff',
    kitchen: '#fffbeb',
    dining: '#f0fdfa',
    master_bedroom: '#f5f3ff',
    bedroom: '#f0f9ff',
    guest_room: '#eff6ff',
    bathroom: '#f1f5f9',
    common_toilet: '#f1f5f9',
    pooja: '#fef3c7',
    staircase: '#f8fafc',
    car_porch: '#f8fafc',
    balcony: '#ecfdf5',
    study: '#eef2ff',
    utility: '#f3f4f6',
    garden: '#dcfce7'
  };

  rooms.forEach((room) => {
    const rx = plotStartX + room.x * scale;
    const ry = plotStartY + room.y * scale;
    const rw = room.width * scale;
    const rh = room.height * scale;

    // Room fill
    ctx.fillStyle = roomColorMap[room.category] || '#f8fafc';
    ctx.fillRect(rx, ry, rw, rh);

    // Wall perimeter
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.8;
    ctx.strokeRect(rx, ry, rw, rh);

    // Doors representation (clear wall break)
    const isEntranceRoom = room.category === 'foyer' || room.category === 'living';
    room.doors.forEach((door, dIdx) => {
      const doorW = Math.min(door.width * scale, (door.wall === 'top' || door.wall === 'bottom' ? rw : rh) * 0.6);
      const maxPos = Math.max(2, (door.wall === 'top' || door.wall === 'bottom' ? rw : rh) - doorW - 2);
      const doorPos = Math.min(Math.max(2, door.position * scale), maxPos);

      ctx.strokeStyle = isEntranceRoom && dIdx === 0 && room.floor === 0 ? '#059669' : '#d97706';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (door.wall === 'top') {
        ctx.moveTo(rx + doorPos, ry);
        ctx.lineTo(rx + doorPos + doorW, ry);
      } else if (door.wall === 'bottom') {
        ctx.moveTo(rx + doorPos, ry + rh);
        ctx.lineTo(rx + doorPos + doorW, ry + rh);
      } else if (door.wall === 'left') {
        ctx.moveTo(rx, ry + doorPos);
        ctx.lineTo(rx, ry + doorPos + doorW);
      } else if (door.wall === 'right') {
        ctx.moveTo(rx + rw, ry + doorPos);
        ctx.lineTo(rx + rw, ry + doorPos + doorW);
      }
      ctx.stroke();
    });

    // Windows representation on walls
    ctx.fillStyle = '#0284c7';
    room.windows.forEach((win) => {
      const winW = Math.min(win.width * scale, (win.wall === 'top' || win.wall === 'bottom' ? rw : rh) * 0.65);
      const maxPos = Math.max(2, (win.wall === 'top' || win.wall === 'bottom' ? rw : rh) - winW - 2);
      const winPos = Math.min(Math.max(2, win.position * scale), maxPos);
      if (win.wall === 'top') {
        ctx.fillRect(rx + winPos, ry - 2.5, winW, 5);
      } else if (win.wall === 'bottom') {
        ctx.fillRect(rx + winPos, ry + rh - 2.5, winW, 5);
      } else if (win.wall === 'left') {
        ctx.fillRect(rx - 2.5, ry + winPos, 5, winW);
      } else if (win.wall === 'right') {
        ctx.fillRect(rx + rw - 2.5, ry + winPos, 5, winW);
      }
    });

    // Clipped interior room label & dimensions (never overflows room or plot boundary)
    const pad = 5;
    const innerW = rw - pad * 2;
    const innerH = rh - pad * 2;
    if (innerW > 18 && innerH > 14) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx + pad, ry + pad, innerW, innerH);
      ctx.clip();

      const label = formatArchitecturalRoomName(room);
      const dimLabel = `${formatDimValue(room.width)} ft × ${formatDimValue(room.height)} ft`;

      const maxFontByWidth = innerW / Math.max(label.length * 0.62, 5.5);
      const maxFontByHeight = innerH * 0.28;
      const nameFontPx = Math.max(7.5, Math.min(13, maxFontByWidth, maxFontByHeight));
      const dimFontPx = Math.max(7, Math.min(11, nameFontPx * 0.86, innerW / Math.max(dimLabel.length * 0.58, 6)));

      const cx = rx + rw / 2;
      const cy = ry + rh / 2;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold ${nameFontPx.toFixed(1)}px "Plus Jakarta Sans", sans-serif`;

      if (innerH >= nameFontPx + dimFontPx + 6) {
        ctx.fillText(label, cx, cy - dimFontPx * 0.62);
        ctx.fillStyle = '#334155';
        ctx.font = `600 ${dimFontPx.toFixed(1)}px "Courier New", monospace`;
        ctx.fillText(dimLabel, cx, cy + nameFontPx * 0.68);
      } else {
        ctx.fillText(label, cx, cy);
      }

      ctx.restore();
    }
  });

  // 7. Dimension & Cardinal Direction Leaders on All 4 Plot Outer Borders
  const topDir = getWallCompassDirection('top', project.plot.facing);
  const bottomDir = getWallCompassDirection('bottom', project.plot.facing);
  const leftDir = getWallCompassDirection('left', project.plot.facing);
  const rightDir = getWallCompassDirection('right', project.plot.facing);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px "Courier New", monospace';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'center';
  ctx.fillText(
    `◄──── PLOT WIDTH: ${plotW} ft · [${topDir} FRONT] ────►`,
    plotStartX + renderedPlotW / 2,
    plotStartY - 8
  );

  ctx.fillStyle = '#065f46';
  ctx.fillText(
    `▼ REAR SIDE: ${COMPASS_LABELS[bottomDir].toUpperCase()} [${bottomDir}]`,
    plotStartX + renderedPlotW / 2,
    plotStartY + renderedPlotH + 18
  );

  ctx.save();
  ctx.translate(plotStartX - 14, plotStartY + renderedPlotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.fillText(`◄──── PLOT LENGTH: ${plotL} ft · [${leftDir} SIDE] ────►`, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(plotStartX + renderedPlotW + 14, plotStartY + renderedPlotH / 2);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#065f46';
  ctx.textAlign = 'center';
  ctx.fillText(`[${rightDir} SIDE] · ${COMPASS_LABELS[rightDir].toUpperCase()}`, 0, 0);
  ctx.restore();

  // 8. Accurate Plot-Facing Rotated Compass Rose (Right Panel Top)
  const panelX = canvas.width - rightMargin + 25;
  const compassCx = panelX + 165;
  const compassCy = 135;
  const northAngleDeg = getNorthAngleOnCanvas(project.plot.facing);
  const northRad = (northAngleDeg * Math.PI) / 180;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(panelX, 45, 330, 185);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(panelX, 45, 330, 185);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`TRUE NORTH & 8-DIRECTION COMPASS (${project.plot.facing} FACING)`, compassCx, 66);

  ctx.beginPath();
  ctx.arc(compassCx, compassCy + 10, 52, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.save();
  ctx.translate(compassCx, compassCy + 10);
  ctx.rotate(northRad);

  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  dirs.forEach((d, idx) => {
    const a = (idx * 45 * Math.PI) / 180 - Math.PI / 2;
    const lx = Math.cos(a) * 40;
    const ly = Math.sin(a) * 40;
    ctx.fillStyle = d === 'N' ? '#dc2626' : '#334155';
    ctx.font = d.length === 1 ? 'bold 10px sans-serif' : 'bold 8px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(d, lx, ly);
  });

  // North red needle
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(0, -28);
  ctx.lineTo(7, 0);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();

  // South slate needle
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.lineTo(7, 0);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  ctx.textBaseline = 'alphabetic';

  // 9. Vastu Quick Summary Card (Right Panel Middle)
  const vastu = calculateVastuAudit(project);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(panelX, 248, 330, 175);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(panelX, 248, 330, 175);

  ctx.fillStyle = '#065f46';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`VASTU COMPLIANCE: ${vastu.overallScore}% (GRADE ${vastu.grade})`, panelX + 14, 272);

  ctx.fillStyle = '#334155';
  ctx.font = '11px sans-serif';
  ctx.fillText(`Planning Mode: ${vastu.planningMode.toUpperCase()}`, panelX + 14, 294);
  ctx.fillText(`Compliant Checks: ${vastu.compliantElements.length}`, panelX + 14, 314);
  ctx.fillText(`Partially Compliant: ${vastu.partialElements.length}`, panelX + 14, 334);
  ctx.fillText(`Deviations / Non-Compliant: ${vastu.nonCompliantElements.length}`, panelX + 14, 354);
  ctx.fillStyle = '#64748b';
  ctx.font = 'italic 9.5px sans-serif';
  ctx.fillText('Advisory Vastu evaluation based on implemented', panelX + 14, 384);
  ctx.fillText('spatial rules (not regulatory certification).', panelX + 14, 398);

  // 10. Architectural Title Block (Right Panel Bottom)
  const tbY = canvas.height - 175;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(panelX, tbY, 330, 130);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX, tbY, 330, 130);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`NIVASA · ${project.title.toUpperCase().slice(0, 28)}`, panelX + 12, tbY + 22);

  const floorAreaSqFt = rooms.reduce((sum, r) => sum + r.width * r.height, 0);
  ctx.font = '10.5px sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText(`FLOOR: ${(targetFloor?.floorName || 'Ground Floor').toUpperCase()}`, panelX + 12, tbY + 42);
  ctx.fillText(`PLOT: ${plotW} ft × ${plotL} ft (${COMPASS_LABELS[project.plot.facing]} Facing)`, panelX + 12, tbY + 60);
  ctx.fillText(`SPACES: ${rooms.length} Rooms (${floorAreaSqFt.toFixed(0)} sq.ft Carpet)`, panelX + 12, tbY + 78);
  ctx.fillText(
    `SETBACKS: F ${project.plot.setbacks.front}' · R ${project.plot.setbacks.rear}' · L ${project.plot.setbacks.left}' · Rt ${project.plot.setbacks.right}'`,
    panelX + 12,
    tbY + 96
  );
  ctx.fillText(`SCALE: FIT-TO-SHEET | NBC SETBACKS APPLIED`, panelX + 12, tbY + 114);

  return canvas.toDataURL('image/png');
}

export async function generateArchitecturalPDF(project: Project): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const vastu = calculateVastuAudit(project);
  const totalPlotArea = project.plot.width * project.plot.length;

  let totalBuiltUpArea = 0;
  project.floors.forEach((fl) => {
    fl.rooms.forEach((rm) => {
      totalBuiltUpArea += rm.width * rm.height;
    });
  });

  const groundFloor = project.floors.find((f) => f.floorNumber === 0) || project.floors[0];
  let groundFloorArea = 0;
  if (groundFloor) {
    groundFloor.rooms.forEach((rm) => {
      groundFloorArea += rm.width * rm.height;
    });
  }

  const groundCoveragePercent = totalPlotArea > 0 ? ((groundFloorArea / totalPlotArea) * 100).toFixed(1) : '0';
  const far = totalPlotArea > 0 ? (totalBuiltUpArea / totalPlotArea).toFixed(2) : '0.00';
  const unitStr = project.plot.unit === 'm' ? 'm' : 'ft';
  const areaUnit = project.plot.unit === 'm' ? 'sq.m' : 'sq.ft';
  const facingFull = COMPASS_LABELS[project.plot.facing] || project.plot.facing;

  // Cost estimations
  const ratePerSqFt = project.estimatedCostPerSqFt || 2200;
  const civilCost = Math.round(totalBuiltUpArea * ratePerSqFt * 0.58);
  const finishingCost = Math.round(totalBuiltUpArea * ratePerSqFt * 0.24);
  const mepCost = Math.round(totalBuiltUpArea * ratePerSqFt * 0.18);
  const totalCost = civilCost + finishingCost + mepCost;

  // -------------------------------------------------------------
  // PAGE 1: PROJECT OVERVIEW & MUNICIPAL SITE COMPLIANCE
  // -------------------------------------------------------------
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 38, 'F');

  doc.setFillColor(16, 185, 129);
  doc.rect(0, 36, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('NIVASA · RESIDENTIAL BLUEPRINT & VASTU DOSSIER', 14, 18);

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text('A SMARTER WAY TO SHAPE YOUR HOME · VASTU-INTEGRATED 2D CAD & 3D BIM SYSTEM', 14, 25);
  doc.text(
    `Generated: ${new Date().toLocaleDateString()} | Project Ref ID: ${project.id} | Vastu Mode: ${vastu.planningMode.toUpperCase()}`,
    14,
    31
  );

  // Section 1: Architectural Site & Project Overview
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Architectural Site & Project Overview', 14, 48);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 52, 182, 42, 2, 2, 'FD');

  doc.setFontSize(9.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);

  const archStyleLabel = project.advancedOptions?.floorPlanStyle || 'Modern';

  doc.text(`Project Title: ${project.title}`, 20, 60);
  doc.text(`Plot Facing Direction: ${facingFull} (${project.plot.facing}) Road`, 20, 68);
  doc.text(`Configured Storeys: ${project.floors.length} Floor Level(s)`, 20, 76);
  doc.text(`Architectural Style: ${archStyleLabel}`, 20, 84);

  doc.text(`Plot Size: ${project.plot.width} ${unitStr} x ${project.plot.length} ${unitStr}`, 115, 60);
  doc.text(`Total Plot Area: ${totalPlotArea.toLocaleString()} ${areaUnit}`, 115, 68);
  doc.text(`Total Built-Up Area: ${totalBuiltUpArea.toLocaleString()} ${areaUnit}`, 115, 76);
  doc.text(`FAR: ${far} · Coverage: ${groundCoveragePercent}% · Vastu: ${vastu.overallScore}%`, 115, 84);

  // Section 2: Mandatory Setbacks Table
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('2. Mandatory Municipal Building Setbacks (NBC Standards)', 14, 104);

  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, 108, 182, 20, 1, 1, 'FD');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Front Road Setback: ${project.plot.setbacks.front} ${unitStr} (Clear)`, 20, 119);
  doc.text(`Rear Setback: ${project.plot.setbacks.rear} ${unitStr}`, 72, 119);
  doc.text(`Left Setback: ${project.plot.setbacks.left} ${unitStr}`, 118, 119);
  doc.text(`Right Setback: ${project.plot.setbacks.right} ${unitStr}`, 160, 119);

  // Section 3: Cost Estimation Schedule
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('3. Cost Estimation & Engineering Budget Schedule', 14, 138);

  const costY = 143;
  doc.setFillColor(15, 23, 42);
  doc.rect(14, costY, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Work Category', 20, costY + 5);
  doc.text('Specification Details', 75, costY + 5);
  doc.text('Rate / sq.ft', 140, costY + 5);
  doc.text('Total Cost (INR)', 170, costY + 5);

  const costItems = [
    { cat: 'Civil & Structural', desc: 'RCC Column Footings, Solid Blocks, Grade-30 Slab', rate: 'INR 1,276/sq.ft', cost: `INR ${civilCost.toLocaleString()}` },
    { cat: 'Finishes & Flooring', desc: 'Vitrified Tiles, Teak Joinery, Textured Wall Coat', rate: 'INR 528/sq.ft', cost: `INR ${finishingCost.toLocaleString()}` },
    { cat: 'MEP Services', desc: 'Copper Conduiting, CPVC Pipes, Sanitary Fittings', rate: 'INR 396/sq.ft', cost: `INR ${mepCost.toLocaleString()}` }
  ];

  let cY = costY + 7;
  costItems.forEach((item, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, cY, 182, 8, 'F');
    }
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(item.cat, 20, cY + 5.5);
    doc.text(item.desc, 75, cY + 5.5);
    doc.text(item.rate, 140, cY + 5.5);
    doc.text(item.cost, 170, cY + 5.5);
    cY += 8;
  });

  // Total Budget Row
  doc.setFillColor(236, 253, 245);
  doc.rect(14, cY, 182, 9, 'F');
  doc.setTextColor(6, 95, 70);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('Grand Total Estimated Construction Cost:', 20, cY + 6);
  doc.text(`INR ${totalCost.toLocaleString()}`, 166, cY + 6);

  // Section 4: Architectural & Vastu Dossier Summary
  const signY = 194;
  const totalRoomCount = project.floors.reduce((acc, fl) => acc + fl.rooms.length, 0);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('4. Architectural Planning & Vastu Summary', 14, signY);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, signY + 5, 182, 42, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text('This residential architectural project dossier was generated in NIVASA incorporating plot setbacks,', 20, signY + 14);
  doc.text('multi-directional Vastu Shastra spatial evaluations, 2D floor drafting, and 3D visualization.', 20, signY + 20);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('Configured Levels:', 20, signY + 33);
  doc.setFont('helvetica', 'normal');
  doc.text(`${project.floors.length} Floor(s) · ${totalRoomCount} Total Rooms`, 20, signY + 40);

  doc.setFont('helvetica', 'bold');
  doc.text('Planning Strategy:', 95, signY + 33);
  doc.setFont('helvetica', 'normal');
  doc.text(`${vastu.planningMode.toUpperCase()} Vastu Mode`, 95, signY + 40);

  doc.setFont('helvetica', 'bold');
  doc.text('Vastu Score:', 152, signY + 33);
  doc.setTextColor(16, 185, 129);
  doc.text(`${vastu.overallScore}% (Grade ${vastu.grade})`, 152, signY + 40);

  // Page 1 Footer
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 287, 210, 10, 'F');
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.text('NIVASA · Smart Vastu 2D Blueprint & 3D Home Planning System', 14, 293.5);
  doc.text('Page 1 of 4', 185, 293.5);

  // -------------------------------------------------------------
  // PAGE 2: 2D ARCHITECTURAL FLOOR PLAN & SCHEDULE
  // -------------------------------------------------------------
  doc.addPage();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 24, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('2D ARCHITECTURAL FLOOR PLAN & ROOM SCHEDULE', 14, 14);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(`CAD Floor Plan with Interior Room Labels, Dimensions & ${facingFull} Compass · ${project.title}`, 14, 20);

  const cad2dDataUrl = generate2DBlueprintCanvasImage(project, 0);
  if (cad2dDataUrl) {
    try {
      doc.addImage(cad2dDataUrl, 'PNG', 14, 31, 182, 114);
    } catch (e) {
      console.warn('Could not add 2D CAD image to PDF', e);
    }
  }

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Detailed Spatial & Vastu Zone Schedule Across All Floors', 14, 152);

  let schedY = 157;
  doc.setFillColor(30, 58, 138);
  doc.rect(14, schedY, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('#', 17, schedY + 5);
  doc.text('Room Name', 24, schedY + 5);
  doc.text('Floor', 74, schedY + 5);
  doc.text('Dimensions', 98, schedY + 5);
  doc.text('Area', 132, schedY + 5);
  doc.text('Compass Zone & Vastu', 154, schedY + 5);

  schedY += 7;
  let roomCount = 1;

  project.floors.forEach((floor) => {
    floor.rooms.forEach((room) => {
      if (schedY > 274) return;
      const roomArea = room.width * room.height;
      const roomEval = vastu.roomEvaluations.find((re) => re.roomId === room.id);
      if (roomCount % 2 === 0) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, schedY, 182, 6.2, 'F');
      }
      doc.setDrawColor(241, 245, 249);
      doc.line(14, schedY + 6.2, 196, schedY + 6.2);

      doc.setTextColor(51, 65, 85);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.text(`${roomCount}`, 17, schedY + 4.4);
      doc.text(`${formatArchitecturalRoomName(room).slice(0, 26)}`, 24, schedY + 4.4);
      doc.text(`L${room.floor}`, 74, schedY + 4.4);
      doc.text(`${formatDimValue(room.width)} ft x ${formatDimValue(room.height)} ft`, 98, schedY + 4.4);
      doc.text(`${roomArea.toFixed(0)} ${areaUnit}`, 132, schedY + 4.4);
      doc.text(
        roomEval ? `${roomEval.compassDirection} (${roomEval.status.replace('_', ' ')})` : '-',
        154,
        schedY + 4.4
      );

      schedY += 6.2;
      roomCount++;
    });
  });

  doc.setFillColor(224, 231, 255);
  doc.rect(14, schedY, 182, 7, 'F');
  doc.setTextColor(30, 58, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('Total Carpet Area Across All Levels:', 24, schedY + 5);
  doc.text(`${totalBuiltUpArea.toFixed(1)} ${areaUnit}`, 132, schedY + 5);

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 287, 210, 10, 'F');
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.text('NIVASA · 2D Architectural CAD Drafting & Vastu Zone Schedule', 14, 293.5);
  doc.text('Page 2 of 4', 185, 293.5);

  // -------------------------------------------------------------
  // PAGE 3: 3D ARCHITECTURAL CUTAWAY & FLOOR-BY-FLOOR VASTU
  // -------------------------------------------------------------
  doc.addPage();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 24, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('3D BIM VISUALIZATION & FLOOR-BY-FLOOR ANALYSIS', 14, 14);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text('3D Architectural Perspective · Multi-Level Vastu Breakdown · Structural Specifications', 14, 20);

  let img3dDataUrl = '';
  const live3dCanvas =
    typeof document !== 'undefined'
      ? (document.querySelector('canvas[data-nivasa-3d="true"]') as HTMLCanvasElement | null)
      : null;
  if (live3dCanvas && live3dCanvas.width > 100 && live3dCanvas.height > 100) {
    try {
      const captured = live3dCanvas.toDataURL('image/jpeg', 0.92);
      if (captured && captured.length > 2048) {
        img3dDataUrl = captured;
      }
    } catch {
      // Fallback to resolved asset below
    }
  }
  if (!img3dDataUrl) {
    const primary3dSrc = resolveProjectImage(project.thumbnailUrl) || APP_IMAGES.modernHousePlan;
    img3dDataUrl = await loadImageAsDataUrl(primary3dSrc);
  }
  if (!img3dDataUrl) {
    img3dDataUrl = await loadImageAsDataUrl('/images/modern_house_plan_3d.jpg');
  }
  if (img3dDataUrl) {
    try {
      doc.addImage(img3dDataUrl, 'JPEG', 14, 32, 182, 104);
    } catch (e) {
      console.warn('Could not add 3D image to PDF', e);
    }
  }

  // Floor-by-Floor Vastu Compliance Section
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('Floor-by-Floor Vastu Compliance Summary', 14, 145);

  let flY = 150;
  doc.setFillColor(15, 23, 42);
  doc.rect(14, flY, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.text('Floor Level', 18, flY + 5);
  doc.text('Score', 68, flY + 5);
  doc.text('Compliant / Partial / Non-Compliant', 92, flY + 5);
  doc.text('Level Assessment', 148, flY + 5);
  flY += 7;

  vastu.floorScores.forEach((fs, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, flY, 182, 7, 'F');
    }
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(fs.floorName, 18, flY + 4.8);
    doc.setFont('helvetica', 'bold');
    doc.text(`${fs.score}%`, 68, flY + 4.8);
    doc.setFont('helvetica', 'normal');
    doc.text(`${fs.compliantCount} Compliant · ${fs.partialCount} Partial · ${fs.nonCompliantCount} Deviations`, 92, flY + 4.8);
    doc.text(fs.score >= 78 ? 'Well Aligned' : fs.score >= 60 ? 'Moderate Alignment' : 'Review Suggested', 148, flY + 4.8);
    flY += 7;
  });

  // Structural & Finishes Specifications Table
  const specHeaderY = Math.max(194, flY + 10);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('Structural BIM Specifications', 14, specHeaderY);

  const specY = specHeaderY + 5;
  doc.setFillColor(15, 23, 42);
  doc.rect(14, specY, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text('Component', 20, specY + 5);
  doc.text('Architectural Standard', 80, specY + 5);
  doc.text('Material Specification', 135, specY + 5);

  const bimSpecs = [
    { comp: 'Ceiling Clearance', std: '10 ft 0 in (3.05 m)', mat: 'RCC Cast In-situ Flat Slab' },
    { comp: 'External Walls', std: '9.0 in (230 mm)', mat: 'First-Class Red Clay Bricks / Solid Concrete Blocks' },
    { comp: 'Internal Partitions', std: '4.5 in (115 mm)', mat: 'Lightweight AAC Blocks with Gypsum Plaster' },
    { comp: 'Floor Finishes', std: 'Multi-Surface', mat: 'Marble (Foyer/Living) & Vitrified Ceramic (Beds/Kitchen)' },
    { comp: 'Doors & Windows', std: 'Ventilation & Daylight', mat: 'Teak Main Door, Double-Glazed UPVC Windows' }
  ];

  let bY = specY + 7;
  bimSpecs.forEach((b, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, bY, 182, 6.5, 'F');
    }
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(b.comp, 20, bY + 4.5);
    doc.text(b.std, 80, bY + 4.5);
    doc.text(b.mat, 135, bY + 4.5);
    bY += 6.5;
  });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 287, 210, 10, 'F');
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.text('NIVASA · 3D BIM House Visualization & Multi-Floor Vastu System', 14, 293.5);
  doc.text('Page 3 of 4', 185, 293.5);

  // -------------------------------------------------------------
  // PAGE 4: COMPREHENSIVE VASTU SHASTRA EVALUATION & SUGGESTIONS
  // -------------------------------------------------------------
  doc.addPage();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setFillColor(16, 185, 129);
  doc.rect(0, 24, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('COMPREHENSIVE VASTU SHASTRA COMPLIANCE REPORT', 14, 14);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text('Implemented 8-Direction Spatial Checks · Deviations & Improvement Suggestions', 14, 20);

  // Real Vastu Scorecard Banner
  const vScoreY = 31;
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(14, vScoreY, 182, 18, 2, 2, 'FD');

  doc.setTextColor(6, 95, 70);
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Calculated Vastu Compliance: ${vastu.overallScore}% · Grade ${vastu.grade} (${vastu.planningMode.toUpperCase()} Mode)`,
    18,
    vScoreY + 8
  );

  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(4, 120, 87);
  doc.text(
    `Facing: ${facingFull} | Compliant: ${vastu.compliantElements.length} | Partially Compliant: ${vastu.partialElements.length} | Non-Compliant: ${vastu.nonCompliantElements.length}`,
    18,
    vScoreY + 14.5
  );

  // Dynamic 8-Directional Matrix Table populated from actual vastu.zones
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('8-Direction & Sub-Direction Spatial Analysis', 14, 56);

  const vTableY = 60;
  doc.setFillColor(30, 58, 138);
  doc.rect(14, vTableY, 182, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'bold');
  doc.text('Direction', 17, vTableY + 4.8);
  doc.text('Zone & Element', 45, vTableY + 4.8);
  doc.text('Recommended Placement', 86, vTableY + 4.8);
  doc.text('Current Plan Allocation', 134, vTableY + 4.8);
  doc.text('Status', 175, vTableY + 4.8);

  let vtY = vTableY + 7;
  vastu.zones.forEach((z, idx) => {
    if (idx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(14, vtY, 182, 6.4, 'F');
    }
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(`${COMPASS_LABELS[z.direction] || z.direction}`.slice(0, 14), 17, vtY + 4.4);
    doc.text(`${z.zone.split('(')[0].trim()} (${z.element.split(' ')[0]})`.slice(0, 22), 45, vtY + 4.4);
    doc.text(z.idealFor.join(', ').slice(0, 26), 86, vtY + 4.4);
    const allocatedText = z.currentRooms.length > 0 ? z.currentRooms.join(', ') : 'Open / Setback';
    doc.text(allocatedText.slice(0, 22), 134, vtY + 4.4);

    if (z.complianceStatus === 'compliant') {
      doc.setTextColor(16, 185, 129);
      doc.setFont('helvetica', 'bold');
      doc.text('COMPLIANT', 175, vtY + 4.4);
    } else if (z.complianceStatus === 'partial') {
      doc.setTextColor(217, 119, 6);
      doc.setFont('helvetica', 'bold');
      doc.text('PARTIAL', 175, vtY + 4.4);
    } else {
      doc.setTextColor(220, 38, 38);
      doc.setFont('helvetica', 'bold');
      doc.text('DEVIATION', 175, vtY + 4.4);
    }

    vtY += 6.4;
  });

  // Central Brahmasthan & Open Space Assessment Box (Real Check)
  const openSpaceCrit = vastu.allCriteria.find((c) => c.id.includes('open') || c.id.includes('brahma'));
  const brahmY = 122;
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(251, 191, 36);
  doc.roundedRect(14, brahmY, 182, 20, 2, 2, 'FD');

  doc.setTextColor(146, 64, 14);
  doc.setFontSize(8.8);
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Open Setbacks & Central Brahmasthan Assessment (${openSpaceCrit ? openSpaceCrit.status.toUpperCase() : 'EVALUATED'})`,
    18,
    brahmY + 6.5
  );

  doc.setFontSize(7.2);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(120, 53, 15);
  const brahmLines = doc.splitTextToSize(
    openSpaceCrit
      ? `${openSpaceCrit.actualDirection}. ${openSpaceCrit.explanation}`
      : 'Open setbacks and central Brahmasthan zone evaluated against North/East open-space balance.',
    174
  );
  doc.text(brahmLines.slice(0, 2), 18, brahmY + 12.5);

  // Advisory Vastu Improvement Suggestions & Deviations Box
  const remY = 149;
  doc.setFontSize(11.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('Advisory Vastu Improvement Suggestions & Noted Deviations', 14, remY);

  const remBoxY = 153;
  const combinedSuggestions: string[] = vastu.remedies.slice(0, 6);
  const remBoxHeight = Math.max(52, combinedSuggestions.length * 9 + 18);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, remBoxY, 182, remBoxHeight, 2, 2, 'FD');

  combinedSuggestions.forEach((rem: string, idx: number) => {
    const rowY = remBoxY + 8 + idx * 9;
    doc.setFillColor(16, 185, 129);
    doc.circle(19, rowY - 1.2, 1.2, 'F');
    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const wrapped = doc.splitTextToSize(rem, 168);
    doc.text(wrapped[0], 23, rowY);
  });

  // Explicit Non-Certification Advisory Disclaimer
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Advisory Note: Vastu compliance scores are calculated from geometric spatial heuristics and traditional guidelines, not scientific or regulatory certification.',
    18,
    remBoxY + remBoxHeight - 5
  );

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 287, 210, 10, 'F');
  doc.setTextColor(148, 163, 184);
  doc.setFontSize(7.5);
  doc.text('NIVASA · Comprehensive Vastu Shastra Evaluation & Blueprint Dossier', 14, 293.5);
  doc.text('Page 4 of 4', 185, 293.5);

  const cleanTitle = project.title.toLowerCase().replace(/[^a-z0-9]/g, '_');
  doc.save(`${cleanTitle}_nivasa_architectural_dossier.pdf`);
}
