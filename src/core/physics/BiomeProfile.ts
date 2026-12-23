/**
 * Siliquarium Hydrothermal & Abyssal Biome Profiles.
 * Provides distinct regional geochemistries with continuous scalar concentration fields
 * and directional plume advection so multiple niches coexist simultaneously.
 */

import { HexCoord3D } from '../spatial/HexCoord3D.js';

export enum BiomeType {
  ALKALINE_SERPENTINITE = 'ALKALINE_SERPENTINITE',
  ACIDIC_BLACK_SMOKER = 'ACIDIC_BLACK_SMOKER',
  COLD_SEEP_METHANE = 'COLD_SEEP_METHANE',
  ANOXIC_BASALT_TRENCH = 'ANOXIC_BASALT_TRENCH'
}

export interface IBiomeProfile {
  readonly type: BiomeType;
  readonly name: string;
  readonly baseTemperatureC: number;
  readonly basePh: number;
  readonly streamABase: number;
  readonly streamBBase: number;
  readonly streamCBase: number;
  readonly streamDBase: number;
  readonly toxinBase: number;
  readonly seismicActivity: number;
  readonly thermalIrBase: number;
  readonly redoxBase: number;
}

export interface IScalarMicroEnvironment {
  readonly biome: BiomeType;
  readonly temperatureC: number;
  readonly pH: number;
  readonly concentrationA: number;
  readonly concentrationB: number;
  readonly concentrationC: number;
  readonly concentrationD: number;
  readonly toxinConcentration: number;
  readonly irFlux: number;
  readonly acousticIntensity: number;
  readonly redoxPotential: number;
  readonly quorumSignal: number;
}

export interface IGradientSampleOptions {
  readonly profile: IBiomeProfile;
  readonly coord: HexCoord3D;
  readonly ventCoord: HexCoord3D;
  readonly advectionDir: { readonly dq: number; readonly dr: number };
  readonly cascadeBoost?: {
    readonly acoustic: number;
    readonly ir: number;
    readonly toxin: number;
  };
  readonly localDepletion?: {
    readonly a: number;
    readonly b: number;
    readonly c: number;
    readonly d: number;
    readonly quorum: number;
  };
}

const BIOME_TABLE: Readonly<Record<BiomeType, IBiomeProfile>> = Object.freeze({
  [BiomeType.ALKALINE_SERPENTINITE]: Object.freeze({
    type: BiomeType.ALKALINE_SERPENTINITE,
    name: 'Alkaline Serpentinite Chimney',
    baseTemperatureC: 75,
    basePh: 9.6,
    streamABase: 0.90,
    streamBBase: 0.45,
    streamCBase: 0.85,
    streamDBase: 0.50,
    toxinBase: 0.12,
    seismicActivity: 0.15,
    thermalIrBase: 0.35,
    redoxBase: 0.70
  }),
  [BiomeType.ACIDIC_BLACK_SMOKER]: Object.freeze({
    type: BiomeType.ACIDIC_BLACK_SMOKER,
    name: 'Acidic Black Smoker Rift',
    baseTemperatureC: 340,
    basePh: 3.1,
    streamABase: 0.75,
    streamBBase: 0.95,
    streamCBase: 0.30,
    streamDBase: 0.40,
    toxinBase: 0.80,
    seismicActivity: 0.85,
    thermalIrBase: 0.90,
    redoxBase: 0.95
  }),
  [BiomeType.COLD_SEEP_METHANE]: Object.freeze({
    type: BiomeType.COLD_SEEP_METHANE,
    name: 'Cold Seep Methane Pocket',
    baseTemperatureC: 12,
    basePh: 7.8,
    streamABase: 0.35,
    streamBBase: 0.30,
    streamCBase: 0.95,
    streamDBase: 0.85,
    toxinBase: 0.08,
    seismicActivity: 0.10,
    thermalIrBase: 0.05,
    redoxBase: 0.40
  }),
  [BiomeType.ANOXIC_BASALT_TRENCH]: Object.freeze({
    type: BiomeType.ANOXIC_BASALT_TRENCH,
    name: 'Anoxic Basalt Trench',
    baseTemperatureC: 4,
    basePh: 7.4,
    streamABase: 0.18,
    streamBBase: 0.15,
    streamCBase: 0.25,
    streamDBase: 0.30,
    toxinBase: 0.20,
    seismicActivity: 0.25,
    thermalIrBase: 0.02,
    redoxBase: 0.20
  })
});

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export class BiomeProfileRegistry {
  public static getProfile(type: BiomeType): IBiomeProfile {
    return BIOME_TABLE[type];
  }

  public static getAllProfiles(): readonly IBiomeProfile[] {
    return Object.values(BIOME_TABLE);
  }

  public static sampleMicroEnvironment(opts: IGradientSampleOptions): IScalarMicroEnvironment {
    const dist = opts.ventCoord.distanceTo(opts.coord);
    const directionalBias = BiomeProfileRegistry.computeAdvectionBias(opts.coord, opts.ventCoord, opts.advectionDir);
    const falloff = directionalBias / (1.0 + 0.14 * dist * dist);
    const dep = opts.localDepletion ?? { a: 0, b: 0, c: 0, d: 0, quorum: 0 };
    const cas = opts.cascadeBoost ?? { acoustic: 0, ir: 0, toxin: 0 };
    const p = opts.profile;

    return {
      biome: p.type,
      temperatureC: 2.0 + (p.baseTemperatureC - 2.0) * falloff,
      pH: 7.8 + (p.basePh - 7.8) * falloff,
      concentrationA: clamp01(p.streamABase * falloff - dep.a),
      concentrationB: clamp01(p.streamBBase * falloff - dep.b),
      concentrationC: clamp01(p.streamCBase * falloff - dep.c),
      concentrationD: clamp01(p.streamDBase * falloff - dep.d),
      toxinConcentration: clamp01(p.toxinBase * falloff + cas.toxin),
      irFlux: clamp01(p.thermalIrBase * falloff + cas.ir),
      acousticIntensity: clamp01(p.seismicActivity * falloff + cas.acoustic),
      redoxPotential: clamp01(p.redoxBase * falloff),
      quorumSignal: clamp01(dep.quorum)
    };
  }

  private static computeAdvectionBias(
    coord: HexCoord3D,
    ventCoord: HexCoord3D,
    dir: { readonly dq: number; readonly dr: number }
  ): number {
    const dq = coord.q - ventCoord.q;
    const dr = coord.r - ventCoord.r;
    const mag = Math.hypot(dq, dr);
    const dirMag = Math.hypot(dir.dq, dir.dr);
    if (mag < 1e-6 || dirMag < 1e-6) return 1.0;
    const dot = (dq * dir.dq + dr * dir.dr) / (mag * dirMag);
    return 1.0 + 0.35 * dot;
  }
}
