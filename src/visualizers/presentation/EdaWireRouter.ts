/**
 * Siliquarium Presentation Subsystem
 * EdaWireRouter: Guaranteed zero-overlap orthogonal channel router for EDA netlists.
 * Assigns every vertical segment a unique X-lane in open inter-column channels,
 * allocates dedicated top/bottom bypass tracks strictly outside all gate bounds,
 * and computes monotonic fan-out junction points so lines never overwrite each other
 * or pass behind any logic gate.
 */

import { IEdaNode, IEdaPoint, IEdaWire } from './EdaSchematicLayout.js';

export interface IRawEdaEdge {
  readonly from: IEdaNode;
  readonly to: IEdaNode;
  readonly pin: 'A' | 'B' | 'OUT';
  readonly color: string;
}

export interface IEdaRoutingConfig {
  readonly gateW: number;
  readonly gateH: number;
  readonly colPitch: number;
  readonly leftPad: number;
  readonly topPad: number;
  readonly bodyH: number;
}

export interface IEdaRoutedResult {
  readonly wires: readonly IEdaWire[];
  readonly junctions: readonly IEdaPoint[];
  readonly requiredTopTracks: number;
  readonly requiredBotTracks: number;
}

interface IChannelAlloc {
  readonly total: number;
  used: number;
}

export class EdaWireRouter {
  public static countSkipTracks(
    edges: readonly IRawEdaEdge[],
    midY: number
  ): { top: number; bot: number } {
    let top = 0;
    let bot = 0;
    for (const e of edges) {
      if (e.to.depth - e.from.depth <= 1) continue;
      if ((e.from.vy + e.to.vy) * 0.5 <= midY) top++;
      else bot++;
    }
    return { top, bot };
  }

  public static maxChannelDemand(edges: readonly IRawEdaEdge[]): number {
    const counts = new Map<number, number>();
    for (const e of edges) {
      const chIn = e.to.depth - 1;
      counts.set(chIn, (counts.get(chIn) ?? 0) + 1);
      if (e.to.depth - e.from.depth > 1) {
        const chOut = e.from.depth;
        counts.set(chOut, (counts.get(chOut) ?? 0) + 1);
      }
    }
    let maxDemand = 1;
    counts.forEach(c => { if (c > maxDemand) maxDemand = c; });
    return maxDemand;
  }

  public static route(
    edges: readonly IRawEdaEdge[],
    cfg: IEdaRoutingConfig
  ): IEdaRoutedResult {
    const channels = EdaWireRouter.buildChannelAllocators(edges);
    const ordered = EdaWireRouter.sortEdgesDeterministically(edges);
    const tracks = { top: 0, bot: 0 };
    const fanoutCounts = EdaWireRouter.countFanouts(ordered);
    const junctionMap = new Map<string, IEdaPoint>();
    const midY = cfg.topPad + cfg.bodyH * 0.5;

    const wires = ordered.map(edge => {
      const points = EdaWireRouter.routeSingleEdge({
        edge, cfg, channels, tracks, midY, fanoutCounts, junctionMap
      });
      return {
        fromCodonIndex: edge.from.codonIndex,
        toCodonIndex: edge.to.codonIndex,
        color: edge.color,
        points
      };
    });

    return {
      wires,
      junctions: Array.from(junctionMap.values()),
      requiredTopTracks: tracks.top,
      requiredBotTracks: tracks.bot
    };
  }

  private static buildChannelAllocators(edges: readonly IRawEdaEdge[]): Map<number, IChannelAlloc> {
    const counts = new Map<number, number>();
    for (const e of edges) {
      const chIn = e.to.depth - 1;
      counts.set(chIn, (counts.get(chIn) ?? 0) + 1);
      if (e.to.depth - e.from.depth > 1) {
        const chOut = e.from.depth;
        counts.set(chOut, (counts.get(chOut) ?? 0) + 1);
      }
    }
    const allocs = new Map<number, IChannelAlloc>();
    counts.forEach((total, col) => allocs.set(col, { total, used: 0 }));
    return allocs;
  }

  private static sortEdgesDeterministically(edges: readonly IRawEdaEdge[]): IRawEdaEdge[] {
    return [...edges].sort((a, b) => {
      if (a.to.depth !== b.to.depth) return a.to.depth - b.to.depth;
      if (a.from.vy !== b.from.vy) return a.from.vy - b.from.vy;
      return a.to.vy - b.to.vy;
    });
  }

  private static countFanouts(edges: readonly IRawEdaEdge[]): Map<string, number> {
    const map = new Map<string, number>();
    for (const e of edges) {
      map.set(e.from.id, (map.get(e.from.id) ?? 0) + 1);
    }
    return map;
  }

  private static claimChannelX(
    channelIdx: number,
    channels: Map<number, IChannelAlloc>,
    cfg: IEdaRoutingConfig
  ): number {
    const alloc = channels.get(channelIdx) ?? { total: 1, used: 0 };
    const slot = alloc.used++;
    const leftEdge = cfg.leftPad + channelIdx * cfg.colPitch + cfg.gateW * 0.5 + 16;
    const rightEdge = cfg.leftPad + (channelIdx + 1) * cfg.colPitch - cfg.gateW * 0.5 - 16;
    if (alloc.total <= 1) return (leftEdge + rightEdge) * 0.5;
    return leftEdge + ((slot + 0.5) / alloc.total) * (rightEdge - leftEdge);
  }

  private static routeSingleEdge(ctx: {
    readonly edge: IRawEdaEdge;
    readonly cfg: IEdaRoutingConfig;
    readonly channels: Map<number, IChannelAlloc>;
    readonly tracks: { top: number; bot: number };
    readonly midY: number;
    readonly fanoutCounts: Map<string, number>;
    readonly junctionMap: Map<string, IEdaPoint>;
  }): IEdaPoint[] {
    const { edge, cfg, channels, tracks, midY, fanoutCounts, junctionMap } = ctx;
    const fx = edge.from.vx + (edge.from.kind === 'gate' ? cfg.gateW * 0.5 : 8);
    const fy = edge.from.vy;
    const tx = edge.to.vx - (edge.to.kind === 'gate' ? cfg.gateW * 0.5 : 8);
    const pinOff = (edge.to.kind === 'gate' && !edge.to.isUnary) ? (edge.pin === 'A' ? -8 : 8) : 0;
    const ty = edge.to.vy + pinOff;

    const entryX = EdaWireRouter.claimChannelX(edge.to.depth - 1, channels, cfg);

    if ((fanoutCounts.get(edge.from.id) ?? 0) > 1) {
      const jx = fx + 10;
      junctionMap.set(edge.from.id, { x: jx, y: fy });
    }

    if (edge.to.depth - edge.from.depth <= 1) {
      return [
        { x: fx, y: fy },
        { x: entryX, y: fy },
        { x: entryX, y: ty },
        { x: tx, y: ty }
      ];
    }

    const exitX = EdaWireRouter.claimChannelX(edge.from.depth, channels, cfg);
    const useTop = (fy + ty) * 0.5 <= midY;
    const trackY = useTop
      ? (cfg.topPad - cfg.gateH * 0.5 - 18 - (tracks.top++) * 16)
      : (cfg.topPad + cfg.bodyH + cfg.gateH * 0.5 + 18 + (tracks.bot++) * 16);

    return [
      { x: fx, y: fy },
      { x: exitX, y: fy },
      { x: exitX, y: trackY },
      { x: entryX, y: trackY },
      { x: entryX, y: ty },
      { x: tx, y: ty }
    ];
  }
}
