import assert from 'node:assert';
import { HexCoord3D, BiomeType } from '../dist/core/index.js';
import {
  SimulationWorld,
  RedoxWasteCascade,
  HydrothermalWeatherField,
  DynamicVentGeology,
  AbyssalEcologicalChannels,
  DeepVentEcosystemCoordinator
} from '../dist/engine/index.js';

export function runStage27() {
  // 1. Redox Waste Ladder (S0 -> S1 -> S2 -> S3) + Delta-pH PMF + Trace Metal Bell Curve
  const redox = new RedoxWasteCascade(1000);
  const c0 = new HexCoord3D(0, 0, 0);
  redox.seedPorePool(c0, { s0: 10, s1: 0, s2: 0, s3: 0, traceMetal: 0.38 });

  const step0 = redox.catalyzeRedoxStep(c0, 0, 6);
  assert.strictEqual(step0.consumed, 6, 'S0->S1 must consume 6 units');
  assert.strictEqual(step0.excreted, 6, 'S0->S1 must excrete 6 units of S1 waste');
  assert.ok(step0.wasteToxicity > 0, 'Excess S1 waste should register toxicity');

  const step1 = redox.catalyzeRedoxStep(c0, 1, 4);
  assert.strictEqual(step1.consumed, 4, 'Syntrophic S1->S2 consumer must utilize S1 waste');
  const step2 = redox.catalyzeRedoxStep(c0, 2, 2);
  assert.strictEqual(step2.consumed, 2, 'Terminal S2->S3 consumer must utilize S2');
  assert.ok(redox.getMassConservationDelta() < 1e-9, 'Redox ladder must conserve total mass to 0.000');

  const alkBattery = redox.evaluateNaturalPhBattery(9.6, 7.8);
  assert.ok(alkBattery.passiveTrickleEnergy > 0 && alkBattery.acidDrainPenalty === 0, 'Alkaline Delta-pH must trickle-charge');
  const acidStress = redox.evaluateNaturalPhBattery(3.1, 7.8);
  assert.ok(acidStress.acidDrainPenalty > 0 && acidStress.passiveTrickleEnergy === 0, 'Acidic black smoker must impose proton drain');

  const optMetal = redox.evaluateMetalCatalysis(0.38, 0);
  const toxicMetal = redox.evaluateMetalCatalysis(0.95, 0);
  const chelatedMetal = redox.evaluateMetalCatalysis(0.95, 0.9);
  assert.ok(optMetal.catalyticMultiplier > 1.2, 'Goldilocks trace metal window must boost catalysis');
  assert.ok(toxicMetal.porinJammingRisk > 0.5, 'Excess heavy metal must jam unshielded porins');
  assert.ok(chelatedMetal.porinJammingRisk < toxicMetal.porinJammingRisk, 'Chelator must mitigate heavy-metal toxicity');

  // 2. Hydrothermal Micro-Weather Eddies, Overlapping Tidal Beat Harmonics & Acoustics
  const weather = new HydrothermalWeatherField();
  const tEarly = weather.evaluateTidalHarmonics(15);
  const tBeat = weather.evaluateTidalHarmonics(195);
  assert.ok(tEarly.beatEnvelope !== tBeat.beatEnvelope, 'Overlapping semi-diurnal + spring-neap harmonics must modulate beat envelope');
  weather.emitVibration(c0, 0.9, 4, 10);
  const nearVib = weather.sampleLocalWeather(new HexCoord3D(1, 0, 0), 11);
  const farVib = weather.sampleLocalWeather(new HexCoord3D(8, 0, 0), 11);
  assert.ok(nearVib.acousticPulse > farVib.acousticPulse && nearVib.acousticPulse > 0, 'Waterborne vibration must attenuate cleanly with distance');
  weather.pruneExpiredVibrations(20);
  assert.strictEqual(weather.getActiveEmitterCount(), 0, 'Expired acoustic pulses must prune cleanly');

  // 3. Dynamic Vent Geology: Mineral Crusting, Rock Micro-Porosity & Vent Lifecycles
  const geo = new DynamicVentGeology({ initialVentCoord: c0, ventLifespanTicks: 220, basinRadius: 8, crustRate: 0.25 });
  const crust1 = geo.updateMineralCrust(c0, 260, 0);
  assert.ok(crust1 > 0, 'Steep thermal boundary must precipitate mineral crust');
  const crustDissolved = geo.updateMineralCrust(c0, 20, 1.0);
  assert.ok(crustDissolved < crust1, 'Siderophore chelator must dissolve mineral crust');
  const poreGeo = geo.samplePoreGeology(new HexCoord3D(2, -1, 0));
  assert.ok(['narrow', 'medium', 'wide'].includes(poreGeo.aperture), 'Pore must carry deterministic rock aperture');
  for (let i = 0; i < 225; i++) geo.stepVentLifecycle();
  assert.strictEqual(geo.getVentState().migrationCount, 1, 'Exhausted vent must migrate to a new trench quadrant');

  // 4. Abyssal Ecological Channels: Bioluminescence, Seasonal Marine Snow & Viral Phage Rain
  const eco = new AbyssalEcologicalChannels(1000, 50);
  assert.strictEqual(eco.emitBioluminescence(c0, 1, 5), true, 'Conserved optical pulse should emit for 1 energy token');
  const lit = eco.sampleAt(new HexCoord3D(1, 0, 0), 6, 0.5);
  assert.ok(lit.photonBioFlux > 0, 'Neighboring pore must detect bioluminescent pulse');
  const snowCoords = [new HexCoord3D(4, 0, 4), new HexCoord3D(5, 0, 4)];
  const snow = eco.stepMarineSnow(2, snowCoords);
  assert.ok(snow.activeSeason && snow.depositedMass > 0, 'Seasonal marine snow must deposit conserved mass');
  const eaten = eco.consumeMarineSnow(snowCoords[0], 0.1);
  assert.ok(Math.abs(eaten - 0.1) < 1e-9, 'Detritivore must consume settled marine snow');
  eco.releaseLysisPhage(c0, 'clade-alpha', [3, 12, 27, 41], 6);
  const phageSample = eco.sampleAt(c0, 7, 0.8);
  assert.ok(phageSample.localPhageCount === 1 && phageSample.killTheWinnerPressure > 0, 'Lysis phage must drive Kill-the-Winner pressure');
  const frag = eco.harvestPhageFragment(c0);
  assert.ok(frag && frag.codonPayload.length === 4, 'Passive HGT must harvest raw inert donor codons');

  // 5. Live SimulationWorld Closed-Loop Feedback Wiring + First-Law Conservation (DeltaE=0, DeltaM=0)
  const world = new SimulationWorld({ radius: 4, minZ: -1, maxZ: 2, seed: 777, seedingMode: 'founders' });
  for (let t = 0; t < 40; t++) world.step();
  const sample = world.samplePoreMicroEnvironment(new HexCoord3D(0, 0, 0));
  assert.ok(sample.micro.temperatureC > 2, 'Live SimulationWorld must expose continuous per-pore scalar microenvironment');
  assert.ok(sample.weather.eddyMultiplier > 0, 'Live SimulationWorld must expose localized micro-weather eddies');
  assert.ok(world.getDeepVentEcosystem().verifyConservation().isConserved, 'DeepVentEcosystemCoordinator must satisfy First-Law conservation');
  const tele = world.exportTelemetry();
  assert.strictEqual(tele.ledger.isEnergyConserved, true, 'Closed-loop SimulationWorld must maintain exact DeltaE === 0');
  assert.strictEqual(tele.ledger.isMatterConserved, true, 'Closed-loop SimulationWorld must maintain exact DeltaM === 0');
  assert.ok(world.getDeepVentEcosystem().ecologicalChannels.getConservationAudit().cumulativeSnowDeposited > 0, 'Live SimulationWorld must deposit seasonal marine snow onto upper surface pores');

  const coord = new DeepVentEcosystemCoordinator({ primaryBiome: BiomeType.ALKALINE_SERPENTINITE });
  coord.stepEcosystem(1, snowCoords);
  assert.ok(coord.verifyConservation().isConserved, 'Standalone coordinator must conserve mass and energy');

  console.log('    ✓ Verified All 12 Deep-Vent Systems, Closed-Loop Metabolic/Sensory/Lysis Feedback & Exact First-Law Conservation.');
}
