/**
 * Stage 30: .silisave Run Archive Recorder & Bit-Deterministic Timeline Scrubber
 */

import { SimulationWorld } from '../dist/engine/SimulationWorld.js';
import { RunArchiveRecorder } from '../dist/engine/storage/RunArchiveRecorder.js';

export function runStage30RunArchiveScrubberTests() {
  const world = new SimulationWorld(1337, 3);
  const recorder = new RunArchiveRecorder(20);

  // 1. Auto-capture periodic .silisave keyframes across a run
  recorder.startAutoCapture(15, 'Stage30_Documentary_Test');
  for (let i = 0; i < 46; i++) {
    world.step();
    recorder.onTick(world);
  }
  recorder.stopAutoCapture();

  if (recorder.getKeyframeCount() < 3) {
    throw new Error(`Expected >= 3 auto-captured keyframes, got ${recorder.getKeyframeCount()}`);
  }
  const kf0 = recorder.getKeyframes()[0];
  const kfLast = recorder.getKeyframes()[recorder.getKeyframeCount() - 1];
  if (kfLast.tick <= kf0.tick) {
    throw new Error(`Expected strictly increasing keyframe ticks (${kf0.tick} -> ${kfLast.tick})`);
  }

  // 2. Export bundle -> serialize JSON -> parse -> load into fresh recorder
  const bundle = recorder.exportBundle();
  const rawArchiveJson = JSON.stringify(bundle);
  const parsedBundle = RunArchiveRecorder.parseArchiveJson(rawArchiveJson);
  if (parsedBundle.format !== 'silisave-archive' || parsedBundle.keyframes.length !== bundle.keyframes.length) {
    throw new Error('Archive JSON round-trip mismatch.');
  }

  const reader = new RunArchiveRecorder(20);
  reader.loadBundle(parsedBundle);

  // 3. Scrub backward to Keyframe 0 and verify exact tick & First-Law conservation (ΔE = 0.000, ΔM = 0.000)
  const restored0 = reader.scrubToIndex(world, 0);
  if (!restored0 || world.getTickCount() !== kf0.tick) {
    throw new Error(`Scrub to index 0 failed: expected tick ${kf0.tick}, got ${world.getTickCount()}`);
  }
  const tele0 = world.exportTelemetry();
  if (!tele0.ledger.isEnergyConserved || !tele0.ledger.isMatterConserved) {
    throw new Error(`Conservation violated after scrub to KF 0: dE=${tele0.ledger.energyBalanceDelta}, dM=${tele0.ledger.matterBalanceDelta}`);
  }

  // 4. Scrub forward to last keyframe and verify exact tick & conservation
  const lastIdx = reader.getKeyframeCount() - 1;
  const restoredLast = reader.scrubToIndex(world, lastIdx);
  if (!restoredLast || world.getTickCount() !== kfLast.tick) {
    throw new Error(`Scrub to last index failed: expected tick ${kfLast.tick}, got ${world.getTickCount()}`);
  }
  const teleLast = world.exportTelemetry();
  if (!teleLast.ledger.isEnergyConserved || !teleLast.ledger.isMatterConserved) {
    throw new Error(`Conservation violated after scrub to last KF: dE=${teleLast.ledger.energyBalanceDelta}, dM=${teleLast.ledger.matterBalanceDelta}`);
  }

  // 5. Verify backward compatibility with single-frame .silisave snapshot files
  const singleSnap = world.captureStateSnapshot('Single_Snap_Test');
  const wrapped = RunArchiveRecorder.parseArchiveJson(JSON.stringify(singleSnap));
  if (wrapped.keyframes.length !== 1 || wrapped.keyframes[0].tick !== singleSnap.tick) {
    throw new Error('Single .silisave snapshot wrapping failed.');
  }

  console.log(`    ✓ Verified auto-capture (${bundle.keyframes.length} KFs), JSON round-trip, backward/forward scrubbing (ΔE=0, ΔM=0), and single .silisave import.`);
}
