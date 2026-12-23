/**
 * Siliquarium Open-Ended Ecological Toolkit Vault.
 * Allows genuinely surviving vent lineages to crystallize functional AST fragments
 * into callable MOD0..MOD3 toolkit subroutines without any target truth tables (I_+ = 0).
 */

import { GaPrefixParser } from '../ast/GaPrefixParser.js';
import { GaCodonTranslator } from '../codons/GaCodonTranslator.js';
import { BioLibrary } from '../modules/BioLibrary.js';
import {
  BioModuleRegistry,
  IBioModuleSpec,
  ModuleMutabilityTier
} from '../modules/BioModuleRegistry.js';

export interface IEcologicalCrystallizationRequest {
  readonly id: string;
  readonly name: string;
  readonly genotype: string;
  readonly generation: number;
  readonly ageTicks: number;
  readonly arity?: number;
  readonly tier?: ModuleMutabilityTier;
}

export class OpenEndedToolkitVault {
  private readonly library = new BioLibrary();
  private readonly minGenerations: number;
  private readonly minAgeTicks: number;

  constructor(opts: { readonly minGenerations?: number; readonly minAgeTicks?: number } = {}) {
    this.minGenerations = Math.max(1, opts.minGenerations ?? 3);
    this.minAgeTicks = Math.max(1, opts.minAgeTicks ?? 15);
  }

  public crystallizeFromSurvivor(req: IEcologicalCrystallizationRequest): IBioModuleSpec {
    this.assertSurvivalEligibility(req);
    const currentRegistry = this.library.buildCallableRegistry();
    const parsed = GaPrefixParser.parseAll(GaCodonTranslator.translateBitstring(req.genotype, currentRegistry));
    if (!parsed.primaryAst || parsed.primaryAst.nodeCount < 3) {
      throw new Error(`[Open-Ended Provenance] Survivor ${req.id} lacks a non-trivial composite AST (>= 3 nodes)`);
    }
    const spec = this.buildModuleSpec(req, parsed.primaryAst);
    this.library.addModule(spec);
    return spec;
  }

  private assertSurvivalEligibility(req: IEcologicalCrystallizationRequest): void {
    if (req.generation < this.minGenerations || req.ageTicks < this.minAgeTicks) {
      throw new Error(
        `[Open-Ended Provenance] Lineage ${req.id} must survive >= ${this.minGenerations} generations and >= ${this.minAgeTicks} ticks`
      );
    }
  }

  private buildModuleSpec(
    req: IEcologicalCrystallizationRequest,
    ast: NonNullable<ReturnType<typeof GaPrefixParser.parseAll>['primaryAst']>
  ): IBioModuleSpec {
    return {
      id: req.id,
      name: req.name,
      outputName: 'OUT',
      arity: Math.max(1, Math.min(4, req.arity ?? 2)),
      evolvedAtGen: req.generation,
      exactMatchRatio: 1.0,
      genotype: req.genotype,
      ast,
      tier: req.tier ?? 'pleiotropic_live'
    };
  }

  public duplicateParalogue(moduleId: string): IBioModuleSpec {
    return this.library.duplicateParalogue(moduleId);
  }

  public buildCallableRegistry(): BioModuleRegistry {
    return this.library.buildCallableRegistry();
  }

  public getRegisteredCount(): number {
    return this.library.getEntries().length;
  }
}
