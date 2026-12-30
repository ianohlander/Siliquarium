/**
 * Siliquarium SciVis Subsystem
 * CuticleAndFlatwormRenderer: Renders unified multicellular syncytial cuticles
 * and cohesive tapered flatworm bodies with eyespots, electric-cyan nerve spine,
 * and amber transverse contractile muscle bands.
 */

import { IPoreTelemetry } from '../../engine/SimulationTelemetry.js';
import { FilterTurretStain, ISemanticOrganismContext } from './SemanticZoomOrganismRenderer.js';

export interface IProjectedMember {
  readonly pore: IPoreTelemetry;
  readonly proj: { readonly x: number; readonly y: number; readonly scale: number };
}

export class CuticleAndFlatwormRenderer {
  public static drawUnifiedCuticle(
    sc: ISemanticOrganismContext,
    members: readonly IPoreTelemetry[]
  ): void {
    const { ctx, project, stain } = sc;
    const pts = members
      .map(m => ({ pore: m, proj: project(m.coord) }))
      .filter((x): x is IProjectedMember => x.proj !== null);
    if (pts.length < 2) return;

    const isContractile = members.some(m => Boolean(m.contractileFired));
    if (isContractile && (stain === 'morphology' || stain === 'neuromotor')) {
      CuticleAndFlatwormRenderer.drawTaperedFlatwormBody(sc, pts);
      return;
    }

    const { hullColor, rimColor } = CuticleAndFlatwormRenderer.colorsForStain(stain);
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

  private static colorsForStain(stain: FilterTurretStain): { hullColor: string; rimColor: string } {
    if (stain === 'neuromotor') {
      return { hullColor: 'rgba(14, 116, 144, 0.28)', rimColor: 'rgba(56, 189, 248, 0.78)' };
    }
    if (stain === 'interactome') {
      return { hullColor: 'rgba(16, 185, 129, 0.22)', rimColor: 'rgba(52, 211, 153, 0.68)' };
    }
    if (stain === 'grn') {
      return { hullColor: 'rgba(56, 189, 248, 0.24)', rimColor: 'rgba(125, 211, 252, 0.65)' };
    }
    return { hullColor: 'rgba(139, 92, 246, 0.24)', rimColor: 'rgba(192, 132, 252, 0.55)' };
  }

  private static drawTaperedFlatwormBody(
    sc: ISemanticOrganismContext,
    pts: readonly IProjectedMember[]
  ): void {
    const { ctx, stain, animPhase } = sc;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.strokeStyle = stain === 'neuromotor' ? 'rgba(30, 58, 72, 0.72)' : 'rgba(16, 185, 129, 0.62)';
    ctx.lineWidth = Math.max(18, pts[0].proj.scale * 0.95);
    ctx.beginPath();
    pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.proj.x, p.proj.y) : ctx.lineTo(p.proj.x, p.proj.y)));
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.stroke();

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
}
