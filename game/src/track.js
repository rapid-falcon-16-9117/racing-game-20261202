// Ember Ridge Grand Prix — the circuit: a Catmull-Rom centreline, track edges, and lap logic.
// The track is a closed loop of samples; every car asks "where am I on the loop?" (nearest sample)
// and "how far off the asphalt am I?" to decide grip, lap progress and position.

import { LAP_CHECKPOINTS, TRACK_POINTS, TRACK_WIDTH } from './config.js';

const SAMPLES_PER_SEGMENT = 24;

/** One point of the sampled centreline: position, heading, and distance from the start line. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Build the sampled loop once: points, headings, cumulative distance, and total length. */
function buildCentreline() {
  const points = [];
  const count = TRACK_POINTS.length;
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      points.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  const samples = [];
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    const next = points[(i + 1) % points.length];
    const dx = next[0] - points[i][0];
    const dy = next[1] - points[i][1];
    const heading = Math.atan2(dy, dx);
    samples.push({ x: points[i][0], y: points[i][1], heading, distance: total });
    total += Math.hypot(dx, dy);
  }
  return { samples, total };
}

export const CENTRELINE = buildCentreline();
export const TRACK_TOTAL_LENGTH = CENTRELINE.total;

/** Distance along the loop from the start line to a fraction of a lap. */
export function distanceAtFraction(fraction) {
  return fraction * TRACK_TOTAL_LENGTH;
}

/**
 * Find the centreline sample nearest (x, y), starting the search near `hintIndex` so a car moving
 * along the track never snaps to a far-away parallel stretch. Returns sample index, signed lateral
 * offset from the centreline (positive = left of travel), and distance along the loop.
 */
export function nearestOnTrack(x, y, hintIndex) {
  const { samples } = CENTRELINE;
  const count = samples.length;
  let best = hintIndex % count;
  let bestDist = Infinity;
  // Search a window around the hint; the track never doubles back within this window.
  for (let k = -60; k <= 60; k += 1) {
    const i = (((hintIndex + k) % count) + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  }
  const s = samples[best];
  const nx = Math.cos(s.heading + Math.PI / 2);
  const ny = Math.sin(s.heading + Math.PI / 2);
  const lateral = (x - s.x) * nx + (y - s.y) * ny;
  return { index: best, lateral, distance: s.distance, heading: s.heading };
}

/** True when (x, y) is on the asphalt: within half the track width of the centreline. */
export function isOnTrack(x, y, hintIndex) {
  return Math.abs(nearestOnTrack(x, y, hintIndex).lateral) <= TRACK_WIDTH / 2;
}

/** A point on the centreline at a given distance along the loop, with heading. */
export function pointAtDistance(distance) {
  const { samples, total } = CENTRELINE;
  const d = ((distance % total) + total) % total;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (samples[mid].distance <= d) lo = mid;
    else hi = mid - 1;
  }
  const s = samples[lo];
  const next = samples[(lo + 1) % samples.length];
  const segLen = (next.distance - s.distance + total) % total || 1;
  const t = (d - s.distance) / segLen;
  return {
    x: s.x + (next.x - s.x) * t,
    y: s.y + (next.y - s.y) * t,
    heading: s.heading,
    index: lo,
    distance: d,
  };
}

/**
 * Lap tracker for one car. Feed it the car's distance-along-loop each step; it reports a lap
 * when the car crosses the start line having passed every checkpoint since the last crossing,
 * so cutting across the infield never counts.
 */
export class LapTracker {
  constructor() {
    this.lap = 1;
    this.progress = 0;
    this.checkpointsPassed = new Set();
    this.lastDistance = 0;
  }

  /** Returns true on the step the car completes a lap. */
  update(distance) {
    const total = TRACK_TOTAL_LENGTH;
    const wrapped = ((distance % total) + total) % total;
    const prevWrapped = ((this.lastDistance % total) + total) % total;
    for (const cp of LAP_CHECKPOINTS) {
      const cpDistance = cp * total;
      if (prevWrapped < cpDistance && wrapped >= cpDistance) this.checkpointsPassed.add(cp);
    }
    let completed = false;
    if (prevWrapped > total * 0.9 && wrapped < total * 0.1 && this.checkpointsPassed.size === LAP_CHECKPOINTS.length) {
      this.lap += 1;
      this.checkpointsPassed.clear();
      completed = true;
    }
    this.progress = wrapped / total;
    this.lastDistance = distance;
    return completed;
  }

  reset() {
    this.lap = 1;
    this.progress = 0;
    this.checkpointsPassed.clear();
    this.lastDistance = 0;
  }
}
