/* Optional Node/Playwright bridge. All drawing and validation run inside the bundled HTML. */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

async function main() {
  const args = process.argv.slice(2), options = {};
  for (let i=0;i<args.length;i++) {
    const key=args[i];
    if (key==='--check-env') options.check=true;
    else if (['--html','--output-dir','--playwright-module'].includes(key) && args[i+1]) options[key]=args[++i];
    else throw new Error('Unknown or incomplete argument: '+key);
  }
  const playwright = require(options['--playwright-module'] || process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
  const browser = await playwright.chromium.launch({headless:true});
  try {
    if (options.check) return {ok:true,pngAvailable:true,browserVersion:browser.version(),scope:'environment-only'};
    if (!options['--html'] || !options['--output-dir']) throw new Error('--html and --output-dir are required');
    const html=path.resolve(options['--html']), out=path.resolve(options['--output-dir']);
    for (const name of ['maze.png','maze.maze-project.json','maze.textmaze']) {
      if (fs.existsSync(path.join(out,name))) throw new Error('Output already exists: '+name);
    }
    const page=await browser.newPage({deviceScaleFactor:1});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    // No network is needed; the preview contains its code and data.
    await page.route(/^https?:/,route=>route.abort());
    await page.goto(pathToFileURL(html).href,{waitUntil:'load'});
    const validation=await page.evaluate(()=>globalThis.MazePreview.ready);
    if (!validation.ok) {process.exitCode=1; return {ok:false,status:'rejected',validated:false,html,validation};}
    if (errors.length) throw new Error(errors.join('; '));
    const rendered=await page.evaluate(async()=>({png:await MazePreview.pngData(),...MazePreview.outputs()}));
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,'maze.png'),Buffer.from(rendered.png.data.split(',')[1],'base64'),{flag:'wx'});
    for (const [name,data] of [['maze.maze-project.json',rendered.project],['maze.textmaze',rendered.textmaze]]) {
      fs.writeFileSync(path.join(out,name),JSON.stringify(data,null,2)+'\n',{encoding:'utf8',flag:'wx'});
    }
    return {ok:true,status:'rendered',validated:true,html,png:path.join(out,'maze.png'),
      project:path.join(out,'maze.maze-project.json'),textmaze:path.join(out,'maze.textmaze'),
      width:rendered.png.width,height:rendered.png.height,browserVersion:browser.version(),validation};
  } finally {await browser.close();}
}

main().then(report=>process.stdout.write(JSON.stringify(report,null,2)+'\n')).catch(error=>{
  process.exitCode=2;
  process.stdout.write(JSON.stringify({ok:false,status:'incomplete',validated:false,error:error.message,
    hint:'Use the installed Playwright and Chromium, or open maze.html in a browser to validate and save PNG.'},null,2)+'\n');
});
