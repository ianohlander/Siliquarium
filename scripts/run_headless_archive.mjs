#!/usr/bin/env node

/**
 * Siliquarium Headless Multi-Keyframe .silisave Run Archive Generator
 *
 * Runs a deterministic, zero-DOM headless simulation (or resumes an existing
 * .silisave archive) and writes a gzip-compressed multi-keyframe .silisave
 * master archive that can be loaded in the browser UI at any time for Safari
 * Guide study, stain/Z-slice inspection, documentation figures, or movie filming.
 *
 * Usage:
 *   node scripts/run_headless_archive.mjs --ticks 10000 --interval 1000 --out deliverables/run.silisave
 *   node scripts/run_headless_archive.mjs --resume deliverables/run.silisave --ticks 10000 --out deliverables/run_extended.silisave
 */

import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { SimulationWorld } from '../dist/engine/SimulationWorld.js';
import { RunArchiveRecorder } from '../dist/engine/storage/RunArchiveRecorder.js';
import { SilisaveCodec } from '../dist/engine/storage/SilisaveCodec.js';
import { EnvironmentPresetRegistry } from '../dist/engine/storage/EnvironmentPresetRegistry.js';

function parseArgs(argv) {
  const opts = {
    ticks: 2000,
    interval: 500,
    seed: 42,
    radius: 5,
    soupDensity: 0.20,
    basaltDensity: 0.15,
    maxKeyframes: 0, // 0 = uncapped for offline headless runs
    name: 'Headless_Siliquarium_Run',
    out: 'deliverables/siliquarium_headless_run.silisave',
    resume: '',
    preset: ''
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--ticks' && next) { opts.ticks = Math.max(1, parseInt(next, 10)); i++; }
    else if (arg === '--interval' && next) { opts.interval = Math.max(10, parseInt(next, 10)); i++; }
    else if (arg === '--seed' && next) { opts.seed = parseInt(next, 10); i++; }
    else if (arg === '--radius' && next) { opts.radius = Math.max(2, parseInt(next, 10)); i++; }
    else if (arg === '--soup' && next) { opts.soupDensity = parseFloat(next); i++; }
    else if (arg === '--basalt' && next) { opts.basaltDensity = parseFloat(next); i++; }
    else if (arg === '--max-keyframes' && next) { opts.maxKeyframes = parseInt(next, 10); i++; }
    else if (arg === '--name' && next) { opts.name = next; i++; }
    else if (arg === '--out' && next) { opts.out = next; i++; }
    else if (arg === '--resume' && next) { opts.resume = next; i++; }
    else if (arg === '--preset' && next) { opts.preset = next; i++; }
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const world = new SimulationWorld({
    seed: opts.seed,
    radius: opts.radius,
    soupDensity: opts.soupDensity,
    basaltDensity: opts.basaltDensity
  });
  const recorder = new RunArchiveRecorder(opts.maxKeyframes);

  if (opts.resume) {
    const rawBytes = new Uint8Array(fs.readFileSync(opts.resume));
    const bundle = await SilisaveCodec.decodeBytes(rawBytes);
    recorder.loadBundle(bundle);
    const latest = recorder.continueFromLatest(world, opts.interval);
    if (!latest) {
      throw new Error(`Archive ${opts.resume} contained no keyframes to resume.`);
    }
    console.log(`[ARCHIVE] Resumed "${bundle.runName}" from KF ${latest.index + 1}/${bundle.keyframes.length} (Tick ${latest.tick}, Gen ${latest.generation})`);
  } else {
    if (opts.preset) {
      const presetJson = fs.readFileSync(opts.preset, 'utf8');
      const preset = EnvironmentPresetRegistry.getInstance().importFromJson(presetJson);
      world.loadEnvironmentPreset(preset, false);
      console.log(`[ARCHIVE] Loaded biome preset "${preset.name}" from ${opts.preset} (${preset.founderStrains?.length ?? 0} founders)`);
    }
    recorder.startAutoCapture(opts.interval, opts.name);
    recorder.captureNow(world, `Tick ${world.getTickCount()} (Initial)`);
    console.log(`[ARCHIVE] Starting fresh headless run "${opts.name}" (seed=${opts.seed}, radius=${world.getRadius()})`);
  }

  const startTick = world.getTickCount();
  const targetTick = startTick + opts.ticks;
  const t0 = performance.now();

  for (let i = 0; i < opts.ticks; i++) {
    world.step();
    const kf = recorder.onTick(world);
    if (kf) {
      console.log(`  [KF #${kf.index + 1}] Tick ${kf.tick}/${targetTick} | Gen ${kf.generation} | ${kf.livingCount} cells | ${kf.cladeCount} clades`);
    }
  }

  if (world.getTickCount() !== recorder.getKeyframes()[recorder.getKeyframeCount() - 1]?.tick) {
    recorder.captureNow(world, `Tick ${world.getTickCount()} (Final)`);
  }
  recorder.stopAutoCapture();

  const tele = world.exportTelemetry();
  if (!tele.ledger.isEnergyConserved || !tele.ledger.isMatterConserved) {
    throw new Error(`Conservation check failed: dE=${tele.ledger.energyBalanceDelta}, dM=${tele.ledger.matterBalanceDelta}`);
  }

  const bundle = recorder.exportBundle();
  const rawJsonBytes = Buffer.byteLength(JSON.stringify(bundle), 'utf8');
  const compressed = await SilisaveCodec.encode(bundle);

  const outPath = path.resolve(opts.out);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, compressed);

  const elapsedSec = ((performance.now() - t0) / 1000).toFixed(2);
  const ratio = ((1 - compressed.byteLength / rawJsonBytes) * 100).toFixed(1);
  console.log(`[ARCHIVE] Wrote ${outPath}`);
  console.log(`  Keyframes: ${bundle.keyframes.length} | Ticks: ${startTick} -> ${world.getTickCount()} (${elapsedSec}s)`);
  console.log(`  Size: ${(compressed.byteLength / 1024).toFixed(1)} KB gzip (from ${(rawJsonBytes / 1024).toFixed(1)} KB JSON, ${ratio}% reduction)`);
  console.log(`  Conservation: dE=${tele.ledger.energyBalanceDelta}, dM=${tele.ledger.matterBalanceDelta}`);
}

main().catch((err) => {
  console.error('[ARCHIVE] Fatal error:', err);
  process.exit(1);
});
