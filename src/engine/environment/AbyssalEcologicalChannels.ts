/**
 * Siliquarium Abyssal Ecological Channels:
 *  - #7 Conserved bioluminescence & faint geothermal optical signaling (PHOTON_BIO)
 *  - #9 Seasonal "Marine Snow" detrital rain from a closed upper-ocean mass reservoir
 *  - #10 Deep-sea viral / mobile genetic element (MGE) "Phage Rain" for natural HGT & Kill-the-Winner
 * Zero DOM tokens. First-Law conserved (DeltaM = 0, DeltaE = 0). Zero smuggling (I_+ = 0).
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export interface IOpticalPulse {
  readonly origin: HexCoord3D;
  readonly intensity: number;
  readonly range: number;
  readonly emittedTick: number;
  readonly ttl: number;
}

export interface IPhageFragment {
  readonly coord: HexCoord3D;
  readonly donorCladeId: string;
  readonly codonPayload: readonly number[];
  readonly releasedTick: number;
  readonly ttl: number;
}

export interface IMarineSnowPulse {
  readonly tick: number;
  readonly depositedMass: number;
  readonly activeSeason: boolean;
}

export interface IEcologicalChannelSample {
  readonly photonBioFlux: number;
  readonly marineSnowDeposit: number;
  readonly localPhageCount: number;
  readonly killTheWinnerPressure: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class AbyssalEcologicalChannels {
  private readonly opticalPulses: IOpticalPulse[] = [];
  private readonly phagePool = new Map<string, IPhageFragment[]>();
  private readonly snowDeposits = new Map<string, number>();
  private upperOceanMassReservoir: number;
  private cumulativeSnowDeposited = 0;
  private cumulativeOpticalEnergySpent = 0;
  private readonly snowPeriodTicks: number;

  constructor(initialUpperOceanMass = 50_000, snowPeriodTicks = 240) {
    this.upperOceanMassReservoir = Math.max(0, initialUpperOceanMass);
    this.snowPeriodTicks = Math.max(40, snowPeriodTicks);
  }

  /**
   * Conserved bioluminescent flash: caller pays 1 energy token (tracked here)
   * to emit an optical signal visible 2..4 pores away.
   */
  public emitBioluminescence(origin: HexCoord3D, energySpent: number, tick: number): boolean {
    if (energySpent < 1) return false;
    this.cumulativeOpticalEnergySpent += energySpent;
    this.opticalPulses.push({
      origin,
      intensity: clamp01(0.45 + energySpent * 0.25),
      range: Math.min(4, 2 + Math.floor(energySpent)),
      emittedTick: tick,
      ttl: 3
    });
    if (this.opticalPulses.length > 64) this.opticalPulses.shift();
    return true;
  }

  /**
   * Release inert viral / mobile genetic element fragments upon cell lysis.
   * Fragments carry only raw donor codons — zero engineered templates (I_+ = 0).
   */
  public releaseLysisPhage(
    coord: HexCoord3D,
    donorCladeId: string,
    codonPayload: readonly number[],
    tick: number
  ): void {
    if (codonPayload.length === 0) return;
    const key = coord.toKey();
    const list = this.phagePool.get(key) ?? [];
    list.push({
      coord,
      donorCladeId,
      codonPayload: codonPayload.slice(0, 8),
      releasedTick: tick,
      ttl: 18
    });
    if (list.length > 12) list.shift();
    this.phagePool.set(key, list);
  }

  public harvestPhageFragment(coord: HexCoord3D): IPhageFragment | null {
    const key = coord.toKey();
    const list = this.phagePool.get(key);
    if (!list || list.length === 0) return null;
    const frag = list.shift() ?? null;
    if (list.length === 0) this.phagePool.delete(key);
    return frag;
  }

  /**
   * Seasonal Marine Snow: during bloom windows, settles conserved organic mass
   * from the closed upper-ocean reservoir onto cold surface pores.
   */
  public stepMarineSnow(tick: number, surfaceCoords: readonly HexCoord3D[]): IMarineSnowPulse {
    const phase = tick % this.snowPeriodTicks;
    const activeSeason = phase < Math.floor(this.snowPeriodTicks * 0.18);
    if (!activeSeason || surfaceCoords.length === 0 || this.upperOceanMassReservoir <= 0) {
      return { tick, depositedMass: 0, activeSeason };
    }
    let depositedMass = 0;
    const perPore = 0.25;
    for (const coord of surfaceCoords) {
      if (this.upperOceanMassReservoir < perPore) break;
      this.upperOceanMassReservoir -= perPore;
      this.cumulativeSnowDeposited += perPore;
      depositedMass += perPore;
      const key = coord.toKey();
      this.snowDeposits.set(key, (this.snowDeposits.get(key) ?? 0) + perPore);
    }
    return { tick, depositedMass, activeSeason };
  }

  public consumeMarineSnow(coord: HexCoord3D, requested: number): number {
    const key = coord.toKey();
    const avail = this.snowDeposits.get(key) ?? 0;
    const taken = Math.min(avail, Math.max(0, requested));
    if (taken <= 0) return 0;
    const rem = avail - taken;
    if (rem <= 1e-6) this.snowDeposits.delete(key);
    else this.snowDeposits.set(key, rem);
    return taken;
  }

  public pruneExpired(currentTick: number): void {
    for (let i = this.opticalPulses.length - 1; i >= 0; i--) {
      if (currentTick - this.opticalPulses[i].emittedTick > this.opticalPulses[i].ttl) {
        this.opticalPulses.splice(i, 1);
      }
    }
    for (const [key, list] of this.phagePool.entries()) {
      const fresh = list.filter(f => currentTick - f.releasedTick <= f.ttl);
      if (fresh.length === 0) this.phagePool.delete(key);
      else this.phagePool.set(key, fresh);
    }
  }

  public sampleAt(coord: HexCoord3D, tick: number, localCladeDensity = 0): IEcologicalChannelSample {
    const photonBioFlux = this.computeOpticalFlux(coord, tick);
    const marineSnowDeposit = this.snowDeposits.get(coord.toKey()) ?? 0;
    const localPhageCount = (this.phagePool.get(coord.toKey()) ?? []).length;
    const killTheWinnerPressure = clamp01(localPhageCount * 0.12 * clamp01(localCladeDensity));
    return { photonBioFlux, marineSnowDeposit, localPhageCount, killTheWinnerPressure };
  }

  public getConservationAudit(): {
    readonly upperOceanRemaining: number;
    readonly cumulativeSnowDeposited: number;
    readonly activeSnowOnFloor: number;
    readonly opticalEnergySpent: number;
  } {
    let activeSnowOnFloor = 0;
    for (const v of this.snowDeposits.values()) activeSnowOnFloor += v;
    return {
      upperOceanRemaining: this.upperOceanMassReservoir,
      cumulativeSnowDeposited: this.cumulativeSnowDeposited,
      activeSnowOnFloor,
      opticalEnergySpent: this.cumulativeOpticalEnergySpent
    };
  }

  public exportState(): {
    readonly upperOceanMass: number;
    readonly cumulativeSnow: number;
    readonly opticalSpent: number;
    readonly snowDeposits: readonly [string, number][];
    readonly pulses: readonly { readonly q: number; readonly r: number; readonly z: number; readonly intensity: number; readonly range: number; readonly emittedTick: number; readonly ttl: number }[];
  } {
    return {
      upperOceanMass: this.upperOceanMassReservoir,
      cumulativeSnow: this.cumulativeSnowDeposited,
      opticalSpent: this.cumulativeOpticalEnergySpent,
      snowDeposits: Array.from(this.snowDeposits.entries()),
      pulses: this.opticalPulses.map(p => ({
        q: p.origin.q, r: p.origin.r, z: p.origin.z,
        intensity: p.intensity, range: p.range, emittedTick: p.emittedTick, ttl: p.ttl
      }))
    };
  }

  public importState(state: {
    readonly upperOceanMass: number;
    readonly cumulativeSnow: number;
    readonly opticalSpent: number;
    readonly snowDeposits: readonly [string, number][];
    readonly pulses: readonly { readonly q: number; readonly r: number; readonly z: number; readonly intensity: number; readonly range: number; readonly emittedTick: number; readonly ttl: number }[];
  }): void {
    this.upperOceanMassReservoir = state.upperOceanMass;
    this.cumulativeSnowDeposited = state.cumulativeSnow;
    this.cumulativeOpticalEnergySpent = state.opticalSpent;
    this.snowDeposits.clear();
    for (const [k, v] of state.snowDeposits) this.snowDeposits.set(k, v);
    this.opticalPulses.length = 0;
    for (const p of state.pulses) {
      this.opticalPulses.push({
        origin: new HexCoord3D(p.q, p.r, p.z),
        intensity: p.intensity, range: p.range, emittedTick: p.emittedTick, ttl: p.ttl
      });
    }
    this.phagePool.clear();
  }

  private computeOpticalFlux(coord: HexCoord3D, tick: number): number {
    let flux = 0;
    for (const p of this.opticalPulses) {
      const age = tick - p.emittedTick;
      if (age < 0 || age > p.ttl) continue;
      const dist = coord.distanceTo(p.origin);
      if (dist > p.range) continue;
      flux += p.intensity * (1.0 - dist / (p.range + 1)) * (1.0 - age / (p.ttl + 1));
    }
    return clamp01(flux);
  }
}
