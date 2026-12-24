/**
 * StainPaletteRegistry: Chromatically orthogonal, color-blind-aware histological
 * stain palettes and calibrated legend metadata for Chronicle & Observatory views.
 */

import { HistologicalStain } from '../../engine/kinematics/ColonyKinematicsRecorder.js';
import {
  IBatteryPercentileBounds,
  evaluateStretchedBatteryColor,
  formatBatteryLegendTicks,
} from '../scivis/DynamicStainScaler.js';

export interface IStainCellInput {
  readonly roleColor: string;
  readonly energy: number;
  readonly primaryActive: boolean;
  readonly operonStates: readonly boolean[];
}

export interface IStainCellStyle {
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly fillAlpha: number;
  readonly strokeAlpha: number;
}

export interface IStainHullStyle {
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly fillAlpha: number;
  readonly bridgeAlpha: number;
  readonly rimAlpha: number;
  readonly showShadowBloom: boolean;
}

export interface IStainLegendChip {
  readonly color: string;
  readonly label: string;
}

export interface IStainLegendSpec {
  readonly stain: HistologicalStain;
  readonly title: string;
  readonly mode: 'chips' | 'gradient';
  readonly chips: readonly IStainLegendChip[];
  readonly gradientCss?: string;
  readonly gradientStops?: readonly string[];
}

/**
 * Evaluates the contrast-stretched crimson -> teal -> gold diverging ramp for Battery PMF.
 */
export function evaluateBatteryPmfColor(
  energyMv: number,
  bounds?: IBatteryPercentileBounds
): string {
  return evaluateStretchedBatteryColor(energyMv, bounds);
}

function resolveGrnStyle(cell: IStainCellInput): IStainCellStyle {
  const activeOperons = cell.operonStates.filter(Boolean).length;
  if (activeOperons >= 2) {
    return { fillColor: '#a855f7', strokeColor: '#e9d5ff', fillAlpha: 0.88, strokeAlpha: 0.95 };
  }
  if (activeOperons === 1 || cell.primaryActive) {
    return { fillColor: '#10b981', strokeColor: '#6ee7b7', fillAlpha: 0.86, strokeAlpha: 0.95 };
  }
  return { fillColor: '#475569', strokeColor: '#94a3b8', fillAlpha: 0.62, strokeAlpha: 0.72 };
}

function resolveBatteryStyle(
  cell: IStainCellInput,
  bounds?: IBatteryPercentileBounds
): IStainCellStyle {
  const fill = evaluateBatteryPmfColor(cell.energy, bounds);
  const hiThreshold = bounds ? bounds.p50 + (bounds.p95 - bounds.p50) * 0.5 : 75;
  const stroke = cell.energy >= hiThreshold ? '#fef08a' : '#bae6fd';
  return { fillColor: fill, strokeColor: stroke, fillAlpha: 0.90, strokeAlpha: 0.94 };
}

/**
 * Resolves chromatically orthogonal cell fill and membrane stroke for a given histological stain.
 */
export function resolveCellStainStyle(
  cell: IStainCellInput,
  defaultColor: string,
  stain: HistologicalStain,
  batteryBounds?: IBatteryPercentileBounds
): IStainCellStyle {
  switch (stain) {
    case 'morphology':
      return {
        fillColor: cell.roleColor || defaultColor,
        strokeColor: '#e2e8f0',
        fillAlpha: 0.78,
        strokeAlpha: 0.82,
      };
    case 'grn':
      return resolveGrnStyle(cell);
    case 'vascular':
      return {
        fillColor: '#334155',
        strokeColor: '#64748b',
        fillAlpha: 0.78,
        strokeAlpha: 0.85,
      };
    case 'battery':
      return resolveBatteryStyle(cell, batteryBounds);
  }
}

const MORPHOLOGY_HULL_ALPHA = {
  pinned: { fillAlpha: 0.24, bridgeAlpha: 0.34, rimAlpha: 0.82 },
  normal: { fillAlpha: 0.14, bridgeAlpha: 0.22, rimAlpha: 0.52 },
} as const;

const NEUTRAL_HULL_ALPHA = {
  pinned: { fillAlpha: 0.16, bridgeAlpha: 0.24, rimAlpha: 0.55 },
  normal: { fillAlpha: 0.08, bridgeAlpha: 0.12, rimAlpha: 0.28 },
} as const;

/**
 * Resolves the background syncytial hull style so non-morphology stains never suffer
 * from a shared orange outer bloom wash.
 */
export function resolveHullStainStyle(
  bodyColor: string,
  stain: HistologicalStain,
  isPinned: boolean
): IStainHullStyle {
  const key = isPinned ? 'pinned' : 'normal';
  if (stain === 'morphology') {
    return {
      fillColor: bodyColor,
      strokeColor: bodyColor,
      ...MORPHOLOGY_HULL_ALPHA[key],
      showShadowBloom: isPinned,
    };
  }
  const fillColor = stain === 'vascular' ? '#1e293b' : '#334155';
  return {
    fillColor,
    strokeColor: '#475569',
    ...NEUTRAL_HULL_ALPHA[key],
    showShadowBloom: false,
  };
}

/**
 * Resolves directional vascular conduit color so flow vectors pop against muted cell bodies.
 */
export function resolveConduitStainColor(stain: HistologicalStain, highFlux: boolean): string {
  if (stain === 'vascular') {
    return highFlux ? '#ec4899' : '#06b6d4';
  }
  if (stain === 'grn') {
    return '#64748b';
  }
  if (stain === 'battery') {
    return '#94a3b8';
  }
  return '#a855f7';
}

const STAIN_LEGENDS: Readonly<Record<HistologicalStain, IStainLegendSpec>> = {
  morphology: {
    stain: 'morphology',
    title: 'Morphology',
    mode: 'chips',
    chips: [
      { color: '#10b981', label: 'Anchor' },
      { color: '#f59e0b', label: 'Forager' },
      { color: '#38bdf8', label: 'Shield' },
      { color: '#ec4899', label: 'Pacemaker' },
    ],
  },
  grn: {
    stain: 'grn',
    title: 'GRN Operons',
    mode: 'chips',
    chips: [
      { color: '#10b981', label: 'Primary Core' },
      { color: '#a855f7', label: 'Dual / Osc Ring' },
      { color: '#f59e0b', label: 'Multi-Gate Ring' },
      { color: '#475569', label: 'Repressed' },
    ],
  },
  vascular: {
    stain: 'vascular',
    title: 'Vascular Flux',
    mode: 'chips',
    chips: [
      { color: '#06b6d4', label: 'Basal Flow' },
      { color: '#ec4899', label: 'High-Flux Surge' },
      { color: '#334155', label: 'Muted Soma' },
    ],
  },
  battery: {
    stain: 'battery',
    title: 'Battery PMF',
    mode: 'gradient',
    chips: [],
    gradientCss: 'linear-gradient(90deg, #ef4444 0%, #0ea5e9 50%, #facc15 100%)',
    gradientStops: ['15 mV', '50 mV', '85 mV'],
  },
};

export function getStainLegendSpec(
  stain: HistologicalStain,
  batteryBounds?: IBatteryPercentileBounds
): IStainLegendSpec {
  const base = STAIN_LEGENDS[stain];
  if (stain === 'battery' && batteryBounds && batteryBounds.sampleCount > 0) {
    return {
      ...base,
      gradientStops: formatBatteryLegendTicks(batteryBounds),
    };
  }
  return base;
}
