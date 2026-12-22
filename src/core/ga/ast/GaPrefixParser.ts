/**
 * BooleanGA-Synced Greedy Multi-Fragment Polish Prefix AST Parser.
 * Parses linear 6-bit codon token streams into AST fragments and isolates introns.
 */

import { IGaToken } from '../codons/GaCodonTranslator.js';
import {
  BinaryOpNode,
  CallModuleNode,
  GaAstNode,
  UnaryOpNode,
  VariableNode
} from './GaAstNode.js';

export interface IPrefixParseStep {
  readonly node: GaAstNode;
  readonly nextIndex: number;
}

export interface IPrefixParseAllResult {
  readonly fragments: readonly GaAstNode[];
  readonly primaryAst: GaAstNode | null;
  readonly expressedCodonIndices: ReadonlySet<number>;
  readonly intronCodonIndices: readonly number[];
}

export class GaPrefixParser {
  private static markExpressedRange(expressed: Set<number>, start: number, endExclusive: number): void {
    for (let i = start; i < endExclusive; i++) expressed.add(i);
  }

  public static parseAll(tokens: readonly IGaToken[]): IPrefixParseAllResult {
    const fragments: GaAstNode[] = [];
    const expressed = new Set<number>();
    let cursor = 0;

    while (cursor < tokens.length) {
      const result = GaPrefixParser.parsePrefix(tokens, cursor);
      if (!result) {
        cursor++;
        continue;
      }
      fragments.push(result.node);
      GaPrefixParser.markExpressedRange(expressed, cursor, result.nextIndex);
      cursor = result.nextIndex;
    }

    const introns: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      if (!expressed.has(i)) introns.push(i);
    }

    return {
      fragments,
      primaryAst: GaPrefixParser.selectPrimaryAst(fragments),
      expressedCodonIndices: expressed,
      intronCodonIndices: introns
    };
  }

  public static parsePrefix(
    tokens: readonly IGaToken[],
    cursor: number
  ): IPrefixParseStep | null {
    if (cursor < 0 || cursor >= tokens.length) return null;
    const tok = tokens[cursor];
    if (tok.type === 'VAR') {
      return {
        node: new VariableNode(tok.value, { startCodonIndex: cursor, endCodonIndex: cursor }),
        nextIndex: cursor + 1
      };
    }
    if (tok.type === 'OP' && tok.value === 'NOT') {
      return GaPrefixParser.parseUnaryNot(tokens, cursor);
    }
    if (tok.type === 'OP' && (tok.value === 'AND' || tok.value === 'OR')) {
      return GaPrefixParser.parseBinaryOp(tokens, cursor, tok.value);
    }
    if (tok.type === 'MOD') {
      return GaPrefixParser.parseModuleCall(tokens, cursor, tok);
    }
    return null;
  }

  private static parseUnaryNot(
    tokens: readonly IGaToken[],
    cursor: number
  ): IPrefixParseStep | null {
    const child = GaPrefixParser.parsePrefix(tokens, cursor + 1);
    if (!child) return null;
    const span = { startCodonIndex: cursor, endCodonIndex: child.nextIndex - 1 };
    return { node: new UnaryOpNode(child.node, span), nextIndex: child.nextIndex };
  }

  private static parseBinaryOp(
    tokens: readonly IGaToken[],
    cursor: number,
    op: 'AND' | 'OR'
  ): IPrefixParseStep | null {
    const left = GaPrefixParser.parsePrefix(tokens, cursor + 1);
    if (!left) return null;
    const right = GaPrefixParser.parsePrefix(tokens, left.nextIndex);
    if (!right) return null;
    const span = { startCodonIndex: cursor, endCodonIndex: right.nextIndex - 1 };
    return { node: new BinaryOpNode(op, left.node, right.node, span), nextIndex: right.nextIndex };
  }

  private static parseModuleCall(
    tokens: readonly IGaToken[],
    cursor: number,
    tok: IGaToken
  ): IPrefixParseStep | null {
    const arity = Math.max(1, Number(tok.arity) || 2);
    const args: GaAstNode[] = [];
    let next = cursor + 1;
    for (let i = 0; i < arity; i++) {
      const arg = GaPrefixParser.parsePrefix(tokens, next);
      if (!arg) return null;
      args.push(arg.node);
      next = arg.nextIndex;
    }
    const span = { startCodonIndex: cursor, endCodonIndex: next - 1 };
    const meta = {
      slotIndex: tok.slotIndex ?? 0,
      moduleId: tok.moduleId ?? tok.value,
      moduleName: tok.moduleName ?? tok.value,
      outputName: tok.outputName ?? 'OUT'
    };
    return { node: new CallModuleNode(meta, args, span), nextIndex: next };
  }

  private static selectPrimaryAst(fragments: readonly GaAstNode[]): GaAstNode | null {
    let best: GaAstNode | null = null;
    for (const frag of fragments) {
      if (!best || frag.nodeCount > best.nodeCount) {
        best = frag;
      }
    }
    return best;
  }
}
