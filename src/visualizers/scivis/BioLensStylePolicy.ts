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
    fluxHighwayQuantile: 0.90,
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

/**
 * Draws Cividis/Inferno-inspired smooth translucent thermal/redox potential
 * contour bands around a cell, plus a crisp outlined sampling ring.
 */
export function drawPotentialContourField(
  ctx: CanvasRenderingContext2D,
  node: IProjectedCellNode,
  alpha: number
): void {
  const ratio = Math.max(0, Math.min(1, node.energy / 100));
  const fieldR = Math.min(78, Math.max(12, node.radius * 2.5));
  const grad = ctx.createRadialGradient(node.x, node.y, node.radius * 0.15, node.x, node.y, fieldR);

  if (ratio > 0.68) {
    grad.addColorStop(0, 'rgba(250, 204, 21, 0.52)');
    grad.addColorStop(0.45, 'rgba(234, 88, 12, 0.30)');
    grad.addColorStop(0.8, 'rgba(153, 27, 27, 0.12)');
    grad.addColorStop(1, 'transparent');
  } else if (ratio > 0.36) {
    grad.addColorStop(0, 'rgba(20, 184, 166, 0.45)');
    grad.addColorStop(0.5, 'rgba(14, 116, 144, 0.24)');
    grad.addColorStop(1, 'transparent');
  } else {
    grad.addColorStop(0, 'rgba(99, 102, 241, 0.42)');
    grad.addColorStop(0.55, 'rgba(30, 27, 75, 0.20)');
    grad.addColorStop(1, 'transparent');
  }

  ctx.save();
  ctx.globalAlpha = alpha * 0.85;
  ctx.beginPath();
  ctx.arc(node.x, node.y, fieldR, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp contour iso-ring at 60% field radius
  ctx.beginPath();
  ctx.arc(node.x, node.y, fieldR * 0.58, 0, Math.PI * 2);
  ctx.strokeStyle = ratio > 0.68 ? 'rgba(253, 224, 71, 0.38)' : 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // Crisp outlined sampling ring at the cell center
  ctx.globalAlpha = alpha * 0.92;
  ctx.beginPath();
  ctx.arc(node.x, node.y, Math.max(3, node.radius * 0.55), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(11, 19, 30, 0.72)';
  ctx.fill();
  ctx.strokeStyle = ratio > 0.68 ? '#fde047' : (ratio > 0.36 ? '#2dd4bf' : '#818cf8');
  ctx.lineWidth = 1.4;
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
