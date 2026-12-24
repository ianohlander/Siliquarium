/**
 * ScaleBarOverlay: Calibrated spatial scale bar (e.g., "100 µm · 2 Hex Pores")
 * dynamically scaled to projected hex pixel width in the bottom-left corner
 * of the 3D seafloor canvas, strictly clear of left toolbar and bottom docks.
 */

import { OrbitCamera, IVector3 } from '../OrbitCamera.js';

export interface IScaleBarViewport {
  readonly width: number;
  readonly height: number;
  readonly bottomOffset?: number;
  readonly leftOffset?: number;
}

const HEX_PORE_MICRONS = 50;

function choosePoreSpan(pxPerPore: number): { readonly pores: number; readonly barPx: number } {
  const candidates = [1, 2, 4, 8];
  for (const pores of candidates) {
    const px = pores * pxPerPore;
    if (px >= 58 && px <= 145) {
      return { pores, barPx: px };
    }
  }
  const clamped = Math.max(48, Math.min(132, pxPerPore * 2));
  const estPores = Math.max(1, Math.round(clamped / Math.max(12, pxPerPore)));
  return { pores: estPores, barPx: clamped };
}

export interface IScaleBarWorldSpan {
  readonly origin: IVector3;
  readonly adjacent: IVector3;
}

const DEFAULT_WORLD_SPAN: IScaleBarWorldSpan = {
  origin: { x: 0, y: 0, z: 0 },
  adjacent: { x: 1.73205, y: 0, z: 0 },
};

/**
 * Projects two adjacent axial hex centers to compute live screen pixels per pore
 * and renders a publication-grade spatial scale bar in the bottom-left safe zone.
 */
export function drawSpatialScaleBar(
  ctx: CanvasRenderingContext2D,
  camera: OrbitCamera,
  viewport: IScaleBarViewport,
  worldSpan: IScaleBarWorldSpan = DEFAULT_WORLD_SPAN
): void {
  const p0 = camera.project(worldSpan.origin, viewport.width, viewport.height);
  const p1 = camera.project(worldSpan.adjacent, viewport.width, viewport.height);
  if (!p0 || !p1) return;

  const pxPerPore = Math.hypot(p1.x - p0.x, p1.y - p0.y);
  if (!Number.isFinite(pxPerPore) || pxPerPore < 4) return;

  const { pores, barPx } = choosePoreSpan(pxPerPore);
  const microns = pores * HEX_PORE_MICRONS;
  const label = `${microns} µm · ${pores} Hex ${pores === 1 ? 'Pore' : 'Pores'}`;

  const x = viewport.leftOffset ?? 78;
  const y = viewport.height - (viewport.bottomOffset ?? 92);
  const padX = 10;
  const boxW = Math.max(barPx + padX * 2, 134);
  const boxH = 34;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 13, 24, 0.78)';
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y - boxH, boxW, boxH, 6);
  ctx.fill();
  ctx.stroke();

  const barX = x + padX;
  const barY = y - 10;
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(barX, barY - 4);
  ctx.lineTo(barX, barY);
  ctx.lineTo(barX + barPx, barY);
  ctx.lineTo(barX + barPx, barY - 4);
  ctx.stroke();

  // Midpoint calibration tick when spanning >= 2 pores
  if (pores >= 2) {
    const midX = barX + barPx * 0.5;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(midX, barY - 3);
    ctx.lineTo(midX, barY);
    ctx.stroke();
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(label, barX, y - 18);
  ctx.restore();
}
