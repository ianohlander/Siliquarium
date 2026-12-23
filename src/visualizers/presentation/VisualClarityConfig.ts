/**
 * VisualClarityConfig: Centralized signal-to-noise defaults and ergonomic
 * visual scaling constants for the 3D seafloor and Chronicle renderers.
 */

export type SyncytiumFilterMode = 'all' | 'selected' | 'off';

export interface IRoleGlyphMetrics {
  readonly cellRadius: number;
  readonly haloRadius: number;
  readonly fontSizePx: number;
  readonly showGlyph: boolean;
  readonly glyphAlpha: number;
}

export interface ISporeRenderSpec {
  readonly radius: number;
  readonly alpha: number;
  readonly coreColor: string;
  readonly rimColor: string;
}

export const VISUAL_CLARITY_DEFAULTS = {
  /** Default conduit/line mode: show only selected colony links to avoid cyan wire-cage clutter. */
  syncytiumFilter: 'selected' as SyncytiumFilterMode,
  /** Default trophic rays toggle: opt-in so dense ecosystems and Chronicle start clear. */
  showTrophicRays: false,
  /** Pelagic spore micro-dot sizing (crisp low-opacity spatial cues without yellow bloom wash). */
  sporeRadiusRatio: 0.11,
  sporeMinRadius: 1.5,
  sporeMaxRadius: 3.8,
  sporeAlpha: 0.42,
  /** Cap aura opacity and radius so dense 1,000+ cell boundaries remain crisp. */
  auraMaxAlpha: 0.22,
  auraRadiusFactor: 1.12,
  /** 3D Spotlight dimming factor for non-focal cells when a specimen is focused. */
  spotlightDimAlpha: 0.22,
  /** Minimum projected pixel radius before role emoji glyphs fade in. */
  roleGlyphMinRadius: 11,
} as const;

/**
 * Computes crisp micro-dot parameters for a pelagic spore at a given projected cell radius.
 */
export function computeSporeRenderSpec(projectedCellRadius: number): ISporeRenderSpec {
  const scaled = projectedCellRadius * VISUAL_CLARITY_DEFAULTS.sporeRadiusRatio;
  const radius = Math.max(
    VISUAL_CLARITY_DEFAULTS.sporeMinRadius,
    Math.min(VISUAL_CLARITY_DEFAULTS.sporeMaxRadius, scaled)
  );
  return {
    radius,
    alpha: VISUAL_CLARITY_DEFAULTS.sporeAlpha,
    coreColor: '#fde68a',
    rimColor: 'rgba(234, 179, 8, 0.35)',
  };
}

/**
 * Computes smoothly zoom-scaled cell and role glyph sizes for Chronicle overlays,
 * preventing fixed giant anchor/forager discs from obliterating the seafloor.
 */
export function computeRoleGlyphMetrics(cameraDistance: number): IRoleGlyphMetrics {
  const safeDist = Math.max(4, cameraDistance);
  const cellRadius = Math.max(4.5, Math.min(24, 16.5 * (20.0 / safeDist)));
  const haloRadius = cellRadius + Math.min(2.5, cellRadius * 0.14);
  const showGlyph = cellRadius >= VISUAL_CLARITY_DEFAULTS.roleGlyphMinRadius;
  const fadeT = Math.max(0, Math.min(1, (cellRadius - 10) / 8));
  const fontSizePx = Math.max(8, Math.round(cellRadius * 0.62));
  return {
    cellRadius,
    haloRadius,
    fontSizePx,
    showGlyph,
    glyphAlpha: showGlyph ? 0.45 + fadeT * 0.42 : 0,
  };
}

/**
 * Computes the effective alpha multiplier for 3D spotlight dimming.
 */
export function computeSpotlightAlphaMultiplier(
  hasActiveFocus: boolean,
  isFocalMember: boolean
): number {
  if (!hasActiveFocus || isFocalMember) {
    return 1.0;
  }
  return VISUAL_CLARITY_DEFAULTS.spotlightDimAlpha;
}
