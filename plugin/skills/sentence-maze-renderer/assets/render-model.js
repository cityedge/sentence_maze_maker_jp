/* Shared by the HTML preview and the browser-free Canvas exporter.
   Validation and drawing rules remain in the unchanged maker engine. */
(() => {
  'use strict';
  const core = globalThis.MazeCore;
  const clone = value => JSON.parse(JSON.stringify(value));
  function invalid(errors) { const error = new Error(errors.join(', ')); error.validationErrors = errors; throw error; }
  function checked(report) { if (!report.ok) invalid(report.errors); }
  function measure(project, cell, scale) {
    const r = core.renderSettingsFromV1(clone(project));
    const grid = {width:project.maze.grid?.width ?? project.maze.generation.parameters.gridWidth,
      height:project.maze.grid?.height ?? project.maze.generation.parameters.gridHeight};
    if (!Number.isFinite(cell) || cell < 8 || cell > 80 || ![1,2].includes(scale)) invalid(['render:size-options']);
    const margin = Math.max(34*scale, Math.round(cell*scale*1.22), r.showTitle ? Math.round(r.titleFontSize*1.22*scale) : 0,
      r.showAuthor && project.attribution.author.trim() ? Math.round(r.authorFontSize*1.35*scale) : 0);
    const width = Math.round(grid.width*cell*scale + 2*margin), height = Math.round(grid.height*cell*scale + 2*margin);
    if (![width,height].every(x => Number.isFinite(x) && x > 0 && x <= 16384) || width*height > 40000000) invalid(['render:image-too-large']);
    return {width,height};
  }
  async function prepare(payload) {
    const project = clone(payload.project);
    checked(core.validateV1Project(project));
    if (payload.result || payload.request) {
      const stamp = project.aiState.lastRequest;
      if (!stamp?.requestId) invalid(['request:missing-export-project-after-request']);
      const contract = {creativeRequest:project.creativeRequest,writingRules:project.writingRules,slots:core.v1SlotInfo(project)};
      const hash = 'sha256:' + await core.sha256Hex(core.stableStringify(contract));
      if (hash !== stamp.contractHash) invalid(['project:stale-contractHash']);
      if (payload.request) {
        const req = payload.request;
        if (req.documentType !== 'maze-ai-request' || req.formatVersion !== project.formatVersion || req.projectId !== project.projectId || req.mazeRevision !== project.maze.revision || req.requestId !== stamp.requestId || req.contractHash !== hash || core.stableStringify(req.contract) !== core.stableStringify(contract)) invalid(['request:project-mismatch']);
      }
    }
    core.state.projectV1 = project;
    core.state.aiReport = null;
    if (payload.result) { checked(core.validateAiResult(payload.result)); core.integrateAiResult(payload.result); }
    else if (!project.content) invalid(['content:missing-result']);
    checked(core.validateV1Project(project));
    if (typeof project.content.title !== 'string' || /[\r\n\t]/.test(project.content.title)) invalid(['title:control']);
    const mode = payload.options.mode;
    if (!['text','answer','structure','labels'].includes(mode)) invalid(['render:mode']);
    const cell = payload.options.cellSize ?? project.presentation.cellSize ?? 32;
    const scale = payload.options.scale ?? project.presentation.export?.scale ?? 2;
    const size = measure(project, cell, scale);
    return {project,mode,cell,scale,...size,
      validation:{ok:true,errors:[],warnings:core.state.aiReport?.warnings || core.validateV1Project(project).warnings}};
  }
  globalThis.MazeRender = {prepare,measure};
})();
