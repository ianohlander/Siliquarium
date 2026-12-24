/**
 * TourEventSpotlightRenderer: Guided Tour close-up camera framing,
 * pulsing target reticle + high-contrast biological event glyphs,
 * and floating 3D label declutter (capped at <= 3 non-overlapping nameplates).
 */

import { IVector3 } from '../OrbitCamera.js';

export interface ITourSpotlightSpec {
  readonly category: string;
  readonly worldPos: IVector3;
  readonly heading?: number;
  readonly label?: string;
}

export interface ITourFrameResult {
  readonly target: IVector3;
  readonly distance: number;
}

export interface IScreenLabelCandidate {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly priority: number;
}

interface IEventGlyphTheme {
  readonly ringColor: string;
  readonly accentColor: string;
  readonly kind: 'predation' | 'chelation' | 'motility' | 'logic' | 'dispersal' | 'thermal';
}

const MAX_FLOATING_LABELS = 3;
const MAX_TROPHIC_RAY_WORLD_DIST = 3.5;
const TOUR_FOCAL_ZONE_WORLD_RADIUS = 4.5;

/**
 * Returns true when a 3D world position lies inside the Guided Tour focal cluster.
 */
export function isWithinTourFocalZone(
  worldPos: IVector3,
  tourSpotlight: ITourSpotlightSpec | null,
  maxRadius: number = TOUR_FOCAL_ZONE_WORLD_RADIUS
): boolean {
  if (!tourSpotlight) return true;
  const dx = worldPos.x - tourSpotlight.worldPos.x;
  const dy = worldPos.y - tourSpotlight.worldPos.y;
  const dz = worldPos.z - tourSpotlight.worldPos.z;
  return dx * dx + dy * dy + dz * dz <= maxRadius * maxRadius;
}

/**
 * Filters out screen-spanning starburst rays and restricts rays to the focal cluster during Tours.
 */
export function isRayAllowedDuringTour(
  fromW: IVector3,
  toW: IVector3,
  tourSpotlight: ITourSpotlightSpec | null
): boolean {
  const dx = toW.x - fromW.x;
  const dy = toW.y - fromW.y;
  const dz = toW.z - fromW.z;
  if (dx * dx + dy * dy + dz * dz > MAX_TROPHIC_RAY_WORLD_DIST * MAX_TROPHIC_RAY_WORLD_DIST) return false;
  if (!tourSpotlight) return true;
  return isWithinTourFocalZone(
    { x: (fromW.x + toW.x) * 0.5, y: (fromW.y + toW.y) * 0.5, z: (fromW.z + toW.z) * 0.5 },
    tourSpotlight,
    TOUR_FOCAL_ZONE_WORLD_RADIUS
  );
}

/**
 * Computes close-up Tour camera target framing in the unobstructed right half (x ≈ 62–74%).
 */
export function computeTourCameraFraming(
  focalWorldPos: IVector3,
  requestedDistance: number,
  cameraAzimuth: number,
  colonyCellCount: number = 0
): ITourFrameResult {
  const sizeBoost = colonyCellCount > 12 ? Math.min(10.0, Math.sqrt(colonyCellCount) * 0.48) : 0;
  const clampedDist = Math.max(9.0, Math.min(26.0, requestedDistance * 0.82 + sizeBoost));
  const rightX = Math.cos(cameraAzimuth);
  const rightZ = -Math.sin(cameraAzimuth);
  const shiftMag = clampedDist * (colonyCellCount > 40 ? 0.24 : 0.22);
  return {
    target: { x: focalWorldPos.x - rightX * shiftMag, y: focalWorldPos.y, z: focalWorldPos.z - rightZ * shiftMag },
    distance: clampedDist,
  };
}

interface IEventGlyphRule {
  readonly keywords: readonly string[];
  readonly theme: IEventGlyphTheme;
}

const DEFAULT_LOGIC_THEME: IEventGlyphTheme = {
  ringColor: '#a855f7',
  accentColor: '#e9d5ff',
  kind: 'logic',
};

const EVENT_GLYPH_RULES: readonly IEventGlyphRule[] = [
  { keywords: ['PREDATION', 'SCAVENG', 'LYSIS', 'AUTOPHAGY', 'NECRO'], theme: { ringColor: '#f59e0b', accentColor: '#fde047', kind: 'predation' } },
  { keywords: ['BASALT', 'CHELATION', 'GEOCHEM', 'SIDEROPHORE'], theme: { ringColor: '#14b8a6', accentColor: '#5eead4', kind: 'chelation' } },
  { keywords: ['MOTILITY', 'MIGRATION', 'TREADMILL', 'SWARM'], theme: { ringColor: '#38bdf8', accentColor: '#bae6fd', kind: 'motility' } },
  { keywords: ['SPORE', 'DISPERSAL', 'RADIATION'], theme: { ringColor: '#facc15', accentColor: '#fef08a', kind: 'dispersal' } },
  { keywords: ['THERMAL', 'VENT', 'EXTREMOPHILE'], theme: { ringColor: '#f97316', accentColor: '#fdba74', kind: 'thermal' } },
];

function resolveGlyphTheme(category: string): IEventGlyphTheme {
  const upper = category.toUpperCase();
  const matched = EVENT_GLYPH_RULES.find(rule => rule.keywords.some(kw => upper.includes(kw)));
  return matched ? matched.theme : DEFAULT_LOGIC_THEME;
}

/**
 * Draws a pulsing confocal target reticle + unmistakable high-contrast event glyph
 * over the active Guided Tour focal point.
 */
export function drawTourEventSpotlight(
  ctx: CanvasRenderingContext2D,
  screenPos: { x: number; y: number },
  spec: ITourSpotlightSpec,
  pulsePhase: number
): void {
  const theme = resolveGlyphTheme(spec.category);
  const pulse = 1.0 + 0.12 * Math.sin(pulsePhase * 3.2);
  const baseR = 26 * pulse;

  ctx.save();
  drawReticleRings(ctx, screenPos, baseR, theme);
  drawCategoryEventGlyph(ctx, { pos: screenPos, baseR, theme, heading: spec.heading ?? -0.5 });
  ctx.restore();
}

function drawReticleRings(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  baseR: number,
  theme: IEventGlyphTheme
): void {
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, baseR, 0, Math.PI * 2);
  ctx.strokeStyle = theme.ringColor;
  ctx.lineWidth = 2.2;
  ctx.setLineDash([7, 5]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Four precision crosshair ticks
  const tickIn = baseR + 3;
  const tickOut = baseR + 10;
  ctx.strokeStyle = theme.accentColor;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(pos.x + Math.cos(a) * tickIn, pos.y + Math.sin(a) * tickIn);
    ctx.lineTo(pos.x + Math.cos(a) * tickOut, pos.y + Math.sin(a) * tickOut);
    ctx.stroke();
  }
}

interface IEventGlyphDrawOpts {
  readonly pos: { x: number; y: number };
  readonly baseR: number;
  readonly theme: IEventGlyphTheme;
  readonly heading: number;
}

function drawCategoryEventGlyph(
  ctx: CanvasRenderingContext2D,
  opts: IEventGlyphDrawOpts
): void {
  const { pos, baseR, theme, heading } = opts;
  if (theme.kind === 'predation') {
    drawGoldenCarcassSiphon(ctx, pos, baseR, heading);
    return;
  }

  if (theme.kind === 'motility') {
    const startX = pos.x - Math.cos(heading) * (baseR + 24);
    const startY = pos.y - Math.sin(heading) * (baseR + 24);
    const tipX = pos.x - Math.cos(heading) * (baseR * 0.45);
    const tipY = pos.y - Math.sin(heading) * (baseR * 0.45);
    drawBoldDirectionalArrow(ctx, { x: startX, y: startY }, { x: tipX, y: tipY }, theme.ringColor);
    return;
  }

  if (theme.kind === 'chelation' || theme.kind === 'thermal') {
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, baseR * 1.38, 0, Math.PI * 2);
    ctx.strokeStyle = theme.accentColor;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.65;
    ctx.stroke();
    return;
  }

  // Logic / Dispersal glowing halo
  const halo = ctx.createRadialGradient(pos.x, pos.y, baseR * 0.3, pos.x, pos.y, baseR * 1.45);
  halo.addColorStop(0, 'transparent');
  halo.addColorStop(0.7, theme.ringColor);
  halo.addColorStop(1, 'transparent');
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, baseR * 1.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawGoldenCarcassSiphon(
  ctx: CanvasRenderingContext2D,
  pos: { x: number; y: number },
  baseR: number,
  heading: number
): void {
  // Glowing golden detrital carcass core & ring
  const glow = ctx.createRadialGradient(pos.x, pos.y, 2, pos.x, pos.y, baseR * 0.92);
  glow.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
  glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.36)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, baseR * 0.92, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, baseR * 0.48, 0, Math.PI * 2);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Bright amber-gold catabolic siphon beam into carcass
  const startX = pos.x - Math.cos(heading) * (baseR + 30);
  const startY = pos.y - Math.sin(heading) * (baseR + 30);
  const tipX = pos.x - Math.cos(heading) * (baseR * 0.52);
  const tipY = pos.y - Math.sin(heading) * (baseR * 0.52);
  drawBoldDirectionalArrow(ctx, { x: startX, y: startY }, { x: tipX, y: tipY }, '#f59e0b');
}

function drawBoldDirectionalArrow(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string
): void {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();

  const head = 10;
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - head * Math.cos(angle - 0.45), to.y - head * Math.sin(angle - 0.45));
  ctx.lineTo(to.x - head * Math.cos(angle + 0.45), to.y - head * Math.sin(angle + 0.45));
  ctx.closePath();
  ctx.fill();
}

/**
 * Selects up to 3 non-overlapping floating 3D nameplates by descending priority
 * so labels never pile up over organisms.
 */
export function selectNonOverlappingLabels<T extends IScreenLabelCandidate>(
  candidates: readonly T[],
  maxLabels: number = MAX_FLOATING_LABELS
): T[] {
  const sorted = [...candidates].sort((a, b) => b.priority - a.priority);
  const kept: T[] = [];
  for (const cand of sorted) {
    if (kept.length >= maxLabels) break;
    const collides = kept.some(other => rectsOverlap(cand, other));
    if (!collides) {
      kept.push(cand);
    }
  }
  return kept;
}

function rectsOverlap(a: IScreenLabelCandidate, b: IScreenLabelCandidate): boolean {
  const pad = 6;
  return (
    Math.abs(a.x - b.x) < (a.width + b.width) / 2 + pad &&
    Math.abs(a.y - b.y) < (a.height + b.height) / 2 + pad
  );
}
