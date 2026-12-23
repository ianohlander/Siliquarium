/**
 * DarkFieldStagePolicy: Confocal Dark-Field 3-Tier Perceptual Luminance Hierarchy.
 * Reverses figure-ground inversion by demoting seafloor substrate and aqueous water caps
 * whenever histological stains, Safari spotlights, Guided Tours, or scalar Bio-Lenses are active.
 */

import { IPoreTelemetry } from '../../engine/SimulationTelemetry.js';
import { PoreState } from '../../core/domain/Pore.js';
import { HistologicalStain, LensViewMode } from '../../engine/kinematics/ColonyKinematicsRecorder.js';

export interface IDarkFieldStageContext {
  readonly isChronicleMode: boolean;
  readonly activeStain: HistologicalStain;
  readonly isSafariMode: boolean;
  readonly hasRoleFilter: boolean;
  readonly isTourActive: boolean;
  readonly activeLensMode: LensViewMode;
}

export interface ISubstrateVisualStyle {
  readonly fillStyle: string;
  readonly strokeStyle: string;
  readonly lineWidth: number;
  readonly suppressFill: boolean;
}

export interface IWaterCapVisualStyle {
  readonly visible: boolean;
  readonly fillStyle: string;
  readonly strokeStyle: string;
  readonly alpha: number;
}

/**
 * Determines whether confocal dark-field staging should engage automatically.
 */
export function isDarkFieldStaged(ctx: IDarkFieldStageContext): boolean {
  const hasActiveStain = ctx.isChronicleMode && ctx.activeStain !== 'morphology';
  if (hasActiveStain || ctx.isSafariMode || ctx.hasRoleFilter || ctx.isTourActive) {
    return true;
  }
  return ctx.activeLensMode === 'potential' || ctx.activeLensMode === 'vascular';
}

/**
 * Resolves Tier-1 substrate fill and crisp 1px redox/substrate edge hairline.
 * In dark-field mode, replaces loud cyan/emerald hex fills with deep abyssal slate
 * (#0b131e - #152333) and encodes local redox state via 22-32% alpha hairlines.
 */
export function resolveSubstrateVisualStyle(
  pore: IPoreTelemetry,
  isVent: boolean,
  ctx: IDarkFieldStageContext
): ISubstrateVisualStyle {
  if (ctx.activeLensMode === 'potential' && !isVent) {
    return {
      fillStyle: '#080e18',
      strokeStyle: 'rgba(51, 65, 85, 0.16)',
      lineWidth: 0.7,
      suppressFill: true,
    };
  }

  if (isVent) {
    const darkField = isDarkFieldStaged(ctx);
    return {
      fillStyle: darkField ? '#2a160c' : '#7c2d12',
      strokeStyle: darkField ? 'rgba(249, 115, 22, 0.55)' : '#f97316',
      lineWidth: 1.4,
      suppressFill: false,
    };
  }

  if (pore.isBasalt) {
    return resolveBasaltStyle(pore.coord.z, isDarkFieldStaged(ctx));
  }

  return resolveBenthicPoreStyle(pore, isDarkFieldStaged(ctx));
}

function resolveBasaltStyle(z: number, darkField: boolean): ISubstrateVisualStyle {
  if (darkField) {
    const fill = z > 0 ? '#111c2b' : (z < 0 ? '#070c15' : '#0b131e');
    const stroke = z > 0 ? 'rgba(100, 116, 139, 0.28)' : 'rgba(71, 85, 105, 0.22)';
    return { fillStyle: fill, strokeStyle: stroke, lineWidth: 1.0, suppressFill: false };
  }
  const fill = z > 0 ? '#152333' : (z < 0 ? '#070c16' : '#0d1726');
  const stroke = z > 0 ? 'rgba(100, 116, 139, 0.36)' : 'rgba(51, 65, 85, 0.26)';
  return { fillStyle: fill, strokeStyle: stroke, lineWidth: 1.0, suppressFill: false };
}

function resolveOccupiedHairline(energy: number): string {
  const charge = Math.min(1.0, energy / 100);
  if (charge > 0.6) return 'rgba(16, 185, 129, 0.32)';
  if (charge > 0.3) return 'rgba(56, 189, 248, 0.28)';
  return 'rgba(245, 158, 11, 0.26)';
}

function resolveVacantBenthicStyle(z: number, darkField: boolean): ISubstrateVisualStyle {
  if (z < 0) {
    return { fillStyle: '#080f1c', strokeStyle: 'rgba(56, 189, 248, 0.16)', lineWidth: 0.9, suppressFill: false };
  }
  return {
    fillStyle: darkField ? '#0b131e' : '#101b2b',
    strokeStyle: 'rgba(71, 85, 105, 0.24)',
    lineWidth: 0.9,
    suppressFill: false,
  };
}

function resolveBenthicPoreStyle(pore: IPoreTelemetry, darkField: boolean): ISubstrateVisualStyle {
  if (pore.state === PoreState.CARCASS) {
    return {
      fillStyle: darkField ? '#131d2c' : '#1e293b',
      strokeStyle: darkField ? 'rgba(148, 163, 184, 0.26)' : 'rgba(148, 163, 184, 0.35)',
      lineWidth: 1.0,
      suppressFill: false,
    };
  }

  if (pore.state === PoreState.OCCUPIED) {
    return {
      fillStyle: darkField ? '#0d1624' : '#122030',
      strokeStyle: resolveOccupiedHairline(pore.energy),
      lineWidth: 1.0,
      suppressFill: false,
    };
  }

  return resolveVacantBenthicStyle(pore.coord.z, darkField);
}

/**
 * Resolves aqueous water column cap visibility and mist opacity.
 * Automatically suppresses water caps during active Chronicle Stains or Safari Role Filters,
 * and demotes floating yellow/cyan water caps to subtle translucent mist (alpha <= 0.14).
 */
export function resolveWaterCapVisualStyle(
  pore: IPoreTelemetry,
  ctx: IDarkFieldStageContext
): IWaterCapVisualStyle {
  const suppressForStain = ctx.isChronicleMode && ctx.activeStain !== 'morphology';
  if (suppressForStain || ctx.hasRoleFilter || ctx.isSafariMode) {
    return { visible: false, fillStyle: 'transparent', strokeStyle: 'transparent', alpha: 0 };
  }

  if (pore.hasSpore) {
    return {
      visible: true,
      fillStyle: 'rgba(234, 179, 8, 0.14)',
      strokeStyle: 'rgba(250, 204, 21, 0.22)',
      alpha: 0.14,
    };
  }

  if (pore.state === PoreState.OCCUPIED) {
    return {
      visible: true,
      fillStyle: 'rgba(16, 185, 129, 0.12)',
      strokeStyle: 'rgba(52, 211, 153, 0.20)',
      alpha: 0.12,
    };
  }

  return {
    visible: true,
    fillStyle: 'rgba(14, 116, 144, 0.035)',
    strokeStyle: 'rgba(56, 189, 248, 0.05)',
    alpha: 0.04,
  };
}
