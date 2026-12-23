/**
 * ScrubberPipBinner: Groups dense Chronicle timeline milestone pips into
 * non-overlapping horizontal bins with 1 clean priority icon per bin and a
 * full itemized hover tooltip.
 */

export type TimelinePipTrack = 'logic' | 'trophic' | 'symbiosis' | 'chelation' | 'shock';

export interface IRawTimelinePip {
  readonly frameIndex: number;
  readonly pct: number;
  readonly tip: string;
  readonly icon: string;
  readonly track: TimelinePipTrack;
}

export interface IBinnedTimelinePip {
  readonly binIndex: number;
  readonly pct: number;
  readonly representativeFrame: number;
  readonly priorityIcon: string;
  readonly priorityTrack: TimelinePipTrack;
  readonly count: number;
  readonly tooltip: string;
}

const TRACK_PRIORITY: Readonly<Record<TimelinePipTrack, number>> = {
  shock: 5,
  symbiosis: 4,
  logic: 3,
  trophic: 2,
  chelation: 1,
};

function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function pickPriorityPip(items: readonly IRawTimelinePip[]): IRawTimelinePip {
  let best = items[0];
  let bestScore = TRACK_PRIORITY[best.track];
  for (let i = 1; i < items.length; i++) {
    const score = TRACK_PRIORITY[items[i].track];
    if (score > bestScore) {
      best = items[i];
      bestScore = score;
    }
  }
  return best;
}

function buildBinTooltip(items: readonly IRawTimelinePip[]): string {
  if (items.length === 1) {
    return `Frame ${items[0].frameIndex}: ${items[0].tip}`;
  }
  const maxLines = 8;
  const shown = items.slice(0, maxLines).map(
    p => `• F${p.frameIndex} [${p.track.toUpperCase()}]: ${p.tip}`
  );
  if (items.length > maxLines) {
    shown.push(`… +${items.length - maxLines} more events in this window`);
  }
  return `${items.length} Events in Window:\n${shown.join('\n')}`;
}

/**
 * Bins raw timeline pips into at most `maxBins` evenly spaced horizontal slots
 * (default 20), ensuring zero overlap and 1 priority icon per bin.
 */
export function binTimelinePips(
  rawPips: readonly IRawTimelinePip[],
  maxBins: number = 20
): IBinnedTimelinePip[] {
  if (rawPips.length === 0) return [];
  const safeBins = Math.max(4, Math.min(28, maxBins));
  const buckets = new Map<number, IRawTimelinePip[]>();

  for (const pip of rawPips) {
    const clampedPct = Math.max(0, Math.min(100, pip.pct));
    const idx = Math.min(safeBins - 1, Math.floor((clampedPct / 100) * safeBins));
    const list = buckets.get(idx);
    if (list) {
      list.push(pip);
    } else {
      buckets.set(idx, [pip]);
    }
  }

  const results: IBinnedTimelinePip[] = [];
  const sortedKeys = Array.from(buckets.keys()).sort((a, b) => a - b);

  for (const binIndex of sortedKeys) {
    const items = buckets.get(binIndex)!;
    const priority = pickPriorityPip(items);
    const centerPct = ((binIndex + 0.5) / safeBins) * 100;
    results.push({
      binIndex,
      pct: Math.max(2, Math.min(98, centerPct)),
      representativeFrame: priority.frameIndex,
      priorityIcon: priority.icon,
      priorityTrack: priority.track,
      count: items.length,
      tooltip: buildBinTooltip(items),
    });
  }

  return results;
}

/**
 * Renders binned timeline pips as strictly bounded, single-icon badges with
 * an optional compact count pill when count > 1.
 */
export function renderBinnedPipsHtml(bins: readonly IBinnedTimelinePip[]): string {
  return bins.map(bin => {
    const countBadge = bin.count > 1
      ? `<span class="chronicle-pip-count">${bin.count}</span>`
      : '';
    const trackClass = bin.count > 1 ? `pip-${bin.priorityTrack} pip-binned` : `pip-${bin.priorityTrack}`;
    const safeTitle = escapeHtmlAttr(bin.tooltip);
    return `<button type="button" class="chronicle-event-pip ${trackClass}" data-frame="${bin.representativeFrame}" style="left:${bin.pct.toFixed(2)}%;" title="${safeTitle}"><span class="chronicle-pip-icon">${bin.priorityIcon}</span>${countBadge}</button>`;
  }).join('');
}
