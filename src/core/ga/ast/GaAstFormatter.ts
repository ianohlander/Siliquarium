/**
 * BooleanGA-Synced AST Formatter & Structural Inspection Utilities.
 * Formats ASTs into infix/prefix strings, collects variables, and expands operon channels.
 */

import {
  BinaryOpNode,
  CallModuleNode,
  GaAstNode,
  UnaryOpNode
} from './GaAstNode.js';

export class GaAstFormatter {
  public static toInfix(node: GaAstNode | null): string {
    if (!node) return 'EMPTY';
    if (node.kind === 'VAR') return node.name;
    if (node.kind === 'CONST') return node.value ? '1' : '0';
    return GaAstFormatter.formatCompoundInfix(node);
  }

  private static formatCompoundInfix(node: BinaryOpNode | UnaryOpNode | CallModuleNode): string {
    if (node.kind === 'UNARY_OP') return `(!${GaAstFormatter.toInfix(node.child)})`;
    if (node.kind === 'BINARY_OP') {
      const sym = node.op === 'AND' ? '&' : '|';
      return `(${GaAstFormatter.toInfix(node.left)} ${sym} ${GaAstFormatter.toInfix(node.right)})`;
    }
    return `${node.meta.moduleName}(${node.args.map(a => GaAstFormatter.toInfix(a)).join(', ')})`;
  }

  public static toPrefix(node: GaAstNode | null): string {
    if (!node) return 'EMPTY';
    if (node.kind === 'VAR') return node.name;
    if (node.kind === 'CONST') return node.value ? '1' : '0';
    if (node.kind === 'UNARY_OP') return `NOT ${GaAstFormatter.toPrefix(node.child)}`;
    if (node.kind === 'BINARY_OP') {
      return `${node.op} ${GaAstFormatter.toPrefix(node.left)} ${GaAstFormatter.toPrefix(node.right)}`;
    }
    const args = node.args.map(a => GaAstFormatter.toPrefix(a)).join(' ');
    return `${node.meta.moduleId} ${args}`;
  }

  public static collectVariables(node: GaAstNode | null, out: Set<string> = new Set()): Set<string> {
    if (!node) return out;
    if (node.kind === 'VAR') {
      out.add(node.name);
      return out;
    }
    if (node.kind === 'UNARY_OP') {
      return GaAstFormatter.collectVariables(node.child, out);
    }
    if (node.kind === 'BINARY_OP') {
      GaAstFormatter.collectVariables(node.left, out);
      return GaAstFormatter.collectVariables(node.right, out);
    }
    if (node.kind === 'CALL_MOD') {
      for (const arg of node.args) GaAstFormatter.collectVariables(arg, out);
    }
    return out;
  }

  public static expandOperonChannels(
    node: GaAstNode,
    channelAstMap: Readonly<Record<string, GaAstNode>>,
    maxDepth: number = 12
  ): GaAstNode {
    if (maxDepth <= 0) return node;
    if (node.kind === 'VAR') {
      const mapped = channelAstMap[node.name];
      if (!mapped) return node;
      return GaAstFormatter.expandOperonChannels(mapped, channelAstMap, maxDepth - 1);
    }
    if (node.kind === 'UNARY_OP') {
      const child = GaAstFormatter.expandOperonChannels(node.child, channelAstMap, maxDepth - 1);
      return new UnaryOpNode(child, node.span);
    }
    if (node.kind === 'BINARY_OP') {
      const left = GaAstFormatter.expandOperonChannels(node.left, channelAstMap, maxDepth - 1);
      const right = GaAstFormatter.expandOperonChannels(node.right, channelAstMap, maxDepth - 1);
      return new BinaryOpNode(node.op, left, right, node.span);
    }
    if (node.kind === 'CALL_MOD') {
      const args = node.args.map(a => GaAstFormatter.expandOperonChannels(a, channelAstMap, maxDepth - 1));
      return new CallModuleNode(node.meta, args, node.span);
    }
    return node;
  }
}
