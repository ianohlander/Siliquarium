/**
 * Siliquarium SciVis Subsystem
 * ConfocalSliceRenderer: Planimetrically exact 2D Optical Confocal Z-Slice
 * (z = -1 Trench, z = 0 Seafloor, z = +1 Pelagic) paired with a synchronized
 * Vertical Water-Column Cross-Section for zero-occlusion inspection of
 * subterranean caverns, dense biofilms, and ballistic spore trajectories.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { PoreState } from '../../core/domain/Pore.js';
import { ISimulationTelemetry, IPoreTelemetry } from '../../engine/SimulationTelemetry.js';
import { LensViewMode } from '../../engine/kinematics/ColonyKinematicsRecorder.js';
import { FilterTurretStain } from './SemanticZoomOrganismRenderer.js';

export type SpatialViewMode = '3d-rov' | 'z-slice';

export interface IConfocalSliceRenderContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly telemetry: ISimulationTelemetry;
  readonly sliceZ: number;
  readonly selectedCoord: HexCoord3D | null;
  readonly lensMode: LensViewMode;
  readonly activeStain?: FilterTurretStain;
  readonly animPhase: number;
}

export interface IConfocalPickTarget {
  readonly coord: HexCoord3D;
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

const SQRT3 = Math.sqrt(3);

export class ConfocalSliceRenderer {
  private lastTargets: IConfocalPickTarget[] = [];

  public pickAt(screenX: number, screenY: number): HexCoord3D | null {
    for (let i = this.lastTargets.length - 1; i >= 0; i--) {
      const t = this.lastTargets[i];
      if (Math.hypot(t.x - screenX, t.y - screenY) <= t.r) {
        return t.coord;
      }
    }
    return null;
  }

  public render(rc: IConfocalSliceRenderContext): void {
    const { ctx, width, height, telemetry, sliceZ } = rc;
    this.lastTargets = [];

    const splitX = Math.floor(width * 0.72);
    this.drawBackdrop(ctx, width, height, splitX);

    const slicePores = telemetry.pores.filter(p => p.coord.z === sliceZ);
    const radius = this.estimateGridRadius(slicePores);
    const hexSize = Math.max(10, Math.min(28, Math.min(splitX - 70, height - 110) / ((radius * 2 + 2) * SQRT3)));
    const cx = splitX * 0.5;
    const cy = height * 0.52;

    this.drawSlicePlane({ rc, slicePores, cx, cy, hexSize });
    this.drawCrossSection({ rc, leftX: splitX + 12, panelW: width - splitX - 24, radius });
    this.drawOrthographicScaleBar(ctx, splitX - 16, height - 88, hexSize);
    this.drawSliceHeader(ctx, sliceZ, slicePores.length, rc.activeStain ?? 'morphology');
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, splitX: number): void {
    ctx.fillStyle = '#040914';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(splitX, 12);
    ctx.lineTo(splitX, h - 12);
    ctx.stroke();
  }

  private estimateGridRadius(pores: readonly IPoreTelemetry[]): number {
    let maxR = 6;
    for (const p of pores) {
      const d = Math.max(Math.abs(p.coord.q), Math.abs(p.coord.r), Math.abs(-p.coord.q - p.coord.r));
      if (d > maxR) maxR = d;
    }
    return maxR;
  }

  private drawSlicePlane(args: {
    rc: IConfocalSliceRenderContext;
    slicePores: readonly IPoreTelemetry[];
    cx: number;
    cy: number;
    hexSize: number;
  }): void {
    const { rc, slicePores, cx, cy, hexSize } = args;
    const { ctx, selectedCoord } = rc;

    for (const p of slicePores) {
      const px = cx + hexSize * (SQRT3 * p.coord.q + SQRT3 * 0.5 * p.coord.r);
      const py = cy + hexSize * (1.5 * p.coord.r);
      this.drawHexCell(ctx, { x: px, y: py, r: hexSize * 0.94, pore: p });
      this.lastTargets.push({ coord: p.coord, x: px, y: py, r: hexSize * 0.85 });

      if (p.state === PoreState.OCCUPIED) {
        this.drawLivingSliceCell(ctx, { x: px, y: py, r: hexSize * 0.72, pore: p, stain: rc.activeStain ?? 'morphology' });
      } else if (p.state === PoreState.CARCASS) {
        this.drawCarcassSliceCell(ctx, px, py, hexSize * 0.55);
      }

      if (selectedCoord && p.coord.equals(selectedCoord)) {
        this.drawReticle(ctx, px, py, hexSize * 0.92);
      }
    }
  }

  private drawHexCell(
    ctx: CanvasRenderingContext2D,
    args: { readonly x: number; readonly y: number; readonly r: number; readonly pore: IPoreTelemetry }
  ): void {
    const { x, y, r, pore: p } = args;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i + Math.PI / 6;
      const vx = x + Math.cos(a) * r;
      const vy = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fillStyle = p.isBasalt ? '#1e293b' : (p.isAqueous ? '#061326' : '#0b192e');
    ctx.fill();
    ctx.strokeStyle = p.isBasalt ? 'rgba(148,163,184,0.30)' : 'rgba(56,189,248,0.14)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  private drawLivingSliceCell(
    ctx: CanvasRenderingContext2D,
    args: { x: number; y: number; r: number; pore: IPoreTelemetry; stain: FilterTurretStain }
  ): void {
    const { x, y, r, pore, stain } = args;
    ctx.fillStyle = stain === 'bioenergetic' ? 'rgba(20,42,74,0.92)' : (pore.hasOrganelle ? '#2e1065' : '#0c2744');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const strokeCol = this.stainStrokeColor(pore, stain);
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.9;
    ctx.stroke();

    if (stain === 'bioenergetic') {
      const pct = Math.max(0.10, Math.min(1, pore.energy / 140));
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
      ctx.stroke();
      return;
    }

    if (pore.hasOrganelle) {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.14, y, Math.max(2.5, r * 0.36), Math.max(1.6, r * 0.21), -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private stainStrokeColor(pore: IPoreTelemetry, stain: FilterTurretStain): string {
    if (stain === 'bioenergetic') return pore.energy >= 115 ? '#facc15' : (pore.energy >= 60 ? '#22d3ee' : '#60a5fa');
    if (stain === 'grn') return (pore.eps ?? 0) > 0.25 ? '#7dd3fc' : (pore.gateCount >= 4 ? '#c084fc' : '#f59e0b');
    if (stain === 'neuromotor') return pore.gateCount >= 2 ? '#38bdf8' : '#64748b';
    if (stain === 'interactome') return pore.gateCount >= 4 ? '#fb7185' : (pore.hasOrganelle ? '#facc15' : '#34d399');
    return pore.isSyncytium ? '#c084fc' : '#34d399';
  }

  private drawCarcassSliceCell(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.save();
    ctx.setLineDash([3, 2]);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawCrossSection(args: {
    rc: IConfocalSliceRenderContext;
    leftX: number;
    panelW: number;
    radius: number;
  }): void {
    const { rc, leftX, panelW, radius } = args;
    const { ctx, height, telemetry, sliceZ } = rc;
    if (panelW < 120) return;

    const topY = 118;
    const plotH = Math.max(140, height - 220);
    ctx.fillStyle = 'rgba(10, 18, 34, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.beginPath();
    ctx.roundRect(leftX, topY, panelW, plotH, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f5b942';
    ctx.font = 'bold 10.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('VERTICAL WATER-COLUMN SECTION (q vs z)', leftX + 10, topY + 18, panelW - 20);

    const zLevels = [2, 1, 0, -1];
    const rowH = (plotH - 42) / zLevels.length;
    zLevels.forEach((zVal, idx) => {
      const ry = topY + 34 + idx * rowH;
      const isCur = zVal === sliceZ;
      ctx.fillStyle = isCur ? 'rgba(56, 189, 248, 0.14)' : 'rgba(15, 23, 42, 0.35)';
      ctx.fillRect(leftX + 8, ry, panelW - 16, rowH - 6);
      ctx.fillStyle = isCur ? '#38bdf8' : '#64748b';
      ctx.font = 'bold 9.5px monospace';
      ctx.fillText(`z = ${zVal >= 0 ? '+' + zVal : zVal}`, leftX + 12, ry + 13);
    });

    for (const p of telemetry.pores) {
      if (p.state !== PoreState.OCCUPIED && !p.hasSpore) continue;
      const zIdx = zLevels.indexOf(p.coord.z);
      if (zIdx < 0) continue;
      const nx = (p.coord.q + radius) / Math.max(1, radius * 2);
      const px = leftX + 46 + nx * (panelW - 60);
      const py = topY + 34 + zIdx * rowH + (rowH - 6) * 0.55;
      ctx.fillStyle = p.hasSpore ? '#e0f2fe' : (p.hasOrganelle ? '#facc15' : '#38bdf8');
      ctx.beginPath();
      ctx.arc(px, py, p.hasSpore ? 3.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawOrthographicScaleBar(ctx: CanvasRenderingContext2D, rightX: number, y: number, hexSize: number): void {
    const barPx = Math.max(28, Math.round(hexSize * SQRT3));
    const boxW = Math.max(barPx + 24, 198);
    ctx.save();
    ctx.fillStyle = 'rgba(7, 13, 25, 0.92)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
    ctx.beginPath();
    ctx.roundRect(rightX - boxW, y - 30, boxW, 32, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9.5px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('50 µm (1 Hex • Planimetric)', rightX - 10, y - 15);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(rightX - barPx - 10, y - 7, barPx, 3);
    ctx.restore();
  }

  private drawSliceHeader(ctx: CanvasRenderingContext2D, sliceZ: number, count: number, stain: FilterTurretStain): void {
    ctx.save();
    ctx.fillStyle = '#f5b942';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'left';
    const label = sliceZ < 0 ? 'SUBTERRANEAN TRENCH' : (sliceZ === 0 ? 'BENTHIC SEAFLOOR' : 'PELAGIC COLUMN');
    ctx.fillText(`CONFOCAL OPTICAL SLICE • z = ${sliceZ} (${label}) • ${count} Pores • Stain: ${stain.toUpperCase()}`, 18, 134);
    ctx.restore();
  }

  private drawReticle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    const rr = r + 3;
    const arm = Math.max(4, rr * 0.38);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * rr, y + sy * (rr - arm));
      ctx.lineTo(x + sx * rr, y + sy * rr);
      ctx.lineTo(x + sx * (rr - arm), y + sy * rr);
      ctx.stroke();
    }
    ctx.restore();
  }
}
