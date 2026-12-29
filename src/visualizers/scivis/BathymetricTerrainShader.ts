/**
 * BathymetricTerrainShader: Purely visual hypsometric depth, cavern AO,
 * basalt ridge beveling, and hydrothermal floor-bounce shading.
 * Zero physics/simulation coupling; strictly respects dark-field staging.
 */

import { IPoreTelemetry } from '../../engine/SimulationTelemetry.js';

export interface IBathymetricHexGeometry {
  readonly pore: IPoreTelemetry;
  readonly centerScreen: { x: number; y: number };
  readonly topScreenVertices: { x: number; y: number }[];
}

export interface IBathymetricContext {
  readonly isVent: boolean;
  readonly isVentAdjacent: boolean;
  readonly isDarkField: boolean;
  readonly adjacentBasaltCount: number;
  readonly hasRoofOverhang: boolean;
  readonly projRadius: number;
}

const MAX_Z_DEPTH = 3;

function traceHexPath(
  ctx: CanvasRenderingContext2D,
  verts: { x: number; y: number }[]
): void {
  ctx.beginPath();
  ctx.moveTo(verts[0].x, verts[0].y);
  for (let i = 1; i < 6; i++) {
    ctx.lineTo(verts[i].x, verts[i].y);
  }
  ctx.closePath();
}

function drawTrenchDepthShading(
  ctx: CanvasRenderingContext2D,
  hex: IBathymetricHexGeometry,
  darkScale: number
): void {
  const depthFactor = Math.min(MAX_Z_DEPTH, Math.abs(hex.pore.coord.z)) / MAX_Z_DEPTH;
  const fillAlpha = (0.36 + 0.22 * depthFactor) * darkScale;

  traceHexPath(ctx, hex.topScreenVertices);
  ctx.fillStyle = `rgba(8, 68, 124, ${fillAlpha.toFixed(3)})`;
  ctx.fill();

  // Recessed inner rim shadow along the upper-left trench lip
  const v = hex.topScreenVertices;
  ctx.beginPath();
  ctx.moveTo(v[3].x, v[3].y);
  ctx.lineTo(v[4].x, v[4].y);
  ctx.lineTo(v[5].x, v[5].y);
  ctx.strokeStyle = `rgba(1, 6, 16, ${(0.76 * darkScale).toFixed(3)})`;
  ctx.lineWidth = 1.9;
  ctx.stroke();

  // Abyssal floor step highlight along the lower-right lip
  ctx.beginPath();
  ctx.moveTo(v[0].x, v[0].y);
  ctx.lineTo(v[1].x, v[1].y);
  ctx.lineTo(v[2].x, v[2].y);
  ctx.strokeStyle = `rgba(56, 189, 248, ${(0.42 * darkScale).toFixed(3)})`;
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

function drawBasaltRidgeBevel(
  ctx: CanvasRenderingContext2D,
  hex: IBathymetricHexGeometry,
  darkScale: number
): void {
  const elevBoost = hex.pore.coord.z > 0 ? 1.3 : 1.0;
  const v = hex.topScreenVertices;

  // Solid matte volcanic rock cap so ridges separate unmistakably from open pores
  traceHexPath(ctx, v);
  ctx.fillStyle = `rgba(44, 60, 84, ${Math.min(0.72, 0.48 * elevBoost * darkScale).toFixed(3)})`;
  ctx.fill();

  // Crisp northwest specular highlight edge (raised rock top bevel)
  ctx.beginPath();
  ctx.moveTo(v[3].x, v[3].y);
  ctx.lineTo(v[4].x, v[4].y);
  ctx.lineTo(v[5].x, v[5].y);
  ctx.strokeStyle = `rgba(186, 206, 232, ${Math.min(0.65, 0.46 * elevBoost * darkScale).toFixed(3)})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Deep southeast drop-shadow edge
  ctx.beginPath();
  ctx.moveTo(v[0].x, v[0].y);
  ctx.lineTo(v[1].x, v[1].y);
  ctx.lineTo(v[2].x, v[2].y);
  ctx.strokeStyle = `rgba(2, 6, 14, ${(0.78 * darkScale).toFixed(3)})`;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function drawCavernAmbientOcclusion(
  ctx: CanvasRenderingContext2D,
  hex: IBathymetricHexGeometry,
  bCtx: IBathymetricContext,
  darkScale: number
): void {
  const wallFactor = Math.min(1.0, bCtx.adjacentBasaltCount / 5);
  const overhangBoost = bCtx.hasRoofOverhang ? 0.28 : 0;
  const aoAlpha = Math.min(0.48, (wallFactor * 0.24 + overhangBoost) * darkScale);
  if (aoAlpha < 0.04) return;

  const { x, y } = hex.centerScreen;
  const r = Math.max(4, bCtx.projRadius * 1.05);
  const grad = ctx.createRadialGradient(x, y, r * 0.25, x, y, r);
  grad.addColorStop(0, 'rgba(3, 8, 18, 0.0)');
  grad.addColorStop(1, `rgba(2, 8, 20, ${aoAlpha.toFixed(3)})`);

  traceHexPath(ctx, hex.topScreenVertices);
  ctx.fillStyle = grad;
  ctx.fill();
}

function drawVentFloorBounceHalo(
  ctx: CanvasRenderingContext2D,
  hex: IBathymetricHexGeometry,
  isDirectVent: boolean,
  darkScale: number
): void {
  const { x, y } = hex.centerScreen;
  const r = isDirectVent ? 44 : 26;
  const peak = (isDirectVent ? 0.58 : 0.28) * darkScale;
  const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
  grad.addColorStop(0, `rgba(251, 146, 60, ${peak.toFixed(3)})`);
  grad.addColorStop(0.55, `rgba(234, 88, 12, ${(peak * 0.48).toFixed(3)})`);
  grad.addColorStop(1, 'rgba(234, 88, 12, 0.0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Renders subtle bathymetric terrain cues on top of a projected benthic hex pore:
 * - Sunken trenches (z < 0) receive cool abyssal recess shading + inner lip shadow.
 * - Solid basalt ridges (isBasalt) receive matte volcanic caps + directional top bevels.
 * - Caverns and narrow corridors receive wall/overhang ambient occlusion.
 * - Active hydrothermal vents receive warm radial floor-bounce halos.
 */
export function drawBathymetricPoreOverlay(
  ctx: CanvasRenderingContext2D,
  hex: IBathymetricHexGeometry,
  bCtx: IBathymetricContext
): void {
  if (hex.pore.isAqueous || bCtx.projRadius < 4) return;

  const darkScale = bCtx.isDarkField ? 0.42 : 1.0;

  if (hex.pore.isBasalt) {
    drawBasaltRidgeBevel(ctx, hex, darkScale);
  } else if (hex.pore.coord.z < 0) {
    drawTrenchDepthShading(ctx, hex, darkScale);
  }

  if (!hex.pore.isBasalt && (bCtx.adjacentBasaltCount >= 2 || bCtx.hasRoofOverhang)) {
    drawCavernAmbientOcclusion(ctx, hex, bCtx, darkScale);
  }

  if (bCtx.isVent || bCtx.isVentAdjacent) {
    drawVentFloorBounceHalo(ctx, hex, bCtx.isVent, darkScale);
  }
}

/**
 * Computes the wall-fill alpha for solid basalt cliff faces and recessed trench walls.
 */
export function resolveCliffWallFillAlpha(isBasalt: boolean, isSub: boolean, isDarkField: boolean): number {
  const base = isBasalt ? (isSub ? 0.62 : 0.84) : (isSub ? 0.36 : 0.22);
  return isDarkField ? base * 0.5 : base;
}
