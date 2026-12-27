/**
 * Siliquarium Metazoan Signaling & Developmental Morphogen Engine.
 * Models 1-tick directional intercellular bioelectric pulses (nerve-net primitives),
 * diffusible developmental morphogen gradients (Hox-like positional operon switching),
 * and local mechanical acoustic ripples from contractile motion.
 * Strictly zero-DOM, deterministic, and blind to organism goals.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { Pore, PoreState } from '../../core/domain/Pore.js';

export interface IMetazoanFieldState {
  readonly morphogens: readonly [string, number][];
  readonly synapticPulses: readonly string[];
  readonly acousticRipples: readonly string[];
}

export class MetazoanSignalingEngine {
  private readonly morphogenDecay: number;
  private readonly morphogenDiffusion: number;
  private readonly morphogens = new Map<string, number>();
  private synapticCurrent = new Set<string>();
  private synapticNext = new Set<string>();
  private acousticCurrent = new Set<string>();
  private acousticNext = new Set<string>();

  constructor(opts: {
    readonly morphogenDecay?: number;
    readonly morphogenDiffusion?: number;
  } = {}) {
    this.morphogenDecay = opts.morphogenDecay ?? 0.18;
    this.morphogenDiffusion = opts.morphogenDiffusion ?? 0.24;
  }

  public hasIncomingPulse(coord: HexCoord3D): boolean {
    return this.synapticCurrent.has(coord.toKey());
  }

  public hasAcousticRipple(coord: HexCoord3D): boolean {
    return this.acousticCurrent.has(coord.toKey());
  }

  public getMorphogenLevel(coord: HexCoord3D): number {
    return this.morphogens.get(coord.toKey()) ?? 0;
  }

  /**
   * Queues a 1-tick directional action-potential pulse along the emitting cell's
   * morphogenetic polarity axis into an adjacent occupied neighbor pore.
   */
  public emitDirectionalPulse(sourcePore: Pore): boolean {
    const cell = sourcePore.getResident();
    if (!cell) return false;
    const target = MetazoanSignalingEngine.selectPolarizedNeighbor(sourcePore);
    if (!target) return false;
    this.synapticNext.add(target.coord.toKey());
    return true;
  }

  public secreteMorphogen(coord: HexCoord3D, amount: number = 0.45): void {
    const key = coord.toKey();
    const next = Math.min(1, (this.morphogens.get(key) ?? 0) + Math.max(0, amount));
    this.morphogens.set(key, next);
  }

  public emitAcousticRipple(sourcePore: Pore): void {
    for (const neighbor of sourcePore.getNeighbors()) {
      this.acousticNext.add(neighbor.coord.toKey());
    }
  }

  public stepFields(): void {
    this.synapticCurrent = this.synapticNext;
    this.synapticNext = new Set<string>();
    this.acousticCurrent = this.acousticNext;
    this.acousticNext = new Set<string>();
    this.stepMorphogenDiffusion();
  }

  public reset(): void {
    this.morphogens.clear();
    this.synapticCurrent.clear();
    this.synapticNext.clear();
    this.acousticCurrent.clear();
    this.acousticNext.clear();
  }

  public exportState(): IMetazoanFieldState {
    return {
      morphogens: Array.from(this.morphogens.entries()),
      synapticPulses: Array.from(this.synapticCurrent),
      acousticRipples: Array.from(this.acousticCurrent)
    };
  }

  public importState(state: IMetazoanFieldState): void {
    this.reset();
    for (const [k, v] of state.morphogens) this.morphogens.set(k, v);
    for (const k of state.synapticPulses) this.synapticCurrent.add(k);
    for (const k of state.acousticRipples) this.acousticCurrent.add(k);
  }

  private stepMorphogenDiffusion(): void {
    const spread = new Map<string, number>();
    for (const [key, val] of this.morphogens.entries()) {
      if (val <= 0.005) {
        this.morphogens.delete(key);
        continue;
      }
      const share = (val * this.morphogenDiffusion) / 6;
      const retained = Math.max(0, val * (1 - this.morphogenDecay - this.morphogenDiffusion));
      this.morphogens.set(key, retained);
      const [q, r, z] = key.split(',').map(Number);
      const coord = new HexCoord3D(q, r, z);
      for (const n of coord.getPlanarNeighbors()) {
        const nk = n.toKey();
        spread.set(nk, (spread.get(nk) ?? 0) + share);
      }
    }
    for (const [nk, delta] of spread.entries()) {
      const next = Math.min(1, (this.morphogens.get(nk) ?? 0) + delta);
      if (next > 0.005) this.morphogens.set(nk, next);
    }
  }

  private static selectPolarizedNeighbor(sourcePore: Pore): Pore | null {
    const cell = sourcePore.getResident();
    if (!cell) return null;
    const occupied = sourcePore.getNeighbors().filter(p => p.getState() === PoreState.OCCUPIED);
    if (occupied.length === 0) return null;
    const plan = cell.getMorphogeneticPlan();
    const dir = HexCoord3D.PLANAR_DIRECTIONS[plan.primaryDirection % HexCoord3D.PLANAR_DIRECTIONS.length];
    let best = occupied[0];
    let bestDot = -Infinity;
    for (const n of occupied) {
      const dq = n.coord.q - sourcePore.coord.q;
      const dr = n.coord.r - sourcePore.coord.r;
      const dot = dq * dir[0] + dr * dir[1];
      if (dot > bestDot) {
        bestDot = dot;
        best = n;
      }
    }
    return best;
  }
}
