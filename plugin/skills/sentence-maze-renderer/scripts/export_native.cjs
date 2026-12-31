/* Browser-free PNG export. Only bundled JS is executed; the HTML supplies JSON data. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const SKILL = path.resolve(__dirname, '..');

function loadCanvas(explicit) {
  const candidates = explicit ? [explicit] : ['@napi-rs/canvas','canvas'];
  const failures = [];
  for (const candidate of candidates) {
    try {
      const module = require(candidate);
      if (typeof module.createCanvas !== 'function') throw new Error('createCanvas API is missing');
      return {module,source:require.resolve(candidate)};
    } catch (error) { failures.push(candidate + ': ' + error.message); }
  }
  throw new Error('Native Canvas unavailable. Use an installed @napi-rs/canvas or canvas package via --canvas-module. ' + failures.join('; '));
}
function loadEngine(cell = 32) {
  const context = vm.createContext({TextEncoder,crypto:crypto.webcrypto,console:{warn:()=>{}},
    document:{getElementById(id) {
      if (id === 'zoom') return {value:String(cell)};
      throw new Error('Unexpected maker UI dependency: ' + id);
    }}});
  for (const name of ['maze-core.js','render-model.js']) {
    const filename = path.join(SKILL,'assets',name);
    vm.runInContext(fs.readFileSync(filename,'utf8'),context,{filename,timeout:10000});
  }
  return context;
}
function registerFont(module, filename) {
  if (!filename) return;
  filename = fs.realpathSync(filename);
  if (module.GlobalFonts?.registerFromPath) {
    if (!module.GlobalFonts.registerFromPath(filename,'SentenceMazeOutput')) throw new Error('Font could not be registered: ' + filename);
  } else if (module.registerFont) module.registerFont(filename,{family:'SentenceMazeOutput'});
  else throw new Error('This Canvas module cannot register a font file');
}
function checkGlyphs(module, groups) {
  // Compare the actual rendered glyphs with the missing-glyph marker. This catches
  // common tofu/blank output; visual inspection remains necessary for font/layout quality.
  const canvas = module.createCanvas(112,112), ctx = canvas.getContext('2d');
  const missing = [];
  for (const [font, chars] of groups) {
    ctx.font = font.replace(/[\d.]+px/, '40px');
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#000';
    const bitmap = char => { ctx.clearRect(0,0,112,112); ctx.fillText(char,12,76); return Buffer.from(ctx.getImageData(0,0,112,112).data); };
    const tofu = bitmap('\u{10ffff}');
    for (const char of chars) {
      if (/\s/u.test(char)) continue;
      const glyph = bitmap(char);
      if (!glyph.some((byte,i)=>i%4===3 && byte) || glyph.equals(tofu)) missing.push(char);
    }
  }
  if (missing.length) throw new Error('font:missing-glyphs: ' + [...new Set(missing)].join('') + '; select an available Japanese font with --font-file');
}
function draw(module, engine, prepared, fontFile) {
  const project = JSON.parse(JSON.stringify(prepared.project));
  engine.MazeCore.renderSettingsFromV1(project); // Complete defaults on the drawing copy only.
  if (fontFile) for (const kind of ['bodyText','title','author']) project.presentation[kind].fontFamily = '"SentenceMazeOutput"';
  const canvas = module.createCanvas(1,1);
  canvas.style = {}; // The maker sets CSS dimensions as well as pixel dimensions.
  const ctx = canvas.getContext('2d'), groups = new Map(), fillText = ctx.fillText.bind(ctx);
  ctx.fillText = (text,...args) => {
    if (!groups.has(ctx.font)) groups.set(ctx.font,new Set());
    for (const char of String(text)) groups.get(ctx.font).add(char);
    return fillText(text,...args);
  };
  engine.MazeCore.renderV1ProjectToCanvas(project,canvas,{scale:prepared.scale,pixelRatio:1,viewMode:prepared.mode});
  checkGlyphs(module,groups);
  return {canvas,glyphsChecked:[...groups.values()].reduce((n,chars)=>n+chars.size,0)};
}
async function run(options) {
  if (Number(process.versions.node.split('.')[0]) < 20) throw new Error('Node.js 20 or later is required');
  const backend = loadCanvas(options['--canvas-module'] || process.env.MAZE_CANVAS_MODULE_PATH);
  const fontFile = options['--font-file'];
  registerFont(backend.module,fontFile);
  const info = {backend:'native-canvas',canvasModule:backend.source,fontFile:fontFile ? fs.realpathSync(fontFile) : null,browserUsed:false};
  if (options.check) {
    checkGlyphs(backend.module,new Map([[`700 40px ${fontFile ? '"SentenceMazeOutput"' : '"Noto Sans CJK JP", "Noto Sans JP", "Yu Gothic", Meiryo, sans-serif'}`,new Set('文章迷路あいう月。')]]));
    return {ok:true,pngAvailable:true,scope:'environment-only',...info};
  }
  if (!options['--html'] || !options['--output-dir']) throw new Error('--html and --output-dir are required');
  const html = fs.realpathSync(options['--html']), out = path.resolve(options['--output-dir']);
  fs.mkdirSync(out,{recursive:true});
  const resolved = fs.realpathSync(out), relative = path.relative(SKILL,resolved);
  if (!relative || (!relative.startsWith('..'+path.sep) && relative !== '..' && !path.isAbsolute(relative))) throw new Error('Write outputs outside the distributed skill directory');
  for (const name of ['maze.png','maze.maze-project.json','maze.textmaze']) {
    if (fs.existsSync(path.join(out,name))) throw new Error('Output already exists: ' + name);
  }
  const match = fs.readFileSync(html,'utf8').match(/<script id="maze-payload" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match) throw new Error('Missing maze JSON payload in HTML');
  const payload = JSON.parse(match[1]);
  const cell = payload.options?.cellSize ?? payload.project?.presentation?.cellSize ?? 32;
  const engine = loadEngine(cell);
  let prepared;
  try { prepared = await engine.MazeRender.prepare(payload); }
  catch (error) {
    if (!error.validationErrors) throw error;
    return {ok:false,status:'rejected',validated:false,html,...info,validation:{ok:false,errors:Array.from(error.validationErrors),warnings:[]}};
  }
  const {canvas,glyphsChecked} = draw(backend.module,engine,prepared,fontFile);
  const png = canvas.toBuffer('image/png');
  const project = engine.MazeCore.getProjectV1(), textmaze = engine.MazeCore.createTextMazeDataFromProject(prepared.project);
  fs.writeFileSync(path.join(out,'maze.png'),png,{flag:'wx'});
  for (const [name,data] of [['maze.maze-project.json',project],['maze.textmaze',textmaze]]) fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'wx'});
  return {ok:true,status:'rendered',validated:true,html,png:path.join(out,'maze.png'),project:path.join(out,'maze.maze-project.json'),textmaze:path.join(out,'maze.textmaze'),
    width:canvas.width,height:canvas.height,validation:prepared.validation,glyphsChecked,...info};
}
async function main() {
  const args = process.argv.slice(2), options = {};
  for (let i=0;i<args.length;i++) {
    if (args[i] === '--check-env') options.check = true;
    else if (['--html','--output-dir','--canvas-module','--font-file'].includes(args[i]) && args[i+1]) options[args[i]] = args[++i];
    else throw new Error('Unknown or incomplete argument: ' + args[i]);
  }
  return run(options);
}
if (require.main === module) main().then(report=>{
  process.exitCode = report.status === 'rejected' ? 1 : 0;
  process.stdout.write(JSON.stringify(report,null,2)+'\n');
}).catch(error=>{
  process.exitCode = 2;
  process.stdout.write(JSON.stringify({ok:false,status:'incomplete',validated:false,backend:'native-canvas',browserUsed:false,error:error.message,
    hint:'Use an installed native Canvas module and Japanese font, or keep maze.html for later browser use. No browser is launched automatically.'},null,2)+'\n');
});
module.exports = {run,loadEngine,checkGlyphs};
