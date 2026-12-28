/**
 * Siliquarium Metazoan Signaling, Fast Nerve Conduction, Ocelli Optics & Morphogen Engine.
 * Models:
 * 1. Fast multi-hop directional bioelectric nerve conduction (up to 5 hops/tick through neural cells, 1T/hop)
 * 2. Geometric-optics directional photon ray-casting ("ocelli" eyespots, 4-pore line of sight blocked by basalt)
 * 3. Diffusible developmental morphogen gradients (Hox-like positional operon switching)
 * 4. Local mechanical acoustic ripples from contractile motion.
 * Strictly zero-DOM, deterministic, First-Law conserved, and blind to organism goals.
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { Pore, PoreState } from '../../core/domain/Pore.js';
import { CodonType } from '../../core/codons/CodonTable.js';
import { ThermodynamicLedger } from '../../core/physics/ThermodynamicLedger.js';

export interface IMetazoanFieldState {
  readonly morphogens: readonly [string, number][];
  readonly synapticPulses: readonly string[];
  readonly acousticRipples: readonly string[];
}

export class MetazoanSignalingEngine {
  public static readonly MAX_NERVE_HOPS = 5;
  public static readonly OCELLI_RAY_RANGE = 4;

  private readonly morphogenDecay: number;
  private readonly morphogenDiffusion: number;
  private readonly morphogens = new Map<string, number>();
  private synapticCurrent = new Set<string>();
  private synapticNext = new Set<string>();
  private acousticCurrent = new Set<string>();
  private acousticNext = new Set<string>();

  constructor(opts: {
    readonly morphogenDecay?: number;
    readonly morphogenDiffusion?: number;
  } = {}) {
    this.morphogenDecay = opts.morphogenDecay ?? 0.18;
    this.morphogenDiffusion = opts.morphogenDiffusion ?? 0.24;
  }

  public hasIncomingPulse(coord: HexCoord3D): boolean {
    return this.synapticCurrent.has(coord.toKey());
  }

  public hasAcousticRipple(coord: HexCoord3D): boolean {
    return this.acousticCurrent.has(coord.toKey());
  }

  public getMorphogenLevel(coord: HexCoord3D): number {
    return this.morphogens.get(coord.toKey()) ?? 0;
  }

  /**
   * Propagates a directional bioelectric pulse along the cell's polarity axis.
   * Travels up to MAX_NERVE_HOPS cells in 1 tick ONLY across cells expressing neural codons
   * (PORIN_SYNAPSE_RX or SYNAPSE_PULSE), charging 1T Landauer relay tax per hop.
   */
  public emitDirectionalPulse(sourcePore: Pore, ledger?: ThermodynamicLedger): boolean {
    const first = MetazoanSignalingEngine.selectPolarizedNeighbor(sourcePore);
    if (!first) return false;

    const visited = new Set<string>([sourcePore.coord.toKey(), first.coord.toKey()]);
    this.synapticNext.add(first.coord.toKey());

    let cursor = first;
    for (let hop = 1; hop < MetazoanSignalingEngine.MAX_NERVE_HOPS; hop++) {
      const relayCell = cursor.getResident();
      if (!relayCell || !MetazoanSignalingEngine.isNeuralRelayCell(relayCell.getSafe().getTape())) {
        break;
      }
      if (relayCell.getBattery().getEnergy() <= 1) break;
      const nextPore = MetazoanSignalingEngine.selectPolarizedNeighbor(cursor, visited);
      if (!nextPore) break;

      const burned = relayCell.getBattery().burnLandauer(1);
      if (burned > 0) ledger?.recordLandauerBurn(burned);

      visited.add(nextPore.coord.toKey());
      this.synapticNext.add(nextPore.coord.toKey());
      cursor = nextPore;
    }
    return true;
  }

  /**
   * Geometric-optics directional ray-cast ("ocelli" pigment-cup eyespot):
   * Walks up to OCELLI_RAY_RANGE pores along primaryDirection. Blocked by opaque basalt walls.
   * Returns true if a bright hydrothermal vent or high-energy bioluminescent cell lies in line of sight.
   */
  public static castDirectionalPhotonRay(
    sourcePore: Pore,
    poreMap: ReadonlyMap<string, Pore>,
    ventCoord: HexCoord3D
  ): boolean {
    const cell = sourcePore.getResident();
    if (!cell) return false;

    const dirIdx = cell.getMorphogeneticPlan().primaryDirection % HexCoord3D.PLANAR_DIRECTIONS.length;
    const [dq, dr] = HexCoord3D.PLANAR_DIRECTIONS[dirIdx];

    for (let step = 1; step <= MetazoanSignalingEngine.OCELLI_RAY_RANGE; step++) {
      const q = sourcePore.coord.q + dq * step;
      const r = sourcePore.coord.r + dr * step;
      const z = sourcePore.coord.z;
      if (q === ventCoord.q && r === ventCoord.r) return true;

      const hit = poreMap.get(`${q},${r},${z}`);
      if (!hit || hit.isBasalt()) return false; // Opaque basalt occludes line of sight
      const res = hit.getResident();
      if (res && res.getBattery().getEnergy() >= 85) return true;
    }
    return false;
  }

  public secreteMorphogen(coord: HexCoord3D, amount: number = 0.45): void {
    const key = coord.toKey();
    const next = Math.min(1, (this.morphogens.get(key) ?? 0) + Math.max(0, amount));
    this.morphogens.set(key, next);
  }

  public emitAcousticRipple(sourcePore: Pore): void {
    for (const neighbor of sourcePore.getNeighbors()) {
      this.acousticNext.add(neighbor.coord.toKey());
    }
  }

  public stepFields(): void {
    this.synapticCurrent = this.synapticNext;
    this.synapticNext = new Set<string>();
    this.acousticCurrent = this.acousticNext;
    this.acousticNext = new Set<string>();
    this.stepMorphogenDiffusion();
  }

  public reset(): void {
    this.morphogens.clear();
    this.synapticCurrent.clear();
    this.synapticNext.clear();
    this.acousticCurrent.clear();
    this.acousticNext.clear();
  }

  public exportState(): IMetazoanFieldState {
    return {
      morphogens: Array.from(this.morphogens.entries()),
      synapticPulses: Array.from(this.synapticCurrent),
      acousticRipples: Array.from(this.acousticCurrent)
    };
  }

  public importState(state: IMetazoanFieldState): void {
    this.reset();
    for (const [k, v] of state.morphogens) this.morphogens.set(k, v);
    for (const k of state.synapticPulses) this.synapticCurrent.add(k);
    for (const k of state.acousticRipples) this.acousticCurrent.add(k);
  }

  private stepMorphogenDiffusion(): void {
    const spread = new Map<string, number>();
    for (const [key, val] of this.morphogens.entries()) {
      if (val <= 0.005) {
        this.morphogens.delete(key);
        continue;
      }
      const share = (val * this.morphogenDiffusion) / 6;
      const retained = Math.max(0, val * (1 - this.morphogenDecay - this.morphogenDiffusion));
      this.morphogens.set(key, retained);
      const [q, r, z] = key.split(',').map(Number);
      const coord = new HexCoord3D(q, r, z);
      for (const n of coord.getPlanarNeighbors()) {
        const nk = n.toKey();
        spread.set(nk, (spread.get(nk) ?? 0) + share);
      }
    }
    for (const [nk, delta] of spread.entries()) {
      const next = Math.min(1, (this.morphogens.get(nk) ?? 0) + delta);
      if (next > 0.005) this.morphogens.set(nk, next);
    }
  }

  private static isNeuralRelayCell(tape: string): boolean {
    for (let i = 0; i + 6 <= tape.length; i += 6) {
      const idx = parseInt(tape.slice(i, i + 6), 2);
      if (idx === 20 || idx === 21 || idx === 46 || idx === 47) return true;
    }
    return false;
  }

  private static selectPolarizedNeighbor(sourcePore: Pore, exclude?: ReadonlySet<string>): Pore | null {
    const cell = sourcePore.getResident();
    if (!cell) return null;
    const occupied = sourcePore.getNeighbors().filter(
      p => p.getState() === PoreState.OCCUPIED && !(exclude?.has(p.coord.toKey()))
    );
    if (occupied.length === 0) return null;
    const dir = HexCoord3D.PLANAR_DIRECTIONS[cell.getMorphogeneticPlan().primaryDirection % 6];
    let best = occupied[0];
    let bestDot = -Infinity;
    for (const n of occupied) {
      const dot = (n.coord.q - sourcePore.coord.q) * dir[0] + (n.coord.r - sourcePore.coord.r) * dir[1];
      if (dot > bestDot) {
        bestDot = dot;
        best = n;
      }
    }
    return best;
  }
}

export { CodonType };
