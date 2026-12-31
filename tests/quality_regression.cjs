'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {loadCore, requestFor, run} = require('../plugin/skills/sentence-maze-structure/scripts/maze_project.cjs');
const {evaluateQuality, selectQualityCandidate, QualityExhaustedError, MAX_ATTEMPTS} =
  require('../plugin/skills/sentence-maze-structure/scripts/maze_quality.cjs');
const {core} = loadCore();
const edges = p => core.allowedEdgesV1(p);
const measure = p => evaluateQuality(p, edges(p));
const line = (x, y, n) => Array.from({length: n}, (_, i) => [x + i, y]);
function fixture(rows = []) {
  const segmentCells = {M01: [[0, 0], [1, 0]]};
  const fillerSegmentIds = rows.map((cells, i) => {
    const id = 'F' + String(i + 1).padStart(2, '0');
    segmentCells[id] = cells;
    return id;
  });
  // Minimal geometry fixture for the evaluator, not a full project-schema fixture.
  return {maze: {generation: {parameters: {gridWidth: 21, gridHeight: 21}},
    structure: {mainSegmentIds: ['M01'], branches: [], fillerSegmentIds}, layout: {segmentCells}}};
}
const stripes = () => fixture(Array.from({length: 7}, (_, i) => line(2, i + 7, 10)));

test('F-only dense area is rejected after F placement; metric is read-only', () => {
  const p = stripes(), before = JSON.stringify(p), q = measure(p);
  assert.equal(q.accepted, false);
  assert.equal(q.stripeArea, 70);
  assert.deepEqual(q.stripe, {direction: 'horizontal', lanes: 7, overlapCells: 10, x: 2, y: 7, width: 10, height: 7});
  assert.equal(JSON.stringify(p), before);
  assert.equal(measure(fixture()).accepted, true);
});

test('isolated, two adjacent, and scattered long straights remain acceptable', () => {
  for (const ys of [[4], [4, 5], [2, 4, 6, 8, 10, 12]]) {
    const q = measure(fixture(ys.map(y => line(0, y, 21))));
    assert.equal(q.accepted, true);
    assert.equal(q.stripeArea, 0);
  }
});

test('the fixed area threshold rejects equality and accepts below the boundary', () => {
  const p = fixture([7,8,9].map(y => line(0, y, 10)));
  p.maze.generation.parameters = {gridWidth: 10, gridHeight: 30};
  assert.equal(measure(p).score, 0.10);
  assert.equal(measure(p).accepted, false);
  p.maze.generation.parameters.gridHeight = 31;
  assert.equal(measure(p).accepted, true);
});

test('walls between touching short paths are not counted as long passages', () => {
  const paths = [];
  for (let y = 1; y < 21; y++) for (let x = 0; x < 20; x += 5) paths.push(line(x, y, 5));
  const q = measure(fixture(paths));
  assert.equal(q.horizontal.longestRunCells, 5);
  assert.equal(q.score, 0);
});

test('portrait/landscape transpose and reflection have the same score', () => {
  const p = stripes();
  p.maze.generation.parameters.gridHeight = 28;
  const transposed = structuredClone(p), reflected = structuredClone(p);
  transposed.maze.generation.parameters = {gridWidth: 28, gridHeight: 21};
  for (const [id, cells] of Object.entries(p.maze.layout.segmentCells)) {
    transposed.maze.layout.segmentCells[id] = cells.map(([x,y]) => [y,x]);
    reflected.maze.layout.segmentCells[id] = cells.map(([x,y]) => [20-x,27-y]);
  }
  assert.equal(measure(p).score, measure(transposed).score);
  assert.equal(measure(p).score, measure(reflected).score);
  assert.equal(measure(transposed).stripe.direction, 'vertical');
});

test('M segment joins and W entrances use the same open edges as the renderer', () => {
  const p = fixture([1,2,3].map(y => line(0, y, 21)));
  p.maze.layout.segmentCells.M01 = line(0, 0, 21);
  const original = measure(p);
  p.maze.layout.segmentCells.M01 = line(0, 0, 7);
  p.maze.layout.segmentCells.M02 = line(7, 0, 7);
  p.maze.layout.segmentCells.M03 = line(14, 0, 7);
  p.maze.structure.mainSegmentIds = ['M01', 'M02', 'M03'];
  assert.deepEqual(measure(p), original);
  const branched = fixture([1,2,3].map(y => line(0, y, 21)));
  branched.maze.layout.segmentCells.M01 = line(0, 0, 4);
  branched.maze.layout.segmentCells.W01 = line(4, 0, 17);
  branched.maze.structure.branches = [{afterMainId: 'M01', wrongSegmentId: 'W01'}];
  assert.deepEqual(measure(branched), original);
});

test('real previously valid candidate only crosses the rejection threshold after F', () => {
  const local = loadCore('standardLandscape').core;
  const p = local.generateV1Project({...local.MAZE_PRESETS.standardLandscape, seed: 'quality-calibration-0'},
    {projectId: 'maze_f_regression', author: ''}, {requestText: '', contentRestrictions: []}, 1, '品質試験');
  assert.equal(local.validateV1Project(p).ok, true);
  assert.equal(measure(p).accepted, false);
  const withoutF = structuredClone(p);
  for (const id of withoutF.maze.structure.fillerSegmentIds) delete withoutF.maze.layout.segmentCells[id];
  withoutF.maze.structure.fillerSegmentIds = [];
  assert.equal(measure(withoutF).accepted, true);
});

test('acceptable first candidate keeps its seed and is not regenerated', () => {
  const seeds = [], p = fixture();
  const selected = selectQualityCandidate('original', seed => {seeds.push(seed); return p;}, edges);
  assert.equal(selected.project, p);
  assert.deepEqual(seeds, ['original']);
  assert.equal(selected.quality.acceptedSeed, 'original');
});

test('retries change only the seed, stop on acceptance, and are reproducible', () => {
  const run = () => {
    const seeds = [];
    const selected = selectQualityCandidate('original', seed => {
      seeds.push(seed);
      return seeds.length === 1 ? stripes() : fixture();
    }, edges);
    assert.equal(seeds.length, 2);
    assert.notEqual(seeds[0], seeds[1]);
    assert.equal(selected.quality.acceptedSeed, seeds[1]);
    assert.equal(selected.quality.attempts[0].accepted, false);
    assert.equal(selected.quality.attempts[1].accepted, true);
    return selected.quality;
  };
  assert.deepEqual(run(), run());
});

test('all-bad candidates stop at the bound instead of returning a bad fallback', () => {
  const seeds = [];
  assert.throws(() => selectQualityCandidate('bad', seed => {seeds.push(seed); return stripes();}, edges), error => {
    assert.ok(error instanceof QualityExhaustedError);
    assert.equal(error.quality.acceptedSeed, null);
    assert.equal(error.quality.attemptCount, MAX_ATTEMPTS);
    assert.ok(error.quality.attempts.every(x => !x.accepted));
    return true;
  });
  assert.equal(new Set(seeds).size, MAX_ATTEMPTS);
});

test('engine/validation errors propagate immediately, without quality retries', () => {
  let calls = 0;
  const failure = new Error('invalid geometry');
  assert.throws(() => selectQualityCandidate('bad', () => {calls++; throw failure;}, edges), error => error === failure);
  assert.equal(calls, 1);
});

test('resume preserves an existing monotonous project and its issued contract', async () => {
  const local = loadCore('standardLandscape').core;
  const p = local.generateV1Project({...local.MAZE_PRESETS.standardLandscape, seed: 'quality-calibration-0'},
    {projectId: 'maze_old_project', author: ''}, {requestText: '', contentRestrictions: []}, 1, '既存作品');
  const {request} = await requestFor(local, p);
  assert.equal(measure(p).accepted, false);
  const base = path.resolve(__dirname, '../tests/tmp/sentence-maze-quality');
  fs.mkdirSync(base, {recursive: true});
  const work = fs.mkdtempSync(path.join(base, 'resume-'));
  const input = path.join(work, 'old.json'), before = JSON.stringify(p);
  fs.writeFileSync(input, before, {flag: 'wx'});
  const report = await run(['prepare', '--project', input, '--output-dir', path.join(work, 'prepared')]);
  assert.equal(report.requestIssued, false);
  assert.equal(report.quality, undefined);
  assert.deepEqual(JSON.parse(fs.readFileSync(report.files.project, 'utf8')), JSON.parse(before));
  assert.deepEqual(JSON.parse(fs.readFileSync(report.files.request, 'utf8')), JSON.parse(JSON.stringify(request)));
  assert.equal(fs.readFileSync(input, 'utf8'), before);
});
