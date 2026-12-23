/**
 * CircuitMicroscopePolish: Typography, porin source-pin badges, and legible
 * two-row Dual-Operon codon ribbon rendering for CircuitMicroscopeView.
 */

import { CodonType } from '../../core/codons/CodonTable.js';
import { CodonTranslator, IGeneInstruction } from '../../core/codons/CodonTranslator.js';
import { ICircuitAnalysis, ICircuitNode } from '../CircuitTopology.js';

export interface IDualOperonRibbonOptions {
  readonly hostTape: string;
  readonly organelleTape: string;
  readonly hostAnalysis: ICircuitAnalysis;
  readonly organelleAnalysis: ICircuitAnalysis;
  readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly fontScale: number;
}

const PORIN_SOURCE_TAGS: Readonly<Record<string, string>> = {
  porin_A: 'STR-A',
  porin_B: 'STR-B',
  porin_T: 'TOX-T',
};

/**
 * Resolves a crisp source-pin identifier (STR-A / STR-B / TOX-T) for input porin nodes.
 */
export function resolvePorinSourceTag(node: ICircuitNode): string {
  const mapped = PORIN_SOURCE_TAGS[node.id];
  if (mapped) return mapped;
  if (node.label.includes('A')) return 'STR-A';
  if (node.label.includes('B')) return 'STR-B';
  if (node.label.includes('T') || node.label.toLowerCase().includes('tox')) return 'TOX-T';
  return node.label;
}

/**
 * Draws a high-contrast input pin source pill (STR-A / STR-B / TOX-T) next to a porin terminal.
 */
export function drawPorinSourceBadge(
  ctx: CanvasRenderingContext2D,
  node: ICircuitNode,
  pos: { readonly x: number; readonly y: number },
  fontScale: number
): void {
  const tag = resolvePorinSourceTag(node);
  const fontSize = Math.round(10 * fontScale);
  ctx.font = `bold ${fontSize}px monospace`;
  const textW = ctx.measureText(tag).width;
  const padX = 5;
  const pillW = textW + padX * 2;
  const pillH = Math.max(16, fontSize + 6);
  const px = Math.max(4, pos.x - 13 - pillW);
  const py = pos.y - pillH / 2;

  ctx.fillStyle = node.isHigh ? 'rgba(15, 23, 42, 0.96)' : 'rgba(15, 23, 42, 0.78)';
  ctx.strokeStyle = node.isHigh ? node.color : '#475569';
  ctx.lineWidth = node.isHigh ? 1.4 : 1.0;
  ctx.beginPath();
  ctx.roundRect(px, py, pillW, pillH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = node.isHigh ? '#f8fafc' : '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, px + pillW / 2, pos.y + 0.5);
  ctx.textBaseline = 'alphabetic';
}

interface ICodonPillStyle {
  readonly label: string;
  readonly bgCol: string;
  readonly borderCol: string;
  readonly textCol: string;
}

const GATE_CODON_TYPES = new Set<CodonType>([
  CodonType.GATE_AND,
  CodonType.GATE_OR,
  CodonType.GATE_NOT,
]);

function buildGatePillStyle(label: string, high: boolean): ICodonPillStyle {
  if (high) {
    return {
      label: `${label}:1`,
      bgCol: 'rgba(16, 185, 129, 0.28)',
      borderCol: '#10b981',
      textCol: '#34d399',
    };
  }
  return {
    label: `${label}:0`,
    bgCol: 'rgba(244, 63, 94, 0.16)',
    borderCol: '#f43f5e',
    textCol: '#fb7185',
  };
}

function resolveCodonPillStyle(
  inst: IGeneInstruction,
  analysis: ICircuitAnalysis,
  gateSlotIndex: number,
  isOrganelle: boolean
): { readonly style: ICodonPillStyle; readonly nextGateSlot: number } {
  if (GATE_CODON_TYPES.has(inst.definition.type)) {
    const node = analysis.nodes.find(n => n.type === 'gate' && n.slot === gateSlotIndex);
    const high = Boolean(node?.isHigh);
    return {
      nextGateSlot: gateSlotIndex + 1,
      style: buildGatePillStyle(inst.definition.label, high),
    };
  }
  return {
    nextGateSlot: gateSlotIndex,
    style: isOrganelle
      ? { label: inst.definition.label, bgCol: 'rgba(147, 51, 234, 0.22)', borderCol: '#a855f7', textCol: '#e9d5ff' }
      : { label: inst.definition.label, bgCol: 'rgba(2, 132, 199, 0.18)', borderCol: '#0284c7', textCol: '#7dd3fc' },
  };
}

function drawCodonRow(
  ctx: CanvasRenderingContext2D,
  rowOpts: {
    readonly tag: string;
    readonly tagColor: string;
    readonly instructions: readonly IGeneInstruction[];
    readonly analysis: ICircuitAnalysis;
    readonly isOrganelle: boolean;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly rowH: number;
    readonly fontScale: number;
  }
): void {
  const { tag, tagColor, instructions, analysis, isOrganelle, x, y, width, rowH, fontScale } = rowOpts;
  const tagW = 46;
  ctx.fillStyle = tagColor;
  ctx.font = `bold ${Math.round(9.5 * fontScale)}px monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, x, y + rowH / 2);

  const availW = Math.max(40, width - tagW);
  const count = Math.max(1, instructions.length);
  const gap = 4;
  const pillW = Math.min(68, Math.max(30, Math.floor((availW - gap * (count - 1)) / count)));
  let gateSlot = 0;

  instructions.forEach((inst, idx) => {
    const px = x + tagW + idx * (pillW + gap);
    if (px + pillW > x + width + 2) return;
    const { style, nextGateSlot } = resolveCodonPillStyle(inst, analysis, gateSlot, isOrganelle);
    gateSlot = nextGateSlot;

    ctx.fillStyle = style.bgCol;
    ctx.strokeStyle = style.borderCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(px, y, pillW, rowH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = style.textCol;
    ctx.font = `bold ${Math.round((pillW < 42 ? 8.5 : 9.5) * fontScale)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(style.label, px + pillW / 2, y + rowH / 2 + 0.5, pillW - 4);
  });
  ctx.textBaseline = 'alphabetic';
}

/**
 * Renders the Dual-Operon Gene Viewer as two spacious, legible rows (Host + Organelle)
 * with generous pill padding and zero overlapping text.
 */
export function drawDualOperonRibbon(
  ctx: CanvasRenderingContext2D,
  opts: IDualOperonRibbonOptions
): void {
  const { x, y, width, height } = opts.bounds;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 6);
  ctx.fill();
  ctx.stroke();

  const hostInst = CodonTranslator.translateTape(opts.hostTape).instructions;
  const orgInst = CodonTranslator.translateTape(opts.organelleTape).instructions;

  ctx.fillStyle = '#c084fc';
  ctx.font = `bold ${Math.round(10.5 * opts.fontScale)}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(
    `DUAL-OPERON RIBBON: Host (${hostInst.length}c) + Organelle (${orgInst.length}c)`,
    x + 8,
    y + 13,
    width - 16
  );

  const rowH = Math.max(18, Math.floor((height - 26) / 2));
  drawCodonRow(ctx, {
    tag: 'HOST',
    tagColor: '#38bdf8',
    instructions: hostInst,
    analysis: opts.hostAnalysis,
    isOrganelle: false,
    x: x + 8,
    y: y + 18,
    width: width - 16,
    rowH,
    fontScale: opts.fontScale,
  });
  drawCodonRow(ctx, {
    tag: 'ORG',
    tagColor: '#d8b4fe',
    instructions: orgInst,
    analysis: opts.organelleAnalysis,
    isOrganelle: true,
    x: x + 8,
    y: y + 22 + rowH,
    width: width - 16,
    rowH,
    fontScale: opts.fontScale,
  });
}
