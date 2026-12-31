// Exercise the actual offline browser bundle against the skill's generator.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const {loadCore} = require('../plugin/skills/sentence-maze-structure/scripts/maze_project.cjs');
const {selectQualityCandidate} = require('../plugin/skills/sentence-maze-structure/scripts/maze_quality.cjs');

const root = path.resolve(__dirname, '..');
const app = path.resolve(process.argv[2] || root);
const output = path.join(root, 'output/studio');
fs.mkdirSync(output, {recursive: true});
const read = name => JSON.parse(fs.readFileSync(path.join(app, name), 'utf8'));

// Represent the shipped simple example using the two older on-disk layouts.
function legacyFixtures() {
  const data = read('samples/simple.textmaze');
  const {grid, layout, structure: s} = data.maze;
  const segments = {};
  for (const [id, cells] of Object.entries(layout.segmentCells)) {
    const kind = {M:'main', W:'wrong', F:'filler'}[id[0]];
    const endRole = kind === 'main' ? (id === s.mainSegmentIds.at(-1) ? 'goal' : 'branch')
      : kind === 'wrong' ? 'dead_end' : 'isolated_end';
    segments[id] = {kind, endRole, requiredLength: cells.length};
  }
  const route = id => ({routeId: id, segments: [id], terminalSegmentId: id});
  const structure = {segments, correctRoute:s.mainSegmentIds, decorations:{},
    branches:s.branches.map((b,i)=>({branchId:b.id, afterSegmentId:b.afterMainId,
      correctNextSegmentId:s.mainSegmentIds[i+1], wrongNextSegmentId:b.wrongSegmentId})),
    wrongRoutes:s.branches.map(b=>route(b.wrongSegmentId)), isolatedRoutes:s.fillerSegmentIds.map(route)};
  layout.blockedRegions = Object.entries(layout.blockedRegions).map(([id, r])=>({id, ...r}));
  const draft = {...data, formatVersion:'1.0.0-draft.1', maze:{grid, layout, structure}};
  const rules = read('samples/simple.maze-project.json').writingRules;
  const old = {schemaVersion:'0.5.0', projectId:'test-legacy', structureRevision:1, grid, structure, layout,
    meta:{title:data.title, author:data.author}, render:{}, textEndingPolicy:rules.endingPolicy,
    titlePolicy:rules.titlePolicy, textPolicy:rules.textPolicy,
    puzzleBrief:{theme:'郵便', writerPersona:'作家', correctRouteInstruction:'物語',
      wrongRouteInstruction:'寄り道', contentRestrictions:[]}};
  return {draft, old};
}

// First candidates from the original public v1 source (221074a), before quality filtering.
const v1Layouts = {
  "compactLandscape": "e1ef4450acd388de50c4c9af8758aa9beb0efe5a3aac3a496e33000a9fccd595",
  "standardLandscape": "bb3d921d3d11e6178d6206cb3d2b2c6e69c107657e72904c40ccf028c76e5b67",
  "compactSquare": "0dc3bc6ee61a74806d0bed9f74f1cef85458639c66646eb4f65f1e92e3f31bc6",
  "standardSquare": "7ddd9781b21a9dd94e0f0d341056f1274d758faad336884530f6ea9f08aa09ce",
  "compactPortrait": "9b2607cb1338ab293fd43cebf1c94188128281e41f984e41d740367f934b5a1c",
  "standardPortrait": "570703c81ba9bf46b496e4b5566d512c9224bfbf3887b63e195f807768f086f7"
};

async function main() {
  const browser = await chromium.launch({headless:true});
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:950},acceptDownloads:true});
    page.on('pageerror', err => errors.push(err.message));
    page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    page.on('dialog', d => d.accept());
    await page.addInitScript(()=>{localStorage.setItem('textMaze.aiGptUrl', 'unused');});
    await page.goto(pathToFileURL(path.join(app,'index.html')).href);
    assert.equal(await page.locator('#mazePreset').inputValue(), 'compactSquare');
    assert.equal(await page.locator('#mazePreset optgroup:first-child option').count(),7);
    assert.equal(await page.locator('#launchAiGptBtn,#aiGptUrl').count(),0);
    assert.equal(await page.evaluate(()=>localStorage.getItem('textMaze.aiGptUrl')), 'unused');
    const {core} = loadCore();
    const presets = JSON.parse(JSON.stringify(core.MAZE_PRESETS));
    assert.deepEqual(await page.evaluate(()=>MazeCore.MAZE_PRESETS),presets);
    const {old, draft} = legacyFixtures();
    const legacy = await page.evaluate(({old,draft})=>{
      const project = MazeCore.normalizeLoadedProject(old);
      return {valid:MazeCore.validateV1Project(project), layout:project.maze.layout,
        data:MazeCore.normalizeTextMazeData(draft)};
    },{old,draft});
    assert.equal(legacy.valid.ok,true,JSON.stringify(legacy.valid));
    assert.deepEqual(legacy.data,read('samples/simple.textmaze'));
    assert.deepEqual(legacy.layout,legacy.data.maze.layout);
    const generate = async seed => {
      await page.fill('#seed',seed);
      await page.click('#generateBtn');
      await page.waitForFunction(()=>!document.querySelector('#generateBtn').disabled);
      assert.match(await page.textContent('#statusMessage'), /候補目を採用/);
      return page.evaluate(()=>MazeCore.getProjectV1());
    };
    for (const [preset, config] of Object.entries(presets)) {
      const seed = preset === 'compactSquare' ? 'quality-calibration-3' : 'v2-browser';
      const g = key => core.generateV1Project({...config,seed:key},
        {projectId:'fixture',author:''},{requestText:'',contentRestrictions:[]},1);
      if (v1Layouts[preset]) {
        const first = JSON.stringify(g('v2-browser').maze.layout);
        assert.equal(require('node:crypto').createHash('sha256').update(first).digest('hex'),v1Layouts[preset]);
      }
      const result = selectQualityCandidate(seed,g,core.allowedEdgesV1);
      await page.selectOption('#mazePreset',preset);
      const p = await generate(seed);
      assert.equal(p.createdWith.appVersion,'2.0.0');
      assert.equal(p.maze.generation.presetId,preset);
      assert.equal(p.maze.generation.seed,result.quality.acceptedSeed);
      assert.deepEqual(p.maze.layout,JSON.parse(JSON.stringify(result.project.maze.layout)));
      assert.equal(await page.textContent('#currentSeedLabel'),result.quality.acceptedSeed);
      if (preset === 'compactSquare') {
        assert.ok(result.quality.attemptCount>1);
        const replay = await generate(result.quality.acceptedSeed);
        assert.deepEqual(replay.maze.layout,p.maze.layout);
        assert.equal(replay.projectId,p.projectId);
        assert.equal(replay.maze.revision,p.maze.revision+1);
        const rejected = JSON.parse(JSON.stringify(g(seed)));
        await page.setInputFiles('#projectFileInput',{name:'saved.json',mimeType:'application/json',
          buffer:Buffer.from(JSON.stringify(rejected))});
        await page.waitForFunction(()=>MazeCore.state.projectV1.projectId==='fixture');
        assert.deepEqual(await page.evaluate(()=>MazeCore.getProjectV1().maze),rejected.maze);
      }
    }
    await page.mouse.move(1,1);
    await page.screenshot({path:path.join(output,'maker.png')});
    await page.getByText('2. 迷路テキスト作成',{exact:true}).click();
    await page.click('#skillGuide summary');
    assert.match(await page.innerText('#skillGuide'), /sentence-maze-maker/);
    await page.setViewportSize({width:390,height:844});
    await page.mouse.move(1,1);
    await page.locator('#skillGuide').evaluate(e=>e.scrollIntoView({block:'start'}));
    await page.screenshot({path:path.join(output,'mobile.png')});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for (const [id, ext] of [['project','maze-project.json'],['textMazeData','textmaze']]) {
      await page.setInputFiles('#'+id+'FileInput',path.join(app,'samples/simple.'+ext));
      await page.waitForFunction(id=> {
        const p=MazeCore.state.projectV1;
        return p?.content?.title==='笑い声の郵便' &&
          (id==='project'||p.maze.generation.algorithmId==='textmaze-import');
      },id);
      assert.deepEqual(await page.evaluate(()=>MazeCore.getProjectV1().maze.layout),legacy.layout);
    }
    for (const [id, kind] of [['maze','generation'],['writing','writing'],['design','design']]) {
      const name = 'samples/sample-'+kind+'-presets.textmaze-'+kind+'s';
      await page.setInputFiles('#'+id+'PresetsFileInput',path.join(app,name));
      const key = 'textMaze.'+kind+'Presets.v1';
      await page.waitForFunction(k=>!!localStorage.getItem(k),key);
      assert.ok(await page.evaluate(k=>Object.keys(JSON.parse(localStorage.getItem(k))).length>0,key));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS: seven presets, deterministic retry, old layouts, offline handoff, mobile, two simple files');
  } finally { await browser.close(); }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
