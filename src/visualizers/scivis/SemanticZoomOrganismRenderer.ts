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
        this.drawUnifiedCuticle(sc, members);
      }
    });

    for (const pore of living) {
      this.drawCellAtScale(sc, pore);
    }

    if (sc.selectedCoord) {
      const sel = sc.project(sc.selectedCoord);
      if (sel) this.drawTargetReticle(sc.ctx, sel.x, sel.y, Math.max(14, sel.scale * 0.62));
    }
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

  private drawUnifiedCuticle(sc: ISemanticOrganismContext, members: readonly IPoreTelemetry[]): void {
    const { ctx, project, stain } = sc;
    const pts = members
      .map(m => ({ pore: m, proj: project(m.coord) }))
      .filter((x): x is { pore: IPoreTelemetry; proj: { x: number; y: number; scale: number } } => x.proj !== null);
    if (pts.length < 2) return;

    const isContractile = members.some(m => Boolean(m.contractileFired));
    if (isContractile && (stain === 'morphology' || stain === 'neuromotor')) {
      this.drawTaperedFlatwormBody(sc, pts);
      return;
    }

    const hullColor = stain === 'neuromotor' || stain === 'interactome'
      ? 'rgba(51, 65, 85, 0.34)'
      : (stain === 'grn' ? 'rgba(56, 189, 248, 0.24)' : 'rgba(139, 92, 246, 0.26)');
    const rimColor = stain === 'neuromotor' || stain === 'interactome'
      ? 'rgba(100, 116, 139, 0.45)'
      : (stain === 'grn' ? 'rgba(125, 211, 252, 0.65)' : 'rgba(192, 132, 252, 0.55)');

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i].proj;
      const b = pts[i + 1].proj;
      if (Math.hypot(a.x - b.x, a.y - b.y) > a.scale * 2.2) continue;
      ctx.strokeStyle = hullColor;
      ctx.lineWidth = Math.max(14, a.scale * 0.92);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTaperedFlatwormBody(
    sc: ISemanticOrganismContext,
    pts: readonly { pore: IPoreTelemetry; proj: { x: number; y: number; scale: number } }[]
  ): void {
    const { ctx, stain, animPhase } = sc;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Cohesive tapered green body hull
    ctx.strokeStyle = stain === 'neuromotor' ? 'rgba(30, 58, 72, 0.72)' : 'rgba(16, 185, 129, 0.62)';
    ctx.lineWidth = Math.max(18, pts[0].proj.scale * 0.95);
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.proj.x, p.proj.y) : ctx.lineTo(p.proj.x, p.proj.y)));
    ctx.stroke();

    // Cyan internal nerve spine
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Amber transverse contractile muscle bands + eyespots at head
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i].proj;
      const next = pts[Math.min(pts.length - 1, i + 1)].proj;
      const ang = Math.atan2(next.y - cur.y, next.x - cur.x) + Math.PI * 0.5;
      const bandLen = Math.max(6, cur.scale * 0.34);
      const pulse = 0.75 + 0.25 * Math.sin(animPhase * 2.2 - i * 0.8);
      ctx.strokeStyle = `rgba(251, 146, 60, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cur.x - Math.cos(ang) * bandLen, cur.y - Math.sin(ang) * bandLen);
      ctx.lineTo(cur.x + Math.cos(ang) * bandLen, cur.y + Math.sin(ang) * bandLen);
      ctx.stroke();
    }

    const head = pts[0].proj;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(head.x - 4, head.y - 3, 2.4, 0, Math.PI * 2);
    ctx.arc(head.x + 4, head.y - 3, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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

    const isMuted = stain === 'neuromotor' || stain === 'interactome';
    ctx.save();
    ctx.fillStyle = isMuted ? 'rgba(30, 41, 59, 0.55)' : (pore.hasOrganelle ? 'rgba(46, 16, 101, 0.72)' : 'rgba(12, 39, 68, 0.76)');
    ctx.strokeStyle = isMuted ? 'rgba(100, 116, 139, 0.48)' : (pore.isSyncytium ? '#c084fc' : '#34d399');
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Micro zoom + Morphology stain: glowing golden mitochondrion organelle pod (clickable in 3D)
    if (stain === 'morphology' && pore.hasOrganelle && zoomLevel >= 0.45) {
      const ox = proj.x + Math.cos(animPhase * 0.9) * r * 0.16;
      const oy = proj.y + Math.sin(animPhase * 0.9) * r * 0.12;
      const podR = Math.max(4.5, r * 0.42);
      TrophicAndBehaviorOverlayRenderer.drawGoldenOrganellePod(ctx, ox, oy, r);
      this.lastOrganelleTargets.push({ coord: pore.coord, x: ox, y: oy, r: podR });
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
    const pct = Math.max(0.06, Math.min(1, energy / 140));
    const col = energy >= 115 ? '#facc15' : (energy >= 60 ? '#38bdf8' : '#64748b');
    ctx.save();
    ctx.fillStyle = 'rgba(10, 18, 34, 0.72)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = 2.6;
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
