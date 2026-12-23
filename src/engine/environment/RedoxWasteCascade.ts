/**
 * Siliquarium Conserved Redox Waste Cascade, Natural Delta-pH PMF & Trace-Metal Ecology.
 * Implements:
 *  - #1 Multi-step conserved redox ladder (S0 -> S1 -> S2 -> S3) for obligate cross-feeding
 *  - #3 Natural alkaline-acidic Delta-pH proton-motive trickle charging (First-Law conserved)
 *  - #4 Dual-threshold trace-metal cofactors vs. heavy-metal porin toxicity
 * Zero DOM tokens. Zero smuggling (I_+ = 0, DeltaM = 0, DeltaE = 0).
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export interface IRedoxPoolState {
  s0: number;
  s1: number;
  s2: number;
  s3: number;
  traceMetal: number;
}

export interface IRedoxStepResult {
  readonly consumed: number;
  readonly excreted: number;
  readonly energyYield: number;
  readonly wasteToxicity: number;
}

export interface IPhBatterySample {
  readonly deltaPh: number;
  readonly passiveTrickleEnergy: number;
  readonly acidDrainPenalty: number;
}

export interface IMetalCatalysisSample {
  readonly traceMetal: number;
  readonly catalyticMultiplier: number;
  readonly porinJammingRisk: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class RedoxWasteCascade {
  private readonly pools = new Map<string, IRedoxPoolState>();
  private geothermalEnergyReservoir: number;
  private cumulativeTrickleDrawn = 0;
  private totalConservedMass = 0;

  constructor(initialGeothermalReservoir = 100_000) {
    this.geothermalEnergyReservoir = Math.max(0, initialGeothermalReservoir);
  }

  public seedPorePool(coord: HexCoord3D, init: Partial<IRedoxPoolState>): void {
    const key = coord.toKey();
    const prev = this.pools.get(key);
    const prevMass = prev ? prev.s0 + prev.s1 + prev.s2 + prev.s3 : 0;
    const next: IRedoxPoolState = {
      s0: Math.max(0, init.s0 ?? 0),
      s1: Math.max(0, init.s1 ?? 0),
      s2: Math.max(0, init.s2 ?? 0),
      s3: Math.max(0, init.s3 ?? 0),
      traceMetal: clamp01(init.traceMetal ?? 0.35)
    };
    const nextMass = next.s0 + next.s1 + next.s2 + next.s3;
    this.totalConservedMass += nextMass - prevMass;
    this.pools.set(key, next);
  }

  public getPool(coord: HexCoord3D): Readonly<IRedoxPoolState> {
    return this.pools.get(coord.toKey()) ?? { s0: 0, s1: 0, s2: 0, s3: 0, traceMetal: 0.35 };
  }

  /**
   * Conserved redox transformation along the thermodynamic ladder:
   * tier 0: S0 -> S1 (highest redox yield)
   * tier 1: S1 -> S2 (mid redox yield, consumes S0-eater waste)
   * tier 2: S2 -> S3 (low redox yield, terminal sink)
   */
  public catalyzeRedoxStep(coord: HexCoord3D, tier: 0 | 1 | 2, requestedAmount: number): IRedoxStepResult {
    const pool = this.pools.get(coord.toKey());
    if (!pool || requestedAmount <= 0) {
      return { consumed: 0, excreted: 0, energyYield: 0, wasteToxicity: 0 };
    }
    const available = tier === 0 ? pool.s0 : tier === 1 ? pool.s1 : pool.s2;
    const amt = Math.min(available, requestedAmount);
    if (amt <= 0) {
      return { consumed: 0, excreted: 0, energyYield: 0, wasteToxicity: this.computeWasteToxicity(pool) };
    }
    this.applyRedoxShift(pool, tier, amt);
    const yieldFactor = tier === 0 ? 3.0 : tier === 1 ? 2.0 : 1.0;
    const energyYield = this.drawFromReservoir(amt * yieldFactor);
    return {
      consumed: amt,
      excreted: amt,
      energyYield,
      wasteToxicity: this.computeWasteToxicity(pool)
    };
  }

  /**
   * Natural Delta-pH proton-motive force battery:
   * Alkaline vent pores (pH > 8.5) bordering ambient seawater (pH ~7.8) passively trickle-charge
   * from the conserved geothermal reservoir; acidic black-smoker pores (pH < 4.5) impose drain.
   */
  public evaluateNaturalPhBattery(localPh: number, neighborPh: number): IPhBatterySample {
    const deltaPh = Math.abs(localPh - neighborPh);
    if (localPh >= 8.5 && deltaPh >= 0.4) {
      const requested = Math.min(0.6, deltaPh * 0.18);
      const granted = this.drawFromReservoir(requested);
      return { deltaPh, passiveTrickleEnergy: granted, acidDrainPenalty: 0 };
    }
    const acidDrainPenalty = localPh < 4.5 ? clamp01((4.5 - localPh) * 0.35) : 0;
    return { deltaPh, passiveTrickleEnergy: 0, acidDrainPenalty };
  }

  /**
   * Bell-curve trace metal ecology:
   * Goldilocks cofactor window [0.20..0.55] boosts catalysis up to 1.35x;
   * Excess heavy metals (> 0.72) jam unshielded porins unless mitigated by chelator.
   */
  public evaluateMetalCatalysis(traceMetal: number, chelatorLevel: number): IMetalCatalysisSample {
    const effective = clamp01(traceMetal - clamp01(chelatorLevel) * 0.45);
    const distFromOptimum = Math.abs(effective - 0.38);
    const boost = Math.max(0, 1.0 - distFromOptimum / 0.35) * 0.35;
    const jamming = effective > 0.72 ? clamp01((effective - 0.72) / 0.28) : 0;
    return {
      traceMetal: effective,
      catalyticMultiplier: 1.0 + boost - jamming * 0.6,
      porinJammingRisk: jamming
    };
  }

  public getMassConservationDelta(): number {
    let liveMass = 0;
    for (const p of this.pools.values()) {
      liveMass += p.s0 + p.s1 + p.s2 + p.s3;
    }
    return Math.abs(liveMass - this.totalConservedMass);
  }

  public getEnergyReservoirBalance(): { readonly remaining: number; readonly drawn: number } {
    return { remaining: this.geothermalEnergyReservoir, drawn: this.cumulativeTrickleDrawn };
  }

  public exportState(): {
    readonly pools: readonly [string, IRedoxPoolState][];
    readonly reservoir: number;
    readonly drawn: number;
    readonly mass: number;
  } {
    return {
      pools: Array.from(this.pools.entries()).map(([k, v]) => [k, { ...v }]),
      reservoir: this.geothermalEnergyReservoir,
      drawn: this.cumulativeTrickleDrawn,
      mass: this.totalConservedMass
    };
  }

  public importState(state: {
    readonly pools: readonly [string, IRedoxPoolState][];
    readonly reservoir: number;
    readonly drawn: number;
    readonly mass: number;
  }): void {
    this.pools.clear();
    for (const [k, v] of state.pools) this.pools.set(k, { ...v });
    this.geothermalEnergyReservoir = state.reservoir;
    this.cumulativeTrickleDrawn = state.drawn;
    this.totalConservedMass = state.mass;
  }

  private applyRedoxShift(pool: IRedoxPoolState, tier: 0 | 1 | 2, amt: number): void {
    if (tier === 0) {
      pool.s0 -= amt;
      pool.s1 += amt;
      return;
    }
    if (tier === 1) {
      pool.s1 -= amt;
      pool.s2 += amt;
      return;
    }
    pool.s2 -= amt;
    pool.s3 += amt;
  }

  private computeWasteToxicity(pool: IRedoxPoolState): number {
    return clamp01(Math.max(0, pool.s1 - 4.0) * 0.12);
  }

  private drawFromReservoir(requested: number): number {
    const granted = Math.min(this.geothermalEnergyReservoir, Math.max(0, requested));
    this.geothermalEnergyReservoir -= granted;
    this.cumulativeTrickleDrawn += granted;
    return granted;
  }
}
