/**
 * Siliquarium SciVis Subsystem
 * SemanticZoomOrganismRenderer: Continuous Macro -> Meso -> Micro semantic zoom
 * cross-fade paired with strict 5-Stain Camera-Locked Filter Turret orthogonality:
 * - Morphology (Brightfield): organic envelopes + golden mitochondrion organelle pods
 * - GRN Histology: ice-blue Somatic Shield, amber Feeder Core, violet Pacemaker diamonds
 * - Bioenergetic PMF: circular per-cell voltage charge arcs (zero mV text spam)
 * - Neuromotor Dye: desaturated slate tissue + tapered flatworm spline, muscle bands & wake
 * - Ecological Interactome: calm backdrop isolating trophic siphons & theft pods
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { PoreState } from '../../core/domain/Pore.js';
import { IPoreTelemetry, ISimulationTelemetry } from '../../engine/SimulationTelemetry.js';
import { ProjectCoordFn, TrophicAndBehaviorOverlayRenderer } from './TrophicAndBehaviorOverlayRenderer.js';
import { CuticleAndFlatwormRenderer } from './CuticleAndFlatwormRenderer.js';

export type FilterTurretStain =
  | 'morphology'
  | 'grn'
  | 'bioenergetic'
  | 'neuromotor'
  | 'interactome';

export interface IOrganellePickTarget {
  readonly coord: HexCoord3D;
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

export interface ISemanticOrganismContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly telemetry: ISimulationTelemetry;
  readonly project: ProjectCoordFn;
  readonly stain: FilterTurretStain;
  readonly zoomLevel: number; // 0.0 (Macro) .. 1.0 (Micro)
  readonly animPhase: number;
  readonly selectedCoord: HexCoord3D | null;
}

export class SemanticZoomOrganismRenderer {
  private lastOrganelleTargets: IOrganellePickTarget[] = [];

  public pickOrganelleAt(screenX: number, screenY: number): HexCoord3D | null {
    for (let i = this.lastOrganelleTargets.length - 1; i >= 0; i--) {
      const t = this.lastOrganelleTargets[i];
      if (Math.hypot(t.x - screenX, t.y - screenY) <= t.r + 4) {
        return t.coord;
      }
    }
    return null;
  }

  public render(sc: ISemanticOrganismContext): void {
    this.lastOrganelleTargets = [];
    const living = sc.telemetry.pores.filter(p => p.state === PoreState.OCCUPIED);
    if (living.length === 0) return;

    const groups = this.groupBySyncytium(living);
    groups.forEach(members => {
      if (members.length >= 2) {
        CuticleAndFlatwormRenderer.drawUnifiedCuticle(sc, members);
      }
    });

    if (sc.stain === 'interactome') {
      this.drawCarcassReservoirs(sc);
    }

    for (const pore of living) {
      this.drawCellAtScale(sc, pore);
    }

    if (sc.selectedCoord) {
      const sel = sc.project(sc.selectedCoord);
      if (sel) this.drawTargetReticle(sc.ctx, sel.x, sel.y, Math.max(14, sel.scale * 0.62));
    }
  }

  private drawCarcassReservoirs(sc: ISemanticOrganismContext): void {
    const { ctx, telemetry, project } = sc;
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#fbbf24';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.14)';
    ctx.lineWidth = 1.6;
    for (const p of telemetry.pores) {
      if (p.state !== PoreState.CARCASS) continue;
      const pt = project(p.coord);
      if (!pt) continue;
      const r = Math.max(5, pt.scale * 0.36);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private groupBySyncytium(pores: readonly IPoreTelemetry[]): Map<string, IPoreTelemetry[]> {
    const map = new Map<string, IPoreTelemetry[]>();
    for (const p of pores) {
      if (!p.syncytiumId) continue;
      const list = map.get(p.syncytiumId) ?? [];
      list.push(p);
      map.set(p.syncytiumId, list);
    }
    return map;
  }

  private drawCellAtScale(sc: ISemanticOrganismContext, pore: IPoreTelemetry): void {
    const { ctx, project, stain, zoomLevel, animPhase } = sc;
    const proj = project(pore.coord);
    if (!proj) return;
    const r = Math.max(5, proj.scale * 0.44);

    if (stain === 'bioenergetic') {
      this.drawPmfArcCell(ctx, { x: proj.x, y: proj.y, r, energy: pore.energy });
      return;
    }

    if (stain === 'grn') {
      this.drawGrnTissueCell(ctx, { x: proj.x, y: proj.y, r, pore, animPhase });
      return;
    }

    if (stain === 'neuromotor') {
      this.drawNeuromotorCell(ctx, { x: proj.x, y: proj.y, r, pore });
      return;
    }

    if (stain === 'interactome') {
      this.drawInteractomeCell(ctx, { x: proj.x, y: proj.y, r, pore });
      return;
    }

    ctx.save();
    ctx.fillStyle = pore.hasOrganelle ? 'rgba(46, 16, 101, 0.74)' : 'rgba(12, 39, 68, 0.78)';
    ctx.strokeStyle = pore.isSyncytium ? '#c084fc' : '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Micro zoom + Morphology stain: glowing golden mitochondrion organelle pod (clickable in 3D)
    if (pore.hasOrganelle && zoomLevel >= 0.45) {
      const ox = proj.x + Math.cos(animPhase * 0.9) * r * 0.16;
      const oy = proj.y + Math.sin(animPhase * 0.9) * r * 0.12;
      const podR = Math.max(4.5, r * 0.42);
      TrophicAndBehaviorOverlayRenderer.drawGoldenOrganellePod(ctx, ox, oy, r);
      this.lastOrganelleTargets.push({ coord: pore.coord, x: ox, y: oy, r: podR });
    }
    ctx.restore();
  }

  private drawNeuromotorCell(
    ctx: CanvasRenderingContext2D,
    args: { readonly x: number; readonly y: number; readonly r: number; readonly pore: IPoreTelemetry }
  ): void {
    const { x, y, r, pore } = args;
    const isExcitable = pore.gateCount >= 2 || Boolean(pore.synapsePulseFired || pore.synapsePulseReceived);
    const isMotor = Boolean(pore.contractileFired || pore.isSyncytium);
    ctx.save();
    ctx.fillStyle = isExcitable ? 'rgba(8, 51, 68, 0.85)' : 'rgba(30, 41, 59, 0.65)';
    ctx.strokeStyle = isExcitable ? '#38bdf8' : '#64748b';
    ctx.lineWidth = isExcitable ? 2.1 : 1.3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isMotor) {
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.55, y);
      ctx.lineTo(x + r * 0.55, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawInteractomeCell(
    ctx: CanvasRenderingContext2D,
    args: { readonly x: number; readonly y: number; readonly r: number; readonly pore: IPoreTelemetry }
  ): void {
    const { x, y, r, pore } = args;
    const isPredator = pore.gateCount >= 4;
    const col = isPredator ? '#fb7185' : (pore.hasOrganelle ? '#facc15' : '#34d399');
    ctx.save();
    ctx.fillStyle = isPredator ? 'rgba(136, 19, 55, 0.52)' : (pore.hasOrganelle ? 'rgba(113, 63, 18, 0.45)' : 'rgba(6, 78, 59, 0.52)');
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (pore.hasOrganelle) {
      TrophicAndBehaviorOverlayRenderer.drawGoldenOrganellePod(ctx, x, y, r * 0.85);
    }
    ctx.restore();
  }

  private drawGrnTissueCell(
    ctx: CanvasRenderingContext2D,
    args: { readonly x: number; readonly y: number; readonly r: number; readonly pore: IPoreTelemetry; readonly animPhase: number }
  ): void {
    const { x, y, r, pore, animPhase } = args;
    const isPacemaker = Boolean(pore.synapsePulseFired || pore.synapsePulseReceived) || (pore.gateCount >= 4 && pore.energy >= 100);
    const isShield = (pore.eps ?? 0) > 0.25;
    const col = isPacemaker ? '#c084fc' : (isShield ? '#7dd3fc' : '#f59e0b');

    ctx.save();
    ctx.fillStyle = isPacemaker ? 'rgba(139, 92, 246, 0.35)' : (isShield ? 'rgba(56, 189, 248, 0.28)' : 'rgba(245, 158, 11, 0.30)');
    ctx.strokeStyle = col;
    ctx.lineWidth = isShield ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stationary Violet Pacemaker Diamond Hub
    if (isPacemaker) {
      const dr = r * (0.48 + 0.08 * Math.sin(animPhase * 2.4));
      ctx.fillStyle = '#e879f9';
      ctx.beginPath();
      ctx.moveTo(x, y - dr);
      ctx.lineTo(x + dr, y);
      ctx.lineTo(x, y + dr);
      ctx.lineTo(x - dr, y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private drawPmfArcCell(
    ctx: CanvasRenderingContext2D,
    args: { readonly x: number; readonly y: number; readonly r: number; readonly energy: number }
  ): void {
    const { x, y, r, energy } = args;
    const pct = Math.max(0.10, Math.min(1, energy / 140));
    const col = energy >= 115 ? '#facc15' : (energy >= 60 ? '#22d3ee' : '#60a5fa');
    ctx.save();
    ctx.fillStyle = 'rgba(20, 42, 74, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = col;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.78, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * pct);
    ctx.stroke();
    ctx.restore();
  }

  private drawTargetReticle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    const arm = Math.max(5, r * 0.4);
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * r, y + sy * (r - arm));
      ctx.lineTo(x + sx * r, y + sy * r);
      ctx.lineTo(x + sx * (r - arm), y + sy * r);
      ctx.stroke();
    }
    ctx.restore();
  }
}
