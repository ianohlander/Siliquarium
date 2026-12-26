/**
 * PhylogenyVisualCharts: Interactive SVG Full-Run Time-Aligned Muller Ribbon Plot
 * (with Linear | Sqrt | Log10 scale toggle) and Multi-Level Hierarchical LCA Cladogram.
 */

import { ISimulationTelemetry, ICladeSummary } from '../../engine/SimulationTelemetry.js';
import {
  assignCladePaletteColor,
  buildHierarchicalCladogramSvg,
  formatShortCladeLabel,
} from './PhylogenyCladogramBuilder.js';
import {
  MullerScaleMode,
  ICladeShareSnapshot,
  IMullerRibbonClade,
  scaleCladeShares,
  selectMullerRibbonClades,
  buildOriginFounderSnapshot,
  buildBackfilledSeries,
  buildRibbonPath,
} from './MullerRibbonGeometry.js';

export type { MullerScaleMode, ICladeShareSnapshot };

const MAX_HISTORY_POINTS = 120;
const MAX_RIBBON_CLADES = 12;

export class PhylogenyVisualCharts {
  private readonly history: ICladeShareSnapshot[] = [];
  private readonly cladeColors: Map<string, string> = new Map();
  private readonly cladeMeta: Map<string, { readonly label: string; readonly motif: string }> = new Map();
  private nextColorIdx: number = 0;
  private mullerScale: MullerScaleMode = 'sqrt';
  private lastTelemetry: ISimulationTelemetry | null = null;
  private lastListContainer: HTMLElement | null = null;

  public getMullerScale(): MullerScaleMode {
    return this.mullerScale;
  }

  public setMullerScale(mode: MullerScaleMode): void {
    this.mullerScale = mode;
  }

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
      this.cladeMeta.set(c.cladeId, {
        label: formatShortCladeLabel(c),
        motif: c.dominantMotif,
      });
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

  private downsamplePreservingOrigin(): void {
    // Min-gap interior pruning preserves uniform temporal coverage from T=0 to currentTick
    // without exponential erosion of early clade oscillations on 60+ minute runs.
    while (this.history.length > MAX_HISTORY_POINTS) {
      let dropIdx = 1;
      let minSpan = Infinity;
      for (let i = 1; i < this.history.length - 1; i++) {
        const span = this.history[i + 1].tick - this.history[i - 1].tick;
        if (span < minSpan) {
          minSpan = span;
          dropIdx = i;
        }
      }
      this.history.splice(dropIdx, 1);
    }
  }

  public renderInto(container: HTMLElement, telemetry: ISimulationTelemetry): void {
    this.lastTelemetry = telemetry;
    this.recordSnapshot(telemetry);
    const clades = (telemetry.clades ?? []).slice(0, MAX_RIBBON_CLADES);
    if (clades.length === 0) {
      container.innerHTML = '';
      return;
    }

    clades.forEach(c => this.getCladeColor(c.cladeId));
    const series = this.buildEffectiveSeries(clades, telemetry.tick);
    const ribbonClades = selectMullerRibbonClades(clades, series, this.cladeMeta, MAX_RIBBON_CLADES);
    const mullerSvg = this.buildMullerPlotSvg(ribbonClades, series);
    const cladoSvg = buildHierarchicalCladogramSvg(clades, this.cladeColors);

    const scaleBtns = (['linear', 'sqrt', 'log10'] as const).map(mode => {
      const label = mode === 'linear' ? 'Linear' : (mode === 'sqrt' ? 'Sqrt' : 'Log10');
      const active = this.mullerScale === mode ? 'active' : '';
      return `<button type="button" class="phylo-scale-btn ${active}" data-muller-scale="${mode}">${label}</button>`;
    }).join('');

    container.innerHTML = `
      <div class="phylo-charts-grid">
        <div class="phylo-chart-panel">
          <div class="phylo-chart-header-row">
            <div class="phylo-chart-title">MULLER CLADE SHARE OVER EPOCH TICKS (0–100%)</div>
            <div class="phylo-scale-toggle" role="group" aria-label="Muller Plot Scale">${scaleBtns}</div>
          </div>
          ${mullerSvg}
        </div>
        <div class="phylo-chart-panel">
          <div class="phylo-chart-title">HIERARCHICAL LCA CLADOGRAM &amp; INNOVATIONS</div>
          ${cladoSvg}
        </div>
      </div>
    `;

    this.bindScaleToggle(container);
  }

  private bindScaleToggle(container: HTMLElement): void {
    const btns = container.querySelectorAll<HTMLButtonElement>('.phylo-scale-btn');
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-muller-scale') as MullerScaleMode | null;
        if (!mode || mode === this.mullerScale || !this.lastTelemetry) return;
        this.mullerScale = mode;
        this.renderInto(container, this.lastTelemetry);
        if (this.lastListContainer) {
          this.bindRowLinking(container, this.lastListContainer);
        }
      });
    });
  }

  public bindRowLinking(chartContainer: HTMLElement, listContainer: HTMLElement): void {
    this.lastListContainer = listContainer;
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
    clades: readonly IMullerRibbonClade[],
    series: readonly ICladeShareSnapshot[]
  ): string {
    const w = 560;
    const h = 176;
    const padL = 34;
    const padR = 12;
    const padT = 10;
    const padB = 22;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const minTick = series[0].tick;
    const maxTick = Math.max(minTick + 1, series[series.length - 1].tick);
    const xCoords = series.map(s => padL + ((s.tick - minTick) / (maxTick - minTick)) * plotW);
    const scaledSeries = series.map(s => scaleCladeShares(s.shares, clades, this.mullerScale));
    const cumulativeBottom = series.map(() => 0);

    const paths = clades.map(clade => {
      const color = this.getCladeColor(clade.cladeId);
      const topYs: number[] = [];
      const botYs: number[] = [];
      for (let i = 0; i < series.length; i++) {
        const share = scaledSeries[i].get(clade.cladeId) ?? 0;
        const y0 = padT + plotH * (1 - cumulativeBottom[i]);
        const nextCum = Math.min(1, cumulativeBottom[i] + share);
        const y1 = padT + plotH * (1 - nextCum);
        botYs.push(y0);
        topYs.push(y1);
        cumulativeBottom[i] = nextCum;
      }
      const d = buildRibbonPath(xCoords, topYs, botYs);
      const popNote = clade.population > 0 ? `${clade.population} cells` : 'extinct';
      return `<path d="${d}" fill="${color}" fill-opacity="0.80" stroke="${color}" stroke-width="1" class="phylo-muller-ribbon" data-clade-id="${clade.cladeId}"><title>${clade.label} — ${clade.motif} (${popNote})</title></path>`;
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

function highlightCladeRow(listEl: HTMLElement, cladeId: string, active: boolean): void {
  const row = listEl.querySelector<HTMLElement>(`.phylo-clade-row[data-clade-id="${cladeId}"]`);
  if (row) row.classList.toggle('phylo-row-linked-hover', active);
}

function scrollToCladeRow(listEl: HTMLElement, cladeId: string): void {
  const row = listEl.querySelector<HTMLElement>(`.phylo-clade-row[data-clade-id="${cladeId}"]`);
  if (!row) return;
  row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  row.classList.add('phylo-row-linked-hover');
  setTimeout(() => row.classList.remove('phylo-row-linked-hover'), 1200);
}
