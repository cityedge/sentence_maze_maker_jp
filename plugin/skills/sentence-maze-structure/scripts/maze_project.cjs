/* Canonical project lifecycle using the unchanged maker engine; Node 20+, no npm dependencies. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const {selectQualityCandidate} = require('./maze_quality.cjs');
const {presetsFor, resolveStart} = require('./maze_presets.cjs');
const SKILL = path.resolve(__dirname, '..');
const FORMAT = '1.0.0-draft.2';
const clone = value => JSON.parse(JSON.stringify(value));

class InputError extends Error {
  constructor(errors) { super(errors.join(', ')); this.errors = errors; }
}
function reject(...errors) { throw new InputError(errors); }
function checked(report) { if (!report.ok) throw new InputError(Array.from(report.errors)); return report; }
function readJson(filename) {
  const text = fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, '');
  try { return JSON.parse(text); } catch { reject('json:invalid:' + filename); }
}
function loadCore(preset = null) {
  if (Number(process.versions.node.split('.')[0]) < 20) throw new Error('Node.js 20 or later is required');
  const warnings = [];
  const context = vm.createContext({
    TextEncoder, crypto: crypto.webcrypto,
    console: {warn: (...args) => warnings.push(args.map(String).join(' '))},
    // Only these two form reads remain in project construction; the page is never initialized.
    document: {getElementById(id) {
      if (id === 'exportScale') return {value: '2'};
      if (id === 'mazePreset') return {value: preset || 'custom'};
      throw new Error('Unexpected maker UI dependency: ' + id);
    }}
  });
  const source = path.join(SKILL, 'assets/maze-core.js');
  vm.runInContext(fs.readFileSync(source, 'utf8'), context, {filename: source, timeout: 10000});
  if (!context.MazeCore?.generateV1Project) throw new Error('Bundled maker engine is unavailable');
  return {core: context.MazeCore, warnings};
}
function validateProject(core, project) {
  checked(core.validateV1Project(project));
  if (project.projectId.length > 128) reject('projectId:length');
  if (!Number.isInteger(project.maze.revision) || project.maze.revision < 1) reject('mazeRevision');
  if (!project.timestamps || typeof project.timestamps !== 'object' || Array.isArray(project.timestamps)) reject('timestamps');
  if (typeof project.aiState !== 'object' || Array.isArray(project.aiState)) reject('aiState');
  // Preserve the maker's title-tab fix even when resuming a completed project.
  if (project.content && (typeof project.content.title !== 'string' || /[\r\n\t]/.test(project.content.title))) reject('content.title:control');
}
function contractFor(core, project) {
  return clone({creativeRequest: project.creativeRequest, writingRules: project.writingRules, slots: core.v1SlotInfo(project)});
}
async function currentContract(core, project) {
  const contract = contractFor(core, project);
  return {contract, hash: 'sha256:' + await core.sha256Hex(core.stableStringify(contract))};
}
function validStamp(stamp) {
  return stamp && typeof stamp.requestId === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(stamp.requestId)
    && stamp.requestId.length <= 128 && typeof stamp.createdAt === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(stamp.createdAt)
    && Number.isFinite(Date.parse(stamp.createdAt));
}
async function requestFor(core, project, {renew = false, requireExisting = false} = {}) {
  const {contract, hash} = await currentContract(core, project);
  let stamp = project.aiState.lastRequest;
  const matches = validStamp(stamp) && stamp.contractHash === hash;
  let issued = false, clearedContent = false;
  if (requireExisting && !matches) reject(stamp ? 'project:stale-or-invalid-request' : 'project:request-missing');
  if (!renew && stamp && !matches) reject('project:stale-or-invalid-request; use --renew-request only for an authorized new writing request');
  if (renew || !stamp) {
    const now = new Date().toISOString();
    stamp = {requestId: 'req_' + crypto.randomUUID().replaceAll('-', ''), contractHash: hash, createdAt: now};
    project.aiState.lastRequest = stamp;
    project.aiState.lastResultImport = null;
    clearedContent = project.content != null;
    project.content = null;
    project.timestamps.updatedAt = now;
    issued = true;
  }
  return {request: {documentType: 'maze-ai-request', formatVersion: FORMAT, projectId: project.projectId,
    mazeRevision: project.maze.revision, requestId: stamp.requestId, createdAt: stamp.createdAt,
    contractHash: stamp.contractHash, contract}, issued, clearedContent};
}
function outputFiles(project, request, result) {
  const files = {'maze.maze-project.json': project, 'maze-ai-request.json': request};
  if (result !== undefined) files['maze-ai-result.json'] = result;
  return files;
}
function writeOutputs(directory, files, report) {
  const out = path.resolve(directory);
  const inside = (parent, child) => { const rel = path.relative(parent, child); return !rel || (!rel.startsWith('..' + path.sep) && rel !== '..' && !path.isAbsolute(rel)); };
  // Resolve existing ancestors too, so a symlink cannot redirect generated files into this skill.
  let ancestor = out;
  while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
  const realOut = path.join(fs.realpathSync(ancestor), path.relative(ancestor, out));
  if (inside(fs.realpathSync(SKILL), realOut)) throw new Error('Write outputs outside the skill directory');
  const names = [...Object.keys(files), 'project-report.json'];
  for (const name of names) {
    try { fs.lstatSync(path.join(out, name)); throw new Error('Output already exists: ' + name + '; use a new output directory'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  report.files = {project: path.join(out, 'maze.maze-project.json'), request: path.join(out, 'maze-ai-request.json')};
  if ('maze-ai-result.json' in files) report.files.result = path.join(out, 'maze-ai-result.json');
  fs.mkdirSync(out, {recursive: true});
  for (const [name, data] of Object.entries({...files, 'project-report.json': report})) {
    fs.writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + '\n', {encoding: 'utf8', flag: 'wx'});
  }
  return report;
}
function parseArgs(argv) {
  const command = argv[0];
  const allowed = {
    'check-env': [], 'list-presets': [],
    generate: ['--mode', '--preset', '--size', '--seed', '--creative-request', '--author', '--project-name', '--output-dir'],
    prepare: ['--project', '--output-dir', '--renew-request'],
    integrate: ['--project', '--result', '--request', '--output-dir']
  };
  if (!Object.hasOwn(allowed, command)) reject('command: use check-env, list-presets, generate, prepare, or integrate');
  const options = {};
  for (let i = 1; i < argv.length; i++) {
    const key = argv[i];
    if (!allowed[command].includes(key) || Object.hasOwn(options, key)) reject('argument:' + key);
    if (key === '--renew-request') options[key] = true;
    else {
      if (argv[i + 1] === undefined) reject('argument:missing-value:' + key);
      options[key] = argv[++i];
    }
  }
  for (const key of command === 'generate' ? ['--output-dir'] : command === 'prepare' ? ['--project', '--output-dir'] : command === 'integrate' ? ['--project', '--result', '--output-dir'] : []) {
    if (!options[key]) reject('argument:required:' + key);
  }
  return {command, options};
}
async function run(argv) {
  const {command, options} = parseArgs(argv);
  let {core, warnings} = loadCore();
  let start;
  if (command === 'generate') {
    try { start = resolveStart(core, options['--mode'], options['--preset'], options['--size']); }
    catch (error) { reject(error.message); }
    ({core, warnings} = loadCore(start.preset));
  }
  if (command === 'check-env') return {ok: true, scope: 'environment-only', node: process.versions.node, browserRequired: false, skillRoot: SKILL};
  if (command === 'list-presets') return {ok: true, presets: clone(presetsFor(core))};
  let project, requestInfo, result, quality;
  if (command === 'generate') {
    const seed = options['--seed'] ?? crypto.randomBytes(12).toString('hex');
    if (!seed.trim()) reject('seed:empty');
    const creative = options['--creative-request'] ? readJson(options['--creative-request']) : {requestText: '', contentRestrictions: []};
    if (!creative || typeof creative !== 'object' || Array.isArray(creative) || Object.keys(creative).sort().join('|') !== 'contentRestrictions|requestText') reject('creativeRequest:fields');
    const config = {...start.config, seed};
    // Validate user metadata before running the generator, using the existing project validator afterward.
    if (typeof creative.requestText !== 'string' || Array.from(creative.requestText).length > 4000 || !Array.isArray(creative.contentRestrictions)
      || creative.contentRestrictions.length > 30 || creative.contentRestrictions.some(x => typeof x !== 'string' || Array.from(x).length > 1000)) reject('creativeRequest');
    const name = options['--project-name'] ?? '文章迷路（仮）', author = options['--author'] ?? '';
    const nameLength = Array.from(name.normalize('NFC')).length;
    if (nameLength < 2 || nameLength > 40 || /[\r\n\t]/.test(name)) reject('projectName:length-or-control');
    if (Array.from(author.normalize('NFC')).length > 80 || /[\r\n\t]/.test(author)) reject('author');
    const metadata = {projectId: 'maze_' + crypto.randomUUID().replaceAll('-', ''), author};
    ({project, quality} = selectQualityCandidate(seed, candidateSeed => {
      const candidate = core.generateV1Project({...config, seed: candidateSeed}, metadata, creative, 1, name);
      validateProject(core, candidate);
      return candidate;
    }, candidate => core.allowedEdgesV1(candidate)));
    requestInfo = await requestFor(core, project);
  } else {
    project = clone(readJson(options['--project']));
    validateProject(core, project);
    requestInfo = await requestFor(core, project, {renew: !!options['--renew-request'], requireExisting: command === 'integrate'});
    if (command === 'integrate') {
      if (options['--request']) {
        const supplied = readJson(options['--request']);
        if (core.stableStringify(supplied) !== core.stableStringify(requestInfo.request)) reject('request:project-mismatch');
      }
      result = readJson(options['--result']);
      core.state.projectV1 = project;
      const validation = checked(core.validateAiResult(result));
      if (!core.integrateAiResult(result)) reject('result:integration-failed');
      project = core.getProjectV1();
      warnings.push(...validation.warnings);
    }
  }
  validateProject(core, project);
  const request = requestInfo.request;
  return writeOutputs(options['--output-dir'], outputFiles(project, request, result), {
    ok: true, status: command === 'integrate' ? 'integrated' : command === 'generate' ? 'generated' : 'prepared',
    projectId: project.projectId, mazeRevision: project.maze.revision, requestId: request.requestId,
    contractHash: request.contractHash, requestIssued: requestInfo.issued, clearedContent: requestInfo.clearedContent,
    preset: project.maze.generation.presetId, seed: project.maze.generation.seed,
    ...(start ? {mode: start.mode} : {}),
    ...(quality ? {quality} : {}),
    stats: clone(core.v1ProjectStats(project)), warnings
  });
}

if (require.main === module) {
  run(process.argv.slice(2)).then(report => process.stdout.write(JSON.stringify(report, null, 2) + '\n')).catch(error => {
    process.exitCode = error instanceof InputError ? 1 : 2;
    process.stdout.write(JSON.stringify({ok: false, status: process.exitCode === 1 ? 'rejected' : 'incomplete',
      errors: error.errors || [error.message], ...(error.quality ? {quality: error.quality} : {})}, null, 2) + '\n');
  });
}
module.exports = {loadCore, requestFor, currentContract, run};
