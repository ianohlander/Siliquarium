/**
 * BooleanGA-Synced Operon Channel Cycle, Tap & Active Dimension Guard.
 * Extracted from OperonChannelEngine to maintain strict SRP and complexity budgets.
 */

import { GaAstNode } from '../ast/GaAstNode.js';

export const OPERON_CHANNEL_COUNT = 6;

export interface IOperonGraphView {
  readonly affinities: readonly number[];
  readonly sourceFrags: readonly number[];
  readonly fragVars: readonly ReadonlySet<string>[];
}

export class OperonCycleGuard {
  public static countActiveDimensions(bv: number, numVars: number, mask: number): number {
    if (mask === 0) return 0;
    let active = 0;
    const totalRows = 1 << numVars;
    for (let v = 0; v < numVars; v++) {
      const stride = 1 << (numVars - 1 - v);
      if (OperonCycleGuard.dimensionVaries(bv, totalRows, stride)) active++;
    }
    return active;
  }

  public static isFragmentNoisy(
    vars: ReadonlySet<string>,
    numVars: number,
    tapsNoise: readonly boolean[]
  ): boolean {
    for (const v of vars) {
      if (OperonCycleGuard.isVariableNoisy(v, numVars, tapsNoise)) return true;
    }
    return false;
  }

  public static getMinAffinityChannel(
    fragments: readonly GaAstNode[],
    graph: IOperonGraphView,
    candidateFragIdx: number
  ): { readonly idx: number; readonly eff: number } {
    let bestIdx = -1;
    let minEff = Infinity;
    for (let c = 0; c < OPERON_CHANNEL_COUNT; c++) {
      if (OperonCycleGuard.wouldCreateChannelCycle(graph, c, candidateFragIdx)) continue;
      if (OperonCycleGuard.isChannelTappedByActive(graph, c)) continue;
      const mult = OperonCycleGuard.isChannelTappedDownstream(fragments, graph, c) ? 1.50 : 1.02;
      const eff = graph.affinities[c] * mult;
      if (eff < minEff) {
        minEff = eff;
        bestIdx = c;
      }
    }
    return { idx: bestIdx, eff: minEff };
  }

  private static dimensionVaries(bv: number, totalRows: number, stride: number): boolean {
    for (let row = 0; row < totalRows; row++) {
      if ((row & stride) !== 0) continue;
      if (((bv >>> row) & 1) !== ((bv >>> (row | stride)) & 1)) return true;
    }
    return false;
  }

  private static isVariableNoisy(v: string, numVars: number, tapsNoise: readonly boolean[]): boolean {
    if (v.startsWith('IN')) return parseInt(v.slice(2), 10) >= numVars;
    if (v.startsWith('T') || v.startsWith('W')) {
      const ch = parseInt(v.slice(1), 10);
      return ch >= 0 && ch < OPERON_CHANNEL_COUNT && tapsNoise[ch];
    }
    return false;
  }

  private static isChannelTappedByActive(graph: IOperonGraphView, channel: number): boolean {
    const key = `T${channel}`;
    for (let c = 0; c < OPERON_CHANNEL_COUNT; c++) {
      const src = graph.sourceFrags[c];
      if (c !== channel && src >= 0 && graph.fragVars[src].has(key)) return true;
    }
    return false;
  }

  private static isChannelTappedDownstream(
    fragments: readonly GaAstNode[],
    graph: IOperonGraphView,
    channel: number
  ): boolean {
    const src = graph.sourceFrags[channel];
    if (src < 0) return false;
    const key = `T${channel}`;
    for (let i = src + 1; i < fragments.length; i++) {
      if (fragments[i].nodeCount >= 3 && graph.fragVars[i].has(key)) return true;
    }
    return false;
  }

  private static wouldCreateChannelCycle(
    graph: IOperonGraphView,
    targetChannel: number,
    candidateFragIdx: number
  ): boolean {
    const visited = new Set<number>();
    const stack: number[] = [];
    OperonCycleGuard.pushChannelRefs(graph.fragVars[candidateFragIdx], stack);
    while (stack.length > 0) {
      const ch = stack.pop()!;
      if (ch === targetChannel) return true;
      if (visited.has(ch)) continue;
      visited.add(ch);
      const src = graph.sourceFrags[ch];
      if (src >= 0) OperonCycleGuard.pushChannelRefs(graph.fragVars[src], stack);
    }
    return false;
  }

  private static pushChannelRefs(vars: ReadonlySet<string>, stack: number[]): void {
    for (const v of vars) {
      if (!v.startsWith('T') && !v.startsWith('W')) continue;
      const ch = parseInt(v.slice(1), 10);
      if (ch >= 0 && ch < OPERON_CHANNEL_COUNT) stack.push(ch);
    }
  }
}
