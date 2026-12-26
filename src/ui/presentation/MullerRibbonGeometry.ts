/**
 * MullerRibbonGeometry: Pure scaling, normalization, origin backfilling, and SVG
 * polygon ribbon path generation for the time-aligned Muller clade share plot.
 */

import { ICladeSummary } from '../../engine/SimulationTelemetry.js';

export type MullerScaleMode = 'linear' | 'sqrt' | 'log10';

export interface ICladeShareSnapshot {
  readonly tick: number;
  readonly shares: ReadonlyMap<string, number>;
}

function transformShareValue(raw: number, mode: MullerScaleMode): number {
  const clamped = Math.max(0, raw);
  if (mode === 'sqrt') return Math.sqrt(clamped);
  if (mode === 'log10') return Math.log10(1 + clamped * 99);
  return clamped;
}

export interface IMullerRibbonClade {
  readonly cladeId: string;
  readonly label: string;
  readonly motif: string;
  readonly population: number;
}

export function scaleCladeShares(
  shares: ReadonlyMap<string, number>,
  clades: readonly { readonly cladeId: string }[],
  mode: MullerScaleMode
): ReadonlyMap<string, number> {
  const mapped = new Map<string, number>();
  let total = 0;
  for (const c of clades) {
    const val = transformShareValue(shares.get(c.cladeId) ?? 0, mode);
    mapped.set(c.cladeId, val);
    total += val;
  }
  if (total <= 0) return mapped;
  const normalized = new Map<string, number>();
  mapped.forEach((v, k) => normalized.set(k, v / total));
  return normalized;
}

/**
 * Merges currently surviving clades with the highest-integrated-share historical/extinct
 * clades present in `series` so multi-decade evolutionary waves render across 100% of the
 * Muller x-axis rather than collapsing extinct clades into the surviving lineage.
 */
export function selectMullerRibbonClades(
  surviving: readonly ICladeSummary[],
  series: readonly ICladeShareSnapshot[],
  meta: ReadonlyMap<string, { readonly label: string; readonly motif: string }>,
  maxClades: number
): readonly IMullerRibbonClade[] {
  const integrated = new Map<string, number>();
  for (const snap of series) {
    snap.shares.forEach((share, id) => {
      integrated.set(id, (integrated.get(id) ?? 0) + share);
    });
  }

  const survivingMap = new Map<string, ICladeSummary>();
  for (const c of surviving) survivingMap.set(c.cladeId, c);

  const rankedIds = Array.from(integrated.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

  const chosen: IMullerRibbonClade[] = [];
  const seen = new Set<string>();
  const addId = (id: string): void => {
    if (seen.has(id) || chosen.length >= maxClades) return;
    seen.add(id);
    const live = survivingMap.get(id);
    const info = meta.get(id);
    chosen.push({
      cladeId: id,
      label: info?.label ?? id.slice(0, 8),
      motif: live?.dominantMotif ?? info?.motif ?? 'Extinct Lineage',
      population: live?.population ?? 0,
    });
  };

  for (const c of surviving) addId(c.cladeId);
  for (const id of rankedIds) addId(id);
  return chosen;
}

export function normalizeShareMap(map: Map<string, number>): ReadonlyMap<string, number> {
  let total = 0;
  map.forEach(v => { total += v; });
  if (total <= 0) return map;
  const normalized = new Map<string, number>();
  map.forEach((v, k) => normalized.set(k, v / total));
  return normalized;
}

export function buildOriginFounderSnapshot(clades: readonly ICladeSummary[]): ICladeShareSnapshot {
  const shares = new Map<string, number>();
  const founder = [...clades].sort((a, b) => a.maxGeneration - b.maxGeneration)[0];
  clades.forEach(c => {
    shares.set(c.cladeId, c.cladeId === founder.cladeId ? 0.88 : 0.02);
  });
  return { tick: 0, shares: normalizeShareMap(shares) };
}

export function buildBackfilledSeries(
  clades: readonly ICladeSummary[],
  currentTick: number
): readonly ICladeShareSnapshot[] {
  const totalPop = Math.max(1, clades.reduce((s, c) => s + c.population, 0));
  const midTick = Math.round(currentTick * 0.5);
  const origin = buildOriginFounderSnapshot(clades);
  const midShares = new Map<string, number>();
  const nowShares = new Map<string, number>();

  clades.forEach(c => {
    const startShare = origin.shares.get(c.cladeId) ?? 0.05;
    const finalShare = c.population / totalPop;
    midShares.set(c.cladeId, (startShare + finalShare) * 0.5);
    nowShares.set(c.cladeId, finalShare);
  });

  return [
    origin,
    { tick: midTick, shares: normalizeShareMap(midShares) },
    { tick: Math.max(1, currentTick), shares: normalizeShareMap(nowShares) },
  ];
}

export function buildRibbonPath(
  xs: readonly number[],
  topYs: readonly number[],
  botYs: readonly number[]
): string {
  const forward = xs.map((x, i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${topYs[i].toFixed(1)}`);
  const backward: string[] = [];
  for (let i = xs.length - 1; i >= 0; i--) {
    backward.push(`L ${xs[i].toFixed(1)} ${botYs[i].toFixed(1)}`);
  }
  return `${forward.join(' ')} ${backward.join(' ')} Z`;
}
