/* Reproduce calibration and independent holdout, with the actual bounded retry path.
 * node tests/quality_benchmark.cjs --output-dir <new-directory> [--count 100]
 * Outputs are evidence, never runtime inputs or automatic threshold adjustments.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {parseArgs} = require('node:util');
const {loadCore} = require('../plugin/skills/sentence-maze-structure/scripts/maze_project.cjs');
const {presetsFor} = require('../plugin/skills/sentence-maze-structure/scripts/maze_presets.cjs');
const {selectQualityCandidate, VERSION, THRESHOLD} = require('../plugin/skills/sentence-maze-structure/scripts/maze_quality.cjs');
const {values} = parseArgs({options: {'output-dir': {type: 'string'}, count: {type: 'string', default: '100'}, preset: {type: 'string'}}});
const count = Number(values.count);
if (!values['output-dir'] || !Number.isInteger(count) || count < 1) throw new Error('Provide --output-dir and positive --count');
const out = path.resolve(values['output-dir']);
fs.mkdirSync(out, {recursive: true});
const reportPath = path.join(out, 'quality-benchmark.json');
const descriptor = fs.openSync(reportPath, 'wx');
const start = Date.now();
const report = {version: VERSION, threshold: THRESHOLD, countPerPreset: count, cohorts: {}};
const catalog = presetsFor(loadCore().core);
const presets = values.preset ? [values.preset] : Object.keys(loadCore().core.MAZE_PRESETS);
if (presets.some(id => !Object.hasOwn(catalog, id))) throw new Error('Unknown preset');
for (const cohort of ['calibration', 'holdout']) {
  const rows = [], byPreset = {}, examples = {};
  for (const preset of presets) {
    const {core} = loadCore(preset);
    const summary = {candidates: count, firstRejected: 0, accepted: 0, maxAttempts: 0, totalAttempts: 0};
    for (let index = 0; index < count; index++) {
      const seed = `quality-${cohort}-${index}`;
      let first;
      const {project, quality} = selectQualityCandidate(seed, candidateSeed => {
        const p = core.generateV1Project({...catalog[preset], seed: candidateSeed},
          {projectId: 'maze_quality_benchmark', author: ''}, {requestText: '', contentRestrictions: []}, 1, '品質評価試験');
        assert.equal(core.validateV1Project(p).ok, true);
        first ??= p;
        return p;
      }, p => core.allowedEdgesV1(p));
      assert.equal(quality.attempts.at(-1).accepted, true);
      assert.equal(project.maze.generation.seed, quality.acceptedSeed);
      const rejected = !quality.attempts[0].accepted;
      if (rejected && (!examples[preset] || examples[preset].score < quality.attempts[0].score)) {
        examples[preset] = {score: quality.attempts[0].score, first, project, quality};
      }
      summary.firstRejected += Number(rejected);
      summary.accepted++;
      summary.maxAttempts = Math.max(summary.maxAttempts, quality.attemptCount);
      summary.totalAttempts += quality.attemptCount;
      rows.push({preset, ...quality});
    }
    byPreset[preset] = summary;
    console.log(JSON.stringify({cohort, preset, ...summary}));
  }
  for (const [preset, example] of Object.entries(examples)) {
    for (const [suffix, value] of [['before', example.first], ['after', example.project], ['report', example.quality]]) {
      fs.writeFileSync(path.join(out, `${cohort}-${preset}-${suffix}.json`), JSON.stringify(value, null, 2) + '\n', {flag: 'wx'});
    }
  }
  const firstRejected = Object.values(byPreset).reduce((n, x) => n + x.firstRejected, 0);
  report.cohorts[cohort] = {candidates: rows.length, firstRejected, firstRejectionRate: firstRejected / rows.length, byPreset, rows};
}
report.seconds = (Date.now() - start) / 1000;
fs.writeSync(descriptor, JSON.stringify(report, null, 2) + '\n');
fs.closeSync(descriptor);
console.log(JSON.stringify({report: reportPath, seconds: report.seconds,
  cohorts: Object.fromEntries(Object.entries(report.cohorts).map(([key, value]) => [key, {
    candidates: value.candidates, firstRejected: value.firstRejected, rate: value.firstRejectionRate}]))}));
