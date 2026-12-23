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
 * True ghost-muting palette: non-focal cells and non-focal connection wireframes
 * drop to 8% neutral cool-grey (#475569), never bright neon cyan/purple cages.
 */
export const SAFARI_GHOST_STYLE: IGhostMuteStyle = {
  opacity: 0.08,
  cellFill: 'rgba(30, 41, 59, 0.28)',
  cellStroke: 'rgba(71, 85, 105, 0.35)',
  hexFill: 'rgba(11, 19, 30, 0.18)',
  hexStroke: 'rgba(71, 85, 105, 0.12)',
  conduitStroke: 'rgba(71, 85, 105, 0.08)',
  conduitLineWidth: 0.7,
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

export function resolveOkabeItoRoleMeta(roleName: string): IRolePaletteEntry {
  const matched = ROLE_PALETTE_RULES.find(rule => rule.keywords.some(kw => roleName.includes(kw)));
  return matched ? matched.entry : DEFAULT_ROLE_ENTRY;
}
