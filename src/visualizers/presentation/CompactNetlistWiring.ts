/**
 * CompactNetlistWiring: Guaranteed left-column sensor input rail (STR-A, STR-B, TOX-T, REDOX)
 * with live TRUE/FALSE state badges, orthogonal routed wires to logic gates, and animated
 * signal-pulse dots for docked Safari compact netlist rendering.
 */

import { IVentTelemetry } from '../../engine/SimulationTelemetry.js';
import { ICircuitAnalysis, ICircuitNode } from '../CircuitTopology.js';

export interface ICompactSensorChannel {
  readonly id: string;
  readonly tag: string;
  readonly isHigh: boolean;
  readonly color: string;
  readonly y: number;
  readonly rightX: number;
}

export interface ICompactSensorRailOptions {
  readonly analysis: ICircuitAnalysis;
  readonly vent: IVentTelemetry;
  readonly pmfMv: number;
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly animPhase: number;
  readonly fontScale: number;
  readonly toScreen: (pt: { x: number; y: number }) => { x: number; y: number };
}

export interface ICompactProjectorOpts {
  readonly x: number;
  readonly contentY: number;
  readonly effW: number;
  readonly contentH: number;
  readonly railOffset: number;
  readonly gateCount: number;
}

/**
 * Builds a vertical-safe coordinate projector for compact docked Safari netlists
 * using `rowStep = Math.min(48, availableH / Math.max(1, gateCount))` so 2-3 gate
 * circuits sit completely inside the docked canvas with zero bottom clipping.
 */
export function createCompactNetlistProjector(
  opts: ICompactProjectorOpts
): (pt: { x: number; y: number }) => { x: number; y: number } {
  const { x, contentY, effW, contentH, railOffset, gateCount } = opts;
  const availableH = Math.max(36, contentH - 28);
  const rowStep = Math.min(48, availableH / Math.max(1, gateCount));
  const spanH = Math.min(availableH, Math.max(rowStep, gateCount * rowStep));
  const topPad = Math.max(14, (contentH - spanH) * 0.5);
  return (pt: { x: number; y: number }) => ({
    x: x + railOffset + pt.x * effW,
    y: Math.max(contentY + 14, Math.min(contentY + contentH - 14, contentY + topPad + pt.y * spanH)),
  });
}

function buildSensorChannels(
  vent: IVentTelemetry,
  pmfMv: number,
  bounds: { readonly x: number; readonly y: number; readonly height: number }
): readonly ICompactSensorChannel[] {
  const pillW = 78;
  const rightX = bounds.x + 8 + pillW;
  const defs = [
    { id: 'porin_A', tag: 'STR-A', isHigh: vent.streamA, color: '#38bdf8', frac: 0.18 },
    { id: 'porin_B', tag: 'STR-B', isHigh: vent.streamB, color: '#34d399', frac: 0.40 },
    { id: 'porin_T', tag: 'TOX-T', isHigh: vent.toxinT, color: '#f43f5e', frac: 0.62 },
    { id: 'porin_R', tag: 'REDOX', isHigh: pmfMv >= 16, color: '#facc15', frac: 0.84 },
  ];
  return defs.map(d => ({
    id: d.id,
    tag: d.tag,
    isHigh: d.isHigh,
    color: d.color,
    y: bounds.y + bounds.height * d.frac,
    rightX,
  }));
}

function drawOrthogonalSignalWire(
  ctx: CanvasRenderingContext2D,
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
  style: { readonly isHigh: boolean; readonly color: string; readonly animPhase: number; readonly idx: number }
): void {
  const elbowX = from.x + (to.x - from.x) * (0.35 + (style.idx % 3) * 0.12);
  const pts = [
    from,
    { x: elbowX, y: from.y },
    { x: elbowX, y: to.y },
    to,
  ];

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.strokeStyle = style.isHigh ? style.color : '#334155';
  ctx.lineWidth = style.isHigh ? 1.8 : 1.0;
  ctx.globalAlpha = style.isHigh ? 0.92 : 0.58;
  ctx.stroke();

  if (style.isHigh) {
    const t = ((style.animPhase * 0.45 + style.idx * 0.21) % 1 + 1) % 1;
    const segIdx = Math.min(2, Math.floor(t * 3));
    const subT = t * 3 - segIdx;
    const p1 = pts[segIdx];
    const p2 = pts[segIdx + 1];
    ctx.beginPath();
    ctx.arc(p1.x + (p2.x - p1.x) * subT, p1.y + (p2.y - p1.y) * subT, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.96;
    ctx.fill();
  }
  ctx.restore();
}

function drawSensorPill(
  ctx: CanvasRenderingContext2D,
  ch: ICompactSensorChannel,
  leftX: number,
  fontScale: number
): void {
  const pillW = ch.rightX - leftX;
  const pillH = 17;
  const py = ch.y - pillH / 2;

  ctx.save();
  ctx.fillStyle = ch.isHigh ? 'rgba(16, 185, 129, 0.16)' : 'rgba(15, 23, 42, 0.85)';
  ctx.strokeStyle = ch.isHigh ? '#10b981' : '#475569';
  ctx.lineWidth = ch.isHigh ? 1.3 : 1.0;
  ctx.beginPath();
  ctx.roundRect(leftX, py, pillW, pillH, 4);
  ctx.fill();
  ctx.stroke();

  // Sensor tag (left)
  ctx.fillStyle = ch.isHigh ? '#f8fafc' : '#94a3b8';
  ctx.font = `bold ${Math.round(8.5 * fontScale)}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch.tag, leftX + 5, ch.y + 0.5);

  // Live TRUE / FALSE state badge (right)
  const badgeText = ch.isHigh ? 'TRUE' : 'FALSE';
  ctx.fillStyle = ch.isHigh ? '#34d399' : '#64748b';
  ctx.font = `bold ${Math.round(7.5 * fontScale)}px monospace`;
  ctx.textAlign = 'right';
  ctx.fillText(badgeText, ch.rightX - 4, ch.y + 0.5);

  // Output terminal dot
  ctx.beginPath();
  ctx.arc(ch.rightX, ch.y, 2.6, 0, Math.PI * 2);
  ctx.fillStyle = ch.isHigh ? '#10b981' : '#475569';
  ctx.fill();
  ctx.restore();
}

function pickGateSensors(
  gateIdx: number,
  channels: readonly ICompactSensorChannel[]
): readonly [ICompactSensorChannel, ICompactSensorChannel] {
  const a = channels[gateIdx % channels.length];
  const b = channels[(gateIdx + 1) % channels.length];
  return [a, b];
}

/**
 * Draws the guaranteed left-column sensor pills (STR-A, STR-B, TOX-T, REDOX)
 * and orthogonal input wires to every logic gate so no gate ever appears dangling
 * in compact/docked Safari mode.
 */
export function drawCompactSensorRailAndWiring(
  ctx: CanvasRenderingContext2D,
  opts: ICompactSensorRailOptions
): void {
  const { analysis, vent, pmfMv, bounds, animPhase, fontScale, toScreen } = opts;
  const channels = buildSensorChannels(vent, pmfMv, bounds);
  const gates: readonly ICircuitNode[] = analysis.nodes.filter(n => n.type === 'gate');
  const chipHalfW = Math.max(33, Math.round(29 * fontScale));

  gates.forEach((gate, idx) => {
    const gPos = toScreen(gate);
    const [chA, chB] = pickGateSensors(idx, channels);
    drawOrthogonalSignalWire(
      ctx,
      { x: chA.rightX + 2, y: chA.y },
      { x: gPos.x - chipHalfW, y: gPos.y - 5 },
      { isHigh: chA.isHigh, color: chA.color, animPhase, idx: idx * 2 }
    );
    drawOrthogonalSignalWire(
      ctx,
      { x: chB.rightX + 2, y: chB.y },
      { x: gPos.x - chipHalfW, y: gPos.y + 5 },
      { isHigh: chB.isHigh, color: chB.color, animPhase, idx: idx * 2 + 1 }
    );
  });

  const leftX = bounds.x + 8;
  for (const ch of channels) {
    drawSensorPill(ctx, ch, leftX, fontScale);
  }
}
