/**
 * ScrubberSparklineTrack: Proportional 600-frame SVG sparkline above the Chronicle
 * playback scrubber showing Biomass (emerald) and Plume Temp (amber) curves over time,
 * with color-coded vertical event pins positioned at their EXACT frame X-coordinate.
 */

import { IKinematicFrame } from '../../engine/kinematics/ColonyKinematicsRecorder.js';
import { IRawTimelinePip, TimelinePipTrack } from './ScrubberPipBinner.js';

export interface ISparklineTrackData {
  readonly frames: readonly IKinematicFrame[];
  readonly rawPips: readonly IRawTimelinePip[];
}

const TRACK_COLORS: Readonly<Record<TimelinePipTrack, string>> = {
  shock: '#ef4444',
  trophic: '#f97316',
  symbiosis: '#10b981',
  chelation: '#06b6d4',
  logic: '#a855f7',
};

const TRACK_PRIORITY: Readonly<Record<TimelinePipTrack, number>> = {
  shock: 5,
  symbiosis: 4,
  logic: 3,
  trophic: 2,
  chelation: 1,
};

function escapeAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildPolylinePoints(
  values: readonly number[],
  w: number,
  h: number,
  padY: number
): string {
  const n = values.length;
  if (n === 0) return '';
  let minV = values[0];
  let maxV = values[0];
  for (let i = 1; i < n; i++) {
    if (values[i] < minV) minV = values[i];
    if (values[i] > maxV) maxV = values[i];
  }
  const span = Math.max(0.001, maxV - minV);
  const usableH = Math.max(4, h - padY * 2);
  const denom = Math.max(1, n - 1);
  const step = Math.max(1, Math.floor(n / 150));

  const pts: string[] = [];
  for (let i = 0; i < n; i += step) {
    const x = (i / denom) * w;
    const norm = (values[i] - minV) / span;
    const y = h - padY - norm * usableH;
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  if ((n - 1) % step !== 0) {
    const lastNorm = (values[n - 1] - minV) / span;
    pts.push(`${w.toFixed(1)},${(h - padY - lastNorm * usableH).toFixed(1)}`);
  }
  return pts.join(' ');
}

/**
 * Selects well-spaced proportional event pins while keeping each pin at its EXACT
 * frame X-coordinate (`frameIndex / (totalFrames - 1) * 100%`).
 */
function selectProportionalPins(
  rawPips: readonly IRawTimelinePip[],
  minDeltaPct: number = 1.6
): readonly IRawTimelinePip[] {
  if (rawPips.length === 0) return [];
  const sorted = [...rawPips].sort(
    (a, b) => TRACK_PRIORITY[b.track] - TRACK_PRIORITY[a.track] || a.frameIndex - b.frameIndex
  );
  const kept: IRawTimelinePip[] = [];
  for (const pip of sorted) {
    const tooClose = kept.some(other => Math.abs(other.pct - pip.pct) < minDeltaPct);
    if (!tooClose) {
      kept.push(pip);
    }
    if (kept.length >= 36) break;
  }
  return kept.sort((a, b) => a.frameIndex - b.frameIndex);
}

/**
 * Renders the proportional sparkline SVG (Biomass + Plume Temp) plus exact-X clickable
 * color-coded vertical event pins with rich hover tooltips.
 */
export function renderProportionalSparklineHtml(data: ISparklineTrackData): string {
  const { frames, rawPips } = data;
  const totalFrames = frames.length;
  if (totalFrames < 2) return '';

  const w = 600;
  const h = 34;
  const biomass = frames.map(f => f.bodies.reduce((sum, b) => sum + b.cells.length, 0));
  const plumeTemp = frames.map(f => f.vent.thermalFlux);

  const bioPts = buildPolylinePoints(biomass, w, h, 4);
  const tempPts = buildPolylinePoints(plumeTemp, w, h, 5);
  const areaPts = `0,${h} ${bioPts} ${w},${h}`;

  const pins = selectProportionalPins(rawPips);
  const denom = Math.max(1, totalFrames - 1);

  const pinButtons = pins.map(pin => {
    const exactPct = Math.max(0.5, Math.min(99.5, (pin.frameIndex / denom) * 100));
    const color = TRACK_COLORS[pin.track];
    const tick = frames[pin.frameIndex]?.tick ?? pin.frameIndex;
    const tooltip = escapeAttr(`Tick #${tick} • ${pin.tip} • Click to jump`);
    return `<button type="button" class="chronicle-event-pip chronicle-spark-pin pip-${pin.track}" data-frame="${pin.frameIndex}" style="left:${exactPct.toFixed(2)}%; --pin-color:${color};" title="${tooltip}"><span class="spark-pin-stem"></span><span class="spark-pin-dot"></span></button>`;
  }).join('');

  return `
    <div class="chronicle-sparkline-wrap" aria-label="Biomass and Plume Temperature Timeline">
      <svg class="chronicle-sparkline-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <polygon points="${areaPts}" fill="rgba(16, 185, 129, 0.14)" />
        <polyline points="${tempPts}" fill="none" stroke="rgba(245, 158, 11, 0.78)" stroke-width="1.4" />
        <polyline points="${bioPts}" fill="none" stroke="#10b981" stroke-width="1.8" />
        <rect x="2" y="2" width="118" height="11" rx="3" fill="rgba(7, 13, 24, 0.82)" />
        <text x="6" y="10" text-anchor="start" font-family="monospace" font-size="7.5" font-weight="700">
          <tspan fill="#34d399">Biomass</tspan>
          <tspan fill="#64748b"> · </tspan>
          <tspan fill="#fbbf24">Plume °C</tspan>
        </text>
      </svg>
      ${pinButtons}
    </div>
  `;
}
