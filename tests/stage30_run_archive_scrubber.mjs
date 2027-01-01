/**
 * Stage 30: .silisave Run Archive Recorder, Gzip Codec, Session Continuation
 * & Bit-Deterministic Timeline Scrubber
 */

import { SimulationWorld } from '../dist/engine/SimulationWorld.js';
import { RunArchiveRecorder } from '../dist/engine/storage/RunArchiveRecorder.js';
import { SilisaveCodec } from '../dist/engine/storage/SilisaveCodec.js';
import { EnvironmentPresetRegistry } from '../dist/engine/storage/EnvironmentPresetRegistry.js';
import { PresetCaptureBuilder } from '../dist/engine/storage/PresetCaptureBuilder.js';

export async function runStage30RunArchiveScrubberTests() {
  const world = new SimulationWorld(1337, 3);
  const recorder = new RunArchiveRecorder(0); // 0 = uncapped keyframes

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

  // 2. Gzip encode -> verify magic bytes & compression ratio -> decode round-trip
  const bundle = recorder.exportBundle();
  const rawArchiveJson = JSON.stringify(bundle);
  const rawBytes = new TextEncoder().encode(rawArchiveJson);
  const gzipBytes = await SilisaveCodec.encode(bundle);

  if (!SilisaveCodec.isGzip(gzipBytes)) {
    throw new Error('Expected SilisaveCodec.encode to produce gzip bytes (0x1f 0x8b).');
  }
  if (gzipBytes.byteLength >= rawBytes.byteLength * 0.5) {
    throw new Error(`Expected >50% gzip compression, got ${gzipBytes.byteLength} vs ${rawBytes.byteLength} bytes.`);
  }

  const parsedFromGzip = await SilisaveCodec.decodeBytes(gzipBytes);
  const parsedFromRaw = await SilisaveCodec.decodeBytes(rawBytes);
  if (parsedFromGzip.format !== 'silisave-archive' || parsedFromGzip.keyframes.length !== bundle.keyframes.length) {
    throw new Error('Gzip archive round-trip mismatch.');
  }
  if (parsedFromRaw.keyframes.length !== bundle.keyframes.length) {
    throw new Error('Legacy uncompressed JSON archive decode mismatch.');
  }

  const reader = new RunArchiveRecorder(0);
  reader.loadBundle(parsedFromGzip);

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

  // 5. Session continuation: resume from saved gzip archive into a fresh SimulationWorld and extend the run
  const resumedWorld = new SimulationWorld(9999, 2);
  const resumedRecorder = new RunArchiveRecorder(0);
  resumedRecorder.loadBundle(await SilisaveCodec.decodeBytes(gzipBytes));
  const priorCount = resumedRecorder.getKeyframeCount();
  const frontier = resumedRecorder.continueFromLatest(resumedWorld, 15);
  if (!frontier || resumedWorld.getTickCount() !== kfLast.tick) {
    throw new Error('continueFromLatest failed to restore frontier tick.');
  }
  for (let i = 0; i < 35; i++) {
    resumedWorld.step();
    resumedRecorder.onTick(resumedWorld);
  }
  if (resumedWorld.getTickCount() !== kfLast.tick + 35) {
    throw new Error(`Expected resumed tick ${kfLast.tick + 35}, got ${resumedWorld.getTickCount()}`);
  }
  if (resumedRecorder.getKeyframeCount() <= priorCount) {
    throw new Error(`Expected resumed recorder to append keyframes (${resumedRecorder.getKeyframeCount()} <= ${priorCount})`);
  }
  const resumedTele = resumedWorld.exportTelemetry();
  if (!resumedTele.ledger.isEnergyConserved || !resumedTele.ledger.isMatterConserved) {
    throw new Error(`Conservation violated after resumed session: dE=${resumedTele.ledger.energyBalanceDelta}, dM=${resumedTele.ledger.matterBalanceDelta}`);
  }

  // 6. Verify backward compatibility with single-frame .silisave snapshot files
  const singleSnap = world.captureStateSnapshot('Single_Snap_Test');
  const wrapped = RunArchiveRecorder.parseArchiveJson(JSON.stringify(singleSnap));
  if (wrapped.keyframes.length !== 1 || wrapped.keyframes[0].tick !== singleSnap.tick) {
    throw new Error('Single .silisave snapshot wrapping failed.');
  }

  // 7. Verify full .siliquarium biome + biology + founder-strain preset round-trip
  world.setMutationRate(0.042);
  world.setDuplicationRate(0.015);
  world.setDeletionRate(0.008);
  const capturedPreset = PresetCaptureBuilder.captureFromWorld(world, {
    name: 'Stage30_Custom_Biome',
    includeLivingFounders: true,
    seed: 777
  });
  const registry = EnvironmentPresetRegistry.getInstance();
  const reimportedPreset = registry.importFromJson(registry.exportToJson(capturedPreset));
  const presetWorld = new SimulationWorld(1, 3);
  presetWorld.loadEnvironmentPreset(reimportedPreset, false);
  if (Math.abs(presetWorld.getMutationRate() - 0.042) > 1e-6 || Math.abs(presetWorld.getDuplicationRate() - 0.015) > 1e-6) {
    throw new Error('Preset biology rates failed to round-trip.');
  }
  const presetTele = presetWorld.exportTelemetry();
  if (!presetTele.ledger.isEnergyConserved || !presetTele.ledger.isMatterConserved) {
    throw new Error(`Conservation violated after loading custom preset: dE=${presetTele.ledger.energyBalanceDelta}, dM=${presetTele.ledger.matterBalanceDelta}`);
  }
  registry.deletePreset(reimportedPreset.id);

  const ratioPct = ((1 - gzipBytes.byteLength / rawBytes.byteLength) * 100).toFixed(1);
  console.log(`    ✓ Verified auto-capture (${bundle.keyframes.length} KFs), gzip codec (${ratioPct}% reduction), scrubbing, continuation (+35t), and .siliquarium biome/founder preset round-trip (ΔE=0, ΔM=0).`);
}
