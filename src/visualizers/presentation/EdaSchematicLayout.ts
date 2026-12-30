/**
 * Siliquarium Presentation Subsystem
 * EdaSchematicLayout: Pure geometry engine for Electronic Design Automation (EDA)
 * Stack-AST logic netlists with strict gate arity and delegation to EdaWireRouter
 * for guaranteed zero-overlap orthogonal channel & bypass routing.
 */

import { CodonTable } from '../../core/codons/CodonTable.js';
import { EdaWireRouter, IRawEdaEdge } from './EdaWireRouter.js';

export type EdaNodeKind = 'porin' | 'gate' | 'sink';

export interface IEdaNode {
  readonly id: string;
  readonly kind: EdaNodeKind;
  readonly label: string;
  readonly isUnary: boolean;
  readonly codonIndex: number;
  readonly color: string;
  depth: number;
  vx: number;
  vy: number;
}

export interface IEdaPoint {
  readonly x: number;
  readonly y: number;
}

export interface IEdaWire {
  readonly fromCodonIndex: number;
  readonly toCodonIndex: number;
  readonly color: string;
  readonly points: readonly IEdaPoint[];
}

export interface IEdaSchematic {
  readonly nodes: readonly IEdaNode[];
  readonly wires: readonly IEdaWire[];
  readonly junctions: readonly IEdaPoint[];
  readonly worldW: number;
  readonly worldH: number;
  readonly gateW: number;
  readonly gateH: number;
}

const INPUT_RX = /^(STREAM_|TOXIN_|ELECTRO_REDOX|PHOTON_IR|BARO_ACOUSTIC|MECHANO_TOUCH|SYNAPSE_RX|CHEMO_)/i;
const GATE_RX = /^(AND|OR|NOT|NAND|NOR|XOR|XNOR)$/i;
const SINK_RX = /^(BATTERY|SEPTUM|SYNAPSE_TX|CONTRACTILE|MORPHOGEN|EPS|SPORE|LYSIS|CHELAT|SIPHON)/i;

const GATE_W = 60;
const GATE_H = 30;
const ROW_PITCH = 68;
const LEFT_PAD = 144;
const RIGHT_PAD = 128;

export class EdaSchematicLayout {
  public static build(
    tape: string,
    operonStates?: readonly boolean[],
    ignoreOperonRepression: boolean = false
  ): IEdaSchematic {
    const parsed = EdaSchematicLayout.parseCodons(tape, operonStates, ignoreOperonRepression);
    const { edges, usedPorins, maxDepth } = EdaSchematicLayout.buildStackAst(parsed);
    const activePorins = parsed.porins.filter(p => usedPorins.has(p.id));
    const sinkDepth = maxDepth + 1;
    parsed.sinks.forEach(s => { s.depth = sinkDepth; });

    const allNodes: IEdaNode[] = [...activePorins, ...parsed.gates, ...parsed.sinks];
    const maxDemand = EdaWireRouter.maxChannelDemand(edges);
    const colPitch = Math.max(136, GATE_W + 44 + maxDemand * 14);

    // Pass 1: tentative Y assignment to determine exact top/bottom bypass track counts
    EdaSchematicLayout.assignCoordinates(allNodes, { sinkDepth, colPitch, topTracks: 0, botTracks: 0 });
    const prelimMidY = EdaSchematicLayout.computeMidY(allNodes);
    const trackCounts = EdaWireRouter.countSkipTracks(edges, prelimMidY);

    // Pass 2: final Y assignment with exact guaranteed non-clipping bypass margins
    const dims = EdaSchematicLayout.assignCoordinates(allNodes, {
      sinkDepth,
      colPitch,
      topTracks: trackCounts.top,
      botTracks: trackCounts.bot
    });

    const routed = EdaWireRouter.route(edges, {
      gateW: GATE_W,
      gateH: GATE_H,
      colPitch,
      leftPad: LEFT_PAD,
      topPad: dims.topPad,
      bodyH: dims.bodyH
    });

    return {
      nodes: allNodes,
      wires: routed.wires,
      junctions: routed.junctions,
      worldW: dims.worldW,
      worldH: dims.worldH,
      gateW: GATE_W,
      gateH: GATE_H
    };
  }

  private static computeMidY(nodes: readonly IEdaNode[]): number {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      if (n.vy < minY) minY = n.vy;
      if (n.vy > maxY) maxY = n.vy;
    }
    return Number.isFinite(minY) ? (minY + maxY) * 0.5 : 80;
  }

  private static parseCodons(
    tape: string,
    operonStates?: readonly boolean[],
    ignoreRepression: boolean = false
  ): { porins: IEdaNode[]; gates: IEdaNode[]; sinks: IEdaNode[] } {
    const porins: IEdaNode[] = [];
    const gates: IEdaNode[] = [];
    const sinks: IEdaNode[] = [];
    const seenIn = new Set<string>();
    const seenOut = new Set<string>();
    let opId = 0;

    for (let i = 0; i + 6 <= tape.length; i += 6) {
      const entry = CodonTable.getEntry(parseInt(tape.slice(i, i + 6), 2));
      if (!entry) continue;
      if (/^OP_REG/i.test(entry.label)) opId++;
      if (!ignoreRepression && operonStates && operonStates[opId] === false) continue;
      EdaSchematicLayout.classifyCodon({ label: entry.label, cIdx: i / 6, porins, gates, sinks, seenIn, seenOut });
    }

    if (porins.length === 0) porins.push(EdaSchematicLayout.makeNode('in_0', 'porin', 'REDOX_IN', -1));
    if (sinks.length === 0) sinks.push(EdaSchematicLayout.makeNode('out_0', 'sink', 'BATTERY', -1));
    return { porins, gates, sinks };
  }

  private static classifyCodon(ctx: {
    label: string;
    cIdx: number;
    porins: IEdaNode[];
    gates: IEdaNode[];
    sinks: IEdaNode[];
    seenIn: Set<string>;
    seenOut: Set<string>;
  }): void {
    const lbl = ctx.label.trim();
    if (INPUT_RX.test(lbl) && !ctx.seenIn.has(lbl)) {
      ctx.seenIn.add(lbl);
      ctx.porins.push(EdaSchematicLayout.makeNode(`in_${ctx.porins.length}`, 'porin', lbl, ctx.cIdx));
      return;
    }
    if (GATE_RX.test(lbl)) {
      ctx.gates.push(EdaSchematicLayout.makeNode(`g_${ctx.gates.length}`, 'gate', lbl, ctx.cIdx));
      return;
    }
    if (SINK_RX.test(lbl) && !ctx.seenOut.has(lbl)) {
      ctx.seenOut.add(lbl);
      ctx.sinks.push(EdaSchematicLayout.makeNode(`out_${ctx.sinks.length}`, 'sink', lbl, ctx.cIdx));
    }
  }

  private static makeNode(id: string, kind: EdaNodeKind, label: string, codonIndex: number): IEdaNode {
    const color = EdaSchematicLayout.colorForLabel(kind, label);
    return { id, kind, label, isUnary: label === 'NOT', codonIndex, color, depth: kind === 'porin' ? 0 : 1, vx: 0, vy: 0 };
  }

  private static colorForLabel(kind: EdaNodeKind, label: string): string {
    if (kind === 'porin') {
      if (label === 'SYNAPSE_RX') return '#38bdf8';
      return label === 'TOXIN_T' ? '#fb7185' : '#f59e0b';
    }
    if (kind === 'gate') {
      return (label === 'NOT' || label === 'NAND') ? '#fb7185' : '#38bdf8';
    }
    if (label === 'CONTRACTILE') return '#f97316';
    if (label === 'SYNAPSE_TX') return '#38bdf8';
    return label === 'SEPTUM' ? '#818cf8' : '#34d399';
  }

  private static buildStackAst(parsed: {
    porins: IEdaNode[];
    gates: IEdaNode[];
    sinks: IEdaNode[];
  }): { edges: IRawEdaEdge[]; usedPorins: Set<string>; maxDepth: number } {
    const stack: IEdaNode[] = [];
    const edges: IRawEdaEdge[] = [];
    const usedPorins = new Set<string>();
    let cursor = 0;

    const nextPorin = (): IEdaNode => {
      const p = parsed.porins[cursor % parsed.porins.length];
      cursor++;
      usedPorins.add(p.id);
      return p;
    };

    for (let i = 0; i < parsed.gates.length; i++) {
      const gate = parsed.gates[i];
      const remBin = parsed.gates.slice(i + 1).filter(g => !g.isUnary).length;
      EdaSchematicLayout.wireGate({ gate, stack, edges, remBin, nextPorin });
    }

    const roots = stack.length > 0 ? stack : [nextPorin()];
    EdaSchematicLayout.wireRootsToSinks(roots, parsed.sinks, edges);
    const maxDepth = parsed.gates.reduce((m, g) => Math.max(m, g.depth), 0);
    return { edges, usedPorins, maxDepth };
  }

  private static wireGate(ctx: {
    gate: IEdaNode;
    stack: IEdaNode[];
    edges: IRawEdaEdge[];
    remBin: number;
    nextPorin: () => IEdaNode;
  }): void {
    const { gate, stack, edges, remBin, nextPorin } = ctx;
    if (gate.isUnary) {
      const src = stack.length > 0 ? stack.pop()! : nextPorin();
      gate.depth = src.depth + 1;
      edges.push({ from: src, to: gate, pin: 'A', color: src.color });
      stack.push(gate);
      return;
    }

    const pair = EdaSchematicLayout.popBinarySources(stack, remBin, nextPorin);
    gate.depth = Math.max(pair.srcA.depth, pair.srcB.depth) + 1;
    edges.push({ from: pair.srcA, to: gate, pin: 'A', color: pair.srcA.color });
    edges.push({ from: pair.srcB, to: gate, pin: 'B', color: pair.srcB.color });
    stack.push(gate);
  }

  private static popBinarySources(
    stack: IEdaNode[],
    remBin: number,
    nextPorin: () => IEdaNode
  ): { srcA: IEdaNode; srcB: IEdaNode } {
    if (stack.length >= 2 && (remBin === 0 || stack.length > remBin + 1)) {
      const srcB = stack.pop()!;
      const srcA = stack.pop()!;
      return { srcA, srcB };
    }
    if (stack.length >= 1 && (remBin === 0 || stack.length >= 2)) {
      return { srcA: stack.pop()!, srcB: nextPorin() };
    }
    return { srcA: nextPorin(), srcB: nextPorin() };
  }

  private static wireRootsToSinks(roots: IEdaNode[], sinks: IEdaNode[], edges: IRawEdaEdge[]): void {
    if (roots.length === 1) {
      sinks.forEach(s => edges.push({ from: roots[0], to: s, pin: 'OUT', color: s.color }));
      return;
    }
    roots.forEach((rt, idx) => {
      const snk = sinks[idx % sinks.length];
      edges.push({ from: rt, to: snk, pin: 'OUT', color: snk.color });
    });
    for (let s = roots.length; s < sinks.length; s++) {
      edges.push({ from: roots[s % roots.length], to: sinks[s], pin: 'OUT', color: sinks[s].color });
    }
  }

  private static assignCoordinates(
    nodes: IEdaNode[],
    opts: { readonly sinkDepth: number; readonly colPitch: number; readonly topTracks: number; readonly botTracks: number }
  ): { worldW: number; worldH: number; topPad: number; bodyH: number } {
    const colGroups = new Map<number, IEdaNode[]>();
    nodes.forEach(n => {
      const list = colGroups.get(n.depth) ?? [];
      list.push(n);
      colGroups.set(n.depth, list);
    });

    let maxRows = 1;
    colGroups.forEach(arr => { maxRows = Math.max(maxRows, arr.length); });

    const topPad = 36 + opts.topTracks * 18;
    const botPad = 36 + opts.botTracks * 18;
    const bodyH = Math.max(104, (maxRows - 1) * ROW_PITCH + GATE_H);

    colGroups.forEach((arr, depth) => {
      const cx = LEFT_PAD + depth * opts.colPitch;
      const startY = topPad + (bodyH - (arr.length - 1) * ROW_PITCH) * 0.5;
      arr.forEach((n, i) => { n.vx = cx; n.vy = startY + i * ROW_PITCH; });
    });

    return {
      worldW: LEFT_PAD + opts.sinkDepth * opts.colPitch + RIGHT_PAD,
      worldH: topPad + bodyH + botPad,
      topPad,
      bodyH
    };
  }
}
