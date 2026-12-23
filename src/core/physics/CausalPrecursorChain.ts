/**
 * Siliquarium Multi-Timescale Causal Precursor Chain.
 * Generates genuine physical causal sequences (seismic tremor -> thermal IR flare -> toxic surge)
 * and rhythmic tidal current reversals, creating natural selection pressure for memory and clocks
 * without any teleological fitness smuggling (I_+ = 0).
 */

export interface ICausalCascadeSignal {
  readonly acousticBoost: number;
  readonly irBoost: number;
  readonly toxinBoost: number;
  readonly tidalDir: { readonly dq: number; readonly dr: number };
  readonly tidalPhase: number;
}

export interface ICausalChainConfig {
  readonly cascadePeriod?: number;
  readonly irLagTicks?: number;
  readonly toxinLagTicks?: number;
  readonly tidalPeriod?: number;
  readonly intensity?: number;
}

export class CausalPrecursorChain {
  private readonly cascadePeriod: number;
  private readonly irLagTicks: number;
  private readonly toxinLagTicks: number;
  private readonly tidalPeriod: number;
  private readonly intensity: number;

  constructor(config: ICausalChainConfig = {}) {
    this.cascadePeriod = Math.max(20, config.cascadePeriod ?? 60);
    this.irLagTicks = Math.max(1, config.irLagTicks ?? 5);
    this.toxinLagTicks = Math.max(2, config.toxinLagTicks ?? 10);
    this.tidalPeriod = Math.max(30, config.tidalPeriod ?? 180);
    this.intensity = Math.max(0, Math.min(1, config.intensity ?? 0.85));
  }

  public evaluate(tick: number): ICausalCascadeSignal {
    const phase = ((tick % this.cascadePeriod) + this.cascadePeriod) % this.cascadePeriod;
    const acousticBoost = this.pulseAt(phase, 0, 3) * this.intensity;
    const irBoost = this.pulseAt(phase, this.irLagTicks, 4) * this.intensity;
    const toxinBoost = this.pulseAt(phase, this.toxinLagTicks, 5) * this.intensity;

    const tidalPhase = ((tick % this.tidalPeriod) / this.tidalPeriod) * 2 * Math.PI;
    const tidalDir = {
      dq: Math.cos(tidalPhase),
      dr: Math.sin(tidalPhase)
    };

    return { acousticBoost, irBoost, toxinBoost, tidalDir, tidalPhase };
  }

  private pulseAt(phase: number, start: number, duration: number): number {
    if (phase < start || phase >= start + duration) return 0;
    const mid = start + (duration - 1) * 0.5;
    const half = Math.max(0.5, duration * 0.5);
    return Math.max(0, 1.0 - Math.abs(phase - mid) / (half + 0.5));
  }
}
