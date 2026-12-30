/**
 * Siliquarium Presentation Subsystem
 * EdaSchematicRenderer: Auto-fit Canvas2D renderer for EDA Stack-AST netlists.
 * Renders guaranteed open routing channels, explicit input/output pin dots,
 * animated signal beads, and unclipped sensor/effector labels.
 */

import { IEdaSchematic, IEdaNode, IEdaWire } from './EdaSchematicLayout.js';

export interface IEdaRenderBounds {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface IEdaRenderOptions {
  readonly title: string;
  readonly titleColor: string;
  readonly animPhase: number;
  readonly isOrganelle?: boolean;
  readonly highlightedCodonIndex?: number;
}

export class EdaSchematicRenderer {
  public static render(
    ctx: CanvasRenderingContext2D,
    schematic: IEdaSchematic,
    bounds: IEdaRenderBounds,
    opts: IEdaRenderOptions
  ): void {
    EdaSchematicRenderer.drawFrame(ctx, bounds, opts);

    const headerH = 22;
    const innerW = Math.max(40, bounds.width - 12);
    const innerH = Math.max(40, bounds.height - headerH - 8);
    const fitScale = Math.min(innerW / schematic.worldW, innerH / schematic.worldH);
    const ox = bounds.x + 6 + (innerW - schematic.worldW * fitScale) * 0.5;
    const oy = bounds.y + headerH + (innerH - schematic.worldH * fitScale) * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(bounds.x + 2, bounds.y + headerH, bounds.width - 4, bounds.height - headerH - 2);
    ctx.clip();
    ctx.translate(ox, oy);
    ctx.scale(fitScale, fitScale);

    const hlIdx = opts.highlightedCodonIndex ?? -1;
    schematic.wires.forEach((w, idx) => EdaSchematicRenderer.drawWire(ctx, { wire: w, wireIdx: idx, animPhase: opts.animPhase, hlIdx }));
    EdaSchematicRenderer.drawJunctions(ctx, schematic.junctions);
    schematic.nodes.forEach(n => EdaSchematicRenderer.drawNode(ctx, { nd: n, gateW: schematic.gateW, gateH: schematic.gateH, hlIdx }));
    ctx.restore();
  }

  private static drawFrame(
    ctx: CanvasRenderingContext2D,
    bounds: IEdaRenderBounds,
    opts: IEdaRenderOptions
  ): void {
    ctx.save();
    ctx.fillStyle = opts.isOrganelle ? 'rgba(20, 15, 6, 0.92)' : 'rgba(6, 12, 24, 0.92)';
    ctx.strokeStyle = opts.isOrganelle ? 'rgba(250, 204, 21, 0.42)' : 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bounds.x, bounds.y, bounds.width, bounds.height, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = opts.titleColor;
    ctx.font = 'bold 10.5px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(opts.title, bounds.x + 10, bounds.y + 15, bounds.width - 20);
    ctx.restore();
  }

  private static drawWire(
    ctx: CanvasRenderingContext2D,
    args: { readonly wire: IEdaWire; readonly wireIdx: number; readonly animPhase: number; readonly hlIdx: number }
  ): void {
    const { wire, wireIdx, animPhase, hlIdx } = args;
    const pts = wire.points;
    if (pts.length < 2) return;

    const isHighlighted = hlIdx >= 0 && (wire.fromCodonIndex === hlIdx || wire.toCodonIndex === hlIdx);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Dark casing halo ensures orthogonal wire crossings read cleanly without visual fusion
    ctx.strokeStyle = '#060c18';
    ctx.lineWidth = isHighlighted ? 6.4 : 5.4;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();

    if (isHighlighted) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 10;
    }
    ctx.strokeStyle = isHighlighted ? '#facc15' : wire.color;
    ctx.lineWidth = isHighlighted ? 3.2 : 2.3;
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    ctx.restore();

    EdaSchematicRenderer.drawSignalBead(ctx, pts, (animPhase * 0.08 + wireIdx * 0.17) % 1);
  }

  private static drawJunctions(
    ctx: CanvasRenderingContext2D,
    junctions: readonly { readonly x: number; readonly y: number }[]
  ): void {
    if (!junctions || junctions.length === 0) return;
    ctx.save();
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = '#060c18';
    ctx.lineWidth = 1.5;
    for (const j of junctions) {
      ctx.beginPath();
      ctx.arc(j.x, j.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private static drawSignalBead(
    ctx: CanvasRenderingContext2D,
    pts: readonly { readonly x: number; readonly y: number }[],
    tNorm: number
  ): void {
    let total = 0;
    const lengths: number[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const seg = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      lengths.push(seg);
      total += seg;
    }
    if (total <= 1) return;

    let dist = tNorm * total;
    for (let i = 0; i < lengths.length; i++) {
      if (dist <= lengths[i] || i === lengths.length - 1) {
        const f = lengths[i] > 0 ? dist / lengths[i] : 0;
        const bx = pts[i].x + (pts[i + 1].x - pts[i].x) * f;
        const by = pts[i].y + (pts[i + 1].y - pts[i].y) * f;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 2.8, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      dist -= lengths[i];
    }
  }

  private static drawNode(
    ctx: CanvasRenderingContext2D,
    args: { readonly nd: IEdaNode; readonly gateW: number; readonly gateH: number; readonly hlIdx: number }
  ): void {
    const { nd, gateW, gateH, hlIdx } = args;
    const isH = hlIdx >= 0 && nd.codonIndex === hlIdx;
    ctx.save();
    if (isH) {
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 14;
    }

    if (nd.kind === 'gate') {
      EdaSchematicRenderer.drawGateBox(ctx, { nd, gateW, gateH, isH });
    } else {
      EdaSchematicRenderer.drawTerminalPin(ctx, nd, isH);
    }
    ctx.restore();
  }

  private static drawGateBox(
    ctx: CanvasRenderingContext2D,
    args: { readonly nd: IEdaNode; readonly gateW: number; readonly gateH: number; readonly isH: boolean }
  ): void {
    const { nd, gateW, gateH, isH } = args;
    const halfW = gateW * 0.5;
    const halfH = gateH * 0.5;
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = isH ? '#facc15' : nd.color;
    ctx.lineWidth = isH ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.roundRect(nd.vx - halfW, nd.vy - halfH, gateW, gateH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    if (nd.isUnary) {
      EdaSchematicRenderer.drawPinDot(ctx, nd.vx - halfW, nd.vy);
    } else {
      EdaSchematicRenderer.drawPinDot(ctx, nd.vx - halfW, nd.vy - 8);
      EdaSchematicRenderer.drawPinDot(ctx, nd.vx - halfW, nd.vy + 8);
    }
    EdaSchematicRenderer.drawPinDot(ctx, nd.vx + halfW, nd.vy);

    ctx.fillStyle = isH ? '#fef08a' : '#f8fafc';
    ctx.font = 'bold 12px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(nd.label, nd.vx, nd.vy + 4.5);
    ctx.textAlign = 'left';
  }

  private static drawPinDot(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.beginPath();
    ctx.arc(x, y, 3.0, 0, Math.PI * 2);
    ctx.fill();
  }

  private static drawTerminalPin(ctx: CanvasRenderingContext2D, nd: IEdaNode, isH: boolean): void {
    ctx.fillStyle = nd.color;
    ctx.strokeStyle = isH ? '#facc15' : '#f8fafc';
    ctx.lineWidth = isH ? 2.8 : 1.8;
    ctx.beginPath();
    ctx.arc(nd.vx, nd.vy, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isH ? '#fef08a' : '#e2e8f0';
    ctx.font = 'bold 11.5px Segoe UI, sans-serif';
    ctx.textAlign = nd.kind === 'porin' ? 'right' : 'left';
    ctx.fillText(nd.label, nd.kind === 'porin' ? nd.vx - 12 : nd.vx + 12, nd.vy + 4);
    ctx.textAlign = 'left';
  }
}
