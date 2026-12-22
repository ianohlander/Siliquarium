/**
 * BooleanGA-Synced Classical Quine-McCluskey Minimizer (1..6 variables with don't-cares).
 * Computes exact prime implicants, essential prime implicants, greedy set cover,
 * and analytical CMOS baseline metrics (gateCount, transistorCount, logicDepth).
 */

export interface IQuineMcCluskeyOptions {
  readonly numVars: number;
  readonly minterms: readonly number[];
  readonly dontCares?: readonly number[];
}

export interface IQuineMcCluskeyResult {
  readonly primeImplicants: readonly string[];
  readonly selectedImplicants: readonly string[];
  readonly expression: string;
  readonly gateCount: number;
  readonly transistorCount: number;
  readonly logicDepth: number;
}

interface IImplicantTerm {
  readonly pattern: string;
  readonly covers: ReadonlySet<number>;
}

export class QuineMcCluskey {
  public static minimize(opts: IQuineMcCluskeyOptions): IQuineMcCluskeyResult {
    const n = Math.max(1, Math.min(6, opts.numVars));
    const uniqueMinterms = Array.from(new Set(opts.minterms)).sort((a, b) => a - b);
    if (uniqueMinterms.length === 0) {
      return { primeImplicants: [], selectedImplicants: [], expression: '0', gateCount: 0, transistorCount: 0, logicDepth: 0 };
    }
    const allTerms = Array.from(new Set([...uniqueMinterms, ...(opts.dontCares ?? [])]));
    const primes = QuineMcCluskey.findPrimeImplicants(allTerms, n);
    const selected = QuineMcCluskey.selectCover(primes, uniqueMinterms);
    const patterns = selected.map(t => t.pattern);
    const metrics = QuineMcCluskey.computeCmosMetrics(patterns);

    return {
      primeImplicants: primes.map(p => p.pattern),
      selectedImplicants: patterns,
      expression: QuineMcCluskey.formatSop(patterns),
      gateCount: metrics.gateCount,
      transistorCount: metrics.transistorCount,
      logicDepth: metrics.logicDepth
    };
  }

  private static findPrimeImplicants(terms: readonly number[], numVars: number): IImplicantTerm[] {
    let current: IImplicantTerm[] = terms.map(m => ({
      pattern: m.toString(2).padStart(numVars, '0'),
      covers: new Set<number>([m])
    }));
    const primes = new Map<string, IImplicantTerm>();

    while (current.length > 0) {
      const step = QuineMcCluskey.combineLayer(current);
      for (let i = 0; i < current.length; i++) {
        if (!step.used.has(i)) primes.set(current[i].pattern, current[i]);
      }
      current = Array.from(step.nextMap.values());
    }
    return Array.from(primes.values());
  }

  private static combineLayer(current: readonly IImplicantTerm[]): {
    readonly nextMap: Map<string, IImplicantTerm>;
    readonly used: Set<number>;
  } {
    const nextMap = new Map<string, IImplicantTerm>();
    const used = new Set<number>();
    for (let i = 0; i < current.length; i++) {
      QuineMcCluskey.mergeIndexAgainstRest(current, i, used, nextMap);
    }
    return { nextMap, used };
  }

  private static mergeIndexAgainstRest(
    current: readonly IImplicantTerm[],
    i: number,
    used: Set<number>,
    nextMap: Map<string, IImplicantTerm>
  ): void {
    for (let j = i + 1; j < current.length; j++) {
      const merged = QuineMcCluskey.tryMerge(current[i], current[j]);
      if (!merged) continue;
      used.add(i);
      used.add(j);
      nextMap.set(merged.pattern, merged);
    }
  }

  private static tryMerge(a: IImplicantTerm, b: IImplicantTerm): IImplicantTerm | null {
    let diffs = 0;
    let out = '';
    for (let i = 0; i < a.pattern.length; i++) {
      if (a.pattern[i] === b.pattern[i]) {
        out += a.pattern[i];
      } else {
        diffs++;
        if (diffs > 1) return null;
        out += '-';
      }
    }
    if (diffs !== 1) return null;
    const covers = new Set<number>(a.covers);
    for (const m of b.covers) covers.add(m);
    return { pattern: out, covers };
  }

  private static selectCover(primes: readonly IImplicantTerm[], minterms: readonly number[]): IImplicantTerm[] {
    const uncovered = new Set<number>(minterms);
    const chosen: IImplicantTerm[] = [];
    const chosenPatterns = new Set<string>();

    QuineMcCluskey.pickEssentialImplicants({ primes, minterms, uncovered, chosen, chosenPatterns });
    while (uncovered.size > 0) {
      const best = QuineMcCluskey.findBestGreedyImplicant(primes, chosenPatterns, uncovered);
      if (!best) break;
      chosen.push(best);
      chosenPatterns.add(best.pattern);
      for (const c of best.covers) uncovered.delete(c);
    }
    return chosen;
  }

  private static pickEssentialImplicants(ctx: {
    readonly primes: readonly IImplicantTerm[];
    readonly minterms: readonly number[];
    readonly uncovered: Set<number>;
    readonly chosen: IImplicantTerm[];
    readonly chosenPatterns: Set<string>;
  }): void {
    for (const m of ctx.minterms) {
      const covering = ctx.primes.filter(p => p.covers.has(m));
      if (covering.length !== 1 || ctx.chosenPatterns.has(covering[0].pattern)) continue;
      const epi = covering[0];
      ctx.chosen.push(epi);
      ctx.chosenPatterns.add(epi.pattern);
      for (const c of epi.covers) ctx.uncovered.delete(c);
    }
  }

  private static findBestGreedyImplicant(
    primes: readonly IImplicantTerm[],
    chosenPatterns: ReadonlySet<string>,
    uncovered: ReadonlySet<number>
  ): IImplicantTerm | null {
    let best: IImplicantTerm | null = null;
    let bestGain = 0;
    for (const p of primes) {
      if (chosenPatterns.has(p.pattern)) continue;
      const gain = QuineMcCluskey.countUncovered(p.covers, uncovered);
      if (gain > bestGain) {
        bestGain = gain;
        best = p;
      }
    }
    return best;
  }

  private static countUncovered(covers: ReadonlySet<number>, uncovered: ReadonlySet<number>): number {
    let count = 0;
    for (const c of covers) if (uncovered.has(c)) count++;
    return count;
  }

  private static computeCmosMetrics(patterns: readonly string[]): {
    readonly gateCount: number;
    readonly transistorCount: number;
    readonly logicDepth: number;
  } {
    if (QuineMcCluskey.isTrivialCover(patterns)) {
      return { gateCount: 0, transistorCount: 0, logicDepth: 0 };
    }
    const stats = QuineMcCluskey.tallyPatternGates(patterns);
    const orGates = patterns.length > 1 ? 1 : 0;
    const orTransistors = orGates > 0 ? 2 * patterns.length + 2 : 0;
    const logicDepth = (stats.notGates > 0 ? 1 : 0) + (stats.andGates > 0 ? 1 : 0) + orGates;
    return {
      gateCount: stats.notGates + stats.andGates + orGates,
      transistorCount: stats.transistors + orTransistors,
      logicDepth
    };
  }

  private static isTrivialCover(patterns: readonly string[]): boolean {
    if (patterns.length === 0) return true;
    return patterns.length === 1 && !patterns[0].includes('0') && !patterns[0].includes('1');
  }

  private static tallyPatternGates(patterns: readonly string[]): {
    readonly notGates: number;
    readonly andGates: number;
    readonly transistors: number;
  } {
    const invertedVars = new Set<number>();
    let andGates = 0;
    let transistors = 0;
    for (const pat of patterns) {
      const literals = QuineMcCluskey.countPatternLiterals(pat, invertedVars);
      if (literals > 1) {
        andGates++;
        transistors += 2 * literals + 2;
      }
    }
    const notGates = invertedVars.size;
    return { notGates, andGates, transistors: transistors + notGates * 2 };
  }

  private static countPatternLiterals(pat: string, invertedVars: Set<number>): number {
    let literals = 0;
    for (let i = 0; i < pat.length; i++) {
      if (pat[i] === '0') { invertedVars.add(i); literals++; }
      else if (pat[i] === '1') literals++;
    }
    return literals;
  }

  private static formatSop(patterns: readonly string[]): string {
    if (patterns.length === 0) return '0';
    return patterns
      .map(pat => {
        const lits: string[] = [];
        for (let i = 0; i < pat.length; i++) {
          if (pat[i] === '1') lits.push(`IN${i}`);
          else if (pat[i] === '0') lits.push(`!IN${i}`);
        }
        return lits.length > 0 ? lits.join('&') : '1';
      })
      .join(' | ');
  }
}
