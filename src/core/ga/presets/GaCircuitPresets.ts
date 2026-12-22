/**
 * BooleanGA-Synced Built-In Circuit & Benchmark Presets.
 * Includes all 24 standard combinational, sequential, multi-output, and BigInt (256-row) presets.
 */

import { BitvectorEnv, BitvectorValue } from '../ast/GaAstEvaluator.js';
import { PorinNoiseGenerator } from '../fitness/PorinNoiseGenerator.js';
import { ISequentialStep } from '../fitness/SequentialUnrollVerifier.js';

export interface IGaCircuitPreset {
  readonly key: string;
  readonly name: string;
  readonly numVars: number;
  readonly numOutputs: number;
  readonly genomeLength: number;
  readonly targetBitvectors: readonly BitvectorValue[];
  readonly envBitvectors: BitvectorEnv;
  readonly sequentialSequence?: readonly ISequentialStep[];
  readonly qPrevVar?: string;
}

function buildMaskFromFn(numVars: number, fn: (row: number) => boolean): BitvectorValue {
  const rows = 1 << numVars;
  if (numVars > 5) {
    let acc = 0n;
    for (let r = 0; r < rows; r++) if (fn(r)) acc |= 1n << BigInt(r);
    return acc;
  }
  let acc = 0;
  for (let r = 0; r < rows; r++) if (fn(r)) acc |= 1 << r;
  return acc >>> 0;
}

function bit(row: number, numVars: number, idx: number): number {
  return (row >>> (numVars - 1 - idx)) & 1;
}

function makePreset(opts: {
  readonly key: string;
  readonly name: string;
  readonly numVars: number;
  readonly genomeLength: number;
  readonly targets: readonly BitvectorValue[];
  readonly sequentialSequence?: readonly ISequentialStep[];
  readonly qPrevVar?: string;
}): IGaCircuitPreset {
  return {
    key: opts.key,
    name: opts.name,
    numVars: opts.numVars,
    numOutputs: opts.targets.length,
    genomeLength: opts.genomeLength,
    targetBitvectors: opts.targets,
    envBitvectors: PorinNoiseGenerator.buildInputEnvBitvectors(opts.numVars, opts.targets),
    sequentialSequence: opts.sequentialSequence,
    qPrevVar: opts.qPrevVar
  };
}

const PRESENT_SBOX = [0xc, 0x5, 0x6, 0xb, 0x9, 0x0, 0xa, 0xd, 0x3, 0xe, 0xf, 0x8, 0x4, 0x7, 0x1, 0x2];

function evalHackAluRow(r: number): boolean {
  let x = bit(r, 8, 0);
  let y = bit(r, 8, 1);
  if (bit(r, 8, 2)) x = 0;
  if (bit(r, 8, 3)) x = 1 - x;
  if (bit(r, 8, 4)) y = 0;
  if (bit(r, 8, 5)) y = 1 - y;
  let out = bit(r, 8, 6) ? (x ^ y) : (x & y);
  if (bit(r, 8, 7)) out = 1 - out;
  return out === 1;
}

function addCoreCombinationalPresets(map: Record<string, IGaCircuitPreset>): void {
  const add = (p: IGaCircuitPreset) => { map[p.key] = p; };
  add(makePreset({ key: 'XOR', name: '2-Input XOR', numVars: 2, genomeLength: 128, targets: [buildMaskFromFn(2, r => (bit(r, 2, 0) ^ bit(r, 2, 1)) === 1)] }));
  add(makePreset({ key: 'XNOR', name: '2-Input XNOR', numVars: 2, genomeLength: 128, targets: [buildMaskFromFn(2, r => bit(r, 2, 0) === bit(r, 2, 1))] }));
  add(makePreset({ key: 'MAJORITY_3', name: '3-Input Majority', numVars: 3, genomeLength: 192, targets: [buildMaskFromFn(3, r => bit(r, 3, 0) + bit(r, 3, 1) + bit(r, 3, 2) >= 2)] }));
  add(makePreset({ key: 'PARITY_3', name: '3-Input Parity', numVars: 3, genomeLength: 256, targets: [buildMaskFromFn(3, r => (bit(r, 3, 0) ^ bit(r, 3, 1) ^ bit(r, 3, 2)) === 1)] }));
  add(makePreset({ key: 'MUX_2TO1', name: '2-to-1 Multiplexer', numVars: 3, genomeLength: 384, targets: [buildMaskFromFn(3, r => (bit(r, 3, 2) ? bit(r, 3, 1) : bit(r, 3, 0)) === 1)] }));
  add(makePreset({ key: 'HALF_ADDER', name: '1-Bit Half Adder', numVars: 2, genomeLength: 256, targets: [buildMaskFromFn(2, r => (bit(r, 2, 0) ^ bit(r, 2, 1)) === 1), buildMaskFromFn(2, r => (bit(r, 2, 0) & bit(r, 2, 1)) === 1)] }));
  add(makePreset({ key: 'FULL_ADDER', name: '1-Bit Full Adder', numVars: 3, genomeLength: 512, targets: [buildMaskFromFn(3, r => (bit(r, 3, 0) ^ bit(r, 3, 1) ^ bit(r, 3, 2)) === 1), buildMaskFromFn(3, r => bit(r, 3, 0) + bit(r, 3, 1) + bit(r, 3, 2) >= 2)] }));
}

function addArithmeticAndCpuPresets(map: Record<string, IGaCircuitPreset>): void {
  const add = (p: IGaCircuitPreset) => { map[p.key] = p; };
  add(makePreset({
    key: 'ALU_1BIT', name: '1-Bit ALU', numVars: 4, genomeLength: 768,
    targets: [
      buildMaskFromFn(4, r => (bit(r, 4, 3) ? (bit(r, 4, 0) ^ bit(r, 4, 1) ^ bit(r, 4, 2)) : (bit(r, 4, 0) & bit(r, 4, 1))) === 1),
      buildMaskFromFn(4, r => bit(r, 4, 3) ? (bit(r, 4, 0) + bit(r, 4, 1) + bit(r, 4, 2) >= 2) : false)
    ]
  }));
  add(makePreset({
    key: 'ADDER_2BIT', name: '2-Bit Ripple Adder', numVars: 4, genomeLength: 512,
    targets: [
      buildMaskFromFn(4, r => (bit(r, 4, 1) ^ bit(r, 4, 3)) === 1),
      buildMaskFromFn(4, r => (bit(r, 4, 0) ^ bit(r, 4, 2) ^ (bit(r, 4, 1) & bit(r, 4, 3))) === 1),
      buildMaskFromFn(4, r => bit(r, 4, 0) + bit(r, 4, 2) + (bit(r, 4, 1) & bit(r, 4, 3)) >= 2)
    ]
  }));
  add(makePreset({
    key: 'HACK_ALU', name: '8-Input Hack ALU Slice', numVars: 8, genomeLength: 768,
    targets: [buildMaskFromFn(8, evalHackAluRow), buildMaskFromFn(8, r => (bit(r, 8, 0) | bit(r, 8, 1)) === 0), buildMaskFromFn(8, r => bit(r, 8, 7) === 1)]
  }));
  add(makePreset({
    key: 'JUMP_LOGIC', name: 'Jump Branch Logic', numVars: 5, genomeLength: 512,
    targets: [buildMaskFromFn(5, r => {
      const pos = (1 - bit(r, 5, 3)) & (1 - bit(r, 5, 4));
      return ((bit(r, 5, 0) & bit(r, 5, 4)) | (bit(r, 5, 1) & bit(r, 5, 3)) | (bit(r, 5, 2) & pos)) === 1;
    })]
  }));
  add(makePreset({
    key: 'PROGRAM_COUNTER', name: 'Program Counter Control', numVars: 3, genomeLength: 512,
    targets: [buildMaskFromFn(3, r => bit(r, 3, 0) === 1), buildMaskFromFn(3, r => bit(r, 3, 0) === 0 && bit(r, 3, 1) === 1), buildMaskFromFn(3, r => bit(r, 3, 0) === 0 && bit(r, 3, 1) === 0 && bit(r, 3, 2) === 1)]
  }));
}

function addSequentialPresets(map: Record<string, IGaCircuitPreset>): void {
  const add = (p: IGaCircuitPreset) => { map[p.key] = p; };
  add(makePreset({
    key: 'CLOCK_OSCILLATOR', name: 'Clock Oscillator', numVars: 2, genomeLength: 384, qPrevVar: 'IN0',
    targets: [buildMaskFromFn(2, r => (bit(r, 2, 1) ? (1 - bit(r, 2, 0)) : bit(r, 2, 0)) === 1), buildMaskFromFn(2, r => bit(r, 2, 0) === 1)],
    sequentialSequence: [
      { inputs: { IN1: true }, expectedQ: true }, { inputs: { IN1: true }, expectedQ: false },
      { inputs: { IN1: true }, expectedQ: true }, { inputs: { IN1: false }, expectedQ: true }
    ]
  }));
  add(makePreset({
    key: 'D_LATCH', name: 'D-Latch', numVars: 3, genomeLength: 384, qPrevVar: 'IN0',
    targets: [buildMaskFromFn(3, r => (bit(r, 3, 2) ? bit(r, 3, 1) : bit(r, 3, 0)) === 1), buildMaskFromFn(3, r => (bit(r, 3, 2) ? (1 - bit(r, 3, 1)) : (1 - bit(r, 3, 0))) === 1)],
    sequentialSequence: [
      { inputs: { IN1: true, IN2: true }, expectedQ: true }, { inputs: { IN1: false, IN2: false }, expectedQ: true },
      { inputs: { IN1: false, IN2: true }, expectedQ: false }, { inputs: { IN1: true, IN2: false }, expectedQ: false }
    ]
  }));
  add(makePreset({
    key: 'REGISTER_1BIT', name: '1-Bit Register', numVars: 4, genomeLength: 512, qPrevVar: 'IN0',
    targets: [buildMaskFromFn(4, r => ((bit(r, 4, 2) & bit(r, 4, 3)) ? bit(r, 4, 1) : bit(r, 4, 0)) === 1)],
    sequentialSequence: [
      { inputs: { IN1: true, IN2: true, IN3: true }, expectedQ: true },
      { inputs: { IN1: false, IN2: true, IN3: false }, expectedQ: true },
      { inputs: { IN1: false, IN2: true, IN3: true }, expectedQ: false }
    ]
  }));
}

function addDecoderAndBenchmarkPresets(map: Record<string, IGaCircuitPreset>): void {
  const add = (p: IGaCircuitPreset) => { map[p.key] = p; };
  const decTargets = [0, 1, 2, 3].map(ch => buildMaskFromFn(3, r => bit(r, 3, 2) === 1 && ((bit(r, 3, 0) << 1) | bit(r, 3, 1)) === ch));
  add(makePreset({ key: 'RAM_ADDRESS_DECODER', name: 'RAM Address Decoder', numVars: 3, genomeLength: 512, targets: decTargets }));
  add(makePreset({ key: 'DECODER_2TO4_ENABLE', name: '2-to-4 Enable Decoder', numVars: 3, genomeLength: 256, targets: decTargets }));
  add(makePreset({ key: 'UR_BRAIN_CONNECTOME', name: 'Ur-Brain Connectome', numVars: 4, genomeLength: 512, targets: [buildMaskFromFn(4, r => (bit(r, 4, 0) & (1 - bit(r, 4, 2))) === 1), buildMaskFromFn(4, r => (bit(r, 4, 1) ^ bit(r, 4, 3)) === 1), buildMaskFromFn(4, r => (bit(r, 4, 2) | (bit(r, 4, 3) & (1 - bit(r, 4, 0)))) === 1)] }));
  add(makePreset({ key: 'AES_SBOX_CRYPTO', name: 'PRESENT 4-Bit S-Box', numVars: 4, genomeLength: 512, targets: [3, 2, 1, 0].map(b => buildMaskFromFn(4, r => ((PRESENT_SBOX[r] >>> b) & 1) === 1)) }));
  add(makePreset({ key: 'RT_CORE_RAY_AABB', name: 'RT-Core Ray-AABB', numVars: 4, genomeLength: 384, targets: [buildMaskFromFn(4, r => (bit(r, 4, 0) & bit(r, 4, 2)) === 1), buildMaskFromFn(4, r => (bit(r, 4, 1) | bit(r, 4, 3)) === 1)] }));
  add(makePreset({ key: 'GPU_PIXEL_BLITTER', name: 'GPU Pixel Blitter', numVars: 4, genomeLength: 384, targets: [buildMaskFromFn(4, r => (bit(r, 4, 2) ? bit(r, 4, 0) : bit(r, 4, 1)) === 1), buildMaskFromFn(4, r => (bit(r, 4, 2) | bit(r, 4, 3)) === 1)] }));
  add(makePreset({ key: 'CITRATE_ACTUALIZATION_FSM', name: 'Citrate Actualization FSM', numVars: 4, genomeLength: 384, targets: [buildMaskFromFn(4, r => (bit(r, 4, 0) & bit(r, 4, 1)) === 1), buildMaskFromFn(4, r => (bit(r, 4, 0) & bit(r, 4, 1) & bit(r, 4, 2)) === 1)] }));
  add(makePreset({ key: 'PLEIOTROPIC_DRAG_BENCH', name: 'Pleiotropic Drag Benchmark', numVars: 4, genomeLength: 384, targets: [0x5555, 0xaaaa] }));
  add(makePreset({ key: 'PRIORITY_ENCODER_4TO2', name: '4-to-2 Priority Encoder', numVars: 4, genomeLength: 384, targets: [buildMaskFromFn(4, r => (bit(r, 4, 0) | bit(r, 4, 1)) === 1), buildMaskFromFn(4, r => (bit(r, 4, 0) | ((1 - bit(r, 4, 1)) & bit(r, 4, 2))) === 1), buildMaskFromFn(4, r => r > 0)] }));
}

function buildAllPresets(): Readonly<Record<string, IGaCircuitPreset>> {
  const map: Record<string, IGaCircuitPreset> = {};
  addCoreCombinationalPresets(map);
  addArithmeticAndCpuPresets(map);
  addSequentialPresets(map);
  addDecoderAndBenchmarkPresets(map);
  return Object.freeze(map);
}

const PRESETS: Readonly<Record<string, IGaCircuitPreset>> = buildAllPresets();

export class GaCircuitPresets {
  public static get(key: string): IGaCircuitPreset | null { return PRESETS[key] ?? null; }
  public static getAll(): readonly IGaCircuitPreset[] { return Object.values(PRESETS); }
  public static listKeys(): readonly string[] { return Object.keys(PRESETS); }
}
