/**
 * Siliquarium SciVis Subsystem
 * TrophicAndBehaviorOverlayRenderer: Renders clean, directional biological
 * interaction glyphs in 3D ROV space directly from ISimulationTelemetry:
 * - Lytic Predation death bursts & arched crimson siphons (>>>)
 * - Chronic Parasitism violet leeching filaments
 * - Vampiric Kleptoplasty golden organelle theft pods
 * - Syntrophic mutualism emerald bridges, Chelation mineral sparks, and EPS halos
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { ISimulationTelemetry } from '../../engine/SimulationTelemetry.js';

export type ProjectCoordFn = (coord: HexCoord3D) => { x: number; y: number; scale: number } | null;

export interface IBehaviorOverlayContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly telemetry: ISimulationTelemetry;
  readonly project: ProjectCoordFn;
  readonly animPhase: number;
  readonly showTrophicRays: boolean;
}

export class TrophicAndBehaviorOverlayRenderer {
  public static render(bc: IBehaviorOverlayContext): void {
    const { telemetry, showTrophicRays } = bc;
    const animT = (bc.animPhase * 0.25) % 1;

    if (showTrophicRays) {
      TrophicAndBehaviorOverlayRenderer.drawPredationAndLysis(bc, animT);
      TrophicAndBehaviorOverlayRenderer.drawKleptoplasty(bc, animT);
      TrophicAndBehaviorOverlayRenderer.drawSyntrophy(bc, animT);
      TrophicAndBehaviorOverlayRenderer.drawScavenging(bc, animT);
    }

    if (telemetry.chelationEvents && telemetry.chelationEvents.length > 0) {
      TrophicAndBehaviorOverlayRenderer.drawChelationSparks(bc, animT);
    }
  }

  private static drawPredationAndLysis(bc: IBehaviorOverlayContext, animT: number): void {
    const events = bc.telemetry.predationEvents;
    if (!events || events.length === 0) return;

    for (const ev of events) {
      const pPrey = bc.project(ev.preyCoord);
      const pPred = bc.project(ev.predatorCoord);
      if (!pPrey || !pPred) continue;

      const beamCol = ev.preyKilled ? '#fb7185' : '#e879f9';
      const archH = ev.preyKilled ? 30 : 38;
      TrophicAndBehaviorOverlayRenderer.drawDirectionalArch({
        ctx: bc.ctx, pFrom: pPrey, pTo: pPred, color: beamCol, archH, animT, showChevrons: true, beadColor: '#fde047'
      });

      if (ev.preyKilled) {
        TrophicAndBehaviorOverlayRenderer.drawLysisBurst(bc.ctx, pPrey.x, pPrey.y, animT);
      }
    }
  }

  private static drawKleptoplasty(bc: IBehaviorOverlayContext, animT: number): void {
    const events = bc.telemetry.kleptoplastyEvents;
    if (!events || events.length === 0) return;

    for (const ev of events) {
      const pPrey = bc.project(ev.preyCoord);
      const pPred = bc.project(ev.predatorCoord);
      if (!pPrey || !pPred) continue;

      const pt = TrophicAndBehaviorOverlayRenderer.drawDirectionalArch({
        ctx: bc.ctx, pFrom: pPrey, pTo: pPred, color: '#fb7185', archH: 44, animT, showChevrons: true, beadColor: null
      });
      if (pt) {
        TrophicAndBehaviorOverlayRenderer.drawGoldenOrganellePod(bc.ctx, pt.x, pt.y, 14);
      }
    }
  }

  private static drawSyntrophy(bc: IBehaviorOverlayContext, animT: number): void {
    const events = bc.telemetry.syntrophyEvents;
    if (!events || events.length === 0) return;

    for (const ev of events) {
      const pA = bc.project(ev.from);
      const pB = bc.project(ev.to);
      if (!pA || !pB) continue;
      TrophicAndBehaviorOverlayRenderer.drawDirectionalArch({
        ctx: bc.ctx, pFrom: pA, pTo: pB, color: '#34d399', archH: 24, animT, showChevrons: false, beadColor: '#a7f3d0'
      });
    }
  }

  private static drawScavenging(bc: IBehaviorOverlayContext, animT: number): void {
    const events = bc.telemetry.scavengeEvents;
    if (!events || events.length === 0) return;

    for (const ev of events) {
      const pCar = bc.project(ev.carcassCoord);
      const pScav = bc.project(ev.scavengerCoord);
      if (!pCar || !pScav) continue;
      TrophicAndBehaviorOverlayRenderer.drawDirectionalArch({
        ctx: bc.ctx, pFrom: pCar, pTo: pScav, color: '#fbbf24', archH: 26, animT, showChevrons: true, beadColor: '#fef08a'
      });
    }
  }

  private static drawChelationSparks(bc: IBehaviorOverlayContext, animT: number): void {
    const { ctx, project } = bc;
    for (const ev of bc.telemetry.chelationEvents ?? []) {
      const pCell = project(ev.coord);
      if (!pCell) continue;
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      for (let k = 0; k < 4; k++) {
        const u = (animT + k * 0.25) % 1;
        const a = k * (Math.PI * 0.5) + u * 1.4;
        const dist = (1 - u) * Math.max(10, pCell.scale * 0.55);
        ctx.beginPath();
        ctx.arc(pCell.x + Math.cos(a) * dist, pCell.y + Math.sin(a) * dist, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private static drawLysisBurst(ctx: CanvasRenderingContext2D, x: number, y: number, animT: number): void {
    const burstR = 12 + animT * 18;
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, 1 - animT * 0.8);
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y, burstR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#fde047';
    for (let k = 0; k < 6; k++) {
      const a = k * (Math.PI / 3) + animT * 0.7;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * burstR, y + Math.sin(a) * burstR, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  public static drawGoldenOrganellePod(ctx: CanvasRenderingContext2D, cx: number, cy: number, cellR: number): void {
    const rx = Math.max(3.5, cellR * 0.42);
    const ry = Math.max(2.2, cellR * 0.24);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef9c3';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.5, 0);
    ctx.lineTo(-rx * 0.15, -ry * 0.45);
    ctx.lineTo(rx * 0.15, ry * 0.45);
    ctx.lineTo(rx * 0.5, -ry * 0.2);
    ctx.stroke();
    ctx.restore();
  }

  private static drawDirectionalArch(args: {
    ctx: CanvasRenderingContext2D;
    pFrom: { x: number; y: number };
    pTo: { x: number; y: number };
    color: string;
    archH: number;
    animT: number;
    showChevrons: boolean;
    beadColor: string | null;
  }): { x: number; y: number } {
    const { ctx, pFrom, pTo, color, archH, animT, showChevrons, beadColor } = args;
    const cx = (pFrom.x + pTo.x) * 0.5;
    const cy = Math.min(pFrom.y, pTo.y) - archH;
    const qPt = (t: number) => ({
      x: (1 - t) * (1 - t) * pFrom.x + 2 * (1 - t) * t * cx + t * t * pTo.x,
      y: (1 - t) * (1 - t) * pFrom.y + 2 * (1 - t) * t * cy + t * t * pTo.y
    });

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(pFrom.x, pFrom.y);
    ctx.quadraticCurveTo(cx, cy, pTo.x, pTo.y);
    ctx.stroke();

    if (showChevrons) {
      for (const f of [0.28, 0.52, 0.76]) {
        const pt = qPt(f);
        const ang = Math.atan2(
          2 * (1 - f) * (cy - pFrom.y) + 2 * f * (pTo.y - cy),
          2 * (1 - f) * (cx - pFrom.x) + 2 * f * (pTo.x - cx)
        );
        TrophicAndBehaviorOverlayRenderer.drawChevron(ctx, { x: pt.x, y: pt.y, ang, size: 6.2 });
      }
    }

    const beadPt = qPt(animT);
    if (beadColor) {
      ctx.fillStyle = beadColor;
      ctx.beginPath();
      ctx.arc(beadPt.x, beadPt.y, 4.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return beadPt;
  }

  private static drawChevron(
    ctx: CanvasRenderingContext2D,
    args: { readonly x: number; readonly y: number; readonly ang: number; readonly size: number }
  ): void {
    const { x, y, ang, size } = args;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-size, -size * 0.7);
    ctx.lineTo(0, 0);
    ctx.lineTo(-size, size * 0.7);
    ctx.stroke();
    ctx.restore();
  }
}
