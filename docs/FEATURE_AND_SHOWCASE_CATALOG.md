# Siliquarium Master Feature, Education & Showcase Catalog

**Status:** Comprehensive Product, Documentation & Marketing Master Reference  
**Verified Against:** Live TypeScript Codebase (198 modules in `src/`), 31 Automated Test Stages (`tests/`), Adversarial Falsification Suites (Rounds 1–5), Documentation Corpus (`docs/`), and Media Deliverables (`deliverables/`)

---

## 1. Executive Capability Map

Siliquarium is a unified **computational biophysics laboratory, 3D world-sculpting studio, digital paleontology observatory, interactive courseware platform, and tactical clade-competition arena** built on a deterministic, Zero-DOM TypeScript simulation kernel with strict thermodynamic conservation ($\Delta E \equiv 0.000, \Delta M \equiv 0.000$) and zero active information ($I_+ = 0$).

| Capability Pillar | Status | Key Modules & Entry Points |
| :--- | :---: | :--- |
| **1. 3D World Drawing & Geomorphology Sculpting** | **LIVE** | `LabFlyout.ts`, `SimulationWorld.ts`, `RuggedTerrainGenerator.ts`, `EnvironmentPresetRegistry.ts`, `PresetCaptureBuilder.ts` |
| **2. Organism Cultivation, Cryo-Banking & Arena Play** | **LIVE (Local 1v1)** | `BioBank.ts`, `AbyssalArenaController.ts`, `src/core/ga/` (BooleanGA v3.2.0 Bridge), `AudioSynthesizer.ts` |
| **3. Hosted Multiplayer Tournaments & Global Leaderboards** | **ROADMAP** | Blueprinted in `marketing/01_*` & `marketing/07_*` (local 1v1 arena + `.siliquarium` challenge sharing are live) |
| **4. Autopoietic Physics, Metazoan & Cambrian Kernel** | **LIVE** | `src/core/`, `src/engine/`, 12 Deep-Vent systems, 9 sensory porins, Epistemic Cut, 31 test stages |
| **5. Confocal Optics, 5 Stains & EDA Circuit Microscope** | **LIVE** | `SeafloorRenderer3D.ts`, `PrototypePresentationPipeline.ts`, `ViewModeTurretController.ts`, `FilterTurretController.ts`, `EdaSchematicRenderer.ts`, `CircuitAutopsyModal.ts` |
| **6. Paleontology, Phylogeny & Git-for-Alife Branching** | **LIVE** | `DigitalPaleontologist.ts`, `MotifScanner.ts`, `WeisfeilerLehmanHasher.ts`, `PhylogenyModal.ts`, `EvolutionaryBranchModal.ts`, `SiliquariumDB.ts` |
| **7. Portable Artifacts (`.siliquarium`, Bio-Bank, Gzip `.silisave`)** | **LIVE** | `RunArchiveRecorder.ts`, `SilisaveCodec.ts`, `ArchiveScrubberController.ts`, `scripts/run_headless_archive.mjs` |
| **8. Interactive Education, Safari Co-Pilot & Docs Corpus** | **LIVE** | `PedagogicalCourseController.ts`, `NaturalistAssistant.ts`, `ChronicleTourGuide.ts`, 20 Specimen Dossiers, Full-Year Syllabus, 1080p Documentaries |

---

## 2. 3D World Drawing, Geomorphology Sculpting & Biome Presets

Siliquarium's **Design Studio (CAD)** lets users draw, sculpt, parameterize, save, and share complete 3D hydrothermal seafloors:

### 2.1 Interactive 3D Hexagonal Sculpting Brushes (`StudioBrushMode`)
- **7 Tactile CAD Brushes:**
  1. `select` — Inspect pores, cells, carcasses, and spores.
  2. `basalt` — Raise impermeable 3D basalt walls, ridges, and labyrinths to isolate basins or create speciation barriers.
  3. `excavate` — Carve rock pores and subterranean caverns out of solid bedrock.
  4. `trench` — Cut deep abyssal trenches (`z = -1`) to disrupt benthic diffusion and create dispersal gaps.
  5. `vent` — Place or reposition primary and offshoot hydrothermal chimneys.
  6. `inoculate` — Pipette tool that drops selected frozen strains from the **Bio-Bank** onto exact `(q, r, z)` pores.
  7. `clear` — Erase residents or obstacles to reset specific chambers.
- **Blank Canvas & Procedural Seafloor Generator:** Start from flat bare bedrock, solid basalt, habitable caverns, or aqueous voids—or synthesize rugged 3D stepped terraces parameterized by radius (`3–14`), vertical bounds (`minZ`/`maxZ`), basalt density, terrain roughness, subterranean niche fraction, and offshoot vent count.
- **Seeding Modes:** Boot any sculpted world as **Founders**, **Prebiotic Soup**, **Bio-Bank**, or **Sterile** (empty chamber ready for manual strain placement).

### 2.2 Geological, Biogeochemical & Evolutionary Controls
- **Hydrothermal & Geodynamic Engine:** Tune vent energy cap/temperature, plume wandering, chemical regime cycling, and 9 independent geodynamic hazard rates (earthquakes, lava flows, chimney spalling, hydrothermal surges, toxic spikes, tidal currents, marine snow, vent migration, cryogenic downwelling).
- **Biological Evolution Parameters:** Tune point mutation rate, gene duplication rate, deletion rate, soup density, and deterministic PRNG seed.
- **Portable `.siliquarium` Biome Presets (`EnvironmentPresetRegistry` & `PresetCaptureBuilder`):**
  - 5+ built-in geological templates (Twin Smokers Caldera, Abyssal Trench, Alkaline Mound, Labyrinth, Lenski Chamber).
  - One-click **Save** (persists to `localStorage`), **Export `.siliquarium`**, and **Import `.siliquarium`** capturing full 3D geology, vents, geodynamics, deep-vent biogeochemistry, biological evolution rates, PRNG seed, and **optional living/pre-evolved founder silicoids** currently on the seafloor.
  - Works identically in the browser UI and headless CLI (`npm run archive:run -- --preset custom.siliquarium`).

---

## 3. Cultivating Organisms & Preparing for Arena / Tournament Play

Siliquarium supports a complete **evolve → harvest → freeze → engineer/test → battle** loop:

### 3.1 Cultivating & Harvesting Evolved Silicoids (`BioBank` Cryo-Vault)
- Evolve organisms naturally inside custom hydrothermal biomes (selecting for toxin resistance, energy efficiency, predation, kleptoplasty, circadian entrainment, or multicellular coordination).
- **Freeze & Catalog:** Save standout organisms into the **Bio-Bank Cryo-Vault** (`BioBank.ts`) with their exact `GenomeSafe` bitstring, circuit topology, discovered Uri Alon motifs, and taxonomic binomial.
- **Export & Import Strain Libraries:** Share individual evolved lineages or entire Bio-Bank rosters as portable JSON files, or bake them directly into `.siliquarium` challenge biomes as `founderStrains`.
- **Bio-CAD & BooleanGA v3.2.0 Bridge (`src/core/ga/`):** Inspect and test candidate circuits via Quine-McCluskey minimization, single-bit mutation ablation, BioHDL compilation, and the Open-Ended Toolkit Vault (`VentCircuitBridge`) before deploying lineages into live ecological chambers.

### 3.2 The Abyssal Arena (`AbyssalArenaController.ts`)
- **Dual-Portal Switcher:** Toggle instantaneously between **The Deep Lab** (full scientific instrumentation) and **The Abyssal Arena** (streamlined competitive duel HUD).
- **Live 1v1 Clade Tug-of-War:** Real-time biomass balance bar pitting competing clades head-to-head across timed matches (default 180s) with live arcade combat feed, creature trait badges, Web Audio feedback (`AudioSynthesizer.ts`), and victory/defeat resolution.
- **7-Card Tactical Action Deck (Thermodynamically Conserved):** Spend regenerating TAP Mana on physical environmental perturbations—all audited under $\Delta E = 0, \Delta M = 0$:
  1. **Substrate C Bloom** (pyrophosphate surge supercharging Cit+ clades)
  2. **Substrate D Bloom** (ammonia nitrogen + matter surge)
  3. **Acoustic Shock** (infrasound cavitation taxing high-gate rivals via Landauer dissipation)
  4. **Photon Flare** (thermal IR pulse triggering anticipatory C-FFL circuits)
  5. **Siderophore Rain** (basalt chelation releasing mineral matter)
  6. **Tidal Inversion** (current shear scattering pelagic spores across rival territory)
  7. **Acid Purge** (heavy-metal Stream T wave eliminating unshielded competitors)
- **Tournament Play Readiness:** Local 1v1 duels, Bio-Bank strain preparation, and shareable `.siliquarium` arena challenges are **fully operational today**. Online matchmaking, hosted multi-round tournament brackets, and global leaderboards remain a future cloud/server milestone.

---

## 4. Core Biophysical & Evolutionary Simulation Engine

- **Howard Pattee's Epistemic Cut:** Inert 1D symbolic bitstrings (`GenomeSafe`) strictly separated from active CMOS catalytic networks (`PoreWorkshop`); mutations occur solely during reproduction.
- **First-Law Conservation & Zero Smuggling:** Strict closed-universe energy and mass accounting ($\Delta E \equiv 0.000, \Delta M \equiv 0.000$), Landauer switching costs ($k_B T \ln 2$), blind replication/mutation operators ($I_+ = 0$), and zero pre-baked `XOR`/`NAND`/`NOR` primitives (complex logic must evolve from `{AND, OR, NOT}`).
- **Rich Deep-Vent Ecology (Stages 18–29):**
  - 64-entry degenerate codon table with neutral introns, gene duplication/deletion, and chimeric recombination.
  - 9 physical sensory porins (Streams A–D, Toxin T, Photon IR, Baro-Acoustic, Mechano-Touch, Electro-Redox).
  - 12 coupled deep-vent biogeochemical, micro-weather, dynamic geology, and ecological channels.
  - Advanced biological strategies: pelagic spore dispersal & advection, slime mold treadmilling, biofilm EPS secretion, siderophore basalt chelation, paracrine syntrophy (DIET), vampiric kleptoplasty, endosymbiosis, and Cambrian/metazoan physics (multi-organelle cells, bonded chains, ocelli, 2-axis morphogen organs, multi-hop nerves, contractile motility, engulfment).
  - Twin-basin speciation corridor (`TwinBasinWorld`) and autonomous headless server with SSE streaming (`HeadlessSimulationHost`).

---

## 5. Visualization, Optics, Microscopy & Paleontology Suite

- **5 Integrated Workspaces (+ Arena Portal):** Observatory (Zen view), Safari (Naturalist Co-Pilot), Laboratory (Bio-CAD), Design Studio (3D Sculptor), Chronicle (Kinematics & Guided Tour), and Abyssal Arena.
- **Dual Spatial Optics (`ViewModeTurretController`):** Instant switch between **3D ROV Seafloor** (matte basalt, bathymetric terrain, volumetric plumes, semantic Macro → Organs → Cells zoom, 12-behavior overlays) and **Confocal Z-Slice** microscopy with calibrated scale bars.
- **5-Stain Histological Filter Turret (`FilterTurretController`):** Orthogonal real-time fluorescent stains (Morphology, Gene Regulatory Networks, Metabolic Flux, Proton Motive Force / Battery, and Clade/Trophic activity).
- **EDA Circuit Microscope & CAD Autopsy (`EdaSchematicRenderer`, `CircuitAutopsyModal`):** Zero-overlap auto-fit Stack-AST schematic netlist router, live gate-firing animation, full sensory truth tables, and single-bit mutation autopsies.
- **Digital Paleontologist & Phylogeny (`MotifScanner`, `WeisfeilerLehmanHasher`, `PhylogenyModal`):** Passive motif discovery (Uri Alon regulatory motifs, homology vs. homoplasy), Weisfeiler-Lehman graph hashing, cladograms, Sqrt/Log Muller plots, Shannon diversity, and LTEE benchmarks.
- **Git-for-Alife Evolutionary Branching (`EvolutionaryBranchModal`, `SiliquariumDB`):** IndexedDB cold storage, DAG branch forking, and deterministic/stochastic/perturbed replays of Gould's "Replaying Life's Tape."

---

## 6. Portable Experiment Triad & Presentation-Decoupled Archiving

Siliquarium separates **environmental physics**, **genetic lineages**, and **visual presentation** into three portable formats:

1. **`.siliquarium` Biome & Biology Presets:** Reproducible 3D worlds, geodynamics, evolution rates, PRNG seeds, and pre-evolved founder silicoids.
2. **`BioBank` Cryo-Vault Strains:** Portable frozen genomes across evolutionary stages.
3. **Gzip `.silisave` Multi-Keyframe Run Archives (`RunArchiveRecorder`, `SilisaveCodec`, `ArchiveScrubberController`):**
   - Native zero-dependency gzip compression (**92–96% size reduction**), backward-compatible with uncompressed `.silisave` files.
   - Instant backward/forward timeline scrubbing with full access to Safari Guide, 5 stains, 3D ROV / Confocal Z-Slice, and circuit autopsy.
   - **Browser Multi-Session Continuation (`⏭ Continue`):** Save a gzip `.silisave` at the end of a session, reload it later, and continue evolving bit-for-bit from the frontier keyframe across days without a server.
   - **Zero-Re-Run Media & Documentation Production:** Re-film any multi-hour run at new camera angles, stains, or Z-slices without ever re-running the simulation.
   - **Headless CLI (`npm run archive:run`):** Supports `--preset <file.siliquarium>` and `--resume <file.silisave>` for unattended multi-hour master archives.

---

## 7. Interactive Education, Guides & Documentation Corpus

### 7.1 In-App Guided Learning & Discovery
- **Interactive BIO/CS 101 Course (`PedagogicalCourseController` & `PedagogicalCourseRegistry`):** Structured multi-track modules with lecture foundations, step-by-step hands-on practicums, one-click camera/cell actions, and Predict-Observe-Explain (POE) checkpoints.
- **Safari Naturalist Co-Pilot (`NaturalistAssistant`):** Real-time ecological scanning, emergent organism recognition, active specimen spotlights, and guided field dossiers.
- **Chronicle Tour Guide (`ChronicleTourGuide`):** 11+ curated timeline stops, A-B loop playback, sparkline scrubber, and 3D event callouts.
- **Visual Key, Interactive 55-Term Glossary & Histological Inspector Modals.**

### 7.2 Published Documentation & Media Suite (Paired Markdown + HTML, 0 Broken Links)
- **Foundational Specifications:** 21-section `THEORETICAL_MODEL.md`, `EPISTEMIC_FOUNDATIONS.md`, 17-element `REALITY_TO_SIMULATION_TRANSLATION_MATRIX.md`, `USER_GUIDE.md`, and Phase 3–6 technical guides.
- **Curriculum & Reference Library:** Full-year syllabus (`MORPH_501_SYSBIO_502_FULL_YEAR_SYLLABUS.md`), 5+ laboratory practicums, `PEDAGOGICAL_COMPANION_SUITE.md`, 55-term glossary, and Crossref-verified annotated primary literature bibliography.
- **Specialized Volumes:** 20 Circuit Paleontology Specimen Dossiers (`docs/paleontology/`), `GENE_REGULATORY_NETWORKS_VOLUME.md`, `DEEP_SEA_PROTO_COGNITION_AND_VENT_BIOPHYSICS.md`, and `THE_GENETIC_BOOK_OF_THE_DEAD.md`.
- **Media Deliverables (`deliverables/`):** 1080p narrated documentaries (`The Living Chimneys`), 8-hour Twin Smokers Caldera capstone showcases, and standalone interactive 12-behavior visual atlases.

---

## 8. High-Impact Showcase & Marketing Highlights

1. **"Sculpt a Seafloor, Seed Life, Share the World":** Draw 3D basalt mazes, trenches, and volcanic vents in Design Studio, inoculate pre-evolved Bio-Bank strains, and export a single `.siliquarium` file anyone can run identically.
2. **"Evolve Your Champion, Enter the Abyssal Arena":** Cultivate specialized silicoids across custom biomes, freeze them in the Bio-Bank, and pit them head-to-head in timed 1v1 duels with the 7-card thermodynamically conserved Tactical Action Deck.
3. **"Zero-Smuggling Digital Abiogenesis ($\Delta E = 0, I_+ = 0$)":** Differentiator against toy life sims—every energy token, mineral particle, and Landauer gate flip balances to `0.000`, verified by 31 automated test stages and 5 rounds of hostile adversarial auditing.
4. **"From 3D Seafloor to Live Logic Gates in One Click":** Seamless optical zoom from hydrothermal plumes and confocal Z-slices straight down to a cell's live EDA schematic netlist, truth table, and 1D genetic bitstring.
5. **"One Multi-Hour Run, Infinite Camera Angles & Multi-Day Browser Continuity":** Gzip `.silisave` archives shrink full-world runs by 92–96%, letting users continue runs across days in a browser tab or re-film documentary plates and figures at any stain or angle with zero re-simulation.
6. **"Complete Self-Contained Learning & Reference Suite":** Built-in interactive practicums, Safari Co-Pilot, 20 paleontology dossiers, 55-term glossary, and full-year syllabus—ready out of the box with zero external dependencies.
