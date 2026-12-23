/**
 * Siliquarium Abyssal Strait Corridor.
 * Models a narrow pelagic drift corridor connecting two isolated Siliquarium basins
 * with tunable migration probability, tidal gate windows, and migrant survival tracking.
 */

import { GenomeSafe } from '../../core/domain/GenomeSafe.js';
import { Pore, PoreState } from '../../core/domain/Pore.js';
import { IPrng } from '../../core/prng/SeedablePrng.js';
import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { SimulationWorld } from '../SimulationWorld.js';

export type BasinId = 'ALPHA' | 'BETA';

export interface IMigrationEvent {
  readonly tick: number;
  readonly fromBasin: BasinId;
  readonly toBasin: BasinId;
  readonly genotype: string;
  readonly destCoordKey: string;
  evaluatedSurvival: boolean;
  survived: boolean;
}

export interface IStraitConfig {
  readonly migrationRate?: number;
  readonly tidalGatePeriod?: number;
  readonly tidalGateDutyCycle?: number;
  readonly survivalEvalDelayTicks?: number;
}

export class AbyssalStraitCorridor {
  private migrationRate: number;
  private readonly tidalGatePeriod: number;
  private readonly tidalGateDutyCycle: number;
  private readonly survivalEvalDelayTicks: number;
  private readonly history: IMigrationEvent[] = [];

  constructor(config: IStraitConfig = {}) {
    this.migrationRate = Math.max(0, Math.min(1, config.migrationRate ?? 0.03));
    this.tidalGatePeriod = Math.max(10, config.tidalGatePeriod ?? 60);
    this.tidalGateDutyCycle = Math.max(0.05, Math.min(1, config.tidalGateDutyCycle ?? 0.35));
    this.survivalEvalDelayTicks = Math.max(5, config.survivalEvalDelayTicks ?? 20);
  }

  public getMigrationRate(): number { return this.migrationRate; }
  public setMigrationRate(rate: number): void { this.migrationRate = Math.max(0, Math.min(1, rate)); }
  public getHistory(): readonly IMigrationEvent[] { return this.history; }

  public isTidalGateOpen(tick: number): boolean {
    const phase = (tick % this.tidalGatePeriod) / this.tidalGatePeriod;
    return phase < this.tidalGateDutyCycle;
  }

  public stepMigration(opts: {
    readonly alpha: SimulationWorld;
    readonly beta: SimulationWorld;
    readonly tick: number;
    readonly prng: IPrng;
  }): number {
    this.evaluatePendingSurvivals(opts.alpha, opts.beta, opts.tick);
    if (!this.isTidalGateOpen(opts.tick) || this.migrationRate <= 0) return 0;

    let transfers = 0;
    if (opts.prng.nextFloat() < this.migrationRate) {
      if (this.tryTransferMigrant({ src: opts.alpha, dst: opts.beta, from: 'ALPHA', to: 'BETA', tick: opts.tick, prng: opts.prng })) {
        transfers++;
      }
    }
    if (opts.prng.nextFloat() < this.migrationRate) {
      if (this.tryTransferMigrant({ src: opts.beta, dst: opts.alpha, from: 'BETA', to: 'ALPHA', tick: opts.tick, prng: opts.prng })) {
        transfers++;
      }
    }
    return transfers;
  }

  public getEcologicalIsolationMetrics(): {
    readonly totalMigrations: number;
    readonly evaluatedMigrations: number;
    readonly migrantSurvivalRate: number;
    readonly ecologicalIsolationIndex: number;
  } {
    const evaluated = this.history.filter(e => e.evaluatedSurvival);
    const survived = evaluated.filter(e => e.survived).length;
    const rate = evaluated.length > 0 ? survived / evaluated.length : 1.0;
    return {
      totalMigrations: this.history.length,
      evaluatedMigrations: evaluated.length,
      migrantSurvivalRate: rate,
      ecologicalIsolationIndex: 1.0 - rate
    };
  }

  private tryTransferMigrant(ctx: {
    readonly src: SimulationWorld;
    readonly dst: SimulationWorld;
    readonly from: BasinId;
    readonly to: BasinId;
    readonly tick: number;
    readonly prng: IPrng;
  }): boolean {
    const donorPores = ctx.src.getAllPores().filter(p => p.getState() === PoreState.OCCUPIED && p.getResident() !== null);
    const emptyDst = ctx.dst.getAllPores().filter(p => !p.isBasalt() && !p.isAqueous() && p.getState() === PoreState.EMPTY);
    if (donorPores.length === 0 || emptyDst.length === 0) return false;

    const donor: Pore = donorPores[Math.floor(ctx.prng.nextFloat() * donorPores.length)];
    const target: Pore = emptyDst[Math.floor(ctx.prng.nextFloat() * emptyDst.length)];
    const tape = donor.getResident()!.getSafe().getTape();
    const ok = ctx.dst.inoculateCell(target.coord, new GenomeSafe(tape), 50, 20);
    if (!ok) return false;

    this.history.push({
      tick: ctx.tick,
      fromBasin: ctx.from,
      toBasin: ctx.to,
      genotype: tape,
      destCoordKey: target.coord.toKey(),
      evaluatedSurvival: false,
      survived: false
    });
    return true;
  }

  private evaluatePendingSurvivals(
    alpha: SimulationWorld,
    beta: SimulationWorld,
    tick: number
  ): void {
    for (const ev of this.history) {
      if (ev.evaluatedSurvival || tick - ev.tick < this.survivalEvalDelayTicks) continue;
      const world = ev.toBasin === 'ALPHA' ? alpha : beta;
      const [q, r, z] = ev.destCoordKey.split(',').map(Number);
      const pore = world.getPore(new HexCoord3D(q, r, z));
      ev.evaluatedSurvival = true;
      ev.survived = Boolean(pore && pore.getState() === PoreState.OCCUPIED);
    }
  }
}
