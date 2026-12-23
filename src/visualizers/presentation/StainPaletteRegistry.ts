/**
 * StainPaletteRegistry: Chromatically orthogonal, color-blind-aware histological
 * stain palettes and calibrated legend metadata for Chronicle & Observatory views.
 */

import { HistologicalStain } from '../../engine/kinematics/ColonyKinematicsRecorder.js';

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

const BATTERY_STOPS: readonly { readonly t: number; readonly r: number; readonly g: number; readonly b: number }[] = [
  { t: 0.0, r: 29, g: 78, b: 216 },   // 0 mV: Deep Cobalt Blue (#1d4ed8)
  { t: 0.4, r: 13, g: 148, b: 136 },  // 40 mV: Perceptual Teal (#0d9488)
  { t: 0.75, r: 217, g: 119, b: 6 },  // 75 mV: Warm Amber (#d97706)
  { t: 1.0, r: 250, g: 204, b: 21 },  // 100+ mV: Radiant Gold (#facc15)
];

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

/**
 * Evaluates the perceptual cobalt -> teal -> amber -> gold voltage ramp for Battery PMF.
 */
export function evaluateBatteryPmfColor(energyMv: number): string {
  const ratio = Math.max(0, Math.min(1, energyMv / 100));
  for (let i = 0; i < BATTERY_STOPS.length - 1; i++) {
    const lo = BATTERY_STOPS[i];
    const hi = BATTERY_STOPS[i + 1];
    if (ratio <= hi.t) {
      const localT = (ratio - lo.t) / Math.max(0.0001, hi.t - lo.t);
      const r = lerpChannel(lo.r, hi.r, localT);
      const g = lerpChannel(lo.g, hi.g, localT);
      const b = lerpChannel(lo.b, hi.b, localT);
      return `rgb(${r}, ${g}, ${b})`;
    }
  }
  return 'rgb(250, 204, 21)';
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

function resolveBatteryStyle(cell: IStainCellInput): IStainCellStyle {
  const fill = evaluateBatteryPmfColor(cell.energy);
  const stroke = cell.energy >= 75 ? '#fef08a' : '#93c5fd';
  return { fillColor: fill, strokeColor: stroke, fillAlpha: 0.88, strokeAlpha: 0.92 };
}

/**
 * Resolves chromatically orthogonal cell fill and membrane stroke for a given histological stain.
 */
export function resolveCellStainStyle(
  cell: IStainCellInput,
  defaultColor: string,
  stain: HistologicalStain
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
      return resolveBatteryStyle(cell);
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
      { color: '#10b981', label: 'Active Operon' },
      { color: '#a855f7', label: 'Dual / Oscillator' },
      { color: '#475569', label: 'Repressed / Idle' },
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
    gradientCss: 'linear-gradient(90deg, #1d4ed8 0%, #0d9488 40%, #d97706 75%, #facc15 100%)',
    gradientStops: ['0 mV', '50 mV', '100 mV'],
  },
};

export function getStainLegendSpec(stain: HistologicalStain): IStainLegendSpec {
  return STAIN_LEGENDS[stain];
}
