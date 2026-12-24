/**
 * BioLensStylePolicy: Unmistakable visual differentiation across all 5 Bio-Lenses:
 * - lattice:    Dark-field hex wireframes + crisp spheres, 0 inter-cell beams.
 * - plasmodium: Fused rounded organic syncytial membrane continuum (suppresses rigid hex outlines).
 * - vascular:   Minimal neutral grey pin-nodes (r = 3px) + top 15-20% high-flux highways.
 * - potential:  Smooth Cividis/Inferno-inspired radial contour rings + crisp sampling rings.
 * - hybrid:     Dark-field pores + outer syncytial boundary accent + top-decile highways only.
 */

import { LensViewMode } from '../../engine/kinematics/ColonyKinematicsRecorder.js';

export interface IBioLensBehavior {
  readonly showInterCellBeams: boolean;
  readonly suppressHexOutline: boolean;
  readonly hideHexFill: boolean;
  readonly fluxHighwayQuantile: number;
  readonly vascularPinRadius: number;
  readonly showSyncytialMembrane: boolean;
  readonly showPotentialContours: boolean;
}

export interface IProjectedCellNode {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly energy: number;
  readonly color: string;
}

const LENS_BEHAVIORS: Readonly<Record<LensViewMode, IBioLensBehavior>> = {
  lattice: {
    showInterCellBeams: false,
    suppressHexOutline: false,
    hideHexFill: false,
    fluxHighwayQuantile: 1.0,
    vascularPinRadius: 4,
    showSyncytialMembrane: false,
    showPotentialContours: false,
  },
  plasmodium: {
    showInterCellBeams: false,
    suppressHexOutline: true,
    hideHexFill: false,
    fluxHighwayQuantile: 1.0,
    vascularPinRadius: 4,
    showSyncytialMembrane: true,
    showPotentialContours: false,
  },
  vascular: {
    showInterCellBeams: true,
    suppressHexOutline: false,
    hideHexFill: false,
    fluxHighwayQuantile: 0.82,
    vascularPinRadius: 3,
    showSyncytialMembrane: false,
    showPotentialContours: false,
  },
  potential: {
    showInterCellBeams: false,
    suppressHexOutline: true,
    hideHexFill: true,
    fluxHighwayQuantile: 1.0,
    vascularPinRadius: 3.5,
    showSyncytialMembrane: false,
    showPotentialContours: true,
  },
  hybrid: {
    showInterCellBeams: true,
    suppressHexOutline: false,
    hideHexFill: false,
    fluxHighwayQuantile: 0.76,
    vascularPinRadius: 4,
    showSyncytialMembrane: true,
    showPotentialContours: false,
  },
};

export function getBioLensBehavior(lens: LensViewMode): IBioLensBehavior {
  return LENS_BEHAVIORS[lens];
}

/**
 * Draws a fused, rounded organic syncytial membrane bridge between two adjacent
 * plasmodium cells so a 400-cell colony reads as one continuous living organism.
 */
export function drawPlasmodiumBridge(
  ctx: CanvasRenderingContext2D,
  a: { x: number; y: number; r: number },
  b: { x: number; y: number; r: number },
  fillColor: string
): void {
  const bridgeWidth = Math.max(8, (a.r + b.r) * 0.96);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = fillColor;
  ctx.lineWidth = bridgeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = 0.34;
  ctx.stroke();
  ctx.restore();
}

interface IPotentialBandSpec {
  readonly stops: readonly [number, string][];
  readonly ringColor: string;
  readonly coreStroke: string;
}

const HIGH_POTENTIAL_BAND: IPotentialBandSpec = {
  stops: [
    [0, 'rgba(250, 204, 21, 0.36)'],
    [0.5, 'rgba(234, 88, 12, 0.20)'],
    [0.85, 'rgba(153, 27, 27, 0.08)'],
    [1, 'transparent'],
  ],
  ringColor: 'rgba(253, 224, 71, 0.42)',
  coreStroke: '#fde047',
};

const MID_POTENTIAL_BAND: IPotentialBandSpec = {
  stops: [
    [0, 'rgba(20, 184, 166, 0.34)'],
    [0.55, 'rgba(14, 116, 144, 0.18)'],
    [1, 'transparent'],
  ],
  ringColor: 'rgba(45, 212, 191, 0.36)',
  coreStroke: '#2dd4bf',
};

const LOW_POTENTIAL_BAND: IPotentialBandSpec = {
  stops: [
    [0, 'rgba(99, 102, 241, 0.32)'],
    [0.6, 'rgba(30, 27, 75, 0.16)'],
    [1, 'transparent'],
  ],
  ringColor: 'rgba(129, 140, 248, 0.34)',
  coreStroke: '#818cf8',
};

const ISO_CONTOUR_FRACTIONS: readonly number[] = [0.38, 0.66, 0.94];

function resolvePotentialBand(ratio: number): IPotentialBandSpec {
  if (ratio > 0.68) return HIGH_POTENTIAL_BAND;
  if (ratio > 0.36) return MID_POTENTIAL_BAND;
  return LOW_POTENTIAL_BAND;
}

/**
 * Draws quantized Cividis/Inferno-inspired thermal/redox potential iso-contours
 * (3 concentric rings per gradient step) with capped alpha <= 0.65 to prevent chimney burnout.
 */
export function drawPotentialContourField(
  ctx: CanvasRenderingContext2D,
  node: IProjectedCellNode,
  alpha: number
): void {
  const ratio = Math.max(0, Math.min(1, node.energy / 100));
  const band = resolvePotentialBand(ratio);
  const fieldR = Math.min(72, Math.max(12, node.radius * 2.35));
  const cappedAlpha = Math.min(0.65, alpha * 0.72);
  const grad = ctx.createRadialGradient(node.x, node.y, node.radius * 0.15, node.x, node.y, fieldR);

  for (const [stop, col] of band.stops) {
    grad.addColorStop(stop, col);
  }

  ctx.save();
  ctx.globalAlpha = cappedAlpha;
  ctx.beginPath();
  ctx.arc(node.x, node.y, fieldR, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // 3 crisp quantized concentric iso-contour rings
  ctx.strokeStyle = band.ringColor;
  for (let i = 0; i < ISO_CONTOUR_FRACTIONS.length; i++) {
    ctx.globalAlpha = Math.min(0.65, cappedAlpha * (0.95 - i * 0.22));
    ctx.lineWidth = i === 0 ? 1.0 : 0.75;
    ctx.beginPath();
    ctx.arc(node.x, node.y, fieldR * ISO_CONTOUR_FRACTIONS[i], 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp outlined sampling ring at cell center
  ctx.globalAlpha = Math.min(0.65, alpha * 0.85);
  ctx.beginPath();
  ctx.arc(node.x, node.y, Math.max(3, node.radius * 0.52), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(11, 19, 30, 0.74)';
  ctx.fill();
  ctx.strokeStyle = band.coreStroke;
  ctx.lineWidth = 1.35;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a minimal muted neutral grey vascular pin-node (r = 3px) for the Vascular Bio-Lens
 * when no histological stain is overriding cell fill color.
 */
export function drawVascularPinNode(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  isSelected: boolean
): void {
  const r = isSelected ? 4.5 : 3.0;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = isSelected ? '#e2e8f0' : '#475569';
  ctx.fill();
  ctx.strokeStyle = isSelected ? '#ffffff' : '#94a3b8';
  ctx.lineWidth = isSelected ? 1.6 : 0.9;
  ctx.stroke();
  ctx.restore();
}
