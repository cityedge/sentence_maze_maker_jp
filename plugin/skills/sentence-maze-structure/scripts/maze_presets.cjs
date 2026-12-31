'use strict';
const DEFAULTS = Object.freeze({standard: 'compactSquare', 'simple-auto': 'simplePortrait'});
function presetsFor(core) { return {...core.MAZE_PRESETS}; }
function resolveStart(core, mode = 'standard', preset, size) {
  if (!Object.hasOwn(DEFAULTS, mode)) throw new Error('mode:unknown:' + mode);
  const presets = presetsFor(core);
  if (size !== undefined) {
    const match = /^(\d+)[x×](\d+)$/.exec(size);
    if (!match) throw new Error('size:format: use WIDTHxHEIGHT');
    const found = Object.keys(presets).find(id => presets[id].width === Number(match[1]) && presets[id].height === Number(match[2]));
    if (!found) throw new Error('size:unsupported: choose one of the seven presets');
    if (preset !== undefined && preset !== found) throw new Error('size:preset-mismatch');
    preset = found;
  }
  preset ??= DEFAULTS[mode];
  if (!Object.hasOwn(presets, preset)) throw new Error('preset:unknown:' + preset);
  return {mode, preset, config: {...presets[preset]}};
}
module.exports = {presetsFor, resolveStart};
