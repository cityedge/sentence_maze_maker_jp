// PLAYWRIGHT_MODULE_PATHで既存Playwrightのパッケージパスを指定可能。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const app = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(app, 'output/title-tab-regression'));
fs.mkdirSync(out, { recursive: true });
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));
const request = read('samples/ai-exchange/sample-maze-ai-request.json');
const result = read('samples/ai-exchange/sample-maze-ai-result.json');
const report = { checks: [], errors: [], consoleErrors: [], browserPlugin: 'Browser plugin not available', viewport: '1440x1000' };
function check(name, run) { run(); report.checks.push(name); }
async function reveal(page, selector) {
  await page.locator(selector).evaluate(e => { for (let p = e.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; });
}
async function applyResult(page, value) {
  await reveal(page, '#aiResultPaste');
  await page.locator('#aiResultPaste').fill(JSON.stringify(value));
  await page.locator('#applyAiResultBtn').click();
}
async function save(page, selector, file) {
  await reveal(page, selector);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
  await download.saveAs(path.join(out, file));
  return download.suggestedFilename();
}
const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') return res.writeHead(204).end();
  const relative = decodeURIComponent(req.url.split('?')[0]);
  const file = path.resolve(app, '.' + (relative.endsWith('/') ? relative + 'index.html' : relative));
  if (!file.startsWith(app + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.setHeader('Content-Type', file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/json');
  fs.createReadStream(file).pipe(res);
});
let browser;
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  report.origin = origin;
  browser = await chromium.launch({ headless: true });
  report.browser = browser.version();
  for (const protocol of ['http', 'file']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
    context.on('page', page => {
      page.on('pageerror', e => report.errors.push(e.message));
      page.on('console', e => { if (e.type() === 'error') report.consoleErrors.push(e.text()); });
      page.on('dialog', d => d.dismiss());
    });
    const maker = await context.newPage();
    await maker.goto(protocol === 'http' ? origin : pathToFileURL(path.join(app, 'index.html')).href);
    check(`${protocol}: maker identity`, () => assert.match(maker.url(), protocol === 'http' ? /^http:/ : /^file:/));
    assert.equal(await maker.title(), '文章迷路スタジオ v2.0.0');
    assert.equal(await maker.locator('#generateBtn').isVisible(), true);
    await maker.locator('#projectFileInput').setInputFiles(path.join(app, 'samples/sample-maze-project.json'));
    await maker.waitForFunction(() => !!MazeCore.state.projectV1);
    const original = await maker.evaluate(() => MazeCore.getProjectV1());
    for (const title of ['\t森の物語', '森\t物語', '森の物語\t', '森\t\t物語']) {
      await applyResult(maker, { ...result, title });
      const state = await maker.evaluate(() => ({ result: MazeCore.state.aiReport, project: MazeCore.getProjectV1(), valid: MazeCore.validateV1Project(MazeCore.state.projectV1).ok }));
      check(`${protocol}: reject ${JSON.stringify(title)} without changing project`, () => {
        assert.equal(state.result.ok, false);
        assert.ok(state.result.errors.includes('title:tab'));
        assert.deepEqual(state.project, original);
        assert.equal(state.valid, true);
      });
      assert.equal(await maker.locator('#downloadProjectBtn').isEnabled(), true);
      assert.equal(await maker.locator('#downloadPngBtn').isEnabled(), true);
      assert.equal(await maker.getByText('結果JSONを読み込めませんでした。 タイトルにタブがあります', { exact: true }).isVisible(), true);
    }
    await maker.screenshot({ path: path.join(out, `${protocol}-rejected.png`) });
    await save(maker, '#downloadProjectBtn', `${protocol}-preserved.maze-project.json`);
    check(`${protocol}: preserved work remains saveable`, () => assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, `${protocol}-preserved.maze-project.json`), 'utf8')).content, original.content));

    const editor = await context.newPage();
    await editor.goto(protocol === 'http' ? origin + '/editor/' : pathToFileURL(path.join(app, 'editor/index.html')).href);
    assert.equal(await editor.title(), '文章迷路エディター v2.0.0');
    await editor.locator('#requestFile').setInputFiles(path.join(app, 'samples/ai-exchange/sample-maze-ai-request.json'));
    await editor.waitForFunction(() => !!MazeEditor.getRequest());
    const invalid = { ...result, title: '森\t\t物語' };
    await editor.locator('#resultFile').setInputFiles({ name: 'tab-result.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(invalid)) });
    await editor.waitForFunction(() => MazeEditor.getResult().title.includes('\t'));
    const current = await editor.evaluate(() => ({ value: MazeEditor.getResult(), report: MazeEditor.validate() }));
    check(`${protocol}: editor marks tab title as invalid and keeps it editable`, () => {
      assert.deepEqual(current.value, invalid);
      assert.equal(current.report.valid, false);
      assert.ok(current.report.byTarget.title.errors.some(e => e.includes('タブ')));
    });
    assert.equal(await editor.locator('#makerBadge').textContent(), 'メーカー取込不可');
    const draftName = await save(editor, '#saveCurrentBtn', `${protocol}-tab.draft.json`);
    check(`${protocol}: invalid title can be saved as draft`, () => {
      assert.match(draftName, /\.maze-ai-result\.draft\.json$/);
      assert.equal(JSON.parse(fs.readFileSync(path.join(out, `${protocol}-tab.draft.json`), 'utf8')).title, invalid.title);
    });
    for (const fill of ['■', '仮']) {
      await reveal(editor, '#previewFillChar');
      await editor.locator('#previewFillChar').fill(fill);
      const preview = await editor.evaluate(() => MazeEditor.createPreviewResult());
      check(`${protocol}: non-destructive preview with ${fill}`, () => {
        assert.equal(preview.result.title, `森${fill}${fill}物語`);
        assert.equal(preview.report.validation.valid, true);
        assert.ok(preview.report.details.some(e => e.target === 'title' && e.message.includes('タブ')));
      });
      assert.deepEqual(await editor.evaluate(() => MazeEditor.getResult()), invalid);
      await applyResult(maker, preview.result);
      assert.equal(await maker.evaluate(() => MazeCore.state.aiReport.ok && MazeCore.validateV1Project(MazeCore.state.projectV1).ok), true);
    }
    await editor.screenshot({ path: path.join(out, `${protocol}-editor-preview.png`) });
    await applyResult(maker, result);
    const accepted = await maker.evaluate(() => MazeCore.state.aiReport.ok);
    check(`${protocol}: normal title accepted after invalid/preview results`, () => assert.equal(accepted, true));
    await save(maker, '#downloadProjectBtn', `${protocol}-normal.maze-project.json`);
    await maker.locator('#projectFileInput').setInputFiles(path.join(out, `${protocol}-normal.maze-project.json`));
    await maker.waitForFunction(() => MazeCore.validateV1Project(MazeCore.state.projectV1).ok);
    await save(maker, '#downloadTextMazeDataBtn', `${protocol}-normal.textmaze`);
    await maker.locator('#textMazeDataFileInput').setInputFiles(path.join(out, `${protocol}-normal.textmaze`));
    await maker.waitForFunction(() => MazeCore.state.projectV1.maze.generation.algorithmId === 'textmaze-import');
    await save(maker, '#downloadPngBtn', `${protocol}-normal.png`);
    const png = fs.readFileSync(path.join(out, `${protocol}-normal.png`));
    check(`${protocol}: project/textmaze roundtrip and PNG`, () => {
      assert.equal(png.subarray(1, 4).toString(), 'PNG');
      assert.ok(png.readUInt32BE(16) > 0 && png.readUInt32BE(20) > 0);
    });
    await context.close();
  }
  check('no page/console errors', () => {
    assert.deepEqual(report.errors, []);
    assert.deepEqual(report.consoleErrors, []);
  });
  report.ok = true;
  console.log(`PASS ${report.checks.length} checks (${report.browser}; HTTP + file)`);
})().catch(e => { report.ok = false; report.failure = e.stack; process.exitCode = 1; console.error(e); }).finally(async () => {
  fs.writeFileSync(path.join(out, 'title-tab-regression.json'), JSON.stringify(report, null, 2));
  if (browser) await browser.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
});
