/**
 * 🐠 Siliquarium Visualizer Subsystem
 * KinematicsOverlay: High-Level Macro-Movement, Slime Treadmilling & Histological Staining Renderer.
 * 
 * Renders decluttered whole-body organismal forms, ghost slime trails, velocity vectors,
 * tactical encirclement arcs, trophic predation beams, streaming chevrons, and apoptosis halos.
 */

import { OrbitCamera } from './OrbitCamera.js';
import { HexCoord3D } from '../core/spatial/HexCoord3D.js';
import {
  IKinematicFrame,
  IKinematicBody,
  IKinematicCellSnapshot,
  HistologicalStain,
  LensViewMode
} from '../engine/kinematics/ColonyKinematicsRecorder.js';
import {
  resolveCellStainStyle,
  resolveHullStainStyle
} from './presentation/StainPaletteRegistry.js';
import { computeRoleGlyphMetrics } from './presentation/VisualClarityConfig.js';
import {
  IBatteryPercentileBounds,
  computeBatteryPercentiles,
  computeFluxThreshold,
  resolveVascularEdgeStyle
} from './scivis/DynamicStainScaler.js';
import {
  drawPotentialContourField,
  drawVascularPinNode
} from './scivis/BioLensStylePolicy.js';
import {
  ITourSpotlightSpec,
  IScreenLabelCandidate,
  drawTourEventSpotlight,
  selectNonOverlappingLabels,
  isWithinTourFocalZone,
  isRayAllowedDuringTour
} from './scivis/TourEventSpotlightRenderer.js';
import { drawStainedCellSphere } from './scivis/StainedCellRenderer.js';
import { drawTourLeaderCallouts, resolveLiveFocalAnchors } from './scivis/TourCalloutOverlay.js';

export interface IKinematicRenderContext {
  ctx: CanvasRenderingContext2D;
  camera: OrbitCamera;
  w: number;
  h: number;
}

export interface IKinematicOverlayOptions {
  stain: HistologicalStain;
  toggles: {
    trophicRays: boolean;
    slimeStreaming: boolean;
    apoptosisHalos: boolean;
    ghostTrails: boolean;
    speciesBadges: boolean;
  };
  pinnedCladeId?: string | null;
  pinnedBodyId?: string | null;
  isLineageIsolation?: boolean;
  lensMode?: LensViewMode;
  tourSpotlight?: ITourSpotlightSpec | null;
  onBatteryBoundsUpdate?: (bounds: IBatteryPercentileBounds) => void;
}

export class KinematicsOverlay {
  private pulsePhase: number = 0;
  private currentBatteryBounds?: IBatteryPercentileBounds;

  /**
   * Main rendering pass for the Chronicle / Macro-Kinematics View.
   */
  public render(
    renderCtx: IKinematicRenderContext,
    frame: IKinematicFrame,
    options: IKinematicOverlayOptions
  ): void {
    const { toggles, stain } = options;
    const pinnedCladeId = options.pinnedCladeId ?? null;
    const pinnedBodyId = options.pinnedBodyId ?? null;
    const isLineageIsolation = options.isLineageIsolation ?? false;
    const lensMode = options.lensMode ?? 'hybrid';
    const tourSpotlight = options.tourSpotlight ?? null;

    this.pulsePhase = (this.pulsePhase + 0.05) % (Math.PI * 2);

    // Live population [P5, P50, P95] contrast-stretching for Battery PMF stain
    const allEnergies: number[] = [];
    for (const b of frame.bodies) {
      for (const c of b.cells) allEnergies.push(c.energy);
    }
    this.currentBatteryBounds = computeBatteryPercentiles(allEnergies);
    options.onBatteryBoundsUpdate?.(this.currentBatteryBounds);

    // 1. Render Ghost Slime Tracks (Centroid History Ribbons)
    if (toggles.ghostTrails) {
      this.drawGhostTrails(renderCtx, frame.bodies, { pinnedCladeId, pinnedBodyId, isLineageIsolation });
    }

    // 2. Render Macro Slime Hulls & Histological Stains for each Body
    const dimNonFocalForTour = tourSpotlight !== null && (pinnedCladeId !== null || pinnedBodyId !== null);
    for (const body of frame.bodies) {
      this.drawBodySlimeHull(renderCtx, body, {
        stain,
        pinnedCladeId,
        pinnedBodyId,
        isLineageIsolation: isLineageIsolation || dimNonFocalForTour,
        lensMode,
        tourSpotlight
      });
    }

    // 3. Render Tactical Predatory Encirclement Arcs
    for (const body of frame.bodies) {
      if (body.isEncircling) {
        this.drawEncirclementArcs(renderCtx, body, { isLineageIsolation, pinnedCladeId, pinnedBodyId });
      }
    }

    // 4. Render Treadmilling Forward Streaming Chevrons
    if (toggles.slimeStreaming) {
      this.drawStreamingChevrons(renderCtx, frame);
    }

    // 5. Render Trailing-Edge Apoptosis Halos
    if (toggles.apoptosisHalos) {
      this.drawApoptosisHalos(renderCtx, frame);
    }

    // 6. Render Dynamic Trophic Activity Rays (Predation, Vent Plume Feeding, Scavenging)
    if (toggles.trophicRays) {
      this.drawTrophicRays(renderCtx, frame, tourSpotlight);
    }

    // 7. Render Centroid Velocity Heading Vectors & Capped Non-Overlapping Badges (<= 3)
    const badgeCandidates: (IScreenLabelCandidate & { body: IKinematicBody })[] = [];
    for (const body of frame.bodies) {
      const isPinned = (body.bodyId === pinnedBodyId) || (pinnedCladeId !== null && body.cladeId === pinnedCladeId);
      if (!isLineageIsolation || isPinned) {
        this.drawVelocityVector(renderCtx, body);
      }
      if (toggles.speciesBadges && isPinned) {
        const screen = renderCtx.camera.project(body.centroid, renderCtx.w, renderCtx.h);
        if (screen && screen.depth > 0) {
          badgeCandidates.push({
            id: body.bodyId,
            x: screen.x,
            y: screen.y - 59,
            width: 210,
            height: 36,
            priority: body.bodyId === pinnedBodyId ? 1000 : body.cells.length,
            body,
          });
        }
      }
    }
    for (const chosen of selectNonOverlappingLabels(badgeCandidates, 3)) {
      this.drawSpeciesBadge(renderCtx, chosen.body, true);
    }

    // 7b. Render Guided Tour Pulsing Target Reticle, Event Glyph & Projected Leader-Line Callouts
    if (tourSpotlight) {
      const spotScreen = renderCtx.camera.project(tourSpotlight.worldPos, renderCtx.w, renderCtx.h);
      if (spotScreen && spotScreen.depth > 0) {
        drawTourEventSpotlight(renderCtx.ctx, spotScreen, tourSpotlight, this.pulsePhase);
      }
      const liveAnchors = resolveLiveFocalAnchors(frame.bodies, tourSpotlight, {
        bodyId: pinnedBodyId,
        cladeId: pinnedCladeId,
      });
      drawTourLeaderCallouts(renderCtx.ctx, renderCtx.camera, tourSpotlight, {
        w: renderCtx.w,
        h: renderCtx.h,
        liveAnchors,
      });
    }

    // 8. Render Environmental Event Banner if an active shock exists
    if (frame.environmentalEvent) {
      this.drawEnvironmentalBanner(renderCtx, frame.environmentalEvent, frame.tick, tourSpotlight !== null);
    }
  }

  // =========================================================================
  // =========================================================================
  // Ghost Slime Trails (Dehydrated Extracellular Slime Tracks)
  // =========================================================================

  private drawGhostTrails(
    renderCtx: IKinematicRenderContext,
    bodies: readonly IKinematicBody[],
    filter?: {
      pinnedCladeId?: string | null;
      pinnedBodyId?: string | null;
      isLineageIsolation?: boolean;
    }
  ): void {
    const { ctx, camera, w, h } = renderCtx;
    const pinnedCladeId = filter?.pinnedCladeId ?? null;
    const pinnedBodyId = filter?.pinnedBodyId ?? null;
    const isLineageIsolation = filter?.isLineageIsolation ?? false;
    ctx.save();
    for (const body of bodies) {
      if (body.slimeTrail.length < 2) continue;
      const isPinned = (body.bodyId === pinnedBodyId) || (pinnedCladeId !== null && body.cladeId === pinnedCladeId);
      if (isLineageIsolation && (pinnedCladeId || pinnedBodyId) && !isPinned) continue;

      // 1. Dehydrated Extracellular Slime Sheath Footprint Ribbon
      ctx.beginPath();
      let first = true;
      for (let i = 0; i < body.slimeTrail.length; i++) {
        const pt = body.slimeTrail[i];
        const screen = camera.project(pt, w, h);
        if (!screen || screen.depth <= 0) continue;

        if (first) {
          ctx.moveTo(screen.x, screen.y);
          first = false;
        } else {
          ctx.lineTo(screen.x, screen.y);
        }
      }

      ctx.strokeStyle = body.color;
      ctx.lineWidth = isPinned ? 8 : 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalAlpha = isPinned ? 0.22 : 0.10;
      ctx.stroke();

      // 2. Fibrous Centroid Core Ribbon with longitudinal dash
      ctx.beginPath();
      first = true;
      for (let i = 0; i < body.slimeTrail.length; i++) {
        const pt = body.slimeTrail[i];
        const screen = camera.project(pt, w, h);
        if (!screen || screen.depth <= 0) continue;

        if (first) {
          ctx.moveTo(screen.x, screen.y);
          first = false;
        } else {
          ctx.lineTo(screen.x, screen.y);
        }
      }

      ctx.lineWidth = isPinned ? 3.0 : 1.8;
      ctx.globalAlpha = isPinned ? (0.6 + Math.sin(this.pulsePhase) * 0.15) : 0.28;
      ctx.setLineDash(isPinned ? [8, 4] : [4, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // =========================================================================
  // Multi-Lens Macro Slime Hulls & Histological Stains
  // =========================================================================

  private drawBodySlimeHull(
    renderCtx: IKinematicRenderContext,
    body: IKinematicBody,
    options: {
      stain: HistologicalStain;
      pinnedCladeId?: string | null;
      pinnedBodyId?: string | null;
      isLineageIsolation?: boolean;
      lensMode?: LensViewMode;
      tourSpotlight?: ITourSpotlightSpec | null;
    }
  ): void {
    const { ctx, camera, w, h } = renderCtx;
    const { stain } = options;
    const pinnedCladeId = options.pinnedCladeId ?? null;
    const pinnedBodyId = options.pinnedBodyId ?? null;
    const isLineageIsolation = options.isLineageIsolation ?? false;
    const lensMode = options.lensMode ?? 'hybrid';
    const tourSpotlight = options.tourSpotlight ?? null;
    const isPinned = (body.bodyId === pinnedBodyId) || (pinnedCladeId !== null && body.cladeId === pinnedCladeId);
    const isTourNonFocal = tourSpotlight !== null && !isPinned && !isWithinTourFocalZone(body.centroid, tourSpotlight);
    const isDimmed = (isLineageIsolation && (pinnedCladeId || pinnedBodyId) && !isPinned) || isTourNonFocal;

    ctx.save();

    interface IProjectedPore {
      cell: IKinematicCellSnapshot;
      screen: { x: number; y: number; depth: number };
      radius: number;
      effRadius: number;
    }

    const headingCos = Math.cos(body.heading);
    const headingSin = Math.sin(body.heading);

    const projectedCells: IProjectedPore[] = [];
    for (const cell of body.cells) {
      const hex = cell.coord;
      const wx = hex.q * Math.sqrt(3) + (hex.r * Math.sqrt(3)) / 2;
      const wy = hex.r * 1.5;
      const wz = hex.z * 1.2;

      const screen = camera.project({ x: wx, y: wy, z: wz }, w, h);
      if (!screen || screen.depth <= 0) continue;

      const glyphMetrics = computeRoleGlyphMetrics(camera.distance);
      const focalBoost = (tourSpotlight !== null && !isDimmed) ? 1.24 : 1.0;
      const baseRadius = glyphMetrics.cellRadius * focalBoost;

      // Calculate traveling peristaltic contraction wave phase based on cell position and body heading
      const qRel = hex.q - body.centroid.x;
      const rRel = hex.r - body.centroid.z;
      const waveOffset = qRel * headingCos + rRel * headingSin;
      const cellPhase = this.pulsePhase * 2.8 - waveOffset * 0.45;
      const pulseFactor = (lensMode === 'lattice') ? 1.0 : (1.0 + 0.16 * Math.sin(cellPhase));
      const effRadius = baseRadius * pulseFactor;

      projectedCells.push({ cell, screen, radius: baseRadius, effRadius });
    }

    if (projectedCells.length === 0) {
      ctx.restore();
      return;
    }

    // True 15% muted dark-slate dimming for non-focal bodies during Guided Tour or Lineage Isolation
    if (isDimmed) {
      ctx.globalAlpha = 0.15;
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 0.8;
      for (const p of projectedCells) {
        ctx.beginPath();
        ctx.arc(p.screen.x, p.screen.y, Math.max(2.5, p.radius * 0.72), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    // =======================================================================
    // 1. MULTICELLULAR / SYNCYTIAL ORGANISMS
    // =======================================================================
    if (body.cells.length > 1) {
      // ---------------------------------------------------------------------
      // LENS: LATTICE (Discrete Cellular / Atomic CPK Spheres)
      // ---------------------------------------------------------------------
      if (lensMode === 'lattice') {
        // Discrete cellular spheres with 0 inter-cell beams
        for (const p of projectedCells) {
          const { cell, screen, radius } = p;
          const { fillColor, strokeColor } = this.getCellStainColors(cell, body.color, stain);
          drawStainedCellSphere(ctx, {
            x: screen.x, y: screen.y, radius: radius * 0.9, fillColor, strokeColor, stain,
            primaryActive: cell.primaryActive, operonStates: cell.operonStates, gateCount: cell.gateCount, isPinned, alpha: 0.86
          });
          this.drawCellRoleArtifacts(ctx, p, stain, isPinned);
        }
      }
      // ---------------------------------------------------------------------
      // LENS: PLASMODIUM (Bio-Smoothed Syncytial Slime Hull)
      // ---------------------------------------------------------------------
      else if (lensMode === 'plasmodium') {
        const hullStyle = resolveHullStainStyle(body.color, stain, isPinned);
        // A. Fleshy protoplasmic syncytial bridges between adjacent cells
        for (let i = 0; i < projectedCells.length; i++) {
          for (let j = i + 1; j < projectedCells.length; j++) {
            const pA = projectedCells[i], pB = projectedCells[j];
            if (pA.cell.coord.distanceTo(pB.cell.coord) === 1) {
              ctx.beginPath();
              ctx.moveTo(pA.screen.x, pA.screen.y);
              ctx.lineTo(pB.screen.x, pB.screen.y);
              ctx.strokeStyle = hullStyle.fillColor;
              ctx.lineWidth = Math.max(6, (pA.effRadius + pB.effRadius) * 0.80);
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.globalAlpha = hullStyle.bridgeAlpha;
              ctx.stroke();
            }
          }
        }

        // B. Unified syncytial cytoplasm aura fill across all member cells
        for (const p of projectedCells) {
          ctx.beginPath();
          ctx.arc(p.screen.x, p.screen.y, p.effRadius * 1.12, 0, Math.PI * 2);
          ctx.fillStyle = hullStyle.fillColor;
          ctx.globalAlpha = hullStyle.fillAlpha;
          ctx.fill();
        }

        // C. Smooth outer bioluminescent membrane contour rim
        ctx.strokeStyle = hullStyle.strokeColor;
        ctx.lineWidth = isPinned ? 2.4 : 1.4;
        ctx.shadowColor = hullStyle.strokeColor;
        ctx.shadowBlur = hullStyle.showShadowBloom ? 6 : 0;
        for (const p of projectedCells) {
          ctx.beginPath();
          ctx.arc(p.screen.x, p.screen.y, p.effRadius * 1.02, 0, Math.PI * 2);
          ctx.globalAlpha = hullStyle.rimAlpha;
          ctx.stroke();
        }
        ctx.shadowBlur = 0;

        // D. Leading-edge pseudopodial fan ruffles (advancing lamellipodia)
        if (body.speed > 0.02) {
          for (const p of projectedCells) {
            const qRel = p.cell.coord.q - body.centroid.x;
            const rRel = p.cell.coord.r - body.centroid.z;
            const dot = qRel * headingCos + rRel * headingSin;
            if (dot > 0.4) {
              const fwdX = p.screen.x + headingCos * p.effRadius * 0.85;
              const fwdY = p.screen.y + headingSin * p.effRadius * 0.85;
              const fanR = p.effRadius * 0.52 * (1.0 + 0.15 * Math.sin(this.pulsePhase * 3.5));
              ctx.beginPath();
              ctx.arc(fwdX, fwdY, fanR, 0, Math.PI * 2);
              ctx.fillStyle = body.color;
              ctx.globalAlpha = 0.28;
              ctx.fill();
            }
          }
        }

        // E. Floating organelle nuclei & histological stains
        for (const p of projectedCells) {
          const { cell, screen, effRadius } = p;
          const { fillColor, strokeColor } = this.getCellStainColors(cell, body.color, stain);
          drawStainedCellSphere(ctx, {
            x: screen.x, y: screen.y, radius: effRadius * 0.58, fillColor, strokeColor, stain,
            primaryActive: cell.primaryActive, operonStates: cell.operonStates, gateCount: cell.gateCount, isPinned, alpha: 0.88
          });
          this.drawCellRoleArtifacts(ctx, p, stain, isPinned);
        }
      }
      // ---------------------------------------------------------------------
      // LENS: VASCULAR (Top-K High-Flux Highways + Stain-Respecting Nodes)
      // ---------------------------------------------------------------------
      else if (lensMode === 'vascular') {
        const edgeFluxes: number[] = [];
        for (let i = 0; i < projectedCells.length; i++) {
          for (let j = i + 1; j < projectedCells.length; j++) {
            if (projectedCells[i].cell.coord.distanceTo(projectedCells[j].cell.coord) === 1) {
              edgeFluxes.push(projectedCells[i].cell.energy + projectedCells[j].cell.energy);
            }
          }
        }
        const highwayThreshold = computeFluxThreshold(edgeFluxes, 0.82);

        // Curved quadratic Bézier conduits: cull low-flux edges, highlight top 18% highways
        for (let i = 0; i < projectedCells.length; i++) {
          for (let j = i + 1; j < projectedCells.length; j++) {
            const pA = projectedCells[i], pB = projectedCells[j];
            if (pA.cell.coord.distanceTo(pB.cell.coord) === 1) {
              const energySum = pA.cell.energy + pB.cell.energy;
              const edgeStyle = resolveVascularEdgeStyle(energySum, highwayThreshold, stain);
              const midX = (pA.screen.x + pB.screen.x) / 2 + Math.sin(this.pulsePhase + i * 1.5) * 2.8;
              const midY = (pA.screen.y + pB.screen.y) / 2 + Math.cos(this.pulsePhase + j * 1.5) * 2.8;

              ctx.beginPath();
              ctx.moveTo(pA.screen.x, pA.screen.y);
              ctx.quadraticCurveTo(midX, midY, pB.screen.x, pB.screen.y);
              ctx.strokeStyle = edgeStyle.strokeStyle;
              ctx.lineWidth = edgeStyle.lineWidth;
              ctx.lineCap = 'round';
              ctx.globalAlpha = edgeStyle.alpha;
              ctx.stroke();

              // Directional animated shuttle chevrons ONLY on high-flux highways
              if (edgeStyle.isHighway && (stain === 'vascular' || stain === 'morphology')) {
                ctx.beginPath();
                ctx.moveTo(pA.screen.x, pA.screen.y);
                ctx.quadraticCurveTo(midX, midY, pB.screen.x, pB.screen.y);
                ctx.strokeStyle = edgeStyle.chevronColor;
                ctx.lineWidth = 1.3;
                ctx.setLineDash([4, 6]);
                ctx.lineDashOffset = -this.pulsePhase * 12;
                ctx.globalAlpha = 0.82;
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }
          }
        }

        // Nodes: NEVER overwrite histological stains; muted grey pins in morphology mode
        for (const p of projectedCells) {
          const { cell, screen, radius } = p;
          if (stain === 'morphology') {
            drawVascularPinNode(ctx, screen.x, screen.y, isPinned);
          } else {
            const { fillColor, strokeColor } = this.getCellStainColors(cell, body.color, stain);
            drawStainedCellSphere(ctx, {
              x: screen.x, y: screen.y, radius: Math.max(4.5, radius * 0.58), fillColor, strokeColor, stain,
              primaryActive: cell.primaryActive, operonStates: cell.operonStates, gateCount: cell.gateCount, isPinned, alpha: 0.92
            });
          }
          this.drawCellRoleArtifacts(ctx, p, stain, isPinned);
        }
      }
      // ---------------------------------------------------------------------
      // LENS: POTENTIAL (Continuous Metabolic & GRN Scalar Isosurface)
      // ---------------------------------------------------------------------
      else if (lensMode === 'potential') {
        for (const p of projectedCells) {
          const { cell, screen, radius } = p;
          drawPotentialContourField(
            ctx,
            { x: screen.x, y: screen.y, radius, energy: cell.energy, color: body.color },
            isPinned ? 0.95 : 0.78
          );
          if (stain !== 'morphology') {
            const { fillColor, strokeColor } = this.getCellStainColors(cell, body.color, stain);
            drawStainedCellSphere(ctx, {
              x: screen.x, y: screen.y, radius: Math.max(4, radius * 0.54), fillColor, strokeColor, stain,
              primaryActive: cell.primaryActive, operonStates: cell.operonStates, gateCount: cell.gateCount, isPinned, alpha: 0.90
            });
          }
          this.drawCellRoleArtifacts(ctx, p, stain, isPinned);
        }
      }
      // ---------------------------------------------------------------------
      // LENS: HYBRID (Default: Translucent Slime Hull + Vascular Veining)
      // ---------------------------------------------------------------------
      else {
        const hullStyle = resolveHullStainStyle(body.color, stain, isPinned);
        // A. Translucent bio-smoothed plasmodial syncytial hull (neutralized for non-morphology stains)
        for (let i = 0; i < projectedCells.length; i++) {
          for (let j = i + 1; j < projectedCells.length; j++) {
            const pA = projectedCells[i], pB = projectedCells[j];
            if (pA.cell.coord.distanceTo(pB.cell.coord) === 1) {
              ctx.beginPath();
              ctx.moveTo(pA.screen.x, pA.screen.y);
              ctx.lineTo(pB.screen.x, pB.screen.y);
              ctx.strokeStyle = hullStyle.fillColor;
              ctx.lineWidth = Math.max(6, (pA.effRadius + pB.effRadius) * 0.78);
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.globalAlpha = hullStyle.bridgeAlpha;
              ctx.stroke();
            }
          }
        }

        for (const p of projectedCells) {
          ctx.beginPath();
          ctx.arc(p.screen.x, p.screen.y, p.effRadius * 1.06, 0, Math.PI * 2);
          ctx.fillStyle = hullStyle.fillColor;
          ctx.globalAlpha = hullStyle.fillAlpha;
          ctx.fill();
        }

        // B. Top-decile internal vascular highways (or full Top-K in vascular stain)
        const hybridFluxes: number[] = [];
        for (let i = 0; i < projectedCells.length; i++) {
          for (let j = i + 1; j < projectedCells.length; j++) {
            if (projectedCells[i].cell.coord.distanceTo(projectedCells[j].cell.coord) === 1) {
              hybridFluxes.push(projectedCells[i].cell.energy + projectedCells[j].cell.energy);
            }
          }
        }
        const hybridThreshold = computeFluxThreshold(hybridFluxes, stain === 'vascular' ? 0.80 : 0.90);
        for (let i = 0; i < projectedCells.length; i++) {
          for (let j = i + 1; j < projectedCells.length; j++) {
            const pA = projectedCells[i], pB = projectedCells[j];
            if (pA.cell.coord.distanceTo(pB.cell.coord) === 1) {
              const energySum = pA.cell.energy + pB.cell.energy;
              const edgeStyle = resolveVascularEdgeStyle(energySum, hybridThreshold, stain);
              const midX = (pA.screen.x + pB.screen.x) / 2 + Math.sin(this.pulsePhase + i) * 2.2;
              const midY = (pA.screen.y + pB.screen.y) / 2 + Math.cos(this.pulsePhase + j) * 2.2;

              ctx.beginPath();
              ctx.moveTo(pA.screen.x, pA.screen.y);
              ctx.quadraticCurveTo(midX, midY, pB.screen.x, pB.screen.y);
              ctx.strokeStyle = edgeStyle.strokeStyle;
              ctx.lineWidth = edgeStyle.lineWidth;
              ctx.lineCap = 'round';
              ctx.globalAlpha = edgeStyle.alpha;
              ctx.stroke();

              if (edgeStyle.isHighway && stain === 'vascular') {
                ctx.beginPath();
                ctx.moveTo(pA.screen.x, pA.screen.y);
                ctx.quadraticCurveTo(midX, midY, pB.screen.x, pB.screen.y);
                ctx.strokeStyle = edgeStyle.chevronColor;
                ctx.lineWidth = 1.2;
                ctx.setLineDash([3, 5]);
                ctx.lineDashOffset = -this.pulsePhase * 10;
                ctx.globalAlpha = 0.85;
                ctx.stroke();
                ctx.setLineDash([]);
              }
            }
          }
        }

        // C. Organelle nuclei & histological stains
        for (const p of projectedCells) {
          const { cell, screen, effRadius } = p;
          const { fillColor, strokeColor } = this.getCellStainColors(cell, body.color, stain);
          drawStainedCellSphere(ctx, {
            x: screen.x, y: screen.y, radius: effRadius * 0.65, fillColor, strokeColor, stain,
            primaryActive: cell.primaryActive, operonStates: cell.operonStates, gateCount: cell.gateCount, isPinned, alpha: 0.88
          });
          this.drawCellRoleArtifacts(ctx, p, stain, isPinned);
        }
      }
    }
    // =======================================================================
    // 2. SOLITARY CELL (Single Droplet / Organism)
    // =======================================================================
    else {
      const p = projectedCells[0];
      const { cell, screen, radius, effRadius } = p;
      const { fillColor, strokeColor } = this.getCellStainColors(cell, body.color, stain);

      if (lensMode === 'potential') {
        const fieldR = radius * 2.2;
        const grad = ctx.createRadialGradient(screen.x, screen.y, radius * 0.2, screen.x, screen.y, fieldR);
        grad.addColorStop(0, fillColor);
        grad.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(screen.x, screen.y, fieldR, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.65;
        ctx.fill();
      }

      const drawR = (lensMode === 'lattice') ? (radius * 0.9) : (effRadius * 0.9);
      drawStainedCellSphere(ctx, {
        x: screen.x, y: screen.y, radius: drawR, fillColor, strokeColor, stain,
        primaryActive: cell.primaryActive, operonStates: cell.operonStates, gateCount: cell.gateCount, isPinned, alpha: 0.86
      });

      this.drawCellRoleArtifacts(ctx, p, stain, isPinned);
    }

    ctx.restore();
  }

  // =========================================================================
  // Cell Color & Organelle Morphology Helpers
  // =========================================================================

  private getCellStainColors(
    cell: IKinematicCellSnapshot,
    defaultColor: string,
    stain: HistologicalStain
  ): { fillColor: string; strokeColor: string } {
    const resolved = resolveCellStainStyle(cell, defaultColor, stain, this.currentBatteryBounds);
    return { fillColor: resolved.fillColor, strokeColor: resolved.strokeColor };
  }

  private drawCellRoleArtifacts(
    ctx: CanvasRenderingContext2D,
    p: { cell: IKinematicCellSnapshot; screen: { x: number; y: number }; radius: number; effRadius: number },
    stain: HistologicalStain,
    _isPinned: boolean
  ): void {
    const { cell, screen, radius } = p;
    if (stain !== 'morphology') return;
    const haloR = radius + Math.min(2.2, radius * 0.14);

    if (cell.roleName.startsWith('Trophocyte')) {
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 3]);
      ctx.globalAlpha = 0.55;
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (cell.roleName.startsWith('Somatic Shield')) {
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, haloR, 0, Math.PI * 2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.65;
      ctx.stroke();
    } else if (cell.roleName.startsWith('Pacemaker')) {
      const pulseR = haloR + Math.sin(this.pulsePhase * 3) * 1.6;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = '#ec4899';
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.65;
      ctx.stroke();
    } else if (cell.roleName.startsWith('Basalt Anchor')) {
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, Math.max(2, radius * 0.34), 0, Math.PI * 2);
      ctx.fillStyle = '#10b981';
      ctx.globalAlpha = 0.6;
      ctx.fill();
    }

    if (radius >= 11) {
      const fadeT = Math.max(0, Math.min(1, (radius - 10) / 8));
      ctx.font = `${Math.max(8, Math.round(radius * 0.62))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.globalAlpha = 0.45 + fadeT * 0.40;
      ctx.fillText(cell.roleGlyph, screen.x, screen.y);
    }
  }

  // =========================================================================
  // Predatory Encirclement Arcs
  // =========================================================================

  private drawEncirclementArcs(
    renderCtx: IKinematicRenderContext,
    body: IKinematicBody,
    filter?: {
      isLineageIsolation?: boolean;
      pinnedCladeId?: string | null;
      pinnedBodyId?: string | null;
    }
  ): void {
    const { ctx, camera, w, h } = renderCtx;
    const isLineageIsolation = filter?.isLineageIsolation ?? false;
    const pinnedCladeId = filter?.pinnedCladeId ?? null;
    const pinnedBodyId = filter?.pinnedBodyId ?? null;
    const isPinned = (body.bodyId === pinnedBodyId) || (pinnedCladeId !== null && body.cladeId === pinnedCladeId);
    if (isLineageIsolation && (pinnedCladeId || pinnedBodyId) && !isPinned) return;

    ctx.save();
    const screen = camera.project(body.centroid, w, h);
    if (screen && screen.depth > 0) {
      const arcRadius = Math.max(25, 45 * (24.0 / camera.distance));
      const pulse = 1.0 + Math.sin(this.pulsePhase * 2) * 0.08;

      ctx.beginPath();
      ctx.arc(screen.x, screen.y, arcRadius * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = '#f43f5e'; // Crimson
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.setLineDash([]);
      // NOTE: Loud text banner removed to prevent billboard clutter during playback
    }
    ctx.restore();
  }

  // =========================================================================
  // Forward Streaming Chevrons (Treadmilling Token Flow)
  // =========================================================================

  private drawStreamingChevrons(
    renderCtx: IKinematicRenderContext,
    frame: IKinematicFrame
  ): void {
    const { ctx, camera, w, h } = renderCtx;
    ctx.save();
    for (const sc of frame.streamingChevrons) {
      const fromW = this.hexToWorld(sc.fromCoord);
      const toW = this.hexToWorld(sc.toCoord);

      const p1 = camera.project(fromW, w, h);
      const p2 = camera.project(toW, w, h);
      if (!p1 || !p2 || p1.depth <= 0 || p2.depth <= 0) continue;

      // Draw animated dashed line from rear to front
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = sc.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 5]);
      ctx.lineDashOffset = -this.pulsePhase * 8;
      ctx.globalAlpha = 0.75;
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw flow chevron arrow at midpoint
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);

      ctx.beginPath();
      ctx.moveTo(midX - 6 * Math.cos(angle - 0.5), midY - 6 * Math.sin(angle - 0.5));
      ctx.lineTo(midX, midY);
      ctx.lineTo(midX - 6 * Math.cos(angle + 0.5), midY - 6 * Math.sin(angle + 0.5));
      ctx.strokeStyle = sc.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // Apoptosis Halos (Trailing Pore Vacating)
  // =========================================================================

  private drawApoptosisHalos(
    renderCtx: IKinematicRenderContext,
    frame: IKinematicFrame
  ): void {
    const { ctx, camera, w, h } = renderCtx;
    ctx.save();
    for (const ah of frame.apoptosisHalos) {
      const wPos = this.hexToWorld(ah.coord);
      const screen = camera.project(wPos, w, h);
      if (!screen || screen.depth <= 0) continue;

      const radius = 16 + Math.sin(this.pulsePhase * 3) * 6;
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = ah.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.globalAlpha = 0.6;
      ctx.stroke();
      ctx.setLineDash([]);
      // NOTE: Text 'Vacated' removed to eliminate billboard clutter
    }
    ctx.restore();
  }

  // =========================================================================
  // Trophic Activity Rays (Predation, Vent Plume Feeding, Scavenging)
  // =========================================================================

  private drawTrophicRays(
    renderCtx: IKinematicRenderContext,
    frame: IKinematicFrame,
    tourSpotlight: ITourSpotlightSpec | null = null
  ): void {
    const { ctx, camera, w, h } = renderCtx;
    ctx.save();
    for (const ray of frame.trophicRays) {
      const fromW = this.hexToWorld(ray.sourceCoord);
      const toW = this.hexToWorld(ray.targetCoord);
      if (!isRayAllowedDuringTour(fromW, toW, tourSpotlight)) continue;

      const p1 = camera.project(fromW, w, h);
      const p2 = camera.project(toW, w, h);
      if (!p1 || !p2 || p1.depth <= 0 || p2.depth <= 0) continue;

      if (ray.type === 'chelation') {
        const radius = 14 + Math.sin(this.pulsePhase * 4) * 4;
        ctx.beginPath();
        ctx.arc(p1.x, p1.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = ray.color;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.85;
        ctx.stroke();
        continue;
      }

      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = ray.color;
      ctx.lineWidth = ray.type === 'predation' || ray.type === 'kleptoplasty' ? 3.5 : 2;
      ctx.globalAlpha = 0.8 + Math.sin(this.pulsePhase * 3) * 0.15;
      ctx.stroke();

      // Draw particle bead traveling along the ray
      const t = (this.pulsePhase / (Math.PI * 2)) % 1.0;
      const beadX = p1.x + (p2.x - p1.x) * t;
      const beadY = p1.y + (p2.y - p1.y) * t;

      ctx.beginPath();
      ctx.arc(beadX, beadY, ray.type === 'predation' ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = ray.color;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  // =========================================================================
  // Velocity Vector & Heading Arrow
  // =========================================================================

  private drawVelocityVector(
    renderCtx: IKinematicRenderContext,
    body: IKinematicBody
  ): void {
    if (body.speed < 0.04) return;
    const { ctx, camera, w, h } = renderCtx;
    ctx.save();
    const screen = camera.project(body.centroid, w, h);
    if (screen && screen.depth > 0) {
      const arrowLen = Math.min(60, Math.max(15, body.speed * 80));
      const endX = screen.x + Math.cos(body.heading) * arrowLen;
      const endY = screen.y + Math.sin(body.heading) * arrowLen;

      ctx.beginPath();
      ctx.moveTo(screen.x, screen.y);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Arrow head
      const headAngle = body.heading;
      const headLen = 7;
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - headLen * Math.cos(headAngle - Math.PI / 6),
        endY - headLen * Math.sin(headAngle - Math.PI / 6)
      );
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - headLen * Math.cos(headAngle + Math.PI / 6),
        endY - headLen * Math.sin(headAngle + Math.PI / 6)
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================================
  // Species Badge Overhead (Holographic Beacon Pin)
  // ONLY rendered when an organism is explicitly pinned/tagged by the researcher
  // =========================================================================

  private drawSpeciesBadge(
    renderCtx: IKinematicRenderContext,
    body: IKinematicBody,
    isPinned: boolean
  ): void {
    if (!isPinned) return; // Strict: ONLY render holographic beacon chip for user-tagged organisms!
    const { ctx, camera, w, h } = renderCtx;
    ctx.save();
    const screen = camera.project(body.centroid, w, h);
    if (screen && screen.depth > 0) {
      const laserHeight = 42;
      const chipY = screen.y - laserHeight;

      // 1. Glowing anchor dot at body centroid
      ctx.beginPath();
      ctx.arc(screen.x, screen.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24'; // Amber
      ctx.shadowColor = '#fbbf24';
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;

      // 2. Vertical holographic beacon laser line rising to chip
      ctx.beginPath();
      ctx.moveTo(screen.x, screen.y);
      ctx.lineTo(screen.x, chipY);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 2]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. Compact Holographic Info Chip
      let behaviorLabel = '⚓ Sessile';
      if (body.behavior === 'CHEMOTACTIC_ADVANCE') behaviorLabel = '🏃 Toward Vent';
      else if (body.behavior === 'THERMAL_EVASION') behaviorLabel = '🛡️ Thermal Retreat';
      else if (body.behavior === 'PREDATORY_ENCIRCLE') behaviorLabel = '🎯 Encircle Prey';
      else if (body.behavior === 'FORAGING_SEARCH') behaviorLabel = '🌿 Foraging';

      const line1 = `📌 ${body.speciesName} [${body.organismId}]`;
      const typeLabel = body.isMulticellularDifferentiated ? '🧬 Metazoan' : (body.isClonalColony ? '🧫 Colony' : '🦠 Solitary');
      const line2 = `${typeLabel} • ${body.cells.length}p • ${behaviorLabel} (v=${body.speed.toFixed(2)})`;

      ctx.font = 'bold 11px monospace';
      const w1 = ctx.measureText(line1).width;
      ctx.font = '10px monospace';
      const w2 = ctx.measureText(line2).width;

      const chipW = Math.max(w1, w2) + 20;
      const chipH = 34;
      const chipX = screen.x - chipW / 2;

      // Glass chip background
      ctx.beginPath();
      ctx.roundRect(chipX, chipY - chipH, chipW, chipH, 6);
      ctx.fillStyle = 'rgba(10, 16, 30, 0.92)';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Text lines
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(line1, screen.x, chipY - chipH + 4);

      ctx.font = '10px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(line2, screen.x, chipY - chipH + 18);
    }
    ctx.restore();
  }

  // =========================================================================
  // Environmental Event Banner
  // =========================================================================

  private drawEnvironmentalBanner(
    renderCtx: IKinematicRenderContext,
    eventDesc: string,
    tick: number,
    isTourActive: boolean = false
  ): void {
    const { ctx, w } = renderCtx;
    ctx.save();
    const rawText = `⚡ HISTORICAL EVENT (Tick ${tick}): ${eventDesc}`;
    ctx.font = 'bold 12px monospace';
    const leftBound = (isTourActive && w <= 1520) ? 422 : 20;
    const availW = Math.max(220, w - leftBound - 20);
    const maxTextW = Math.max(180, availW - 30);
    const bannerText = this.truncateCanvasText(ctx, rawText, maxTextW);
    const textWidth = ctx.measureText(bannerText).width;
    const boxW = Math.min(availW, textWidth + 30);
    const boxH = 26;

    ctx.fillStyle = 'rgba(239, 68, 68, 0.9)'; // Red alert
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 1.5;

    const bx = leftBound + (availW - boxW) / 2;
    const by = 88;

    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(bannerText, bx + boxW / 2, by + boxH / 2, maxTextW);
    ctx.restore();
  }

  private truncateCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let end = text.length;
    while (end > 4 && ctx.measureText(text.slice(0, end) + '…').width > maxWidth) {
      end -= 3;
    }
    return `${text.slice(0, Math.max(1, end)).trimEnd()}…`;
  }

  private hexToWorld(hex: HexCoord3D): { x: number; y: number; z: number } {
    return {
      x: hex.q * Math.sqrt(3) + (hex.r * Math.sqrt(3)) / 2,
      y: hex.r * 1.5,
      z: hex.z * 1.2
    };
  }
}
