# Siliquarium Feature & Showcase Catalog

**Status:** Living Product, Documentation & Marketing Reference  
**Scope:** Portable Experimental Artifacts, Reproducible Evolution Workflows, Presentation-Decoupled Archiving, and High-Impact Showcase Capabilities

---

## 1. The Portable Experiment Triad

Siliquarium separates **environmental physics**, **genetic lineages**, and **visual presentation** into three interoperable, portable artifact formats:

| Artifact | File / Store | What It Captures | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **Biome & Biology Preset** | `.siliquarium` (JSON) | 3D hex geomorphology (vents, basalt barriers, trenches), vent temperature, geodynamic event rates, deep-vent biogeochemistry, biological evolution rates (mutation, duplication, deletion), PRNG seed, and optional pre-evolved founder silicoids (`founderStrains`). | Reproducible experimental chambers, controlled A/B tests, shareable challenge biomes, and staged starting worlds. |
| **Bio-Bank Strain Registry** | Cryo-Vault / `BioBank` | Frozen individual genomes (`GenomeSafe` bitstrings), circuit topology, motif classifications, and metabolic profiles across evolutionary stages (from 0-gate primordial replicators to 4-gate XOR synthesizers, oscillators, predators, and multicellular colonies). | Transplanting pre-evolved lineages into new environments, head-to-head ecological competitions, and evolutionary staging. |
| **Run Archive** | `.silisave` (Gzip-compressed JSON, ~92–95% reduction) | Multi-keyframe full-world state checkpoints (exact `tickCount`, `Mulberry32` PRNG state, `ThermodynamicLedger` with $\Delta E = 0, \Delta M = 0$, all living cells, carcasses, spores, geology, and biogeochemistry). | Post-run study, Safari Guide exploration, stain/Z-slice inspection, multi-session browser continuation, and zero-re-run documentary/figure production. |

---

## 2. Core Workflows Enabled by Portable Presets & Archives

### 2.1 Controlled A/B Evolutionary Experiments (Identical Biome, Single Variable Changed)
- Sculpt a 3D caldera, labyrinth, or twin-basin corridor in **Design Studio** and save it as a `.siliquarium` preset with fixed vents, geodynamic rates, and PRNG seed.
- Clone the preset and alter **one** parameter—such as mutation rate, toxin-spike frequency, vent wandering, or temperature—while keeping the exact same geology and founder population.
- Run both variants (in-browser or headlessly via `npm run archive:run -- --preset ...`) and compare resulting phylogenetic diversity, motif emergence, and survival trajectories under strict First-Law conservation ($\Delta E \equiv 0.000, \Delta M \equiv 0.000$).

### 2.2 "Replaying Life's Tape" (Deterministic vs. Stochastic Contingency)
- Export a `.siliquarium` preset with an explicit founder population and PRNG seed to guarantee bit-for-bit identical replay across machines.
- Re-run the exact same biome preset under different PRNG seeds to test Stephen Jay Gould's contingency hypothesis: measure which Uri Alon network motifs (bistable latches, repressilator clocks, feed-forward loops, composite XOR gates) evolve convergently across independent histories versus which outcomes are historically contingent.

### 2.3 Transplanting Pre-Evolved Silicoids into Alien Biomes
- Capture evolved lineages at distinct evolutionary stages (e.g., basal chemotactic replicators, toxin-shielded allosteric regulators, predatory kleptoplasts, or multicellular syncytia) directly into a `.siliquarium` preset's `founderStrains` or the Bio-Bank.
- Drop those pre-evolved organisms into radically different saved biomes (e.g., an ultra-high-volatility hydrothermal surge caldera, a nutrient-starved abyssal trench, or a dual-vent barrier world) to observe **adaptive radiation**, **ecological collapse**, **secondary simplification**, or **niche partitioning** without waiting hours for abiogenesis from scratch.

### 2.4 Evolutionary Arena & Head-to-Head Lineage Competitions
- Place two or more pre-evolved strains from different runs into symmetrical basins of a saved `.siliquarium` biome (e.g., a Twin Smokers Caldera separated by a central basalt aperture).
- Export the setup as a shareable `.siliquarium` challenge file so anyone can run the exact same ecological matchup and observe competitive exclusion, parasitism, endosymbiosis, or stable syntrophic coexistence.

### 2.5 Staged Evolutionary "Checkpoints" for Rapid Exploration
- Curate a library of `.siliquarium` presets representing major evolutionary transitions:
  1. **Stage I — Prebiotic Soup:** Sterile or random 60-bit soup chamber for abiogenesis trials.
  2. **Stage II — Early Catalytic Reef:** Simple `AND`/`OR` redox harvesters competing around a single chimney.
  3. **Stage III — Regulatory & Sensory Era:** Genomes equipped with allosteric `NOT` shields, sensory porins, and oscillatory clocks.
  4. **Stage IV — Predatory & Endosymbiotic Ecosystem:** Trophic predators, detrital scavengers, and composite multi-organelle hosts.
  5. **Stage V — Multicellular Metazoan Caldera:** Bonded colonial structures, contractile motility, and multi-hop signaling networks.
- Users can jump directly into any evolutionary era to study complex dynamics immediately, or rewind to Stage I to watch emergence from zero.

### 2.6 Presentation-Decoupled Documentation, Figures & Documentary Film Production
- Because Siliquarium strictly separates the headless simulation kernel from the 3D/Confocal presentation pipeline, a single multi-hour run saved as a gzip-compressed `.silisave` archive becomes a **reusable master recording**.
- Open the `.silisave` archive at any time to:
  - Scrub to any saved epoch and step forward deterministically tick-by-tick.
  - Re-frame the 3D ROV camera, switch to Confocal Z-Slice optics, or toggle all 5 histological stains.
  - Inspect any organism's live circuit netlist, truth table, and Safari Guide dossier.
  - Regenerate higher-resolution figures, updated diagrams, or corrected 1080p documentary sequences **without ever repeating the multi-hour simulation**.

### 2.7 Multi-Session Browser Continuation (Long Runs Without a Server)
- Browser users can accumulate long, multi-hour evolutionary runs across multiple days without operating a dedicated server:
  1. Enable **`● Auto-Save`** in the Archive scrubber during a session.
  2. Click **`💾 Save .silisave`** (gzip-compressed, typically 92–95% smaller than raw JSON) before closing the tab.
  3. Later, click **`📂 Load .silisave`** and **`⏭ Continue`** to jump to the frontier keyframe and keep evolving with exact bit-for-bit PRNG and thermodynamic continuity.
- Conversely, runs started on the command line (`npm run archive:run -- --preset ... --ticks 100000`) can be opened directly in the browser UI for interactive exploration, or extended further with `--resume`.

---

## 3. Showcase & Marketing Highlights

Use the following concrete demonstrations when presenting Siliquarium in documentation, release notes, video walkthroughs, or landing pages:

1. **"Design a World, Share a File" (`.siliquarium` Ecosystem Exchange):**
   - Showcase sculpting a custom hydrothermal caldera with basalt mazes, configuring geodynamic hazards and mutation rates, placing pre-evolved founder silicoids, and exporting a single `.siliquarium` file that anyone can drag-and-drop to reproduce the exact experiment.
2. **"One Run, Infinite Camera Angles" (`.silisave` Master Archives):**
   - Side-by-side clip of the exact same evolutionary event (e.g., a predatory lysis or multicellular cleavage) re-filmed from the same `.silisave` archive in 3D ROV mode, Confocal Z-Slice mode, and multiple histological stains—proving zero re-simulation overhead and 100% deterministic fidelity.
3. **"Evolutionary Showdown" (Controlled Strain Matchups):**
   - Load a symmetrical twin-vent `.siliquarium` preset inoculated with two distinct pre-evolved clades (e.g., an energy-efficient minimalist vs. an armored allosteric predator) and show live population curves, Muller plots, and circuit autopsies as the clades contest the central ridge.
4. **"Stress-Test Evolution" (Parameter Sweep Showcase):**
   - Run the same `.siliquarium` biome at low vs. extreme mutation rates or calm vs. volcanic surge volatility, highlighting how identical physical laws produce starkly different circuit architectures and survival strategies.
5. **"Pause Today, Evolve Tomorrow" (Browser-Native Multi-Day Evolution):**
   - Highlight that full-world gzip `.silisave` archives preserve exact PRNG state and strict First-Law conservation ($\Delta E = 0.000, \Delta M = 0.000$), enabling multi-day evolutionary experiments right in a standard browser tab with tiny portable files.

---

## 4. CLI & UI Quick Reference

- **Design Studio UI:** `Save` (captures geology, geodynamics, deep-vent biogeochemistry, evolution rates, and optional living founder silicoids), `Export .siliquarium`, `Import .siliquarium`.
- **Archive Scrubber UI (`Archive` button in optics dock):** `● Auto-Save`, `+ Snap`, `◀` / slider / `▶`, `⏭ Continue`, `💾 Save .silisave` (gzip), `📂 Load .silisave` (auto-detects gzip or plain JSON).
- **Headless CLI (`package.json` → `archive:run`):**
  ```bash
  # Run a custom .siliquarium biome headlessly and record a gzip .silisave archive
  npm run archive:run -- --preset path/to/custom.siliquarium --ticks 50000 --interval 2000 --out deliverables/run.silisave

  # Resume and extend an existing .silisave archive
  npm run archive:run -- --resume deliverables/run.silisave --ticks 50000 --out deliverables/run_extended.silisave
  ```
