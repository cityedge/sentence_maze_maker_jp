/* Finished-layout filter. The frozen maker engine remains the geometry authority. */
'use strict';
const VERSION = 'parallel-straights-v1';
const THRESHOLD = 0.10; // Largest stripe area / board area; not a random rejection rate.
const MAX_ATTEMPTS = 8;
const MIN_LANES = 3;

function longestStreak(row) {
  let length = 0, best = 0, start = 0;
  for (let i = 0; i < row.length; i++) {
    length = row[i] ? length + 1 : 0;
    if (length > best) { best = length; start = i - length + 1; }
  }
  return {length: best, start};
}

function measureDirection(rows, axisCells, direction) {
  // Count open edges, not occupied cells: adjacent paths separated by a wall
  // must not accidentally merge into one long corridor.
  const minRunCells = Math.max(6, Math.ceil(axisCells * 0.35));
  const minOverlapCells = Math.max(5, Math.ceil(axisCells * 0.30));
  const mask = rows.map(row => new Uint8Array(row.length));
  let longRunCount = 0, longestRunCells = 0;
  for (let lane = 0; lane < rows.length; lane++) {
    const row = rows[lane];
    for (let pos = 0; pos < row.length;) {
      if (!row[pos]) { pos++; continue; }
      const start = pos;
      while (pos < row.length && row[pos]) pos++;
      const cells = pos - start + 1;
      longestRunCells = Math.max(longestRunCells, cells);
      if (cells < minRunCells) continue;
      longRunCount++;
      mask[lane].fill(1, start, pos);
    }
  }
  let stripe = null, area = 0;
  // Largest shared span of >= 3 consecutive parallel lanes, so one straight
  // or scattered straights cannot reject a candidate. Includes every M/W/F edge.
  for (let first = 0; first <= rows.length - MIN_LANES; first++) {
    const shared = mask[first].slice();
    for (let last = first + 1; last < rows.length; last++) {
      for (let pos = 0; pos < shared.length; pos++) shared[pos] &= mask[last][pos];
      const streak = longestStreak(shared);
      if (streak.length + 1 < minOverlapCells) break;
      const lanes = last - first + 1, span = streak.length + 1;
      if (lanes < MIN_LANES || lanes * span <= area) continue;
      area = lanes * span;
      stripe = {direction, lanes, overlapCells: span,
        x: direction === 'horizontal' ? streak.start : first,
        y: direction === 'horizontal' ? first : streak.start,
        width: direction === 'horizontal' ? span : lanes,
        height: direction === 'horizontal' ? lanes : span};
    }
  }
  return {minRunCells, minOverlapCells, longRunCount, longestRunCells, area, stripe};
}

function evaluateQuality(project, allowedEdges) {
  const {gridWidth: width, gridHeight: height} = project.maze.generation.parameters;
  const horizontal = Array.from({length: height}, () => new Uint8Array(width - 1));
  const vertical = Array.from({length: width}, () => new Uint8Array(height - 1));
  // Use the same open passages as the renderer, including M joins and W entries.
  for (const key of allowedEdges) {
    const [[ax, ay], [bx, by]] = key.split('|').map(cell => cell.split(',').map(Number));
    if (ay === by) horizontal[ay][Math.min(ax, bx)] = 1;
    else vertical[ax][Math.min(ay, by)] = 1;
  }
  const h = measureDirection(horizontal, width, 'horizontal');
  const v = measureDirection(vertical, height, 'vertical');
  const worst = h.area >= v.area ? h : v;
  const score = worst.area / (width * height);
  return {accepted: score < THRESHOLD, reasons: score < THRESHOLD ? [] : ['parallel-straights:dense'],
    score, stripeArea: worst.area, boardArea: width * height,
    stripe: worst.stripe, horizontal: h, vertical: v};
}

class QualityExhaustedError extends Error {
  constructor(quality) {
    super('quality:exhausted: no acceptable finished layout within ' + MAX_ATTEMPTS + ' attempts');
    this.quality = quality;
  }
}

function selectQualityCandidate(requestedSeed, generate, edgesFor) {
  const quality = {version: VERSION, threshold: THRESHOLD, requestedSeed,
    acceptedSeed: null, attemptCount: 0, maxAttempts: MAX_ATTEMPTS, attempts: []};
  for (let index = 0; index < MAX_ATTEMPTS; index++) {
    const seed = index === 0 ? requestedSeed : `${requestedSeed}|${VERSION}|${index}`;
    // generate must finish F placement and validate the complete project first.
    // Errors propagate; only a valid but monotonous layout is retried here.
    const project = generate(seed);
    const evaluation = evaluateQuality(project, edgesFor(project));
    quality.attempts.push({seed, ...evaluation});
    quality.attemptCount++;
    if (evaluation.accepted) {
      quality.acceptedSeed = seed;
      return {project, quality};
    }
  }
  throw new QualityExhaustedError(quality);
}

module.exports = {evaluateQuality, selectQualityCandidate, QualityExhaustedError, VERSION, THRESHOLD, MAX_ATTEMPTS};
