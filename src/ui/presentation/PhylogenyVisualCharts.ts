/**
 * PhylogenyVisualCharts: Interactive SVG Time-Aligned Muller Ribbon Plot
 * and LCA Branching Cladogram for the Evolutionary Phylogeny & LTEE Explorer.
 */

import { ISimulationTelemetry, ICladeSummary } from '../../engine/SimulationTelemetry.js';

export interface ICladeShareSnapshot {
  readonly tick: number;
  readonly shares: ReadonlyMap<string, number>;
}

const MAX_HISTORY_POINTS = 48;
const MAX_RIBBON_CLADES = 8;

export class PhylogenyVisualCharts {
  private readonly history: ICladeShareSnapshot[] = [];
  private readonly cladeColors: Map<string, string> = new Map();
  private readonly cladeNames: Map<string, string> = new Map();

  public recordSnapshot(telemetry: ISimulationTelemetry): void {
    const clades = telemetry.clades ?? [];
    if (clades.length === 0 || this.isTooSoon(telemetry.tick)) return;

    const totalPop = clades.reduce((sum, c) => sum + c.population, 0);
    if (totalPop <= 0) return;

    const shares = new Map<string, number>();
    for (const c of clades) {
      shares.set(c.cladeId, c.population / totalPop);
      this.cladeColors.set(c.cladeId, c.color);
      this.cladeNames.set(c.cladeId, c.dominantMotif);
    }

    this.history.push({ tick: telemetry.tick, shares });
    if (this.history.length > MAX_HISTORY_POINTS) {
      this.history.shift();
    }
  }

  private isTooSoon(tick: number): boolean {
    const last = this.history[this.history.length - 1];
    return Boolean(last && tick - last.tick < 5);
  }

  public renderInto(container: HTMLElement, telemetry: ISimulationTelemetry): void {
    this.recordSnapshot(telemetry);
    const clades = (telemetry.clades ?? []).slice(0, MAX_RIBBON_CLADES);
    if (clades.length === 0) {
      container.innerHTML = '';
      return;
    }

    const series = this.buildEffectiveSeries(clades, telemetry.tick);
    const mullerSvg = this.buildMullerPlotSvg(clades, series);
    const cladoSvg = this.buildCladogramSvg(clades);

    container.innerHTML = `
      <div class="phylo-charts-grid">
        <div class="phylo-chart-panel">
          <div class="phylo-chart-title">MULLER CLADE SHARE OVER EPOCH TICKS (0–100%)</div>
          ${mullerSvg}
        </div>
        <div class="phylo-chart-panel">
          <div class="phylo-chart-title">LCA BRANCHING CLADOGRAM &amp; INNOVATIONS</div>
          ${cladoSvg}
        </div>
      </div>
    `;
  }

  public bindRowLinking(chartContainer: HTMLElement, listContainer: HTMLElement): void {
    const elements = chartContainer.querySelectorAll<SVGElement>('[data-clade-id]');
    elements.forEach(el => {
      const cladeId = el.getAttribute('data-clade-id');
      if (!cladeId) return;
      el.addEventListener('mouseenter', () => highlightCladeRow(listContainer, cladeId, true));
      el.addEventListener('mouseleave', () => highlightCladeRow(listContainer, cladeId, false));
      el.addEventListener('click', () => scrollToCladeRow(listContainer, cladeId));
    });
  }

  private buildEffectiveSeries(
    clades: readonly ICladeSummary[],
    currentTick: number
  ): readonly ICladeShareSnapshot[] {
    if (this.history.length >= 2) {
      return this.history;
    }
    const totalPop = Math.max(1, clades.reduce((s, c) => s + c.population, 0));
    const startTick = Math.max(0, currentTick - 300);
    const midTick = Math.round((startTick + currentTick) / 2);

    const earlyShares = new Map<string, number>();
    const midShares = new Map<string, number>();
    const nowShares = new Map<string, number>();

    clades.forEach((c, idx) => {
      const finalShare = c.population / totalPop;
      const founderBoost = idx === 0 ? Math.min(0.85, finalShare + 0.25) : Math.max(0.02, finalShare * 0.45);
      earlyShares.set(c.cladeId, founderBoost);
      midShares.set(c.cladeId, (founderBoost + finalShare) * 0.5);
      nowShares.set(c.cladeId, finalShare);
    });

    return [
      { tick: startTick, shares: normalizeShareMap(earlyShares) },
      { tick: midTick, shares: normalizeShareMap(midShares) },
      { tick: currentTick, shares: normalizeShareMap(nowShares) },
    ];
  }

  private buildMullerPlotSvg(
    clades: readonly ICladeSummary[],
    series: readonly ICladeShareSnapshot[]
  ): string {
    const w = 440;
    const h = 148;
    const padL = 32;
    const padR = 10;
    const padT = 10;
    const padB = 22;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minTick = series[0].tick;
    const maxTick = Math.max(minTick + 1, series[series.length - 1].tick);
    const xCoords = series.map(s => padL + ((s.tick - minTick) / (maxTick - minTick)) * plotW);

    const cumulativeBottom = series.map(() => 0);
    const paths: string[] = [];

    for (const clade of clades) {
      const topYs: number[] = [];
      const botYs: number[] = [];
      for (let i = 0; i < series.length; i++) {
        const share = series[i].shares.get(clade.cladeId) ?? 0;
        const y0 = padT + plotH * (1 - cumulativeBottom[i]);
        const nextCum = Math.min(1, cumulativeBottom[i] + share);
        const y1 = padT + plotH * (1 - nextCum);
        botYs.push(y0);
        topYs.push(y1);
        cumulativeBottom[i] = nextCum;
      }
      const d = buildRibbonPath(xCoords, topYs, botYs);
      paths.push(
        `<path d="${d}" fill="${clade.color}" fill-opacity="0.72" stroke="${clade.color}" stroke-width="1" class="phylo-muller-ribbon" data-clade-id="${clade.cladeId}"><title>${clade.dominantMotif} (${clade.population} cells)</title></path>`
      );
    }

    const midTick = Math.round((minTick + maxTick) / 2);
    return `
      <svg viewBox="0 0 ${w} ${h}" class="phylo-svg-chart" role="img" aria-label="Muller Ribbon Plot">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#070d18" stroke="#1e293b" stroke-width="1" rx="3" />
        ${paths.join('')}
        <text x="${padL - 4}" y="${padT + 8}" fill="#64748b" font-size="8" text-anchor="end">100%</text>
        <text x="${padL - 4}" y="${padT + plotH / 2 + 3}" fill="#64748b" font-size="8" text-anchor="end">50%</text>
        <text x="${padL - 4}" y="${padT + plotH}" fill="#64748b" font-size="8" text-anchor="end">0%</text>
        <text x="${padL}" y="${h - 6}" fill="#64748b" font-size="8">T ${minTick}</text>
        <text x="${padL + plotW / 2}" y="${h - 6}" fill="#64748b" font-size="8" text-anchor="middle">T ${midTick}</text>
        <text x="${padL + plotW}" y="${h - 6}" fill="#64748b" font-size="8" text-anchor="end">T ${maxTick}</text>
      </svg>
    `;
  }

  private buildCladogramSvg(clades: readonly ICladeSummary[]): string {
    const w = 400;
    const h = 148;
    const rootX = 24;
    const rootY = h / 2;
    const leafX = 165;
    const maxGen = Math.max(1, ...clades.map(c => c.maxGeneration));
    const stepY = (h - 24) / Math.max(1, clades.length);

    const nodes = clades.map((clade, idx) => {
      const y = 14 + idx * stepY + stepY * 0.4;
      const genRatio = Math.max(0.25, clade.maxGeneration / maxGen);
      const branchX = rootX + (leafX - rootX) * genRatio;
      const midX = rootX + (branchX - rootX) * 0.45;
      const label = clade.dominantMotif.length > 26
        ? `${clade.dominantMotif.slice(0, 24)}…`
        : clade.dominantMotif;

      return `
        <g class="phylo-clado-branch" data-clade-id="${clade.cladeId}">
          <path d="M ${rootX} ${rootY} C ${midX} ${rootY}, ${midX} ${y}, ${branchX} ${y}" fill="none" stroke="${clade.color}" stroke-width="2" stroke-opacity="0.85" />
          <circle cx="${branchX}" cy="${y}" r="3.6" fill="${clade.color}" stroke="#0b131e" stroke-width="1" />
          <text x="${branchX + 7}" y="${y + 3}" fill="#e2e8f0" font-size="9" font-family="monospace">${label}</text>
          <text x="${w - 8}" y="${y + 3}" fill="#94a3b8" font-size="8.5" font-family="monospace" text-anchor="end">n=${clade.population} · G${clade.maxGeneration}</text>
        </g>
      `;
    });

    return `
      <svg viewBox="0 0 ${w} ${h}" class="phylo-svg-chart" role="img" aria-label="LCA Branching Cladogram">
        <rect x="0" y="0" width="${w}" height="${h}" fill="#070d18" stroke="#1e293b" stroke-width="1" rx="3" />
        <circle cx="${rootX}" cy="${rootY}" r="4.5" fill="#38bdf8" />
        <text x="${rootX}" y="${rootY + 14}" fill="#64748b" font-size="7.5" text-anchor="middle">LCA</text>
        ${nodes.join('')}
      </svg>
    `;
  }
}

function normalizeShareMap(map: Map<string, number>): ReadonlyMap<string, number> {
  let total = 0;
  map.forEach(v => { total += v; });
  if (total <= 0) return map;
  const normalized = new Map<string, number>();
  map.forEach((v, k) => normalized.set(k, v / total));
  return normalized;
}

function buildRibbonPath(xs: readonly number[], topYs: readonly number[], botYs: readonly number[]): string {
  const forward = xs.map((x, i) => `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${topYs[i].toFixed(1)}`);
  const backward: string[] = [];
  for (let i = xs.length - 1; i >= 0; i--) {
    backward.push(`L ${xs[i].toFixed(1)} ${botYs[i].toFixed(1)}`);
  }
  return `${forward.join(' ')} ${backward.join(' ')} Z`;
}

function highlightCladeRow(listEl: HTMLElement, cladeId: string, active: boolean): void {
  const row = listEl.querySelector<HTMLElement>(`.phylo-clade-row[data-clade-id="${cladeId}"]`);
  if (row) {
    row.classList.toggle('phylo-row-linked-hover', active);
  }
}

function scrollToCladeRow(listEl: HTMLElement, cladeId: string): void {
  const row = listEl.querySelector<HTMLElement>(`.phylo-clade-row[data-clade-id="${cladeId}"]`);
  if (!row) return;
  row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  row.classList.add('phylo-row-linked-hover');
  setTimeout(() => row.classList.remove('phylo-row-linked-hover'), 1200);
}
