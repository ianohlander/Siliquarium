/**
 * BooleanGA-Synced Track 3: BioHDL Dembski Ingress Linter.
 * Blocks host-math smuggling (Math.*, trig/transcendental/continuous functions,
 * float truth rows, DOM/eval leaks, and COMPOSITE_SMUGGLING inside modules[]).
 */

export interface IBioHdlOrganelleSpec {
  readonly id: string;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  readonly truthTable: readonly (readonly (0 | 1 | 'X' | 'x' | '-' | number | string)[])[];
}

export interface IBioHdlInstanceSpec {
  readonly instanceId: string;
  readonly targetId: string;
  readonly inputMap: Readonly<Record<string, string>>;
  readonly outputMap: Readonly<Record<string, string>>;
}

export interface IBioHdlCompositeModuleSpec {
  readonly id: string;
  readonly inputs: readonly string[];
  readonly outputs: readonly string[];
  readonly instances: readonly IBioHdlInstanceSpec[];
  readonly [extra: string]: unknown;
}

export interface IBioHdlSpec {
  readonly top_level: string;
  readonly organelles: readonly IBioHdlOrganelleSpec[];
  readonly modules?: readonly IBioHdlCompositeModuleSpec[];
}

export interface ILintViolation {
  readonly code: string;
  readonly message: string;
}

export interface ILintAuditResult {
  readonly passed: boolean;
  readonly violations: readonly ILintViolation[];
}

const HOST_MATH_PATTERN = /\b(Math\.[a-zA-Z0-9_]+|sin|cos|tan|atan2|exp|log|sqrt|pow|eval|Function|window|document)\b/;
const FORBIDDEN_COMPOSITE_KEYS = ['equation', 'expression', 'js', 'behavioral_truth_matrix'];

export class BioHdlDembskiLinter {
  public static audit(spec: IBioHdlSpec): ILintAuditResult {
    const violations: ILintViolation[] = [];
    if (HOST_MATH_PATTERN.test(JSON.stringify(spec))) {
      violations.push({
        code: 'HOST_MATH_OR_DOM_SMUGGLING',
        message: 'BioHDL spec contains forbidden host math, transcendental, eval, or DOM tokens.'
      });
    }
    for (const org of spec.organelles) {
      BioHdlDembskiLinter.auditOrganelleRows(org, violations);
    }
    for (const mod of spec.modules ?? []) {
      BioHdlDembskiLinter.auditCompositeModule(mod, violations);
    }
    return { passed: violations.length === 0, violations };
  }

  private static auditCompositeModule(
    mod: IBioHdlCompositeModuleSpec,
    violations: ILintViolation[]
  ): void {
    for (const key of FORBIDDEN_COMPOSITE_KEYS) {
      if (key in mod && mod[key] !== undefined) {
        violations.push({
          code: 'COMPOSITE_SMUGGLING',
          message: `Composite module "${mod.id}" contains forbidden inline logic key "${key}".`
        });
      }
    }
  }

  private static auditOrganelleRows(
    org: IBioHdlOrganelleSpec,
    violations: ILintViolation[]
  ): void {
    for (const row of org.truthTable) {
      const bad = BioHdlDembskiLinter.findInvalidCell(org.id, row);
      if (bad) {
        violations.push(bad);
        return;
      }
    }
  }

  private static findInvalidCell(
    orgId: string,
    row: readonly (0 | 1 | 'X' | 'x' | '-' | number | string)[]
  ): ILintViolation | null {
    for (const cell of row) {
      if (typeof cell === 'number' && cell !== 0 && cell !== 1) {
        return { code: 'FLOAT_OR_NONBINARY_TRUTH_ROW', message: `Organelle "${orgId}" contains non-binary numeric truth value: ${cell}` };
      }
      if (typeof cell === 'string' && !/^(0|1|x|X|-)$/.test(cell)) {
        return { code: 'INVALID_TRUTH_SYMBOL', message: `Organelle "${orgId}" contains invalid truth symbol: ${cell}` };
      }
    }
    return null;
  }
}
