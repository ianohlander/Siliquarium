/**
 * BioLensOpticalRenderer: High-contrast publication-grade optical encodings for
 * Vascular (tapered flux-scaled curved ribbons + animated donor->sink pulses)
 * and Plasmodium (Fresnel-style translucent contour rim + internal cell nuclei).
 */

export interface ITaperedVascularRibbonOpts {
  readonly donor: { readonly x: number; readonly y: number };
  readonly sink: { readonly x: number; readonly y: number };
  readonly flux: number;
  readonly isHighway: boolean;
  readonly isSelected: boolean;
  readonly strokeStyle: string;
  readonly pulseColor: string;
  readonly alpha: number;
  readonly phase: number;
  readonly curveSeed: number;
}

export interface IPlasmodiumMembraneOpts {
  readonly cx: number;
  readonly cy: number;
  readonly radius: number;
  readonly accentColor: string;
  readonly auraColor: string;
  readonly isSelected: boolean;
  readonly isColonyMember: boolean;
  readonly alpha: number;
  readonly wavePhase: number;
}

function evalQuadPoint(
  p0: { readonly x: number; readonly y: number },
  cp: { readonly x: number; readonly y: number },
  p1: { readonly x: number; readonly y: number },
  t: number
): { x: number; y: number } {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p1.x,
    y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p1.y,
  };
}

/**
 * Draws a tapered, flux-scaled curved vascular ribbon (width ~ sqrt(flux))
 * with an animated directional flow pulse sliding from donor to sink.
 */
export function drawTaperedVascularRibbon(
  ctx: CanvasRenderingContext2D,
  opts: ITaperedVascularRibbonOpts
): void {
  const { donor, sink, flux, isHighway, isSelected, strokeStyle, pulseColor, alpha, phase, curveSeed } = opts;
  const dx = sink.x - donor.x;
  const dy = sink.y - donor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;

  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = Math.sin(phase * 1.4 + curveSeed) * Math.min(6, dist * 0.14);
  const cp = { x: (donor.x + sink.x) * 0.5 + nx * bend, y: (donor.y + sink.y) * 0.5 + ny * bend };

  const baseW = Math.max(1.1, Math.min(5.2, Math.sqrt(Math.max(1, flux)) * 0.34));
  const startHalf = (isSelected ? Math.max(2.2, baseW) : baseW) * 0.65;
  const endHalf = startHalf * 0.32;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(donor.x + nx * startHalf, donor.y + ny * startHalf);
  if (typeof ctx.quadraticCurveTo === 'function') {
    ctx.quadraticCurveTo(cp.x + nx * (startHalf + endHalf) * 0.5, cp.y + ny * (startHalf + endHalf) * 0.5, sink.x + nx * endHalf, sink.y + ny * endHalf);
    ctx.lineTo(sink.x - nx * endHalf, sink.y - ny * endHalf);
    ctx.quadraticCurveTo(cp.x - nx * (startHalf + endHalf) * 0.5, cp.y - ny * (startHalf + endHalf) * 0.5, donor.x - nx * startHalf, donor.y - ny * startHalf);
  } else {
    ctx.lineTo(sink.x + nx * endHalf, sink.y + ny * endHalf);
    ctx.lineTo(sink.x - nx * endHalf, sink.y - ny * endHalf);
    ctx.lineTo(donor.x - nx * startHalf, donor.y - ny * startHalf);
  }
  ctx.closePath();

  ctx.fillStyle = strokeStyle;
  ctx.globalAlpha = isSelected ? 0.88 : Math.min(0.82, alpha);
  ctx.fill();

  if (isHighway || isSelected) {
    const t = ((phase * 0.45 + Math.abs(curveSeed) * 0.13) % 1 + 1) % 1;
    const pt = evalQuadPoint(donor, cp, sink, t);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, isSelected ? 2.6 : 2.0, 0, Math.PI * 2);
    ctx.fillStyle = pulseColor;
    ctx.globalAlpha = 0.94;
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws an organic Plasmodium cell membrane with a Fresnel-style translucent
 * contour rim (darker cytoplasm center, luminous rim) and an internal nucleus dot.
 */
export function drawPlasmodiumCellMembrane(
  ctx: CanvasRenderingContext2D,
  opts: IPlasmodiumMembraneOpts
): void {
  const { cx, cy, radius, accentColor, auraColor, isSelected, isColonyMember, alpha, wavePhase } = opts;
  const steps = 16;
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const h1 = 0.11 * Math.sin(3 * theta + wavePhase);
    const h2 = 0.06 * Math.cos(5 * theta - wavePhase * 0.7);
    const r = radius * (1.0 + h1 + h2);
    pts.push({ x: cx + Math.cos(theta) * r, y: cy + Math.sin(theta) * r });
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const pPrev = pts[i - 1];
    const pCurr = pts[i];
    const midX = (pPrev.x + pCurr.x) * 0.5;
    const midY = (pPrev.y + pCurr.y) * 0.5;
    if (typeof ctx.quadraticCurveTo === 'function') {
      ctx.quadraticCurveTo(pPrev.x, pPrev.y, midX, midY);
    } else {
      ctx.lineTo(midX, midY);
    }
  }
  ctx.closePath();

  // Fresnel radial gradient: dark translucent interior -> luminous outer contour rim
  const fresnel = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.15);
  fresnel.addColorStop(0, 'rgba(7, 17, 29, 0.52)');
  fresnel.addColorStop(0.62, 'rgba(16, 185, 129, 0.24)');
  fresnel.addColorStop(0.88, auraColor);
  fresnel.addColorStop(1, accentColor);

  ctx.fillStyle = fresnel;
  // Cap stacked vent membrane fill alpha <= 0.34 so central chimney stacks stay crisp
  ctx.globalAlpha = Math.min(0.34, alpha * 0.42);
  ctx.fill();

  ctx.strokeStyle = isSelected ? '#ffffff' : (isColonyMember ? '#a7f3d0' : accentColor);
  ctx.lineWidth = isSelected ? 2.8 : (isColonyMember ? 1.85 : 1.45);
  ctx.globalAlpha = Math.min(0.88, alpha * 0.85);
  ctx.stroke();

  // Internal biological cell nucleus dot
  const nucR = Math.max(1.8, radius * 0.24);
  ctx.beginPath();
  ctx.arc(cx, cy, nucR, 0, Math.PI * 2);
  ctx.fillStyle = isSelected ? '#ffffff' : '#d1fae5';
  ctx.globalAlpha = Math.min(0.85, alpha * 0.82);
  ctx.fill();
  ctx.restore();
}
