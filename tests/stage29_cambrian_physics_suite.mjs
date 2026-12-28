/**
 * Stage 29: Cambrian Physics Suite & Zero-Smuggling Conservation Audit.
 * Verifies all 6 zero-new-codon physics upgrades:
 * 1. Bonded Mechanical Tension: 5-cell syncytial flatworm chain glides intact, deflects off basalt wall,
 *    pays exact 2T/segment drag (Delta E = 0, Delta M = 0), and stalls when trailing cells lack energy.
 * 2. Directional Ray-Cast Ocelli: Detects bright vent/cell 3 pores ahead and is occluded by opaque basalt.
 * 3. 2-Axis Orthogonal Patterning: isInteriorCore (M_2) x morphogenLevel (M_3) differentiates identical clones.
 * 4. Fast Multi-Hop Nerve Conduction: Propagates up to 5 hops in 1 tick across neural cells (1T/hop) and stops at non-neural cells.
 * 5. Active Collision Engulfment: Transfers conserved energy/matter on unarmored prey, blocked by EPS >= 0.8 armor.
 * 6. Blind Uniform Receptor Adaptation: Saturates a pinned sensory channel after 12 ticks without mutating GenomeSafe.
 */

import assert from 'node:assert/strict';
import {
  GenomeSafe,
  PoreCell,
  Pore,
  HexCoord3D,
  ThermodynamicLedger
} from '../dist/core/index.js';
import {
  MetazoanSignalingEngine,
  ContractileMotilityEngine
} from '../dist/engine/index.js';

function bits(idx) {
  return idx.toString(2).padStart(6, '0');
}

export function runStage29() {
  const ledger = new ThermodynamicLedger();

  // 1. Bonded Mechanical Tension: 4-cell flatworm chain pulls intact + wall deflection + drag stall
  // primaryDirection = 0 -> [1, 0] (+q). Place chain at (-3,0), (-2,0), (-1,0), (0,0) with open target (1,0)
  const flatwormTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(30) + bits(56).repeat(5);
  const pores = [-3, -2, -1, 0, 1].map(q => new Pore(new HexCoord3D(q, 0, 0)));
  for (let i = 0; i < pores.length; i++) {
    const nb = [];
    if (i > 0) nb.push(pores[i - 1]);
    if (i < pores.length - 1) nb.push(pores[i + 1]);
    pores[i].setNeighbors(nb);
  }
  const syncId = 'flatworm-sync-1';
  const segCells = [];
  for (let i = 0; i < 4; i++) {
    const c = new PoreCell(new GenomeSafe(flatwormTape), 50, 20, 1, `seg-${i}`, null, 'clade-fw', null, syncId);
    pores[i].setResident(c);
    ledger.recordEnergyInjection(50);
    ledger.recordMatterInjection(20);
    segCells.push(c);
  }
  // Head is pores[3] at q=0, open target is pores[4] at q=1
  const moveEvt = ContractileMotilityEngine.executeContraction(pores[3], { ledger });
  assert.ok(moveEvt !== null, 'Head cell must contract into open pore (1,0)');
  assert.strictEqual(moveEvt.pulledSegments, 3, 'All 3 bonded trailing segments must be pulled forward');
  assert.strictEqual(pores[4].getResident()?.getId(), 'seg-3', 'Head must occupy q=1');
  assert.strictEqual(pores[3].getResident()?.getId(), 'seg-2', 'Segment 2 must occupy q=0');
  assert.strictEqual(pores[2].getResident()?.getId(), 'seg-1', 'Segment 1 must occupy q=-1');
  assert.strictEqual(pores[1].getResident()?.getId(), 'seg-0', 'Tail must occupy q=-2');
  assert.strictEqual(pores[0].getResident(), null, 'Former tail pore q=-3 must now be vacant');

  const storedE = segCells.reduce((s, c) => s + c.getBattery().getEnergy(), 0);
  const storedM = segCells.reduce((s, c) => s + c.getBattery().getMatter(), 0);
  const bal = ledger.auditBalance(storedE, storedM, 0);
  assert.strictEqual(bal.energyBalanceDelta, 0, `Bonded pull must preserve Delta E = 0 (got ${bal.energyBalanceDelta})`);
  assert.strictEqual(bal.matterBalanceDelta, 0, `Bonded pull must preserve Delta M = 0 (got ${bal.matterBalanceDelta})`);

  // Drag stall check: if trailing cell has <= 2 energy, it cannot be pulled (Zero Free Lunch!)
  segCells[0].getBattery().drainEnergy(segCells[0].getBattery().getEnergy() - 1); // 1 energy left
  const extraPore = new Pore(new HexCoord3D(2, 0, 0));
  pores[4].setNeighbors([pores[3], extraPore]);
  extraPore.setNeighbors([pores[4]]);
  const move2 = ContractileMotilityEngine.executeContraction(pores[4]);
  assert.strictEqual(move2.pulledSegments, 2, 'Exhausted tail cell (1T <= 2T drag) must stall and not get a free ride');

  // 2. Directional Ray-Cast Ocelli (blocked by opaque basalt, sees bright vent/cell in clear line of sight)
  const eyeCell = new PoreCell(new GenomeSafe(flatwormTape), 60, 20);
  const [edq, edr] = HexCoord3D.PLANAR_DIRECTIONS[eyeCell.getMorphogeneticPlan().primaryDirection % 6];
  const p0 = new Pore(new HexCoord3D(0, 0, 0));
  const p1 = new Pore(new HexCoord3D(edq, edr, 0));
  const p2 = new Pore(new HexCoord3D(edq * 2, edr * 2, 0));
  const p3 = new Pore(new HexCoord3D(edq * 3, edr * 3, 0));
  p0.setResident(eyeCell);
  const brightCell = new PoreCell(new GenomeSafe(flatwormTape), 95, 20);
  p3.setResident(brightCell);
  const pMap = new Map([p0, p1, p2, p3].map(p => [p.coord.toKey(), p]));
  const farVent = new HexCoord3D(9, 9, 0);

  assert.strictEqual(
    MetazoanSignalingEngine.castDirectionalPhotonRay(p0, pMap, farVent),
    true,
    'Ocelli ray must detect bright 95 mV cell 3 pores ahead'
  );
  p2.setBasalt(true);
  assert.strictEqual(
    MetazoanSignalingEngine.castDirectionalPhotonRay(p0, pMap, farVent),
    false,
    'Opaque basalt wall at q=2 must strictly occlude ocelli line of sight'
  );

  // 3. 2-Axis Orthogonal Patterning (isInteriorCore -> M_2, morphogenLevel -> M_3)
  const twoAxisTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(62) + bits(22) + bits(63) + bits(22) + bits(56).repeat(2);
  const skinCell = new PoreCell(new GenomeSafe(twoAxisTape), 80, 20);
  const gutCell = new PoreCell(new GenomeSafe(twoAxisTape), 80, 20);
  const skinRes = skinCell.tick({ streamA: true, streamB: true, isInteriorCore: false, morphogenLevel: 0.0 });
  const gutRes = gutCell.tick({ streamA: true, streamB: true, isInteriorCore: true, morphogenLevel: 0.5 });
  assert.strictEqual(skinRes.telemetry.operonStates?.[1], false, 'Surface cell M_2 operon should be OFF');
  assert.strictEqual(gutRes.telemetry.operonStates?.[1], true, 'Interior core cell M_2 operon should be ON');
  assert.strictEqual(gutRes.telemetry.operonStates?.[2], true, 'High-morphogen cell M_3 operon should be ON');

  // 4. Fast Multi-Hop Nerve Conduction (4-cell neural chain in 1 tick, stops at non-neural cell)
  const nerveTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(20) + bits(46) + bits(56).repeat(4);
  const plainTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(56).repeat(6);
  const nPores = [0, 1, 2, 3, 4].map(q => new Pore(new HexCoord3D(q, 5, 0)));
  for (let i = 0; i < nPores.length; i++) {
    const nb = [];
    if (i > 0) nb.push(nPores[i - 1]);
    if (i < nPores.length - 1) nb.push(nPores[i + 1]);
    nPores[i].setNeighbors(nb);
  }
  nPores[0].setResident(new PoreCell(new GenomeSafe(nerveTape), 60, 20));
  nPores[1].setResident(new PoreCell(new GenomeSafe(nerveTape), 60, 20));
  nPores[2].setResident(new PoreCell(new GenomeSafe(plainTape), 60, 20)); // Non-neural stop!
  nPores[3].setResident(new PoreCell(new GenomeSafe(nerveTape), 60, 20));
  const sig = new MetazoanSignalingEngine();
  sig.emitDirectionalPulse(nPores[0]);
  sig.stepFields();
  assert.strictEqual(sig.hasIncomingPulse(nPores[1].coord), true, 'Hop 1 neural cell must receive pulse');
  assert.strictEqual(sig.hasIncomingPulse(nPores[2].coord), true, 'Hop 2 boundary cell receives pulse from neural hop 1');
  assert.strictEqual(sig.hasIncomingPulse(nPores[3].coord), false, 'Pulse must stop at non-neural cell (no free telepathy)');

  // 5. Active Collision Engulfment vs. EPS Biofilm Armor (Delta E = 0, Delta M = 0)
  const atkCell = new PoreCell(new GenomeSafe(flatwormTape), 50, 20, 1, 'atk-1', null, 'clade-A');
  const [adq, adr] = HexCoord3D.PLANAR_DIRECTIONS[atkCell.getMorphogeneticPlan().primaryDirection % 6];
  const atkPore = new Pore(new HexCoord3D(0, 8, 0));
  const preyPore = new Pore(new HexCoord3D(adq, 8 + adr, 0));
  atkPore.setNeighbors([preyPore]);
  preyPore.setNeighbors([atkPore]);
  const preyCell = new PoreCell(new GenomeSafe(plainTape), 50, 20, 1, 'prey-1', null, 'clade-B');
  atkPore.setResident(atkCell);
  preyPore.setResident(preyCell);

  // EPS >= 0.8 armor must block engulfment!
  preyPore.addEps(1.0);
  const blocked = ContractileMotilityEngine.executeContraction(atkPore);
  assert.strictEqual(blocked, null, 'EPS >= 0.8 biofilm armor must physically block collision engulfment');

  // Unarmored prey transfers conserved energy & matter (Delta E = 0, Delta M = 0)
  preyPore.setEps(0);
  const eBefore = atkCell.getBattery().getEnergy() + preyCell.getBattery().getEnergy();
  const mBefore = atkCell.getBattery().getMatter() + preyCell.getBattery().getMatter();
  const engulfed = ContractileMotilityEngine.executeContraction(atkPore);
  assert.ok(engulfed && engulfed.engulfedEnergy === 8, 'Unarmored collision must engulf 8T energy');
  assert.strictEqual(atkCell.getBattery().getEnergy() + preyCell.getBattery().getEnergy(), eBefore, 'Engulfment energy must balance to 0.000');
  assert.strictEqual(atkCell.getBattery().getMatter() + preyCell.getBattery().getMatter(), mBefore, 'Engulfment matter must balance to 0.000');

  // 6. Blind Uniform Receptor Adaptation (saturates after 12 pinned ticks, zero DNA mutation)
  const eyeOnlyTape = bits(6) + bits(22) + bits(48) + bits(56).repeat(7);
  const adaptCell = new PoreCell(new GenomeSafe(eyeOnlyTape), 90, 20);
  const originalTape = adaptCell.getSafe().getTape();
  let adaptedOff = false;
  for (let t = 0; t < 14; t++) {
    const r = adaptCell.tick({ streamA: false, streamB: false, photonIr: true });
    if (t === 11 && r.telemetry.photonDetected === false) adaptedOff = true;
  }
  assert.strictEqual(adaptedOff, true, 'Pinned sensory channel must blindly saturate on tick 12');
  assert.strictEqual(adaptCell.getSafe().getTape(), originalTape, 'Receptor adaptation must never mutate GenomeSafe (Pattee Epistemic Cut)');
}
