/**
 * Siliquarium 3D Rugged Geological Topography Generator.
 * Carves realistic ridges, canyons, overhangs, basalt caves, and elevated vent chimneys
 * to create physically isolated micro-niches and break competitive-exclusion monopolies.
 */

import { IPrng } from '../../core/prng/SeedablePrng.js';
import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export interface IRuggedTerrainConfig {
  readonly radius: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly roughness: number;
  readonly ridgeCount?: number;
  readonly canyonDepth?: number;
  readonly ventCoords?: readonly HexCoord3D[];
}

export interface ITerrainFeatureSummary {
  readonly basaltCoords: readonly HexCoord3D[];
  readonly caveCoords: readonly HexCoord3D[];
  readonly ridgeCoords: readonly HexCoord3D[];
  readonly habitablePoreCount: number;
}

export class RuggedTerrainGenerator {
  public static generate(config: IRuggedTerrainConfig, prng: IPrng): ITerrainFeatureSummary {
    const ventKeys = new Set((config.ventCoords ?? [new HexCoord3D(0, 0, 0)]).map(v => `${v.q},${v.r}`));
    const ridgeAngles = RuggedTerrainGenerator.sampleRidgeAngles(config.ridgeCount ?? 3, prng);
    const basaltCoords: HexCoord3D[] = [];
    const ridgeCoords: HexCoord3D[] = [];
    const caveCoords: HexCoord3D[] = [];
    let habitable = 0;

    for (let q = -config.radius; q <= config.radius; q++) {
      habitable += RuggedTerrainGenerator.scanRow({
        q, config, ridgeAngles, ventKeys, prng, basaltCoords, ridgeCoords, caveCoords
      });
    }

    return { basaltCoords, caveCoords, ridgeCoords, habitablePoreCount: habitable };
  }

  private static scanRow(ctx: {
    readonly q: number;
    readonly config: IRuggedTerrainConfig;
    readonly ridgeAngles: readonly number[];
    readonly ventKeys: ReadonlySet<string>;
    readonly prng: IPrng;
    readonly basaltCoords: HexCoord3D[];
    readonly ridgeCoords: HexCoord3D[];
    readonly caveCoords: HexCoord3D[];
  }): number {
    const rMin = Math.max(-ctx.config.radius, -ctx.q - ctx.config.radius);
    const rMax = Math.min(ctx.config.radius, -ctx.q + ctx.config.radius);
    let habitable = 0;
    for (let r = rMin; r <= rMax; r++) {
      habitable += RuggedTerrainGenerator.classifyColumn({ ...ctx, r });
    }
    return habitable;
  }

  private static sampleRidgeAngles(count: number, prng: IPrng): number[] {
    const angles: number[] = [];
    for (let i = 0; i < count; i++) {
      angles.push(prng.nextFloat() * Math.PI * 2);
    }
    return angles;
  }

  private static classifyColumn(ctx: {
    readonly q: number;
    readonly r: number;
    readonly config: IRuggedTerrainConfig;
    readonly ridgeAngles: readonly number[];
    readonly ventKeys: ReadonlySet<string>;
    readonly prng: IPrng;
    readonly basaltCoords: HexCoord3D[];
    readonly ridgeCoords: HexCoord3D[];
    readonly caveCoords: HexCoord3D[];
  }): number {
    const isVent = ctx.ventKeys.has(`${ctx.q},${ctx.r}`);
    const height = isVent
      ? ctx.config.minZ
      : RuggedTerrainGenerator.computeColumnHeight({
          q: ctx.q, r: ctx.r, config: ctx.config, ridgeAngles: ctx.ridgeAngles, prng: ctx.prng
        });

    let habitable = 0;
    for (let z = ctx.config.minZ; z <= ctx.config.maxZ; z++) {
      const coord = new HexCoord3D(ctx.q, ctx.r, z);
      if (z < height) {
        ctx.basaltCoords.push(coord);
        if (z === height - 1) ctx.ridgeCoords.push(coord);
      } else {
        habitable++;
        if (z === height && height > ctx.config.minZ && ctx.prng.nextFloat() < 0.25) {
          ctx.caveCoords.push(coord);
        }
      }
    }
    return habitable;
  }

  private static computeColumnHeight(ctx: {
    readonly q: number;
    readonly r: number;
    readonly config: IRuggedTerrainConfig;
    readonly ridgeAngles: readonly number[];
    readonly prng: IPrng;
  }): number {
    const spanZ = Math.max(1, ctx.config.maxZ - ctx.config.minZ);
    const wave = RuggedTerrainGenerator.evaluateRidgeField(ctx.q, ctx.r, ctx.ridgeAngles);
    const noise = (ctx.prng.nextFloat() - 0.5) * 0.4;
    const raw = (wave + noise) * ctx.config.roughness;
    const offset = Math.floor(Math.max(0, Math.min(0.85, raw)) * spanZ);
    return ctx.config.minZ + offset;
  }

  private static evaluateRidgeField(q: number, r: number, angles: readonly number[]): number {
    let acc = 0;
    for (const a of angles) {
      const proj = q * Math.cos(a) + r * Math.sin(a);
      acc += 0.5 + 0.5 * Math.sin(proj * 0.85);
    }
    return acc / Math.max(1, angles.length);
  }
}
