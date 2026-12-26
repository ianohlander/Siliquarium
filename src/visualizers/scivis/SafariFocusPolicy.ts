/**
 * SafariFocusPolicy: Okabe-Ito color-blind-safe categorical role hues
 * and true ghost-muting visual parameters for Safari specimen isolation.
 */

export interface IRolePaletteEntry {
  readonly color: string;
  readonly glyph: string;
  readonly fill: string;
}

export interface IGhostMuteStyle {
  readonly opacity: number;
  readonly cellFill: string;
  readonly cellStroke: string;
  readonly hexFill: string;
  readonly hexStroke: string;
  readonly conduitStroke: string;
  readonly conduitLineWidth: number;
}

/**
 * Semi-transparent anatomical ghost envelope: non-focal sibling cells and wireframes
 * sit at 14% neutral cool-slate silhouette so isolated roles stay visually anchored
 * inside the parent rosette organism's anatomy rather than floating in a black void.
 */
export const SAFARI_GHOST_STYLE: IGhostMuteStyle = {
  opacity: 0.14,
  cellFill: 'rgba(30, 41, 59, 0.36)',
  cellStroke: 'rgba(100, 116, 139, 0.44)',
  hexFill: 'rgba(15, 23, 42, 0.24)',
  hexStroke: 'rgba(100, 116, 139, 0.16)',
  conduitStroke: 'rgba(100, 116, 139, 0.14)',
  conduitLineWidth: 0.8,
};

interface IRolePaletteRule {
  readonly keywords: readonly string[];
  readonly entry: IRolePaletteEntry;
}

const DEFAULT_ROLE_ENTRY: IRolePaletteEntry = {
  color: '#10b981',
  glyph: '💎',
  fill: 'rgba(16, 185, 129, 0.24)',
};

/**
 * Okabe-Ito-inspired categorical role palette for differentiated multicellular tissues:
 * - Trophocyte:           #f59e0b (Amber Gold)
 * - Somatic Shield:       #38bdf8 (Cobalt Sky)
 * - Pacemaker:            #ec4899 (Magenta Rose)
 * - Basalt Anchor:        #3b82f6 (Royal Blue)
 * - Metabolic Co-Catalyst:#10b981 (Emerald Green)
 */
const ROLE_PALETTE_RULES: readonly IRolePaletteRule[] = [
  { keywords: ['Trophocyte', 'Forager'], entry: { color: '#f59e0b', glyph: '🌾', fill: 'rgba(245, 158, 11, 0.26)' } },
  { keywords: ['Somatic Shield'], entry: { color: '#38bdf8', glyph: '🛡️', fill: 'rgba(56, 189, 248, 0.26)' } },
  { keywords: ['Pacemaker'], entry: { color: '#ec4899', glyph: '⚡', fill: 'rgba(236, 72, 153, 0.26)' } },
  { keywords: ['Basalt Anchor', 'Anchor'], entry: { color: '#3b82f6', glyph: '⚓', fill: 'rgba(59, 130, 246, 0.26)' } },
  { keywords: ['Metabolic', 'Catalyst', 'Synth'], entry: { color: '#10b981', glyph: '⚗️', fill: 'rgba(16, 185, 129, 0.26)' } },
];

import { IVector3 } from '../OrbitCamera.js';

export function resolveOkabeItoRoleMeta(roleName: string): IRolePaletteEntry {
  const matched = ROLE_PALETTE_RULES.find(rule => rule.keywords.some(kw => roleName.includes(kw)));
  return matched ? matched.entry : DEFAULT_ROLE_ENTRY;
}

/**
 * Shifts the camera look-at target slightly right along the view's right vector so
 * the focused Safari specimen centers cleanly inside the unobstructed left 50% viewport.
 */
export function computeRightSidebarCameraTarget(
  focalWorldPos: IVector3,
  distance: number,
  cameraAzimuth: number
): IVector3 {
  const rightX = Math.cos(cameraAzimuth);
  const rightZ = -Math.sin(cameraAzimuth);
  const shiftMag = distance * 0.14;
  return {
    x: focalWorldPos.x + rightX * shiftMag,
    y: focalWorldPos.y,
    z: focalWorldPos.z + rightZ * shiftMag,
  };
}
