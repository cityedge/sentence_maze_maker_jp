/* Run with the repository Python and an existing Playwright installation.
   Browser plugin not available: regular Playwright exercises local file:// previews.
   Flow: exported project + result -> validation -> filled Canvas -> view controls -> PNG/data downloads. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {pathToFileURL}=require('node:url');
const ROOT=path.resolve(__dirname,'..'),SOURCE=path.join(ROOT,'plugin'),APP=ROOT;
const SKILL=path.resolve(process.env.MAZE_RENDERER_SKILL || path.join(SOURCE,'skills/sentence-maze-renderer'));
const PYTHON=process.env.MAZE_TEST_PYTHON || path.join(ROOT,'.venv/Scripts/python.exe');
const playwright=require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const stamp=Date.now().toString(36);
const WORK=path.join(ROOT,'tests/tmp/sentence-maze-renderer','browser-'+stamp);
const OUTPUT=path.join(ROOT,'output/sentence-maze-renderer','qa-'+stamp);
fs.mkdirSync(WORK,{recursive:true});fs.mkdirSync(OUTPUT,{recursive:true});
const read=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''));
const clone=x=>JSON.parse(JSON.stringify(x));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const stable=x=>x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(stable).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}';
const sample={project:read(path.join(APP,'samples/sample-maze-project.json')),result:read(path.join(APP,'samples/ai-exchange/sample-maze-ai-result.json')),request:read(path.join(APP,'samples/ai-exchange/sample-maze-ai-request.json'))};
const inputsBefore=stable(sample),checks=[];
const record=(label,detail={})=>checks.push({label,ok:true,...detail});
function build(label,mutate=()=>{},options={}) {
  const data=clone(sample);
  if (!options.completed) data.project.content=null;
  mutate(data);
  const dir=path.join(WORK,label),out=path.join(dir,'output');
  fs.mkdirSync(dir,{recursive:true});
  const args=['-B',path.join(SKILL,'scripts/render_maze.py'),'--output-dir',out,'--html-only'];
  for(const key of ['project','result','request']) {
    if ((options.completed&&key==='result') || (options.withoutRequest&&key==='request')) continue;
    const target=path.join(dir,key+'.json');
    fs.writeFileSync(target,JSON.stringify(data[key]),'utf8');args.push('--'+key,target);
  }
  const report=JSON.parse(execFileSync(PYTHON,args,{encoding:'utf8'}));
  assert.equal(report.status,'awaiting-browser');
  return {html:path.join(out,'maze.html'),data,out};
}
async function main() {
  const browser=await playwright.chromium.launch({headless:true});
  const errors=[],network=[];
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900},deviceScaleFactor:1});
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(['error','warning'].includes(msg.type()))errors.push(msg.text());});
    await page.route(/^https?:/,route=>{network.push(route.request().url());route.abort();});
    async function load(fixture) {
      await page.goto(pathToFileURL(fixture.html).href,{waitUntil:'load'});
      return page.evaluate(()=>MazePreview.ready);
    }
    const valid=build('valid');
    const report=await load(valid);
    assert.equal(report.ok,true,JSON.stringify(report));
    assert.match(await page.title(),/森の扉と金の葉/);
    assert.equal(page.url(),pathToFileURL(valid.html).href);
    assert.match(await page.locator('body').innerText(),/検証合格/);
    assert.equal(await page.locator('#mazeCanvas').isVisible(),true);
    const outputs=await page.evaluate(()=>MazePreview.outputs());
    for(const key of ['maze','creativeRequest','writingRules','attribution','projectId']) assert.deepEqual(outputs.project[key],sample.project[key],key);
    assert.deepEqual(outputs.project.content.textBySegment,sample.result.textBySegment);
    assert.deepEqual(outputs.project.content.decorationTextById,sample.result.decorationTextById);
    assert.equal(outputs.project.content.title,sample.result.title);
    record('identity/nonblank/validation/geometry and content preservation');
    const initialPng=await page.evaluate(()=>MazePreview.pngData());
    assert.equal(initialPng.width,1564);assert.equal(initialPng.height,860);
    fs.writeFileSync(path.join(OUTPUT,'maze.png'),Buffer.from(initialPng.data.split(',')[1],'base64'));
    await page.screenshot({path:path.join(OUTPUT,'desktop.png'),fullPage:true});
    assert.equal(await page.locator('#print').innerText(),'印刷');
    assert.equal(await page.locator('#printStage').isVisible(),false);
    await page.evaluate(()=>{globalThis.printCalls=0;window.print=()=>{globalThis.printCalls++;window.dispatchEvent(new Event('beforeprint'));};});

    // Compare PNG bytes to the actual unchanged maker page in the same browser/fonts.
    const maker=await browser.newPage();
    await maker.goto(pathToFileURL(path.join(APP,'index.html')).href,{waitUntil:'load'});
    for(const mode of ['text','answer','structure','labels']) {
      await page.locator('#viewMode').selectOption(mode);
      const actual=await page.evaluate(()=>MazePreview.pngData());
      const expected=await maker.evaluate(({project,mode})=>{
        document.getElementById('zoom').value=32;
        const canvas=document.createElement('canvas');
        MazeCore.renderV1ProjectToCanvas(project,canvas,{scale:2,pixelRatio:1,viewMode:mode});
        return canvas.toDataURL('image/png');
      },{project:outputs.project,mode});
      assert.equal(sha(actual.data),sha(expected),mode+' pixel parity');
      if(mode==='answer') assert.notEqual(sha(actual.data),sha(initialPng.data));
      record('original maker PNG parity: '+mode);
      const beforePrint=await page.evaluate(()=>({screen:document.getElementById('mazeCanvas').toDataURL(),project:MazePreview.outputs().project}));
      await page.locator('#print').click();
      await page.waitForFunction(()=>globalThis.printCalls>0);
      const print=await page.evaluate(()=>({calls:globalThis.printCalls,canvas:document.getElementById('printCanvas').toDataURL(),
        screen:document.getElementById('mazeCanvas').toDataURL(),project:MazePreview.outputs().project}));
      assert.equal(print.calls,1);assert.equal(sha(print.canvas),sha(actual.data),mode+' print uses current mode and export resolution');
      assert.equal(print.screen,beforePrint.screen);assert.deepEqual(print.project,beforePrint.project);
      await page.evaluate(()=>{globalThis.printCalls=0;});
      record('print button/current mode/no data mutation: '+mode);
    }
    await maker.close();
    await page.locator('#language').selectOption('en');
    assert.equal(await page.locator('#png').innerText(),'Save PNG');
    assert.equal(await page.locator('#print').innerText(),'Print');
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await page.locator('#zoom').fill('48');
    await page.locator('#zoom').dispatchEvent('input');
    await page.locator('#scale').selectOption('1');
    const changed=await page.evaluate(()=>MazePreview.pngData());
    assert.notEqual(changed.width,initialPng.width);
    assert.equal(await page.locator('#zoomValue').innerText(),'48');
    for(const id of ['png','project','textmaze']) {
      const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#'+id).click()]);
      const target=path.join(OUTPUT,download.suggestedFilename());
      if(id==='png') await download.saveAs(path.join(OUTPUT,'downloaded.png'));
      else {
        await download.saveAs(target);
        const content=read(target);
        assert.equal(content.documentType,id==='project'?'maze-project':'text-maze-data');
      }
    }
    assert.equal(sha(fs.readFileSync(path.join(OUTPUT,'downloaded.png'))),sha(Buffer.from(changed.data.split(',')[1],'base64')));
    record('English, cell size, PNG scale and all three downloads');
    await page.setViewportSize({width:390,height:844});
    await page.locator('#viewMode').selectOption('text');
    await page.screenshot({path:path.join(OUTPUT,'mobile.png'),fullPage:true});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    for(const id of ['png','print','project','textmaze','language','viewMode']) assert.equal(await page.locator('#'+id).isVisible(),true);
    record('mobile layout without page overflow');

    // Browser-menu printing also refreshes the image after changing size and mode.
    await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
    const currentPng=await page.evaluate(()=>MazePreview.pngData());
    assert.equal(await page.locator('#printCanvas').evaluate(c=>c.toDataURL()),currentPng.data);
    await page.emulateMedia({media:'print'});
    assert.equal(await page.locator('main').isVisible(),false);
    assert.equal(await page.locator('#printCanvas').isVisible(),true);
    assert.equal(await page.locator('#print').isVisible(),false);
    await page.screenshot({path:path.join(OUTPUT,'print-layout.png'),fullPage:true});
    for(const landscape of [false,true]) {
      const pdf=await page.pdf({format:'A4',landscape,printBackground:true,margin:{top:'10mm',bottom:'10mm',left:'10mm',right:'10mm'}});
      assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1,'print fits one A4 page');
      fs.writeFileSync(path.join(OUTPUT,landscape?'print-landscape.pdf':'print-portrait.pdf'),pdf);
    }
    await page.emulateMedia({media:'screen'});
    assert.equal(await page.locator('main').isVisible(),true);
    assert.equal(await page.locator('#printStage').isVisible(),false);
    record('browser-menu print, maze-only print CSS, one-page A4 portrait/landscape, return to screen');

    const badCases=[
      ['project-id',d=>d.result.projectId+='other','projectId'],
      ['revision',d=>d.result.mazeRevision++,'mazeRevision'],
      ['request-id',d=>d.result.requestId+='other','requestId'],
      ['result-hash',d=>d.result.contractHash='sha256:'+'0'.repeat(64),'contractHash'],
      ['no-stamp',d=>d.project.aiState.lastRequest=null,'request:missing'],
      ['stale-project',d=>d.project.creativeRequest.requestText+='追加','stale-contractHash'],
      ['other-request',d=>d.request.contract.creativeRequest.requestText+='別','request:project-mismatch'],
      ['overlap',d=>d.project.maze.layout.segmentCells.M01[1]=d.project.maze.layout.segmentCells.M01[0],'overlap'],
      ['length',d=>d.result.textBySegment.M01+='余','length'],
      ['body-space',d=>d.result.textBySegment.M01=' '+d.result.textBySegment.M01.slice(1),'space'],
      ['emoji',d=>d.result.textBySegment.M01='😀'+d.result.textBySegment.M01.slice(1),'emoji'],
      ['extra-segment',d=>d.result.textBySegment.M99='余','extra'],
      ['missing-kanji',d=>delete d.result.decorationTextById.K01,'decoration-missing'],
      ['bad-kanji',d=>d.result.decorationTextById.K01='あ','single-kanji'],
      ['unknown-field',d=>d.result.ideaBrief='追加','extra-field'],
      ['size-limit',d=>d.project.presentation.title.fontSize=999999,'image-too-large']
    ];
    for(const [i,title] of ['\t森の物語','森\t物語','森の物語\t','森\t\t物語','\t\t'].entries()) badCases.push(['title-tab-'+i,d=>d.result.title=title,'title:tab']);
    for(const char of ['\u00a0','©','\ufe0e']) badCases.push(['held-unicode-'+char.codePointAt(0),d=>d.result.textBySegment.M01=char+d.result.textBySegment.M01.slice(1),null]);
    badCases.push(['held-kanji',d=>d.result.decorationTextById.K01='﨑','single-kanji']);
    for(const [label,mutate,expected] of badCases) {
      const fixture=build(label,mutate),check=await load(fixture);
      assert.equal(check.ok,false,label);
      if(expected) assert.ok(check.errors.some(e=>e.includes(expected)),label+': '+JSON.stringify(check));
      assert.equal(await page.locator('#png').isDisabled(),true,label);
      assert.equal(await page.locator('#print').isDisabled(),true,label);
      assert.equal(await page.locator('#mazeCanvas').isVisible(),false,label);
      await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
      assert.equal(await page.locator('#printCanvas').evaluate(c=>c.hidden),true,label);
      record('reject '+label);
    }
    // Punctuation remains a warning; retained JS kanji behavior remains accepted.
    const warnings=build('warnings',d=>{
      d.result.textBySegment.W01=d.result.textBySegment.W01.slice(0,-1)+'。';
      d.result.textBySegment.M04=d.result.textBySegment.M04.slice(0,-1)+'森';
      d.result.decorationTextById.K01='々';
    });
    const warnReport=await load(warnings);
    assert.equal(warnReport.ok,true);assert.ok(warnReport.warnings.length>=2);
    record('punctuation warnings and JS kanji rules preserved');
    const nfd=build('nfd-contract',d=>{
      d.project.creativeRequest.requestText='か\u3099く';
      d.request.contract.creativeRequest=clone(d.project.creativeRequest);
      const hash='sha256:'+sha(stable(d.request.contract));
      d.project.aiState.lastRequest.contractHash=hash;d.request.contractHash=hash;d.result.contractHash=hash;
    });
    assert.equal((await load(nfd)).ok,true);
    record('JS contract hashing keeps NFD unchanged');
    const hostile=build('data-escaping',d=>{d.result.title='</script><script>x=1</script>';});
    assert.equal((await load(hostile)).ok,true);
    assert.equal(await page.evaluate(()=>globalThis.x),undefined);
    assert.equal(await page.locator('#workTitle').innerText(),hostile.data.result.title);
    record('HTML script delimiters remain title text');
    const completed=build('completed-project',()=>{},{completed:true,withoutRequest:true});
    assert.equal((await load(completed)).ok,true);
    record('completed project without result or request');
    const stamped=build('without-request',()=>{},{withoutRequest:true});
    assert.equal((await load(stamped)).ok,true);
    record('project stamp without request file');

    // Exercise the actual exporter for rejection as well as a successful filled project.
    const exporter=path.join(SKILL,'scripts/export_png.cjs');
    const exportArgs=['--html',valid.html,'--output-dir',valid.out];
    const exported=JSON.parse(execFileSync(process.execPath,[exporter,...exportArgs],{encoding:'utf8'}));
    assert.equal(exported.validated,true);assert.equal(exported.status,'rendered');
    assert.equal(sha(fs.readFileSync(exported.png)),sha(Buffer.from(initialPng.data.split(',')[1],'base64')));
    const rejected=build('export-reject',d=>{d.result.title='森\tの扉';});
    let rejection;
    try { execFileSync(process.execPath,[exporter,'--html',rejected.html,'--output-dir',rejected.out],{encoding:'utf8'});assert.fail('expected exit 1'); }
    catch(e) {assert.equal(e.status,1);rejection=JSON.parse(e.stdout);}
    assert.equal(rejection.status,'rejected');
    for(const name of ['maze.png','maze.maze-project.json','maze.textmaze']) assert.equal(fs.existsSync(path.join(rejected.out,name)),false);
    record('exporter success / rejection without final artifacts');
    assert.equal(stable(sample),inputsBefore);
    assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
    record('no page or console errors, no network requests, input fixtures unchanged');
    const result={ok:true,browser:browser.version(),browserPlugin:'not available',skill:SKILL,checks,output:OUTPUT};
    fs.writeFileSync(path.join(OUTPUT,'checks.json'),JSON.stringify(result,null,2)+'\n','utf8');
    console.log(JSON.stringify({ok:true,checks:checks.length,output:OUTPUT},null,2));
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
