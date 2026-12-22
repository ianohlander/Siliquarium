/**
 * BooleanGA-Synced AST Node Hierarchy.
 * Supports atomic Boolean primitives {AND, OR, NOT}, variables, constants,
 * and provenance-verified CALL_MOD subroutine nodes.
 */

export interface IAstSpan {
  readonly startCodonIndex: number;
  readonly endCodonIndex: number;
}

export interface ICallModuleMeta {
  readonly slotIndex: number;
  readonly moduleId: string;
  readonly moduleName: string;
  readonly outputName: string;
}

export class BinaryOpNode {
  public readonly kind = 'BINARY_OP' as const;
  public readonly op: 'AND' | 'OR';
  public readonly left: GaAstNode;
  public readonly right: GaAstNode;
  public readonly span: IAstSpan;
  public readonly nodeCount: number;
  public readonly depth: number;

  constructor(
    op: 'AND' | 'OR',
    left: GaAstNode,
    right: GaAstNode,
    span: IAstSpan
  ) {
    this.op = op;
    this.left = left;
    this.right = right;
    this.span = span;
    this.nodeCount = 1 + left.nodeCount + right.nodeCount;
    this.depth = 1 + Math.max(left.depth, right.depth);
  }
}

export class UnaryOpNode {
  public readonly kind = 'UNARY_OP' as const;
  public readonly op = 'NOT' as const;
  public readonly child: GaAstNode;
  public readonly span: IAstSpan;
  public readonly nodeCount: number;
  public readonly depth: number;

  constructor(child: GaAstNode, span: IAstSpan) {
    this.child = child;
    this.span = span;
    this.nodeCount = 1 + child.nodeCount;
    this.depth = 1 + child.depth;
  }
}

export class VariableNode {
  public readonly kind = 'VAR' as const;
  public readonly name: string;
  public readonly span: IAstSpan;
  public readonly nodeCount = 1;
  public readonly depth = 1;

  constructor(name: string, span: IAstSpan) {
    this.name = name;
    this.span = span;
  }
}

export class ConstantNode {
  public readonly kind = 'CONST' as const;
  public readonly value: boolean;
  public readonly span: IAstSpan;
  public readonly nodeCount = 1;
  public readonly depth = 1;

  constructor(value: boolean, span: IAstSpan) {
    this.value = value;
    this.span = span;
  }
}

export class CallModuleNode {
  public readonly kind = 'CALL_MOD' as const;
  public readonly meta: ICallModuleMeta;
  public readonly args: readonly GaAstNode[];
  public readonly arity: number;
  public readonly span: IAstSpan;
  public readonly nodeCount: number;
  public readonly depth: number;

  constructor(
    meta: ICallModuleMeta,
    args: readonly GaAstNode[],
    span: IAstSpan
  ) {
    this.meta = meta;
    this.args = Object.freeze([...args]);
    this.arity = args.length;
    this.span = span;
    let sumNodes = 1;
    let maxDepth = 0;
    for (const arg of args) {
      sumNodes += arg.nodeCount;
      if (arg.depth > maxDepth) maxDepth = arg.depth;
    }
    this.nodeCount = sumNodes;
    this.depth = 1 + maxDepth;
  }
}

export type GaAstNode =
  | BinaryOpNode
  | UnaryOpNode
  | VariableNode
  | ConstantNode
  | CallModuleNode;
