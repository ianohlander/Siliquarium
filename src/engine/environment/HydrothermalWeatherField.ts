/**
 * Siliquarium Hydrothermal Micro-Weather, Tidal Beat Harmonics & Acoustic Wave Field.
 * Implements:
 *  - #5 Curl-like plume eddies and turbulent warm/cold filaments ("localized weather")
 *  - #6 Overlapping incommensurate tidal beat harmonics (semi-diurnal + spring-neap)
 *  - #8 Waterborne acoustic & mechanical vibration pulses from geology and moving colonies
 * Zero DOM tokens. 100% deterministic. Zero smuggling (I_+ = 0).
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export interface ITidalHarmonicState {
  readonly semiDiurnalPhase: number;
  readonly springNeapPhase: number;
  readonly beatEnvelope: number;
  readonly currentDir: { readonly dq: number; readonly dr: number };
}

export interface IWeatherSample {
  readonly eddyMultiplier: number;
  readonly localShear: number;
  readonly thermalGustC: number;
  readonly acousticPulse: number;
  readonly tidalBeat: number;
}

export interface IAcousticEmitter {
  readonly origin: HexCoord3D;
  readonly intensity: number;
  readonly radius: number;
  readonly createdTick: number;
  readonly ttl: number;
}

export interface IWeatherFieldConfig {
  readonly semiDiurnalPeriod?: number;
  readonly springNeapPeriod?: number;
  readonly eddyScale?: number;
  readonly eddySpeed?: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class HydrothermalWeatherField {
  private readonly semiDiurnalPeriod: number;
  private readonly springNeapPeriod: number;
  private readonly eddyScale: number;
  private readonly eddySpeed: number;
  private readonly emitters: IAcousticEmitter[] = [];

  constructor(config: IWeatherFieldConfig = {}) {
    this.semiDiurnalPeriod = Math.max(12, config.semiDiurnalPeriod ?? 60);
    this.springNeapPeriod = Math.max(60, config.springNeapPeriod ?? 370);
    this.eddyScale = config.eddyScale ?? 0.42;
    this.eddySpeed = config.eddySpeed ?? 0.045;
  }

  public evaluateTidalHarmonics(tick: number): ITidalHarmonicState {
    const semiDiurnalPhase = ((tick % this.semiDiurnalPeriod) / this.semiDiurnalPeriod) * Math.PI * 2;
    const springNeapPhase = ((tick % this.springNeapPeriod) / this.springNeapPeriod) * Math.PI * 2;
    const semiWave = 0.5 + 0.5 * Math.sin(semiDiurnalPhase);
    const springWave = 0.5 + 0.5 * Math.cos(springNeapPhase);
    const beatEnvelope = clamp01(0.25 + 0.75 * semiWave * springWave);
    const combinedAngle = semiDiurnalPhase + 0.35 * Math.sin(springNeapPhase);

    return {
      semiDiurnalPhase,
      springNeapPhase,
      beatEnvelope,
      currentDir: { dq: Math.cos(combinedAngle), dr: Math.sin(combinedAngle) }
    };
  }

  public emitVibration(origin: HexCoord3D, intensity: number, radius: number, tick: number): void {
    if (intensity <= 0.02 || radius <= 0) return;
    this.emitters.push({
      origin,
      intensity: clamp01(intensity),
      radius: Math.max(1, radius),
      createdTick: tick,
      ttl: 4
    });
    if (this.emitters.length > 64) {
      this.emitters.shift();
    }
  }

  public pruneExpiredVibrations(currentTick: number): void {
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      if (currentTick - this.emitters[i].createdTick > this.emitters[i].ttl) {
        this.emitters.splice(i, 1);
      }
    }
  }

  public sampleLocalWeather(coord: HexCoord3D, tick: number): IWeatherSample {
    const tidal = this.evaluateTidalHarmonics(tick);
    const t = tick * this.eddySpeed;
    const vx = Math.sin(coord.q * this.eddyScale + t) * Math.cos(coord.r * this.eddyScale - t * 0.7);
    const vy = Math.cos(coord.r * this.eddyScale + t * 0.8) * Math.sin((coord.q + coord.z) * this.eddyScale);
    const swirl = 0.5 + 0.5 * ((vx + vy) * 0.5);
    const eddyMultiplier = 0.55 + swirl * 0.90;
    const localShear = clamp01(Math.hypot(vx, vy) * (0.4 + 0.6 * tidal.beatEnvelope));
    const thermalGustC = (eddyMultiplier - 1.0) * 35.0 * (0.5 + 0.5 * tidal.beatEnvelope);
    const acousticPulse = this.sampleAcousticAt(coord, tick);

    return {
      eddyMultiplier,
      localShear,
      thermalGustC,
      acousticPulse,
      tidalBeat: tidal.beatEnvelope
    };
  }

  public getActiveEmitterCount(): number {
    return this.emitters.length;
  }

  public exportState(): readonly { readonly q: number; readonly r: number; readonly z: number; readonly intensity: number; readonly radius: number; readonly createdTick: number; readonly ttl: number }[] {
    return this.emitters.map(e => ({
      q: e.origin.q, r: e.origin.r, z: e.origin.z,
      intensity: e.intensity, radius: e.radius, createdTick: e.createdTick, ttl: e.ttl
    }));
  }

  public importState(entries: readonly { readonly q: number; readonly r: number; readonly z: number; readonly intensity: number; readonly radius: number; readonly createdTick: number; readonly ttl: number }[]): void {
    this.emitters.length = 0;
    for (const e of entries) {
      this.emitters.push({
        origin: new HexCoord3D(e.q, e.r, e.z),
        intensity: e.intensity, radius: e.radius, createdTick: e.createdTick, ttl: e.ttl
      });
    }
  }

  private sampleAcousticAt(coord: HexCoord3D, tick: number): number {
    let acc = 0;
    for (const e of this.emitters) {
      const age = tick - e.createdTick;
      if (age < 0 || age > e.ttl) continue;
      const dist = coord.distanceTo(e.origin);
      if (dist > e.radius) continue;
      const spatial = 1.0 - dist / (e.radius + 1);
      const temporal = 1.0 - age / (e.ttl + 1);
      acc += e.intensity * spatial * temporal;
    }
    return clamp01(acc);
  }
}
