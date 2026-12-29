/**
 * Siliquarium Organic Organism Silhouette, Smooth Motion Trail & Stimulus Cloud Renderer.
 * Ensures multicellular organisms of ANY size (2-cell flatworms to mega-syncytia) read
 * immediately as enclosed living bodies with a shared outer membrane, perimeter skin contour,
 * clear anterior head polarity, and clean short curved motion wakes (zero camera-pan laser lines).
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
  readonly q: number;
  readonly r: number;
  readonly z: number;
  readonly color: string;
}

export class OrganismSilhouetteAndMotionRenderer {
  private static readonly MAX_TRAIL_POINTS = 5;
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
      this.updateMotionTrails(occupied);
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
      const r = this.estimateHexRadius(ventHex) * 3.8;
      const isToxin = telemetry.vent.toxinT;
      const g = ctx.createRadialGradient(
        ventHex.centerScreen.x, ventHex.centerScreen.y, r * 0.08,
        ventHex.centerScreen.x, ventHex.centerScreen.y, r
      );
      if (isToxin) {
        g.addColorStop(0, 'rgba(192, 38, 211, 0.38)');
        g.addColorStop(0.55, 'rgba(244, 63, 94, 0.16)');
        g.addColorStop(1, 'rgba(244, 63, 94, 0)');
      } else {
        g.addColorStop(0, 'rgba(245, 158, 11, 0.36)');
        g.addColorStop(0.55, 'rgba(16, 185, 129, 0.14)');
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
        ? 'rgba(192, 132, 252, 0.24)'
        : 'rgba(52, 211, 153, 0.18)';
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
      if (members.length < 2) continue;
      this.drawGroupEnvelope(ctx, members, byKey);
    }
  }

  private drawGroupEnvelope(
    ctx: CanvasRenderingContext2D,
    members: readonly ISilhouetteProjectedHex[],
    byKey: ReadonlyMap<string, ISilhouetteProjectedHex>
  ): void {
    const baseColor = members[0].pore.speciesTaxon?.auraColor ?? '#34d399';
    const hexR = this.estimateHexRadius(members[0]);
    const isLargeColony = members.length > 32;
    const memberKeys = new Set(members.map(m => m.pore.coord.toKey()));

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Soft translucent enveloping membrane sheath across all bonded segments
    for (const m of members) {
      let bondedCount = 0;
      for (const nbCoord of m.pore.coord.getPlanarNeighbors()) {
        const nk = nbCoord.toKey();
        if (!memberKeys.has(nk)) continue;
        bondedCount++;
        if (nk <= m.pore.coord.toKey()) continue;
        const nb = byKey.get(nk);
        if (!nb) continue;

        ctx.strokeStyle = this.withAlpha(baseColor, isLargeColony ? 0.18 : 0.30);
        ctx.lineWidth = Math.max(9, hexR * (isLargeColony ? 1.15 : 1.32));
        ctx.beginPath();
        ctx.moveTo(m.centerScreen.x, m.centerScreen.y);
        ctx.lineTo(nb.centerScreen.x, nb.centerScreen.y);
        ctx.stroke();

        if (!isLargeColony) {
          ctx.strokeStyle = this.withAlpha(baseColor, 0.58);
          ctx.lineWidth = Math.max(3, hexR * 0.36);
          ctx.beginPath();
          ctx.moveTo(m.centerScreen.x, m.centerScreen.y);
          ctx.lineTo(nb.centerScreen.x, nb.centerScreen.y);
          ctx.stroke();
        }
      }

      // 2. Crisp outer cuticle/skin rim on boundary cells so organisms read as enclosed bodies
      if (bondedCount < 6 && hexR >= 5) {
        const rimR = Math.max(6, hexR * 0.68);
        ctx.fillStyle = this.withAlpha(baseColor, isLargeColony ? 0.14 : 0.22);
        ctx.beginPath();
        ctx.arc(m.centerScreen.x, m.centerScreen.y, rimR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = this.withAlpha(baseColor, isLargeColony ? 0.45 : 0.72);
        ctx.lineWidth = isLargeColony ? 1.2 : 1.8;
        ctx.beginPath();
        ctx.arc(m.centerScreen.x, m.centerScreen.y, rimR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3. Highlight anterior sensory head cap (highest-energy or actively contracting leader)
    const head = members.reduce((a, b) => (b.pore.energy > a.pore.energy ? b : a));
    const headR = Math.max(6, hexR * 0.46);
    ctx.fillStyle = this.withAlpha(baseColor, 0.42);
    ctx.beginPath();
    ctx.arc(head.centerScreen.x, head.centerScreen.y, headR * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(head.centerScreen.x, head.centerScreen.y, headR, 0, Math.PI * 2);
    ctx.stroke();
  }

  private updateMotionTrails(occupied: readonly ISilhouetteProjectedHex[]): void {
    const aliveIds = new Set<string>();
    for (const h of occupied) {
      const id = h.pore.id;
      if (!id) continue;
      aliveIds.add(id);
      const { q, r, z } = h.pore.coord;
      let trail = this.cellTrails.get(id);
      if (!trail) {
        trail = [{ x: h.centerScreen.x, y: h.centerScreen.y, q, r, z, color: '#38bdf8' }];
        this.cellTrails.set(id, trail);
        continue;
      }
      const last = trail[trail.length - 1];
      const hexDist = Math.abs(q - last.q) + Math.abs(r - last.r) + Math.abs(z - last.z);
      if (hexDist === 0) continue; // Ignore camera pan/zoom/orbit on stationary cells!
      if (hexDist > 2) {
        // ID recycled or teleported across basin: reset trail instead of drawing a cross-screen laser line
        trail.length = 0;
      }
      const col = h.pore.contractileFired ? '#f97316' : (h.pore.speciesTaxon?.auraColor ?? '#38bdf8');
      trail.push({ x: h.centerScreen.x, y: h.centerScreen.y, q, r, z, color: col });
      if (trail.length > OrganismSilhouetteAndMotionRenderer.MAX_TRAIL_POINTS) trail.shift();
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
        if (Math.hypot(b.x - a.x, b.y - a.y) > 95) continue;
        const frac = i / trail.length;
        ctx.strokeStyle = this.withAlpha(b.color, frac * 0.48);
        ctx.lineWidth = 1.4 + frac * 3.0;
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
    for (const ev of events) {
      const fromHex = byKey.get(ev.from.toKey());
      const toHex = byKey.get(ev.to.toKey());
      if (!fromHex || !toHex) continue;
      const dx = toHex.centerScreen.x - fromHex.centerScreen.x;
      const dy = toHex.centerScreen.y - fromHex.centerScreen.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4 || dist > 110) continue;

      const angle = Math.atan2(dy, dx);
      const midX = (fromHex.centerScreen.x + toHex.centerScreen.x) * 0.5;
      const midY = (fromHex.centerScreen.y + toHex.centerScreen.y) * 0.5;

      ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(midX - Math.cos(angle - 0.6) * 7, midY - Math.sin(angle - 0.6) * 7);
      ctx.lineTo(midX + Math.cos(angle) * 5, midY + Math.sin(angle) * 5);
      ctx.lineTo(midX - Math.cos(angle + 0.6) * 7, midY - Math.sin(angle + 0.6) * 7);
      ctx.stroke();
    }
  }

  private estimateHexRadius(h: ISilhouetteProjectedHex): number {
    const v0 = h.topScreenVertices[0];
    if (!v0) return 14;
    return Math.min(64, Math.max(5, Math.hypot(v0.x - h.centerScreen.x, v0.y - h.centerScreen.y)));
  }

  private withAlpha(hexColor: string, alpha: number): string {
    const clean = hexColor.replace('#', '');
    if (clean.length !== 6) return `rgba(52, 211, 153, ${alpha.toFixed(2)})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(2)})`;
  }
}
