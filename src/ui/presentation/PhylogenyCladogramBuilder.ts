/**
 * PhylogenyCladogramBuilder: Okabe-Ito categorical palette assignment,
 * concise unique clade labeling, innovation badge detection, and multi-level
 * hierarchical LCA cladogram SVG rendering.
 */

import { ICladeSummary } from '../../engine/SimulationTelemetry.js';

export const PHYLO_OKABE_ITO_PALETTE: readonly string[] = [
  '#38bdf8', // Sky Cyan
  '#f59e0b', // Amber Gold
  '#10b981', // Emerald Green
  '#a855f7', // Violet Purple
  '#f43f5e', // Coral Rose
  '#eab308', // Ochre Yellow
  '#14b8a6', // Deep Teal
  '#fb923c', // Warm Orange
];

interface ITaxonShortRule {
  readonly keywords: readonly string[];
  readonly shortName: string;
  readonly badge: string;
}

const TAXON_SHORT_RULES: readonly ITaxonShortRule[] = [
  { keywords: ['SUBSTRATE C', 'CITRATE', 'CIT+'], shortName: 'Cit+', badge: '🧪' },
  { keywords: ['ROSETTE', 'SYNCYT', 'COLONIAL', 'METAZOAN'], shortName: 'Rosette', badge: '🌸' },
  { keywords: ['OSCILLATOR', 'PACEMAKER', 'CLOCK', 'PULSE'], shortName: 'Osc', badge: '⚡' },
  { keywords: ['LATCH', 'BISTABLE', 'MEMORY', 'PAVLOV'], shortName: 'Latch', badge: '⚡' },
  { keywords: ['CHELAT', 'BASALT', 'SIDEROPHORE', 'MINERAL'], shortName: 'Chel+', badge: '🧪' },
  { keywords: ['SPORE', 'DISPERSAL', 'PELAGIC'], shortName: 'Spore', badge: '🌸' },
  { keywords: ['PREDAT', 'LYSIS', 'KLEPTO', 'SCAVENG'], shortName: 'Pred', badge: '⚡' },
  { keywords: ['INVERTER', 'NOT GATE', 'XOR', 'NAND'], shortName: 'Logic', badge: '⚡' },
  { keywords: ['AUTOTROPH', 'PLUME', 'CHEMIOSMOTIC'], shortName: 'Auto', badge: '🧪' },
];

export function assignCladePaletteColor(index: number): string {
  const safeIdx = Math.abs(index) % PHYLO_OKABE_ITO_PALETTE.length;
  return PHYLO_OKABE_ITO_PALETTE[safeIdx];
}

export function extractShortCladeId(cladeId: string): string {
  const trimmed = cladeId.trim();
  const orgMatch = trimmed.match(/^org[-_]?(\d+)/i);
  if (orgMatch) return `org-${orgMatch[1]}`;
  const compact = trimmed.replace(/^(?:clade|lin)[-_]/i, 'c-');
  return compact.length <= 10 ? compact : `${compact.slice(0, 6)}…${compact.slice(-3)}`;
}

export function formatShortCladeLabel(clade: ICladeSummary): string {
  const shortId = extractShortCladeId(clade.cladeId);
  const upper = clade.dominantMotif.toUpperCase();
  const matched = TAXON_SHORT_RULES.find(r => r.keywords.some(kw => upper.includes(kw)));
  if (matched) {
    return `${shortId} · ${matched.shortName}`;
  }
  const firstWord = clade.dominantMotif.split(/\s+/)[0] || 'Taxon';
  const concise = firstWord.length > 9 ? `${firstWord.slice(0, 8)}…` : firstWord;
  return `${shortId} · ${concise}`;
}

export function resolveCladeInnovationBadge(clade: ICladeSummary): string {
  const upper = clade.dominantMotif.toUpperCase();
  const matched = TAXON_SHORT_RULES.find(r => r.keywords.some(kw => upper.includes(kw)));
  if (matched) return matched.badge;
  if (clade.maxGeneration >= 12) return '⚡';
  return '';
}

interface ICladoGroup {
  readonly tierIndex: number;
  readonly splitX: number;
  readonly members: readonly ICladeSummary[];
}

function groupCladesByHierarchy(
  clades: readonly ICladeSummary[],
  maxGen: number,
  rootX: number,
  leafMaxX: number
): readonly ICladoGroup[] {
  const sorted = [...clades].sort((a, b) => a.maxGeneration - b.maxGeneration);
  const groupCount = sorted.length <= 2 ? 1 : (sorted.length <= 5 ? 2 : 3);
  const buckets: ICladeSummary[][] = Array.from({ length: groupCount }, () => []);

  sorted.forEach((clade, idx) => {
    const bucketIdx = Math.min(groupCount - 1, Math.floor((idx * groupCount) / sorted.length));
    buckets[bucketIdx].push(clade);
  });

  const spanX = leafMaxX - rootX;
  return buckets
    .filter(b => b.length > 0)
    .map((members, tierIndex) => {
      const minGen = Math.min(...members.map(m => m.maxGeneration));
      const frac = Math.max(0.22, Math.min(0.62, (minGen / maxGen) * 0.52 + tierIndex * 0.14));
      return {
        tierIndex,
        splitX: rootX + spanX * frac,
        members,
      };
    });
}

function renderCladeLeafSvg(
  clade: ICladeSummary,
  coords: { parentX: number; parentY: number; leafX: number; leafY: number; w: number },
  color: string
): string {
  const { parentX, parentY, leafX, leafY, w } = coords;
  const elbowX = parentX + (leafX - parentX) * 0.42;
  const label = formatShortCladeLabel(clade);
  const badge = resolveCladeInnovationBadge(clade);
  const badgeSvg = badge
    ? `<text x="${(elbowX + leafX) * 0.5}" y="${leafY - 3}" font-size="8" text-anchor="middle">${badge}</text>`
    : '';

  return `
    <g class="phylo-clado-branch" data-clade-id="${clade.cladeId}">
      <path d="M ${parentX.toFixed(1)} ${parentY.toFixed(1)} C ${elbowX.toFixed(1)} ${parentY.toFixed(1)}, ${elbowX.toFixed(1)} ${leafY.toFixed(1)}, ${leafX.toFixed(1)} ${leafY.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" stroke-opacity="0.9" />
      ${badgeSvg}
      <circle cx="${leafX.toFixed(1)}" cy="${leafY.toFixed(1)}" r="3.6" fill="${color}" stroke="#070d18" stroke-width="1" />
      <text x="${(leafX + 7).toFixed(1)}" y="${(leafY + 3).toFixed(1)}" fill="#e2e8f0" font-size="8.8" font-family="monospace">${label}</text>
      <text x="${w - 8}" y="${(leafY + 3).toFixed(1)}" fill="#94a3b8" font-size="8" font-family="monospace" text-anchor="end">n=${clade.population} · G${clade.maxGeneration}</text>
    </g>
  `;
}

/**
 * Builds a true multi-depth hierarchical LCA branching cladogram SVG.
 * Root LCA -> internal founder/radiation split nodes -> derived sub-clades scaled
 * horizontally by origination generation, with concise unique labels and innovation badges.
 */
export function buildHierarchicalCladogramSvg(
  clades: readonly ICladeSummary[],
  colorMap: ReadonlyMap<string, string>
): string {
  const w = 420;
  const h = 156;
  const rootX = 24;
  const rootY = h / 2;
  const leafMaxX = 186;
  const maxGen = Math.max(1, ...clades.map(c => c.maxGeneration));
  const groups = groupCladesByHierarchy(clades, maxGen, rootX, leafMaxX);
  const stepY = (h - 22) / Math.max(1, clades.length);

  const trunkPaths: string[] = [];
  const leafNodes: string[] = [];
  let rowIdx = 0;

  for (const grp of groups) {
    const firstY = 14 + rowIdx * stepY + stepY * 0.42;
    const lastY = 14 + (rowIdx + grp.members.length - 1) * stepY + stepY * 0.42;
    const nodeY = (firstY + lastY) * 0.5;
    const midX = rootX + (grp.splitX - rootX) * 0.5;

    trunkPaths.push(
      `<path d="M ${rootX} ${rootY} C ${midX.toFixed(1)} ${rootY}, ${midX.toFixed(1)} ${nodeY.toFixed(1)}, ${grp.splitX.toFixed(1)} ${nodeY.toFixed(1)}" fill="none" stroke="#475569" stroke-width="1.8" />`,
      `<circle cx="${grp.splitX.toFixed(1)}" cy="${nodeY.toFixed(1)}" r="2.8" fill="#94a3b8" stroke="#070d18" stroke-width="1" />`
    );

    for (const clade of grp.members) {
      const leafY = 14 + rowIdx * stepY + stepY * 0.42;
      const genRatio = Math.max(0.28, clade.maxGeneration / maxGen);
      const leafX = Math.max(grp.splitX + 22, rootX + (leafMaxX - rootX) * genRatio);
      const color = colorMap.get(clade.cladeId) ?? assignCladePaletteColor(rowIdx);
      leafNodes.push(renderCladeLeafSvg(clade, { parentX: grp.splitX, parentY: nodeY, leafX, leafY, w }, color));
      rowIdx++;
    }
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" class="phylo-svg-chart" role="img" aria-label="Hierarchical LCA Branching Cladogram">
      <rect x="0" y="0" width="${w}" height="${h}" fill="#070d18" stroke="#1e293b" stroke-width="1" rx="3" />
      ${trunkPaths.join('')}
      <circle cx="${rootX}" cy="${rootY}" r="4.5" fill="#38bdf8" />
      <text x="${rootX}" y="${rootY + 14}" fill="#64748b" font-size="7.5" text-anchor="middle">LCA</text>
      ${leafNodes.join('')}
    </svg>
  `;
}
