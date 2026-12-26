/**
 * TourCalloutOverlay: Renders 2 crisp projected 3D leader-line callouts tethered to
 * focal world landmarks during each Guided Tour stop so biological mechanisms read
 * at a glance without cluttering the viewport.
 */

import { OrbitCamera, IVector3 } from '../OrbitCamera.js';
import { IKinematicBody } from '../../engine/kinematics/ColonyKinematicsRecorder.js';
import { ITourSpotlightSpec } from './TourEventSpotlightRenderer.js';

export interface ITourCalloutPair {
  readonly primary: { readonly label: string; readonly color: string; readonly offset: IVector3 };
  readonly secondary: { readonly label: string; readonly color: string; readonly offset: IVector3 };
}

export interface ILiveFocalAnchors {
  readonly primary: IVector3;
  readonly secondary: IVector3;
}

interface ICalloutRule {
  readonly keywords: readonly string[];
  readonly pair: ITourCalloutPair;
}

const CALLOUT_RULES: readonly ICalloutRule[] = [
  {
    keywords: ['MOTILITY', 'MIGRATION', 'TREADMILL', 'SLIME', 'PSEUDOPOD'],
    pair: {
      primary: { label: 'Advancing Pseudopod', color: '#38bdf8', offset: { x: 1.5, y: 0.35, z: -0.9 } },
      secondary: { label: 'Trailing Resorption', color: '#94a3b8', offset: { x: -1.4, y: 0.15, z: 1.0 } },
    },
  },
  {
    keywords: ['ROSETTE', 'MULTICELL', 'DIFFERENT', 'SOMATIC', 'DIVISION', 'COLONY', 'SYNCYT'],
    pair: {
      primary: { label: 'Vent-Adjacent Trophocyte', color: '#f59e0b', offset: { x: -1.1, y: 0.55, z: -0.8 } },
      secondary: { label: 'Peripheral Shield', color: '#38bdf8', offset: { x: 1.8, y: 0.2, z: 1.1 } },
    },
  },
  {
    keywords: ['SCAVENG', 'PREDAT', 'NECRO', 'LYSIS', 'CARCASS', 'AUTOPHAGY', 'KLEPTO'],
    pair: {
      primary: { label: 'Detrital Carcass', color: '#f59e0b', offset: { x: -1.2, y: 0.25, z: -0.6 } },
      secondary: { label: 'Catabolic Siphon Ray', color: '#ef4444', offset: { x: 1.4, y: 0.45, z: 0.8 } },
    },
  },
  {
    keywords: ['BASALT', 'CHELAT', 'SIDEROPHORE', 'GEOCHEM', 'MINERAL'],
    pair: {
      primary: { label: 'Acid-Secreting Anchor', color: '#14b8a6', offset: { x: -1.0, y: 0.3, z: -0.7 } },
      secondary: { label: 'Basalt Leaching Front', color: '#f59e0b', offset: { x: 1.5, y: 0.2, z: 0.9 } },
    },
  },
  {
    keywords: ['SYMBIO', 'SYNTROPH', 'CHIMERIC', 'ORGANELLE', 'MARGULIS'],
    pair: {
      primary: { label: 'Host Cytoplasmic Conduit', color: '#10b981', offset: { x: -1.2, y: 0.35, z: -0.8 } },
      secondary: { label: 'Endosymbiont Cassette', color: '#a855f7', offset: { x: 1.4, y: 0.45, z: 0.7 } },
    },
  },
];

const DEFAULT_CALLOUT_PAIR: ITourCalloutPair = {
  primary: { label: 'Active Regulatory Gate', color: '#a855f7', offset: { x: -1.1, y: 0.4, z: -0.7 } },
  secondary: { label: 'Metabolic Sink Node', color: '#38bdf8', offset: { x: 1.4, y: 0.25, z: 0.9 } },
};

export function resolveTourCalloutPair(spec: ITourSpotlightSpec): ITourCalloutPair {
  const haystack = `${spec.category} ${spec.label ?? ''}`.toUpperCase();
  const matched = CALLOUT_RULES.find(r => r.keywords.some(kw => haystack.includes(kw)));
  return matched ? matched.pair : DEFAULT_CALLOUT_PAIR;
}

function hexCoordToWorld(q: number, r: number, z: number): IVector3 {
  return { x: Math.sqrt(3) * (q + r / 2), y: z, z: 1.5 * r };
}

function sqDist3(a: IVector3, b: IVector3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

function findFocalBody(
  bodies: readonly IKinematicBody[],
  worldPos: IVector3,
  pinned?: { readonly bodyId?: string | null; readonly cladeId?: string | null }
): IKinematicBody | null {
  if (bodies.length === 0) return null;
  if (pinned?.bodyId) {
    const exact = bodies.find(b => b.bodyId === pinned.bodyId);
    if (exact) return exact;
  }
  const pool = pinned?.cladeId ? bodies.filter(b => b.cladeId === pinned.cladeId) : bodies;
  const candidates = pool.length > 0 ? pool : bodies;
  let best = candidates[0];
  let bestD = sqDist3(best.centroid, worldPos);
  for (let i = 1; i < candidates.length; i++) {
    const d = sqDist3(candidates[i].centroid, worldPos);
    if (d < bestD) {
      best = candidates[i];
      bestD = d;
    }
  }
  return best;
}

/**
 * Resolves live 3D world anchor coordinates from the active focal body's cells
 * (leading & trailing cell) so Tour callouts always tether directly to living cells
 * or the focal target rather than empty background hexes.
 */
export function resolveLiveFocalAnchors(
  bodies: readonly IKinematicBody[],
  spec: ITourSpotlightSpec,
  pinned?: { readonly bodyId?: string | null; readonly cladeId?: string | null }
): ILiveFocalAnchors {
  const body = findFocalBody(bodies, spec.worldPos, pinned);
  if (!body || body.cells.length === 0) {
    return {
      primary: spec.worldPos,
      secondary: { x: spec.worldPos.x + 0.55, y: spec.worldPos.y + 0.2, z: spec.worldPos.z + 0.45 },
    };
  }
  const first = body.cells[0].coord;
  const last = body.cells[body.cells.length - 1].coord;
  const p1 = hexCoordToWorld(first.q, first.r, first.z);
  const p2 = body.cells.length >= 2
    ? hexCoordToWorld(last.q, last.r, last.z)
    : spec.worldPos;
  return { primary: p1, secondary: p2 };
}

function drawSingleLeaderCallout(
  ctx: CanvasRenderingContext2D,
  callout: {
    readonly anchor: { readonly x: number; readonly y: number };
    readonly leftX: number;
    readonly centerY: number;
    readonly pillW: number;
    readonly label: string;
    readonly color: string;
  }
): void {
  const { anchor, leftX, centerY, pillW, label, color } = callout;
  const pillH = 22;
  const attachX = anchor.x <= leftX + pillW * 0.5 ? leftX : leftX + pillW;
  const elbowX = anchor.x + (attachX - anchor.x) * 0.45;

  ctx.save();
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(elbowX, centerY);
  ctx.lineTo(attachX, centerY);
  ctx.stroke();

  // Anchor reticle dot
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // Callout pill (guaranteed inside safe viewport bounds)
  const top = centerY - pillH / 2;
  ctx.fillStyle = 'rgba(7, 13, 24, 0.90)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(leftX, top, pillW, pillH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, leftX + 8, centerY + 0.5);
  ctx.restore();
}

function clampCalloutBox(
  anchor: { readonly x: number; readonly y: number },
  pillW: number,
  viewport: { readonly w: number; readonly h: number },
  yOffset: number
): { leftX: number; centerY: number } {
  const tourCardClearX = Math.min(viewport.w - pillW - 14, Math.max(422, viewport.w * 0.34));
  const maxLeftX = Math.max(tourCardClearX, viewport.w - pillW - 14);
  const desiredX = anchor.x + 42 <= maxLeftX ? anchor.x + 42 : anchor.x - pillW - 36;
  const leftX = Math.max(tourCardClearX, Math.min(maxLeftX, desiredX));
  // Keep callouts strictly below the Historical Event banner (by=88..114)
  const centerY = Math.max(132, Math.min(viewport.h - 136, anchor.y + yOffset));
  return { leftX, centerY };
}

/**
 * Projects two live focal world positions and renders non-overlapping leader-line
 * callouts strictly clamped inside the unobstructed right viewport.
 */
export function drawTourLeaderCallouts(
  ctx: CanvasRenderingContext2D,
  camera: OrbitCamera,
  spec: ITourSpotlightSpec,
  viewport: { readonly w: number; readonly h: number; readonly liveAnchors?: ILiveFocalAnchors }
): void {
  const pair = resolveTourCalloutPair(spec);
  const p1World: IVector3 = viewport.liveAnchors?.primary ?? spec.worldPos;
  const p2World: IVector3 = viewport.liveAnchors?.secondary ?? {
    x: spec.worldPos.x + 0.55,
    y: spec.worldPos.y + 0.2,
    z: spec.worldPos.z + 0.45,
  };

  const a1 = camera.project(p1World, viewport.w, viewport.h);
  const a2 = camera.project(p2World, viewport.w, viewport.h);
  if (!a1 || !a2) return;

  ctx.save();
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  const pillW1 = ctx.measureText(pair.primary.label).width + 16;
  const pillW2 = ctx.measureText(pair.secondary.label).width + 16;
  ctx.restore();

  const b1 = clampCalloutBox(a1, pillW1, viewport, -36);
  const b2Raw = clampCalloutBox(a2, pillW2, viewport, 36);
  const minGapY = 30;
  const b2Y = Math.abs(b2Raw.centerY - b1.centerY) < minGapY
    ? Math.min(viewport.h - 136, b1.centerY + minGapY)
    : b2Raw.centerY;

  drawSingleLeaderCallout(ctx, { anchor: a1, leftX: b1.leftX, centerY: b1.centerY, pillW: pillW1, label: pair.primary.label, color: pair.primary.color });
  drawSingleLeaderCallout(ctx, { anchor: a2, leftX: b2Raw.leftX, centerY: b2Y, pillW: pillW2, label: pair.secondary.label, color: pair.secondary.color });
}
