/**
 * Siliquarium SciVis Subsystem
 * MatteTerrainAndPlumeRenderer: Renders solid, depth-shaded matte 3D hexagonal
 * basalt columns and warm rising volumetric hydrothermal vent plumes—replacing
 * high-clutter neon wireframe terrain with museum-grade scientific readability.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { ISimulationTelemetry } from '../../engine/SimulationTelemetry.js';
import { ProjectCoordFn } from './TrophicAndBehaviorOverlayRenderer.js';

export interface IMatteTerrainContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly telemetry: ISimulationTelemetry;
  readonly project: ProjectCoordFn;
  readonly animPhase: number;
  readonly dimFactor: number; // 1.0 = normal, 0.35 = spotlighted neuromotor/interactome
}

export class MatteTerrainAndPlumeRenderer {
  public static renderTerrain(tc: IMatteTerrainContext): void {
    const { ctx, telemetry, project, dimFactor } = tc;
    ctx.save();
    ctx.globalAlpha = Math.max(0.2, Math.min(1, dimFactor));

    for (const p of telemetry.pores) {
      if (p.coord.z > 1 && !p.isBasalt) continue;
      const proj = project(p.coord);
      if (!proj) continue;
      const r = Math.max(6, proj.scale * 0.56);
      const extrudeH = p.isBasalt ? Math.max(10, r * 1.15) : Math.max(4, r * 0.38);
      MatteTerrainAndPlumeRenderer.drawHexPrism({
        ctx,
        x: proj.x,
        y: proj.y,
        r,
        extrudeH,
        isBasalt: p.isBasalt
      });
    }
    ctx.restore();
  }

  public static renderVolumetricPlumes(tc: IMatteTerrainContext): void {
    const { ctx, telemetry, project, animPhase, dimFactor } = tc;
    const vents: HexCoord3D[] = [telemetry.vent.nozzleCoord, ...(telemetry.vent.offshootCoords ?? [])];
    if (vents.length === 0) return;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const baseAlpha = 0.55 * Math.max(0.25, dimFactor);

    for (const vent of vents) {
      const origin = project(vent);
      if (!origin) continue;
      const baseR = Math.max(14, origin.scale * 0.95);
      MatteTerrainAndPlumeRenderer.drawSinglePlume({
        ctx,
        x: origin.x,
        y: origin.y,
        baseR,
        animPhase,
        alpha: baseAlpha
      });
    }
    ctx.restore();
  }

  private static drawHexPrism(args: {
    readonly ctx: CanvasRenderingContext2D;
    readonly x: number;
    readonly y: number;
    readonly r: number;
    readonly extrudeH: number;
    readonly isBasalt: boolean;
  }): void {
    const { ctx, x, y, r, extrudeH, isBasalt } = args;
    const pts = MatteTerrainAndPlumeRenderer.hexVertices(x, y, r);

    // Side extruded faces (front lower three edges: indices 0..3)
    ctx.fillStyle = isBasalt ? '#0a1220' : '#060c17';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.lineTo(pts[3].x, pts[3].y);
    ctx.lineTo(pts[3].x, pts[3].y + extrudeH);
    ctx.lineTo(pts[2].x, pts[2].y + extrudeH);
    ctx.lineTo(pts[1].x, pts[1].y + extrudeH);
    ctx.lineTo(pts[0].x, pts[0].y + extrudeH);
    ctx.closePath();
    ctx.fill();

    // Top matte mineral cap
    ctx.fillStyle = isBasalt ? '#172338' : '#0b1526';
    ctx.strokeStyle = isBasalt ? 'rgba(71, 85, 105, 0.55)' : 'rgba(30, 58, 95, 0.38)';
    ctx.lineWidth = isBasalt ? 1.1 : 0.7;
    ctx.beginPath();
    pts.forEach((pt, i) => (i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private static hexVertices(cx: number, cy: number, r: number): { x: number; y: number }[] {
    const verts: { x: number; y: number }[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      verts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.56 });
    }
    return verts;
  }

  private static drawSinglePlume(args: {
    readonly ctx: CanvasRenderingContext2D;
    readonly x: number;
    readonly y: number;
    readonly baseR: number;
    readonly animPhase: number;
    readonly alpha: number;
  }): void {
    const { ctx, x, y, baseR, animPhase, alpha } = args;
    for (let i = 0; i < 5; i++) {
      const u = ((animPhase * 0.14 + i * 0.2) % 1);
      const py = y - u * baseR * 4.4;
      const sway = Math.sin(animPhase * 0.6 + i * 1.4) * (baseR * 0.38 * u);
      const pr = baseR * (0.65 + u * 1.45);
      const layerAlpha = alpha * (1 - u) * 0.65;

      const grad = ctx.createRadialGradient(x + sway, py, pr * 0.08, x + sway, py, pr);
      grad.addColorStop(0, `rgba(251, 146, 60, ${layerAlpha.toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(234, 88, 12, ${(layerAlpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x + sway, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
