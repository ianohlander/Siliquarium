/**
 * Siliquarium Dynamic Vent Geology, Mineral Crusting, Rock Micro-Porosity & Vent Lifecycles.
 * Implements:
 *  - #2 Mineral precipitation & chimney crusting at steep thermal boundaries
 *  - #11 Static rock micro-porosity / capillary aperture refuges (narrow/medium/wide)
 *  - #12 Finite hydrothermal vent lifecycles (nascent -> peak -> waning -> dormant -> migration)
 * Zero DOM tokens. 100% deterministic. Zero smuggling (I_+ = 0).
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export type PoreAperture = 'narrow' | 'medium' | 'wide';
export type VentLifecycleStage = 'nascent' | 'peak' | 'waning' | 'dormant';

export interface IVentLifecycleState {
  readonly activeVentCoord: HexCoord3D;
  readonly stage: VentLifecycleStage;
  readonly ageTicks: number;
  readonly lifespanTicks: number;
  readonly outputFactor: number;
  readonly migrationCount: number;
}

export interface IPoreGeologySample {
  readonly aperture: PoreAperture;
  readonly shearProtection: number;
  readonly maxOrganelleCapacity: number;
  readonly mineralCrust: number;
  readonly isSealedByCrust: boolean;
}

export interface IDynamicGeologyConfig {
  readonly initialVentCoord?: HexCoord3D;
  readonly ventLifespanTicks?: number;
  readonly basinRadius?: number;
  readonly crustRate?: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class DynamicVentGeology {
  private activeVentCoord: HexCoord3D;
  private readonly ventLifespanTicks: number;
  private readonly basinRadius: number;
  private readonly crustRate: number;
  private readonly crustMap = new Map<string, number>();
  private ventAgeTicks = 0;
  private migrationCount = 0;

  constructor(config: IDynamicGeologyConfig = {}) {
    this.activeVentCoord = config.initialVentCoord ?? new HexCoord3D(0, 0, 0);
    this.ventLifespanTicks = Math.max(200, config.ventLifespanTicks ?? 18_000);
    this.basinRadius = Math.max(3, config.basinRadius ?? 8);
    this.crustRate = config.crustRate ?? 0.008;
  }

  public stepVentLifecycle(): IVentLifecycleState {
    this.ventAgeTicks++;
    if (this.ventAgeTicks >= this.ventLifespanTicks) {
      this.migrateToNewVent();
    }
    return this.getVentState();
  }

  public getVentState(): IVentLifecycleState {
    const ratio = this.ventAgeTicks / this.ventLifespanTicks;
    const stage = this.classifyStage(ratio);
    const outputFactor = this.computeOutputFactor(ratio);
    return {
      activeVentCoord: this.activeVentCoord,
      stage,
      ageTicks: this.ventAgeTicks,
      lifespanTicks: this.ventLifespanTicks,
      outputFactor,
      migrationCount: this.migrationCount
    };
  }

  /**
   * Steep thermal gradients precipitate sulfide/carbonate crusts;
   * Siderophore chelators actively dissolve crusts back down.
   */
  public updateMineralCrust(coord: HexCoord3D, thermalGradientC: number, chelatorLevel: number): number {
    const key = coord.toKey();
    const prev = this.crustMap.get(key) ?? 0;
    const growth = thermalGradientC > 60 ? this.crustRate * clamp01((thermalGradientC - 60) / 220) : 0;
    const dissolution = clamp01(chelatorLevel) * (this.crustRate * 2.5);
    const next = clamp01(prev + growth - dissolution);
    if (next <= 0.001) {
      this.crustMap.delete(key);
      return 0;
    }
    this.crustMap.set(key, next);
    return next;
  }

  public samplePoreGeology(coord: HexCoord3D): IPoreGeologySample {
    const aperture = this.computeAperture(coord);
    const mineralCrust = this.crustMap.get(coord.toKey()) ?? 0;
    const shearProtection = aperture === 'narrow' ? 0.85 : aperture === 'medium' ? 0.45 : 0.15;
    const maxOrganelleCapacity = aperture === 'narrow' ? 1 : aperture === 'medium' ? 2 : 4;
    return {
      aperture,
      shearProtection,
      maxOrganelleCapacity,
      mineralCrust,
      isSealedByCrust: mineralCrust >= 0.99
    };
  }

  public exportState(): {
    readonly vent: { readonly q: number; readonly r: number; readonly z: number };
    readonly ageTicks: number;
    readonly migrationCount: number;
    readonly crusts: readonly [string, number][];
  } {
    return {
      vent: { q: this.activeVentCoord.q, r: this.activeVentCoord.r, z: this.activeVentCoord.z },
      ageTicks: this.ventAgeTicks,
      migrationCount: this.migrationCount,
      crusts: Array.from(this.crustMap.entries())
    };
  }

  public importState(state: {
    readonly vent: { readonly q: number; readonly r: number; readonly z: number };
    readonly ageTicks: number;
    readonly migrationCount: number;
    readonly crusts: readonly [string, number][];
  }): void {
    this.activeVentCoord = new HexCoord3D(state.vent.q, state.vent.r, state.vent.z);
    this.ventAgeTicks = state.ageTicks;
    this.migrationCount = state.migrationCount;
    this.crustMap.clear();
    for (const [k, v] of state.crusts) this.crustMap.set(k, v);
  }

  private computeAperture(coord: HexCoord3D): PoreAperture {
    const hash = Math.abs((coord.q * 73856093) ^ (coord.r * 19349663) ^ (coord.z * 83492791)) % 100;
    if (hash < 28) return 'narrow';
    if (hash < 72) return 'medium';
    return 'wide';
  }

  private classifyStage(ratio: number): VentLifecycleStage {
    if (ratio < 0.15) return 'nascent';
    if (ratio < 0.70) return 'peak';
    if (ratio < 0.92) return 'waning';
    return 'dormant';
  }

  private computeOutputFactor(ratio: number): number {
    if (ratio < 0.15) return 0.35 + (ratio / 0.15) * 0.65;
    if (ratio < 0.70) return 1.0;
    if (ratio < 0.92) return Math.max(0.15, 1.0 - ((ratio - 0.70) / 0.22) * 0.85);
    return 0.10;
  }

  private migrateToNewVent(): void {
    this.migrationCount++;
    this.ventAgeTicks = 0;
    const angle = this.migrationCount * 2.39996323; // Golden angle ensures distinct quadrants
    const r = Math.max(2, Math.floor(this.basinRadius * 0.55));
    const nq = Math.round(Math.cos(angle) * r);
    const nr = Math.round(Math.sin(angle) * r);
    this.activeVentCoord = new HexCoord3D(nq, nr, 0);
  }
}
