/**
 * BooleanGA-Synced Universal Invariant 64-Codon Table.
 * Enforces Howard Pattee's Epistemic Cut: permanently frozen at build time.
 * Dynamic runtime mutation or task-specific re-weighting is prohibited.
 */

export type GaCodonTokenType = 'OP' | 'VAR' | 'JUNK' | 'MOD';
export type GaOpValue = 'AND' | 'OR' | 'NOT';

export interface IGaCodonEntry {
  readonly index: number;
  readonly bits: string;
  readonly type: Exclude<GaCodonTokenType, 'MOD'>;
  readonly value: string;
}

interface ICodonGroupSpec {
  readonly count: number;
  readonly type: Exclude<GaCodonTokenType, 'MOD'>;
  readonly value: string;
}

const CODON_SPECS: readonly ICodonGroupSpec[] = [
  { count: 8, type: 'OP', value: 'AND' },
  { count: 8, type: 'OP', value: 'OR' },
  { count: 4, type: 'OP', value: 'NOT' },
  { count: 4, type: 'VAR', value: 'IN0' },
  { count: 4, type: 'VAR', value: 'IN1' },
  { count: 4, type: 'VAR', value: 'IN2' },
  { count: 4, type: 'VAR', value: 'IN3' },
  { count: 4, type: 'VAR', value: 'IN4' },
  { count: 2, type: 'VAR', value: 'IN5' },
  { count: 2, type: 'VAR', value: 'IN6' },
  { count: 2, type: 'VAR', value: 'IN7' },
  { count: 2, type: 'VAR', value: 'T0' },
  { count: 2, type: 'VAR', value: 'T1' },
  { count: 2, type: 'VAR', value: 'T2' },
  { count: 2, type: 'VAR', value: 'T3' },
  { count: 2, type: 'VAR', value: 'T4' },
  { count: 2, type: 'VAR', value: 'T5' },
  { count: 6, type: 'JUNK', value: 'INTRON' }
];

function appendCodonGroup(entries: IGaCodonEntry[], startIdx: number, spec: ICodonGroupSpec): number {
  let idx = startIdx;
  for (let k = 0; k < spec.count; k++) {
    entries.push(Object.freeze({ index: idx, bits: idx.toString(2).padStart(6, '0'), type: spec.type, value: spec.value }));
    idx++;
  }
  return idx;
}

function buildInvariantTable(): readonly IGaCodonEntry[] {
  const entries: IGaCodonEntry[] = [];
  let idx = 0;
  for (const spec of CODON_SPECS) {
    idx = appendCodonGroup(entries, idx, spec);
  }
  return Object.freeze(entries);
}

const INVARIANT_TABLE: readonly IGaCodonEntry[] = buildInvariantTable();

export class GaCodonTable {
  public static readonly CODON_COUNT = 64;
  public static readonly BITS_PER_CODON = 6;

  public static getEntry(index: number): IGaCodonEntry {
    return INVARIANT_TABLE[(index >>> 0) & 0x3f];
  }

  public static getEntryByBits(sixBits: string): IGaCodonEntry {
    const idx = parseInt(sixBits, 2);
    if (Number.isNaN(idx)) return INVARIANT_TABLE[63];
    return INVARIANT_TABLE[idx & 0x3f];
  }

  public static getAllEntries(): readonly IGaCodonEntry[] {
    return INVARIANT_TABLE;
  }

  /**
   * Intentional no-op enforcing Howard Pattee's Epistemic Cut:
   * the 64-codon genetic code is permanently frozen at build time.
   */
  public static setActiveVariables(_vars: readonly string[]): void {
    // Deliberate no-op
  }
}
