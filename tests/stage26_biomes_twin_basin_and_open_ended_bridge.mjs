/**
 * Stage 26: Rich Biomes, Continuous Gradients, Rugged 3D Geology,
 * Twin-Basin Allopatric Speciation Corridor, and Open-Ended GA Vent Bridge.
 */

import assert from 'node:assert';
import {
  BiomeType,
  BiomeProfileRegistry,
  CausalPrecursorChain,
  HexCoord3D,
  Mulberry32Prng,
  GenomeSafe,
  VentCircuitBridge,
  OpenEndedToolkitVault,
  OpenEndedRecombinator
} from '../dist/core/index.js';
import {
  LocalChemistryField,
  RuggedTerrainGenerator,
  TwinBasinWorld,
  SpeciationDivergenceTracker
} from '../dist/engine/index.js';
import { EvolutionaryFeatureDetector } from '../dist/ui/EvolutionaryFeatureDetector.js';
import { NaturalistAdvancedScanner } from '../dist/ui/NaturalistAdvancedScanner.js';
import { ChronicleAdvancedStopCurator } from '../dist/ui/ChronicleAdvancedStopCurator.js';

export async function runStage26() {
  // 1. Distinct Simultaneous Biomes, Continuous Gradients & Directional Advection
  const alkProfile = BiomeProfileRegistry.getProfile(BiomeType.ALKALINE_SERPENTINITE);
  const smokerProfile = BiomeProfileRegistry.getProfile(BiomeType.ACIDIC_BLACK_SMOKER);
  assert.ok(alkProfile.basePh > 9.0 && smokerProfile.basePh < 4.0, 'Alkaline vs Acidic pH contrast must be preserved');

  const ventOrigin = new HexCoord3D(0, 0, 0);
  const downstream = new HexCoord3D(2, 0, 0);
  const upstream = new HexCoord3D(-2, 0, 0);
  const envDown = BiomeProfileRegistry.sampleMicroEnvironment({
    profile: alkProfile, coord: downstream, ventCoord: ventOrigin, advectionDir: { dq: 1, dr: 0 }
  });
  const envUp = BiomeProfileRegistry.sampleMicroEnvironment({
    profile: alkProfile, coord: upstream, ventCoord: ventOrigin, advectionDir: { dq: 1, dr: 0 }
  });
  assert.ok(envDown.concentrationA > envUp.concentrationA, 'Downstream advection plume must have higher concentration than upstream');

  // 2. Multi-Timescale Causal Precursor Chain (Seismic -> IR -> Toxin + Tidal Shift)
  const chain = new CausalPrecursorChain({ cascadePeriod: 60, irLagTicks: 5, toxinLagTicks: 10, tidalPeriod: 180 });
  const c0 = chain.evaluate(0);
  const c5 = chain.evaluate(5);
  const c10 = chain.evaluate(10);
  assert.ok(c0.acousticBoost > 0 && c0.irBoost === 0 && c0.toxinBoost === 0, 'Tick 0 must emit seismic precursor first');
  assert.ok(c5.irBoost > 0 && c5.toxinBoost === 0, 'Tick 5 must emit IR flare before toxin surge');
  assert.ok(c10.toxinBoost > 0, 'Tick 10 must emit toxin surge following causal lag');

  // 3. Local Chemistry Field (Resource Depletion + Diffusible Quorum Pheromones)
  const chem = new LocalChemistryField();
  chem.recordConsumption(ventOrigin, { a: 0.6 });
  chem.secreteQuorum(ventOrigin, 0.9);
  assert.strictEqual(chem.getState(ventOrigin).depletionA, 0.6);
  chem.stepField();
  assert.ok(chem.getState(ventOrigin).depletionA < 0.6, 'Depletion must regenerate over time');
  assert.ok(chem.getState(new HexCoord3D(1, 0, 0)).quorumSignal > 0, 'Quorum pheromone must diffuse to adjacent pores');

  // 4. Rugged 3D Geology & Larger Scalable Carrying Capacity
  const prng = new Mulberry32Prng(2026);
  const terrain = RuggedTerrainGenerator.generate({
    radius: 10, minZ: 0, maxZ: 4, roughness: 0.65, ridgeCount: 4
  }, prng);
  assert.ok(terrain.basaltCoords.length > 0 && terrain.ridgeCoords.length > 0, 'Rugged terrain must carve 3D basalt ridges');
  assert.ok(terrain.habitablePoreCount > 1000, `Radius-10 world must exceed 1000 habitable pores (got ${terrain.habitablePoreCount})`);

  // 5. Twin-Basin Connected Siliquarium (Allopatric / Parapatric Speciation + First-Law Conservation)
  const twin = new TwinBasinWorld({
    radius: 6,
    maxZ: 3,
    terrainRoughness: 0.50,
    seed: 9001,
    alphaBiome: BiomeType.ALKALINE_SERPENTINITE,
    betaBiome: BiomeType.ACIDIC_BLACK_SMOKER,
    straitConfig: { migrationRate: 0.40, tidalGatePeriod: 20, tidalGateDutyCycle: 0.50, survivalEvalDelayTicks: 10 }
  });
  twin.getBasinAlpha().seedFoundersInEcosystem({ ventCount: 4, subterraneanCount: 2, shelfCount: 2 });
  twin.getBasinBeta().seedFoundersInEcosystem({ ventCount: 4, subterraneanCount: 2, shelfCount: 2 });

  const report = twin.step(30);
  assert.strictEqual(report.combinedConserved, true, 'Twin-Basin World must strictly conserve energy and matter (ΔE=0, ΔM=0)');
  assert.ok(report.divergence.alphaPopulation > 0 && report.divergence.betaPopulation > 0, 'Both basins must host live populations');
  assert.ok(report.isolation.totalMigrations >= 1, 'Abyssal strait corridor must transfer pelagic migrants across basins');
  assert.ok(SpeciationDivergenceTracker.normalizedHamming('000000', '111111') === 1.0);

  const alphaEnv = twin.sampleBasinMicroEnv('ALPHA', ventOrigin);
  const betaEnv = twin.sampleBasinMicroEnv('BETA', ventOrigin);
  assert.ok(alphaEnv.pH > betaEnv.pH, 'Alpha alkaline basin must have higher pH than Beta acidic smoker basin');

  // 6. Open-Ended GA Bridge into Vent Organisms (Zero Target Smuggling)
  const vault = new OpenEndedToolkitVault({ minGenerations: 3, minAgeTicks: 15 });
  // AND IN0 IN1 (000000 010100 011000) + OR IN0 IN2 (001000 010100 011100) + NOT IN4 (010000 100100) + AND T0 IN1 (000000 101110 011000)
  const survivorTape = '000000010100011000' + '001000010100011100' + '010000100100' + '000000101110011000';

  assert.throws(() => {
    vault.crystallizeFromSurvivor({ id: 'TOO_YOUNG', name: 'Young', genotype: survivorTape, generation: 1, ageTicks: 5 });
  }, /Open-Ended Provenance/);

  vault.crystallizeFromSurvivor({
    id: 'VENT_CO_CATALYST', name: 'CO_CAT', genotype: survivorTape, generation: 5, ageTicks: 40, arity: 2
  });
  const paralog = vault.duplicateParalogue('VENT_CO_CATALYST');
  assert.strictEqual(paralog.tier, 'ohno_paralog');

  const reg = vault.buildCallableRegistry();
  // Organism calling MOD0(IN0, IN1) on output 0 + NOT IN4 on output 1
  const modularGeno = '111010010100011000' + '010000100100' + '001000010100011100' + '000000101110011000';
  const bridge = new VentCircuitBridge({ genotype: modularGeno, moduleRegistry: reg });
  const tick1 = bridge.stepMicroEnvironment(alphaEnv);
  assert.strictEqual(tick1.catalysisActive, true, 'MOD0(IN0, IN1) must fire catalysis in nutrient-rich alkaline plume');
  assert.ok(tick1.physicalGateCount >= 4, 'Physical gate count must honestly include expanded CALL_MOD gates');
  assert.ok(tick1.toggleCount > 0, 'State transitions must charge honest Landauer toggles');

  // Blind chromosomal recombination + HGT on GenomeSafe
  const safeA = new GenomeSafe(survivorTape);
  const safeB = new GenomeSafe(modularGeno);
  const child = OpenEndedRecombinator.recombineBlind(safeA, safeB, prng, { mutationRate: 0.01, duplicationRate: 0.5 });
  assert.ok(child.length() >= GenomeSafe.MIN_BITS && child.length() % 6 === 0);
  const hgtChild = OpenEndedRecombinator.conjugateHorizontalTransfer(safeA, safeB, prng);
  assert.strictEqual(hgtChild.length(), safeA.length());

  // 7. Safari & Video Scrubber Guide Feature Recognition
  // Construct a rich genome containing: deep composite AST (depth >= 4, nodes >= 7), T0 operon ref,
  // 3+ non-trivial fragments, 4+ sensory inputs (IN0..IN3), MOD0 promoter ('111010'), and tandem cassette repeat
  const deepFrag = '000000' + '001000' + '010000' + '010100' + '011000' + '000000' + '011100' + '100000'; // AND (OR (NOT IN0) IN1) (AND IN2 IN3)
  const operonFrag = '000000' + '101110' + '011000'; // AND T0 IN1
  const thirdFrag = '001000' + '010100' + '011100'; // OR IN0 IN2
  const tandem = '000000010100' + '000000010100'; // 2-codon tandem repeat
  const richTape = deepFrag + operonFrag + thirdFrag + '111010' + tandem + '111111111111';

  const profile = EvolutionaryFeatureDetector.analyze(richTape);
  assert.ok(profile.features.includes('OPERON_DAG_SHARING'), 'Must detect OPERON_DAG_SHARING');
  assert.ok(profile.features.includes('MULTI_OUTPUT_COORDINATION'), 'Must detect MULTI_OUTPUT_COORDINATION');
  assert.ok(profile.features.includes('CALLABLE_TOOLKIT_PROMOTER'), 'Must detect CALLABLE_TOOLKIT_PROMOTER');
  assert.ok(profile.features.includes('OHNO_TANDEM_DUPLICATION'), 'Must detect OHNO_TANDEM_DUPLICATION');
  assert.ok(profile.features.includes('DEEP_COMPOSITE_AST'), 'Must detect DEEP_COMPOSITE_AST');
  assert.ok(profile.features.includes('HIGH_DIM_SENSORY_CONNECTOME'), 'Must detect HIGH_DIM_SENSORY_CONNECTOME');

  const mockPore = {
    coord: ventOrigin, state: 'OCCUPIED', isBasalt: false, isAqueous: false,
    energy: 80, matter: 20, age: 50, generation: 12, gateCount: 6, gateTypes: ['AND', 'OR', 'NOT'],
    hasSpore: false, tapeBitstring: richTape, catalyticYield: 4, toggleCount: 2, primaryActive: true
  };
  const safariCards = NaturalistAdvancedScanner.scanNovelGaExemplars([mockPore]);
  assert.strictEqual(safariCards.length, 6, 'Safari guide must surface all 6 novel GA exemplar cards');

  const mockFrame = {
    tick: 100, timestamp: 0, environmentalEvent: null,
    vent: { nozzleCoord: ventOrigin, streamA: true, streamB: true, toxinT: false, thermalFlux: 1 },
    bodies: [{
      bodyId: 'b1', cladeId: 'c1', speciesName: 'Test', isMulticellularDifferentiated: false,
      isClonalColony: false, clusterIndex: 0, organismId: 'o1', bodyTopology: 'SOLITARY',
      color: '#06b6d4', centroid: { x: 0, y: 0, z: 0 }, velocity: { vx: 0, vy: 0, vz: 0 },
      speed: 0, heading: 0, behavior: 'SESSILE_ANCHOR', slimeTrail: [], isEncircling: false,
      cells: [{
        coord: ventOrigin, energy: 80, matter: 20, roleName: 'Core', roleColor: '#06b6d4', roleGlyph: '●',
        gateCount: 6, gateTypes: ['AND', 'OR', 'NOT'], tapeBitstring: richTape,
        primaryActive: true, hasOrganelle: false, hasSpore: false, operonStates: [true]
      }]
    }],
    trophicRays: [], streamingChevrons: [], apoptosisHalos: []
  };
  const tourStops = ChronicleAdvancedStopCurator.curateNovelStops([mockFrame]);
  assert.strictEqual(tourStops.length, 6, 'Video Scrubber Tour Guide must curate all 6 novel GA stops');
  const pip = ChronicleAdvancedStopCurator.detectNovelTimelinePip(mockFrame, 0, 50);
  assert.ok(pip !== null && pip.track === 'logic', 'Video Scrubber bar must emit clickable timeline pip');

  console.log('    ✓ Verified Biomes, Scalar Gradients, Causal Precursors, Local Chemistry, Rugged 3D Terrain, Twin-Basin Speciation, Open-Ended GA Bridge & Nature Guides.');
}
