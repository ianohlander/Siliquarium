/**
 * PhylogenyVisualCharts: Interactive SVG Full-Run Time-Aligned Muller Ribbon Plot
 * and Multi-Level Hierarchical LCA Cladogram for the Evolutionary Phylogeny Explorer.
 */

import { ISimulationTelemetry, ICladeSummary } from '../../engine/SimulationTelemetry.js';
import {
  assignCladePaletteColor,
  buildHierarchicalCladogramSvg,
  formatShortCladeLabel,
} from './PhylogenyCladogramBuilder.js';

export interface ICladeShareSnapshot {
  readonly tick: number;
  readonly shares: ReadonlyMap<string, number>;
}

const MAX_HISTORY_POINTS = 72;
const MAX_RIBBON_CLADES = 8;

export class PhylogenyVisualCharts {
  private readonly history: ICladeShareSnapshot[] = [];
  private readonly cladeColors: Map<string, string> = new Map();
  private nextColorIdx: number = 0;

  public getCladeColor(cladeId: string): string {
    const existing = this.cladeColors.get(cladeId);
    if (existing) return existing;
    const assigned = assignCladePaletteColor(this.nextColorIdx++);
    this.cladeColors.set(cladeId, assigned);
    return assigned;
  }

  public recordSnapshot(telemetry: ISimulationTelemetry): void {
    const clades = telemetry.clades ?? [];
    if (clades.length === 0 || this.isTooSoon(telemetry.tick)) return;

    const totalPop = clades.reduce((sum, c) => sum + c.population, 0);
    if (totalPop <= 0) return;

    const shares = new Map<string, number>();
    for (const c of clades) {
      shares.set(c.cladeId, c.population / totalPop);
      this.getCladeColor(c.cladeId);
    }

    this.history.push({ tick: telemetry.tick, shares });
    if (this.history.length > MAX_HISTORY_POINTS) {
      this.downsamplePreservingOrigin();
    }
  }

  private isTooSoon(tick: number): boolean {
    const last = this.history[this.history.length - 1];
    if (!last) return false;
    const minStep = tick > 600 ? 15 : 5;
    return tick - last.tick < minStep;
  }

  /**
   * Thins intermediate snapshots while strictly preserving index 0 (earliest tick)
   * and the latest snapshot so the Muller plot always spans the entire run from Tick 0.
   */
  private downsamplePreservingOrigin(): void {
    const kept: ICladeShareSnapshot[] = [this.history[0]];
    for (let i = 1; i < this.history.length - 1; i++) {
      if (i % 2 === 0) {
        kept.push(this.history[i]);
      }
    }
    kept.push(this.history[this.history.length - 1]);
    this.history.length = 0;
    this.history.push(...kept);
  }

  public renderInto(container: HTMLElement, telemetry: ISimulationTelemetry): void {
    this.recordSnapshot(telemetry);
    const clades = (telemetry.clades ?? []).slice(0, MAX_RIBBON_CLADES);
    if (clades.length === 0) {
      container.innerHTML = '';
      return;
    }

    clades.forEach(c => this.getCladeColor(c.cladeId));
    const series = this.buildEffectiveSeries(clades, telemetry.tick);
    const mullerSvg = this.buildMullerPlotSvg(clades, series);
    const cladoSvg = buildHierarchicalCladogramSvg(clades, this.cladeColors);

    container.innerHTML = `
      <div class="phylo-charts-grid">
        <div class="phylo-chart-panel">
          <div class="phylo-chart-title">MULLER CLADE SHARE OVER EPOCH TICKS (0–100%)</div>
          ${mullerSvg}
        </div>
        <div class="phylo-chart-panel">
          <div class="phylo-chart-title">HIERARCHICAL LCA CLADOGRAM &amp; INNOVATIONS</div>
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
      if (this.history[0].tick > 20) {
        return [buildOriginFounderSnapshot(clades), ...this.history];
      }
      return this.history;
    }
    return buildBackfilledSeries(clades, currentTick);
  }

  private buildMullerPlotSvg(
    clades: readonly ICladeSummary[],
    series: readonly ICladeShareSnapshot[]
  ): string {
    const w = 440;
    const h = 156;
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

    const paths = clades.map(clade => {
      const color = this.getCladeColor(clade.cladeId);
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
      const shortLbl = formatShortCladeLabel(clade);
      return `<path d="${d}" fill="${color}" fill-opacity="0.78" stroke="${color}" stroke-width="1" class="phylo-muller-ribbon" data-clade-id="${clade.cladeId}"><title>${shortLbl} — ${clade.dominantMotif} (${clade.population} cells)</title></path>`;
    });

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
}

function buildOriginFounderSnapshot(clades: readonly ICladeSummary[]): ICladeShareSnapshot {
  const shares = new Map<string, number>();
  const founder = [...clades].sort((a, b) => a.maxGeneration - b.maxGeneration)[0];
  clades.forEach(c => {
    shares.set(c.cladeId, c.cladeId === founder.cladeId ? 0.88 : 0.02);
  });
  return { tick: 0, shares: normalizeShareMap(shares) };
}

function buildBackfilledSeries(
  clades: readonly ICladeSummary[],
  currentTick: number
): readonly ICladeShareSnapshot[] {
  const totalPop = Math.max(1, clades.reduce((s, c) => s + c.population, 0));
  const midTick = Math.round(currentTick * 0.5);
  const origin = buildOriginFounderSnapshot(clades);
  const midShares = new Map<string, number>();
  const nowShares = new Map<string, number>();

  clades.forEach(c => {
    const startShare = origin.shares.get(c.cladeId) ?? 0.05;
    const finalShare = c.population / totalPop;
    midShares.set(c.cladeId, (startShare + finalShare) * 0.5);
    nowShares.set(c.cladeId, finalShare);
  });

  return [
    origin,
    { tick: midTick, shares: normalizeShareMap(midShares) },
    { tick: Math.max(1, currentTick), shares: normalizeShareMap(nowShares) },
  ];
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
