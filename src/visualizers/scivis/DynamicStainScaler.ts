/**
 * DynamicStainScaler: Live percentile contrast-stretching for Battery PMF
 * and top-K flux thresholding for Chronicle Vascular & Bio-Lens conduits.
 */

import { HistologicalStain } from '../../engine/kinematics/ColonyKinematicsRecorder.js';

export interface IBatteryPercentileBounds {
  readonly p5: number;
  readonly p50: number;
  readonly p95: number;
  readonly sampleCount: number;
}

export interface IVascularEdgeStyle {
  readonly strokeStyle: string;
  readonly lineWidth: number;
  readonly alpha: number;
  readonly isHighway: boolean;
  readonly chevronColor: string;
}

const DEFAULT_BATTERY_BOUNDS: IBatteryPercentileBounds = {
  p5: 15,
  p50: 50,
  p95: 85,
  sampleCount: 0,
};

interface IRgbStop {
  readonly t: number;
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

/**
 * Perceptually uniform diverging ramp:
 * Starving Crimson (#ef4444) -> Basal Teal (#0ea5e9) -> Hyper-Charged Gold (#facc15).
 */
const DIVERGING_BATTERY_STOPS: readonly IRgbStop[] = [
  { t: 0.0, r: 239, g: 68, b: 68 },   // P5: Starving Crimson (#ef4444)
  { t: 0.5, r: 14, g: 165, b: 233 },  // P50: Basal Teal (#0ea5e9)
  { t: 1.0, r: 250, g: 204, b: 21 },  // P95: Hyper-Charged Gold (#facc15)
];

function lerpByte(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function sampleSortedPercentile(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) return 50;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor(fraction * (sorted.length - 1))));
  return sorted[idx];
}

/**
 * Computes live population [P5, P50, P95] energy bounds across living cells.
 * Guarantees a minimum span of 10 mV so uniform populations remain numerically stable.
 */
export function computeBatteryPercentiles(energies: readonly number[]): IBatteryPercentileBounds {
  if (energies.length === 0) {
    return DEFAULT_BATTERY_BOUNDS;
  }
  const sorted = [...energies].sort((a, b) => a - b);
  const p5 = sampleSortedPercentile(sorted, 0.05);
  const p50 = sampleSortedPercentile(sorted, 0.50);
  const rawP95 = sampleSortedPercentile(sorted, 0.95);
  const p95 = rawP95 - p5 < 10 ? p5 + 10 : rawP95;
  return {
    p5: Math.round(p5),
    p50: Math.round(p50),
    p95: Math.round(p95),
    sampleCount: sorted.length,
  };
}

/**
 * Maps an individual cell's energy onto the contrast-stretched
 * Crimson -> Teal -> Gold diverging ramp using live population [P5, P95] bounds.
 */
export function evaluateStretchedBatteryColor(
  energyMv: number,
  bounds: IBatteryPercentileBounds = DEFAULT_BATTERY_BOUNDS
): string {
  const span = Math.max(10, bounds.p95 - bounds.p5);
  const ratio = Math.max(0, Math.min(1, (energyMv - bounds.p5) / span));
  const isUpper = ratio > 0.5;
  const lo = isUpper ? DIVERGING_BATTERY_STOPS[1] : DIVERGING_BATTERY_STOPS[0];
  const hi = isUpper ? DIVERGING_BATTERY_STOPS[2] : DIVERGING_BATTERY_STOPS[1];
  const localT = isUpper ? (ratio - 0.5) * 2 : ratio * 2;
  const r = lerpByte(lo.r, hi.r, localT);
  const g = lerpByte(lo.g, hi.g, localT);
  const b = lerpByte(lo.b, hi.b, localT);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Formats calibrated legend tick labels for HistologicalLegendWidget.
 */
export function formatBatteryLegendTicks(bounds: IBatteryPercentileBounds): readonly [string, string, string] {
  return [`${bounds.p5} mV`, `${bounds.p50} mV`, `${bounds.p95} mV`];
}

/**
 * Computes a percentile flux threshold (e.g. 0.82 for top 18% high-flux highways).
 */
export function computeFluxThreshold(edgeFluxes: readonly number[], quantile: number = 0.82): number {
  if (edgeFluxes.length === 0) return 110;
  const sorted = [...edgeFluxes].sort((a, b) => a - b);
  return sampleSortedPercentile(sorted, quantile);
}

const VASCULAR_STAIN_HIGHWAY: IVascularEdgeStyle = {
  strokeStyle: '#ec4899',
  lineWidth: 2.4,
  alpha: 0.88,
  isHighway: true,
  chevronColor: '#f59e0b',
};

const VASCULAR_STAIN_BASAL: IVascularEdgeStyle = {
  strokeStyle: '#06b6d4',
  lineWidth: 0.5,
  alpha: 0.10,
  isHighway: false,
  chevronColor: 'transparent',
};

const LENS_HIGHWAY: IVascularEdgeStyle = {
  strokeStyle: '#a855f7',
  lineWidth: 2.0,
  alpha: 0.78,
  isHighway: true,
  chevronColor: '#fde047',
};

const LENS_BASAL: IVascularEdgeStyle = {
  strokeStyle: '#64748b',
  lineWidth: 0.75,
  alpha: 0.08,
  isHighway: false,
  chevronColor: 'transparent',
};

/**
 * Resolves Top-K vascular edge styling so dense meshes never become solid white cages.
 * In Chronicle `vascular` stain: low-flux edges are 0.5px @ 10% alpha,
 * high-flux highways are 2.4px @ 88% alpha in directional magenta-amber.
 */
export function resolveVascularEdgeStyle(
  edgeFlux: number,
  highwayThreshold: number,
  stain: HistologicalStain
): IVascularEdgeStyle {
  const isHighway = edgeFlux >= highwayThreshold;
  if (stain === 'vascular') {
    return isHighway ? VASCULAR_STAIN_HIGHWAY : VASCULAR_STAIN_BASAL;
  }
  return isHighway ? LENS_HIGHWAY : LENS_BASAL;
}
