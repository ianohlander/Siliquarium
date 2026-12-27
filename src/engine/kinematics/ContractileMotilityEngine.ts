/**
 * Siliquarium Contractile Motility Engine.
 * Executes atomic, local, costly mechanical contractions when a cell fires ACTUATOR_CONTRACTILE.
 * Blind to food gradients or global goals; preserves strict mass & energy conservation (Delta E = 0, Delta M = 0).
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { Pore, PoreState } from '../../core/domain/Pore.js';

export interface IContractileMoveEvent {
  readonly from: HexCoord3D;
  readonly to: HexCoord3D;
  readonly cellId: string;
}

export class ContractileMotilityEngine {
  /**
   * Attempts one blind local contractile step along the cell's internal polarity axis
   * into an adjacent open, non-basalt pore. The cell has already paid its 3-token
   * mechanical energy cost via PoreWorkshop.stepTick().
   */
  public static executeContraction(
    sourcePore: Pore,
    onMoved?: (from: Pore, to: Pore) => void
  ): IContractileMoveEvent | null {
    const cell = sourcePore.getResident();
    if (!cell) return null;

    const target = ContractileMotilityEngine.selectOpenPolarityTarget(sourcePore);
    if (!target) return null;

    sourcePore.clearResident();
    const placed = target.setResident(cell);
    if (!placed) {
      sourcePore.setResident(cell);
      return null;
    }

    if (onMoved) {
      onMoved(sourcePore, target);
    }

    return {
      from: sourcePore.coord,
      to: target.coord,
      cellId: cell.getId()
    };
  }

  private static selectOpenPolarityTarget(sourcePore: Pore): Pore | null {
    const cell = sourcePore.getResident();
    if (!cell) return null;

    const openNeighbors = sourcePore.getNeighbors().filter(
      n => n.getState() === PoreState.EMPTY && !n.isBasalt()
    );
    if (openNeighbors.length === 0) return null;

    const plan = cell.getMorphogeneticPlan();
    const dir = HexCoord3D.PLANAR_DIRECTIONS[plan.primaryDirection % HexCoord3D.PLANAR_DIRECTIONS.length];
    let best: Pore | null = null;
    let bestDot = -Infinity;

    for (const n of openNeighbors) {
      const dq = n.coord.q - sourcePore.coord.q;
      const dr = n.coord.r - sourcePore.coord.r;
      const dot = dq * dir[0] + dr * dir[1];
      if (dot > bestDot) {
        bestDot = dot;
        best = n;
      }
    }

    return best;
  }
}
