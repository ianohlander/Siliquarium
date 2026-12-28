/**
 * Siliquarium Contractile Motility Engine.
 * Executes atomic, local, costly mechanical contractions when a cell fires ACTUATOR_CONTRACTILE:
 * 1. Bonded Mechanical Tension: Pulls up to MAX_CHAIN_SEGMENTS connected syncytial segments
 *    into pores vacated ahead of them, paying SEGMENT_DRAG_COST (2T) conserved waste heat per segment.
 * 2. Newtonian Wall Deflection: If the forward pore is solid basalt, deflects locally ±60° (blind to food/toxins).
 * 3. Active Collision Engulfment: Ramming an unarmored (EPS < 0.8) non-clonal cell transfers conserved energy/matter.
 * Strictly preserves First-Law conservation (Delta E = 0, Delta M = 0) and Zero Smuggling (I_+ = 0).
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { Pore, PoreState } from '../../core/domain/Pore.js';
import { ThermodynamicLedger } from '../../core/physics/ThermodynamicLedger.js';

export interface IContractileMoveEvent {
  readonly from: HexCoord3D;
  readonly to: HexCoord3D;
  readonly cellId: string;
  readonly pulledSegments?: number;
  readonly engulfedEnergy?: number;
}

export interface IContractionOptions {
  readonly ledger?: ThermodynamicLedger;
  readonly onMoved?: (from: Pore, to: Pore) => void;
}

export class ContractileMotilityEngine {
  public static readonly MAX_CHAIN_SEGMENTS = 12;
  public static readonly SEGMENT_DRAG_COST = 2;
  public static readonly EPS_ARMOR_THRESHOLD = 0.8;
  public static readonly ENGULF_ENERGY_CAP = 8;
  public static readonly ENGULF_MATTER_CAP = 2;

  public static executeContraction(
    sourcePore: Pore,
    optionsOrCallback?: IContractionOptions | ((from: Pore, to: Pore) => void)
  ): IContractileMoveEvent | null {
    const cell = sourcePore.getResident();
    if (!cell) return null;

    const opts: IContractionOptions = typeof optionsOrCallback === 'function'
      ? { onMoved: optionsOrCallback }
      : (optionsOrCallback ?? {});

    const target = ContractileMotilityEngine.selectForwardOrDeflectedTarget(sourcePore);
    if (!target) {
      return ContractileMotilityEngine.tryCollisionEngulfment(sourcePore, opts.ledger);
    }

    const syncId = cell.getSyncytiumId();
    const trailingChain = syncId
      ? ContractileMotilityEngine.collectBondedTrail(sourcePore, syncId)
      : [];

    sourcePore.clearResident();
    if (!target.setResident(cell)) {
      sourcePore.setResident(cell);
      return null;
    }
    opts.onMoved?.(sourcePore, target);

    const pulledSegments = ContractileMotilityEngine.pullTrailingChain(
      sourcePore,
      trailingChain,
      opts
    );

    return {
      from: sourcePore.coord,
      to: target.coord,
      cellId: cell.getId(),
      pulledSegments
    };
  }

  private static pullTrailingChain(
    firstVacated: Pore,
    chain: readonly Pore[],
    opts: IContractionOptions
  ): number {
    let vacated = firstVacated;
    let pulled = 0;

    for (const segPore of chain) {
      const segCell = segPore.getResident();
      if (!segCell) break;
      if (segCell.getBattery().getEnergy() <= ContractileMotilityEngine.SEGMENT_DRAG_COST) {
        break; // Physical drag stalls pull if segment cannot pay mechanical energy cost
      }

      const burned = segCell.getBattery().burnLandauer(ContractileMotilityEngine.SEGMENT_DRAG_COST);
      if (burned > 0) opts.ledger?.recordLandauerBurn(burned);

      segPore.clearResident();
      if (!vacated.setResident(segCell)) {
        segPore.setResident(segCell);
        break;
      }
      opts.onMoved?.(segPore, vacated);
      vacated = segPore;
      pulled++;
    }

    return pulled;
  }

  private static collectBondedTrail(headPore: Pore, syncId: string): Pore[] {
    const trail: Pore[] = [];
    const visited = new Set<string>([headPore.coord.toKey()]);
    let cursor = headPore;

    while (trail.length < ContractileMotilityEngine.MAX_CHAIN_SEGMENTS - 1) {
      const nextSeg = cursor.getNeighbors().find(n => {
        if (visited.has(n.coord.toKey()) || n.getState() !== PoreState.OCCUPIED) return false;
        const r = n.getResident();
        return r !== null && r.getSyncytiumId() === syncId;
      });
      if (!nextSeg) break;
      visited.add(nextSeg.coord.toKey());
      trail.push(nextSeg);
      cursor = nextSeg;
    }
    return trail;
  }

  private static tryCollisionEngulfment(
    sourcePore: Pore,
    _ledger?: ThermodynamicLedger
  ): IContractileMoveEvent | null {
    const attacker = sourcePore.getResident();
    if (!attacker) return null;

    const plan = attacker.getMorphogeneticPlan();
    const dir = HexCoord3D.PLANAR_DIRECTIONS[plan.primaryDirection % HexCoord3D.PLANAR_DIRECTIONS.length];
    const target = sourcePore.getNeighbors().find(n =>
      n.coord.q - sourcePore.coord.q === dir[0] &&
      n.coord.r - sourcePore.coord.r === dir[1] &&
      n.coord.z === sourcePore.coord.z
    );
    if (!target || target.isBasalt() || target.getEps() >= ContractileMotilityEngine.EPS_ARMOR_THRESHOLD) {
      return null; // High EPS biofilm armor physically blocks engulfment
    }

    const prey = target.getResident();
    if (!prey || prey.getCladeId() === attacker.getCladeId()) return null;

    const eTransfer = prey.getBattery().drainEnergy(ContractileMotilityEngine.ENGULF_ENERGY_CAP);
    const charged = attacker.getBattery().chargeEnergy(eTransfer);
    const overflow = eTransfer - charged;
    if (overflow > 0) _ledger?.recordHeatDissipation(overflow);

    const mAvail = Math.min(ContractileMotilityEngine.ENGULF_MATTER_CAP, prey.getBattery().getMatter());
    if (mAvail > 0 && prey.getBattery().spendMatter(mAvail)) {
      attacker.getBattery().addMatter(mAvail);
    }

    return eTransfer > 0 ? {
      from: sourcePore.coord,
      to: target.coord,
      cellId: attacker.getId(),
      engulfedEnergy: eTransfer
    } : null;
  }

  private static selectForwardOrDeflectedTarget(sourcePore: Pore): Pore | null {
    const cell = sourcePore.getResident();
    if (!cell) return null;

    const openNeighbors = sourcePore.getNeighbors().filter(
      n => n.getState() === PoreState.EMPTY && !n.isBasalt()
    );
    if (openNeighbors.length === 0) return null;

    const dirIdx = cell.getMorphogeneticPlan().primaryDirection % HexCoord3D.PLANAR_DIRECTIONS.length;
    const candidates = [dirIdx, (dirIdx + 1) % 6, (dirIdx + 5) % 6];

    for (const cIdx of candidates) {
      const [dq, dr] = HexCoord3D.PLANAR_DIRECTIONS[cIdx];
      const match = openNeighbors.find(n =>
        n.coord.q - sourcePore.coord.q === dq &&
        n.coord.r - sourcePore.coord.r === dr &&
        n.coord.z === sourcePore.coord.z
      );
      if (match) return match;
    }

    // Fallback: pick highest polarity-aligned open neighbor if forward cone is blocked
    const [fdq, fdr] = HexCoord3D.PLANAR_DIRECTIONS[dirIdx];
    let best = openNeighbors[0];
    let bestDot = -Infinity;
    for (const n of openNeighbors) {
      const dot = (n.coord.q - sourcePore.coord.q) * fdq + (n.coord.r - sourcePore.coord.r) * fdr;
      if (dot > bestDot) {
        bestDot = dot;
        best = n;
      }
    }
    return best;
  }
}
