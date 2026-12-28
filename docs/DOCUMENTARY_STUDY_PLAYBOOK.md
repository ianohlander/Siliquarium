# Siliquarium Naturalist Documentary Study — Reusable Requirements & Production Playbook

This document distills the complete set of operational, scientific, editorial, visual, video, interactive, and QA requirements established across Siliquarium's 4-hour, 6-hour, and 8-hour evolutionary documentary studies. Use it as a repeatable blueprint for future long-duration evolutionary documentary runs.

---

## 1. Experimental & Data-Collection Protocol

1. **Continuous Real-Time Duration:** Run the live application continuously for **at least 4 real-time hours (`240` minutes)** so deep multi-epoch dynamics (1,000+ generations, selective bottlenecks, clade turnovers, and complex body plans) emerge naturally.
2. **DOM-Only, Human-Speed Interaction:** Drive the simulation in a headless browser (`msedge --headless=new` via CDP) strictly through **visible DOM controls at human speeds** (no internal JavaScript API shortcuts, state injection, or cheating).
3. **Deliberate Biome Setup for Maximum Diversity:**
   - Review `docs/USER_GUIDE.md` before launching.
   - Select a biome and mutation configuration via the UI that maximizes ecological niches and allopatric divergence (e.g., **Twin Smokers Caldera `R=8`** with dual hydrothermal chimneys and a central volcanic basalt speciation ridge, tuned to **`0.35%` mutation rate**).
   - Verify thermodynamic conservation (`ΔE = 0.000`) and **`0` console/page errors** throughout the run.
4. **Timestamped Temporal Logging:** Record visible HUD telemetry at regular checkpoints (every **15 minutes** from `T+0m` to `T+240m`): ISO timestamp, epoch ticks, living cells, pelagic spores, max generation, active clades, plume temperature (`°C`), redox potential (`mV`), and conservation (`ΔE`).
5. **Upfront Visual Strategy & Deep "Film-Crew Footage" Mandate (Critical Requirement):**
   - **Plan Visual Communication Before Starting:** Visual clarity is paramount—treat the simulation run like a wildlife documentary film shoot and plan the visual strategy *before* pressing Play.
   - **No Preset Caps — Shoot Deep, Verbose Raw Footage:** Never expect to use every captured image or clip in the final cut. Shoot far more footage than the final documentary will display so the editing phase has abundant, crystal-clear visual options to choose from.
   - **Full Cartesian Capture Matrix (`Change/Event × 3 Angles × 3 Zooms × 4 Stains/Lenses`):** Angles, zoom levels, and stains are **independently multiplied**—never collapsed into 1 zoom per angle. For every major subject, biome region, evolved body plan, and environmental/evolutionary change:
     - Lock every **(Camera Angle × Zoom Level)** combination independently: **`3` Angles** (`oblique` 3/4, `topdown` map, `lowangle` canyon/chimney) **× `3` Zoom Levels** (`wide` establishing, `medium` basin/colony, `macro` tight pore/organelle close-up) = **`9` locked poses**.
     - Pause during each locked-pose sweep and capture **all `4` Bio-Lenses** (`Hybrid`, `Plasmodium`, `Vascular`, `Potential`) or **all `4` Histological Stains** (`Morphology`, `GRN Operons`, `Vascular Flux`, `Battery PMF`) at that **exact pixel-registered pose** (zero camera drift).
     - Repeat the matrix across hourly checkpoints and major environmental/evolutionary changes, and record 30fps `.webm` videos across multiple `(Angle × Zoom × Lens/Stain)` perspectives.
   - **Multi-Perspective Video Coverage & Active-Playback Verification:** Record 30fps `.webm` video clips from those same varied perspectives—wide living caldera, rotated orbits, tight macro organism motion (showing cohesive organic body silhouettes, fading motion trails, and visible food/toxin/morphogen stimulus clouds), different lenses/stains, live firing 100%-wired logic netlists, and Chronicle/Guided Tour playback. **Before starting any `MediaRecorder` clip**, explicitly verify the simulation/scrubber is **actively playing** (never paused) and that no modal overlays (such as the God-Mode dialog) obstruct the viewport.
   - **Preserve the Entire Raw Archive:** Keep **all original uncropped 1920×1080 PNG screenshots, all raw 30fps `.webm` video clips, and the complete temporal metadata manifest (`.json`)** untouched as the master footage vault from which all final crops, overlays, Rosetta Stone plates, and embedded videos are edited.
6. **Multi-Surface Climax Capture:**
   - **Observatory Bio-Lenses:** `Hybrid`, `Plasmodium`, `Vascular`, `Potential` + live 30fps `.webm` ecosystem & conduit flow videos.
   - **Safari Guide & Guided Tour — Zero Artificial Ceilings:** Never impose a fixed cap (such as "5 stops" or "4 specimens") on Guided Tour stops or Safari surveys. Dynamically inspect the live DOM to discover *every* unique evolved organism archetype and *every* interesting Guided Tour stop that emerged during the run so artificial ceilings never hide unexpected innovations.
   - **Untouched Default Genetics (Zero Table-Tilting):** Keep genetic operator rates at their untouched biological defaults (`0.10%` point mutation, `0.50%` Ohno gene duplication, `0.50%` Landauer deletion) unless specifically running a comparative mutation-rate ablation study; rely on biome richness, rhythmic environmental structure, and deep generational time rather than juicing genetic knobs.
   - **Phylogeny:** Capture both mid-run (e.g., Hour 2) and climax (Hour 4) Muller plots (`Sqrt` & `Log10`), Hierarchical LCA Cladograms, and clade tables.

---

## 2. Audience, Tone & Narrative Requirements

1. **Target Reader:** An intelligent general reader whose last science class was **high school biology 20 years ago**. **Assume nothing.**
2. **Showcase Documentary Voice:** Write a thrilling, eye-opening, conversational narrative on par with James Burke's *Connections* and Carl Sagan / Neil deGrasse Tyson's *Cosmos*—an advertising-grade safari through an alien ocean, not a dry lab report or disconnected photo dump.
3. **Zero Jargon Walls:** Avoid dense technical terminology where possible; whenever a scientific term is introduced (e.g., redox, mutation rate, GRN, chemotaxis, endosymbiosis, Muller plot, `STR-A/B`, `TOX-T`, `SEPTUM`), immediately ground it in a vivid, everyday analogy (hand-copied recipe cards, rechargeable batteries, orchestra sheet music, photocopying a recipe before experimenting, swallowing a solar generator, a family-tree weather radar).
4. **The Environment as an Active Character:** Weave volcanic heat spikes, freezing cold quenches, chimney blowouts, toxic plumes, voltage swings, and the dividing basalt ridge directly into the story to explain *why* creatures evolved their specific features, organs, and behaviors.
5. **Trace Feature Acquisition Over Time:** Show the full evolutionary arc—how bare rock and simple pioneers gave rise over 1,000+ generations to multicellular body plans, specialized tissues, protective shields, symbiotic organelles, proto-nervous coordination, locomotion, and predation.
6. **Real-World Microbiological Comparisons:** Continuously connect evolved digital traits to real living microorganisms and simple life forms:
   - Endosymbiosis → **mitochondria & chloroplasts**
   - Clonal rosettes & tissue fates → ***Salpingoeca rosetta* choanoflagellates, *Volvox*, *Hydra*, siphonophores**
   - Biofilm EPS → ***Pseudomonas* & hydrothermal/river-rock biofilms**
   - Dormant pelagic spores → ***Bacillus* endospores & tardigrade cryptobiosis**
   - Slime-mold treadmilling & apoptosis → ***Physarum polycephalum* & *Dictyostelium discoideum***
   - Proto-nervous sensing & steering → ***Hydra*/jellyfish nerve nets & *E. coli*/*Paramecium* chemotaxis**
   - Predatory siphons → ***Bdellovibrio* bacteria & *Vampyrella* amoebae**
   - Gene duplication & long-term adaptation → **vertebrate hemoglobin/Hox duplications & Richard Lenski's *E. coli* LTEE**
7. **Objective Scientific Framing:** Explore major evolutionary parallels honestly (such as whether internal endosymbiotic energy correlates with complex multicellular survival under thermal shock, echoing bioenergetic hypotheses of the Cambrian Explosion) based strictly on empirical run data—never overclaiming that a simulation "proves" a historical theory.
8. **Zero Imaginary Personas:** Never invent fictional student, professor, or narrator names.

---

## 3. Visual Craft, Annotations & "Visual Rosetta Stone" Standard

1. **Pixel-Verified Captions:** Visually inspect every rendered image and crop at high resolution *before* writing its caption so every color, coordinate, gate count, voltage, tick number, and label matches the pixels 100%.
2. **Guided Narrative Transitions Between Visuals:** Never drop side-by-side stain or lens comparisons without gently walking the reader step by step from Panel 1 → Panel 2 → Panel 3 → Panel 4 so they know exactly what changed and why.
3. **Textbook-Style Anatomical Illustrations vs. Direct Live-Frame Decoders:**
   - Create clean, color-coded cutaway drawings (biology-textbook style, zero garbled text) for the opening biome and each major evolved body plan/behavior.
   - **No Primitive Cartoon Fallbacks:** Never substitute crude geometric/MS-Paint-style cartoons that fail to visually resemble the live simulation. If a publication-grade illustration is unavailable—or if a live feature is best taught directly on the real pixels—use a **Direct Live-Frame Anatomical Decoder** (unedited HUD-free live capture on the left paired with the exact same frame annotated with crisp leader-pointed pins on the right).
4. **1-to-1 "Visual Rosetta Stone" Plates (Mandatory for Every Drawing, Including the Biome):**
   - Pair every textbook drawing on the **left** directly beside the **actual live Siliquarium capture** on the **right**.
   - **Multi-Angle, Multi-Zoom Biome Reality Mapping:** For the opening biome layout in particular, pair the textbook cross-section with **multiple real Siliquarium screenshots at different camera angles and zoom levels** (top-down map, oblique 3/4 valley view, low-angle chimney & cavern close-up) so the viewer unmistakably recognizes the 3D physical reality of the simulation as depicted in the illustration.
   - Place **identical numbered pins (`1`–`4`)** with crisp leader pointers landing **dead-center** on the exact matching physical structure in BOTH panels, backed by a clean color-coded bottom legend strip. Never point a pin to empty dark space or mismatch a 3D body part on the left with a cropped UI inset box on the right.
   - **1-to-1 Orientation, Scale & Pin Symmetry (Zero Mirroring):** Never mirror, scramble, or mismatch the spatial layout between an illustration and the live Siliquarium capture. Match the **compass orientation** (e.g., North vent at top-center, sunken trench at lower-right), **spatial flow** (e.g., Left → Center → Right morphogen gradient), **pin quadrants** (Top-Left, Top-Right, Bottom-Right, Bottom-Left), and **visual scale** (zoom tightly onto a single pore or focal cluster so the live subject matches the illustration's size 1-to-1).
   - **Naive-Reader-First Visual Vetting Standard:** Use the Naive Reader's previous critiques as the upfront design standard during production—never as an afterthought. Every single image, chart, diagram, and video clip must earn its place by visibly demonstrating one clear, unmistakable concept to someone with 20-year-old high school biology. Cut or re-shoot any frame or clip that is ambiguous, dark, static, or fails to show what its caption claims.
   - Apply **visual spotlighting / background push-back** (softly dimming and desaturating empty wireframes and dark background) on the live Siliquarium panel so the real evolved morphology pops cleanly—proving nothing was invented and teaching the viewer how to read the live simulation.
5. **Plain-English Spatial Mechanism Diagrams (Zero Raw Code Jargon):**
   - When explaining how an organism senses, signals, or crawls, draw a continuous step-by-step **spatial hex-corridor diagram** in 100% plain English—never raw internal code identifiers (no `SYNAPSE_PULSE`, `primaryDirection`, `ACTUATOR_CONTRACTILE`, or `PORIN_SYNAPSE_RX`) and never sterile software flowcharts. Keep organism colors, step titles, and body terminology 100% consistent across every panel.
6. **Verified 100%-Wired Logic Netlists:**
   - Every Logic Netlist screenshot and live firing video must show complete, unbroken conductive traces from all active sensory porins through every logic gate to `BATTERY` and `SEPTUM` (zero floating input pins or dangling parallel AST roots).
7. **Clean Cropping, Organism Alignment & Zero UI Debris:**
   - Crop tightly around focal organisms, organic body envelopes, motion trails, organelles, conduits, predation rays, and Tour stop action.
   - Eliminate sliced-off sidebars, clipped tooltips, raw app toolbars (`BIO-LENS`, `God Mode` modals), pitch-black empty viewports, stale telemetry footers, and internal QA meta-text.
   - Ensure the specimen name and ecological role described in prose and captions match the exact taxon label and density actually visible in the frame or video clip.
8. **Smart Multi-Panel & Chart Design:**
   - **4-Stain Plate:** Same frozen colony across `Morphology`, `GRN Operons`, `Vascular Flux`, and `Battery PMF` with accurate pixel-matched subtitles.
   - **4-Lens Plate:** Use tight macro crops (and an organic rock-free Plasmodium view) so all 4 lenses look unmistakably distinct.
   - **Phylogeny / Muller Comparison:** Avoid stacking duplicate 90%-black full-width screenshots; combine Hour-2 vs. Hour-4 into a single plate with **4× zoomed active-wedge `Sqrt` vs. `Log10` panels** so rare minority clades pop out cleanly.
   - **Custom Inline SVG Charts:** Embed custom data visualizations (e.g., multi-hour evolutionary pulse chart of Temp, Clades & Spores; clonal body-plan tissue breakdown bar).
   - **Plain-English Brain Decoder Key:** Place a concise 1-line decoder directly beneath the first Logic Netlist (`STR-A/B`, `TOX-T`, `REDOX`, `BATTERY`, `SEPTUM`).

---

## 4. Interactive HTML & Standalone Packaging Requirements

1. **True Pan-and-Zoom Loupe Viewer:**
   - Never use a bare `max-height: 92vh` lightbox that shrinks small crops on click.
   - Provide explicit **`Fit` / `100%` / `150%` / `200%` / `300%` / `−` / `+`** zoom buttons, **scroll-wheel magnification**, **click-and-drag panning**, a visible **`✕ Close (Esc)`** button, and the figure's caption bar underneath. Never close the viewer when clicking/dragging the image itself.
2. **Embedded Playable Video Clips:** Place native HTML5 `<video controls loop muted playsinline>` players at the exact narrative beats they support.
3. **Single Self-Contained Deliverable:**
   - Optimize all referenced images to high-clarity WebP (`quality=88, method=6`) and base64-inline all images and `.webm` videos into **one offline-playable `.html` file** in `deliverables/`.
   - Verify **`0` missing assets** and **`0` external file references**.
   - Commit and push to `origin/main`.

---

## 5. Mandatory Unvarnished Naive Reader & Video QA Gate

Before considering any documentary showcase complete:
1. Spin up an independent, **zero-sugarcoating Naive Reader & Video Auditor** (high school biology from 20 years ago) to:
   - Read the **entire HTML** (prose, captions, CSS, JS),
   - Visually inspect **every rendered figure** at high resolution, AND
   - **Watch the actual sampled frames of every embedded `.webm` video** (e.g., at `0.5 FPS` across the clip) to verify real, unobstructed motion—**never** trust a `<video>` tag without inspecting its frames!
2. Score honestly across 4 dimensions (`0–10`) plus a clip-by-clip video reality check:
   - **Narrative & Storytelling Quality**
   - **Visual Comprehension** (*"Can I actually SEE the organism's shape, movement, and what the text says in the live simulation?"*)
   - **Visual Discernibility** (*"Can I tell side-by-side panels, stains, lenses, and stimuli apart?"*)
   - **Interactive Inspection & Video Verification** (*300% Loupe, clean HUD-free cropping, and zero frozen/static or dark unreadable clips*)
3. Separate root causes honestly: if the simulation's own 3D renderer obscures organism silhouettes, motion, or stimuli, fix the **renderer readability first** before re-shooting footage.
4. Fix every identified video, zoom, cropping, pin-accuracy, or discernibility defect, re-package the standalone HTML, and re-verify with the Naive Reader until the overall layperson score clears **8.5+ / 10** with **zero frozen videos**.
