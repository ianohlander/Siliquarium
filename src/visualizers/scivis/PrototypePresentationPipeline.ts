/**
 * Siliquarium SciVis Subsystem
 * PrototypePresentationPipeline: Unified orchestrator for the 5-Stain
 * Camera-Locked Filter Turret presentation layer:
 * 1. Matte 3D Basalt Terrain & Volumetric Plumes
 * 2. Continuous Macro -> Meso -> Micro Semantic Zoom Organisms & Flatworm Splines
 * 3. EPS Biofilm Halos, Blazing Nerve Comet Waves & Contractile Glide Wakes
 * 4. Full 12-Behavior Directional Trophic Overlays (Predation, Kleptoplasty, Syntrophy, Scavenging)
 */

import { HexCoord3D } from '../../core/spatial/HexCoord3D.js';
import { ISimulationTelemetry } from '../../engine/SimulationTelemetry.js';
import { MatteTerrainAndPlumeRenderer } from './MatteTerrainAndPlumeRenderer.js';
import { FilterTurretStain, SemanticZoomOrganismRenderer } from './SemanticZoomOrganismRenderer.js';
import { NerveAndBiofilmOverlayRenderer } from './NerveAndBiofilmOverlayRenderer.js';
import { ProjectCoordFn, TrophicAndBehaviorOverlayRenderer } from './TrophicAndBehaviorOverlayRenderer.js';

export interface IPresentationPipelineContext {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly telemetry: ISimulationTelemetry;
  readonly project: ProjectCoordFn;
  readonly stain: FilterTurretStain;
  readonly zoomLevel: number;
  readonly animPhase: number;
  readonly selectedCoord: HexCoord3D | null;
  readonly showTrophicRays: boolean;
}

export class PrototypePresentationPipeline {
  private readonly organismRenderer = new SemanticZoomOrganismRenderer();

  public pickOrganelleAt(screenX: number, screenY: number): HexCoord3D | null {
    return this.organismRenderer.pickOrganelleAt(screenX, screenY);
  }

  public render(pc: IPresentationPipelineContext): void {
    const dimFactor = (pc.stain === 'neuromotor' || pc.stain === 'interactome') ? 0.36 : 1.0;

    MatteTerrainAndPlumeRenderer.renderTerrain({
      ctx: pc.ctx,
      telemetry: pc.telemetry,
      project: pc.project,
      animPhase: pc.animPhase,
      dimFactor
    });

    if (pc.stain === 'morphology' || pc.stain === 'bioenergetic') {
      MatteTerrainAndPlumeRenderer.renderVolumetricPlumes({
        ctx: pc.ctx,
        telemetry: pc.telemetry,
        project: pc.project,
        animPhase: pc.animPhase,
        dimFactor
      });
    }

    this.organismRenderer.render({
      ctx: pc.ctx,
      telemetry: pc.telemetry,
      project: pc.project,
      stain: pc.stain,
      zoomLevel: pc.zoomLevel,
      animPhase: pc.animPhase,
      selectedCoord: pc.selectedCoord
    });

    NerveAndBiofilmOverlayRenderer.render({
      ctx: pc.ctx,
      telemetry: pc.telemetry,
      project: pc.project,
      stain: pc.stain,
      animPhase: pc.animPhase
    });

    const showTrophic = pc.stain === 'interactome' || pc.showTrophicRays;
    TrophicAndBehaviorOverlayRenderer.render({
      ctx: pc.ctx,
      telemetry: pc.telemetry,
      project: pc.project,
      animPhase: pc.animPhase,
      showTrophicRays: showTrophic
    });
  }
}
