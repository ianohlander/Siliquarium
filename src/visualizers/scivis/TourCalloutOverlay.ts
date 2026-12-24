/**
 * TourCalloutOverlay: Renders 2 crisp projected 3D leader-line callouts tethered to
 * focal world landmarks during each Guided Tour stop so biological mechanisms read
 * at a glance without cluttering the viewport.
 */

import { OrbitCamera, IVector3 } from '../OrbitCamera.js';
import { ITourSpotlightSpec } from './TourEventSpotlightRenderer.js';

export interface ITourCalloutPair {
  readonly primary: { readonly label: string; readonly color: string; readonly offset: IVector3 };
  readonly secondary: { readonly label: string; readonly color: string; readonly offset: IVector3 };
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

function drawSingleLeaderCallout(
  ctx: CanvasRenderingContext2D,
  callout: {
    readonly anchor: { readonly x: number; readonly y: number };
    readonly boxPos: { readonly x: number; readonly y: number };
    readonly label: string;
    readonly color: string;
  }
): void {
  const { anchor, boxPos, label, color } = callout;
  ctx.save();
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  const textW = ctx.measureText(label).width;
  const pillW = textW + 16;
  const pillH = 22;
  const elbowX = anchor.x + (boxPos.x - anchor.x) * 0.45;

  // Leader line
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  ctx.moveTo(anchor.x, anchor.y);
  ctx.lineTo(elbowX, boxPos.y);
  ctx.lineTo(boxPos.x, boxPos.y);
  ctx.stroke();

  // Anchor reticle dot
  ctx.beginPath();
  ctx.arc(anchor.x, anchor.y, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // Callout pill
  const left = boxPos.x >= anchor.x ? boxPos.x : boxPos.x - pillW;
  const top = boxPos.y - pillH / 2;
  ctx.fillStyle = 'rgba(7, 13, 24, 0.88)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(left, top, pillW, pillH, 5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, left + 8, boxPos.y + 0.5);
  ctx.restore();
}

/**
 * Projects two focal landmark offsets relative to the Tour spotlight world position
 * and renders non-overlapping leader-line callouts in the unobstructed right viewport.
 */
export function drawTourLeaderCallouts(
  ctx: CanvasRenderingContext2D,
  camera: OrbitCamera,
  spec: ITourSpotlightSpec,
  viewport: { readonly w: number; readonly h: number }
): void {
  const pair = resolveTourCalloutPair(spec);
  const p1World: IVector3 = {
    x: spec.worldPos.x + pair.primary.offset.x,
    y: spec.worldPos.y + pair.primary.offset.y,
    z: spec.worldPos.z + pair.primary.offset.z,
  };
  const p2World: IVector3 = {
    x: spec.worldPos.x + pair.secondary.offset.x,
    y: spec.worldPos.y + pair.secondary.offset.y,
    z: spec.worldPos.z + pair.secondary.offset.z,
  };

  const a1 = camera.project(p1World, viewport.w, viewport.h);
  const a2 = camera.project(p2World, viewport.w, viewport.h);
  if (!a1 || !a2) return;

  const safeRightX = Math.min(viewport.w - 190, Math.max(viewport.w * 0.44, a1.x + 48));
  const box1 = { x: safeRightX, y: Math.max(92, Math.min(viewport.h - 190, a1.y - 36)) };
  const box2Y = Math.max(box1.y + 34, Math.min(viewport.h - 148, a2.y + 38));
  const box2 = { x: Math.min(viewport.w - 190, Math.max(viewport.w * 0.46, a2.x + 44)), y: box2Y };

  drawSingleLeaderCallout(ctx, { anchor: a1, boxPos: box1, label: pair.primary.label, color: pair.primary.color });
  drawSingleLeaderCallout(ctx, { anchor: a2, boxPos: box2, label: pair.secondary.label, color: pair.secondary.color });
}
