/**
 * Siliquarium Local Pore Chemistry Field.
 * Models local resource depletion by dense colonies (producing physical NFDS)
 * and diffusible quorum-sensing pheromones across adjacent 3D hex pores.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';

export interface IPoreChemistryState {
  depletionA: number;
  depletionB: number;
  depletionC: number;
  depletionD: number;
  quorumSignal: number;
}

export class LocalChemistryField {
  private readonly states = new Map<string, IPoreChemistryState>();
  private readonly regenRate: number;
  private readonly quorumDecay: number;
  private readonly quorumDiffusion: number;

  constructor(opts: {
    readonly regenRate?: number;
    readonly quorumDecay?: number;
    readonly quorumDiffusion?: number;
  } = {}) {
    this.regenRate = opts.regenRate ?? 0.08;
    this.quorumDecay = opts.quorumDecay ?? 0.15;
    this.quorumDiffusion = opts.quorumDiffusion ?? 0.20;
  }

  public getState(coord: HexCoord3D): Readonly<IPoreChemistryState> {
    return this.states.get(coord.toKey()) ?? {
      depletionA: 0, depletionB: 0, depletionC: 0, depletionD: 0, quorumSignal: 0
    };
  }

  public recordConsumption(
    coord: HexCoord3D,
    deltas: { readonly a?: number; readonly b?: number; readonly c?: number; readonly d?: number }
  ): void {
    const st = this.getOrCreate(coord.toKey());
    st.depletionA = Math.min(1, st.depletionA + (deltas.a ?? 0));
    st.depletionB = Math.min(1, st.depletionB + (deltas.b ?? 0));
    st.depletionC = Math.min(1, st.depletionC + (deltas.c ?? 0));
    st.depletionD = Math.min(1, st.depletionD + (deltas.d ?? 0));
  }

  public secreteQuorum(coord: HexCoord3D, amount: number): void {
    const st = this.getOrCreate(coord.toKey());
    st.quorumSignal = Math.min(1, st.quorumSignal + Math.max(0, amount));
  }

  public stepField(): void {
    const quorumSpread = new Map<string, number>();
    for (const [key, st] of this.states.entries()) {
      st.depletionA = Math.max(0, st.depletionA - this.regenRate);
      st.depletionB = Math.max(0, st.depletionB - this.regenRate);
      st.depletionC = Math.max(0, st.depletionC - this.regenRate);
      st.depletionD = Math.max(0, st.depletionD - this.regenRate);
      this.diffuseQuorumFrom(key, st, quorumSpread);
    }
    this.applyQuorumSpread(quorumSpread);
    this.pruneInactiveEntries();
  }

  private diffuseQuorumFrom(
    key: string,
    st: IPoreChemistryState,
    quorumSpread: Map<string, number>
  ): void {
    if (st.quorumSignal <= 0.005) {
      st.quorumSignal = 0;
      return;
    }
    const share = (st.quorumSignal * this.quorumDiffusion) / 6;
    st.quorumSignal = Math.max(0, st.quorumSignal * (1 - this.quorumDecay - this.quorumDiffusion));
    const [q, r, z] = key.split(',').map(Number);
    const coord = new HexCoord3D(q, r, z);
    for (const n of coord.getPlanarNeighbors()) {
      const nk = n.toKey();
      quorumSpread.set(nk, (quorumSpread.get(nk) ?? 0) + share);
    }
  }

  private applyQuorumSpread(quorumSpread: ReadonlyMap<string, number>): void {
    for (const [nk, val] of quorumSpread.entries()) {
      const st = this.getOrCreate(nk);
      st.quorumSignal = Math.min(1, st.quorumSignal + val);
    }
  }

  private pruneInactiveEntries(): void {
    for (const [key, st] of this.states.entries()) {
      const total = st.depletionA + st.depletionB + st.depletionC + st.depletionD + st.quorumSignal;
      if (total < 1e-4) this.states.delete(key);
    }
  }

  public exportState(): readonly [string, IPoreChemistryState][] {
    return Array.from(this.states.entries()).map(([k, v]) => [k, { ...v }]);
  }

  public importState(entries: readonly [string, IPoreChemistryState][]): void {
    this.states.clear();
    for (const [k, v] of entries) this.states.set(k, { ...v });
  }

  private getOrCreate(key: string): IPoreChemistryState {
    let st = this.states.get(key);
    if (!st) {
      st = { depletionA: 0, depletionB: 0, depletionC: 0, depletionD: 0, quorumSignal: 0 };
      this.states.set(key, st);
    }
    return st;
  }
}
