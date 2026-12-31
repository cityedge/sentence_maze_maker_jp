/* Canvas and validation are provided by the unchanged maker engine. */
(() => {
  'use strict';
  const core = globalThis.MazeCore;
  const payload = JSON.parse(document.getElementById('maze-payload').textContent);
  const el = id => document.getElementById(id);
  const clone = x => JSON.parse(JSON.stringify(x));
  const words = {
    ja: {heading:'文章迷路プレビュー',language:'言語',intro:'迷路に埋め込んだ文章を確認し、画像の保存・印刷や完成データの保存ができます。',view:'表示',puzzle:'問題',answer:'答え（経路色分け）',structure:'構造',labels:'区間ID',cell:'マスの大きさ',resolution:'PNG倍率',png:'PNGを保存',print:'印刷',project:'プロジェクト',textmaze:'.textmaze',valid:'検証合格 · 描画済み',invalid:'描画できません',warnings:'警告',saveError:'保存できません',printError:'印刷できません',dimensions:'画像サイズ'},
    en: {heading:'Sentence Maze Preview',language:'Language',intro:'Review your maze, save or print the image, and save completed data.',view:'View',puzzle:'Puzzle',answer:'Answer (route colors)',structure:'Structure',labels:'Segment IDs',cell:'Cell size',resolution:'PNG scale',png:'Save PNG',print:'Print',project:'Project',textmaze:'.textmaze',valid:'Validated · Rendered',invalid:'Cannot render',warnings:'Warnings',saveError:'Cannot save',printError:'Cannot print',dimensions:'Image size'}
  };
  let report = {ok:false,errors:[],warnings:[]};
  let failure = null;
  const t = key => words[el('language').value][key];
  function updateLanguage() {
    document.documentElement.lang = el('language').value;
    document.querySelectorAll('[data-i18n]').forEach(node => { node.textContent = t(node.dataset.i18n); });
    if (report.ok) el('workTitle').textContent = core.state.projectV1.content.title;
    showStatus();
  }
  function showStatus() {
    el('status').className = report.ok && !failure ? '' : 'error';
    el('status').textContent = failure ? `${t('saveError')}: ${failure}` : report.ok
      ? t('valid') + (report.warnings.length ? `\n${t('warnings')}: ${report.warnings.join(', ')}` : '')
      : `${t('invalid')}: ${report.errors.join(', ')}`;
  }
  function measure(scale) {
    return globalThis.MazeRender.measure(core.state.projectV1, Number(el('zoom').value), scale);
  }
  function render(canvas, scale) {
    measure(scale); // Check before allocating the Canvas backing store.
    core.renderV1ProjectToCanvas(clone(core.state.projectV1), canvas, {scale,pixelRatio:1,viewMode:el('viewMode').value});
  }
  function redraw() {
    if (!report.ok) return;
    failure = null;
    try {
      render(el('mazeCanvas'), 1);
      const size = measure(Number(el('scale').value));
      el('zoomValue').textContent = el('zoom').value;
      el('details').textContent = `${t('dimensions')}: ${size.width} × ${size.height} px · ${core.state.projectV1.projectId}`;
    } catch (e) { failure = e.message; }
    showStatus();
  }
  async function pngData() {
    if (!report.ok) throw new Error('validation:not-passed');
    await document.fonts.ready;
    const canvas = document.createElement('canvas');
    render(canvas, Number(el('scale').value));
    const data = canvas.toDataURL('image/png');
    if (!data.startsWith('data:image/png;base64,')) throw new Error('png:encoding-failed');
    return {data,width:canvas.width,height:canvas.height};
  }
  function preparePrint() {
    el('printCanvas').hidden = true;
    el('printError').hidden = true;
    try {
      if (!report.ok) throw new Error(report.errors.join(', ') || 'validation:not-passed');
      // Redraw at export resolution; keep the screen Canvas and canonical data unchanged.
      render(el('printCanvas'), Number(el('scale').value));
      el('printCanvas').setAttribute('aria-label',core.state.projectV1.content.title);
      el('printCanvas').hidden = false;
      return true;
    } catch (e) {
      el('printError').textContent = `${t('printError')}: ${e.message}`;
      el('printError').hidden = false;
      return false;
    }
  }
  function outputs() {
    if (!report.ok) throw new Error('validation:not-passed');
    return {project:core.getProjectV1(),textmaze:core.createTextMazeDataFromProject(core.state.projectV1)};
  }
  function download(blob, filename) {
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href=url; a.download=filename; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function prepare() {
    try {
      const prepared = await globalThis.MazeRender.prepare(payload);
      const project = prepared.project;
      report = prepared.validation;
      el('viewMode').value = prepared.mode;
      el('zoom').value = prepared.cell;
      el('scale').value = prepared.scale;
      await document.fonts.ready;
      render(el('mazeCanvas'), 1);
      el('mazeCanvas').hidden = false;
      el('mazeCanvas').setAttribute('aria-label',project.content.title);
      document.title = project.content.title + ' · Sentence Maze';
      ['png','print','project','textmaze'].forEach(id=>{el(id).disabled=false;});
      updateLanguage(); redraw();
    } catch (e) {
      report = {ok:false,errors:e.validationErrors || [e.message],warnings:[]};
      el('mazeCanvas').hidden = true;
      showStatus();
    }
    return clone(report);
  }
  el('language').addEventListener('change',()=>{updateLanguage();redraw();});
  ['viewMode','zoom','scale'].forEach(id=>el(id).addEventListener('input',redraw));
  // Also supports the browser menu / Ctrl+P without opening another tab.
  window.addEventListener('beforeprint',preparePrint);
  el('print').addEventListener('click',async()=>{
    if (!report.ok) return;
    await document.fonts.ready;
    if (preparePrint()) window.print();
    else { failure=el('printError').textContent; showStatus(); }
  });
  el('png').addEventListener('click',async()=>{
    try {
      const png = await pngData();
      const bytes = Uint8Array.from(atob(png.data.split(',')[1]),c=>c.charCodeAt(0));
      download(new Blob([bytes],{type:'image/png'}),'maze.png');
    } catch(e) {failure=e.message;showStatus();}
  });
  ['project','textmaze'].forEach(id=>el(id).addEventListener('click',()=>{
    try { const data=outputs()[id]; download(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}),id==='project'?'maze.maze-project.json':'maze.textmaze'); }
    catch(e) {failure=e.message;showStatus();}
  }));
  globalThis.MazePreview = {ready:prepare(),pngData,outputs,getReport:()=>clone(report)};
})();
