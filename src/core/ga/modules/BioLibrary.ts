/**
 * BooleanGA-Synced Chronological BioLibrary & Ohno Paralogue Duplicator.
 * Manages evolved callable modules and enforces Red Line 2 (oldest eligible first).
 */

import {
  BioModuleRegistry,
  IBioModuleSpec,
  IRegisteredBioModule
} from './BioModuleRegistry.js';

export class BioLibrary {
  private readonly entries: IBioModuleSpec[] = [];
  private paralogCounter: number = 0;

  public addModule(spec: IBioModuleSpec): void {
    const verifier = this.buildCallableRegistry();
    verifier.register(spec);
    this.entries.push(spec);
  }

  public getEntries(): readonly IBioModuleSpec[] {
    return this.entries;
  }

  public buildCallableRegistry(): BioModuleRegistry {
    const registry = new BioModuleRegistry();
    for (const spec of this.entries) {
      registry.register(spec);
    }
    return registry;
  }

  public duplicateParalogue(moduleId: string): IBioModuleSpec {
    const original = this.entries.find(e => e.id === moduleId);
    if (!original) {
      throw new Error(`Module not found in BioLibrary: ${moduleId}`);
    }
    this.paralogCounter++;
    const paralog: IBioModuleSpec = {
      ...original,
      id: `${original.id}_PARALOG_${this.paralogCounter}`,
      name: `${original.name}_P${this.paralogCounter}`,
      tier: 'ohno_paralog',
      paralogParentId: original.id
    };
    this.entries.push(paralog);
    return paralog;
  }

  public listBoundSlots(): readonly (IRegisteredBioModule | null)[] {
    const reg = this.buildCallableRegistry();
    const out: (IRegisteredBioModule | null)[] = [];
    for (let i = 0; i < BioModuleRegistry.MAX_SLOTS; i++) {
      const slot = reg.getSlot(i);
      out.push(slot ? reg.getModule(slot.id) : null);
    }
    return out;
  }
}
