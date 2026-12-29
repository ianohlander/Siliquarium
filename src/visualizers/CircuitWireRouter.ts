/**
 * 🐠 Siliquarium Visualizer Subsystem
 * CircuitWireRouter: Computes complete ortholinear schematic conductive traces and feedback paths
 * from Stack-AST edges, ensuring every expressed gate input, parallel AST root, and sink node
 * (BATTERY & SEPTUM) has an explicit, unbroken physical wire trace.
 */

import { CodonType } from '../core/codons/CodonTable.js';
import { ICircuitNode, ICircuitWire } from './CircuitTopology.js';

export interface IWireRouterGateInfo {
  readonly definition: { readonly type: CodonType };
}

export interface IWireRouterAstEdge {
  readonly fromGateId: number;
  readonly toGateId: number;
  readonly inputPin: 'A' | 'B';
}

export interface IWireRouterContext {
  readonly nodes: readonly ICircuitNode[];
  readonly gates: readonly IWireRouterGateInfo[];
  readonly hasA: boolean;
  readonly hasB: boolean;
  readonly hasT: boolean;
  readonly hasBattery: boolean;
  readonly hasSeptum?: boolean;
  readonly aActive: boolean;
  readonly bActive: boolean;
  readonly tActive: boolean;
  readonly primaryActive: boolean;
  readonly porinYMap: { readonly A: number; readonly B: number; readonly T: number };
  readonly astEdges: readonly IWireRouterAstEdge[];
  readonly wsGateIdToNodeId: ReadonlyMap<number, string>;
}

export class CircuitWireRouter {
  public static routeWires(ctx: IWireRouterContext): ICircuitWire[] {
    if (ctx.gates.length === 0) {
      return CircuitWireRouter.routeDirectDiffusionWires(ctx);
    }

    const wires: ICircuitWire[] = [];
    const drivenPins = new Set<string>();
    const outgoingGates = new Set<string>();

    // 1. Authentic inter-gate connection wires directly from PoreWorkshop Stack-AST edges
    CircuitWireRouter.appendAstEdgeWires(ctx, wires, drivenPins, outgoingGates);

    // 2. Wire every gate's unconnected input pins (A/B) cleanly from bound sensory porins
    CircuitWireRouter.appendPorinInputWires(ctx, wires, drivenPins);

    // 3. Wire EVERY terminal / AST-root gate (no dangling outputs!) to BATTERY & SEPTUM sinks
    CircuitWireRouter.appendSinkOutputWires(ctx, wires, outgoingGates);

    return wires;
  }

  private static appendAstEdgeWires(
    ctx: IWireRouterContext,
    wires: ICircuitWire[],
    drivenPins: Set<string>,
    outgoingGates: Set<string>
  ): void {
    ctx.astEdges.forEach((edge, edgeIdx) => {
      const fromNodeId = ctx.wsGateIdToNodeId.get(edge.fromGateId);
      const toNodeId = ctx.wsGateIdToNodeId.get(edge.toGateId);
      if (!fromNodeId || !toNodeId) return;

      const curr = ctx.nodes.find(n => n.id === fromNodeId);
      const next = ctx.nodes.find(n => n.id === toNodeId);
      if (!curr || !next) return;

      drivenPins.add(`${toNodeId}:${edge.inputPin}`);
      outgoingGates.add(fromNodeId);

      const isFeedback = edge.fromGateId >= edge.toGateId;
      const routesBackward = isFeedback || curr.x >= next.x;
      const pinYOffset = edge.inputPin === 'A' ? -0.045 : 0.045;
      const laneMidX = (curr.x + next.x) / 2 + ((edgeIdx % 3) - 1) * 0.018;
      const wrapBusX = Math.min(0.71, curr.x + 0.095 + (edgeIdx % 2) * 0.018);
      const wrapChannelY = isFeedback
        ? 0.09 + (edgeIdx % 3) * 0.025
        : (curr.y + next.y) / 2;
      const targetInLaneX = Math.max(0.20, next.x - 0.09 - (edgeIdx % 2) * 0.015);

      wires.push({
        id: `wire_${fromNodeId}_${toNodeId}_${edge.inputPin}`,
        fromId: curr.id,
        toId: next.id,
        isHigh: curr.isHigh,
        isFeedback,
        color: isFeedback ? '#fbbf24' : (curr.isHigh ? '#38bdf8' : '#334155'),
        path: routesBackward
          ? [
              { x: curr.x + 0.06, y: curr.y },
              { x: wrapBusX, y: curr.y },
              { x: wrapBusX, y: wrapChannelY },
              { x: targetInLaneX, y: wrapChannelY },
              { x: targetInLaneX, y: next.y + pinYOffset },
              { x: next.x - 0.06, y: next.y + pinYOffset }
            ]
          : [
              { x: curr.x + 0.06, y: curr.y },
              { x: laneMidX, y: curr.y },
              { x: laneMidX, y: next.y + pinYOffset },
              { x: next.x - 0.06, y: next.y + pinYOffset }
            ]
      });
    });
  }

  private static appendPorinInputWires(
    ctx: IWireRouterContext,
    wires: ICircuitWire[],
    drivenPins: ReadonlySet<string>
  ): void {
    const gateNodes = ctx.nodes.filter(n => n.type === 'gate');
    gateNodes.forEach((gate, idx) => {
      const isUnary = gate.codonType === CodonType.GATE_NOT;
      const laneA = 0.21 + (idx % 3) * 0.015;
      const laneB = 0.25 + (idx % 3) * 0.015;

      if (!drivenPins.has(`${gate.id}:A`)) {
        const useToxin = isUnary && ctx.hasT;
        const srcId = useToxin ? 'porin_T' : (ctx.hasA ? 'porin_A' : (ctx.hasB ? 'porin_B' : null));
        if (srcId) {
          const srcY = srcId === 'porin_T' ? ctx.porinYMap.T : (srcId === 'porin_A' ? ctx.porinYMap.A : ctx.porinYMap.B);
          const isHigh = srcId === 'porin_T' ? ctx.tActive : (srcId === 'porin_A' ? ctx.aActive : ctx.bActive);
          const color = srcId === 'porin_T' ? '#f43f5e' : (srcId === 'porin_A' ? '#f59e0b' : '#06b6d4');
          const yOff = isUnary ? 0 : -0.045;
          wires.push({
            id: `wire_${srcId}_${gate.id}_A`,
            fromId: srcId,
            toId: gate.id,
            isHigh,
            isFeedback: false,
            color,
            path: [
              { x: 0.16, y: srcY },
              { x: laneA, y: srcY },
              { x: laneA, y: gate.y + yOff },
              { x: gate.x - 0.06, y: gate.y + yOff }
            ]
          });
        }
      }

      if (!isUnary && !drivenPins.has(`${gate.id}:B`)) {
        const srcId = ctx.hasB ? 'porin_B' : (ctx.hasA ? 'porin_A' : null);
        if (srcId) {
          const srcY = srcId === 'porin_B' ? ctx.porinYMap.B : ctx.porinYMap.A;
          const isHigh = srcId === 'porin_B' ? ctx.bActive : ctx.aActive;
          const color = srcId === 'porin_B' ? '#06b6d4' : '#f59e0b';
          wires.push({
            id: `wire_${srcId}_${gate.id}_B`,
            fromId: srcId,
            toId: gate.id,
            isHigh,
            isFeedback: false,
            color,
            path: [
              { x: 0.16, y: srcY },
              { x: laneB, y: srcY },
              { x: laneB, y: gate.y + 0.045 },
              { x: gate.x - 0.06, y: gate.y + 0.045 }
            ]
          });
        }
      }
    });
  }

  private static appendSinkOutputWires(
    ctx: IWireRouterContext,
    wires: ICircuitWire[],
    outgoingGates: ReadonlySet<string>
  ): void {
    const gateNodes = ctx.nodes.filter(n => n.type === 'gate');
    const terminalGates = gateNodes.filter(g => !outgoingGates.has(g.id));
    const finalGate = gateNodes[gateNodes.length - 1];
    const roots = terminalGates.length > 0 ? terminalGates : (finalGate ? [finalGate] : []);

    const hasSeptumNode = ctx.hasSeptum || ctx.nodes.some(n => n.id === 'sink_septum');

    roots.forEach((root, idx) => {
      const busX = 0.74 + (idx % 3) * 0.022;
      if (ctx.hasBattery || ctx.gates.length > 0) {
        const isHigh = root.id === finalGate?.id ? ctx.primaryActive : root.isHigh;
        wires.push({
          id: `wire_${root.id}_battery`,
          fromId: root.id,
          toId: 'sink_battery',
          isHigh,
          isFeedback: false,
          color: isHigh ? '#10b981' : '#334155',
          path: [
            { x: root.x + 0.06, y: root.y },
            { x: busX, y: root.y },
            { x: busX, y: 0.38 },
            { x: 0.88, y: 0.38 }
          ]
        });
      }
    });

    if (hasSeptumNode && finalGate) {
      wires.push({
        id: 'wire_out_septum',
        fromId: finalGate.id,
        toId: 'sink_septum',
        isHigh: ctx.primaryActive,
        isFeedback: false,
        color: ctx.primaryActive ? '#818cf8' : '#334155',
        path: [
          { x: finalGate.x + 0.06, y: finalGate.y },
          { x: 0.78, y: finalGate.y },
          { x: 0.78, y: 0.68 },
          { x: 0.88, y: 0.68 }
        ]
      });
    }
  }

  private static routeDirectDiffusionWires(ctx: IWireRouterContext): ICircuitWire[] {
    if (!ctx.hasA || !ctx.hasB) return [];
    return [
      {
        id: 'wire_direct_A',
        fromId: 'porin_A',
        toId: 'sink_battery',
        isHigh: ctx.aActive && ctx.bActive,
        isFeedback: false,
        color: '#f59e0b',
        path: [{ x: 0.16, y: ctx.porinYMap.A }, { x: 0.5, y: 0.34 }, { x: 0.82, y: 0.38 }]
      },
      {
        id: 'wire_direct_B',
        fromId: 'porin_B',
        toId: 'sink_battery',
        isHigh: ctx.aActive && ctx.bActive,
        isFeedback: false,
        color: '#06b6d4',
        path: [{ x: 0.16, y: ctx.porinYMap.B }, { x: 0.5, y: 0.42 }, { x: 0.82, y: 0.38 }]
      }
    ];
  }
}
