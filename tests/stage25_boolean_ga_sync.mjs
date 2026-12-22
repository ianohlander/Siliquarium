/**
 * Stage 25: BooleanGA v3.2.0 (GaEngine v2.0.0) Synchronization Verification Suite
 * Verifies every subsystem specified in SILIQUARIUM_GA_SYNC_SPEC.md Section 12.
 */

import assert from 'node:assert';
import {
  GaCodonTable,
  GaCodonTranslator,
  GaPrefixParser,
  GaAstFormatter,
  GaAstEvaluator,
  BinaryOpNode,
  UnaryOpNode,
  VariableNode,
  HypercubeMetric,
  PorinNoiseGenerator,
  OperonChannelEngine,
  SequentialUnrollVerifier,
  GaIndividual,
  SelectionOperators,
  CrossoverOperators,
  MutationOperators,
  StressPhysiology,
  GaEngine,
  createGaPrng,
  BioModuleRegistry,
  BioLibrary,
  GaCircuitPresets,
  GenesisLineageManager,
  GENESIS_EPOCHS,
  EvolvedOrganValidators,
  BioHdlDembskiLinter,
  BioHdlCompiler,
  BioHdlHierarchyEngine,
  LenskiBranchEngine,
  QuineMcCluskey,
  BiomimeticAblationRunner
} from '../dist/core/index.js';

export async function runStage25() {
  // 1. Invariant 64-Codon Table & DNA Bijection
  const allCodons = GaCodonTable.getAllEntries();
  assert.strictEqual(allCodons.length, 64, 'Invariant codon table must have 64 entries');
  assert.strictEqual(allCodons.filter(c => c.value === 'AND').length, 8);
  assert.strictEqual(allCodons.filter(c => c.value === 'OR').length, 8);
  assert.strictEqual(allCodons.filter(c => c.value === 'NOT').length, 4);
  assert.strictEqual(allCodons.filter(c => c.value === 'IN0').length, 4);
  assert.strictEqual(allCodons.filter(c => c.value === 'IN5').length, 2);
  assert.strictEqual(allCodons.filter(c => c.value === 'T0').length, 2);
  assert.strictEqual(allCodons.filter(c => c.type === 'JUNK').length, 6);
  GaCodonTable.setActiveVariables(['A', 'B']); // Must be intentional no-op
  assert.strictEqual(GaCodonTable.getEntry(20).value, 'IN0');

  const dna = GaCodonTranslator.bitsToDna('00011011'); // 8 bits -> padded with 4 '1's -> 12 bits -> ACGT TT
  assert.strictEqual(dna, 'ACGTTT');
  assert.strictEqual(GaCodonTranslator.dnaToBits('ACGUTT'), '000110111111');

  // 2. Prefix Parser + Intron Isolation + Evaluators (Crisp, 32-bit, BigInt, hill2)
  // Prefix: AND IN0 IN1 (000000 010100 011000) + JUNK (111111) + NOT IN0 (010000 010100)
  const sampleGeno = '000000' + '010100' + '011000' + '111111' + '010000' + '010100';
  const tokens = GaCodonTranslator.translateBitstring(sampleGeno);
  const parsed = GaPrefixParser.parseAll(tokens);
  assert.strictEqual(parsed.fragments.length, 2);
  assert.deepStrictEqual(parsed.intronCodonIndices, [3]);
  assert.strictEqual(GaAstFormatter.toInfix(parsed.primaryAst), '(IN0 & IN1)');
  assert.strictEqual(GaAstEvaluator.evaluate(parsed.primaryAst, { IN0: true, IN1: true }), true);
  assert.strictEqual(GaAstEvaluator.evaluate(parsed.primaryAst, { IN0: true, IN1: false }), false);

  const env2 = PorinNoiseGenerator.buildInputEnvBitvectors(2, [0b0110]);
  assert.strictEqual(
    GaAstEvaluator.evaluateBitvector({ ast: parsed.primaryAst, envBitvectors: env2, numVars: 2 }),
    0b1000
  );

  // BigInt 8-input evaluation (HACK_ALU preset)
  const hackAlu = GaCircuitPresets.get('HACK_ALU');
  assert.ok(hackAlu && typeof hackAlu.targetBitvectors[0] === 'bigint', 'HACK_ALU must use BigInt bitvectors');
  const bigBv = GaAstEvaluator.evaluateBitvector({
    ast: parsed.primaryAst,
    envBitvectors: hackAlu.envBitvectors,
    numVars: 8
  });
  assert.strictEqual(typeof bigBv, 'bigint');

  // Smooth hill2 analog voltage surrogate & flat-output deflation guardrail
  const voltages = GaAstEvaluator.evaluateAnalogVector({ ast: parsed.primaryAst, envBitvectors: env2, numVars: 2 });
  const analogMargin = GaAstEvaluator.evaluateAnalogMargin({
    ast: parsed.primaryAst,
    voltages,
    targetBitvector: 0b1000,
    numVars: 2
  });
  assert.ok(analogMargin > 0.99, `Expected near-1 analog margin, got ${analogMargin}`);
  const flatMargin = GaAstEvaluator.evaluateAnalogMargin({
    ast: new VariableNode('IN0', { startCodonIndex: 0, endCodonIndex: 0 }),
    voltages: new Float64Array([0.5, 0.5, 0.5, 0.5]),
    targetBitvector: 0b1000,
    numVars: 2
  });
  assert.strictEqual(flatMargin, 0.0, 'Flat-output guardrail must deflate margin to 0.0');

  // 3. Unassigned Porin Noise & Thermal Noise Penalty
  assert.notStrictEqual(env2.IN2, 0);
  assert.notStrictEqual(env2.IN2, 0b1111);
  assert.notStrictEqual(env2.IN2, 0b0110);
  const noisyInd = new GaIndividual('011100'.repeat(4)); // IN2 (unassigned for numVars=2)
  noisyInd.evaluate({ targetBitvector: env2.IN2, envBitvectors: env2, numVars: 2 });
  assert.ok(noisyInd.getExactMatchRatio() < 1.0, 'Noisy porin fragment must NEVER solve or canalize');

  // 4. Operon Channels (T0..T5) & HypercubeMetric
  const span0 = { startCodonIndex: 0, endCodonIndex: 2 };
  const fragOr = new BinaryOpNode('OR', new VariableNode('IN0', span0), new VariableNode('IN1', span0), span0);
  const fragAnd = new BinaryOpNode('AND', new VariableNode('T0', span0), new VariableNode('IN1', span0), span0);
  const pool = OperonChannelEngine.primeAndRefine({ fragments: [fragOr, fragAnd], envBitvectors: env2, numVars: 2 });
  assert.strictEqual(pool.operonEnv.T0, 0b1110, 'T0 should bind (IN0 | IN1)');
  assert.strictEqual(pool.channelAstMap.W0, fragOr, 'W0 alias must match T0');

  const hcAnalog = HypercubeMetric.evaluate({ targetBitvector: 0b0110, candidateBitvector: 0b1000, numVars: 2, analogMargin: 0.5 });
  const hcCrisp = HypercubeMetric.evaluate({ targetBitvector: 0b0110, candidateBitvector: 0b1000, numVars: 2, analogMargin: 0 });
  assert.ok(hcAnalog.hybridScore > 0 && hcCrisp.hybridScore > 0);

  // 5. Operators, Stress Physiology & Live Deterministic GA Convergence (XOR + HALF_ADDER)
  const rng = createGaPrng('sync-test-seed');
  const xo1 = CrossoverOperators.singlePoint('000000111111000000', '111111000000111111', rng);
  const xo2 = CrossoverOperators.twoPoint('000000111111000000111111', '111111000000111111000000', rng);
  const xou = CrossoverOperators.unequal({ parentA: '000000'.repeat(8), parentB: '111111'.repeat(8), minGenomeLength: 48, maxGenomeLength: 256, rng });
  assert.strictEqual(xo1.childA.length, 18);
  assert.strictEqual(xo2.childA.length, 24);
  assert.ok(xou.childA.length >= 48 && xou.childA.length <= 256);

  const dup = MutationOperators.tandemDuplicate('000000010100011000111111', 256, rng);
  assert.ok(dup.length > 24 && dup.length % 6 === 0);
  const inv = MutationOperators.dobzhanskyInvert('000000010100011000111111', rng);
  assert.strictEqual(inv.length, 24);
  const hgt = MutationOperators.conjugateHgt('000000'.repeat(6), '111111'.repeat(6), rng);
  assert.strictEqual(hgt.length, 36);

  const phys = StressPhysiology.compute({
    isSolved: false, stagnationGens: 60, genomeLength: 128, baseMutationRate: 0.02,
    geneDuplicationRate: 0.05, enableDynamicGrowth: true, bestFitness: 0.992,
    bestExactMatchRatio: 0.95, bestCanalizedOutputs: 0, numOutputs: 1, bestOutputScores: [0.95]
  });
  assert.strictEqual(phys.isSosActive, true);
  assert.strictEqual(phys.isNearNative, true);

  // Live XOR convergence (deterministic)
  const xorPreset = GaCircuitPresets.get('XOR');
  const xorEngine = new GaEngine({
    populationSize: 100,
    genomeLength: xorPreset.genomeLength,
    numVars: xorPreset.numVars,
    targetBitvectors: xorPreset.targetBitvectors,
    envBitvectors: xorPreset.envBitvectors,
    seed: 1337
  });
  const xorRes = xorEngine.run(300, true);
  assert.strictEqual(xorRes.isSolved, true, `XOR must converge cleanly (bestExact=${xorRes.bestExactMatchRatio})`);
  assert.ok(xorRes.bestFitness >= 0.991, 'Solved fitness must be >= 0.991');

  // Verify SelectionOperators on live population
  const elites = SelectionOperators.extractElites({ population: xorEngine.getPopulation(), eliteCount: 2 });
  assert.strictEqual(elites.length, 2);

  // Live HALF_ADDER multi-output convergence
  const haPreset = GaCircuitPresets.get('HALF_ADDER');
  const haEngine = new GaEngine({
    populationSize: 100,
    genomeLength: haPreset.genomeLength,
    numVars: haPreset.numVars,
    targetBitvectors: haPreset.targetBitvectors,
    envBitvectors: haPreset.envBitvectors,
    seed: 4242
  });
  const haRes = haEngine.run(400, true);
  assert.strictEqual(haRes.isSolved, true, `HALF_ADDER must converge cleanly (bestExact=${haRes.bestExactMatchRatio})`);

  // Sequential Unrolling Verification
  const oscPreset = GaCircuitPresets.get('CLOCK_OSCILLATOR');
  const oscAst = new BinaryOpNode(
    'OR',
    new BinaryOpNode('AND', new UnaryOpNode(new VariableNode('IN0', span0), span0), new VariableNode('IN1', span0), span0),
    new BinaryOpNode('AND', new VariableNode('IN0', span0), new UnaryOpNode(new VariableNode('IN1', span0), span0), span0),
    span0
  );
  const seqCheck = SequentialUnrollVerifier.verify({
    ast: oscAst,
    channelAstMap: {},
    sequence: oscPreset.sequentialSequence,
    qPrevVar: oscPreset.qPrevVar
  });
  assert.strictEqual(seqCheck.isFullyVerified, true, 'CLOCK_OSCILLATOR AST must pass sequential unroll');

  // 6. Layer A: Phase II Callable Gene-Module Vault (Dembski Red Lines + Tiers 1-3)
  const bioLib = new BioLibrary();
  const xorWinner = xorRes.bestIndividual;
  const xorExpandedAst = GaAstFormatter.expandOperonChannels(xorWinner.getPrimaryAst(), xorWinner.getChannelAstMap());

  // Red Line 1: reject Gen-0 module
  assert.throws(() => {
    bioLib.addModule({
      id: 'BAD_GEN0', name: 'Bad', arity: 2, evolvedAtGen: 0, exactMatchRatio: 1.0,
      genotype: xorWinner.getGenotype(), ast: xorExpandedAst
    });
  }, /Dembski Red Line 1/);

  // Register genuine evolved XOR module
  bioLib.addModule({
    id: 'EVOLVED_XOR', name: 'XOR_MOD', arity: 2, evolvedAtGen: Math.max(1, xorRes.generation),
    exactMatchRatio: 1.0, genotype: xorWinner.getGenotype(), ast: xorExpandedAst, tier: 'pleiotropic_live'
  });
  const paralog = bioLib.duplicateParalogue('EVOLVED_XOR');
  assert.strictEqual(paralog.tier, 'ohno_paralog');
  assert.strictEqual(paralog.paralogParentId, 'EVOLVED_XOR');

  const reg = bioLib.buildCallableRegistry();
  const slot0 = reg.getSlot(0);
  assert.strictEqual(slot0?.id, 'EVOLVED_XOR');

  // Test MOD0 ('111010') codon interception + evaluation + inlining + physical node count
  const callerGeno = '111010' + '010100' + '011000'; // MOD0(IN0, IN1)
  const callerParsed = GaPrefixParser.parseAll(GaCodonTranslator.translateBitstring(callerGeno, reg));
  assert.strictEqual(callerParsed.primaryAst?.kind, 'CALL_MOD');
  assert.strictEqual(
    GaAstEvaluator.evaluateBitvector({ ast: callerParsed.primaryAst, envBitvectors: env2, numVars: 2, moduleRegistry: reg }),
    0b0110
  );
  const inlined = reg.inlineCallModules(callerParsed.primaryAst);
  assert.notStrictEqual(inlined.kind, 'CALL_MOD');
  assert.ok(reg.countPhysicalAstNodes(callerParsed.primaryAst) > callerParsed.primaryAst.nodeCount);

  // 7. Layer B: 12-Epoch Genesis Lineage & EvolvedOrganValidators
  assert.strictEqual(GENESIS_EPOCHS.length, 12);
  const lineage = new GenesisLineageManager('UNBROKEN');
  assert.strictEqual(lineage.onEpochVictory({ epoch: 1, presetKey: 'XOR', genotype: xorWinner.getGenotype(), exactMatchRatio: 0.75, evolvedAtGen: 5, asts: [xorExpandedAst] }), false);
  assert.strictEqual(lineage.onEpochVictory({ epoch: 1, presetKey: 'XOR', genotype: xorWinner.getGenotype(), exactMatchRatio: 1.0, evolvedAtGen: xorRes.generation, asts: [xorExpandedAst] }), true);
  const ep2Seeds = lineage.resolveSeedsForEpoch(2);
  assert.strictEqual(ep2Seeds[0], xorWinner.getGenotype() + xorWinner.getGenotype(), 'Epoch 2 must use Ohno G+G duplication');

  const validXor = EvolvedOrganValidators.validateOrgan({ presetKey: 'XOR', outputAsts: [xorExpandedAst], strictMode: true });
  assert.strictEqual(validXor.valid, true);
  assert.throws(() => {
    EvolvedOrganValidators.validateOrgan({ presetKey: 'XOR', outputAsts: [new VariableNode('IN0', span0)], strictMode: true });
  }, /Zero-Simulation Invariant/);

  // 8. Layer C: BioHDL Dembski Linter, Compiler & Nested Composite Hierarchy
  const badSpec = {
    top_level: 'TOP',
    organelles: [{ id: 'ORG1', inputs: ['A'], outputs: ['Y'], truthTable: [[0.5]] }],
    modules: [{ id: 'TOP', inputs: ['A'], outputs: ['Y'], equation: 'Math.sin(A)', instances: [] }]
  };
  const badAudit = BioHdlDembskiLinter.audit(badSpec);
  assert.strictEqual(badAudit.passed, false);

  const nestedSpec = {
    top_level: 'TOP_SYS',
    organelles: [{
      id: 'LEAF_XOR',
      inputs: ['Bus[1..0]'],
      outputs: ['Y'],
      truthTable: [[0], [1], [1], [0]]
    }],
    modules: [
      {
        id: 'MID_STAGE',
        inputs: ['A', 'B'],
        outputs: ['M'],
        instances: [{ instanceId: 'u_xor', targetId: 'LEAF_XOR', inputMap: { 'Bus[1]': 'A', 'Bus[0]': 'B' }, outputMap: { Y: 'M' } }]
      },
      {
        id: 'TOP_SYS',
        inputs: ['X', 'Y'],
        outputs: ['Z'],
        instances: [{ instanceId: 'u_mid', targetId: 'MID_STAGE', inputMap: { A: 'X', B: 'Y' }, outputMap: { M: 'Z' } }]
      }
    ]
  };
  assert.strictEqual(BioHdlHierarchyEngine.validateGraph(nestedSpec).valid, true);
  const treeInfo = BioHdlHierarchyEngine.buildTree(nestedSpec);
  assert.strictEqual(treeInfo.isNestedHierarchy, true, '3-level BioHDL tree must be flagged isNestedHierarchy');

  const compiledLeaf = BioHdlCompiler.compileOrganelle(nestedSpec.organelles[0]);
  assert.deepStrictEqual(compiledLeaf.expandedInputs, ['Bus[1]', 'Bus[0]']);
  const evolvedLeaf = BioHdlHierarchyEngine.evolveOrganelleReal({ compiled: compiledLeaf, seed: 99, maxGens: 300 });
  const evalNested = BioHdlHierarchyEngine.evaluate({
    spec: nestedSpec,
    leafEvaluators: new Map([['LEAF_XOR', evolvedLeaf]]),
    inputs: { X: true, Y: false }
  });
  assert.strictEqual(evalNested.outputs.Z, true);
  assert.ok('TOP_SYS/u_mid/u_xor' in evalNested.traceByPath);

  // 9. Auxiliary: LenskiBranchEngine, QuineMcCluskey & BiomimeticAblationRunner
  const lenski = new LenskiBranchEngine(500);
  const snap = lenski.freezeFossil('main', xorRes, 'CONVERGED_MILESTONE');
  assert.strictEqual(lenski.thawAncestor('main', snap.snapshotId), xorWinner.getGenotype());
  lenski.createCounterfactualBranch({ newBranchId: 'alt', parentBranchId: 'main', sourceSnapshotId: snap.snapshotId });
  assert.strictEqual(lenski.compareLineageDivergence('main', 'alt').classification, 'CONVERGENT_PARALLEL');

  const qm = QuineMcCluskey.minimize({ numVars: 2, minterms: [1, 2] });
  assert.strictEqual(qm.selectedImplicants.length, 2);
  assert.ok(qm.gateCount > 0 && qm.transistorCount > 0);

  const ablation = BiomimeticAblationRunner.runExperiment({
    preset: xorPreset,
    toggles: { intronsOff: true, wrightDemesOff: true },
    sharedSeed: 777,
    populationSize: 60,
    maxGenerations: 60
  });
  assert.ok(ablation.control.bestFitness > 0 && ablation.ablatedLethalityPct >= 0);

  console.log('    ✓ Verified 64-Codon Table, Prefix AST, Evaluators, Operons, Hypercube, Selection, GaEngine, Vault, Lineage, BioHDL, Lenski, QM & Ablation.');
}
