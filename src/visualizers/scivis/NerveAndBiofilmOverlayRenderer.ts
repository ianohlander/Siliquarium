/**
 * Siliquarium SciVis Subsystem
 * NerveAndBiofilmOverlayRenderer: Renders the neuromotor & biofilm visualizers
 * from the 12-Behavior Atlas:
 * - Behavior 9: Translucent EPS Biofilm Shield viscoelastic halos
 * - Behavior 11: Blazing white -> electric-cyan directional nerve comet waves
 * - Behavior 12: Fading <<<< chevron glide wake behind contractile crawlers
 */

import { PoreState } from '../../core/domain/Pore.js';
import { IPoreTelemetry, ISimulationTelemetry } from '../../engine/SimulationTelemetry.js';
import { FilterTurretStain } from './SemanticZoomOrganismRenderer.js';
import { ProjectCoordFn } from './TrophicAndBehaviorOverlayRenderer.js';

export interface INerveBiofilmContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly telemetry: ISimulationTelemetry;
  readonly project: ProjectCoordFn;
  readonly stain: FilterTurretStain;
  readonly animPhase: number;
}

export class NerveAndBiofilmOverlayRenderer {
  public static render(nc: INerveBiofilmContext): void {
    if (nc.stain === 'morphology' || nc.stain === 'grn') {
      NerveAndBiofilmOverlayRenderer.drawEpsBiofilmHalos(nc);
    }
    if (nc.stain === 'morphology' || nc.stain === 'neuromotor') {
      NerveAndBiofilmOverlayRenderer.drawNerveCometWaves(nc);
      NerveAndBiofilmOverlayRenderer.drawContractileWakes(nc);
    }
  }

  private static drawEpsBiofilmHalos(nc: INerveBiofilmContext): void {
    const { ctx, telemetry, project } = nc;
    ctx.save();
    for (const p of telemetry.pores) {
      if (p.state !== PoreState.OCCUPIED || (p.eps ?? 0) <= 0.25) continue;
      const pt = project(p.coord);
      if (!pt) continue;
      const r = Math.max(9, pt.scale * 0.62);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.14)';
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.48)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private static drawNerveCometWaves(nc: INerveBiofilmContext): void {
    const { ctx, telemetry, project, animPhase } = nc;
    const firing: IPoreTelemetry[] = [];
    const receiving: IPoreTelemetry[] = [];

    for (const p of telemetry.pores) {
      if (p.state !== PoreState.OCCUPIED) continue;
      if (p.synapsePulseFired) firing.push(p);
      if (p.synapsePulseReceived) receiving.push(p);
    }
    if (firing.length === 0 && receiving.length === 0) return;

    ctx.save();
    for (const src of firing) {
      const pA = project(src.coord);
      if (!pA) continue;
      // Blazing white -> electric cyan comet head
      const grad = ctx.createRadialGradient(pA.x, pA.y, 1, pA.x, pA.y, Math.max(12, pA.scale * 0.72));
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.4, 'rgba(56, 189, 248, 0.65)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pA.x, pA.y, Math.max(12, pA.scale * 0.72), 0, Math.PI * 2);
      ctx.fill();

      for (const dst of receiving) {
        if (src.coord.distanceTo(dst.coord) > 3) continue;
        const pB = project(dst.coord);
        if (!pB) continue;
        NerveAndBiofilmOverlayRenderer.drawCometArc(ctx, pA, pB, (animPhase * 0.6) % 1);
      }
    }
    ctx.restore();
  }

  private static drawCometArc(
    ctx: CanvasRenderingContext2D,
    pA: { readonly x: number; readonly y: number },
    pB: { readonly x: number; readonly y: number },
    t: number
  ): void {
    const grad = ctx.createLinearGradient(pA.x, pA.y, pB.x, pB.y);
    grad.addColorStop(0, 'rgba(100, 116, 139, 0.25)');
    grad.addColorStop(0.6, 'rgba(56, 189, 248, 0.85)');
    grad.addColorStop(1, '#ffffff');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(pA.x, pA.y);
    ctx.lineTo(pB.x, pB.y);
    ctx.stroke();

    const bx = pA.x + (pB.x - pA.x) * t;
    const by = pA.y + (pB.y - pA.y) * t;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawContractileWakes(nc: INerveBiofilmContext): void {
    const { ctx, telemetry, project } = nc;
    ctx.save();
    for (const p of telemetry.pores) {
      if (p.state !== PoreState.OCCUPIED || !p.contractileFired) continue;
      const pt = project(p.coord);
      if (!pt) continue;
      for (let k = 1; k <= 3; k++) {
        const wx = pt.x - k * 8;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.65 - k * 0.18).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(wx + 4, pt.y - 4);
        ctx.lineTo(wx, pt.y);
        ctx.lineTo(wx + 4, pt.y + 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}
