/**
 * Siliquarium Closed-Loop Ecosystem Feedback Coupler.
 * Bridges DeepVentEcosystemCoordinator outputs directly into live PoreCell sensory inputs,
 * conserved energy/matter transfers, mineral crusting, bioluminescence, acoustics, and viral lysis
 * while preserving First-Law conservation (DeltaE = 0.000, DeltaM = 0.000) and Zero-Smuggling (I_+ = 0).
 */

import { Pore } from '../../core/domain/Pore.js';
import { PoreCell } from '../../core/domain/PoreCell.js';
import { ThermodynamicLedger } from '../../core/physics/ThermodynamicLedger.js';
import {
  DeepVentEcosystemCoordinator,
  IEnrichedPoreEnvironment
} from './DeepVentEcosystemCoordinator.js';

export interface ISensoryChannelInputs {
  readonly streamA: boolean;
  readonly streamB: boolean;
  readonly toxinT: boolean;
  readonly streamC: boolean;
  readonly streamD: boolean;
  readonly photonIr: boolean;
  readonly baroAcoustic: boolean;
  readonly mechanoTouch: boolean;
  readonly electroRedox: boolean;
}

export interface ICellFeedbackContext {
  readonly pore: Pore;
  readonly cell: PoreCell;
  readonly env: IEnrichedPoreEnvironment;
  readonly coordinator: DeepVentEcosystemCoordinator;
  readonly ledger: ThermodynamicLedger;
  readonly tick: number;
  readonly totalYield: number;
}

export interface IFeedbackStepDelta {
  readonly energyInjected: number;
  readonly energyDrained: number;
  readonly matterInjected: number;
  readonly opticalEmitted: boolean;
  readonly acousticEmitted: boolean;
}

export class EcosystemFeedbackCoupler {
  /**
   * Enriches physical porin sensory channels with live micro-weather, precursor chains,
   * waterborne acoustics, and bioluminescent optical pulses (I_+ = 0).
   */
  public static enrichSensoryInputs(
    base: ISensoryChannelInputs,
    env: IEnrichedPoreEnvironment
  ): ISensoryChannelInputs {
    return {
      streamA: base.streamA,
      streamB: base.streamB,
      toxinT: base.toxinT || env.micro.toxinConcentration >= 0.85,
      streamC: base.streamC,
      streamD: base.streamD,
      photonIr: base.photonIr || env.micro.irFlux >= 0.72 || env.ecology.photonBioFlux >= 0.30,
      baroAcoustic: base.baroAcoustic || env.micro.acousticIntensity >= 0.65 || env.weather.acousticPulse >= 0.25,
      mechanoTouch: base.mechanoTouch || env.weather.localShear >= 0.82,
      electroRedox: base.electroRedox || env.phBattery.deltaPh >= 1.2
    };
  }

  /**
   * Applies closed-loop biogeochemical, geological, and ecological feedback to a living cell.
   * Strictly enforces Zero-Smuggling: 0-gate / 0-battery dead genomes receive 0 free energy/matter.
   * Strictly enforces First-Law conservation: every token flows through ThermodynamicLedger.
   */
  public static applyCellFeedback(ctx: ICellFeedbackContext): IFeedbackStepDelta {
    const hasActiveMachinery =
      ctx.cell.getWorkshop().getBuiltGates().length > 0 &&
      ctx.cell.getWorkshop().hasBattery();

    let energyInjected = 0;
    let energyDrained = 0;
    let matterInjected = 0;

    if (hasActiveMachinery) {
      EcosystemFeedbackCoupler.recordLocalDepletionAndQuorum(ctx);
      energyInjected += EcosystemFeedbackCoupler.applyBeneficialCoupling(ctx);
      matterInjected += EcosystemFeedbackCoupler.applyMarineSnowAssimilation(ctx);
    }

    energyDrained += EcosystemFeedbackCoupler.applyEnvironmentalStressors(ctx);
    const acousticEmitted = EcosystemFeedbackCoupler.maybeEmitColonyVibration(ctx, hasActiveMachinery);
    const opticalEmitted = EcosystemFeedbackCoupler.maybeEmitBioluminescence(ctx, hasActiveMachinery);
    if (opticalEmitted) energyDrained += 1;

    ctx.coordinator.dynamicGeology.updateMineralCrust(
      ctx.pore.coord,
      Math.abs(ctx.env.micro.temperatureC - 2.0),
      ctx.pore.getChelator()
    );

    return { energyInjected, energyDrained, matterInjected, opticalEmitted, acousticEmitted };
  }

  /**
   * Releases raw inert donor codons into the viral/MGE phage pool when a cell lyses.
   */
  public static releasePhageOnLysis(
    pore: Pore,
    cell: PoreCell,
    coordinator: DeepVentEcosystemCoordinator,
    tick: number
  ): void {
    const raw = cell.getSafe().getTape();
    const codons: number[] = [];
    for (let i = 0; i + 6 <= raw.length && codons.length < 8; i += 6) {
      codons.push(parseInt(raw.slice(i, i + 6), 2));
    }
    coordinator.ecologicalChannels.releaseLysisPhage(pore.coord, cell.getCladeId(), codons, tick);
  }

  private static recordLocalDepletionAndQuorum(ctx: ICellFeedbackContext): void {
    if (ctx.totalYield <= 0) return;
    ctx.coordinator.localChemistry.recordConsumption(ctx.pore.coord, { a: 0.08, b: 0.06 });
    ctx.coordinator.localChemistry.secreteQuorum(ctx.pore.coord, 0.16);
    ctx.coordinator.redoxCascade.catalyzeRedoxStep(ctx.pore.coord, 0, 0.5);
  }

  private static applyBeneficialCoupling(ctx: ICellFeedbackContext): number {
    let injected = 0;
    if (ctx.env.phBattery.passiveTrickleEnergy >= 0.30 && ctx.tick % 4 === 0) {
      injected += EcosystemFeedbackCoupler.creditEnergy(ctx.cell, ctx.ledger, 1);
    }
    if (ctx.totalYield > 0 && ctx.env.metalCatalysis.catalyticMultiplier >= 1.25 && ctx.tick % 4 === 0) {
      injected += EcosystemFeedbackCoupler.creditEnergy(ctx.cell, ctx.ledger, 1);
    }
    return injected;
  }

  private static applyMarineSnowAssimilation(ctx: ICellFeedbackContext): number {
    if (ctx.env.ecology.marineSnowDeposit < 0.25 || ctx.cell.getBattery().getMatter() >= 25) return 0;
    const taken = ctx.coordinator.ecologicalChannels.consumeMarineSnow(ctx.pore.coord, 0.25);
    if (taken < 0.25) return 0;
    ctx.cell.getBattery().addMatter(1);
    ctx.ledger.recordMatterInjection(1);
    return 1;
  }

  private static applyEnvironmentalStressors(ctx: ICellFeedbackContext): number {
    let drained = 0;
    const hasBiofilmShield = ctx.pore.getEps() >= 0.5;
    if (!hasBiofilmShield && ctx.env.phBattery.acidDrainPenalty >= 0.45 && ctx.tick % 6 === 0) {
      drained += EcosystemFeedbackCoupler.drainHeat(ctx.cell, ctx.ledger, 1);
    }
    if (ctx.env.metalCatalysis.porinJammingRisk >= 0.55 && ctx.tick % 5 === 0) {
      drained += EcosystemFeedbackCoupler.drainHeat(ctx.cell, ctx.ledger, 1);
    }
    if (ctx.env.geology.isSealedByCrust && ctx.tick % 6 === 0) {
      drained += EcosystemFeedbackCoupler.drainHeat(ctx.cell, ctx.ledger, 1);
    }
    if (ctx.env.ecology.killTheWinnerPressure >= 0.55 && ctx.tick % 5 === 0) {
      drained += EcosystemFeedbackCoupler.drainHeat(ctx.cell, ctx.ledger, 1);
    }
    return drained;
  }

  private static maybeEmitColonyVibration(ctx: ICellFeedbackContext, hasActiveMachinery: boolean): boolean {
    if (!hasActiveMachinery || ctx.totalYield <= 0 || ctx.cell.getBattery().getEnergy() < 90) return false;
    ctx.coordinator.weatherField.emitVibration(ctx.pore.coord, 0.55, 3, ctx.tick);
    return true;
  }

  private static maybeEmitBioluminescence(ctx: ICellFeedbackContext, hasActiveMachinery: boolean): boolean {
    if (!hasActiveMachinery || ctx.tick % 12 !== 0 || ctx.cell.getBattery().getEnergy() < 95) return false;
    const drained = EcosystemFeedbackCoupler.drainHeat(ctx.cell, ctx.ledger, 1);
    if (drained < 1) return false;
    return ctx.coordinator.ecologicalChannels.emitBioluminescence(ctx.pore.coord, 1, ctx.tick);
  }

  private static creditEnergy(cell: PoreCell, ledger: ThermodynamicLedger, amount: number): number {
    const charged = cell.getBattery().chargeEnergy(amount);
    if (charged > 0) ledger.recordEnergyInjection(charged);
    return charged;
  }

  private static drainHeat(cell: PoreCell, ledger: ThermodynamicLedger, amount: number): number {
    const drained = cell.getBattery().drainEnergy(amount);
    if (drained > 0) ledger.recordHeatDissipation(drained);
    return drained;
  }
}
