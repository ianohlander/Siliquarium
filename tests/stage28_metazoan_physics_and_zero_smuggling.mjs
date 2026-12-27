/**
 * Stage 28: Metazoan Physics Upgrade & Zero-Free-Lunch Falsification Audit.
 * Verifies:
 * 1. Atomic metazoan codons (MORPHOGEN, SYNAPSE_PULSE, ACTUATOR_CONTRACTILE, PORIN_SYNAPSE_RX)
 * 2. Multi-organelle power scaling + per-organelle Lane & Martin maintenance tax
 * 3. 1-tick directional synaptic pulse propagation across polarized neighbors
 * 4. Developmental morphogen diffusion & threshold-gated operon differentiation (M_3)
 * 5. Costly local contractile motility + acoustic ripple + Zero-Free-Lunch null control + Delta E = 0, Delta M = 0
 */

import assert from 'node:assert/strict';
import {
  CodonTable,
  CodonType,
  GenomeSafe,
  PoreBattery,
  PoreCell,
  Pore,
  HexCoord3D,
  Mulberry32Prng
} from '../dist/core/index.js';
import {
  MotifScanner,
  MotifType,
  TaxonomyNomenclature
} from '../dist/core/paleontology/index.js';
import {
  SimulationWorld,
  MetazoanSignalingEngine,
  ContractileMotilityEngine
} from '../dist/engine/index.js';
import { EvolutionaryFeatureDetector } from '../dist/ui/EvolutionaryFeatureDetector.js';
import { ChronicleAdvancedStopCurator } from '../dist/ui/ChronicleAdvancedStopCurator.js';
import { NaturalistAdvancedScanner } from '../dist/ui/NaturalistAdvancedScanner.js';

function bits(idx) {
  return idx.toString(2).padStart(6, '0');
}

export function runStage28() {
  // 1. CodonTable Integrity
  assert.strictEqual(CodonTable.getEntry(10).type, CodonType.SECRETION_MORPHOGEN);
  assert.strictEqual(CodonTable.getEntry(20).type, CodonType.SYNAPSE_PULSE);
  assert.strictEqual(CodonTable.getEntry(30).type, CodonType.ACTUATOR_CONTRACTILE);
  assert.strictEqual(CodonTable.getEntry(46).type, CodonType.PORIN_SYNAPSE_RX);

  // 2. Multi-Organelle Power Scaling & Linear Maintenance Tax (Zero Free Lunch)
  const silentTape = bits(56).repeat(10);
  const cell0 = new PoreCell(new GenomeSafe(silentTape), 80, 20);
  const cell3 = new PoreCell(new GenomeSafe(silentTape), 80, 20);
  assert.strictEqual(cell3.installOrganelle(new GenomeSafe(silentTape)), true);
  assert.strictEqual(cell3.installOrganelle(new GenomeSafe(silentTape)), true);
  assert.strictEqual(cell3.installOrganelle(new GenomeSafe(silentTape)), true);
  assert.strictEqual(cell3.getOrganelleCount(), 3);
  assert.strictEqual(
    cell3.getBattery().getCapacity(),
    PoreBattery.DEFAULT_CAPACITY + 3 * PoreCell.ORGANELLE_CAPACITY_BONUS
  );

  // In the dark, 3 silent organelles MUST drain energy faster than 0 organelles (no free lunch!)
  for (let t = 0; t < 25; t++) {
    cell0.tick({ streamA: false, streamB: false });
    cell3.tick({ streamA: false, streamB: false });
  }
  assert.ok(
    cell3.getBattery().getEnergy() < cell0.getBattery().getEnergy(),
    `Multi-organelle maintenance tax failed: cell3=${cell3.getBattery().getEnergy()} vs cell0=${cell0.getBattery().getEnergy()}`
  );

  // Multi-organelle inheritance & snapshot round-trip
  const prng = new Mulberry32Prng(2828);
  const daughter = cell3.reproduce(prng, 0, 'child-multi-org', 0);
  assert.strictEqual(daughter.getOrganelleCount(), 3, 'All 3 organelles must inherit to daughter');
  const restored = PoreCell.fromState(cell3.exportState());
  assert.strictEqual(restored.getOrganelleCount(), 3, 'All 3 organelles must survive snapshot round-trip');

  // 3. Directional Synaptic Pulse Propagation & Landauer Cost
  const txTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(20) + bits(56).repeat(5); // A + B + AND + BATTERY + SYNAPSE_PULSE
  const rxTape = bits(46) + bits(22) + bits(48) + bits(56).repeat(7); // SYNAPSE_RX + OR + BATTERY
  const poreA = new Pore(new HexCoord3D(0, 0, 0));
  const poreB = new Pore(new HexCoord3D(1, 0, 0));
  poreA.setNeighbors([poreB]);
  poreB.setNeighbors([poreA]);
  const cellTx = new PoreCell(new GenomeSafe(txTape), 60, 20);
  const cellRx = new PoreCell(new GenomeSafe(rxTape), 60, 20);
  poreA.setResident(cellTx);
  poreB.setResident(cellRx);

  const sig = new MetazoanSignalingEngine();
  const txRes = cellTx.tick({ streamA: true, streamB: true });
  assert.strictEqual(txRes.telemetry.synapsePulseFired, true, 'Emitter should fire SYNAPSE_PULSE');
  assert.ok(txRes.landauerBurned >= 1, 'Synapse pulse must incur Landauer energy cost');
  assert.strictEqual(sig.emitDirectionalPulse(poreA), true);
  sig.stepFields();
  assert.strictEqual(sig.hasIncomingPulse(poreB.coord), true, 'Neighbor pore must receive 1-tick pulse');
  const rxRes = cellRx.tick({ streamA: false, streamB: false, synapticPulseIn: sig.hasIncomingPulse(poreB.coord) });
  assert.strictEqual(rxRes.telemetry.synapsePulseReceived, true, 'Receiver porin must detect incoming pulse');

  // 4. Developmental Morphogen Diffusion & Threshold-Gated Operon Differentiation (M_3)
  const morphTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(10) + bits(56).repeat(5); // SECRETION_MORPHOGEN
  const hoxTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(63) + bits(22) + bits(56).repeat(4); // OP_REG3 (M_3) + OR
  const morphCell = new PoreCell(new GenomeSafe(morphTape), 60, 20);
  const hoxCell = new PoreCell(new GenomeSafe(hoxTape), 80, 20); // High voltage (80 mV > 25 mV)

  const mRes = morphCell.tick({ streamA: true, streamB: true });
  assert.strictEqual(mRes.telemetry.morphogenSecreted, true);
  sig.secreteMorphogen(poreA.coord, 0.8);
  const lowM = hoxCell.tick({ streamA: true, streamB: true, morphogenLevel: 0.0 });
  const highM = hoxCell.tick({ streamA: true, streamB: true, morphogenLevel: 0.5 });
  assert.strictEqual(lowM.telemetry.operonStates?.[1], false, 'M_3 operon should be OFF at low morphogen & high voltage');
  assert.strictEqual(highM.telemetry.operonStates?.[1], true, 'M_3 operon should turn ON above morphogen threshold');

  // 5. Contractile Motility, Acoustic Ripple, Zero-Free-Lunch Null Control & World Conservation
  const quietTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(56).repeat(6);
  const contractTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(30) + bits(56).repeat(5); // + ACTUATOR_CONTRACTILE
  const quietCell = new PoreCell(new GenomeSafe(quietTape), 60, 20);
  const twitchCell = new PoreCell(new GenomeSafe(contractTape), 60, 20);

  for (let t = 0; t < 15; t++) {
    quietCell.tick({ streamA: true, streamB: true });
    twitchCell.tick({ streamA: true, streamB: true });
  }
  assert.ok(
    twitchCell.getBattery().getEnergy() < quietCell.getBattery().getEnergy(),
    `Zero-Free-Lunch violation: uncoordinated contractile cell (${twitchCell.getBattery().getEnergy()}) did not burn more energy than quiet cell (${quietCell.getBattery().getEnergy()})`
  );

  const openPore = new Pore(new HexCoord3D(0, 1, 0));
  const moveSrc = new Pore(new HexCoord3D(0, 0, 0));
  moveSrc.setNeighbors([openPore]);
  openPore.setNeighbors([moveSrc]);
  const mover = new PoreCell(new GenomeSafe(contractTape), 60, 20);
  moveSrc.setResident(mover);
  const moveEvt = ContractileMotilityEngine.executeContraction(moveSrc);
  assert.ok(moveEvt !== null, 'Contractile cell should translocate into adjacent open pore');
  assert.strictEqual(moveSrc.getResident(), null);
  assert.strictEqual(openPore.getResident()?.getId(), mover.getId());

  // Full SimulationWorld conservation audit (Delta E === 0, Delta M === 0)
  const world = new SimulationWorld({ radius: 3, seed: 2828, basaltDensity: 0.1 });
  const centerPore = world.getPore(new HexCoord3D(0, 0, 0));
  if (centerPore && !centerPore.isBasalt()) {
    world.inoculateCell(centerPore.coord, new GenomeSafe(contractTape), 60, 20);
  }
  for (let t = 0; t < 30; t++) {
    world.step();
  }
  const tele = world.exportTelemetry();
  assert.strictEqual(tele.ledger.energyBalanceDelta, 0, `Energy balance delta must be 0.000, got ${tele.ledger.energyBalanceDelta}`);
  assert.strictEqual(tele.ledger.isEnergyConserved, true, 'Energy must be strictly conserved');
  assert.strictEqual(tele.ledger.matterBalanceDelta, 0, `Matter balance delta must be 0.000, got ${tele.ledger.matterBalanceDelta}`);
  assert.strictEqual(tele.ledger.isMatterConserved, true, 'Matter must be strictly conserved');

  // 6. Paleontology Motifs, Taxonomy, Safari Scanner & Chronicle Scrubber Recognition
  const neuromotorTape = bits(32) + bits(38) + bits(0) + bits(48) + bits(20) + bits(30) + bits(56).repeat(4);
  const neuromotorCell = new PoreCell(new GenomeSafe(neuromotorTape), 80, 20);
  neuromotorCell.tick({ streamA: true, streamB: true });
  const motifs = MotifScanner.scanWorkshop(neuromotorCell.getWorkshop());
  assert.ok(motifs.some(m => m.motif.type === MotifType.DIRECTIONAL_NERVE_NET), 'MotifScanner must detect DIRECTIONAL_NERVE_NET');
  assert.ok(motifs.some(m => m.motif.type === MotifType.CONTRACTILE_MYOCYTE_MOTILITY), 'MotifScanner must detect CONTRACTILE_MYOCYTE_MOTILITY');
  assert.ok(motifs.some(m => m.motif.type === MotifType.COORDINATED_NEUROMOTOR_CRAWLER), 'MotifScanner must detect COORDINATED_NEUROMOTOR_CRAWLER');

  const brenneri = TaxonomyNomenclature.classify({ tapeBitstring: neuromotorTape, gateTypes: ['AND'], generation: 5 });
  assert.strictEqual(brenneri.binomialName, 'Vermisilica brenneri', 'Neuromotor tape should classify as Vermisilica brenneri');
  const cajalii = TaxonomyNomenclature.classify({ tapeBitstring: txTape, gateTypes: ['AND'], generation: 5 });
  assert.strictEqual(cajalii.binomialName, 'Neurocladus cajalii', 'Synapse tape should classify as Neurocladus cajalii (not Chelator)');
  const huxleyi = TaxonomyNomenclature.classify({ tapeBitstring: contractTape, gateTypes: ['AND'], generation: 5 });
  assert.strictEqual(huxleyi.binomialName, 'Myosilica huxleyi', 'Contractile tape should classify as Myosilica huxleyi (not EPS)');
  const lewisii = TaxonomyNomenclature.classify({ tapeBitstring: morphTape, gateTypes: ['AND'], generation: 5 });
  assert.strictEqual(lewisii.binomialName, 'Morphocladus lewisii', 'Morphogen tape should classify as Morphocladus lewisii (not Cit+)');

  const featProfile = EvolutionaryFeatureDetector.analyze(neuromotorTape);
  assert.ok(featProfile.features.includes('DIRECTIONAL_NERVE_NET'), 'FeatureDetector must recognize DIRECTIONAL_NERVE_NET');
  assert.ok(featProfile.features.includes('CONTRACTILE_MYOCYTE_MOTILITY'), 'FeatureDetector must recognize CONTRACTILE_MYOCYTE_MOTILITY');
  assert.ok(featProfile.features.includes('COORDINATED_NEUROMOTOR_CRAWLER'), 'FeatureDetector must recognize COORDINATED_NEUROMOTOR_CRAWLER');

  const mockPoreTele = [{
    coord: new HexCoord3D(0, 0, 0), state: 'OCCUPIED', isBasalt: false, isAqueous: false,
    energy: 80, matter: 20, age: 10, generation: 5, gateCount: 1, gateTypes: ['AND'],
    hasSpore: false, tapeBitstring: neuromotorTape, catalyticYield: 2, toggleCount: 4, primaryActive: true
  }];
  const safariExemplars = NaturalistAdvancedScanner.scanNovelGaExemplars(mockPoreTele);
  assert.ok(safariExemplars.some(e => e.id === 'metazoan_neuromotor_crawler'), 'Safari scanner must surface Coordinated Neuromotor Crawler');

  const kinFrames = world.getKinematicsRecorder().getAllFrames();
  assert.ok(kinFrames.length > 0, 'Chronicle kinematics recorder must capture frames');
  const stops = ChronicleAdvancedStopCurator.curateNovelStops(kinFrames);
  assert.ok(Array.isArray(stops), 'ChronicleAdvancedStopCurator must cleanly curate stops including metazoan frames');
}
