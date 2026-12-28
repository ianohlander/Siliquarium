/**
 * Siliquarium Organic Organism Silhouette, Smooth Motion Trail & Stimulus Cloud Renderer.
 * Fixes visual hierarchy inversion so multicellular organisms read immediately as cohesive,
 * living bodies (not disconnected dots in a bright hex cage), with:
 * 1. Soft organic body membranes wrapping bonded syncytial chains & rosettes + anterior head glow
 * 2. Fading comet-tail motion trails & directional propulsion chevrons on contractile motion
 * 3. Translucent stimulus clouds (warm food plumes, violet toxin hazes, lavender morphogen halos).
 */

import { PoreState } from '../../core/domain/Pore.js';
import { IPoreTelemetry, ISimulationTelemetry } from '../../engine/SimulationTelemetry.js';

export interface ISilhouetteProjectedHex {
  readonly pore: IPoreTelemetry;
  readonly centerScreen: { readonly x: number; readonly y: number };
  readonly topScreenVertices: readonly { readonly x: number; readonly y: number }[];
}

interface IMotionTrailSample {
  readonly x: number;
  readonly y: number;
  readonly tick: number;
  readonly color: string;
}

export class OrganismSilhouetteAndMotionRenderer {
  private static readonly MAX_TRAIL_POINTS = 14;
  private readonly cellTrails = new Map<string, IMotionTrailSample[]>();
  private lastTickSeen = -1;

  public render(
    ctx: CanvasRenderingContext2D,
    projectedHexes: readonly ISilhouetteProjectedHex[],
    telemetry: ISimulationTelemetry
  ): void {
    const byKey = new Map<string, ISilhouetteProjectedHex>();
    const occupied: ISilhouetteProjectedHex[] = [];
    for (const h of projectedHexes) {
      byKey.set(h.pore.coord.toKey(), h);
      if (h.pore.state === PoreState.OCCUPIED) occupied.push(h);
    }

    if (telemetry.tick !== this.lastTickSeen) {
      this.updateMotionTrails(occupied, telemetry.tick);
      this.lastTickSeen = telemetry.tick;
    }

    ctx.save();
    this.drawStimulusClouds(ctx, byKey, telemetry);
    this.drawOrganicBodySilhouettes(ctx, occupied, byKey);
    this.drawFadingMotionTrails(ctx);
    this.drawContractilePropulsionChevrons(ctx, byKey, telemetry);
    ctx.restore();
  }

  private drawStimulusClouds(
    ctx: CanvasRenderingContext2D,
    byKey: ReadonlyMap<string, ISilhouetteProjectedHex>,
    telemetry: ISimulationTelemetry
  ): void {
    const ventHex = byKey.get(telemetry.vent.nozzleCoord.toKey());
    if (ventHex) {
      const r = this.estimateHexRadius(ventHex) * 3.4;
      const isToxin = telemetry.vent.toxinT;
      const g = ctx.createRadialGradient(
        ventHex.centerScreen.x, ventHex.centerScreen.y, r * 0.08,
        ventHex.centerScreen.x, ventHex.centerScreen.y, r
      );
      if (isToxin) {
        g.addColorStop(0, 'rgba(192, 38, 211, 0.32)');
        g.addColorStop(0.55, 'rgba(244, 63, 94, 0.14)');
        g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      } else {
        g.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
        g.addColorStop(0.55, 'rgba(16, 185, 129, 0.13)');
        g.addColorStop(1, 'rgba(16, 185, 129, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ventHex.centerScreen.x, ventHex.centerScreen.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const h of byKey.values()) {
      if (!h.pore.morphogenSecreted && (h.pore.eps ?? 0) < 0.8) continue;
      const r = this.estimateHexRadius(h) * 1.45;
      ctx.fillStyle = h.pore.morphogenSecreted
        ? 'rgba(192, 132, 252, 0.22)'
        : 'rgba(52, 211, 153, 0.16)';
      ctx.beginPath();
      ctx.arc(h.centerScreen.x, h.centerScreen.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawOrganicBodySilhouettes(
    ctx: CanvasRenderingContext2D,
    occupied: readonly ISilhouetteProjectedHex[],
    byKey: ReadonlyMap<string, ISilhouetteProjectedHex>
  ): void {
    const groups = new Map<string, ISilhouetteProjectedHex[]>();
    for (const h of occupied) {
      const gid = h.pore.syncytiumId ?? (h.pore.cladeId ? `clade:${h.pore.cladeId}` : null);
      if (!gid) continue;
      let list = groups.get(gid);
      if (!list) { list = []; groups.set(gid, list); }
      list.push(h);
    }

    for (const members of groups.values()) {
      if (members.length < 2 || members.length > 28) continue;
      const baseColor = members[0].pore.speciesTaxon?.auraColor ?? '#34d399';
      const hexR = this.estimateHexRadius(members[0]);
      const memberKeys = new Set(members.map(m => m.pore.coord.toKey()));

      // 1. Soft translucent organic membrane envelope connecting adjacent bonded segments
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const m of members) {
        for (const nbCoord of m.pore.coord.getPlanarNeighbors()) {
          const nk = nbCoord.toKey();
          if (!memberKeys.has(nk) || nk <= m.pore.coord.toKey()) continue;
          const nb = byKey.get(nk);
          if (!nb) continue;

          ctx.strokeStyle = this.withAlpha(baseColor, 0.28);
          ctx.lineWidth = Math.max(10, hexR * 1.18);
          ctx.beginPath();
          ctx.moveTo(m.centerScreen.x, m.centerScreen.y);
          ctx.lineTo(nb.centerScreen.x, nb.centerScreen.y);
          ctx.stroke();

          ctx.strokeStyle = this.withAlpha(baseColor, 0.62);
          ctx.lineWidth = Math.max(3, hexR * 0.34);
          ctx.beginPath();
          ctx.moveTo(m.centerScreen.x, m.centerScreen.y);
          ctx.lineTo(nb.centerScreen.x, nb.centerScreen.y);
          ctx.stroke();
        }
      }

      // 2. Highlight leading/highest-energy segment as a subtle sensory anterior head cap
      const head = members.reduce((a, b) => (b.pore.energy > a.pore.energy ? b : a));
      const headR = Math.max(6, hexR * 0.42);
      ctx.fillStyle = this.withAlpha(baseColor, 0.36);
      ctx.beginPath();
      ctx.arc(head.centerScreen.x, head.centerScreen.y, headR * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(head.centerScreen.x, head.centerScreen.y, headR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private updateMotionTrails(occupied: readonly ISilhouetteProjectedHex[], tick: number): void {
    const aliveIds = new Set<string>();
    for (const h of occupied) {
      const id = h.pore.id;
      if (!id) continue;
      aliveIds.add(id);
      let trail = this.cellTrails.get(id);
      if (!trail) {
        trail = [];
        this.cellTrails.set(id, trail);
      }
      const last = trail[trail.length - 1];
      const moved = !last || Math.hypot(h.centerScreen.x - last.x, h.centerScreen.y - last.y) > 4;
      if (moved) {
        const col = h.pore.contractileFired ? '#f97316' : (h.pore.speciesTaxon?.auraColor ?? '#38bdf8');
        trail.push({ x: h.centerScreen.x, y: h.centerScreen.y, tick, color: col });
        if (trail.length > OrganismSilhouetteAndMotionRenderer.MAX_TRAIL_POINTS) trail.shift();
      }
    }
    for (const key of this.cellTrails.keys()) {
      if (!aliveIds.has(key)) this.cellTrails.delete(key);
    }
  }

  private drawFadingMotionTrails(ctx: CanvasRenderingContext2D): void {
    ctx.lineCap = 'round';
    for (const trail of this.cellTrails.values()) {
      if (trail.length < 2) continue;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1];
        const b = trail[i];
        const frac = i / trail.length;
        ctx.strokeStyle = this.withAlpha(b.color, frac * 0.72);
        ctx.lineWidth = 1.5 + frac * 3.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  private drawContractilePropulsionChevrons(
    ctx: CanvasRenderingContext2D,
    byKey: ReadonlyMap<string, ISilhouetteProjectedHex>,
    telemetry: ISimulationTelemetry
  ): void {
    const events = telemetry.contractileEvents;
    if (!events || events.length === 0) return;

    ctx.lineCap = 'round';
    for (const ev of events) {
      const src = byKey.get(ev.from.toKey());
      const dst = byKey.get(ev.to.toKey());
      if (!src || !dst) continue;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(src.centerScreen.x, src.centerScreen.y);
      ctx.lineTo(dst.centerScreen.x, dst.centerScreen.y);
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(dst.centerScreen.x, dst.centerScreen.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private estimateHexRadius(hex: ISilhouetteProjectedHex): number {
    if (hex.topScreenVertices.length === 0) return 14;
    const v0 = hex.topScreenVertices[0];
    return Math.max(8, Math.min(44, Math.hypot(v0.x - hex.centerScreen.x, v0.y - hex.centerScreen.y)));
  }

  private withAlpha(hexColor: string, alpha: number): string {
    const clean = hexColor.replace('#', '');
    if (clean.length !== 6) return `rgba(52, 211, 153, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}
