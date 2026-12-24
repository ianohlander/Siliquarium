/**
 * StainedCellRenderer: Multi-channel 3D histological cell rendering for Chronicle stains.
 * Preserves 3D spherical specular depth shading under all stains and renders dual-channel
 * concentric operon rings (inner primary catalytic core + outer secondary/oscillator ring)
 * for GRN Operons so dense colonies reveal spatial gene expression patterning.
 */

import { HistologicalStain } from '../../engine/kinematics/ColonyKinematicsRecorder.js';

export interface IStainedCellDrawOpts {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly fillColor: string;
  readonly strokeColor: string;
  readonly stain: HistologicalStain;
  readonly primaryActive: boolean;
  readonly operonStates: readonly boolean[];
  readonly gateCount: number;
  readonly isPinned: boolean;
  readonly alpha?: number;
}

interface IGrnChannelColors {
  readonly coreColor: string;
  readonly outerRingColor: string;
  readonly secondaryActive: boolean;
}

function resolveGrnChannelColors(
  primaryActive: boolean,
  operonStates: readonly boolean[],
  gateCount: number
): IGrnChannelColors {
  const activeCount = operonStates.filter(Boolean).length;
  const secondaryOn = operonStates.length > 1 && operonStates.slice(1).some(Boolean);

  if (activeCount >= 2 || (secondaryOn && primaryActive)) {
    return { coreColor: '#10b981', outerRingColor: '#a855f7', secondaryActive: true };
  }
  if (primaryActive && gateCount >= 3) {
    return { coreColor: '#06b6d4', outerRingColor: '#f59e0b', secondaryActive: true };
  }
  if (primaryActive || activeCount === 1) {
    return { coreColor: '#10b981', outerRingColor: '#34d399', secondaryActive: false };
  }
  if (secondaryOn) {
    return { coreColor: '#475569', outerRingColor: '#f43f5e', secondaryActive: true };
  }
  return { coreColor: '#334155', outerRingColor: '#64748b', secondaryActive: false };
}

function draw3dSphereBody(
  ctx: CanvasRenderingContext2D,
  sphere: { readonly x: number; readonly y: number; readonly radius: number; readonly baseColor: string }
): void {
  const { x, y, radius, baseColor } = sphere;
  const r = Math.max(2.2, radius);
  const specX = x - r * 0.28;
  const specY = y - r * 0.28;
  const grad = ctx.createRadialGradient(specX, specY, r * 0.08, x, y, r);
  grad.addColorStop(0, '#f8fafc');
  grad.addColorStop(0.24, baseColor);
  grad.addColorStop(0.85, baseColor);
  grad.addColorStop(1, 'rgba(7, 13, 24, 0.72)');

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
}

/**
 * Renders a stained cell with 3D spherical shading and multi-channel GRN operon rings.
 */
export function drawStainedCellSphere(
  ctx: CanvasRenderingContext2D,
  opts: IStainedCellDrawOpts
): void {
  const { x, y, radius, fillColor, strokeColor, stain, primaryActive, operonStates, gateCount, isPinned } = opts;
  const r = Math.max(2.4, radius);
  const baseAlpha = opts.alpha ?? 0.88;

  ctx.save();
  if (stain === 'grn') {
    const ch = resolveGrnChannelColors(primaryActive, operonStates, gateCount);
    ctx.globalAlpha = baseAlpha;
    draw3dSphereBody(ctx, { x, y, radius: r * 0.62, baseColor: ch.coreColor });

    // Distinct outer secondary / repressor / oscillator operon ring
    ctx.beginPath();
    ctx.arc(x, y, r * 0.92, 0, Math.PI * 2);
    ctx.strokeStyle = ch.outerRingColor;
    ctx.lineWidth = ch.secondaryActive ? (isPinned ? 2.6 : 2.1) : 1.3;
    ctx.globalAlpha = ch.secondaryActive ? 0.94 : 0.72;
    ctx.stroke();

    // Subtle 3D outer structural membrane rim
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.globalAlpha = baseAlpha;
  draw3dSphereBody(ctx, { x, y, radius: r, baseColor: fillColor });

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = isPinned ? 2.2 : 1.35;
  ctx.globalAlpha = Math.min(0.95, baseAlpha + 0.08);
  ctx.stroke();
  ctx.restore();
}
