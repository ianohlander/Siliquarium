/**
 * PhylogenyCladogramBuilder: Okabe-Ito categorical palette assignment,
 * deterministic alphanumeric clade codes (zero negative hashes), full short
 * taxon + trait badges, and multi-level hierarchical LCA cladogram SVG with
 * internal branch evolutionary innovation callout pills.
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

interface ITaxonTraitRule {
  readonly keywords: readonly string[];
  readonly shortTaxon: string;
  readonly traitBadge: string;
  readonly innovationPill: string;
}

const TAXON_TRAIT_RULES: readonly ITaxonTraitRule[] = [
  { keywords: ['SUBSTRATE C', 'CITRATE', 'CIT+'], shortTaxon: 'Citrate Synth', traitBadge: '[Cit+]', innovationPill: '🧪 Cit+' },
  { keywords: ['ROSETTE', 'SYNCYT', 'COLONIAL', 'METAZOAN'], shortTaxon: 'Rosette Colony', traitBadge: '[Multi]', innovationPill: '🌸 Rosette' },
  { keywords: ['CONDUCTOR', 'LOVLEY', 'NANOWIRE', 'WIRE'], shortTaxon: "Lovley's Conductor", traitBadge: '[4-Gate]', innovationPill: '⚡ +PMF' },
  { keywords: ['OHNO', 'DUPL', 'PARALOG'], shortTaxon: "Ohno's Duplicated", traitBadge: '[+2x]', innovationPill: '🧬 +2x' },
  { keywords: ['LENSKI', 'POTENTIAT', 'LTEE'], shortTaxon: "Lenski's Cit+", traitBadge: '[LTEE]', innovationPill: '🧪 Cit+' },
  { keywords: ['OSCILLATOR', 'PACEMAKER', 'CLOCK', 'PULSE'], shortTaxon: 'Pacemaker Osc', traitBadge: '[Osc]', innovationPill: '⚡ +Osc' },
  { keywords: ['LATCH', 'BISTABLE', 'MEMORY', 'PAVLOV'], shortTaxon: 'Bistable Latch', traitBadge: '[Mem]', innovationPill: '⚡ +Mem' },
  { keywords: ['CHELAT', 'BASALT', 'SIDEROPHORE', 'MINERAL'], shortTaxon: 'Basalt Chelator', traitBadge: '[Chel+]', innovationPill: '🧪 Chel+' },
  { keywords: ['SPORE', 'DISPERSAL', 'PELAGIC'], shortTaxon: 'Pelagic Spore', traitBadge: '[Spore]', innovationPill: '🌸 Spore' },
  { keywords: ['PREDAT', 'LYSIS', 'KLEPTO', 'SCAVENG'], shortTaxon: 'Catabolic Siphon', traitBadge: '[Pred]', innovationPill: '⚡ Siphon' },
  { keywords: ['INVERTER', 'NOT GATE', 'XOR', 'NAND'], shortTaxon: 'Boolean Logic', traitBadge: '[Logic]', innovationPill: '⚡ +Logic' },
  { keywords: ['AUTOTROPH', 'PLUME', 'CHEMIOSMOTIC'], shortTaxon: 'Plume Autotroph', traitBadge: '[PMF]', innovationPill: '⚡ +PMF' },
];

export function assignCladePaletteColor(index: number): string {
  const safeIdx = Math.abs(index) % PHYLO_OKABE_ITO_PALETTE.length;
  return PHYLO_OKABE_ITO_PALETTE[safeIdx];
}

function hashToAlnumCode(raw: string): string {
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const code = (h >>> 0).toString(36).toUpperCase().slice(0, 4).padStart(4, '0');
  return `CL-${code}`;
}

/**
 * Produces clean deterministic alphanumeric clade codes (e.g. "org-41" or "CL-2F9A · G24"),
 * eliminating ugly negative hash IDs like "clade--12155-g24" with zero double hyphens.
 */
export function extractShortCladeId(cladeId: string, maxGen?: number): string {
  const trimmed = cladeId.trim();
  const orgMatch = trimmed.match(/^org[-_]?(\d+)/i);
  if (orgMatch) return `org-${orgMatch[1]}`;

  const genMatch = trimmed.match(/g(\d+)$/i);
  const genNum = maxGen ?? (genMatch ? parseInt(genMatch[1], 10) : undefined);
  const code = hashToAlnumCode(trimmed);
  return genNum !== undefined ? `${code} · G${genNum}` : code;
}

export function formatShortCladeLabel(clade: ICladeSummary): string {
  const shortId = extractShortCladeId(clade.cladeId);
  const upper = clade.dominantMotif.toUpperCase();
  const matched = TAXON_TRAIT_RULES.find(r => r.keywords.some(kw => upper.includes(kw)));
  if (matched) {
    return `${shortId} · ${matched.shortTaxon} ${matched.traitBadge}`;
  }
  const words = clade.dominantMotif.trim().split(/\s+/).slice(0, 2).join(' ');
  const concise = words.length > 20 ? `${words.slice(0, 19)}…` : (words || 'Taxon');
  return `${shortId} · ${concise}`;
}

export function resolveCladeInnovationBadge(clade: ICladeSummary): string {
  const upper = clade.dominantMotif.toUpperCase();
  const matched = TAXON_TRAIT_RULES.find(r => r.keywords.some(kw => upper.includes(kw)));
  if (matched) return matched.innovationPill;
  if (clade.maxGeneration >= 12) return '⚡ +PMF';
  return '⚡ +Gate';
}

interface ICladoGroup {
  readonly tierIndex: number;
  readonly splitX: number;
  readonly members: readonly ICladeSummary[];
  readonly innovationPill: string;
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
  const fallbackPills = ['⚡ +PMF', '🌸 Rosette', '🧪 Cit+'];
  return buckets
    .filter(b => b.length > 0)
    .map((members, tierIndex) => {
      const minGen = Math.min(...members.map(m => m.maxGeneration));
      const frac = Math.max(0.24, Math.min(0.62, (minGen / maxGen) * 0.48 + tierIndex * 0.14));
      const lead = members[0];
      return {
        tierIndex,
        splitX: rootX + spanX * frac,
        members,
        innovationPill: lead ? resolveCladeInnovationBadge(lead) : fallbackPills[tierIndex % fallbackPills.length],
      };
    });
}

function renderInternalInnovationPill(x: number, y: number, pillText: string): string {
  const pillW = Math.max(46, pillText.length * 5.6 + 10);
  const px = x - pillW * 0.5;
  const py = Math.max(3, y - 26);
  return `
    <g class="phylo-innovation-pill">
      <rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pillW.toFixed(1)}" height="13" rx="6" fill="rgba(15, 23, 42, 0.94)" stroke="#38bdf8" stroke-width="0.9" />
      <text x="${x.toFixed(1)}" y="${(py + 9.2).toFixed(1)}" fill="#e0f2fe" font-size="7.2" font-family="monospace" text-anchor="middle">${pillText}</text>
    </g>
  `;
}

function renderCladeLeafSvg(
  clade: ICladeSummary,
  coords: { parentX: number; parentY: number; leafX: number; leafY: number; w: number },
  color: string
): string {
  const { parentX, parentY, leafX, leafY, w } = coords;
  const elbowX = parentX + (leafX - parentX) * 0.44;
  const label = formatShortCladeLabel(clade);

  return `
    <g class="phylo-clado-branch" data-clade-id="${clade.cladeId}">
      <path d="M ${parentX.toFixed(1)} ${parentY.toFixed(1)} C ${elbowX.toFixed(1)} ${parentY.toFixed(1)}, ${elbowX.toFixed(1)} ${leafY.toFixed(1)}, ${leafX.toFixed(1)} ${leafY.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2.1" stroke-opacity="0.92" />
      <circle cx="${leafX.toFixed(1)}" cy="${leafY.toFixed(1)}" r="3.8" fill="${color}" stroke="#070d18" stroke-width="1" />
      <text x="${(leafX + 8).toFixed(1)}" y="${(leafY + 3).toFixed(1)}" fill="#e2e8f0" font-size="9.4" font-family="monospace">${label}</text>
      <text x="${w - 8}" y="${(leafY + 3).toFixed(1)}" fill="#94a3b8" font-size="8.4" font-family="monospace" text-anchor="end">n=${clade.population} · G${clade.maxGeneration}</text>
    </g>
  `;
}

/**
 * Builds a multi-depth hierarchical LCA branching cladogram SVG with clean
 * alphanumeric clade codes, full short taxa + trait badges, and internal branch
 * evolutionary innovation callout pills.
 */
export function buildHierarchicalCladogramSvg(
  clades: readonly ICladeSummary[],
  colorMap: ReadonlyMap<string, string>
): string {
  const w = 560;
  const h = 176;
  const rootX = 28;
  const rootY = h / 2;
  const leafMaxX = 224;
  const maxGen = Math.max(1, ...clades.map(c => c.maxGeneration));
  const groups = groupCladesByHierarchy(clades, maxGen, rootX, leafMaxX);
  const stepY = (h - 24) / Math.max(1, clades.length);

  const trunkPaths: string[] = [];
  const leafNodes: string[] = [];
  let rowIdx = 0;

  for (const grp of groups) {
    const firstY = 16 + rowIdx * stepY + stepY * 0.42;
    const lastY = 16 + (rowIdx + grp.members.length - 1) * stepY + stepY * 0.42;
    const nodeY = (firstY + lastY) * 0.5;
    const midX = rootX + (grp.splitX - rootX) * 0.5;

    trunkPaths.push(
      `<path d="M ${rootX} ${rootY} C ${midX.toFixed(1)} ${rootY}, ${midX.toFixed(1)} ${nodeY.toFixed(1)}, ${grp.splitX.toFixed(1)} ${nodeY.toFixed(1)}" fill="none" stroke="#475569" stroke-width="1.9" />`,
      `<circle cx="${grp.splitX.toFixed(1)}" cy="${nodeY.toFixed(1)}" r="3.2" fill="#38bdf8" stroke="#070d18" stroke-width="1" />`,
      renderInternalInnovationPill(grp.splitX, nodeY, grp.innovationPill)
    );

    for (const clade of grp.members) {
      const leafY = 16 + rowIdx * stepY + stepY * 0.42;
      const genRatio = Math.max(0.30, clade.maxGeneration / maxGen);
      const leafX = Math.max(grp.splitX + 26, rootX + (leafMaxX - rootX) * genRatio);
      const color = colorMap.get(clade.cladeId) ?? assignCladePaletteColor(rowIdx);
      leafNodes.push(renderCladeLeafSvg(clade, { parentX: grp.splitX, parentY: nodeY, leafX, leafY, w }, color));
      rowIdx++;
    }
  }

  return `
    <svg viewBox="0 0 ${w} ${h}" class="phylo-svg-chart" role="img" aria-label="Hierarchical LCA Branching Cladogram">
      <rect x="0" y="0" width="${w}" height="${h}" fill="#070d18" stroke="#1e293b" stroke-width="1" rx="3" />
      ${trunkPaths.join('')}
      <circle cx="${rootX}" cy="${rootY}" r="4.8" fill="#38bdf8" />
      <text x="${rootX}" y="${rootY + 15}" fill="#64748b" font-size="8" text-anchor="middle">LCA</text>
      ${leafNodes.join('')}
    </svg>
  `;
}
