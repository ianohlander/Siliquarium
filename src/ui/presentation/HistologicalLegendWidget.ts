/**
 * HistologicalLegendWidget: Compact, non-obstructive 1-line scientific legend pill
 * that dynamically reflects the active histological stain (including a calibrated
 * 0 mV - 50 mV - 100 mV gradient bar for Battery PMF).
 */

import { HistologicalStain } from '../../engine/kinematics/ColonyKinematicsRecorder.js';
import { getStainLegendSpec, IStainLegendSpec } from '../../visualizers/presentation/StainPaletteRegistry.js';
import { IBatteryPercentileBounds } from '../../visualizers/scivis/DynamicStainScaler.js';

export class HistologicalLegendWidget {
  private readonly el: HTMLElement;
  private activeStain: HistologicalStain = 'morphology';
  private potentialLensActive: boolean = false;
  private visible: boolean = false;
  private batteryBounds?: IBatteryPercentileBounds;

  constructor(parent: HTMLElement = document.body) {
    const existing = document.getElementById('histological-legend-widget');
    if (existing) {
      this.el = existing;
    } else {
      this.el = document.createElement('div');
      this.el.id = 'histological-legend-widget';
      this.el.className = 'histological-legend-pill hidden';
      this.el.setAttribute('role', 'status');
      this.el.setAttribute('aria-live', 'polite');
      parent.appendChild(this.el);
    }
    this.render();
  }

  public setStain(stain: HistologicalStain): void {
    this.activeStain = stain;
    this.potentialLensActive = false;
    this.render();
  }

  public setPotentialLensMode(active: boolean): void {
    if (this.potentialLensActive === active) return;
    this.potentialLensActive = active;
    this.render();
  }

  public setBatteryBounds(bounds: IBatteryPercentileBounds): void {
    const prev = this.batteryBounds;
    if (prev && prev.p5 === bounds.p5 && prev.p50 === bounds.p50 && prev.p95 === bounds.p95) {
      return;
    }
    this.batteryBounds = bounds;
    if (this.activeStain === 'battery') {
      this.render();
    }
  }

  public setVisible(isVisible: boolean): void {
    this.visible = isVisible;
    this.el.classList.toggle('hidden', !isVisible);
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public getActiveStain(): HistologicalStain {
    return this.activeStain;
  }

  private render(): void {
    if (this.potentialLensActive) {
      const lowGrad = 'linear-gradient(90deg, #6366f1 0%, #14b8a6 100%)';
      const highGrad = 'linear-gradient(90deg, #14b8a6 0%, #facc15 100%)';
      this.el.innerHTML = `
        <span class="hist-legend-title">Potential (PMF)</span>
        <span class="hist-legend-sep">|</span>
        <span class="hist-legend-gradient-wrap">
          <span class="hist-legend-stop">+0 mV</span>
          <span class="hist-legend-bar hist-legend-bar-half" style="background:${lowGrad};"></span>
          <span class="hist-legend-stop">+60 mV</span>
          <span class="hist-legend-bar hist-legend-bar-half" style="background:${highGrad};"></span>
          <span class="hist-legend-stop">+120 mV</span>
        </span>
      `;
      return;
    }

    const spec = getStainLegendSpec(this.activeStain, this.batteryBounds);
    const bodyHtml = spec.mode === 'gradient'
      ? this.buildGradientHtml(spec)
      : this.buildChipsHtml(spec);

    this.el.innerHTML = `
      <span class="hist-legend-title">${spec.title}</span>
      <span class="hist-legend-sep">|</span>
      ${bodyHtml}
    `;
  }

  private buildChipsHtml(spec: IStainLegendSpec): string {
    return spec.chips.map(chip => `
      <span class="hist-legend-chip">
        <span class="hist-legend-dot" style="background:${chip.color};"></span>
        <span>${chip.label}</span>
      </span>
    `).join('');
  }

  private buildGradientHtml(spec: IStainLegendSpec): string {
    const stops = spec.gradientStops ?? ['0 mV', '50 mV', '100 mV'];
    const gradient = spec.gradientCss ?? 'linear-gradient(90deg, #1d4ed8, #facc15)';
    const bounds = this.batteryBounds;
    const hideMidStop = bounds !== undefined && Math.abs(bounds.p95 - bounds.p50) <= 1;
    if (hideMidStop) {
      return `
        <span class="hist-legend-gradient-wrap">
          <span class="hist-legend-stop">${stops[0]}</span>
          <span class="hist-legend-bar" style="background:${gradient};"></span>
          <span class="hist-legend-stop">${stops[2]}</span>
        </span>
      `;
    }
    return `
      <span class="hist-legend-gradient-wrap">
        <span class="hist-legend-stop">${stops[0]}</span>
        <span class="hist-legend-bar hist-legend-bar-half" style="background:linear-gradient(90deg, #1d4ed8 0%, #14b8a6 100%);"></span>
        <span class="hist-legend-stop">${stops[1]}</span>
        <span class="hist-legend-bar hist-legend-bar-half" style="background:linear-gradient(90deg, #14b8a6 0%, #facc15 100%);"></span>
        <span class="hist-legend-stop">${stops[2]}</span>
      </span>
    `;
  }
}
