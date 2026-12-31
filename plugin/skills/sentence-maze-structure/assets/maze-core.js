(() => {
'use strict';

const TEXT = Object.freeze({
  "copied": "AI依頼JSONをクリップボードへコピーしました。",
  "copyFailed": "クリップボードへのコピーに失敗しました。",
  "decorationMissing": "装飾文字未読込",
  "decorationSummary": "{count}個",
  "denseGenerationFailed": "高密度レイアウトを生成できませんでした。分岐数を減らすか、盤面・誤答文上限を大きくしてください。",
  "generatedAdjusted": "迷路を生成しました。プレイ経路使用率は {actual}%（目標 {target}%）、文字充填率は {text}%です。",
  "generating": "迷路構造を生成しています…",
  "imported": "プロジェクトJSONを読み込みました。",
  "initialMessage": "迷路プリセットを選択し、「迷路を作成」を押してください。",
  "invalidImport": "対応するv1またはv0.5.0プロジェクトJSONを読み込めませんでした。",
  "invalidSettings": "生成条件を確認してください。",
  "invalidText": "結果JSONを読み込めませんでした。",
  "kindFiller": "独立",
  "kindMain": "正解",
  "kindWrong": "誤答",
  "manualDecoration": "手動装飾",
  "noProject": "先に迷路を生成してください。",
  "presetCustomSummary": "迷路詳細設定の値を使用します。",
  "presetSummary": "{width}×{height}・正解約{main}文字・分岐{branches}・誤答{min}～{max}文字",
  "projectIdError": "プロジェクトIDは半角英数字、ピリオド、アンダースコア、ハイフンのみ使用できます。",
  "regionBlocked": "塗りつぶし",
  "residualSingleton": "1マス余剰",
  "residualSummary": "{regions}領域・{cells}マス",
  "roleBranch": "分岐",
  "roleDead": "行き止まり",
  "roleGoal": "ゴール",
  "roleIsolated": "独立終端",
  "routeSummary": "正答 {main}文字・誤答 {wrong}文字・独立 {filler}文字",
  "textCleared": "文章を解除しました。",
  "textImported": "結果JSONを検証し、文章を迷路へ配置しました。",
  "textReady": "文章読込済み",
  "validationNg": "不合格",
  "validationOk": "合格"
});
const DIRS = [[1,0],[-1,0],[0,1],[0,-1]];
const DEFAULT_RENDER = {
  cellSize:32,
  fontFamily:'"Noto Sans JP", system-ui, sans-serif',
  fontWeight:700,
  bodyFontSizePercent:62,
  showStartArrow:true,
  showGoalArrow:true,
  showTitle:true,
  openStartGoal:true,
  outerBgColor:'#cfe8ff',
  outerBgTransparent:false,
  innerBgColor:'#fff8e7',
  innerBgTransparent:false,
  wallColor:'#4b5563',
  textColor:'#111827',
  titleColor:'#1f2937',
  endpointColor:'#2563eb',
  gridColor:'#c4cbd4',
  mainFill:'#b9d8ff',
  wrongFill:'#ffd3aa',
  fillerFill:'#c8f0cf',
  blockedColor:'#737b86',
  blockedPrintColor:'#343a40',
  titleFontSize:30,
  titleAlign:'center',
  titleFontFamily:'"Noto Sans JP", system-ui, sans-serif',
  titleFontWeight:800,
  showAuthor:true,
  authorColor:'#4b5563',
  authorFontSize:16,
  authorAlign:'right',
  authorFontFamily:'"Noto Sans JP", system-ui, sans-serif',
  authorFontWeight:500
 };
const DESIGN_PRESET_STORAGE_KEY='textMaze.designPresets.v1';
const DESIGN_PRESET_FILE_FORMAT='1.0.0';
const DESIGN_PRESET_FILE_EXTENSION='.textmaze-designs';
const DESIGN_PRESET_FIELDS=Object.freeze([
  'outerBgColor','outerBgTransparent','innerBgColor','innerBgTransparent','wallColor','textColor','fontFamily','fontWeight','bodyFontSizePercent','endpointColor',
  'titleColor','titleFontSize','titleFontFamily','titleFontWeight','titleAlign','showTitle',
  'authorColor','authorFontSize','authorFontFamily','authorFontWeight','authorAlign','showAuthor'
]);
const SYSTEM_DESIGN_PRESETS=Object.freeze({
  standard:Object.freeze({name:'標準',description:'水色の外側、薄いクリーム色の迷路面、濃いグレーの壁を使う標準デザイン。',settings:Object.freeze({outerBgColor:'#CFE8FF',outerBgTransparent:false,innerBgColor:'#FFF8E7',innerBgTransparent:false,wallColor:'#4B5563',textColor:'#111827',fontFamily:'"Noto Sans JP", system-ui, sans-serif',fontWeight:700,bodyFontSizePercent:62,endpointColor:'#2563EB',titleColor:'#1F2937',titleFontSize:30,titleFontFamily:'"Noto Sans JP", system-ui, sans-serif',titleFontWeight:800,titleAlign:'center',showTitle:true,authorColor:'#4B5563',authorFontSize:16,authorFontFamily:'"Noto Sans JP", system-ui, sans-serif',authorFontWeight:500,authorAlign:'right',showAuthor:true})}),
  kawaii:Object.freeze({name:'パステルKawaii',description:'ピンクとラベンダーを中心にした、柔らかいパステル調。',settings:Object.freeze({outerBgColor:'#FBE3F2',outerBgTransparent:false,innerBgColor:'#FFF9FC',innerBgTransparent:false,wallColor:'#A06C93',textColor:'#4A3342',fontFamily:'"Noto Sans JP", system-ui, sans-serif',fontWeight:700,bodyFontSizePercent:64,endpointColor:'#EC6FA7',titleColor:'#D94F91',titleFontSize:32,titleFontFamily:'"Noto Sans JP", system-ui, sans-serif',titleFontWeight:800,titleAlign:'center',showTitle:true,authorColor:'#7A536D',authorFontSize:16,authorFontFamily:'"Noto Sans JP", system-ui, sans-serif',authorFontWeight:500,authorAlign:'right',showAuthor:true})}),
  mint:Object.freeze({name:'ミントソーダ',description:'ミントグリーンと青緑でまとめた、涼しく軽い配色。',settings:Object.freeze({outerBgColor:'#DFF5F1',outerBgTransparent:false,innerBgColor:'#FCFFFD',innerBgTransparent:false,wallColor:'#4D7A74',textColor:'#163531',fontFamily:'"Noto Sans JP", system-ui, sans-serif',fontWeight:700,bodyFontSizePercent:62,endpointColor:'#2AAE9B',titleColor:'#235E57',titleFontSize:30,titleFontFamily:'"Noto Sans JP", system-ui, sans-serif',titleFontWeight:800,titleAlign:'center',showTitle:true,authorColor:'#4D6F6A',authorFontSize:16,authorFontFamily:'"Noto Sans JP", system-ui, sans-serif',authorFontWeight:500,authorAlign:'right',showAuthor:true})}),
  retro:Object.freeze({name:'レトロクリーム',description:'紙のようなクリーム色と茶系の線を使う、落ち着いたレトロ調。',settings:Object.freeze({outerBgColor:'#E8DDCB',outerBgTransparent:false,innerBgColor:'#FFF8E1',innerBgTransparent:false,wallColor:'#5A5146',textColor:'#2F2A24',fontFamily:'serif',fontWeight:700,bodyFontSizePercent:62,endpointColor:'#B05A3C',titleColor:'#5B3A2E',titleFontSize:31,titleFontFamily:'serif',titleFontWeight:700,titleAlign:'center',showTitle:true,authorColor:'#6C5B4C',authorFontSize:16,authorFontFamily:'serif',authorFontWeight:500,authorAlign:'right',showAuthor:true})}),
  plain:Object.freeze({name:'無地',description:'従来の初期値に近い白・薄いグレー中心のシンプルなデザイン。',settings:Object.freeze({outerBgColor:'#F2F4F7',outerBgTransparent:false,innerBgColor:'#FFFFFF',innerBgTransparent:false,wallColor:'#151B22',textColor:'#111820',fontFamily:'"Noto Sans JP", system-ui, sans-serif',fontWeight:700,bodyFontSizePercent:62,endpointColor:'#1769AA',titleColor:'#111820',titleFontSize:30,titleFontFamily:'"Noto Sans JP", system-ui, sans-serif',titleFontWeight:800,titleAlign:'center',showTitle:true,authorColor:'#374151',authorFontSize:16,authorFontFamily:'"Noto Sans JP", system-ui, sans-serif',authorFontWeight:500,authorAlign:'right',showAuthor:true})}),
  gray:Object.freeze({name:'Gray',description:'濃いグレーの地に白い壁と文字を配した、ユーザープリセット由来の反転デザイン。',settings:Object.freeze({outerBgColor:'#374151',outerBgTransparent:false,innerBgColor:'#374151',innerBgTransparent:false,wallColor:'#FFFFFF',textColor:'#FFFFFF',fontFamily:'"Noto Sans JP", system-ui, sans-serif',fontWeight:700,bodyFontSizePercent:70,endpointColor:'#FFFFFF',titleColor:'#FFFFFF',titleFontSize:30,titleFontFamily:'"Noto Sans JP", system-ui, sans-serif',titleFontWeight:800,titleAlign:'center',showTitle:true,authorColor:'#4B5563',authorFontSize:16,authorFontFamily:'"Noto Sans JP", system-ui, sans-serif',authorFontWeight:500,authorAlign:'right',showAuthor:true})})
});
const RESERVED_PRESET_NAMES=Object.freeze(new Set(['__proto__','prototype','constructor']));
function normalizePresetName(raw){
  const name=String(raw??'').normalize('NFC').trim().replace(/[\u0000-\u001F\u007F]/g,'');
  if(!name)throw new Error('プリセット名を入力してください。');
  if(Array.from(name).length>40)throw new Error('プリセット名は40文字以内で入力してください。');
  const lower=name.toLowerCase();
  if(RESERVED_PRESET_NAMES.has(lower)||Object.prototype.hasOwnProperty.call(Object.prototype,name))throw new Error(`「${name}」はプリセット名に使用できません。`);
  return name;
}
let userDesignPresets={};
let applyingDesignPreset=false;
function normalizeDesignSettingValue(id,value){const el=document.getElementById(id);if(el?.type==='checkbox')return !!value;if(el?.type==='number'||['fontWeight','bodyFontSizePercent','titleFontSize','titleFontWeight','authorFontSize','authorFontWeight'].includes(id))return Number(value);return String(value);}
function captureDesignPresetFromForm(){const result={};for(const id of DESIGN_PRESET_FIELDS){const el=document.getElementById(id);if(!el)continue;result[id]=el.type==='checkbox'?el.checked:normalizeDesignSettingValue(id,el.value);}return result;}
function normalizeDesignPresetSettings(settings){const result={};for(const id of DESIGN_PRESET_FIELDS){if(!(id in settings))continue;result[id]=normalizeDesignSettingValue(id,settings[id]);}return result;}
function sameDesignSettings(a,b){return DESIGN_PRESET_FIELDS.every(id=>normalizeDesignSettingValue(id,a?.[id])===normalizeDesignSettingValue(id,b?.[id]));}
function loadUserDesignPresets(){try{const raw=localStorage.getItem(DESIGN_PRESET_STORAGE_KEY),parsed=raw?JSON.parse(raw):{};if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){userDesignPresets={};return;}const loaded={};for(const [rawName,settings] of Object.entries(parsed)){try{const name=normalizePresetName(rawName);loaded[name]=normalizeDesignPresetSettings(settings);}catch{}}userDesignPresets=loaded;}catch{userDesignPresets={};}}
function saveUserDesignPresets(){try{localStorage.setItem(DESIGN_PRESET_STORAGE_KEY,JSON.stringify(userDesignPresets));return true;}catch{return false;}}
function createDesignPresetFile(){const presets={};for(const name of Object.keys(userDesignPresets).sort((a,b)=>a.localeCompare(b,'ja')))presets[name]=normalizeDesignPresetSettings(userDesignPresets[name]);return{documentType:'text-maze-design-presets',formatVersion:DESIGN_PRESET_FILE_FORMAT,presets};}
function validateDesignPresetFile(data){if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('ルートがオブジェクトではありません。');if(data.documentType!=='text-maze-design-presets')throw new Error('documentTypeが不正です。');if(data.formatVersion!==DESIGN_PRESET_FILE_FORMAT)throw new Error(`未対応のformatVersionです: ${data.formatVersion??'なし'}`);if(!data.presets||typeof data.presets!=='object'||Array.isArray(data.presets))throw new Error('presetsが不正です。');const result={};for(const [rawName,settings] of Object.entries(data.presets)){const name=normalizePresetName(rawName);if(!settings||typeof settings!=='object'||Array.isArray(settings))throw new Error(`「${name}」の設定が不正です。`);const missing=DESIGN_PRESET_FIELDS.filter(id=>!(id in settings));if(missing.length)throw new Error(`「${name}」に不足項目があります: ${missing.join(', ')}`);const normalized=normalizeDesignPresetSettings(settings);for(const id of ['outerBgColor','innerBgColor','wallColor','textColor','endpointColor','titleColor','authorColor'])if(!normalizeHexColor(normalized[id]))throw new Error(`「${name}」の${id}が不正です。`);for(const id of DESIGN_PRESET_FIELDS){const el=document.getElementById(id),value=normalized[id];if(el?.type==='number'){const min=Number(el.min),max=Number(el.max);if(!Number.isFinite(value)||(el.min!==''&&value<min)||(el.max!==''&&value>max))throw new Error(`「${name}」の${id}が範囲外です。`);}else if(el?.tagName==='SELECT'&&![...el.options].some(option=>option.value===String(value)))throw new Error(`「${name}」の${id}が不正です。`);}result[name]=normalized;}return result;}
function exportUserDesignPresets(){const names=Object.keys(userDesignPresets);if(!names.length){setMessage('保存するユーザープリセットがありません。','warn');return;}downloadJson(createDesignPresetFile(),`文章迷路デザインプリセット${DESIGN_PRESET_FILE_EXTENSION}`);setMessage(`ユーザープリセット ${names.length}件をファイル保存しました。`,'success');}
async function importUserDesignPresetsFile(file){const data=JSON.parse(stripJsonFence(await readFileText(file))),incoming=validateDesignPresetFile(data),names=Object.keys(incoming);if(!names.length){setMessage('ファイルにユーザープリセットがありません。','warn');return;}const duplicates=names.filter(name=>Object.prototype.hasOwnProperty.call(userDesignPresets,name));if(duplicates.length&&!window.confirm(`同名のユーザープリセット ${duplicates.length}件を上書きして読み込みますか？`))return;Object.assign(userDesignPresets,incoming);if(!saveUserDesignPresets())setMessage('プリセットは読み込みましたが、ブラウザ内へ保存できませんでした。','warn');const selected=`user:${names[0]}`;rebuildDesignPresetOptions(selected);applyDesignPreset(selected);setMessage(`ユーザープリセット ${names.length}件を読み込みました。`,'success');}
function rebuildDesignPresetOptions(selectedValue){const select=document.getElementById('designPreset');if(!select)return;select.innerHTML='';const sysGroup=document.createElement('optgroup');sysGroup.label='システムプリセット';for(const [id,preset] of Object.entries(SYSTEM_DESIGN_PRESETS)){const option=document.createElement('option');option.value=`system:${id}`;option.textContent=preset.name;sysGroup.appendChild(option);}select.appendChild(sysGroup);const names=Object.keys(userDesignPresets).sort((a,b)=>a.localeCompare(b,'ja'));if(names.length){const userGroup=document.createElement('optgroup');userGroup.label='ユーザープリセット';for(const name of names){const option=document.createElement('option');option.value=`user:${name}`;option.textContent=name;userGroup.appendChild(option);}select.appendChild(userGroup);}const custom=document.createElement('option');custom.value='custom';custom.textContent='カスタム';select.appendChild(custom);select.value=[...select.options].some(o=>o.value===selectedValue)?selectedValue:'system:standard';updateDesignPresetButtons();}
function presetEntryForValue(value){if(value?.startsWith('system:')){const id=value.slice(7),preset=SYSTEM_DESIGN_PRESETS[id];return preset?{kind:'system',name:preset.name,description:preset.description,settings:preset.settings}:null;}if(value?.startsWith('user:')){const name=value.slice(5),settings=userDesignPresets[name];return settings?{kind:'user',name,description:'保存したユーザープリセット。',settings}:null;}return null;}
function updateDesignPresetButtons(){const select=document.getElementById('designPreset'),save=document.getElementById('saveDesignPresetBtn'),remove=document.getElementById('deleteDesignPresetBtn'),value=select?.value||'';if(save)save.disabled=value!=='custom';if(remove)remove.disabled=!value.startsWith('user:');}
function updateDesignPresetStatus(value){const status=document.getElementById('designPresetStatus'),entry=presetEntryForValue(value);if(!status)return;if(entry)status.textContent=`「${entry.name}」: ${entry.description}`;else status.textContent='現在の設定は保存済みプリセットと一致しません。';}
function syncDesignPresetSelection(){if(applyingDesignPreset)return;const current=captureDesignPresetFromForm(),select=document.getElementById('designPreset');if(!select)return;let matched='custom';for(const [id,preset] of Object.entries(SYSTEM_DESIGN_PRESETS))if(sameDesignSettings(current,preset.settings)){matched=`system:${id}`;break;}if(matched==='custom')for(const [name,settings] of Object.entries(userDesignPresets))if(sameDesignSettings(current,settings)){matched=`user:${name}`;break;}select.value=[...select.options].some(o=>o.value===matched)?matched:'custom';updateDesignPresetButtons();updateDesignPresetStatus(select.value);}
function applyDesignPreset(value){const entry=presetEntryForValue(value);if(!entry){syncDesignPresetSelection();return;}applyingDesignPreset=true;for(const id of DESIGN_PRESET_FIELDS)if(id in entry.settings)setControlValue(id,entry.settings[id]);applyingDesignPreset=false;applyRenderFormToProject();const select=document.getElementById('designPreset');if(select)select.value=value;updateDesignPresetButtons();updateDesignPresetStatus(value);}
function saveCurrentDesignPreset(){if(document.getElementById('designPreset')?.value!=='custom')return;let name=window.prompt('ユーザープリセット名を入力してください。','お気に入り');if(name===null)return;try{name=normalizePresetName(name);}catch(error){setMessage(error.message,'warn');return;}if(Object.prototype.hasOwnProperty.call(userDesignPresets,name)&&!window.confirm(`「${name}」を上書きしますか？`))return;userDesignPresets[name]=normalizeDesignPresetSettings(captureDesignPresetFromForm());if(!saveUserDesignPresets()){setMessage('ブラウザへプリセットを保存できませんでした。','error');return;}rebuildDesignPresetOptions(`user:${name}`);document.getElementById('designPreset').value=`user:${name}`;updateDesignPresetButtons();updateDesignPresetStatus(`user:${name}`);setMessage(`デザインプリセット「${name}」を保存しました。`,'success');}
function deleteCurrentDesignPreset(){const select=document.getElementById('designPreset');if(!select?.value?.startsWith('user:'))return;const name=select.value.slice(5);if(!window.confirm(`デザインプリセット「${name}」を削除しますか？`))return;delete userDesignPresets[name];saveUserDesignPresets();rebuildDesignPresetOptions('system:standard');syncDesignPresetSelection();setMessage(`デザインプリセット「${name}」を削除しました。`,'success');}
function ensureLegacyRenderSettings(project) {
  if(!project.render) project.render = {};
  project.render = Object.assign({}, DEFAULT_RENDER, project.render || {});
  return project;
}
function setControlValue(id, value) {
  const el=document.getElementById(id); if(!el) return;
  if(el.type==='checkbox') el.checked=!!value;
  else {
    el.value=String(value ?? '');
    if(el.tagName==='SELECT'&&el.selectedIndex<0)el.selectedIndex=0;
  }
  if(el.type==='color'&&typeof syncEnhancedColorControl==='function')syncEnhancedColorControl(el);
}
function fillRenderFormFromV1(project) {
  const p=ensureV1Presentation(project);if(!p)return;
  setControlValue('outerBgColor',p.backgrounds.outer.color);
  setControlValue('outerBgTransparent',p.backgrounds.outer.transparent);
  setControlValue('innerBgColor',p.backgrounds.inner.color);
  setControlValue('innerBgTransparent',p.backgrounds.inner.transparent);
  setControlValue('wallColor',p.walls.wallColor);
  setControlValue('textColor',p.bodyText.color);
  setControlValue('titleColor',p.title.color);
  setControlValue('endpointColor',p.endpoints.color);
  setControlValue('fontFamily',p.bodyText.fontFamily);
  setControlValue('fontWeight',p.bodyText.fontWeight);
  setControlValue('bodyFontSizePercent',p.bodyText.fontSizePercent);
  setControlValue('titleFontSize',p.title.fontSize);
  setControlValue('titleAlign',p.title.align);
  setControlValue('titleFontFamily',p.title.fontFamily);
  setControlValue('titleFontWeight',p.title.fontWeight);
  setControlValue('showTitle',p.title.show);
  setControlValue('authorColor',p.author.color);
  setControlValue('authorFontSize',p.author.fontSize);
  setControlValue('authorAlign',p.author.align);
  setControlValue('authorFontFamily',p.author.fontFamily);
  setControlValue('authorFontWeight',p.author.fontWeight);
  setControlValue('showAuthor',p.author.show);
  setControlValue('openStartGoal',p.endpoints.openStartGoal);
  syncDesignPresetSelection();
}
function writePresentationFromForm(project=state.projectV1){
  const p=ensureV1Presentation(project);if(!p)return null;
  p.backgrounds.outer.color=document.getElementById('outerBgColor').value;p.backgrounds.outer.transparent=document.getElementById('outerBgTransparent').checked;
  p.backgrounds.inner.color=document.getElementById('innerBgColor').value;p.backgrounds.inner.transparent=document.getElementById('innerBgTransparent').checked;
  p.walls.wallColor=document.getElementById('wallColor').value;p.bodyText.color=document.getElementById('textColor').value;p.title.color=document.getElementById('titleColor').value;p.endpoints.color=document.getElementById('endpointColor').value;
  p.bodyText.fontFamily=document.getElementById('fontFamily').value;p.bodyText.fontWeight=Number(document.getElementById('fontWeight').value)||700;p.bodyText.fontSizePercent=Math.max(35,Math.min(90,Number(document.getElementById('bodyFontSizePercent').value)||62));
  p.title.fontSize=Number(document.getElementById('titleFontSize').value)||30;p.title.align=document.getElementById('titleAlign').value||'center';p.title.fontFamily=document.getElementById('titleFontFamily').value||p.bodyText.fontFamily;p.title.fontWeight=Number(document.getElementById('titleFontWeight').value)||800;p.title.show=document.getElementById('showTitle').checked;
  p.author.color=document.getElementById('authorColor').value;p.author.fontSize=Number(document.getElementById('authorFontSize').value)||16;p.author.align=document.getElementById('authorAlign').value||'right';p.author.fontFamily=document.getElementById('authorFontFamily').value||p.bodyText.fontFamily;p.author.fontWeight=Number(document.getElementById('authorFontWeight').value)||500;p.author.show=document.getElementById('showAuthor').checked;
  p.endpoints.openStartGoal=document.getElementById('openStartGoal').checked;p.export.scale=Number(document.getElementById('exportScale').value||2);
  project.timestamps.updatedAt=new Date().toISOString();return p;
}
function applyRenderFormToProject() {
  if(!state.projectV1){syncDesignPresetSelection();return;}
  writePresentationFromForm(state.projectV1);renderCanvas(state.projectV1);syncDesignPresetSelection();
}

let activeColorInput=null;
let pickerHue=0,pickerSaturation=100,pickerBrightness=100;
function normalizeHexColor(value){let s=String(value||'').trim();if(!s.startsWith('#'))s='#'+s;if(/^#[0-9a-f]{3}$/i.test(s))s='#'+[...s.slice(1)].map(ch=>ch+ch).join('');return /^#[0-9a-f]{6}$/i.test(s)?s.toUpperCase():null;}
function hexToRgb(hex){const n=parseInt(hex.slice(1),16);return{r:(n>>16)&255,g:(n>>8)&255,b:n&255};}
function rgbToHsv({r,g,b}){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;let h=0;if(d){if(max===r)h=60*(((g-b)/d)%6);else if(max===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);if(h<0)h+=360;}return{h,s:max===0?0:(d/max)*100,v:max*100};}
function hsvToHex(h,s,v){h=((h%360)+360)%360;s=Math.max(0,Math.min(100,s))/100;v=Math.max(0,Math.min(100,v))/100;const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c;let r=0,g=0,b=0;if(h<60){r=c;g=x;}else if(h<120){r=x;g=c;}else if(h<180){g=c;b=x;}else if(h<240){g=x;b=c;}else if(h<300){r=x;b=c;}else{r=c;b=x;}return '#'+[r,g,b].map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase();}
function drawColorPalette(){const canvas=document.getElementById('colorPaletteCanvas');if(!canvas)return;const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,image=ctx.createImageData(w,h);for(let y=0;y<h;y++){const saturation=100-(y/(h-1))*100;for(let x=0;x<w;x++){const hue=(x/(w-1))*360,hex=hsvToHex(hue,saturation,pickerBrightness),rgb=hexToRgb(hex),i=(y*w+x)*4;image.data[i]=rgb.r;image.data[i+1]=rgb.g;image.data[i+2]=rgb.b;image.data[i+3]=255;}}ctx.putImageData(image,0,0);const mx=(pickerHue/360)*(w-1),my=(1-pickerSaturation/100)*(h-1);ctx.beginPath();ctx.arc(mx,my,6,0,Math.PI*2);ctx.lineWidth=2;ctx.strokeStyle=pickerBrightness>55?'#111827':'#FFFFFF';ctx.stroke();ctx.beginPath();ctx.arc(mx,my,8,0,Math.PI*2);ctx.lineWidth=1;ctx.strokeStyle=pickerBrightness>55?'#FFFFFF':'#111827';ctx.stroke();}
function updateColorPickerSelection(redraw=false){if(redraw)drawColorPalette();const hex=hsvToHex(pickerHue,pickerSaturation,pickerBrightness),input=document.getElementById('colorHexInput'),preview=document.getElementById('colorPickerPreview'),brightness=document.getElementById('colorBrightness'),out=document.getElementById('colorBrightnessValue'),rgbOut=document.getElementById('colorRgbValue'),rgb=hexToRgb(hex);if(input)input.value=hex;if(preview)preview.style.background=hex;if(brightness)brightness.value=String(Math.round(pickerBrightness));if(out)out.value=`${Math.round(pickerBrightness)}%`;if(rgbOut)rgbOut.textContent=`R ${rgb.r} / G ${rgb.g} / B ${rgb.b}`;if(brightness)brightness.style.background=`linear-gradient(to right,#000000,${hsvToHex(pickerHue,pickerSaturation,100)})`;}
function setPickerFromHex(value,redraw=true){const hex=normalizeHexColor(value);if(!hex)return false;const hsv=rgbToHsv(hexToRgb(hex));pickerHue=hsv.h;pickerSaturation=hsv.s;pickerBrightness=hsv.v;updateColorPickerSelection(redraw);return true;}
function syncEnhancedColorControl(input){const control=input.nextElementSibling;if(!control?.classList.contains('custom-color-control'))return;const button=control.querySelector('.custom-color-swatch'),hex=control.querySelector('.custom-color-hex'),value=normalizeHexColor(input.value)||'#000000';button.style.background=value;button.setAttribute('aria-label',`${value} の色を変更`);hex.value=value;}
function setNativeColorValue(input,value){const hex=normalizeHexColor(value);if(!hex)return false;input.value=hex;syncEnhancedColorControl(input);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));return true;}
function openCustomColorPicker(input){activeColorInput=input;setPickerFromHex(input.value,true);const dialog=document.getElementById('colorPickerDialog');if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}
function enhanceColorInputs(){document.querySelectorAll('input[type="color"]').forEach(input=>{if(input.classList.contains('native-color-source'))return;input.classList.add('native-color-source');const control=document.createElement('div');control.className='custom-color-control';const swatch=document.createElement('button');swatch.type='button';swatch.className='custom-color-swatch';const hex=document.createElement('input');hex.type='text';hex.maxLength=7;hex.spellcheck=false;hex.className='custom-color-hex';control.append(swatch,hex);input.insertAdjacentElement('afterend',control);swatch.addEventListener('click',()=>openCustomColorPicker(input));hex.addEventListener('change',()=>{if(!setNativeColorValue(input,hex.value))syncEnhancedColorControl(input);});hex.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();hex.blur();}});input.addEventListener('input',()=>syncEnhancedColorControl(input));syncEnhancedColorControl(input);});
  const quick=document.getElementById('colorQuickSwatches');if(quick&&!quick.childElementCount){['#000000','#FFFFFF','#374151','#6B7280','#EF4444','#F97316','#EAB308','#22C55E','#06B6D4','#3B82F6','#8B5CF6','#EC4899','#111820','#1769AA','#CFE8FF','#FFF8E7','#FBE3F2','#DFF5F1','#FFF8E1','#F2F4F7'].forEach(color=>{const button=document.createElement('button');button.type='button';button.style.background=color;button.title=color;button.addEventListener('click',()=>setPickerFromHex(color,true));quick.appendChild(button);});}
  const canvas=document.getElementById('colorPaletteCanvas');let dragging=false;const choose=event=>{const rect=canvas.getBoundingClientRect(),x=Math.max(0,Math.min(rect.width,event.clientX-rect.left)),y=Math.max(0,Math.min(rect.height,event.clientY-rect.top));pickerHue=(x/rect.width)*360;pickerSaturation=100-(y/rect.height)*100;updateColorPickerSelection(true);};canvas.addEventListener('pointerdown',event=>{dragging=true;canvas.setPointerCapture?.(event.pointerId);choose(event);});canvas.addEventListener('pointermove',event=>{if(dragging)choose(event);});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointercancel',()=>dragging=false);
  document.getElementById('colorBrightness').addEventListener('input',event=>{pickerBrightness=Number(event.target.value);updateColorPickerSelection(true);});
  document.getElementById('colorHexInput').addEventListener('change',event=>{if(!setPickerFromHex(event.target.value,true))updateColorPickerSelection(false);});
  document.getElementById('colorApplyBtn').addEventListener('click',()=>{if(activeColorInput)setNativeColorValue(activeColorInput,document.getElementById('colorHexInput').value);document.getElementById('colorPickerDialog').close?.();});
}

const V1_FORMAT='1.0.0-draft.2';
const TEXT_MAZE_DATA_FORMAT='1.0.0-draft.2';
const TEXT_MAZE_DATA_LEGACY_FORMAT='1.0.0-draft.1';
const TEXT_MAZE_EXTENSION='.textmaze';
const APP_ID='text-maze-maker-ai';
const APP_VERSION='2.0.0';
const WRITING_RULES={ruleSetVersion:'1.0.0-draft.1',textPolicy:{language:'ja',normalization:'NFC',countUnit:'unicode_code_point',forbidLineBreaks:true,forbidTabs:true,forbidSpaces:true,forbidEmoji:true,terminalPunctuationMarks:['。','！','？','!','?']},endingPolicy:{main:{completion:'complete',terminalPunctuation:'natural'},wrong:{completion:'fragment_or_complete',terminalPunctuation:'prefer_omit'},filler:{completion:'fragment_or_complete',terminalPunctuation:'prefer_omit'}},titlePolicy:{required:true,minLength:2,maxLength:40,forbidLineBreaks:true,terminalPunctuation:'prefer_omit'},semanticGuidance:{mainRoute:'M区間を順に連結した全文を、最初から最後まで自然に読める一つの日本語文章として完結させる。',wrongRoutes:'各W区間は、対応する分岐元M区間の末尾から文法的に自然につなぎ、正解とは異なる方向へ短く逸らす。特定の笑いや不条理を必須にしない。',fillers:'各F区間は作品と同じ世界観に属する独立した句または短文とし、M・Wや他のFと意味を接続しない。',decorations:'各K区間には、作品の題材に合う漢字一文字を入れる。'}};
const state = { projectV1:null, currentRequest:null, textReport:null, aiReport:null };
// alpha.12 phase 6: projectV1 is the only runtime project model.
// Normal generation, editing, rendering, validation, export, AI exchange, and .textmaze draft.2 are v1-native.
// Classic v0.5 support is one-way import only; reverse conversion and classic generators have been removed.
const clone=value=>JSON.parse(JSON.stringify(value));
function uniqueLines(value,maxItems=30){return [...new Set(String(value||'').split(/\r?\n/).map(v=>v.trim()).filter(Boolean))].slice(0,maxItems);}
function readCreativeRequest(){return{requestText:document.getElementById('creativeRequestText').value.slice(0,4000),contentRestrictions:uniqueLines(document.getElementById('restrictions').value,30)};}
function compatibilityPuzzleBrief(creative){const request=creative.requestText.trim();return{theme:request||'題材、舞台、文体、筋書きが未指定の文章迷路。',writerPersona:'迷路構造と創作希望を確認して、読みやすい日本語を書く執筆者。',correctRouteInstruction:WRITING_RULES.semanticGuidance.mainRoute,wrongRouteInstruction:WRITING_RULES.semanticGuidance.wrongRoutes,contentRestrictions:clone(creative.contentRestrictions)};}
function migrateLegacyPresentationToV1(project){const r=ensureLegacyRenderSettings(project).render;return{cellSize:r.cellSize,bodyText:{fontFamily:r.fontFamily,fontWeight:r.fontWeight,fontSizePercent:r.bodyFontSizePercent,color:r.textColor},backgrounds:{outer:{color:r.outerBgColor,transparent:!!r.outerBgTransparent},inner:{color:r.innerBgColor,transparent:!!r.innerBgTransparent}},walls:{wallColor:r.wallColor,gridColor:r.gridColor},routeFills:{main:r.mainFill,wrong:r.wrongFill,filler:r.fillerFill,blocked:r.blockedColor,blockedPrint:r.blockedPrintColor},endpoints:{showStartArrow:r.showStartArrow!==false,showGoalArrow:r.showGoalArrow!==false,openStartGoal:r.openStartGoal!==false,color:r.endpointColor},title:{show:r.showTitle!==false,color:r.titleColor,fontSize:r.titleFontSize,align:r.titleAlign,fontFamily:r.titleFontFamily,fontWeight:r.titleFontWeight},author:{show:r.showAuthor!==false,color:r.authorColor,fontSize:r.authorFontSize,align:r.authorAlign,fontFamily:r.authorFontFamily,fontWeight:r.authorFontWeight},export:{scale:Number((typeof document!=='undefined'?document.getElementById('exportScale')?.value:null)||2)}};}
function defaultV1Presentation(){
  const r=DEFAULT_RENDER;
  return{cellSize:r.cellSize,bodyText:{fontFamily:r.fontFamily,fontWeight:r.fontWeight,fontSizePercent:r.bodyFontSizePercent,color:r.textColor},backgrounds:{outer:{color:r.outerBgColor,transparent:!!r.outerBgTransparent},inner:{color:r.innerBgColor,transparent:!!r.innerBgTransparent}},walls:{wallColor:r.wallColor,gridColor:r.gridColor},routeFills:{main:r.mainFill,wrong:r.wrongFill,filler:r.fillerFill,blocked:r.blockedColor,blockedPrint:r.blockedPrintColor},endpoints:{showStartArrow:r.showStartArrow!==false,showGoalArrow:r.showGoalArrow!==false,openStartGoal:r.openStartGoal!==false,color:r.endpointColor},title:{show:r.showTitle!==false,color:r.titleColor,fontSize:r.titleFontSize,align:r.titleAlign,fontFamily:r.titleFontFamily,fontWeight:r.titleFontWeight},author:{show:r.showAuthor!==false,color:r.authorColor,fontSize:r.authorFontSize,align:r.authorAlign,fontFamily:r.authorFontFamily,fontWeight:r.authorFontWeight},export:{scale:2}};
}
function ensureV1Presentation(project){
  if(!project)return null;
  const d=defaultV1Presentation(),p=project.presentation||{};
  project.presentation={...d,...p,bodyText:{...d.bodyText,...(p.bodyText||{})},backgrounds:{outer:{...d.backgrounds.outer,...(p.backgrounds?.outer||{})},inner:{...d.backgrounds.inner,...(p.backgrounds?.inner||{})}},walls:{...d.walls,...(p.walls||{})},routeFills:{...d.routeFills,...(p.routeFills||{})},endpoints:{...d.endpoints,...(p.endpoints||{})},title:{...d.title,...(p.title||{})},author:{...d.author,...(p.author||{})},export:{...d.export,...(p.export||{})}};
  return project.presentation;
}
function renderSettingsFromV1(project){
  const p=ensureV1Presentation(project);
  return{cellSize:p.cellSize,fontFamily:p.bodyText.fontFamily,fontWeight:p.bodyText.fontWeight,bodyFontSizePercent:Number(p.bodyText.fontSizePercent)||62,showStartArrow:p.endpoints.showStartArrow,showGoalArrow:p.endpoints.showGoalArrow,showTitle:p.title.show,openStartGoal:p.endpoints.openStartGoal,outerBgColor:p.backgrounds.outer.color,outerBgTransparent:p.backgrounds.outer.transparent,innerBgColor:p.backgrounds.inner.color,innerBgTransparent:p.backgrounds.inner.transparent,wallColor:p.walls.wallColor,textColor:p.bodyText.color,titleColor:p.title.color,endpointColor:p.endpoints.color,gridColor:p.walls.gridColor,mainFill:p.routeFills.main,wrongFill:p.routeFills.wrong,fillerFill:p.routeFills.filler,blockedColor:p.routeFills.blocked,blockedPrintColor:p.routeFills.blockedPrint,titleFontSize:p.title.fontSize,titleAlign:p.title.align,titleFontFamily:p.title.fontFamily,titleFontWeight:p.title.fontWeight,showAuthor:p.author.show,authorColor:p.author.color,authorFontSize:p.author.fontSize,authorAlign:p.author.align,authorFontFamily:p.author.fontFamily,authorFontWeight:p.author.fontWeight};
}
function v1GridSize(project){
  const grid=project?.maze?.grid||{},params=project?.maze?.generation?.parameters||{};
  return{width:Number(grid.width??params.gridWidth),height:Number(grid.height??params.gridHeight)};
}
function v1SegmentKindMap(project){
  const s=project.maze.structure,map=new Map();
  for(const id of s.mainSegmentIds)map.set(id,'main');
  for(const branch of s.branches)map.set(branch.wrongSegmentId,'wrong');
  for(const id of s.fillerSegmentIds)map.set(id,'filler');
  return map;
}
function allowedEdgesV1(project){
  const set=new Set(),layout=project.maze.layout,cells=layout.segmentCells,s=project.maze.structure;
  for(const path of Object.values(cells))for(let i=1;i<path.length;i++)set.add(edgeKey(path[i-1],path[i]));
  for(let i=1;i<s.mainSegmentIds.length;i++)set.add(edgeKey(cells[s.mainSegmentIds[i-1]].at(-1),cells[s.mainSegmentIds[i]][0]));
  for(const branch of s.branches)set.add(edgeKey(cells[branch.afterMainId].at(-1),cells[branch.wrongSegmentId][0]));
  return set;
}
function v1WorkTitle(project){return String(project?.content?.title||project?.projectName||'').trim();}
function v1SegmentIds(project){
  const s=project?.maze?.structure;
  if(!s)return[];
  return[...(s.mainSegmentIds||[]),...(s.branches||[]).map(branch=>branch.wrongSegmentId),...(s.fillerSegmentIds||[])];
}
function v1OrderedSegmentIds(project){return [...v1SegmentIds(project)];}
function v1SegmentInfo(project,id){
  const s=project.maze.structure,path=project.maze.layout.segmentCells[id]||[];
  const mainIndex=s.mainSegmentIds.indexOf(id);
  if(mainIndex>=0)return{kind:'main',requiredLength:path.length,endRole:mainIndex===s.mainSegmentIds.length-1?'goal':'branch'};
  if(s.branches.some(branch=>branch.wrongSegmentId===id))return{kind:'wrong',requiredLength:path.length,endRole:'dead_end'};
  if(s.fillerSegmentIds.includes(id))return{kind:'filler',requiredLength:path.length,endRole:'isolated_end'};
  return{kind:'unknown',requiredLength:path.length,endRole:'unknown'};
}
function v1ProjectStats(project){
  const grid=v1GridSize(project),s=project.maze.structure,l=project.maze.layout;
  const sum=ids=>ids.reduce((total,id)=>total+(Array.isArray(l.segmentCells?.[id])?l.segmentCells[id].length:0),0);
  const main=sum(s.mainSegmentIds||[]),wrong=sum((s.branches||[]).map(branch=>branch.wrongSegmentId)),filler=sum(s.fillerSegmentIds||[]);
  const residual=Object.values(l.blockedRegions||{}).reduce((total,region)=>total+(Array.isArray(region?.cells)?region.cells.length:0),0);
  const decorations=(s.decorationIds||[]).length,board=grid.width*grid.height,play=main+wrong,text=play+filler;
  const pct=value=>board>0?100*value/board:0;
  return{main,wrong,filler,decorations,total:text,play,branches:(s.branches||[]).length,residual,residualRegions:Object.keys(l.blockedRegions||{}).length,playUsage:pct(play),textUsage:pct(text),filledUsage:pct(text+decorations+residual),usage:pct(play)};
}
function isV1Cell(cell){return Array.isArray(cell)&&cell.length===2&&Number.isInteger(cell[0])&&Number.isInteger(cell[1]);}
function cellInV1Grid(cell,grid){return isV1Cell(cell)&&cell[0]>=0&&cell[1]>=0&&cell[0]<grid.width&&cell[1]<grid.height;}
function sameCell(a,b){return isV1Cell(a)&&isV1Cell(b)&&a[0]===b[0]&&a[1]===b[1];}
function v1CellsConnected(cells){if(!Array.isArray(cells)||!cells.length)return false;const keys=new Set(cells.filter(isV1Cell).map(cell=>keyXY(cell[0],cell[1])));if(keys.size!==cells.length)return false;const first=keys.values().next().value,seen=new Set([first]),queue=[first];while(queue.length){const key=queue.shift(),[x,y]=key.split(',').map(Number);for(const next of [keyXY(x-1,y),keyXY(x+1,y),keyXY(x,y-1),keyXY(x,y+1)])if(keys.has(next)&&!seen.has(next)){seen.add(next);queue.push(next);}}return seen.size===keys.size;}
function endpointOnSide(endpoint,grid){
  if(!endpoint||!cellInV1Grid(endpoint.cell,grid)||!['north','east','south','west'].includes(endpoint.side))return false;
  const [x,y]=endpoint.cell;
  return endpoint.side==='north'?y===0:endpoint.side==='south'?y===grid.height-1:endpoint.side==='west'?x===0:x===grid.width-1;
}
function validateV1MazeStructureLayout(project){
  const errors=[];
  try{
    const maze=project?.maze,s=maze?.structure,l=maze?.layout,grid=v1GridSize(project);
    if(!Number.isInteger(grid.width)||!Number.isInteger(grid.height)||grid.width<1||grid.height<1){errors.push('grid');return{ok:false,errors};}
    if(!s||!l||!Array.isArray(s.mainSegmentIds)||!Array.isArray(s.branches)||!Array.isArray(s.fillerSegmentIds)||!Array.isArray(s.decorationIds)){errors.push('maze-structure-layout');return{ok:false,errors};}
    const main=s.mainSegmentIds,branches=s.branches,filler=s.fillerSegmentIds,decos=s.decorationIds;
    const wrong=branches.map(branch=>branch?.wrongSegmentId),segmentIds=[...main,...wrong,...filler];
    const checkUnique=(values,label)=>{if(new Set(values).size!==values.length)errors.push(`${label}:duplicate`);};
    checkUnique(main,'main-ids');checkUnique(wrong,'wrong-ids');checkUnique(filler,'filler-ids');checkUnique(decos,'decoration-ids');checkUnique(branches.map(branch=>branch?.id),'branch-ids');checkUnique(segmentIds,'segment-ids');
    if(main.length<2)errors.push('main-route-size');
    for(const id of main)if(!/^M[0-9]{2,4}$/.test(id||''))errors.push(`${id||'main'}:id`);
    for(const id of wrong)if(!/^W[0-9]{2,4}$/.test(id||''))errors.push(`${id||'wrong'}:id`);
    for(const id of filler)if(!/^F[0-9]{2,4}$/.test(id||''))errors.push(`${id||'filler'}:id`);
    for(const id of decos)if(!/^K[0-9]{2,4}$/.test(id||''))errors.push(`${id||'decoration'}:id`);
    const branchIds=new Set();
    for(const branch of branches){
      if(!branch||!/^B[0-9]{2,4}$/.test(branch.id||'')){errors.push(`${branch?.id||'branch'}:id`);continue;}
      branchIds.add(branch.id);
      const pos=main.indexOf(branch.afterMainId);
      if(pos<0||pos>=main.length-1)errors.push(`${branch.id}:after-main`);
      if(!wrong.includes(branch.wrongSegmentId))errors.push(`${branch.id}:wrong-segment`);
    }
    const cells=l.segmentCells;
    if(!cells||typeof cells!=='object'||Array.isArray(cells)){errors.push('segmentCells');return{ok:false,errors};}
    const actualIds=Object.keys(cells).sort(),expectedIds=[...segmentIds].sort();
    if(actualIds.join('|')!==expectedIds.join('|'))errors.push('segment-id-set');
    const occupied=new Map();
    for(const id of expectedIds){
      const path=cells[id];
      if(!Array.isArray(path)||path.length<1){errors.push(`${id}:path`);continue;}
      for(let index=0;index<path.length;index++){
        const cell=path[index];
        if(!cellInV1Grid(cell,grid)){errors.push(`${id}:bounds`);continue;}
        const key=keyXY(cell[0],cell[1]);
        if(occupied.has(key))errors.push(`${id}:overlap:${occupied.get(key)}`);else occupied.set(key,id);
        if(index>0&&manhattan(path[index-1],cell)!==1)errors.push(`${id}:continuity`);
      }
    }
    if(main.length&&cells[main[0]]&&!sameCell(l.start?.cell,cells[main[0]][0]))errors.push('start');
    if(main.length&&cells[main.at(-1)]&&!sameCell(l.goal?.cell,cells[main.at(-1)].at(-1)))errors.push('goal');
    if(!endpointOnSide(l.start,grid))errors.push('start-side');
    if(!endpointOnSide(l.goal,grid))errors.push('goal-side');
    for(let index=1;index<main.length;index++){
      const previous=cells[main[index-1]],next=cells[main[index]];
      if(!previous||!next||manhattan(previous.at(-1),next[0])!==1)errors.push(`main-connect:${main[index-1]}:${main[index]}`);
    }
    for(const branch of branches){
      if(!branch)continue;
      const source=cells[branch.afterMainId],wrongPath=cells[branch.wrongSegmentId];
      if(!source||!wrongPath||manhattan(source.at(-1),wrongPath[0])!==1)errors.push(`${branch.id||'branch'}:wrong-connect`);
    }
    const blocked=l.blockedRegions;
    if(!blocked||typeof blocked!=='object'||Array.isArray(blocked)){errors.push('blockedRegions');return{ok:false,errors};}
    const blockedSeen=new Set(),blockedOwner=new Map();
    for(const [id,region] of Object.entries(blocked)){
      if(!/^D[0-9]{2,4}$/.test(id))errors.push(`${id}:id`);
      if(!region||!Array.isArray(region.cells)||region.cells.length<2){errors.push(`${id}:blocked-size`);continue;}
      if(!v1CellsConnected(region.cells))errors.push(`${id}:connectivity`);
      for(const cell of region.cells){
        if(!cellInV1Grid(cell,grid)){errors.push(`${id}:bounds`);continue;}
        const key=keyXY(cell[0],cell[1]);
        if(occupied.has(key)||blockedSeen.has(key))errors.push(`${id}:overlap`);
        blockedSeen.add(key);blockedOwner.set(key,id);
      }
    }
    for(const [key,id] of blockedOwner){const [x,y]=key.split(',').map(Number);for(const next of [keyXY(x+1,y),keyXY(x,y+1)])if(blockedOwner.has(next)&&blockedOwner.get(next)!==id)errors.push(`blocked-region-split:${id}:${blockedOwner.get(next)}`);}
    const decorationCells=l.decorationCells;
    if(!decorationCells||typeof decorationCells!=='object'||Array.isArray(decorationCells)){errors.push('decorationCells');return{ok:false,errors};}
    if([...decos].sort().join('|')!==Object.keys(decorationCells).sort().join('|'))errors.push('decoration-id-set');
    const decorationSeen=new Set();
    for(const id of decos){
      const cell=decorationCells[id];
      if(!cellInV1Grid(cell,grid)){errors.push(`${id}:bounds`);continue;}
      const key=keyXY(cell[0],cell[1]);
      if(occupied.has(key)||blockedSeen.has(key)||decorationSeen.has(key))errors.push(`${id}:overlap`);
      decorationSeen.add(key);
    }
    const covered=occupied.size+blockedSeen.size+decorationSeen.size;
    if(covered!==grid.width*grid.height)errors.push(`coverage:${covered}/${grid.width*grid.height}`);
    const parameters=maze?.generation?.parameters;
    if(parameters){
      if(Number(parameters.gridWidth)!==grid.width||Number(parameters.gridHeight)!==grid.height)errors.push('generation-grid');
      if(Number(parameters.branchCount)!==branches.length)errors.push('branchCount');
      if(Number(parameters.branchMin)>Number(parameters.branchMax))errors.push('branch-range');
      if(Number(parameters.fillerMin)>Number(parameters.fillerMax))errors.push('filler-range');
    }
  }catch(error){errors.push(`exception:${error.message}`);}
  return{ok:errors.length===0,errors};
}

function migrateLegacyStructureToV1(project){const seg=project.structure.segments;return{mainSegmentIds:clone(project.structure.correctRoute),branches:project.structure.branches.map((b,index)=>({id:b.branchId||padId('B',index+1),afterMainId:b.afterSegmentId,wrongSegmentId:b.wrongNextSegmentId})),fillerSegmentIds:(project.structure.isolatedRoutes||[]).flatMap(route=>route.segments).filter((id,index,array)=>array.indexOf(id)===index),decorationIds:Object.keys(project.structure.decorations||{}).sort()};}
function migrateLegacyLayoutToV1(project){return{start:clone(project.layout.start),goal:clone(project.layout.goal),segmentCells:clone(project.layout.segmentCells),decorationCells:clone(project.layout.decorationCells||{}),blockedRegions:Object.fromEntries((project.layout.blockedRegions||[]).map((r,index)=>[r.id||padId('D',index+1),{cells:clone(r.cells)}]))};}
function currentPresetId(){if(typeof document==='undefined')return null;const id=document.getElementById('mazePreset')?.value;return id&&id!=='custom'&&!id.startsWith('user:')?id:null;}
function makeGeneration(config,createdAt,strategy='classic-dense',presetId=undefined){const resolvedPresetId=presetId===undefined?currentPresetId():presetId;return{algorithmId:'classic-v0.12-generator',algorithmVersion:'0.12.0',strategyUsed:strategy,seed:String(config.seed),presetId:resolvedPresetId,parameters:{gridWidth:config.width,gridHeight:config.height,mainTarget:config.mainTarget,branchCount:config.branchCount,branchMin:config.branchMin,branchMax:config.branchMax,targetDensity:config.targetDensity,irregularity:config.irregularity,fillUnused:config.fillUnused,fillerMin:config.fillerMin,fillerMax:config.fillerMax,qualityAttempts:config.qualityAttempts},generatedAt:createdAt};}
function buildV1FromLegacyProject(project,config,creative,revision,projectName='文章迷路（仮）'){
  const now=project.meta.createdAt||new Date().toISOString();
  return{documentType:'maze-project',formatVersion:V1_FORMAT,projectId:project.projectId,projectName,createdWith:{appId:APP_ID,appVersion:APP_VERSION},timestamps:{createdAt:now,updatedAt:now},maze:{revision,generation:makeGeneration(config,now,'legacy-import',null),structure:migrateLegacyStructureToV1(project),layout:migrateLegacyLayoutToV1(project)},creativeRequest:clone(creative),writingRules:clone(WRITING_RULES),content:null,attribution:{author:project.meta.author||''},presentation:migrateLegacyPresentationToV1(project),aiState:{lastRequest:null,lastResultImport:null}};
}
function inferCreativeFromLegacy(project){const b=project.puzzleBrief||{},parts=[];if(b.theme)parts.push(b.theme);if(b.correctRouteInstruction&&b.correctRouteInstruction!==WRITING_RULES.semanticGuidance.mainRoute)parts.push(b.correctRouteInstruction);return{requestText:parts.join(' ').slice(0,4000),contentRestrictions:Array.isArray(b.contentRestrictions)?[...new Set(b.contentRestrictions)].slice(0,30):[]};}
function migrateLegacyProjectToV1(project){const valid=validateLegacyProjectV050(project);if(!valid.ok)throw new Error(valid.errors.join(','));const seg=project.structure.segments,stats=legacyProjectStats(project),wrong=Object.values(seg).filter(s=>s.kind==='wrong').map(s=>s.requiredLength),fill=Object.values(seg).filter(s=>s.kind==='filler').map(s=>s.requiredLength),now=new Date().toISOString(),creative=inferCreativeFromLegacy(project),params={width:project.grid.width,height:project.grid.height,mainTarget:stats.main,branchCount:project.structure.branches.length,branchMin:Math.min(...wrong),branchMax:Math.max(...wrong),targetDensity:Math.max(40,Math.min(100,stats.playUsage)),irregularity:90,fillUnused:fill.length>0,fillerMin:fill.length?Math.max(2,Math.min(...fill)):2,fillerMax:fill.length?Math.max(...fill):36,qualityAttempts:120,seed:`legacy-${project.projectId}`};const v=buildV1FromLegacyProject(project,params,creative,Number(project.structureRevision)||1);v.maze.generation.algorithmId='legacy-v0.12-import';v.maze.generation.strategyUsed='legacy-import';v.maze.generation.presetId=null;v.timestamps.updatedAt=now;if(project.text?.textBySegment){v.content={title:project.text.titleProposal||project.meta.title||'文章迷路',contentDesign:{theme:project.puzzleBrief?.theme||creative.requestText||'旧プロジェクトから移行した文章迷路',writerPersona:project.puzzleBrief?.writerPersona||'旧プロジェクトから移行した文章の執筆者',mainRoutePlan:project.puzzleBrief?.correctRouteInstruction||WRITING_RULES.semanticGuidance.mainRoute,wrongRouteApproach:project.puzzleBrief?.wrongRouteInstruction||WRITING_RULES.semanticGuidance.wrongRoutes,fillerApproach:WRITING_RULES.semanticGuidance.fillers},textBySegment:clone(project.text.textBySegment),decorationTextById:clone(project.text.decorationTextById||{}),source:{type:'human',importedAt:now}};}return v;}
function setV1Project(project){state.projectV1=clone(project);state.currentRequest=null;state.aiReport=null;state.textReport=null;}
function touchContentAsEdited(){const c=state.projectV1?.content;if(!c)return;const old=c.source||{};c.source={type:'edited',importedAt:new Date().toISOString(),...(old.requestId?{baseRequestId:old.requestId}:{}),...(old.contractHash?{baseContractHash:old.contractHash}:{})};}
function setProjectTitle(value){
  if(!state.projectV1)return;
  state.projectV1.projectName=value;
  if(state.projectV1.content&&state.projectV1.content.title!==value){state.projectV1.content.title=value;touchContentAsEdited();}
  state.projectV1.timestamps.updatedAt=new Date().toISOString();
}
function syncCreativeRequest(invalidate=true){if(!state.projectV1)return;const next=readCreativeRequest(),changed=stableStringify(next)!==stableStringify(state.projectV1.creativeRequest);state.projectV1.creativeRequest=next;if(changed&&invalidate){state.projectV1.aiState.lastRequest=null;state.currentRequest=null;}state.projectV1.timestamps.updatedAt=new Date().toISOString();}
function stableStringify(value){if(value===null||typeof value!=='object')return JSON.stringify(value);if(Array.isArray(value))return '['+value.map(stableStringify).join(',')+']';return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+stableStringify(value[key])).join(',')+'}';}
async function sha256Hex(text){const bytes=new TextEncoder().encode(text);if(globalThis.crypto?.subtle){const hash=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');}return sha256Fallback(bytes);}
function sha256Fallback(bytes){const K=[1116352408,1899447441,3049323471,3921009573,961987163,1508970993,2453635748,2870763221,3624381080,310598401,607225278,1426881987,1925078388,2162078206,2614888103,3248222580,3835390401,4022224774,264347078,604807628,770255983,1249150122,1555081692,1996064986,2554220882,2821834349,2952996808,3210313671,3336571891,3584528711,113926993,338241895,666307205,773529912,1294757372,1396182291,1695183700,1986661051,2177026350,2456956037,2730485921,2820302411,3259730800,3345764771,3516065817,3600352804,4094571909,275423344,430227734,506948616,659060556,883997877,958139571,1322822218,1537002063,1747873779,1955562222,2024104815,2227730452,2361852424,2428436474,2756734187,3204031479,3329325298];const H=[1779033703,3144134277,1013904242,2773480762,1359893119,2600822924,528734635,1541459225],l=bytes.length*8,n=((bytes.length+9+63)>>6)<<6,b=new Uint8Array(n);b.set(bytes);b[bytes.length]=128;const dv=new DataView(b.buffer);dv.setUint32(n-4,l>>>0);dv.setUint32(n-8,Math.floor(l/4294967296));const w=new Uint32Array(64),r=(x,n)=>(x>>>n)|(x<<(32-n));for(let o=0;o<n;o+=64){for(let i=0;i<16;i++)w[i]=dv.getUint32(o+i*4);for(let i=16;i<64;i++){const a=w[i-15],c=w[i-2],s0=r(a,7)^r(a,18)^(a>>>3),s1=r(c,17)^r(c,19)^(c>>>10);w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0}let[a,c,d,e,f,g,h,j]=H;for(let i=0;i<64;i++){const s1=r(f,6)^r(f,11)^r(f,25),ch=(f&g)^(~f&h),t1=(j+s1+ch+K[i]+w[i])>>>0,s0=r(a,2)^r(a,13)^r(a,22),maj=(a&c)^(a&d)^(c&d),t2=(s0+maj)>>>0;j=h;h=g;g=f;f=(e+t1)>>>0;e=d;d=c;c=a;a=(t1+t2)>>>0}H[0]=(H[0]+a)>>>0;H[1]=(H[1]+c)>>>0;H[2]=(H[2]+d)>>>0;H[3]=(H[3]+e)>>>0;H[4]=(H[4]+f)>>>0;H[5]=(H[5]+g)>>>0;H[6]=(H[6]+h)>>>0;H[7]=(H[7]+j)>>>0}return H.map(x=>x.toString(16).padStart(8,'0')).join('')}

function v1SlotInfo(project){const s=project.maze.structure,l=project.maze.layout.segmentCells;return{main:s.mainSegmentIds.map(id=>({id,requiredLength:l[id].length})),branches:s.branches.map(b=>({id:b.id,afterMainId:b.afterMainId,wrongSegment:{id:b.wrongSegmentId,requiredLength:l[b.wrongSegmentId].length}})),fillers:s.fillerSegmentIds.map(id=>({id,requiredLength:l[id].length})),decorations:s.decorationIds.map(id=>({id,kind:'single_kanji',requiredLength:1}))};}
async function makeAiRequest(){if(!state.projectV1)throw new Error('プロジェクト未読込');if(!syncProjectMetadataFromForm())throw new Error('プロジェクト設定が不正です。');syncCreativeRequest(false);const contract={creativeRequest:clone(state.projectV1.creativeRequest),writingRules:clone(state.projectV1.writingRules),slots:v1SlotInfo(state.projectV1)},createdAt=new Date().toISOString(),requestId=`req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,8)}`,contractHash='sha256:'+await sha256Hex(stableStringify(contract));state.currentRequest={documentType:'maze-ai-request',formatVersion:V1_FORMAT,projectId:state.projectV1.projectId,mazeRevision:state.projectV1.maze.revision,requestId,createdAt,contractHash,contract};state.projectV1.aiState.lastRequest={requestId,contractHash,createdAt};state.projectV1.timestamps.updatedAt=createdAt;return state.currentRequest;}
async function ensureAiRequest(){if(!state.projectV1)throw new Error('プロジェクト未読込');if(!syncProjectMetadataFromForm())throw new Error('プロジェクト設定が不正です。');const current=state.currentRequest;if(current&&current.projectId===state.projectV1.projectId&&current.mazeRevision===state.projectV1.maze.revision&&stableStringify(current.contract?.creativeRequest)===stableStringify(state.projectV1.creativeRequest)&&stableStringify(current.contract?.slots)===stableStringify(v1SlotInfo(state.projectV1)))return current;return makeAiRequest();}
function expectedV1Ids(project){const s=project.maze.structure;return{text:[...s.mainSegmentIds,...s.branches.map(b=>b.wrongSegmentId),...s.fillerSegmentIds].sort(),deco:[...s.decorationIds].sort()};}
function hasEmojiV1(text){try{return /[\p{Extended_Pictographic}\u200D\uFE0E\uFE0F]/u.test(text);}catch{return /[\u{1F000}-\u{1FAFF}]/u.test(text);}}
function validateContentCore(project,payload){const errors=[],warnings=[],expected=expectedV1Ids(project),texts=payload?.textBySegment&&typeof payload.textBySegment==='object'&&!Array.isArray(payload.textBySegment)?payload.textBySegment:{},decos=payload?.decorationTextById&&typeof payload.decorationTextById==='object'&&!Array.isArray(payload.decorationTextById)?payload.decorationTextById:{},marks=project.writingRules.textPolicy.terminalPunctuationMarks,l=project.maze.layout.segmentCells;const actualText=Object.keys(texts).sort(),actualDeco=Object.keys(decos).sort();for(const id of expected.text)if(!(id in texts))errors.push(`missing:${id}`);for(const id of actualText)if(!expected.text.includes(id))errors.push(`extra:${id}`);for(const id of expected.deco)if(!(id in decos))errors.push(`decoration-missing:${id}`);for(const id of actualDeco)if(!expected.deco.includes(id))errors.push(`decoration-extra:${id}`);for(const id of expected.text){const value=texts[id];if(typeof value!=='string'){errors.push(`${id}:not-string`);continue;}const normalized=value.normalize('NFC'),len=Array.from(normalized).length,required=l[id]?.length;if(normalized!==value)errors.push(`${id}:not-nfc`);if(len!==required)errors.push(`${id}:length:${len}/${required}`);if(/[\s\u3000]/u.test(normalized))errors.push(`${id}:space`);if(hasEmojiV1(normalized))errors.push(`${id}:emoji`);if((id.startsWith('W')||id.startsWith('F'))&&marks.some(mark=>normalized.endsWith(mark)))warnings.push(`${id}:terminal-punctuation`);}for(const id of expected.deco){const value=decos[id];if(typeof value!=='string'||Array.from(value.normalize('NFC')).length!==1||!isSingleKanji(value.normalize('NFC')))errors.push(`${id}:single-kanji`);}const mainText=project.maze.structure.mainSegmentIds.map(id=>texts[id]||'').join('');if(mainText&&!marks.some(mark=>mainText.endsWith(mark)))warnings.push('mainRoute:terminal-punctuation');return{errors,warnings};}
function validateAiResult(result){const errors=[],warnings=[];if(!state.projectV1)errors.push('project:missing');const stamp=state.projectV1?.aiState?.lastRequest;if(!stamp)errors.push('request:missing');if(!result||typeof result!=='object'||Array.isArray(result))return{ok:false,errors:['result:root'],warnings};const expectedKeys=['documentType','formatVersion','projectId','mazeRevision','requestId','contractHash','contentDesign','title','textBySegment','decorationTextById'];for(const key of expectedKeys)if(!(key in result))errors.push(`missing-field:${key}`);for(const key of Object.keys(result))if(!expectedKeys.includes(key))errors.push(`extra-field:${key}`);if(result.documentType!=='maze-ai-result')errors.push('documentType');if(result.formatVersion!==V1_FORMAT)errors.push('formatVersion');if(result.projectId!==state.projectV1?.projectId)errors.push('projectId');if(result.mazeRevision!==state.projectV1?.maze?.revision)errors.push('mazeRevision');if(result.requestId!==stamp?.requestId)errors.push('requestId');if(result.contractHash!==stamp?.contractHash)errors.push('contractHash');const contentKeys=['theme','writerPersona','mainRoutePlan','wrongRouteApproach','fillerApproach'],design=result.contentDesign;if(!design||typeof design!=='object'||Array.isArray(design))errors.push('contentDesign');else{for(const key of contentKeys)if(typeof design[key]!=='string'||(key!=='fillerApproach'&&!design[key]))errors.push(`contentDesign.${key}`);for(const key of Object.keys(design))if(!contentKeys.includes(key))errors.push(`contentDesign.extra:${key}`);}if(typeof result.title!=='string')errors.push('title:not-string');else{const title=result.title.normalize('NFC'),len=Array.from(title).length,policy=state.projectV1.writingRules.titlePolicy;if(title!==result.title)errors.push('title:not-nfc');if(len<policy.minLength||len>policy.maxLength)errors.push(`title:length:${len}`);if(/[\r\n]/.test(title))errors.push('title:line-break');if(title.includes('\t'))errors.push('title:tab');if(policy.terminalPunctuation==='prefer_omit'&&state.projectV1.writingRules.textPolicy.terminalPunctuationMarks.some(mark=>title.endsWith(mark)))warnings.push('title:terminal-punctuation');}const core=validateContentCore(state.projectV1,result);errors.push(...core.errors);warnings.push(...core.warnings);return{ok:errors.length===0,errors,warnings};}
function integrateAiResult(result){const report=validateAiResult(result);state.aiReport=report;state.textReport=report;if(!report.ok)return false;const now=new Date().toISOString();state.projectV1.projectName=result.title.normalize('NFC');state.projectV1.content={title:state.projectV1.projectName,contentDesign:clone(result.contentDesign),textBySegment:Object.fromEntries(Object.entries(result.textBySegment).map(([id,text])=>[id,text.normalize('NFC')])),decorationTextById:Object.fromEntries(Object.entries(result.decorationTextById).map(([id,text])=>[id,text.normalize('NFC')])),source:{type:'ai',requestId:result.requestId,contractHash:result.contractHash,importedAt:now}};state.projectV1.aiState.lastResultImport={requestId:result.requestId,contractHash:result.contractHash,importedAt:now};state.projectV1.timestamps.updatedAt=now;return true;}
function validateV1Project(project){const errors=[],warnings=[];try{if(project?.documentType!=='maze-project')errors.push('documentType');if(project?.formatVersion!==V1_FORMAT)errors.push('formatVersion');if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(project?.projectId||''))errors.push('projectId');if(typeof project?.projectName!=='string')errors.push('projectName');else{const n=Array.from(project.projectName.normalize('NFC')).length;if(n<2||n>40||/[\r\n\t]/.test(project.projectName))errors.push('projectName:length-or-control');}if(!project?.maze?.structure||!project?.maze?.layout||!project?.maze?.generation)errors.push('maze');if(!project?.creativeRequest||!project?.writingRules||!project?.presentation||!project?.aiState||!project?.attribution)errors.push('project-fields');else{const author=project.attribution?.author;if(typeof author!=='string'||Array.from(author.normalize('NFC')).length>80||/[\r\n\t]/.test(author))errors.push('author');const cr=project.creativeRequest;if(typeof cr.requestText!=='string'||Array.from(cr.requestText).length>4000||!Array.isArray(cr.contentRestrictions)||cr.contentRestrictions.length>30||cr.contentRestrictions.some(x=>typeof x!=='string'||Array.from(x).length>1000))errors.push('creativeRequest');}if(errors.length)return{ok:false,errors,warnings};const mazeReport=validateV1MazeStructureLayout(project);errors.push(...mazeReport.errors.map(x=>`maze:${x}`));if(project.content){if(!project.content.contentDesign||typeof project.content.title!=='string')errors.push('content');const core=validateContentCore(project,project.content);errors.push(...core.errors);warnings.push(...core.warnings);}}catch(error){errors.push(`exception:${error.message}`);}return{ok:errors.length===0,errors,warnings};}
function normalizeLoadedProject(candidate){if(candidate?.documentType==='maze-project'){const report=validateV1Project(candidate);if(!report.ok)throw new Error(report.errors.join(','));return clone(candidate);}if(candidate?.schemaVersion==='0.5.0')return migrateLegacyProjectToV1(candidate);throw new Error('unsupported-format');}
function stripBom(text){return String(text||'').replace(/^\uFEFF/,'');}
async function readFileText(file){try{if(typeof file.text==='function')return stripBom(await file.text());}catch(error){console.warn('File.text failed; using FileReader',error);}return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(reader.error||new Error('file-read'));reader.onload=()=>resolve(stripBom(reader.result));reader.readAsText(file,'utf-8');});}
function safeLibraryPart(value,fallback){const cleaned=String(value??'').normalize('NFC').replace(/[<>:"/\\|?*\u0000-\u001F]/g,'＿').replace(/[. ]+$/g,'').trim();return Array.from(cleaned||fallback).slice(0,80).join('');}
function workFilename(title,author,extension){const safeTitle=safeLibraryPart(title,'文章迷路'),safeAuthor=safeLibraryPart(author,'');return `${safeTitle}${safeAuthor?`(${safeAuthor})`:''}${extension}`;}
function textMazeDataFilename(title,author){return workFilename(title,author,TEXT_MAZE_EXTENSION);}
function currentWorkFilename(extension){const title=state.projectV1?.content?.title||state.projectV1?.projectName||document.getElementById('title')?.value||'文章迷路',author=state.projectV1?.attribution?.author||document.getElementById('author')?.value||'';return workFilename(title,author,extension);}
function createTextMazeDataFromProject(project){
  if(!project)throw new Error('迷路がありません。');
  const report=validateV1Project(project);if(!report.ok)throw new Error(`project:${report.errors.join(',')}`);
  const grid=v1GridSize(project),title=project.content?.title||project.projectName||'文章迷路',author=project.attribution?.author||'';
  const data={documentType:'text-maze-data',formatVersion:TEXT_MAZE_DATA_FORMAT,title,author,maze:{grid:clone(grid),structure:clone(project.maze.structure),layout:clone(project.maze.layout)},text:{textBySegment:clone(project.content?.textBySegment||{}),decorationTextById:clone(project.content?.decorationTextById||{})}};const dataReport=validateTextMazeDataV2(data);if(!dataReport.ok)throw new Error(`textmaze:${dataReport.errors.join(',')}`);return data;
}
function createTextMazeData(){
  if(!state.projectV1)throw new Error('迷路がありません。');
  if(!syncProjectMetadataFromForm())throw new Error('プロジェクト設定が不正です。');
  return createTextMazeDataFromProject(state.projectV1);
}
function isPlainRecord(value){return !!value&&typeof value==='object'&&!Array.isArray(value);}
function exactObjectKeys(value,expected,label,errors){
  if(!isPlainRecord(value)){errors.push(`${label}:not-object`);return false;}
  const allowed=new Set(expected);
  for(const key of expected)if(!(key in value))errors.push(`${label}:missing:${key}`);
  for(const key of Object.keys(value))if(!allowed.has(key))errors.push(`${label}:extra:${key}`);
  return true;
}
function inferredTextMazeGeneration(data,now,sourceFormat=TEXT_MAZE_DATA_FORMAT){
  const s=data.maze.structure,l=data.maze.layout,grid=data.maze.grid;
  const length=id=>Array.isArray(l.segmentCells?.[id])?l.segmentCells[id].length:0;
  const mainLengths=(s.mainSegmentIds||[]).map(length),wrongLengths=(s.branches||[]).map(branch=>length(branch.wrongSegmentId)),fillerLengths=(s.fillerSegmentIds||[]).map(length);
  const main=mainLengths.reduce((sum,n)=>sum+n,0),wrong=wrongLengths.reduce((sum,n)=>sum+n,0),board=Math.max(1,Number(grid.width)*Number(grid.height));
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number(value)||min));
  return{algorithmId:'textmaze-import',algorithmVersion:sourceFormat,strategyUsed:sourceFormat===TEXT_MAZE_DATA_LEGACY_FORMAT?'textmaze-draft1-migration':'textmaze-draft2-import',seed:'textmaze-import',presetId:null,parameters:{gridWidth:Number(grid.width),gridHeight:Number(grid.height),mainTarget:Math.round(clamp(main,20,3000)),branchCount:(s.branches||[]).length,branchMin:Math.round(clamp(wrongLengths.length?Math.min(...wrongLengths):3,3,500)),branchMax:Math.round(clamp(wrongLengths.length?Math.max(...wrongLengths):3,3,1000)),targetDensity:clamp(100*(main+wrong)/board,40,100),irregularity:90,fillUnused:fillerLengths.length>0,fillerMin:Math.round(clamp(fillerLengths.length?Math.min(...fillerLengths):2,2,200)),fillerMax:Math.round(clamp(fillerLengths.length?Math.max(...fillerLengths):36,2,500)),qualityAttempts:120},generatedAt:now};
}
function createV1ProjectFromTextMazeNative(data,sourceFormat=TEXT_MAZE_DATA_FORMAT){
  const now=new Date().toISOString(),projectId=`maze_${Date.now().toString(36)}`,hasText=Object.keys(data.text.textBySegment||{}).length>0||Object.keys(data.text.decorationTextById||{}).length>0;
  return{documentType:'maze-project',formatVersion:V1_FORMAT,projectId,projectName:data.title,createdWith:{appId:APP_ID,appVersion:APP_VERSION},timestamps:{createdAt:now,updatedAt:now},maze:{revision:1,generation:inferredTextMazeGeneration(data,now,sourceFormat),structure:clone(data.maze.structure),layout:clone(data.maze.layout)},creativeRequest:{requestText:'',contentRestrictions:[]},writingRules:clone(WRITING_RULES),content:hasText?{title:data.title,contentDesign:{theme:'文章迷路データから読み込んだ作品',writerPersona:'文章迷路の執筆者',mainRoutePlan:WRITING_RULES.semanticGuidance.mainRoute,wrongRouteApproach:WRITING_RULES.semanticGuidance.wrongRoutes,fillerApproach:WRITING_RULES.semanticGuidance.fillers},textBySegment:clone(data.text.textBySegment||{}),decorationTextById:clone(data.text.decorationTextById||{}),source:{type:'human',importedAt:now}}:null,attribution:{author:data.author},presentation:defaultV1Presentation(),aiState:{lastRequest:null,lastResultImport:null}};
}
function validateTextMazeDataV2(data){
  const errors=[],warnings=[];
  if(!exactObjectKeys(data,['documentType','formatVersion','title','author','maze','text'],'root',errors))return{ok:false,errors,warnings};
  if(data.documentType!=='text-maze-data')errors.push('documentType');
  if(data.formatVersion!==TEXT_MAZE_DATA_FORMAT)errors.push('formatVersion');
  if(typeof data.title!=='string'||!data.title.trim())errors.push('title');else{const normalized=data.title.normalize('NFC'),length=Array.from(normalized).length;if(data.title!==normalized)errors.push('title:not-nfc');if(length<2||length>40)errors.push(`title:length:${length}/2-40`);if(/[\r\n\t]/.test(normalized))errors.push('title:control');}
  if(typeof data.author!=='string')errors.push('author');else{const normalized=data.author.normalize('NFC'),length=Array.from(normalized).length;if(data.author!==normalized)errors.push('author:not-nfc');if(length>80)errors.push(`author:length:${length}/0-80`);if(/[\r\n\t]/.test(normalized))errors.push('author:control');}
  if(!exactObjectKeys(data.maze,['grid','structure','layout'],'maze',errors))return{ok:false,errors,warnings};
  if(!exactObjectKeys(data.maze.grid,['width','height'],'maze.grid',errors))return{ok:false,errors,warnings};
  if(!Number.isInteger(data.maze.grid.width)||data.maze.grid.width<12||data.maze.grid.width>35)errors.push('maze.grid.width');
  if(!Number.isInteger(data.maze.grid.height)||data.maze.grid.height<10||data.maze.grid.height>35)errors.push('maze.grid.height');
  if(!exactObjectKeys(data.maze.structure,['mainSegmentIds','branches','fillerSegmentIds','decorationIds'],'maze.structure',errors))return{ok:false,errors,warnings};
  if(!exactObjectKeys(data.maze.layout,['start','goal','segmentCells','decorationCells','blockedRegions'],'maze.layout',errors))return{ok:false,errors,warnings};
  if(isPlainRecord(data.maze.layout.start))exactObjectKeys(data.maze.layout.start,['cell','side'],'maze.layout.start',errors);
  if(isPlainRecord(data.maze.layout.goal))exactObjectKeys(data.maze.layout.goal,['cell','side'],'maze.layout.goal',errors);
  if(Array.isArray(data.maze.structure.branches))for(let index=0;index<data.maze.structure.branches.length;index++)exactObjectKeys(data.maze.structure.branches[index],['id','afterMainId','wrongSegmentId'],`maze.structure.branches[${index}]`,errors);
  if(!exactObjectKeys(data.text,['textBySegment','decorationTextById'],'text',errors))return{ok:false,errors,warnings};
  if(!isPlainRecord(data.text.textBySegment))errors.push('text.textBySegment');
  if(!isPlainRecord(data.text.decorationTextById))errors.push('text.decorationTextById');
  if(errors.length)return{ok:false,errors,warnings};
  try{
    const project=createV1ProjectFromTextMazeNative(data,TEXT_MAZE_DATA_FORMAT),mazeReport=validateV1MazeStructureLayout(project);
    errors.push(...mazeReport.errors.map(error=>`maze:${error}`));
    const hasText=Object.keys(data.text.textBySegment).length>0||Object.keys(data.text.decorationTextById).length>0;
    if(hasText){const textReport=validateContentCore(project,{textBySegment:data.text.textBySegment,decorationTextById:data.text.decorationTextById});errors.push(...textReport.errors.map(error=>`text:${error}`));warnings.push(...textReport.warnings.map(warning=>`text:${warning}`));}
  }catch(error){errors.push(`exception:${error.message}`);}
  return{ok:errors.length===0,errors,warnings};
}
function validateTextMazeDataDraft1(data){
  const errors=[],warnings=[];
  if(!data||typeof data!=='object'||Array.isArray(data))return{ok:false,errors:['root'],warnings};
  if(data.documentType!=='text-maze-data')errors.push('documentType');if(data.formatVersion!==TEXT_MAZE_DATA_LEGACY_FORMAT)errors.push('formatVersion');if(typeof data.title!=='string'||!data.title.trim())errors.push('title');if(typeof data.author!=='string')errors.push('author');if(!data.maze?.grid||!data.maze?.structure||!data.maze?.layout)errors.push('maze');if(!data.text||typeof data.text!=='object'||Array.isArray(data.text))errors.push('text');if(errors.length)return{ok:false,errors,warnings};
  try{const now=new Date().toISOString(),legacy=ensureLegacyRenderSettings({schemaVersion:'0.5.0',projectId:'library_validation',structureRevision:1,meta:{title:data.title,author:data.author,createdAt:now},puzzleBrief:compatibilityPuzzleBrief({requestText:'',contentRestrictions:[]}),textPolicy:{normalization:'NFC',countUnit:'unicode_code_point',forbidLineBreaks:true,forbidTabs:true,forbidSpaces:true,forbidEmoji:true,terminalPunctuationMarks:clone(WRITING_RULES.textPolicy.terminalPunctuationMarks)},textEndingPolicy:clone(WRITING_RULES.endingPolicy),titlePolicy:clone(WRITING_RULES.titlePolicy),grid:clone(data.maze.grid),structure:clone(data.maze.structure),layout:clone(data.maze.layout),text:{titleProposal:data.title,textBySegment:clone(data.text.textBySegment||{}),decorationTextById:clone(data.text.decorationTextById||{}),importedAt:now,source:'text-maze-data'},render:clone(DEFAULT_RENDER)}),mazeReport=validateLegacyProjectV050(legacy);errors.push(...mazeReport.errors.map(error=>`maze:${error}`));if(Object.keys(legacy.text.textBySegment).length||Object.keys(legacy.text.decorationTextById).length){const textReport=validateLegacyMazeText(legacy,{schemaVersion:'0.5.0',projectId:legacy.projectId,structureRevision:legacy.structureRevision,titleProposal:data.title,textBySegment:legacy.text.textBySegment,decorationTextById:legacy.text.decorationTextById});errors.push(...textReport.errors.map(error=>`text:${error}`));warnings.push(...textReport.warnings.map(warning=>`text:${warning}`));}}catch(error){errors.push(`exception:${error.message}`);}return{ok:errors.length===0,errors,warnings};
}
function migrateTextMazeDraft1ToDraft2(data){
  const report=validateTextMazeDataDraft1(data);if(!report.ok)throw new Error(report.errors.join(','));
  return{documentType:'text-maze-data',formatVersion:TEXT_MAZE_DATA_FORMAT,title:data.title.normalize('NFC'),author:data.author.normalize('NFC'),maze:{grid:clone(data.maze.grid),structure:migrateLegacyStructureToV1({structure:data.maze.structure}),layout:migrateLegacyLayoutToV1({layout:data.maze.layout})},text:{textBySegment:Object.fromEntries(Object.entries(data.text.textBySegment||{}).map(([id,text])=>[id,String(text).normalize('NFC')])),decorationTextById:Object.fromEntries(Object.entries(data.text.decorationTextById||{}).map(([id,text])=>[id,String(text).normalize('NFC')]))}};
}
function normalizeTextMazeData(data){
  if(data?.formatVersion===TEXT_MAZE_DATA_FORMAT){const report=validateTextMazeDataV2(data);if(!report.ok)throw new Error(report.errors.join(','));return clone(data);}
  if(data?.formatVersion===TEXT_MAZE_DATA_LEGACY_FORMAT){const migrated=migrateTextMazeDraft1ToDraft2(data),report=validateTextMazeDataV2(migrated);if(!report.ok)throw new Error(report.errors.join(','));return migrated;}
  throw new Error(`formatVersion:${data?.formatVersion??''}`);
}
function validateTextMazeData(data){
  if(data?.formatVersion===TEXT_MAZE_DATA_FORMAT)return validateTextMazeDataV2(data);
  if(data?.formatVersion===TEXT_MAZE_DATA_LEGACY_FORMAT)return validateTextMazeDataDraft1(data);
  return{ok:false,errors:[`formatVersion:${data?.formatVersion??''}`],warnings:[]};
}
function textMazeDataToV1(data){const sourceFormat=data?.formatVersion,normalized=normalizeTextMazeData(data),project=createV1ProjectFromTextMazeNative(normalized,sourceFormat);const report=validateV1Project(project);if(!report.ok)throw new Error(report.errors.join(','));return project;}

function fillCreativeForm(project){document.getElementById('creativeRequestText').value=project.creativeRequest.requestText||'';document.getElementById('restrictions').value=(project.creativeRequest.contentRestrictions||[]).join('\n');syncWritingPresetSelection();}
function invalidateAiRequestFromUi(){if(!state.projectV1)return;syncCreativeRequest(true);updateUI();}


const WRITING_PRESET_STORAGE_KEY='textMaze.writingPresets.v1';
const WRITING_PRESET_FILE_FORMAT='1.0.0';
const WRITING_PRESET_FILE_EXTENSION='.textmaze-writings';
const SYSTEM_WRITING_PRESETS=Object.freeze({
  blank:Object.freeze({name:'おまかせ（空欄）',description:'文章の希望と内容制限を指定せず、題材は後で相談するか、おまかせにできます。',requestText:'',contentRestrictions:Object.freeze([])}),
  warmFantasy:Object.freeze({name:'心温まるファンタジー',description:'明るい余韻のある幻想物語と、基本的な安全上の制限例です。',requestText:'心温まるファンタジー。小さな不思議をきっかけに主人公が誰かとの絆を深め、明るい余韻で終わる物語。',contentRestrictions:Object.freeze(['暴力的・残酷な表現を使わない','差別的な表現を使わない'])}),
  absurdRomcom:Object.freeze({name:'不条理なラブコメ',description:'会話中心の不条理な恋愛喜劇と、性的・差別的表現の制限例です。',requestText:'日常の常識が少しずつずれていく、不条理なラブコメ。会話のテンポを重視し、最後に小さなどんでん返しを入れる。',contentRestrictions:Object.freeze(['性的に露骨な表現を使わない','登場人物の属性を笑いの対象にしない'])}),
  quietMystery:Object.freeze({name:'静かな日常ミステリー',description:'身近な謎を扱う物語と、暴力・犯罪手口の制限例です。',requestText:'身近な場所で起きた小さな謎を解く、静かな日常ミステリー。犯罪ではなく、観察と会話で真相にたどり着く。',contentRestrictions:Object.freeze(['暴力事件や流血を中心にしない','犯罪手口を具体的に説明しない'])}),
  newspaperReport:Object.freeze({name:'新聞の事件報道風',description:'架空事件の報道風作品と、実在対象・暴力表現の制限例です。',requestText:'架空の町で起きた不可思議な出来事を、新聞の事件報道風に描く物語。客観的な文体の中に少しだけ不思議さを残す。',contentRestrictions:Object.freeze(['実在の人物・団体・事件を題材にしない','暴力的な表現を使わない'])}),
  childrenAdventure:Object.freeze({name:'子ども向け冒険',description:'小学生にも読みやすい冒険と、恐怖・難語の制限例です。',requestText:'小学生にも読みやすい、明るい冒険物語。仲間と協力して困難を解決し、安心できる結末にする。',contentRestrictions:Object.freeze(['怖すぎる表現や残酷な表現を使わない','難しい専門用語を多用しない'])}),
  nearFutureSf:Object.freeze({name:'近未来SF',description:'人物中心の近未来SFと、実在対象・危険手順の制限例です。',requestText:'身近な技術が少し進歩した近未来を舞台に、人とAIの協力を描くSF。技術説明よりも人物の選択を中心にする。',contentRestrictions:Object.freeze(['実在の企業や個人を悪役として描かない','危険な行為の具体的な手順を書かない'])}),
  dialogueComedy:Object.freeze({name:'コメディ会話劇',description:'勘違いが連鎖する会話劇と、下品・属性揶揄の制限例です。',requestText:'勘違いが連鎖する会話中心のコメディ。複数の登場人物の思惑が最後に一つの場面へ収束する。',contentRestrictions:Object.freeze(['下品すぎる表現を使わない','容姿・病気・障害・出自を笑いの対象にしない'])}),
  lingeringGhostStory:Object.freeze({name:'余韻のある怪談',description:'静かな怪談と、身体損壊・実在属性への偏見を避ける制限例です。',requestText:'日常の中に静かな違和感が積み重なる怪談。怪異の正体は断定せず、最後に余韻を残す。',contentRestrictions:Object.freeze(['流血や身体損壊を描写しない','実在の宗教・民族を恐怖の対象にしない'])})
});
let userWritingPresets={};
let applyingWritingPreset=false;
function normalizeWritingPreset(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('設定がオブジェクトではありません。');
  if(typeof value.requestText!=='string')throw new Error('requestTextが文字列ではありません。');
  if(!Array.isArray(value.contentRestrictions)||value.contentRestrictions.some(item=>typeof item!=='string'))throw new Error('contentRestrictionsが文字列配列ではありません。');
  const requestText=value.requestText.normalize('NFC').slice(0,4000);
  const contentRestrictions=[...new Set(value.contentRestrictions.map(item=>item.normalize('NFC').trim()).filter(Boolean))].slice(0,30);
  if(contentRestrictions.some(item=>Array.from(item).length>1000))throw new Error('内容制限の1項目が長すぎます。');
  if(contentRestrictions.join('\n').length>12000)throw new Error('内容制限の合計が長すぎます。');
  return{requestText,contentRestrictions};
}
function captureWritingPresetFromForm(){return normalizeWritingPreset(readCreativeRequest());}
function sameWritingSettings(a,b){try{return stableStringify(normalizeWritingPreset(a))===stableStringify(normalizeWritingPreset(b));}catch{return false;}}
function loadUserWritingPresets(){try{const raw=localStorage.getItem(WRITING_PRESET_STORAGE_KEY),parsed=raw?JSON.parse(raw):{};if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){userWritingPresets={};return;}const loaded={};for(const [rawName,value] of Object.entries(parsed)){try{const name=normalizePresetName(rawName);loaded[name]=normalizeWritingPreset(value);}catch{}}userWritingPresets=loaded;}catch{userWritingPresets={};}}
function saveUserWritingPresets(){try{localStorage.setItem(WRITING_PRESET_STORAGE_KEY,JSON.stringify(userWritingPresets));return true;}catch{return false;}}
function createWritingPresetFile(){const presets={};for(const name of Object.keys(userWritingPresets).sort((a,b)=>a.localeCompare(b,'ja')))presets[name]=normalizeWritingPreset(userWritingPresets[name]);return{documentType:'text-maze-writing-presets',formatVersion:WRITING_PRESET_FILE_FORMAT,presets};}
function validateWritingPresetFile(data){if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('ルートがオブジェクトではありません。');if(data.documentType!=='text-maze-writing-presets')throw new Error('documentTypeが不正です。');if(data.formatVersion!==WRITING_PRESET_FILE_FORMAT)throw new Error(`未対応のformatVersionです: ${data.formatVersion??'なし'}`);if(!data.presets||typeof data.presets!=='object'||Array.isArray(data.presets))throw new Error('presetsが不正です。');const result={};for(const [rawName,value] of Object.entries(data.presets)){const name=normalizePresetName(rawName);result[name]=normalizeWritingPreset(value);}return result;}
function exportUserWritingPresets(){const names=Object.keys(userWritingPresets);if(!names.length){setMessage('保存する文章ユーザープリセットがありません。','warn');return;}downloadJson(createWritingPresetFile(),`文章作成プリセット${WRITING_PRESET_FILE_EXTENSION}`);setMessage(`文章ユーザープリセット ${names.length}件をファイル保存しました。`,'success');}
async function importUserWritingPresetsFile(file){const data=JSON.parse(stripJsonFence(await readFileText(file))),incoming=validateWritingPresetFile(data),names=Object.keys(incoming);if(!names.length){setMessage('ファイルに文章ユーザープリセットがありません。','warn');return;}const duplicates=names.filter(name=>Object.prototype.hasOwnProperty.call(userWritingPresets,name));if(duplicates.length&&!window.confirm(`同名の文章ユーザープリセット ${duplicates.length}件を上書きして読み込みますか？`))return;Object.assign(userWritingPresets,incoming);if(!saveUserWritingPresets())setMessage('プリセットは読み込みましたが、ブラウザ内へ保存できませんでした。','warn');rebuildWritingPresetOptions(`user:${names[0]}`);applyWritingPreset(`user:${names[0]}`);setMessage(`文章ユーザープリセット ${names.length}件を読み込みました。`,'success');}
function rebuildWritingPresetOptions(selectedValue='blank'){const select=document.getElementById('writingPreset');if(!select)return;select.innerHTML='';const systemGroup=document.createElement('optgroup');systemGroup.label='システムプリセット';for(const [id,preset] of Object.entries(SYSTEM_WRITING_PRESETS)){const option=document.createElement('option');option.value=id;option.textContent=preset.name;systemGroup.appendChild(option);}select.appendChild(systemGroup);const names=Object.keys(userWritingPresets).sort((a,b)=>a.localeCompare(b,'ja'));if(names.length){const userGroup=document.createElement('optgroup');userGroup.label='ユーザープリセット';for(const name of names){const option=document.createElement('option');option.value=`user:${name}`;option.textContent=name;userGroup.appendChild(option);}select.appendChild(userGroup);}const custom=document.createElement('option');custom.value='custom';custom.textContent='カスタム';select.appendChild(custom);select.value=[...select.options].some(option=>option.value===selectedValue)?selectedValue:'blank';updateWritingPresetControls();}
function writingPresetEntryForValue(value){if(value&&SYSTEM_WRITING_PRESETS[value]){const preset=SYSTEM_WRITING_PRESETS[value];return{kind:'system',name:preset.name,description:preset.description,settings:preset};}if(value?.startsWith('user:')){const name=value.slice(5),settings=userWritingPresets[name];return settings?{kind:'user',name,description:'保存した文章作成ユーザープリセット。',settings}:null;}return null;}
function updateWritingPresetControls(){const value=document.getElementById('writingPreset')?.value||'',add=document.getElementById('addWritingPresetBtn'),remove=document.getElementById('deleteWritingPresetBtn'),status=document.getElementById('writingPresetStatus'),entry=writingPresetEntryForValue(value);if(add)add.disabled=value!=='custom';if(remove)remove.disabled=!value.startsWith('user:');if(status)status.textContent=entry?`「${entry.name}」: ${entry.description}`:'現在の文章希望と内容制限は保存済みプリセットと一致しません。';}
function applyWritingPreset(value){const entry=writingPresetEntryForValue(value);if(!entry){syncWritingPresetSelection();return;}applyingWritingPreset=true;const normalized=normalizeWritingPreset(entry.settings);document.getElementById('creativeRequestText').value=normalized.requestText;document.getElementById('restrictions').value=normalized.contentRestrictions.join('\n');applyingWritingPreset=false;const select=document.getElementById('writingPreset');if(select)select.value=value;updateWritingPresetControls();invalidateAiRequestFromUi();}
function syncWritingPresetSelection(){if(applyingWritingPreset)return;const select=document.getElementById('writingPreset');if(!select)return;const current=captureWritingPresetFromForm();let matched='custom';for(const [id,preset] of Object.entries(SYSTEM_WRITING_PRESETS))if(sameWritingSettings(current,preset)){matched=id;break;}if(matched==='custom')for(const [name,preset] of Object.entries(userWritingPresets))if(sameWritingSettings(current,preset)){matched=`user:${name}`;break;}select.value=[...select.options].some(option=>option.value===matched)?matched:'custom';updateWritingPresetControls();}
function addCurrentWritingPreset(){if(document.getElementById('writingPreset')?.value!=='custom')return;let name=window.prompt('文章ユーザープリセット名を入力してください。','お気に入り');if(name===null)return;try{name=normalizePresetName(name);}catch(error){setMessage(error.message,'warn');return;}if(Object.prototype.hasOwnProperty.call(userWritingPresets,name)&&!window.confirm(`「${name}」を上書きしますか？`))return;try{userWritingPresets[name]=captureWritingPresetFromForm();}catch(error){setMessage(`文章プリセットを追加できません: ${error.message}`,'error');return;}if(!saveUserWritingPresets()){setMessage('ブラウザへ文章プリセットを保存できませんでした。','error');return;}rebuildWritingPresetOptions(`user:${name}`);document.getElementById('writingPreset').value=`user:${name}`;updateWritingPresetControls();setMessage(`文章プリセット「${name}」を追加しました。`,'success');}
function deleteCurrentWritingPreset(){const select=document.getElementById('writingPreset');if(!select?.value?.startsWith('user:'))return;const name=select.value.slice(5);if(!window.confirm(`文章プリセット「${name}」を削除しますか？`))return;delete userWritingPresets[name];saveUserWritingPresets();rebuildWritingPresetOptions('custom');syncWritingPresetSelection();setMessage(`文章プリセット「${name}」を削除しました。`,'success');}


const GENERATION_PRESET_STORAGE_KEY='textMaze.generationPresets.v1';
const GENERATION_PRESET_FILE_FORMAT='1.0.0';
const GENERATION_PRESET_FILE_EXTENSION='.textmaze-generations';
const GENERATION_PRESET_FIELD_IDS=Object.freeze({
  width:'gridWidth',height:'gridHeight',mainTarget:'mainTarget',branchCount:'branchCount',branchMin:'branchMin',branchMax:'branchMax',
  targetDensity:'targetDensity',irregularity:'irregularity',fillUnused:'fillUnused',fillerMin:'fillerMin',fillerMax:'fillerMax',qualityAttempts:'qualityAttempts'
});
const PRESET_FIELD_IDS=GENERATION_PRESET_FIELD_IDS;
const GENERATION_PRESET_FIELDS=Object.freeze(Object.keys(GENERATION_PRESET_FIELD_IDS));
const GENERATION_PRESET_DEFAULTS=Object.freeze({targetDensity:88,irregularity:100,fillUnused:true,fillerMin:2,fillerMax:36,qualityAttempts:120});
const MAZE_PRESETS = Object.freeze({
  compactLandscape:Object.freeze({name:'横長 4:3・コンパクト',description:'24×18の横長盤面。比較的短い文章向けです。',...GENERATION_PRESET_DEFAULTS,width:24,height:18,mainTarget:200,branchCount:6,branchMin:16,branchMax:40}),
  standardLandscape:Object.freeze({name:'横長 4:3・標準',description:'28×20の横長盤面。標準的な文章量向けです。',...GENERATION_PRESET_DEFAULTS,width:28,height:20,mainTarget:260,branchCount:7,branchMin:18,branchMax:45}),
  compactSquare:Object.freeze({name:'正方形・コンパクト',description:'21×21の正方形盤面。起動時の標準設定です。',...GENERATION_PRESET_DEFAULTS,width:21,height:21,mainTarget:205,branchCount:6,branchMin:16,branchMax:40}),
  standardSquare:Object.freeze({name:'正方形・標準',description:'24×24の正方形盤面。やや長い文章向けです。',...GENERATION_PRESET_DEFAULTS,width:24,height:24,mainTarget:260,branchCount:7,branchMin:18,branchMax:45}),
  compactPortrait:Object.freeze({name:'縦長 9:16・コンパクト',description:'16×28の縦長盤面。縦長画像向けのコンパクト設定です。',...GENERATION_PRESET_DEFAULTS,width:16,height:28,mainTarget:205,branchCount:6,branchMin:16,branchMax:40}),
  standardPortrait:Object.freeze({name:'縦長 9:16・標準',description:'18×32の縦長盤面。縦長画像向けの標準設定です。',...GENERATION_PRESET_DEFAULTS,width:18,height:32,mainTarget:260,branchCount:7,branchMin:18,branchMax:45}),
  simplePortrait:Object.freeze({name:'簡易版',description:'13×17の小さな縦長盤面。日々の短い文章迷路向けです。',...GENERATION_PRESET_DEFAULTS,width:13,height:17,mainTarget:100,branchCount:3,branchMin:12,branchMax:36,fillerMax:24})
});
let userMazePresets={};
let applyingMazePreset=false;
function normalizeGenerationSettingValue(key,value){if(key==='fillUnused')return !!value;return Number(value);}
function captureGenerationPresetFromForm(){const result={};for(const [key,id] of Object.entries(GENERATION_PRESET_FIELD_IDS)){const el=document.getElementById(id);result[key]=key==='fillUnused'?!!el?.checked:normalizeGenerationSettingValue(key,el?.value);}return result;}
function normalizeGenerationPresetSettings(settings){const result={};for(const key of GENERATION_PRESET_FIELDS)result[key]=normalizeGenerationSettingValue(key,settings?.[key]);return result;}
function sameGenerationSettings(a,b){return GENERATION_PRESET_FIELDS.every(key=>normalizeGenerationSettingValue(key,a?.[key])===normalizeGenerationSettingValue(key,b?.[key]));}
function validateGenerationPresetSettings(settings,name='プリセット'){
  if(!settings||typeof settings!=='object'||Array.isArray(settings))throw new Error(`「${name}」の設定が不正です。`);
  const missing=GENERATION_PRESET_FIELDS.filter(key=>!(key in settings));if(missing.length)throw new Error(`「${name}」に不足項目があります: ${missing.join(', ')}`);
  const v=normalizeGenerationPresetSettings(settings),integerRange=(key,min,max)=>{if(!Number.isInteger(v[key])||v[key]<min||v[key]>max)throw new Error(`「${name}」の${key}が範囲外です。`);};
  integerRange('width',12,35);integerRange('height',10,35);integerRange('mainTarget',20,3000);integerRange('branchCount',1,20);integerRange('branchMin',3,500);integerRange('branchMax',3,1000);integerRange('targetDensity',40,100);integerRange('irregularity',60,130);integerRange('fillerMin',2,200);integerRange('fillerMax',2,500);integerRange('qualityAttempts',10,500);
  if(v.mainTarget>v.width*v.height)throw new Error(`「${name}」のmainTargetが盤面マス数を超えています。`);if(v.branchMax<v.branchMin)throw new Error(`「${name}」のbranchMaxがbranchMin未満です。`);if(v.fillerMax<v.fillerMin)throw new Error(`「${name}」のfillerMaxがfillerMin未満です。`);if(v.irregularity%10!==0)throw new Error(`「${name}」のirregularityは10刻みで指定してください。`);if(v.qualityAttempts%10!==0)throw new Error(`「${name}」のqualityAttemptsは10刻みで指定してください。`);if(typeof settings.fillUnused!=='boolean')throw new Error(`「${name}」のfillUnusedが真偽値ではありません。`);
  return v;
}
function loadUserMazePresets(){try{const raw=localStorage.getItem(GENERATION_PRESET_STORAGE_KEY),parsed=raw?JSON.parse(raw):{};if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){userMazePresets={};return;}const loaded={};for(const [rawName,settings] of Object.entries(parsed)){try{const name=normalizePresetName(rawName);loaded[name]=validateGenerationPresetSettings(settings,name);}catch{}}userMazePresets=loaded;}catch{userMazePresets={};}}
function saveUserMazePresets(){try{localStorage.setItem(GENERATION_PRESET_STORAGE_KEY,JSON.stringify(userMazePresets));return true;}catch{return false;}}
function createMazePresetFile(){const presets={};for(const name of Object.keys(userMazePresets).sort((a,b)=>a.localeCompare(b,'ja')))presets[name]=validateGenerationPresetSettings(userMazePresets[name],name);return{documentType:'text-maze-generation-presets',formatVersion:GENERATION_PRESET_FILE_FORMAT,presets};}
function validateMazePresetFile(data){if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('ルートがオブジェクトではありません。');if(data.documentType!=='text-maze-generation-presets')throw new Error('documentTypeが不正です。');if(data.formatVersion!==GENERATION_PRESET_FILE_FORMAT)throw new Error(`未対応のformatVersionです: ${data.formatVersion??'なし'}`);if(!data.presets||typeof data.presets!=='object'||Array.isArray(data.presets))throw new Error('presetsが不正です。');const result={};for(const [rawName,settings] of Object.entries(data.presets)){const name=normalizePresetName(rawName);result[name]=validateGenerationPresetSettings(settings,name);}return result;}
function exportUserMazePresets(){const names=Object.keys(userMazePresets);if(!names.length){setMessage('保存する迷路ユーザープリセットがありません。','warn');return;}downloadJson(createMazePresetFile(),`文章迷路生成プリセット${GENERATION_PRESET_FILE_EXTENSION}`);setMessage(`迷路ユーザープリセット ${names.length}件をファイル保存しました。`,'success');}
async function importUserMazePresetsFile(file){const data=JSON.parse(stripJsonFence(await readFileText(file))),incoming=validateMazePresetFile(data),names=Object.keys(incoming);if(!names.length){setMessage('ファイルに迷路ユーザープリセットがありません。','warn');return;}const duplicates=names.filter(name=>Object.prototype.hasOwnProperty.call(userMazePresets,name));if(duplicates.length&&!window.confirm(`同名の迷路ユーザープリセット ${duplicates.length}件を上書きして読み込みますか？`))return;Object.assign(userMazePresets,incoming);if(!saveUserMazePresets())setMessage('プリセットは読み込みましたが、ブラウザ内へ保存できませんでした。','warn');rebuildMazePresetOptions(`user:${names[0]}`);applyMazePreset(`user:${names[0]}`);setMessage(`迷路ユーザープリセット ${names.length}件を読み込みました。`,'success');}
function rebuildMazePresetOptions(selectedValue){const select=document.getElementById('mazePreset');if(!select)return;select.innerHTML='';const systemGroup=document.createElement('optgroup');systemGroup.label='システムプリセット';for(const [id,preset] of Object.entries(MAZE_PRESETS)){const option=document.createElement('option');option.value=id;option.textContent=preset.name;systemGroup.appendChild(option);}select.appendChild(systemGroup);const names=Object.keys(userMazePresets).sort((a,b)=>a.localeCompare(b,'ja'));if(names.length){const userGroup=document.createElement('optgroup');userGroup.label='ユーザープリセット';for(const name of names){const option=document.createElement('option');option.value=`user:${name}`;option.textContent=name;userGroup.appendChild(option);}select.appendChild(userGroup);}const custom=document.createElement('option');custom.value='custom';custom.textContent='カスタム';select.appendChild(custom);select.value=[...select.options].some(option=>option.value===selectedValue)?selectedValue:'compactSquare';updateMazePresetButtons();}
function mazePresetEntryForValue(value){if(value&&MAZE_PRESETS[value]){const preset=MAZE_PRESETS[value];return{kind:'system',name:preset.name,description:preset.description,settings:preset};}if(value?.startsWith('user:')){const name=value.slice(5),settings=userMazePresets[name];return settings?{kind:'user',name,description:'保存した迷路生成ユーザープリセット。',settings}:null;}return null;}
function updateMazePresetButtons(){const value=document.getElementById('mazePreset')?.value||'',add=document.getElementById('addMazePresetBtn'),remove=document.getElementById('deleteMazePresetBtn');if(add)add.disabled=value!=='custom';if(remove)remove.disabled=!value.startsWith('user:');}
function updateMazePresetStatus(value){const status=document.getElementById('mazePresetStatus'),entry=mazePresetEntryForValue(value);if(!status)return;status.textContent=entry?`「${entry.name}」: ${entry.description}`:'現在の設定は保存済みプリセットと一致しません。';}
function updatePresetSummary(){const select=document.getElementById('mazePreset'),box=document.getElementById('presetSummary');if(!select||!box)return;const entry=mazePresetEntryForValue(select.value),settings=entry?.settings||captureGenerationPresetFromForm();box.textContent=t('presetSummary',{width:settings.width,height:settings.height,main:settings.mainTarget,branches:settings.branchCount,min:settings.branchMin,max:settings.branchMax});updateMazePresetButtons();updateMazePresetStatus(select.value);}
function setAutomaticPreviewSize(height, render=true){
  const zoom=document.getElementById('zoom');if(!zoom)return;
  const min=Number(zoom.min)||14,max=Number(zoom.max)||46;
  const rows=Math.max(1,Number(height)||1);
  const value=Math.max(min,Math.min(max,Math.floor(576/rows)));
  zoom.value=String(value);
  const label=document.getElementById('zoomValue');if(label)label.textContent=String(value);
  if(render&&state.projectV1)renderCanvas(state.projectV1);
}
function applyMazePreset(value){const entry=mazePresetEntryForValue(value);if(!entry){syncMazePresetSelection();return;}applyingMazePreset=true;for(const [key,id] of Object.entries(GENERATION_PRESET_FIELD_IDS)){if(key==='irregularity')continue;setControlValue(id,entry.settings[key]);}setIrregularity(entry.settings.irregularity);applyingMazePreset=false;setAutomaticPreviewSize(entry.settings.height);const select=document.getElementById('mazePreset');if(select)select.value=value;updatePresetSummary();}
function syncMazePresetSelection(){if(applyingMazePreset)return;const current=captureGenerationPresetFromForm(),select=document.getElementById('mazePreset');if(!select)return;let matched='custom';for(const [id,preset] of Object.entries(MAZE_PRESETS))if(sameGenerationSettings(current,preset)){matched=id;break;}if(matched==='custom')for(const [name,settings] of Object.entries(userMazePresets))if(sameGenerationSettings(current,settings)){matched=`user:${name}`;break;}select.value=[...select.options].some(option=>option.value===matched)?matched:'custom';updatePresetSummary();}
function addCurrentMazePreset(){if(document.getElementById('mazePreset')?.value!=='custom')return;let name=window.prompt('迷路ユーザープリセット名を入力してください。','お気に入り');if(name===null)return;try{name=normalizePresetName(name);}catch(error){setMessage(error.message,'warn');return;}if(Object.prototype.hasOwnProperty.call(userMazePresets,name)&&!window.confirm(`「${name}」を上書きしますか？`))return;try{userMazePresets[name]=validateGenerationPresetSettings(captureGenerationPresetFromForm(),name);}catch(error){setMessage(`迷路プリセットを追加できません: ${error.message}`,'error');return;}if(!saveUserMazePresets()){setMessage('ブラウザへ迷路プリセットを保存できませんでした。','error');return;}rebuildMazePresetOptions(`user:${name}`);document.getElementById('mazePreset').value=`user:${name}`;updatePresetSummary();setMessage(`迷路プリセット「${name}」を追加しました。`,'success');}
function deleteCurrentMazePreset(){const select=document.getElementById('mazePreset');if(!select?.value?.startsWith('user:'))return;const name=select.value.slice(5);if(!window.confirm(`迷路プリセット「${name}」を削除しますか？`))return;delete userMazePresets[name];saveUserMazePresets();rebuildMazePresetOptions('custom');syncMazePresetSelection();setMessage(`迷路プリセット「${name}」を削除しました。`,'success');}
function setIrregularity(value){
  const input=document.getElementById('irregularity');if(!input)return;
  const n=Math.max(60,Math.min(130,Math.round(Number(value)/10)*10));input.value=String(Number.isFinite(n)?n:100);
  document.querySelectorAll('[data-irregularity]').forEach(button=>button.classList.toggle('active',Number(button.dataset.irregularity)===Number(input.value)));
  if(!applyingMazePreset)syncMazePresetSelection();
}

function t(key, vars={}) {
  let value = TEXT[key] || key;
  for (const [name,replacement] of Object.entries(vars)) value = value.replaceAll(`{${name}}`, String(replacement));
  return value;
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i=0; i<str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function() {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let q = Math.imul(a ^ a >>> 15, 1 | a);
    q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q;
    return ((q ^ q >>> 14) >>> 0) / 4294967296;
  };
}
function seededRng(seed) { return mulberry32(hashString(String(seed))); }
function randInt(rng, min, max) { return min + Math.floor(rng() * (max - min + 1)); }
function shuffle(arr, rng) {
  const out = arr.slice();
  for (let i=out.length-1; i>0; i--) { const j=Math.floor(rng()*(i+1)); [out[i],out[j]]=[out[j],out[i]]; }
  return out;
}
function padId(prefix, n) { return prefix + String(n).padStart(2,'0'); }
function keyXY(x,y) { return `${x},${y}`; }
function edgeKey(a,b) {
  const ka = Array.isArray(a) ? keyXY(a[0],a[1]) : a;
  const kb = Array.isArray(b) ? keyXY(b[0],b[1]) : b;
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
}
function manhattan(a,b) { return Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]); }
function idx(x,y,w) { return y*w+x; }
function xy(i,w) { return [i%w, Math.floor(i/w)]; }
function neighborsOf(i,w,h) {
  const [x,y] = xy(i,w); const out=[];
  for (const [dx,dy] of DIRS) { const nx=x+dx, ny=y+dy; if(nx>=0&&nx<w&&ny>=0&&ny<h) out.push(idx(nx,ny,w)); }
  return out;
}

function irregularityNumber(value) {
  if(value==='low') return 0;
  if(value==='medium') return 50;
  if(value==='high') return 100;
  const n=Number(value);
  return Number.isFinite(n)?Math.max(0,Math.min(130,n)):90;
}
function irregularityRatio(value) { return Math.max(0,(irregularityNumber(value)-50)/50); }

function distributeGapExtras(gaps,branchTransitions,extra,rng,irregularity) {
  if(extra<=0) return;
  const spread=Math.min(1.05,0.35+0.50*irregularityRatio(irregularity));
  while(extra>0) {
    let best=branchTransitions[0],bestScore=Infinity;
    for(const i of branchTransitions) {
      const score=gaps[i]+rng()*spread*Math.max(1,gaps[i]);
      if(score<bestScore){bestScore=score;best=i;}
    }
    gaps[best]++; extra--;
  }
}

function rectanglePath(uMin,uMax,vMin,vMax,startUSide,startVSide,mode) {
  const path=[];
  if(mode==='column') {
    const us=[];
    if(startUSide==='min') for(let u=uMin;u<=uMax;u++) us.push(u); else for(let u=uMax;u>=uMin;u--) us.push(u);
    for(let i=0;i<us.length;i++) {
      const u=us[i], fromMin=(i%2===0)===(startVSide==='min');
      if(fromMin) for(let v=vMin;v<=vMax;v++) path.push([u,v]); else for(let v=vMax;v>=vMin;v--) path.push([u,v]);
    }
  } else {
    const vs=[];
    if(startVSide==='min') for(let v=vMin;v<=vMax;v++) vs.push(v); else for(let v=vMax;v>=vMin;v--) vs.push(v);
    for(let i=0;i<vs.length;i++) {
      const v=vs[i], fromMin=(i%2===0)===(startUSide==='min');
      if(fromMin) for(let u=uMin;u<=uMax;u++) path.push([u,v]); else for(let u=uMax;u>=uMin;u--) path.push([u,v]);
    }
  }
  return path;
}

function allocateBranchLengths(minLens,maxLens,targetTotal,rng,irregularity) {
  const lens=minLens.slice();
  const minTotal=lens.reduce((a,b)=>a+b,0), maxTotal=maxLens.reduce((a,b)=>a+b,0);
  let remaining=Math.max(0,Math.min(maxTotal,targetTotal)-minTotal);
  const jitter=Math.min(0.72,0.22+0.33*irregularityRatio(irregularity));
  while(remaining>0) {
    let best=-1,bestScore=Infinity;
    for(let i=0;i<lens.length;i++) {
      if(lens[i]>=maxLens[i]) continue;
      const span=Math.max(1,maxLens[i]-minLens[i]);
      const fill=(lens[i]-minLens[i])/span;
      const score=fill+rng()*jitter;
      if(score<bestScore){bestScore=score;best=i;}
    }
    if(best<0) break;
    lens[best]++; remaining--;
  }
  return lens;
}

function mapCanonicalCell(cell,orientation,A,B,reflectU,reflectV) {
  let [u,v]=cell;
  if(reflectU) u=A-1-u;
  if(reflectV) v=B-1-v;
  return orientation==='horizontal'?[u,v]:[v,u];
}

function endpointSide(cell,w,h,preferredAxis) {
  const [x,y]=cell;
  if(preferredAxis==='horizontal') {
    if(x===0) return 'west'; if(x===w-1) return 'east';
    if(y===0) return 'north'; return 'south';
  }
  if(y===0) return 'north'; if(y===h-1) return 'south';
  if(x===0) return 'west'; return 'east';
}


function reversePathRange(path,pos,left,right) {
  while(left<right) {
    const a=path[left],b=path[right];path[left]=b;path[right]=a;pos[a]=right;pos[b]=left;left++;right--;
  }
}

function serpentineHamiltonianPath(w,h) {
  const path=[];
  for(let y=0;y<h;y++) {
    if(y%2===0)for(let x=0;x<w;x++)path.push(idx(x,y,w));
    else for(let x=w-1;x>=0;x--)path.push(idx(x,y,w));
  }
  return path;
}

function boundarySides(cell,w,h) {
  const [x,y]=xy(cell,w),s=[];
  if(x===0)s.push('west');if(x===w-1)s.push('east');if(y===0)s.push('north');if(y===h-1)s.push('south');
  return s;
}
function oppositeSide(side) {return {west:'east',east:'west',north:'south',south:'north'}[side];}
function endpointSidePair(startCell,goalCell,w,h) {
  const a=boundarySides(startCell,w,h),b=boundarySides(goalCell,w,h);
  for(const sa of a)for(const sb of b)if(oppositeSide(sa)===sb)return [sa,sb];
  return null;
}

function backbiteStep(path,pos,w,h,rng) {
  const n=path.length,useStart=rng()<0.5;
  if(useStart) {
    const endpoint=path[0],current=path[1];
    const opts=neighborsOf(endpoint,w,h).filter(v=>v!==current&&pos[v]>1);
    if(!opts.length)return false;
    const j=pos[opts[randInt(rng,0,opts.length-1)]];reversePathRange(path,pos,0,j-1);return true;
  }
  const endpoint=path[n-1],current=path[n-2];
  const opts=neighborsOf(endpoint,w,h).filter(v=>v!==current&&pos[v]<n-2);
  if(!opts.length)return false;
  const j=pos[opts[randInt(rng,0,opts.length-1)]];reversePathRange(path,pos,j+1,n-1);return true;
}

function randomizedBoundaryHamiltonianPath(w,h,rng,irregularity) {
  const path=serpentineHamiltonianPath(w,h),pos=new Int32Array(w*h);
  for(let i=0;i<path.length;i++)pos[path[i]]=i;
  const ratio=irregularityRatio(irregularity);
  const burn=Math.round(900+600*ratio);
  const maxSteps=Math.round(12000+6000*ratio);
  let accepted=0,bestSameSide=null;
  for(let step=0;step<maxSteps;step++) {
    if(backbiteStep(path,pos,w,h,rng))accepted++;
    if(accepted<burn)continue;
    const pair=endpointSidePair(path[0],path.at(-1),w,h);
    if(pair)return {path:path.slice(),startSide:pair[0],goalSide:pair[1],accepted};
    if(!bestSameSide&&boundarySides(path[0],w,h).length&&boundarySides(path.at(-1),w,h).length)bestSameSide=path.slice();
  }
  if(bestSameSide) {
    const a=boundarySides(bestSameSide[0],w,h)[0],b=boundarySides(bestSameSide.at(-1),w,h)[0];
    return {path:bestSameSide,startSide:a,goalSide:b,accepted};
  }
  return null;
}

function buildEarCandidates(path,w,h,minFull,maxFull,margin) {
  const pos=new Int32Array(w*h);for(let i=0;i<path.length;i++)pos[path[i]]=i;
  const out=[];
  for(let cell=0;cell<path.length;cell++) {
    const i=pos[cell];
    for(const n of neighborsOf(cell,w,h)) {
      const j=pos[n];if(i>=j||j-i<=2||i<margin||j>path.length-1-margin)continue;
      const length=j-i-1;if(length<minFull||length>maxFull)continue;
      out.push({i,j,length,center:(i+j)/2});
    }
  }
  return out;
}

function selectEarIntervals(candidates,count,pathLength,targetFull,rng,irregularity,minMainSegment) {
  if(candidates.length<count)return null;
  const ratio=irregularityRatio(irregularity),avg=targetFull/count,beamWidth=Math.round(75+35*ratio),choiceWidth=Math.round(18+10*ratio);
  let states=[{lastEnd:-2,total:0,cost:0,selected:[]}];
  const sorted=candidates.slice().sort((a,b)=>a.i-b.i||a.j-b.j);
  for(let rank=0;rank<count;rank++) {
    const ideal=(rank+1)*pathLength/(count+1),remaining=count-rank-1,next=[];
    for(const state of states) {
      const choices=[];
      for(const c of sorted) {
        if(c.i<=state.lastEnd+1)continue;
        const segmentLength=state.lastEnd<0?c.i+1:c.i-state.lastEnd+1;
        if(segmentLength<minMainSegment)continue;
        const roomAfter=pathLength-c.j;
        if(roomAfter<(remaining+1)*minMainSegment)continue;
        const local=Math.abs(c.center-ideal)*0.07+Math.abs(c.length-avg)*0.82+rng()*(3.5+3.5*ratio);
        choices.push({c,local});
      }
      choices.sort((a,b)=>a.local-b.local);
      for(const {c,local} of choices.slice(0,choiceWidth)) {
        const total=state.total+c.length;
        const optimistic=total+remaining*avg;
        next.push({lastEnd:c.j,total,cost:state.cost+local+Math.abs(optimistic-targetFull)*0.12,selected:[...state.selected,c]});
      }
    }
    if(!next.length)return null;
    next.sort((a,b)=>a.cost-b.cost);
    const unique=[],seen=new Set();
    for(const st of next) {
      const key=`${st.lastEnd}|${Math.round(st.total/2)}`;if(seen.has(key))continue;seen.add(key);unique.push(st);if(unique.length>=beamWidth)break;
    }
    states=unique;
  }
  states=states.filter(st=>pathLength-st.lastEnd>=minMainSegment);
  states.sort((a,b)=>(Math.abs(a.total-targetFull)*2+a.cost)-(Math.abs(b.total-targetFull)*2+b.cost));
  return states[0]?.selected||null;
}

// Phase 4: v1-native generation pipeline. The mature path-search algorithms are preserved,
// but their output is assembled directly as v1 maze structure/layout rather than as a Classic project.
function buildV1GenerationMazeFromCellGeometry(config,mainCells,selected,startSide,goalSide){
  const mainSegmentIds=[],branches=[],segmentCells={};
  let mainStart=0;
  for(let i=0;i<selected.length;i++){
    const mId=padId('M',i+1),wId=padId('W',i+1),bId=padId('B',i+1),entry=selected[i];
    segmentCells[mId]=mainCells.slice(mainStart,entry.pos+1).map(cell=>cell.slice());
    segmentCells[wId]=entry.fullPath.slice(0,entry.length).map(cell=>cell.slice());
    mainSegmentIds.push(mId);
    branches.push({id:bId,afterMainId:mId,wrongSegmentId:wId});
    mainStart=entry.pos+1;
  }
  const finalM=padId('M',selected.length+1);
  segmentCells[finalM]=mainCells.slice(mainStart).map(cell=>cell.slice());
  mainSegmentIds.push(finalM);
  return{
    structure:{mainSegmentIds,branches,fillerSegmentIds:[],decorationIds:[]},
    layout:{
      start:{cell:segmentCells[mainSegmentIds[0]][0].slice(),side:startSide},
      goal:{cell:segmentCells[finalM].at(-1).slice(),side:goalSide},
      segmentCells,
      decorationCells:{},
      blockedRegions:{}
    }
  };
}

function validateGeneratedV1RouteLayout(maze,config){
  const errors=[],s=maze?.structure,l=maze?.layout,grid={width:config.width,height:config.height};
  try{
    if(!s||!l||!Array.isArray(s.mainSegmentIds)||!Array.isArray(s.branches)){return{ok:false,errors:['maze']};}
    const main=s.mainSegmentIds,wrong=s.branches.map(branch=>branch.wrongSegmentId),ids=[...main,...wrong],cells=l.segmentCells||{};
    if(new Set(ids).size!==ids.length)errors.push('segment-ids');
    if(Object.keys(cells).sort().join('|')!==ids.slice().sort().join('|'))errors.push('segment-id-set');
    const occupied=new Map();
    for(const id of ids){
      const path=cells[id];
      if(!Array.isArray(path)||!path.length){errors.push(`${id}:path`);continue;}
      for(let index=0;index<path.length;index++){
        const cell=path[index];
        if(!cellInV1Grid(cell,grid)){errors.push(`${id}:bounds`);continue;}
        const key=keyXY(cell[0],cell[1]);
        if(occupied.has(key))errors.push(`${id}:overlap:${occupied.get(key)}`);else occupied.set(key,id);
        if(index>0&&manhattan(path[index-1],cell)!==1)errors.push(`${id}:continuity`);
      }
    }
    if(main.length<2)errors.push('main-route-size');
    if(main.length&&cells[main[0]]&&!sameCell(l.start?.cell,cells[main[0]][0]))errors.push('start');
    if(main.length&&cells[main.at(-1)]&&!sameCell(l.goal?.cell,cells[main.at(-1)].at(-1)))errors.push('goal');
    if(!endpointOnSide(l.start,grid))errors.push('start-side');
    if(!endpointOnSide(l.goal,grid))errors.push('goal-side');
    for(let index=1;index<main.length;index++){
      const previous=cells[main[index-1]],next=cells[main[index]];
      if(!previous||!next||manhattan(previous.at(-1),next[0])!==1)errors.push(`main-connect:${main[index-1]}:${main[index]}`);
    }
    for(const branch of s.branches){
      const pos=main.indexOf(branch.afterMainId),source=cells[branch.afterMainId],wrongPath=cells[branch.wrongSegmentId];
      if(pos<0||pos>=main.length-1)errors.push(`${branch.id}:after-main`);
      if(!source||!wrongPath||manhattan(source.at(-1),wrongPath[0])!==1)errors.push(`${branch.id}:wrong-connect`);
    }
  }catch(error){errors.push(`exception:${error.message}`);}
  return{ok:errors.length===0,errors};
}

function generatedV1MazeStats(maze,config){
  const s=maze.structure,l=maze.layout,board=config.width*config.height;
  const sum=ids=>ids.reduce((total,id)=>total+(l.segmentCells[id]?.length||0),0);
  const main=sum(s.mainSegmentIds),wrong=sum(s.branches.map(branch=>branch.wrongSegmentId)),filler=sum(s.fillerSegmentIds||[]),play=main+wrong,text=play+filler;
  return{main,wrong,filler,play,total:text,usage:board?100*play/board:0,playUsage:board?100*play/board:0,textUsage:board?100*text/board:0};
}

function freeSpaceMetricsV1Maze(maze,config){
  const w=config.width,h=config.height,n=w*h,used=new Uint8Array(n);
  for(const path of Object.values(maze.layout.segmentCells))for(const [x,y] of path)used[idx(x,y,w)]=1;
  let largest=0,components=0;const seen=new Uint8Array(n);
  for(let i=0;i<n;i++)if(!used[i]&&!seen[i]){
    components++;let size=0;const stack=[i];seen[i]=1;
    while(stack.length){const cur=stack.pop();size++;for(const nx of neighborsOf(cur,w,h))if(!used[nx]&&!seen[nx]){seen[nx]=1;stack.push(nx);}}
    largest=Math.max(largest,size);
  }
  let emptyLines=0;
  for(let y=0;y<h;y++){let any=false;for(let x=0;x<w;x++)if(used[idx(x,y,w)]){any=true;break;}if(!any)emptyLines++;}
  for(let x=0;x<w;x++){let any=false;for(let y=0;y<h;y++)if(used[idx(x,y,w)]){any=true;break;}if(!any)emptyLines++;}
  return{largestFree:largest/n,components,emptyLines:emptyLines/(w+h)};
}

function pathTurnRateV1Maze(maze){
  let turns=0,steps=0;
  for(const path of Object.values(maze.layout.segmentCells))for(let i=2;i<path.length;i++){
    const a=path[i-2],b=path[i-1],c=path[i];steps++;
    if((b[0]-a[0])!==(c[0]-b[0])||(b[1]-a[1])!==(c[1]-b[1]))turns++;
  }
  return steps?turns/steps:0;
}

function denseCandidateV1(config,rng,orientation){
  const A=orientation==='horizontal'?config.width:config.height;
  const B=orientation==='horizontal'?config.height:config.width;
  const k=config.branchCount,silentCount=k%2,transitions=k+silentCount;
  const minInterior=Math.max(1,Math.ceil(config.branchMin/Math.max(1,A-1))),branchMinGap=1+minInterior,minimumCross=k*branchMinGap+silentCount;
  if(B-1<minimumCross)return null;
  let silentIndex=-1;if(silentCount)silentIndex=randInt(rng,0,transitions-1);
  const branchTransitions=[],gaps=Array(transitions).fill(1);
  for(let i=0;i<transitions;i++)if(i!==silentIndex){gaps[i]=branchMinGap;branchTransitions.push(i);}
  distributeGapExtras(gaps,branchTransitions,B-1-gaps.reduce((a,b)=>a+b,0),rng,config.irregularity);
  const lanePos=[0];for(const gap of gaps)lanePos.push(lanePos.at(-1)+gap);
  const mainCanonical=[],branchDefs=[];for(let u=0;u<A;u++)mainCanonical.push([u,0]);
  let currentSide='max';
  for(let tIndex=0;tIndex<transitions;tIndex++){
    const v0=lanePos[tIndex],v1=lanePos[tIndex+1],sideU=currentSide==='max'?A-1:0,connectorStartIndex=mainCanonical.length;
    for(let v=v0+1;v<=v1;v++)mainCanonical.push([sideU,v]);
    if(tIndex!==silentIndex){
      const startVSide=rng()<0.5?'min':'max',branchV=startVSide==='min'?v0+1:v1-1,pos=connectorStartIndex+(branchV-(v0+1));
      const uMin=sideU===0?1:0,uMax=sideU===0?A-1:A-2,startUSide=sideU===0?'min':'max';
      const columnChance=Math.min(0.86,0.48+0.24*irregularityRatio(config.irregularity)),mode=rng()<columnChance?'column':'row';
      const fullPath=rectanglePath(uMin,uMax,v0+1,v1-1,startUSide,startVSide,mode);
      branchDefs.push({pos,fullPath,capacity:fullPath.length});
    }
    if(currentSide==='max')for(let u=A-2;u>=0;u--)mainCanonical.push([u,v1]);else for(let u=1;u<A;u++)mainCanonical.push([u,v1]);
    currentSide=currentSide==='max'?'min':'max';
  }
  if(branchDefs.length!==k)return null;
  const reflectU=rng()<0.5,reflectV=rng()<0.5,mainCells=mainCanonical.map(cell=>mapCanonicalCell(cell,orientation,A,B,reflectU,reflectV));
  const mappedDefs=branchDefs.map(def=>({...def,fullPath:def.fullPath.map(cell=>mapCanonicalCell(cell,orientation,A,B,reflectU,reflectV))}));
  const minLens=mappedDefs.map(()=>config.branchMin),maxLens=mappedDefs.map(def=>Math.min(config.branchMax,def.capacity));
  if(maxLens.some((value,index)=>value<minLens[index]))return null;
  const desiredUsed=Math.round(config.width*config.height*config.targetDensity/100),lengths=allocateBranchLengths(minLens,maxLens,desiredUsed-mainCells.length,rng,config.irregularity);
  const selected=mappedDefs.map((def,index)=>({pos:def.pos,fullPath:def.fullPath,length:lengths[index]})).sort((a,b)=>a.pos-b.pos);
  const maze=buildV1GenerationMazeFromCellGeometry(config,mainCells,selected,endpointSide(mainCells[0],config.width,config.height,orientation),endpointSide(mainCells.at(-1),config.width,config.height,orientation));
  return validateGeneratedV1RouteLayout(maze,config).ok?maze:null;
}

function generateBandedDenseMazeV1(config){
  const baseRng=seededRng(`${config.seed}|dense|${config.width}x${config.height}|${config.mainTarget}|${config.branchCount}|${config.branchMin}-${config.branchMax}|${config.targetDensity}|${config.irregularity}`);
  let best=null;const attempts=Math.max(10,Math.min(config.qualityAttempts||120,500));
  for(let attempt=0;attempt<attempts;attempt++){
    const rng=mulberry32(Math.floor(baseRng()*0xffffffff)>>>0),orientations=shuffle(['horizontal','vertical'],rng);
    for(const orientation of orientations){
      const maze=denseCandidateV1(config,rng,orientation);if(!maze)continue;
      const stats=generatedV1MazeStats(maze,config),free=freeSpaceMetricsV1Maze(maze,config),turnRate=pathTurnRateV1Maze(maze);
      const densityError=Math.abs(stats.usage-config.targetDensity)/100,mainError=Math.abs(stats.main-config.mainTarget)/Math.max(1,config.mainTarget);
      const score=densityError*18+mainError*2.6+free.largestFree*2.2+free.emptyLines*3-turnRate*0.55+rng()*0.002;
      if(!best||score<best.score)best={maze,score};
    }
  }
  if(best)return best.maze;
  throw new Error('DENSE_GENERATION_FAILED');
}

function buildEarMazeV1(config,hPath,intervals,startSide,goalSide,rng){
  const N=config.width*config.height,sorted=intervals.slice().sort((a,b)=>a.i-b.i),mainIndices=[],defs=[];
  let cursor=0;
  for(const interval of sorted){
    for(let q=cursor;q<=interval.i;q++)mainIndices.push(hPath[q]);
    defs.push({pos:mainIndices.length-1,fullPath:hPath.slice(interval.i+1,interval.j),capacity:interval.length});cursor=interval.j;
  }
  for(let q=cursor;q<hPath.length;q++)mainIndices.push(hPath[q]);
  const desiredUsed=Math.round(N*config.targetDensity/100),minLens=defs.map(()=>config.branchMin),maxLens=defs.map(def=>Math.min(config.branchMax,def.capacity));
  if(maxLens.some((value,index)=>value<minLens[index]))return null;
  const lengths=allocateBranchLengths(minLens,maxLens,desiredUsed-mainIndices.length,rng,config.irregularity),mainCells=mainIndices.map(index=>xy(index,config.width));
  const selected=defs.map((def,index)=>({pos:def.pos,fullPath:def.fullPath.map(value=>xy(value,config.width)),length:lengths[index]}));
  return buildV1GenerationMazeFromCellGeometry(config,mainCells,selected,startSide,goalSide);
}

function generateChordDenseMazeV1(config){
  const N=config.width*config.height,k=config.branchCount,desiredFull=Math.max(k*config.branchMin,N-config.mainTarget),avgFull=desiredFull/k;
  const unusedPerBranch=Math.max(0,N*(1-config.targetDensity/100)/k),minFull=Math.max(config.branchMin,Math.floor(avgFull-Math.max(12,avgFull*0.42)));
  const maxFull=Math.min(N-3,Math.max(config.branchMax,Math.ceil(avgFull+Math.max(16,unusedPerBranch*1.8,avgFull*0.45))));
  const baseRng=seededRng(`${config.seed}|chord|${config.width}x${config.height}|${config.mainTarget}|${k}|${config.branchMin}-${config.branchMax}|${config.targetDensity}|${config.irregularity}`);
  const pathAttempts=Math.max(3,Math.min(18,Math.ceil((config.qualityAttempts||120)/18))),margin=Math.max(3,Math.floor(N/140));
  let best=null;
  for(let attempt=0;attempt<pathAttempts;attempt++){
    const rng=mulberry32(Math.floor(baseRng()*0xffffffff)>>>0),randomPath=randomizedBoundaryHamiltonianPath(config.width,config.height,rng,config.irregularity);
    if(!randomPath)continue;
    const candidates=buildEarCandidates(randomPath.path,config.width,config.height,minFull,maxFull,margin),minMainSegment=Math.max(7,Math.min(14,Math.floor(config.mainTarget/(k+1)*0.35)));
    const intervals=selectEarIntervals(candidates,k,N,desiredFull,rng,config.irregularity,minMainSegment);if(!intervals)continue;
    const maze=buildEarMazeV1(config,randomPath.path,intervals,randomPath.startSide,randomPath.goalSide,rng);if(!maze||!validateGeneratedV1RouteLayout(maze,config).ok)continue;
    const stats=generatedV1MazeStats(maze,config),free=freeSpaceMetricsV1Maze(maze,config),turnRate=pathTurnRateV1Maze(maze);
    const densityError=Math.abs(stats.usage-config.targetDensity)/100,mainError=Math.abs(stats.main-config.mainTarget)/Math.max(1,config.mainTarget);
    const lengths=maze.structure.branches.map(branch=>maze.layout.segmentCells[branch.wrongSegmentId].length),mean=lengths.reduce((a,b)=>a+b,0)/lengths.length;
    const variance=lengths.reduce((a,b)=>a+(b-mean)*(b-mean),0)/lengths.length;
    const score=densityError*20+mainError*5+free.largestFree*1.8+free.emptyLines*3-turnRate*0.85+Math.sqrt(variance)*0.006+rng()*0.003;
    if(!best||score<best.score)best={maze,score};
  }
  if(best)return best.maze;
  throw new Error('CHORD_DENSE_GENERATION_FAILED');
}

function generateDenseMazeV1(config){
  try{return generateChordDenseMazeV1(config);}catch(error){console.warn('Chord layout fallback:',error);return generateBandedDenseMazeV1(config);}
}

function connectedComponentsFromSet(cellSet,w,h) {
  const components=[],seen=new Set();
  for(const start of cellSet) {
    if(seen.has(start)) continue;
    const queue=[start],component=[];seen.add(start);
    while(queue.length) {
      const cur=queue.pop();component.push(cur);
      for(const n of neighborsOf(cur,w,h)) if(cellSet.has(n)&&!seen.has(n)){seen.add(n);queue.push(n);}
    }
    components.push(component);
  }
  return components;
}


function randomizedSpanningTree(cellSet,w,h,rng) {
  const cells=[...cellSet];
  if(!cells.length)return null;
  const root=cells[Math.floor(rng()*cells.length)],children=new Map(),parent=new Map([[root,null]]),order=[];
  for(const cell of cells)children.set(cell,[]);
  const stack=[root];
  while(stack.length) {
    const current=stack.at(-1),choices=neighborsOf(current,w,h).filter(n=>cellSet.has(n)&&!parent.has(n));
    if(!choices.length){order.push(current);stack.pop();continue;}
    const next=choices[Math.floor(rng()*choices.length)];
    parent.set(next,current);children.get(current).push(next);stack.push(next);
  }
  if(parent.size!==cellSet.size)return null;
  return {root,children,order};
}

function solveTreePathCover(tree) {
  const dp=new Map();
  const better=(candidate,best)=>!best||candidate.covered>best.covered||(candidate.covered===best.covered&&candidate.edges>best.edges);
  for(const node of tree.order) {
    const children=tree.children.get(node)||[],states=[];
    for(let parentSelected=0;parentSelected<=1;parentSelected++) {
      const capacity=2-parentSelected;let best=null;
      for(let mask=0;mask<(1<<children.length);mask++) {
        let selectedCount=0;for(let i=0;i<children.length;i++)if(mask&(1<<i))selectedCount++;
        if(selectedCount>capacity)continue;
        let covered=(parentSelected||selectedCount)?1:0,edges=selectedCount;
        for(let i=0;i<children.length;i++) {
          const selected=(mask&(1<<i))?1:0,childState=dp.get(children[i])[selected];
          covered+=childState.covered;edges+=childState.edges;
        }
        const candidate={covered,edges,mask};if(better(candidate,best))best=candidate;
      }
      states[parentSelected]=best;
    }
    dp.set(node,states);
  }
  const selectedAdj=new Map();
  const addEdge=(a,b)=>{if(!selectedAdj.has(a))selectedAdj.set(a,[]);if(!selectedAdj.has(b))selectedAdj.set(b,[]);selectedAdj.get(a).push(b);selectedAdj.get(b).push(a);};
  const reconstruct=(node,parentSelected)=>{
    const state=dp.get(node)[parentSelected],children=tree.children.get(node)||[];
    for(let i=0;i<children.length;i++) {
      const selected=(state.mask&(1<<i))?1:0;
      if(selected)addEdge(node,children[i]);
      reconstruct(children[i],selected);
    }
  };
  reconstruct(tree.root,0);
  const visited=new Set(),paths=[];
  const endpoints=[...selectedAdj.keys()].filter(node=>selectedAdj.get(node).length===1);
  for(const start of endpoints) {
    if(visited.has(start))continue;
    const path=[];let previous=null,current=start;
    while(current!==null&&!visited.has(current)) {
      path.push(current);visited.add(current);
      const next=(selectedAdj.get(current)||[]).find(node=>node!==previous&&!visited.has(node));
      previous=current;current=next===undefined?null:next;
    }
    if(path.length>=2)paths.push(path);
  }
  return paths;
}

function splitPathBalanced(path,minLength,maxLength) {
  if(path.length<minLength)return [];
  if(path.length<=maxLength)return [path.slice()];
  let chunks=Math.ceil(path.length/maxLength);
  while(chunks>1&&Math.floor(path.length/chunks)<minLength)chunks--;
  if(chunks<=1)return [path.slice()];
  const base=Math.floor(path.length/chunks),extra=path.length%chunks,result=[];let cursor=0;
  for(let i=0;i<chunks;i++) {
    const size=base+(i<extra?1:0);result.push(path.slice(cursor,cursor+size));cursor+=size;
  }
  return result;
}

function findBestFillerPartition(cellSet,w,h,rng,minLength,maxLength) {
  const size=cellSet.size;
  if(size<minLength)return {paths:[],covered:0,residualComponents:1};
  const attempts=Math.max(12,Math.min(64,Math.ceil(size*1.5))),candidates=[];
  for(let attempt=0;attempt<attempts;attempt++) {
    const tree=randomizedSpanningTree(cellSet,w,h,rng);if(!tree)continue;
    const rawPaths=solveTreePathCover(tree),usable=rawPaths.filter(path=>path.length>=minLength),chosen=new Set();
    for(const path of usable)for(const cell of path)chosen.add(cell);
    const residual=new Set([...cellSet].filter(cell=>!chosen.has(cell)));
    const residualComponents=residual.size?connectedComponentsFromSet(residual,w,h).length:0;
    const paths=usable.flatMap(path=>splitPathBalanced(path,minLength,maxLength));
    const covered=paths.reduce((sum,path)=>sum+path.length,0),routeCount=paths.length;
    candidates.push({paths,covered,residualComponents,routeCount});
  }
  candidates.sort((a,b)=>b.covered-a.covered||a.residualComponents-b.residualComponents||a.routeCount-b.routeCount);
  return candidates[0]||{paths:[],covered:0,residualComponents:cellSet.size?1:0};
}

function addFillerRoutesAndResidualsV1(maze,config){
  const w=config.width,h=config.height,N=w*h,rng=seededRng(`${config.seed}|fillers-v3|${w}x${h}|${config.fillerMin}-${config.fillerMax}`),s=maze.structure,l=maze.layout;
  s.fillerSegmentIds=s.fillerSegmentIds||[];s.decorationIds=s.decorationIds||[];l.decorationCells=l.decorationCells||{};l.blockedRegions={};
  const occupied=new Set();for(const path of Object.values(l.segmentCells))for(const [x,y] of path)occupied.add(idx(x,y,w));
  const free=new Set();for(let i=0;i<N;i++)if(!occupied.has(i))free.add(i);
  let fillerNumber=1;
  if(config.fillUnused){
    const components=connectedComponentsFromSet(free,w,h).sort((a,b)=>b.length-a.length);
    for(const component of components){
      const partition=findBestFillerPartition(new Set(component),w,h,rng,config.fillerMin,config.fillerMax);
      for(const chosen of partition.paths){
        const id=padId('F',fillerNumber++),cells=chosen.map(value=>xy(value,w));
        s.fillerSegmentIds.push(id);l.segmentCells[id]=cells;for(const value of chosen)free.delete(value);
      }
    }
  }
  const residualComponents=connectedComponentsFromSet(free,w,h).sort((a,b)=>b.length-a.length);
  let decorationNumber=1,blockedNumber=1;
  for(const component of residualComponents){
    const cells=component.map(value=>xy(value,w)).sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
    if(cells.length===1){const id=padId('K',decorationNumber++);s.decorationIds.push(id);l.decorationCells[id]=cells[0];}
    else{const id=padId('D',blockedNumber++);l.blockedRegions[id]={cells};}
  }
  return maze;
}

function createV1ProjectFromGeneratedMaze(maze,config,brief,creative,revision,projectName='文章迷路（仮）'){
  const now=new Date().toISOString(),presentation=defaultV1Presentation();
  presentation.export.scale=Number(document.getElementById('exportScale')?.value||2);
  return{
    documentType:'maze-project',formatVersion:V1_FORMAT,projectId:brief.projectId,projectName,
    createdWith:{appId:APP_ID,appVersion:APP_VERSION},timestamps:{createdAt:now,updatedAt:now},
    maze:{revision,generation:makeGeneration(config,now),structure:clone(maze.structure),layout:clone(maze.layout)},
    creativeRequest:clone(creative),writingRules:clone(WRITING_RULES),content:null,
    attribution:{author:brief.author||''},presentation,aiState:{lastRequest:null,lastResultImport:null}
  };
}

function generateV1Project(config,brief,creative,revision,projectName='文章迷路（仮）'){
  const maze=addFillerRoutesAndResidualsV1(generateDenseMazeV1(config),config),project=createV1ProjectFromGeneratedMaze(maze,config,brief,creative,revision,projectName);
  const report=validateV1Project(project);
  if(!report.ok)throw new Error(`V1_NATIVE_GENERATION_INVALID:${report.errors.join(',')}`);
  return project;
}


function stripJsonFence(raw) {
  let text=String(raw??'').trim();
  const fenced=text.match(/^```(?:json)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  if(fenced)text=fenced[1].trim();
  return text;
}

const MAZE_BRIEF_FORMAT_VERSION='2.0.0';
const MAZE_BRIEF_KEYS=['theme','writerPersona','correctRouteInstruction','wrongRouteInstruction','contentRestrictions'];
function validateMazeBrief(candidate){
  const errors=[];
  const isObject=value=>value&&typeof value==='object'&&!Array.isArray(value);
  const requireExactKeys=(object,keys,label)=>{
    if(!isObject(object)){errors.push(`${label}:not-object`);return false;}
    const expected=new Set(keys);
    for(const key of keys)if(!(key in object))errors.push(`${label}:missing:${key}`);
    for(const key of Object.keys(object))if(!expected.has(key))errors.push(`${label}:extra:${key}`);
    return true;
  };
  const checkString=(value,label,min,max)=>{
    if(typeof value!=='string'){errors.push(`${label}:not-string`);return;}
    if(value!==value.trim())errors.push(`${label}:outer-space`);
    const length=Array.from(value).length;
    if(length<min||length>max)errors.push(`${label}:length:${length}/${min}-${max}`);
    if(['おまかせ','任せる','未定','あとで決める','tbd','todo','n/a','none'].includes(value.trim().toLowerCase()))errors.push(`${label}:unresolved-placeholder`);
  };
  if(!requireExactKeys(candidate,['briefFormatVersion','puzzleBrief'],'root'))return {ok:false,errors,warnings:[]};
  if(candidate.briefFormatVersion!==MAZE_BRIEF_FORMAT_VERSION)errors.push('briefFormatVersion');
  const brief=candidate.puzzleBrief;
  if(!requireExactKeys(brief,MAZE_BRIEF_KEYS,'puzzleBrief'))return {ok:false,errors,warnings:[]};
  checkString(brief.theme,'theme',1,1200);
  checkString(brief.writerPersona,'writerPersona',1,1200);
  checkString(brief.correctRouteInstruction,'correctRouteInstruction',1,1200);
  checkString(brief.wrongRouteInstruction,'wrongRouteInstruction',1,1200);
  if(!Array.isArray(brief.contentRestrictions))errors.push('contentRestrictions:not-array');
  else{
    if(brief.contentRestrictions.length>20)errors.push('contentRestrictions:max-items');
    const seen=new Set();
    brief.contentRestrictions.forEach((item,index)=>{
      checkString(item,`contentRestrictions[${index}]`,1,300);
      if(seen.has(item))errors.push(`contentRestrictions[${index}]:duplicate`);
      seen.add(item);
    });
  }
  return {ok:errors.length===0,errors,warnings:[]};
}
function codePointArray(text) { return Array.from(String(text).normalize('NFC')); }
function containsForbiddenEmoji(text) {
  for(const ch of Array.from(text)) {
    const cp=ch.codePointAt(0);
    if((cp>=0x1F000&&cp<=0x1FAFF)||(cp>=0x2600&&cp<=0x27BF)||cp===0xFE0E||cp===0xFE0F||cp===0x200D)return true;
  }
  return false;
}
function endsWithAny(text,marks) { return marks.some(mark=>text.endsWith(mark)); }
function isSingleKanji(text){return /^[々〇〆ヶ㐀-䶿一-鿿]$/u.test(text); }
function validateLegacyMazeText(project,candidate) {
  const errors=[],warnings=[],normalizedTextBySegment={},normalizedDecorationTextById={};let normalizedTitleProposal='';
  try {
    if(!project)errors.push('project:missing');
    if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))errors.push('text:root');
    if(errors.length)return {ok:false,errors,warnings,normalizedTitleProposal,normalizedTextBySegment,normalizedDecorationTextById};
    if(candidate.schemaVersion!=='0.5.0')errors.push('schemaVersion');
    if(candidate.projectId!==project.projectId)errors.push(`projectId:${candidate.projectId??''}`);
    if(candidate.structureRevision!==project.structureRevision)errors.push(`structureRevision:${candidate.structureRevision??''}`);
    const titleValue=candidate.titleProposal;
    if(typeof titleValue!=='string'){errors.push('titleProposal:not-string');}
    else {
      normalizedTitleProposal=titleValue.normalize('NFC');
      const titleLength=Array.from(normalizedTitleProposal).length,policy=project.titlePolicy||{minLength:2,maxLength:40,forbidLineBreaks:true,terminalPunctuation:'prefer_omit'};
      if(normalizedTitleProposal!==titleValue)errors.push('titleProposal:not-nfc');
      if(titleLength<policy.minLength||titleLength>policy.maxLength)errors.push(`titleProposal:length:${titleLength}/${policy.minLength}-${policy.maxLength}`);
      if(policy.forbidLineBreaks&&(normalizedTitleProposal.includes('\n')||normalizedTitleProposal.includes('\r')))errors.push('titleProposal:line-break');
      if(normalizedTitleProposal.includes('\t'))errors.push('titleProposal:tab');
      const titleMarks=project.textPolicy?.terminalPunctuationMarks||['。','！','？','!','?'],hasTitleTerminal=endsWithAny(normalizedTitleProposal,titleMarks);
      if(policy.terminalPunctuation==='forbidden'&&hasTitleTerminal)errors.push('titleProposal:terminal-forbidden');
      else if(policy.terminalPunctuation==='prefer_omit'&&hasTitleTerminal)warnings.push('titleProposal:terminal-punctuation');
    }
    const texts=candidate.textBySegment;
    if(!texts||typeof texts!=='object'||Array.isArray(texts)){errors.push('textBySegment');return {ok:false,errors,warnings,normalizedTitleProposal,normalizedTextBySegment,normalizedDecorationTextById};}
    const decorationTexts=candidate.decorationTextById;
    if(!decorationTexts||typeof decorationTexts!=='object'||Array.isArray(decorationTexts)){errors.push('decorationTextById');return {ok:false,errors,warnings,normalizedTitleProposal,normalizedTextBySegment,normalizedDecorationTextById};}
    const segments=project.structure.segments,expected=Object.keys(segments).sort(),actual=Object.keys(texts).sort();
    if(expected.join('|')!==actual.join('|')){
      const missing=expected.filter(id=>!Object.prototype.hasOwnProperty.call(texts,id));
      const extra=actual.filter(id=>!Object.prototype.hasOwnProperty.call(segments,id));
      if(missing.length)errors.push(`missing:${missing.join(',')}`);
      if(extra.length)errors.push(`extra:${extra.join(',')}`);
    }
    const decorations=project.structure.decorations||{},expectedDecorations=Object.keys(decorations).sort(),actualDecorations=Object.keys(decorationTexts).sort();
    if(expectedDecorations.join('|')!==actualDecorations.join('|')){
      const missing=expectedDecorations.filter(id=>!Object.prototype.hasOwnProperty.call(decorationTexts,id));
      const extra=actualDecorations.filter(id=>!Object.prototype.hasOwnProperty.call(decorations,id));
      if(missing.length)errors.push(`decoration-missing:${missing.join(',')}`);
      if(extra.length)errors.push(`decoration-extra:${extra.join(',')}`);
    }
    const policy=project.textPolicy||{},marks=policy.terminalPunctuationMarks||['。','！','？','!','?'];
    for(const id of expected) {
      const value=texts[id];
      if(typeof value!=='string'){errors.push(`${id}:not-string`);continue;}
      const normalized=value.normalize('NFC'),length=Array.from(normalized).length,required=segments[id].requiredLength;
      normalizedTextBySegment[id]=normalized;
      if(normalized!==value)errors.push(`${id}:not-nfc`);
      if(length!==required)errors.push(`${id}:length:${length}/${required}`);
      if(policy.forbidLineBreaks&&(normalized.includes('\n')||normalized.includes('\r')))errors.push(`${id}:line-break`);
      if(policy.forbidTabs&&normalized.includes('\t'))errors.push(`${id}:tab`);
      if(policy.forbidSpaces&&(normalized.includes(' ')||normalized.includes('　')))errors.push(`${id}:space`);
      if(policy.forbidEmoji&&containsForbiddenEmoji(normalized))errors.push(`${id}:emoji`);
    }
    for(const id of expectedDecorations){
      const value=decorationTexts[id];
      if(typeof value!=='string'){errors.push(`${id}:not-string`);continue;}
      const normalized=value.normalize('NFC'),length=Array.from(normalized).length;
      normalizedDecorationTextById[id]=normalized;
      if(normalized!==value)errors.push(`${id}:not-nfc`);
      if(length!==1)errors.push(`${id}:length:${length}/1`);
      if(length===1&&!isSingleKanji(normalized))errors.push(`${id}:not-kanji`);
      if(policy.forbidSpaces&&(normalized.includes(' ')||normalized.includes('　')))errors.push(`${id}:space`);
      if(policy.forbidEmoji&&containsForbiddenEmoji(normalized))errors.push(`${id}:emoji`);
    }
    const ending=project.textEndingPolicy||{};
    const checkRoute=(routeId,kind,ids)=>{
      const text=ids.map(id=>normalizedTextBySegment[id]||'').join(''),rule=ending[kind]?.terminalPunctuation||'natural',has=endsWithAny(text,marks);
      if(rule==='required'&&!has)errors.push(`${routeId}:terminal-required`);
      else if(rule==='forbidden'&&has)errors.push(`${routeId}:terminal-forbidden`);
      else if(rule==='prefer_omit'&&has)warnings.push(`${routeId}:terminal-punctuation`);
      else if(kind==='main'&&rule==='natural'&&!has)warnings.push(`${routeId}:completion-review`);
    };
    checkRoute('correctRoute','main',project.structure.correctRoute);
    for(const route of project.structure.wrongRoutes)checkRoute(route.routeId,'wrong',route.segments);
    for(const route of project.structure.isolatedRoutes||[])checkRoute(route.routeId,'filler',route.segments);
  }catch(err){errors.push(`exception:${err.message}`);}
  return {ok:errors.length===0,errors,warnings,normalizedTitleProposal,normalizedTextBySegment,normalizedDecorationTextById};
}
function legacyCandidateFromProjectText(project) {
  if(!project?.text?.textBySegment)return null;
  return {schemaVersion:'0.5.0',projectId:project.projectId,structureRevision:project.structureRevision,titleProposal:project.text.titleProposal||project.meta?.title||'文章迷路',textBySegment:project.text.textBySegment,decorationTextById:project.text.decorationTextById||{}};
}

function validateLegacyRouteLayout(project) {
  const errors=[];
  try {
    const segments=project.structure.segments;
    const cells=project.layout.segmentCells;
    const ids=Object.keys(segments);
    const occupied=new Map();
    for(const id of ids){
      const segment=segments[id],path=cells[id];
      if(!Array.isArray(path)||path.length!==segment.requiredLength)errors.push(`${id}:length`);
      if((segment.kind==='main'&&!['branch','goal'].includes(segment.endRole))||(segment.kind==='wrong'&&segment.endRole!=='dead_end')||(segment.kind==='filler'&&segment.endRole!=='isolated_end'))errors.push(`${id}:kind-role`);
      if(!Array.isArray(path))continue;
      path.forEach((cell,index)=>{
        if(!Array.isArray(cell)||cell.length!==2||cell[0]<0||cell[1]<0||cell[0]>=project.grid.width||cell[1]>=project.grid.height)errors.push(`${id}:bounds`);
        const key=keyXY(cell[0],cell[1]);
        if(occupied.has(key))errors.push(`${id}:overlap:${occupied.get(key)}`);else occupied.set(key,id);
        if(index>0&&manhattan(path[index-1],cell)!==1)errors.push(`${id}:continuity`);
      });
    }
    if(Object.keys(cells).sort().join('|')!==ids.slice().sort().join('|'))errors.push('segment-id-set');
    const correctRoute=project.structure.correctRoute;
    if(!correctRoute.length)errors.push('correct-route-empty');
    else{
      if(JSON.stringify(project.layout.start.cell)!==JSON.stringify(cells[correctRoute[0]]?.[0]))errors.push('start');
      const last=correctRoute.at(-1);
      if(JSON.stringify(project.layout.goal.cell)!==JSON.stringify(cells[last]?.at(-1)))errors.push('goal');
    }
    const mainIds=ids.filter(id=>segments[id].kind==='main').sort();
    const wrongIds=ids.filter(id=>segments[id].kind==='wrong').sort();
    const fillerIds=ids.filter(id=>segments[id].kind==='filler').sort();
    if(correctRoute.slice().sort().join('|')!==mainIds.join('|'))errors.push('main-route-set');
    const routePosition=new Map(correctRoute.map((id,index)=>[id,index]));
    for(const branch of project.structure.branches){
      if(routePosition.get(branch.correctNextSegmentId)!==routePosition.get(branch.afterSegmentId)+1)errors.push(`${branch.branchId}:order`);
      const source=cells[branch.afterSegmentId]?.at(-1),correct=cells[branch.correctNextSegmentId]?.[0],wrong=cells[branch.wrongNextSegmentId]?.[0];
      if(!source||!correct||manhattan(source,correct)!==1)errors.push(`${branch.branchId}:correct-connect`);
      if(!source||!wrong||manhattan(source,wrong)!==1)errors.push(`${branch.branchId}:wrong-connect`);
    }
    const usedWrong=[];
    for(const route of project.structure.wrongRoutes){
      if(route.segments.at(-1)!==route.terminalSegmentId)errors.push(`${route.routeId}:terminal`);
      const suffix=route.segments.filter(id=>segments[id]?.kind==='wrong');
      usedWrong.push(...suffix);
      if(!suffix.length||segments[route.terminalSegmentId]?.endRole!=='dead_end')errors.push(`${route.routeId}:kind`);
    }
    if(usedWrong.slice().sort().join('|')!==wrongIds.join('|')||new Set(usedWrong).size!==usedWrong.length)errors.push('wrong-route-set');
    const usedFiller=[];
    for(const route of project.structure.isolatedRoutes||[]){
      if(route.segments.at(-1)!==route.terminalSegmentId)errors.push(`${route.routeId}:terminal`);
      for(let index=0;index<route.segments.length;index++){
        const id=route.segments[index];
        usedFiller.push(id);
        if(segments[id]?.kind!=='filler')errors.push(`${route.routeId}:kind`);
        if(index>0&&manhattan(cells[route.segments[index-1]].at(-1),cells[id][0])!==1)errors.push(`${route.routeId}:connect`);
      }
      if(segments[route.terminalSegmentId]?.endRole!=='isolated_end')errors.push(`${route.routeId}:end-role`);
    }
    if(usedFiller.slice().sort().join('|')!==fillerIds.join('|')||new Set(usedFiller).size!==usedFiller.length)errors.push('filler-route-set');
  }catch(error){errors.push(`exception:${error.message}`);}
  return {ok:errors.length===0,errors};
}

function validateLegacyProjectV050(project) {
  const errors=[];
  try {
    if(!project||project.schemaVersion!=='0.5.0')errors.push('schemaVersion');
    if(!project?.meta||typeof project.meta.title!=='string'||typeof project.meta.author!=='string')errors.push('meta');
    const routeValidation=validateLegacyRouteLayout(project);
    errors.push(...routeValidation.errors);
    const occupied=new Set();
    for(const path of Object.values(project.layout.segmentCells))for(const cell of path)occupied.add(keyXY(cell[0],cell[1]));
    const blockedSeen=new Set();
    for(const region of project.layout.blockedRegions||[]){
      if(!Array.isArray(region.cells)||region.cells.length<2)errors.push(`${region.id}:blocked-size`);
      for(const cell of region.cells||[]){
        const key=keyXY(cell[0],cell[1]);
        if(occupied.has(key)||blockedSeen.has(key))errors.push(`${region.id}:overlap`);
        blockedSeen.add(key);
        if(cell[0]<0||cell[1]<0||cell[0]>=project.grid.width||cell[1]>=project.grid.height)errors.push(`${region.id}:bounds`);
      }
    }
    const decorations=project.structure.decorations||{};
    const decorationCells=project.layout.decorationCells||{};
    const decorationIds=Object.keys(decorations).sort();
    if(decorationIds.join('|')!==Object.keys(decorationCells).sort().join('|'))errors.push('decoration-id-set');
    const decorationSeen=new Set();
    for(const id of decorationIds){
      const definition=decorations[id],cell=decorationCells[id];
      if(!Array.isArray(cell)||cell.length!==2){errors.push(`${id}:cell`);continue;}
      const key=keyXY(cell[0],cell[1]);
      if(occupied.has(key)||blockedSeen.has(key)||decorationSeen.has(key))errors.push(`${id}:overlap`);
      decorationSeen.add(key);
      if(cell[0]<0||cell[1]<0||cell[0]>=project.grid.width||cell[1]>=project.grid.height)errors.push(`${id}:bounds`);
      if(definition.kind!=='single_kanji'||definition.requiredLength!==1||!['residual_singleton','manual_decoration'].includes(definition.placementRole))errors.push(`${id}:definition`);
    }
    const covered=occupied.size+blockedSeen.size+decorationSeen.size;
    if(covered!==project.grid.width*project.grid.height)errors.push(`coverage:${covered}`);
    const briefValidation=validateMazeBrief({briefFormatVersion:MAZE_BRIEF_FORMAT_VERSION,puzzleBrief:project.puzzleBrief});
    if(!briefValidation.ok)errors.push(...briefValidation.errors.map(error=>`brief:${error}`));
    if(!project.textEndingPolicy||!project.textPolicy?.terminalPunctuationMarks||!project.titlePolicy)errors.push('text-policy');
    if(!project.render||typeof project.render!=='object')errors.push('render');
    if(project.text){
      const textValidation=validateLegacyMazeText(project,legacyCandidateFromProjectText(project));
      if(!textValidation.ok)errors.push(...textValidation.errors.map(error=>`text:${error}`));
    }
  }catch(error){errors.push(`exception:${error.message}`);}
  return {ok:errors.length===0,errors};
}

function legacyProjectStats(project) {
  const segs=project.structure.segments;let main=0,wrong=0,filler=0;
  for(const s of Object.values(segs)){if(s.kind==='main')main+=s.requiredLength;else if(s.kind==='wrong')wrong+=s.requiredLength;else filler+=s.requiredLength;}
  const residual=(project.layout.blockedRegions||[]).reduce((sum,r)=>sum+r.cells.length,0),decorations=Object.keys(project.structure.decorations||{}).length,board=project.grid.width*project.grid.height;
  const play=main+wrong,text=play+filler;
  return {main,wrong,filler,decorations,total:text,play,branches:project.structure.branches.length,residual,residualRegions:(project.layout.blockedRegions||[]).length,playUsage:100*play/board,textUsage:100*text/board,filledUsage:100*(text+decorations+residual)/board,usage:100*play/board};
}

function readConfig() {
  return {

    targetDensity:Number(document.getElementById('targetDensity').value),
    irregularity:Number(document.getElementById('irregularity').value),
    qualityAttempts:Number(document.getElementById('qualityAttempts').value),
    width:Number(document.getElementById('gridWidth').value),height:Number(document.getElementById('gridHeight').value),
    mainTarget:Number(document.getElementById('mainTarget').value),branchCount:Number(document.getElementById('branchCount').value),
    branchMin:Number(document.getElementById('branchMin').value),branchMax:Number(document.getElementById('branchMax').value),
    fillUnused:document.getElementById('fillUnused').checked,
    fillerMin:Number(document.getElementById('fillerMin').value),fillerMax:Number(document.getElementById('fillerMax').value),
    seed:document.getElementById('seed').value.trim()
  };
}
function readBrief() {
  const creative=readCreativeRequest();
  return {projectId:document.getElementById('projectId').value.trim(),title:document.getElementById('title').value,author:document.getElementById('author').value,puzzleBrief:compatibilityPuzzleBrief(creative)};
}
function validateSettings(config,brief) {
  if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(brief.projectId)) return t('projectIdError');
  if(!Number.isInteger(config.width)||!Number.isInteger(config.height)||config.width<12||config.height<10||config.width>35||config.height>35) return t('invalidSettings');
  if(!Number.isInteger(config.branchCount)||config.branchCount<1||config.branchCount>20) return t('invalidSettings');
  if(!Number.isInteger(config.branchMin)||!Number.isInteger(config.branchMax)||config.branchMin<3||config.branchMax<config.branchMin) return t('invalidSettings');
  if(!Number.isInteger(config.mainTarget)||config.mainTarget<20||config.mainTarget>config.width*config.height) return t('invalidSettings');
  if(!Number.isFinite(config.targetDensity)||config.targetDensity<40||config.targetDensity>100) return t('invalidSettings');
  if(!Number.isInteger(config.qualityAttempts)||config.qualityAttempts<10||config.qualityAttempts>500) return t('invalidSettings');
  if(!Number.isInteger(config.fillerMin)||!Number.isInteger(config.fillerMax)||config.fillerMin<2||config.fillerMax<config.fillerMin||config.fillerMax>500) return t('invalidSettings');
  if(!Number.isFinite(config.irregularity)||config.irregularity<60||config.irregularity>130) return t('invalidSettings');
  if(!config.seed) return t('invalidSettings');
  return null;
}

function setMessage(text,type='') {
  const el=document.getElementById('statusMessage'); el.textContent=text; el.className=`message ${type}`.trim();
}
function renderCanvas(project=state.projectV1) {if(project)renderV1ProjectToCanvas(project,document.getElementById('mazeCanvas'));}

function drawEndpoint(ctx,endpoint,label,isStart,x0,y0,w,h,cell,r) {
  const [x,y]=endpoint.cell,side=endpoint.side,cx=x0+(x+.5)*cell,cy=y0+(y+.5)*cell;
  const gap=Math.max(16,20*(cell/28));
  const edgeOffset=Math.max(3,cell*.1);
  let bx=cx,by=cy,ox=cx,oy=cy;
  if(side==='west'){bx=x0-edgeOffset;by=cy;ox=x0-gap;oy=cy;}
  else if(side==='east'){bx=x0+w*cell+edgeOffset;by=cy;ox=x0+w*cell+gap;oy=cy;}
  else if(side==='north'){bx=cx;by=y0-edgeOffset;ox=cx;oy=y0-gap;}
  else {bx=cx;by=y0+h*cell+edgeOffset;ox=cx;oy=y0+h*cell+gap;}
  ctx.fillStyle=r.endpointColor;ctx.strokeStyle=r.endpointColor;
  if(isStart&&r.showStartArrow!==false)drawArrow(ctx,ox,oy,bx,by,cell);
  else if(!isStart&&r.showGoalArrow!==false)drawArrow(ctx,bx,by,ox,oy,cell);
}
function drawArrow(ctx,x1,y1,x2,y2,cell=28) {
  const angle=Math.atan2(y2-y1,x2-x1),head=Math.max(8,cell*.28);ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.beginPath();ctx.moveTo(x2,y2);ctx.lineTo(x2-head*Math.cos(angle-Math.PI/6),y2-head*Math.sin(angle-Math.PI/6));ctx.lineTo(x2-head*Math.cos(angle+Math.PI/6),y2-head*Math.sin(angle+Math.PI/6));ctx.closePath();ctx.fill();
}
function eraseEndpointOpening(ctx,endpoint,x0,y0,w,h,cell,r){
  const [x,y]=endpoint.cell;
  const wall=Math.max(1.6,cell*.095);
  const bleed=Math.max(1,wall*.7);
  const inset=Math.max(.6,wall*.5);
  if(!r.innerBgTransparent)ctx.fillStyle=r.innerBgColor;
  else if(!r.outerBgTransparent)ctx.fillStyle=r.outerBgColor;
  else{ctx.save();ctx.globalCompositeOperation='destination-out';ctx.fillStyle='rgba(0,0,0,1)';}
  if(endpoint.side==='west')ctx.fillRect(x0-bleed,y0+y*cell+inset,wall+bleed*2,cell-inset*2);
  else if(endpoint.side==='east')ctx.fillRect(x0+w*cell-wall-bleed,y0+y*cell+inset,wall+bleed*2,cell-inset*2);
  else if(endpoint.side==='north')ctx.fillRect(x0+x*cell+inset,y0-bleed,cell-inset*2,wall+bleed*2);
  else ctx.fillRect(x0+x*cell+inset,y0+h*cell-wall-bleed,cell-inset*2,wall+bleed*2);
  if(r.innerBgTransparent&&r.outerBgTransparent)ctx.restore();
}

function escapeHtml(value) { return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }

function updateUI() {
  const v1=state.projectV1;
  const ids=['downloadProjectBtn','downloadTextMazeDataBtn','downloadPngBtn','printBtn','downloadAiRequestBtn','copyAiRequestBtn','applyAiResultBtn'];
  if(!v1){for(const id of ids){const el=document.getElementById(id);if(el)el.disabled=true;}return;}
  const stats=v1ProjectStats(v1),validation=validateV1Project(v1),valid=validation.ok;
  document.getElementById('statMain').textContent=stats.main.toLocaleString();document.getElementById('statBranches').textContent=stats.branches.toLocaleString();document.getElementById('statWrong').textContent=stats.wrong.toLocaleString();document.getElementById('statFiller').textContent=stats.filler.toLocaleString();document.getElementById('statDecorations').textContent=stats.decorations.toLocaleString();document.getElementById('statTextUsage').textContent=`${stats.textUsage.toFixed(1)}%`;document.getElementById('statResidual').textContent=`${stats.residualRegions} / ${stats.residual}`;document.getElementById('statValidation').innerHTML=`<span class="badge ${valid?'ok':'ng'}">${valid?t('validationOk'):t('validationNg')}</span>`;document.getElementById('routeSummary').textContent=t('routeSummary',{main:stats.main,wrong:stats.wrong,filler:stats.filler});
  const structure=v1.maze.structure,layout=v1.maze.layout,content=v1.content;
  const tbody=document.getElementById('segmentTableBody');tbody.innerHTML='';
  for(const id of v1OrderedSegmentIds(v1)){
    const seg=v1SegmentInfo(v1,id),path=layout.segmentCells[id],tr=document.createElement('tr'),kind=seg.kind==='main'?t('kindMain'):seg.kind==='wrong'?t('kindWrong'):t('kindFiller'),role=seg.endRole==='branch'?t('roleBranch'):seg.endRole==='goal'?t('roleGoal'):seg.endRole==='dead_end'?t('roleDead'):t('roleIsolated'),segmentText=content?.textBySegment?.[id]??'';
    tr.innerHTML=`<td class="mono"><strong>${id}</strong></td><td>${kind}</td><td class="mono">${seg.requiredLength}</td><td>${role}</td><td class="mono">[${path[0].join(', ')}]</td><td class="mono">[${path.at(-1).join(', ')}]</td><td>${escapeHtml(segmentText)}</td>`;tbody.appendChild(tr);
  }
  const decorationBody=document.getElementById('decorationTableBody');decorationBody.innerHTML='';
  for(const id of structure.decorationIds){const cell=layout.decorationCells[id],glyph=content?.decorationTextById?.[id]||'',tr=document.createElement('tr');tr.innerHTML=`<td class="mono"><strong>${id}</strong></td><td>${t('residualSingleton')}</td><td class="mono">[${cell.join(', ')}]</td><td>${escapeHtml(glyph||t('decorationMissing'))}</td>`;decorationBody.appendChild(tr);}document.getElementById('decorationSummary').textContent=t('decorationSummary',{count:stats.decorations});
  const residualBody=document.getElementById('residualTableBody');residualBody.innerHTML='';
  for(const [id,region] of Object.entries(layout.blockedRegions||{})){const xs=region.cells.map(c=>c[0]),ys=region.cells.map(c=>c[1]),tr=document.createElement('tr');tr.innerHTML=`<td class="mono"><strong>${id}</strong></td><td>${t('regionBlocked')}</td><td class="mono">${region.cells.length}</td><td class="mono">[${Math.min(...xs)}, ${Math.min(...ys)}]–[${Math.max(...xs)}, ${Math.max(...ys)}]</td><td>未充填領域 ${id}</td>`;residualBody.appendChild(tr);}document.getElementById('residualSummary').textContent=t('residualSummary',{regions:stats.residualRegions,cells:stats.residual});
  fillRenderFormFromV1(v1);renderCanvas(v1);
  document.getElementById('downloadProjectBtn').disabled=!valid;document.getElementById('downloadTextMazeDataBtn').disabled=!valid;document.getElementById('downloadPngBtn').disabled=!valid;document.getElementById('printBtn').disabled=!valid;document.getElementById('downloadAiRequestBtn').disabled=!valid;document.getElementById('copyAiRequestBtn').disabled=!valid;document.getElementById('applyAiResultBtn').disabled=!valid;const stamp=v1.aiState.lastRequest;
  const requestStatus=document.getElementById('aiRequestStatus');requestStatus.textContent=state.currentRequest?`${state.currentRequest.requestId} · ${state.currentRequest.contractHash}`:stamp?`${stamp.requestId} · この依頼に対応する結果JSONを貼り付けられます。`:'迷路生成後、依頼JSONを出力またはコピーしてください。';
  const textStatus=document.getElementById('textImportStatus');if(v1.content){const report=validateContentCore(v1,v1.content);textStatus.textContent=`${t('textReady')} · title: ${v1.content.title} · ${Object.keys(v1.content.textBySegment).length} segments · ${Object.keys(v1.content.decorationTextById||{}).length} decorations${report.warnings.length?` · ${report.warnings.length} 警告`:''}`;}else if(state.aiReport&&!state.aiReport.ok){textStatus.textContent=`不合格: ${formatTextErrors(state.aiReport.errors)}`;}else{textStatus.textContent='requestId、contractHash、区間ID、文字数、禁止文字をアプリ側で検証します。';}
}
function downloadJson(data,filename) {
  const blob=new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function downloadBlob(blob, filename) {
  const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function renderV1ProjectToCanvas(project,targetCanvas,options={}) {
  const canvas=targetCanvas||document.getElementById('mazeCanvas');
  const ctx=canvas.getContext('2d');
  const r=renderSettingsFromV1(project),grid=v1GridSize(project),layout=project.maze.layout,structure=project.maze.structure,kindById=v1SegmentKindMap(project);
  const cellBase=Number(document.getElementById('zoom').value);
  const exportScale=Number(options.scale||1);
  const cell=cellBase*exportScale;
  const titleText=v1WorkTitle(project);
  const authorText=String(project.attribution?.author||'').trim();
  const titleNeed=(r.showTitle&&titleText)?Math.round(r.titleFontSize*1.22*exportScale):0;
  const authorNeed=(r.showAuthor&&authorText)?Math.round(r.authorFontSize*1.35*exportScale):0;
  const margin=Math.max(34*exportScale,Math.round(cell*1.22),titleNeed,authorNeed);
  const cssW=grid.width*cell+margin*2,cssH=grid.height*cell+margin*2;
  const dpr=options.pixelRatio||((typeof window!=='undefined'&&window.devicePixelRatio)||1);
  canvas.width=Math.round(cssW*dpr);canvas.height=Math.round(cssH*dpr);canvas.style.width=`${cssW}px`;canvas.style.height=`${cssH}px`;
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cssW,cssH);
  const mode=options.viewMode||document.getElementById('viewMode').value;
  if(!r.outerBgTransparent){ctx.fillStyle=r.outerBgColor;ctx.fillRect(0,0,cssW,cssH);}
  const x0=margin,y0=margin,w=grid.width,h=grid.height;
  if(!r.innerBgTransparent){ctx.fillStyle=r.innerBgColor;ctx.fillRect(x0,y0,w*cell,h*cell);}
  if(r.showTitle&&titleText){const align=r.titleAlign||'center',pad=Math.max(6*exportScale,cell*.18);let tx=x0+w*cell/2;ctx.textAlign='center';if(align==='left'){ctx.textAlign='left';tx=x0+pad;}else if(align==='right'){ctx.textAlign='right';tx=x0+w*cell-pad;}ctx.textBaseline='middle';ctx.fillStyle=r.titleColor;ctx.font=`${r.titleFontWeight||800} ${Math.max(16,r.titleFontSize*exportScale)}px ${r.titleFontFamily||r.fontFamily}`;ctx.fillText(titleText,tx,margin*.5);}
  const occupied=new Map(),blocked=new Map(),decorations=new Map(),firstById=new Map(),lastById=new Map();
  for(const [id,path] of Object.entries(layout.segmentCells)){firstById.set(id,keyXY(path[0][0],path[0][1]));lastById.set(id,keyXY(path.at(-1)[0],path.at(-1)[1]));for(let i=0;i<path.length;i++)occupied.set(keyXY(path[i][0],path[i][1]),{id,index:i});}
  for(const [regionId,region] of Object.entries(layout.blockedRegions||{}))for(const c of region.cells)blocked.set(keyXY(c[0],c[1]),regionId);
  for(const [id,c] of Object.entries(layout.decorationCells||{}))decorations.set(keyXY(c[0],c[1]),id);
  ctx.strokeStyle=r.gridColor;ctx.lineWidth=Math.max(.5,.5*exportScale);
  for(let x=0;x<=w;x++){ctx.beginPath();ctx.moveTo(x0+x*cell,y0);ctx.lineTo(x0+x*cell,y0+h*cell);ctx.stroke();}
  for(let y=0;y<=h;y++){ctx.beginPath();ctx.moveTo(x0,y0+y*cell);ctx.lineTo(x0+w*cell,y0+y*cell);ctx.stroke();}
  for(const [k,info] of occupied){const [x,y]=k.split(',').map(Number),kind=kindById.get(info.id);let fill=null;if(mode==='structure'||mode==='answer')fill=kind==='main'?r.mainFill:kind==='wrong'?r.wrongFill:r.fillerFill;else if(mode==='labels')fill=kind==='main'?r.mainFill:kind==='wrong'?r.wrongFill:r.fillerFill;else if(!r.innerBgTransparent)fill=r.innerBgColor;if(fill){ctx.fillStyle=fill;ctx.fillRect(x0+x*cell,y0+y*cell,cell,cell);}}
  for(const [k,regionId] of blocked){const [x,y]=k.split(',').map(Number);ctx.fillStyle=(mode==='print'||mode==='text')?r.blockedPrintColor:r.blockedColor;ctx.fillRect(x0+x*cell,y0+y*cell,cell,cell);if(mode==='labels'){ctx.fillStyle='#ffffff';ctx.font=`700 ${Math.max(7,cell*.25)}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(regionId,x0+(x+.5)*cell,y0+(y+.5)*cell);}}
  for(const [k] of decorations){const [x,y]=k.split(',').map(Number);if(mode==='structure'||mode==='labels'||mode==='answer'){ctx.fillStyle='#e9d5ff';ctx.fillRect(x0+x*cell,y0+y*cell,cell,cell);}else if(!r.innerBgTransparent){ctx.fillStyle=r.innerBgColor;ctx.fillRect(x0+x*cell,y0+y*cell,cell,cell);}}
  const edges=allowedEdgesV1(project);ctx.strokeStyle=r.wallColor;ctx.lineWidth=Math.max(1.6*exportScale,cell*.095);ctx.lineCap='square';
  const sides=[{dx:0,dy:-1,a:[0,0],b:[1,0],side:'north'},{dx:1,dy:0,a:[1,0],b:[1,1],side:'east'},{dx:0,dy:1,a:[1,1],b:[0,1],side:'south'},{dx:-1,dy:0,a:[0,1],b:[0,0],side:'west'}];
  const startKey=keyXY(...layout.start.cell),goalKey=keyXY(...layout.goal.cell);
  for(const [k] of occupied){const [x,y]=k.split(',').map(Number);for(const side of sides){const nk=keyXY(x+side.dx,y+side.dy);if(edges.has(edgeKey(k,nk)))continue;if(r.openStartGoal&&((k===startKey&&side.side===layout.start.side)||(k===goalKey&&side.side===layout.goal.side)))continue;ctx.beginPath();ctx.moveTo(x0+(x+side.a[0])*cell,y0+(y+side.a[1])*cell);ctx.lineTo(x0+(x+side.b[0])*cell,y0+(y+side.b[1])*cell);ctx.stroke();}}
  ctx.strokeStyle=r.wallColor;ctx.lineWidth=Math.max(2*exportScale,cell*.11);ctx.strokeRect(x0,y0,w*cell,h*cell);
  const branchEnds=new Set(structure.branches.map(branch=>keyXY(...layout.segmentCells[branch.afterMainId].at(-1))));
  ctx.textAlign='center';ctx.textBaseline='middle';
  for(const [k,info] of occupied){const [x,y]=k.split(',').map(Number),cx=x0+(x+.5)*cell,cy=y0+(y+.5)*cell,isFirst=firstById.get(info.id)===k,textMap=project.content?.textBySegment||null,showText=!!textMap&&(mode==='text'||mode==='print'||mode==='answer');if(showText){const chars=codePointArray(textMap[info.id]||''),ch=chars[info.index]||'';ctx.fillStyle=r.textColor;const bodyRatio=Math.max(.35,Math.min(.9,(Number(r.bodyFontSizePercent)||62)/100));ctx.font=`${r.fontWeight||700} ${Math.max(10*exportScale,cell*bodyRatio)}px ${r.fontFamily||'sans-serif'}`;ctx.fillText(ch,cx,cy+cell*.015);}else if(mode==='labels'&&isFirst){ctx.fillStyle=r.textColor;ctx.font=`700 ${Math.max(8*exportScale,cell*.31)}px ${r.fontFamily||'sans-serif'}`;ctx.fillText(info.id,cx,cy);}else if(mode==='structure'){ctx.fillStyle='rgba(17,24,32,.38)';ctx.beginPath();ctx.arc(cx,cy,Math.max(1.2*exportScale,cell*.045),0,Math.PI*2);ctx.fill();}if(mode!=='text'&&mode!=='print'&&mode!=='answer'&&branchEnds.has(k)){ctx.fillStyle='#7c3aed';ctx.beginPath();ctx.arc(x0+(x+.78)*cell,y0+(y+.22)*cell,Math.max(2.2*exportScale,cell*.105),0,Math.PI*2);ctx.fill();}}
  for(const [k,id] of decorations){const [x,y]=k.split(',').map(Number),cx=x0+(x+.5)*cell,cy=y0+(y+.5)*cell;ctx.strokeStyle=r.wallColor;ctx.lineWidth=Math.max(1.6*exportScale,cell*.095);ctx.strokeRect(x0+x*cell,y0+y*cell,cell,cell);const glyph=project.content?.decorationTextById?.[id]||'';ctx.textAlign='center';ctx.textBaseline='middle';if((mode==='text'||mode==='print'||mode==='answer')&&glyph){ctx.fillStyle=r.textColor;ctx.font=`${r.fontWeight||700} ${Math.max(10*exportScale,cell*.68)}px ${r.fontFamily||'sans-serif'}`;ctx.fillText(glyph,cx,cy+cell*.015);}else if(mode==='labels'||mode==='structure'){ctx.fillStyle='#6d28d9';ctx.font=`700 ${Math.max(8*exportScale,cell*.29)}px system-ui`;ctx.fillText(id,cx,cy);}}
  ctx.strokeStyle=r.endpointColor;ctx.fillStyle=r.endpointColor;ctx.lineWidth=Math.max(2*exportScale,cell*.1);ctx.font=`800 ${Math.max(12*exportScale,cell*.44)}px ${r.fontFamily||'sans-serif'}`;
  drawEndpoint(ctx,layout.start,'',true,x0,y0,w,h,cell,r);drawEndpoint(ctx,layout.goal,'',false,x0,y0,w,h,cell,r);
  if(r.openStartGoal){eraseEndpointOpening(ctx,layout.start,x0,y0,w,h,cell,r);eraseEndpointOpening(ctx,layout.goal,x0,y0,w,h,cell,r);}
  if(r.showAuthor&&authorText){const align=r.authorAlign||'right',pad=Math.max(6*exportScale,cell*.18);let ax=x0+w*cell-pad;ctx.textAlign='right';if(align==='left'){ctx.textAlign='left';ax=x0+pad;}else if(align==='center'){ctx.textAlign='center';ax=x0+w*cell/2;}ctx.textBaseline='middle';ctx.fillStyle=r.authorColor;ctx.font=`${r.authorFontWeight||500} ${Math.max(10,r.authorFontSize*exportScale)}px ${r.authorFontFamily||r.fontFamily}`;ctx.fillText(authorText,ax,y0+h*cell+margin*.5);}
}
async function downloadPng() {
  if(!state.projectV1){ setMessage(t('noProject'),'warn'); return; }
  if(!syncProjectMetadataFromForm()) return;
  try{
    const temp=document.createElement('canvas'),scale=Math.min(2,Math.max(1,Number(document.getElementById('exportScale').value||2)));
    renderV1ProjectToCanvas(state.projectV1,temp,{scale,pixelRatio:1});
    if(temp.width*temp.height>40000000)throw new Error('画像サイズが大きすぎます。盤面サイズまたは出力解像度を下げてください。');
    const blob=await new Promise((resolve,reject)=>temp.toBlob(value=>value?resolve(value):reject(new Error('PNG変換に失敗しました。')),'image/png'));
    downloadBlob(blob,currentWorkFilename('.png'));setMessage('PNGを書き出しました。','success');
  }catch(error){console.error(error);setMessage(`PNGを書き出せません: ${error.message}`,'error');}
}

function printMaze() {
  if(!state.projectV1){ setMessage(t('noProject'),'warn'); return; }
  if(!syncProjectMetadataFromForm()) return;
  const temp=document.createElement('canvas');
  const scale=Math.min(2,Math.max(1,Number(document.getElementById('exportScale').value||2)));
  const viewMode=document.getElementById('viewMode').value;
  renderV1ProjectToCanvas(state.projectV1,temp,{scale,pixelRatio:1,viewMode});
  const image=document.getElementById('printImage');
  image.onload=()=>{image.onload=null;requestAnimationFrame(()=>window.print());};
  image.src=temp.toDataURL('image/png');
}


const AUTHOR_STORAGE_KEY='textMaze.author';
function makeNextSeed(){ return `maze-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`; }
let currentGeneratedSeed='';
function setCurrentSeed(seed){
  currentGeneratedSeed=String(seed||'').trim();
  const label=document.getElementById('currentSeedLabel'),copy=document.getElementById('copyCurrentSeedBtn');
  if(label)label.textContent=currentGeneratedSeed||'—';
  if(copy)copy.disabled=!currentGeneratedSeed;
}
function prepareNextSeed(seed=makeNextSeed()){const input=document.getElementById('seed');if(input)input.value=String(seed||'').trim();}
async function copyCurrentSeed(){if(!currentGeneratedSeed)return;try{await copyText(currentGeneratedSeed);setMessage('現在のシードをクリップボードへコピーしました。','success');}catch(error){console.error(error);setMessage('現在のシードをコピーできませんでした。','error');}}
function projectIdFromSeed(seed){
  const raw=String(seed||'').normalize('NFKC').trim();
  const sanitized=raw.replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^[._-]+|[._-]+$/g,'');
  let safe=sanitized.slice(0,78),changed=sanitized!==raw||sanitized.length>78;
  if(!safe||!/^[A-Za-z0-9]/.test(safe)){safe='seed';changed=true;}
  if(changed)safe=`${safe}-${hashString(raw||makeNextSeed()).toString(36)}`;
  return /^(?:maze[-_])/i.test(safe)?safe:`maze-${safe}`;
}
function loadAuthorPreference(){try{const saved=localStorage.getItem(AUTHOR_STORAGE_KEY);if(saved!==null)document.getElementById('author').value=saved;}catch{}}
function saveAuthorPreference(){try{localStorage.setItem(AUTHOR_STORAGE_KEY,document.getElementById('author').value);}catch{}}

function safeFilename(s) { return String(s).replace(/[^A-Za-z0-9._-]+/g,'_').slice(0,100)||'maze'; }
function syncProjectMetadataFromForm() {
  if(!state.projectV1) return true;
  const brief=readBrief();if(!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(brief.projectId)){setMessage(t('projectIdError'),'error');return false;}const titleLength=Array.from(brief.title.normalize('NFC')).length,authorLength=Array.from(brief.author.normalize('NFC')).length;if(titleLength<2||titleLength>40||/[\r\n\t]/.test(brief.title)){setMessage('タイトルは改行なしの2～40文字で入力してください。','error');return false;}if(authorLength>80||/[\r\n\t]/.test(brief.author)){setMessage('作者名は改行なしの80文字以内で入力してください。','error');return false;}
  state.projectV1.projectId=brief.projectId;
  state.projectV1.attribution.author=brief.author;
  syncCreativeRequest(true);
  setProjectTitle(brief.title);
  writePresentationFromForm(state.projectV1);
  return true;
}
async function copyText(text) {
  if(navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return; }
  const ta=document.createElement('textarea'); ta.value=text; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select();
  const ok=document.execCommand('copy'); ta.remove(); if(!ok) throw new Error('copy failed');
}

// BEGIN finished-layout quality
const mazeQuality=(()=>{
/* Finished-layout filter. The frozen maker engine remains the geometry authority. */
'use strict';
const VERSION = 'parallel-straights-v1';
const THRESHOLD = 0.10; // Largest stripe area / board area; not a random rejection rate.
const MAX_ATTEMPTS = 8;
const MIN_LANES = 3;

function longestStreak(row) {
  let length = 0, best = 0, start = 0;
  for (let i = 0; i < row.length; i++) {
    length = row[i] ? length + 1 : 0;
    if (length > best) { best = length; start = i - length + 1; }
  }
  return {length: best, start};
}

function measureDirection(rows, axisCells, direction) {
  // Count open edges, not occupied cells: adjacent paths separated by a wall
  // must not accidentally merge into one long corridor.
  const minRunCells = Math.max(6, Math.ceil(axisCells * 0.35));
  const minOverlapCells = Math.max(5, Math.ceil(axisCells * 0.30));
  const mask = rows.map(row => new Uint8Array(row.length));
  let longRunCount = 0, longestRunCells = 0;
  for (let lane = 0; lane < rows.length; lane++) {
    const row = rows[lane];
    for (let pos = 0; pos < row.length;) {
      if (!row[pos]) { pos++; continue; }
      const start = pos;
      while (pos < row.length && row[pos]) pos++;
      const cells = pos - start + 1;
      longestRunCells = Math.max(longestRunCells, cells);
      if (cells < minRunCells) continue;
      longRunCount++;
      mask[lane].fill(1, start, pos);
    }
  }
  let stripe = null, area = 0;
  // Largest shared span of >= 3 consecutive parallel lanes, so one straight
  // or scattered straights cannot reject a candidate. Includes every M/W/F edge.
  for (let first = 0; first <= rows.length - MIN_LANES; first++) {
    const shared = mask[first].slice();
    for (let last = first + 1; last < rows.length; last++) {
      for (let pos = 0; pos < shared.length; pos++) shared[pos] &= mask[last][pos];
      const streak = longestStreak(shared);
      if (streak.length + 1 < minOverlapCells) break;
      const lanes = last - first + 1, span = streak.length + 1;
      if (lanes < MIN_LANES || lanes * span <= area) continue;
      area = lanes * span;
      stripe = {direction, lanes, overlapCells: span,
        x: direction === 'horizontal' ? streak.start : first,
        y: direction === 'horizontal' ? first : streak.start,
        width: direction === 'horizontal' ? span : lanes,
        height: direction === 'horizontal' ? lanes : span};
    }
  }
  return {minRunCells, minOverlapCells, longRunCount, longestRunCells, area, stripe};
}

function evaluateQuality(project, allowedEdges) {
  const {gridWidth: width, gridHeight: height} = project.maze.generation.parameters;
  const horizontal = Array.from({length: height}, () => new Uint8Array(width - 1));
  const vertical = Array.from({length: width}, () => new Uint8Array(height - 1));
  // Use the same open passages as the renderer, including M joins and W entries.
  for (const key of allowedEdges) {
    const [[ax, ay], [bx, by]] = key.split('|').map(cell => cell.split(',').map(Number));
    if (ay === by) horizontal[ay][Math.min(ax, bx)] = 1;
    else vertical[ax][Math.min(ay, by)] = 1;
  }
  const h = measureDirection(horizontal, width, 'horizontal');
  const v = measureDirection(vertical, height, 'vertical');
  const worst = h.area >= v.area ? h : v;
  const score = worst.area / (width * height);
  return {accepted: score < THRESHOLD, reasons: score < THRESHOLD ? [] : ['parallel-straights:dense'],
    score, stripeArea: worst.area, boardArea: width * height,
    stripe: worst.stripe, horizontal: h, vertical: v};
}

class QualityExhaustedError extends Error {
  constructor(quality) {
    super('quality:exhausted: no acceptable finished layout within ' + MAX_ATTEMPTS + ' attempts');
    this.quality = quality;
  }
}

function selectQualityCandidate(requestedSeed, generate, edgesFor) {
  const quality = {version: VERSION, threshold: THRESHOLD, requestedSeed,
    acceptedSeed: null, attemptCount: 0, maxAttempts: MAX_ATTEMPTS, attempts: []};
  for (let index = 0; index < MAX_ATTEMPTS; index++) {
    const seed = index === 0 ? requestedSeed : `${requestedSeed}|${VERSION}|${index}`;
    // generate must finish F placement and validate the complete project first.
    // Errors propagate; only a valid but monotonous layout is retried here.
    const project = generate(seed);
    const evaluation = evaluateQuality(project, edgesFor(project));
    quality.attempts.push({seed, ...evaluation});
    quality.attemptCount++;
    if (evaluation.accepted) {
      quality.acceptedSeed = seed;
      return {project, quality};
    }
  }
  throw new QualityExhaustedError(quality);
}

return {evaluateQuality, selectQualityCandidate, QualityExhaustedError, VERSION, THRESHOLD, MAX_ATTEMPTS};
})();
// END finished-layout quality

async function handleGenerate() {
  const config=readConfig(),generatedProjectId=projectIdFromSeed(config.seed),brief={...readBrief(),projectId:generatedProjectId};
  const error=validateSettings(config,brief);if(error){setMessage(error,'error');return;}
  setMessage(t('generating'),'');document.getElementById('generateBtn').disabled=true;await new Promise(resolve=>setTimeout(resolve,20));
  try{
    const creative=readCreativeRequest();
    const {project,quality}=mazeQuality.selectQualityCandidate(config.seed,seed=>{
      if(seed.length>300)throw new RangeError('seed:length');
      const projectId=projectIdFromSeed(seed);
      const revision=state.projectV1?.projectId===projectId?state.projectV1.maze.revision+1:1;
      return generateV1Project({...config,seed},{...brief,projectId},creative,revision);
    },allowedEdgesV1);
    setV1Project(project);
    document.getElementById('projectId').value=state.projectV1.projectId;
    fillFormFromProject(state.projectV1);updateUI();
    const generatedStats=v1ProjectStats(state.projectV1),actual=generatedStats.playUsage.toFixed(1),target=config.targetDensity.toFixed(0),text=generatedStats.textUsage.toFixed(1);
    setMessage(t('generatedAdjusted',{actual,target,text})+' 品質判定で'+quality.attemptCount+'候補目を採用しました。','success');
  }
  catch(err){
    if(err instanceof mazeQuality.QualityExhaustedError)setMessage('8候補すべてで直線が密集しました。別のシードや設定を試してください。','error');
    else if(err.message==='seed:length')setMessage('再試行後のシードが300文字を超えます。短いシードで試してください。','error');
    else {console.error(err);setMessage(t('denseGenerationFailed'),'error');}
  }
  finally{document.getElementById('generateBtn').disabled=false;}
}

function fillFormFromProject(project=state.projectV1) {
  if(!project)return;
  const generation=project.maze?.generation,parameters=generation?.parameters,grid=v1GridSize(project),stats=v1ProjectStats(project),structure=project.maze.structure,layout=project.maze.layout;
  document.getElementById('gridWidth').value=parameters?.gridWidth??grid.width;document.getElementById('gridHeight').value=parameters?.gridHeight??grid.height;setAutomaticPreviewSize(grid.height,false);
  document.getElementById('mainTarget').value=parameters?.mainTarget??stats.main;document.getElementById('branchCount').value=parameters?.branchCount??structure.branches.length;document.getElementById('targetDensity').value=Math.round(parameters?.targetDensity??stats.playUsage);
  const wrongLengths=structure.branches.map(branch=>layout.segmentCells[branch.wrongSegmentId]?.length||0).filter(Boolean);document.getElementById('branchMin').value=parameters?.branchMin??(wrongLengths.length?Math.min(...wrongLengths):3);document.getElementById('branchMax').value=parameters?.branchMax??(wrongLengths.length?Math.max(...wrongLengths):3);
  const fillerLengths=structure.fillerSegmentIds.map(id=>layout.segmentCells[id]?.length||0).filter(Boolean);document.getElementById('fillUnused').checked=parameters?.fillUnused??fillerLengths.length>0;document.getElementById('fillerMin').value=parameters?.fillerMin??(fillerLengths.length?Math.min(...fillerLengths):2);document.getElementById('fillerMax').value=parameters?.fillerMax??(fillerLengths.length?Math.max(36,...fillerLengths):36);document.getElementById('qualityAttempts').value=parameters?.qualityAttempts??120;setIrregularity(parameters?.irregularity??100);
  setCurrentSeed(generation?.seed||'');prepareNextSeed();syncMazePresetSelection();
  document.getElementById('projectId').value=project.projectId;document.getElementById('title').value=project.content?.title||project.projectName||'文章迷路（仮）';document.getElementById('author').value=project.attribution?.author||'';fillCreativeForm(project);document.getElementById('exportScale').value=String(project.presentation?.export?.scale||2);fillRenderFormFromV1(project);
}



function formatTextErrors(errors) {
  if(!errors.length)return '';
  const shown=errors.slice(0,4).map(error=>error==='title:tab'?'タイトルにタブがあります':error).join(' / ');
  return errors.length>4?`${shown} / +${errors.length-4}`:shown;
}

function clearMazeContent(){if(!state.projectV1)return;state.projectV1.content=null;state.projectV1.aiState.lastResultImport=null;state.projectV1.timestamps.updatedAt=new Date().toISOString();state.aiReport=null;state.textReport=null;document.getElementById('title').value=state.projectV1.projectName;document.getElementById('viewMode').value='structure';updateUI();setMessage(t('textCleared'),'success');}

const TOOLTIP_BY_ID=Object.freeze({
  mazePreset:'盤面サイズ、文章量、分岐、密度、形状、独立テキスト、候補試行回数をまとめて切り替えます。個別値を変えると「カスタム」になります。',
  addMazePresetBtn:'現在の迷路生成設定が「カスタム」のとき、名前を付けてユーザープリセットへ追加します。シード値は保存しません。',
  deleteMazePresetBtn:'選択中の迷路生成ユーザープリセットを削除します。システムプリセットは削除できません。',
  exportMazePresetsBtn:'迷路生成ユーザープリセット一式を .textmaze-generations ファイルへ保存します。シード値は含みません。',
  importMazePresetsBtn:'保存済みの .textmaze-generations ファイルを読み込み、迷路生成ユーザープリセットへ追加します。',
  irregularity:'迷路経路の曲がり方や形状の変化量です。100が標準で、低いほど整い、高いほど不規則になりやすくなります。',
  targetDensity:'正解ルートと誤答ルートで盤面を使う割合の目標値です。生成結果は条件により多少前後します。',
  seed:'次回の迷路生成に使う文字列です。生成条件とシードが同じなら、同じ迷路構造を再現できます。',
  copyCurrentSeedBtn:'最後に生成または読み込んだ迷路のシードをクリップボードへコピーします。同じ迷路を再生成するときは、その値を「次のシード」へ貼り付けます。',
  generateBtn:'「次のシード」と現在の設定で迷路を生成します。成功後、使用した値を「現在のシード」に移し、次回用のランダム値を準備します。',
  writingPreset:'「作りたい文章の希望」と「内容制限」をまとめて切り替えます。システムプリセットは記入例としても利用できます。',
  addWritingPresetBtn:'現在の文章設定が「カスタム」のとき、名前を付けてユーザープリセットへ追加します。',
  deleteWritingPresetBtn:'選択中の文章作成ユーザープリセットを削除します。システムプリセットは削除できません。',
  exportWritingPresetsBtn:'文章作成ユーザープリセット一式を .textmaze-writings ファイルへ保存します。',
  importWritingPresetsBtn:'保存済みの .textmaze-writings ファイルを読み込み、文章作成ユーザープリセットへ追加します。',
  creativeRequestText:'文章生成スキルに依頼する題材、文体、登場人物、結末などを書きます。空欄でも生成依頼を作成できます。',
  restrictions:'避けたい内容を1行に1項目で指定します。迷路構造や文字数制約とは別の、作品内容上の制限です。',
  downloadAiRequestBtn:'現在の迷路構造と必要文字数を、文章生成スキル向けの依頼JSONとして保存します。',
  copyAiRequestBtn:'依頼JSONをクリップボードへコピーします。',
  aiResultPaste:'文章生成スキルが返したJSONを、そのまま貼り付けます。コードフェンス付きでも処理できます。',
  applyAiResultBtn:'requestId、構造版、区間ID、文字数、禁止文字などを検証してから文章を迷路へ反映します。',
  title:'作品として表示・保存するタイトルです。.textmazeとPNGのファイル名にも使われます。',
  author:'作品の作者名です。表示を有効にした場合は迷路下部に描画され、.textmazeとPNGのファイル名にも使われます。編集を確定して作者欄から移動したとき、次回起動用としてブラウザ内にも記憶します。',
  designPreset:'色、フォント、文字サイズ、タイトル・作者表示をまとめて適用します。出力解像度と出入口開放は含みません。',
  saveDesignPresetBtn:'プリセット表示が「カスタム」のとき、現在のデザイン設定へ名前を付けてユーザープリセットとして保存します。',
  deleteDesignPresetBtn:'選択中のユーザープリセットを削除します。システムプリセットは削除できません。',
  exportDesignPresetsBtn:'ユーザープリセット一式を .textmaze-designs ファイルへ保存します。別環境への移行に使えます。',
  importDesignPresetsBtn:'保存済みの .textmaze-designs ファイルを読み込み、ユーザープリセットへ追加します。',
  outerBgColor:'迷路盤面の外側、タイトルや作者が置かれる余白部分の背景色です。',
  outerBgTransparent:'PNGで迷路外側の背景を透明にします。',
  innerBgColor:'迷路のマス内部の背景色です。',
  innerBgTransparent:'PNGで迷路内部の背景を透明にします。',
  wallColor:'迷路の外壁と各マス間の壁線に使う色です。',
  textColor:'迷路本文と漢字装飾に使う色です。',
  fontFamily:'迷路本文と漢字装飾に使うフォントです。閲覧環境に存在するフォントへフォールバックします。',
  fontWeight:'迷路本文の文字の太さです。値が大きいほど太くなります。',
  bodyFontSizePercent:'1マスの幅に対する本文文字サイズの割合です。大きすぎると文字が壁へ近づきます。',
  endpointColor:'スタートとゴールを示す矢印の色です。',
  titleColor:'迷路上部に表示するタイトルの色です。',
  titleFontSize:'出力倍率1倍を基準としたタイトル文字サイズです。',
  titleFontFamily:'タイトルに使うフォントです。',
  titleFontWeight:'タイトルの文字の太さです。',
  titleAlign:'タイトルを迷路幅の左、中央、右のどこへ揃えるか指定します。',
  showTitle:'タイトルの描画を有効または無効にします。タイトル文字列自体は消えません。',
  authorColor:'迷路下部に表示する作者名の色です。',
  authorFontSize:'出力倍率1倍を基準とした作者名の文字サイズです。',
  authorFontFamily:'作者名に使うフォントです。',
  authorFontWeight:'作者名の文字の太さです。',
  authorAlign:'作者名を迷路幅の左、中央、右のどこへ揃えるか指定します。',
  showAuthor:'作者名の描画を有効または無効にします。作者文字列自体は消えません。',
  exportScale:'PNGの縦横ピクセル数をプレビュー基準の何倍にするか指定します。1.5倍は縦横とも1.5倍、総画素数は約2.25倍です。',
  openStartGoal:'スタートとゴール位置の外周壁を消し、入口と出口が開いて見えるようにします。',
  downloadPngBtn:'現在の文章、デザイン、表示設定でPNG画像を書き出します。ファイル名は「タイトル(作者).png」です。',
  printBtn:'現在の表示モードを高解像度画像へ描画し、ブラウザの印刷ダイアログを開きます。',
  projectId:'プロジェクトJSONとAI依頼を識別する半角英数字のIDです。新規生成時は使用シードから自動設定され、プロジェクトJSONのファイル名にも使われます。',
  importProjectBtn:'生成条件、デザイン、AI状態を含む プロジェクトJSONを読み込みます。',
  downloadProjectBtn:'現在の作業状態を、後で完全に復元できる プロジェクトJSONとして保存します。',
  importTextMazeDataBtn:'作品交換用の .textmaze を読み込みます。デザインや生成条件は含まれないため、標準デザインが適用されます。',
  downloadTextMazeDataBtn:'迷路構造、出入口、タイトル、作者、文章だけを作品交換用 .textmaze として保存します。',
  gridWidth:'盤面の横方向のマス数です。',gridHeight:'盤面の縦方向のマス数です。',
  mainTarget:'正解ルートへ配置する文章の目標文字数です。実際の文字数は盤面と生成条件に合わせて調整されます。',
  branchCount:'正解ルート途中から分岐する誤答ルートの本数です。',
  branchMin:'各誤答ルートへ配置する最小文字数です。',branchMax:'各誤答ルートへ配置する最大文字数です。',
  fillUnused:'正解・誤答ルート以外の空き領域を、独立して読めるF区間としてできるだけ文章化します。条件に満たない領域はD領域として残ります。',
  fillerMin:'独立テキスト1区間として採用する最小文字数です。これ未満の残余はD領域または1文字漢字装飾になります。',
  fillerMax:'独立テキストを分割する際の、おおよその最大文字数です。領域形状により超える場合があります。',
  qualityAttempts:'異なる候補迷路を内部で試す回数です。増やすと条件に近い候補を得やすくなりますが、生成時間も増えます。',
  viewMode:'構造確認、文章表示、答え合わせ、印刷イメージ、区間ID表示を切り替えます。',
  zoom:'画面プレビューの1マスあたりの大きさです。PNGの基準寸法にも使われます。'
});
const TOOLTIP_BY_TEXT=Object.freeze({
  '1. 迷路の作成':'迷路の形状、文章量、シードを指定して、新しい迷路構造を作る工程です。',
  '2. 迷路テキスト作成':'創作希望を入力し、文章生成スキルやエディターへ渡す依頼JSONを作る工程です。',
  '3. テキストの流し込み':'AIライターの出力を厳密に検証し、各区間へ文章を配置する工程です。',
  '4. デザイン・出力':'作品の見た目を調整し、PNGまたは印刷へ出力する工程です。',
  '5. プロジェクト・設定':'作業状態の保存、作品交換用データ、迷路の詳細パラメータを管理します。',
  'プロジェクト':'プロジェクトJSONは、生成条件、デザイン、文章、AI依頼状態を含む作業保存形式です。',
  '文章迷路データ':'文章迷路データ（.textmaze）は、迷路の形と文章だけを他人へ渡すための作品交換形式です。',
  '迷路詳細設定':'迷路プリセットの内訳を直接調整します。変更するとプリセット選択はカスタムになります。',
  '迷路本体':'迷路盤面、壁、本文、出入口の外観を設定します。',
  'タイトル表示':'作品タイトルの描画方法を設定します。',
  '作者表示':'作者名の描画方法を設定します。',
  '出力設定':'PNG解像度、出入口の開放、画像・印刷出力を設定します。',
  '正解文文字数':'スタートからゴールまで正しく進んだときに読むM区間の合計文字数です。',
  '誤答分岐数':'正解ルート途中から誤った方向へ伸びるW区間の本数です。',
  '誤答文合計':'すべてのW区間に必要な文字数の合計です。',
  '漢字装飾':'1マスだけ残った領域へ配置するK区間の数です。各K区間には漢字1文字を入れます。',
  '文字充填率':'盤面全体のうち、M・W・Fの文章文字で埋まるマスの割合です。漢字装飾とD領域は含みません。',
  '残余領域':'文章化されないD領域の「領域数 / 合計マス数」です。',
  'データ検証':'区間ID、セル重複、経路接続、盤面被覆、文章文字数などの整合性検査結果です。',
  '正解ルート':'M区間。順番につなぐと作品の本文として完結し、ゴールへ到達します。',
  '誤答ルート':'W区間。分岐点では文法的につながりますが、正解とは異なる方向へ進みます。',
  '独立テキスト':'F区間。作品世界には属しますが、他の区間とは文章として接続しません。',
  '1文字漢字装飾':'K区間。残った1マスへ作品に合う漢字1文字を置きます。',
  '残余・塗りつぶし領域':'D領域。文章区間として使わず、迷路上では塗りつぶして表示する連結領域です。'
});
function assignTooltip(target,text){if(!target||!text)return;target.dataset.tooltip=text;target.setAttribute('aria-describedby','hoverTooltip');}
function initTooltips(){
  for(const [id,text] of Object.entries(TOOLTIP_BY_ID)){
    const control=document.getElementById(id);if(!control)continue;
    const label=document.querySelector(`label[for="${id}"]`)||control.closest('label.check-row');
    assignTooltip(label||control,text);
    if(control.tagName==='BUTTON')assignTooltip(control,text);
  }
  document.querySelectorAll('summary,.subsection-title,.stat .label,.legend-item').forEach(el=>{const text=TOOLTIP_BY_TEXT[el.textContent.trim()];if(text)assignTooltip(el,text);});
  const tableTips={区間ID:'Mは正解、Wは誤答、Fは独立テキストを表す一意の識別子です。',種類:'区間が正解、誤答、独立テキストのどれかを示します。',必要文字数:'その区間のセル数と完全に一致させる必要があるUnicodeコードポイント数です。',末尾役割:'区間末尾が分岐、ゴール、行き止まり、独立終端のどれかを示します。',開始座標:'区間の最初のセル座標 [x, y] です。',終了座標:'区間の最後のセル座標 [x, y] です。',文章:'現在その区間へ割り当てられている文章です。',装飾ID:'1文字漢字装飾を識別するK番号です。',用途:'特殊セルや残余領域の役割です。',座標:'盤面左上を [0, 0] とするセル座標です。',漢字:'漢字装飾として配置された1文字です。',領域ID:'文章化されない連結領域を識別するD番号です。',現在の用途:'D領域が文章化されず、塗りつぶし領域として扱われることを示します。',マス数:'その残余領域に含まれるセル数です。',範囲:'残余領域を囲む最小矩形の座標範囲です。',ラベル:'残余領域の画面表示用名称です。'};
  document.querySelectorAll('th').forEach(el=>assignTooltip(el,tableTips[el.textContent.trim()]));
  const statTips={statMain:'スタートからゴールまで正しく進んだときに読むM区間の合計文字数です。',statBranches:'正解ルート途中から誤った方向へ伸びるW区間の本数です。',statWrong:'すべてのW区間に必要な文字数の合計です。',statFiller:'すべてのF区間に必要な文字数の合計です。',statDecorations:'1マスだけ残った領域へ配置するK区間の数です。',statTextUsage:'盤面全体のうち、M・W・Fの文章文字で埋まるマスの割合です。',statResidual:'文章化されないD領域の「領域数 / 合計マス数」です。',statValidation:'区間ID、セル重複、経路接続、盤面被覆、文章文字数などの整合性検査結果です。'};
  for(const [id,text] of Object.entries(statTips)){const label=document.getElementById(id)?.parentElement?.querySelector('.label');assignTooltip(label,text);}
  const layer=document.getElementById('hoverTooltip');let active=null,lastPoint=null;
  const place=(x,y)=>{if(!layer||!active)return;const gap=14;layer.style.left='0px';layer.style.top='0px';const w=layer.offsetWidth,h=layer.offsetHeight;let left=x+gap,top=y+gap;if(left+w>innerWidth-8)left=Math.max(8,x-w-gap);if(top+h>innerHeight-8)top=Math.max(8,y-h-gap);layer.style.left=`${left}px`;layer.style.top=`${top}px`;};
  const show=(target,x,y)=>{if(!layer||!target?.dataset.tooltip)return;active=target;lastPoint={x,y};layer.textContent=target.dataset.tooltip;layer.classList.add('visible');layer.setAttribute('aria-hidden','false');requestAnimationFrame(()=>place(x,y));};
  const hide=()=>{active=null;lastPoint=null;if(layer){layer.classList.remove('visible');layer.setAttribute('aria-hidden','true');}};
  document.addEventListener('pointerover',event=>{const target=event.target.closest?.('[data-tooltip]');if(target)show(target,event.clientX,event.clientY);});
  document.addEventListener('pointermove',event=>{if(active){lastPoint={x:event.clientX,y:event.clientY};place(event.clientX,event.clientY);}});
  document.addEventListener('pointerout',event=>{const from=event.target.closest?.('[data-tooltip]'),to=event.relatedTarget?.closest?.('[data-tooltip]');if(from&&from!==to)hide();});
  document.addEventListener('focusin',event=>{const target=event.target.closest?.('[data-tooltip]');if(target){const r=target.getBoundingClientRect();show(target,r.left+r.width/2,r.bottom);}});
  document.addEventListener('focusout',event=>{if(event.target.closest?.('[data-tooltip]'))hide();});
  addEventListener('scroll',()=>{if(active&&lastPoint)place(lastPoint.x,lastPoint.y);},true);
}

function init() {
  enhanceColorInputs();loadUserMazePresets();rebuildMazePresetOptions('compactSquare');loadUserWritingPresets();rebuildWritingPresetOptions('blank');loadUserDesignPresets();rebuildDesignPresetOptions('system:standard');
  document.getElementById('designPreset').addEventListener('change',event=>{if(event.target.value!=='custom')applyDesignPreset(event.target.value);else{updateDesignPresetButtons();updateDesignPresetStatus('custom');}});
  document.getElementById('saveDesignPresetBtn').addEventListener('click',saveCurrentDesignPreset);
  document.getElementById('deleteDesignPresetBtn').addEventListener('click',deleteCurrentDesignPreset);
  document.getElementById('exportDesignPresetsBtn').addEventListener('click',exportUserDesignPresets);
  document.getElementById('importDesignPresetsBtn').addEventListener('click',()=>document.getElementById('designPresetsFileInput').click());
  document.getElementById('designPresetsFileInput').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{await importUserDesignPresetsFile(file);}catch(error){console.error(error);setMessage(`デザインプリセットを読み込めません: ${error.message}`,'error');}finally{event.target.value='';}});
  const workflowSections=[...document.querySelectorAll('aside > details.workflow-section')];
  workflowSections.forEach(section=>section.addEventListener('toggle',()=>{if(!section.open)return;for(const other of workflowSections)if(other!==section)other.open=false;}));
  document.getElementById('generateBtn').addEventListener('click',handleGenerate);document.getElementById('copyCurrentSeedBtn').addEventListener('click',copyCurrentSeed);document.getElementById('mazePreset').addEventListener('change',event=>{if(event.target.value!=='custom')applyMazePreset(event.target.value);else{updateMazePresetButtons();updateMazePresetStatus('custom');updatePresetSummary();}});document.getElementById('addMazePresetBtn').addEventListener('click',addCurrentMazePreset);document.getElementById('deleteMazePresetBtn').addEventListener('click',deleteCurrentMazePreset);document.getElementById('exportMazePresetsBtn').addEventListener('click',exportUserMazePresets);document.getElementById('importMazePresetsBtn').addEventListener('click',()=>document.getElementById('mazePresetsFileInput').click());document.getElementById('mazePresetsFileInput').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{await importUserMazePresetsFile(file);}catch(error){console.error(error);setMessage(`迷路プリセットを読み込めません: ${error.message}`,'error');}finally{event.target.value='';}});document.querySelectorAll('[data-irregularity]').forEach(button=>button.addEventListener('click',()=>setIrregularity(button.dataset.irregularity)));Object.entries(GENERATION_PRESET_FIELD_IDS).forEach(([key,id])=>{if(key==='irregularity')return;const el=document.getElementById(id),sync=()=>{syncMazePresetSelection();if(id==='gridHeight')setAutomaticPreviewSize(el.value);};el.addEventListener('input',sync);el.addEventListener('change',sync);});
  document.getElementById('writingPreset').addEventListener('change',event=>{if(event.target.value!=='custom')applyWritingPreset(event.target.value);else updateWritingPresetControls();});document.getElementById('addWritingPresetBtn').addEventListener('click',addCurrentWritingPreset);document.getElementById('deleteWritingPresetBtn').addEventListener('click',deleteCurrentWritingPreset);document.getElementById('exportWritingPresetsBtn').addEventListener('click',exportUserWritingPresets);document.getElementById('importWritingPresetsBtn').addEventListener('click',()=>document.getElementById('writingPresetsFileInput').click());document.getElementById('writingPresetsFileInput').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{await importUserWritingPresetsFile(file);}catch(error){console.error(error);setMessage(`文章プリセットを読み込めません: ${error.message}`,'error');}finally{event.target.value='';}});let writingSyncTimer=0;const syncWritingFromUi=immediate=>{syncWritingPresetSelection();clearTimeout(writingSyncTimer);const run=()=>invalidateAiRequestFromUi();if(immediate)run();else writingSyncTimer=setTimeout(run,350);};for(const id of ['creativeRequestText','restrictions']){const el=document.getElementById(id);el.addEventListener('input',()=>syncWritingFromUi(false));el.addEventListener('change',()=>syncWritingFromUi(true));el.addEventListener('blur',()=>syncWritingFromUi(true));}
  document.getElementById('zoom').addEventListener('input',event=>{document.getElementById('zoomValue').textContent=event.target.value;if(state.projectV1)renderCanvas(state.projectV1);});document.getElementById('viewMode').addEventListener('change',()=>{if(state.projectV1)renderCanvas(state.projectV1);});
  ['outerBgColor','outerBgTransparent','innerBgColor','innerBgTransparent','wallColor','textColor','titleColor','endpointColor','fontFamily','fontWeight','bodyFontSizePercent','titleFontSize','titleAlign','titleFontFamily','titleFontWeight','showTitle','authorColor','authorFontSize','authorAlign','authorFontFamily','authorFontWeight','showAuthor','openStartGoal','exportScale'].forEach(id=>{const el=document.getElementById(id);if(el){el.addEventListener('input',applyRenderFormToProject);el.addEventListener('change',applyRenderFormToProject);}});
  document.getElementById('title').addEventListener('input',()=>{if(state.projectV1){setProjectTitle(document.getElementById('title').value);renderCanvas(state.projectV1);}});const authorInput=document.getElementById('author');authorInput.addEventListener('input',()=>{if(state.projectV1){state.projectV1.attribution.author=authorInput.value;state.projectV1.timestamps.updatedAt=new Date().toISOString();renderCanvas(state.projectV1);}});authorInput.addEventListener('change',saveAuthorPreference);
  document.getElementById('downloadPngBtn').addEventListener('click',downloadPng);document.getElementById('printBtn').addEventListener('click',printMaze);
  document.getElementById('downloadAiRequestBtn').addEventListener('click',async()=>{try{const request=await ensureAiRequest();downloadJson(request,`${safeFilename(state.projectV1.projectId)}.maze-ai-request.json`);document.getElementById('viewMode').value='structure';updateUI();setMessage('依頼JSONを出力しました。','success');}catch(error){console.error(error);setMessage(`AI依頼を作成できません: ${error.message}`,'error');}});
  document.getElementById('copyAiRequestBtn').addEventListener('click',async()=>{try{const request=await ensureAiRequest();await copyText(JSON.stringify(request,null,2));document.getElementById('viewMode').value='structure';updateUI();setMessage(t('copied'),'success');}catch(error){console.error(error);setMessage(t('copyFailed'),'error');}});
  document.getElementById('downloadProjectBtn').addEventListener('click',()=>{if(!state.projectV1||!syncProjectMetadataFromForm())return;const report=validateV1Project(state.projectV1);if(!report.ok){setMessage(`プロジェクト検証失敗: ${formatTextErrors(report.errors)}`,'error');return;}downloadJson(state.projectV1,`${safeFilename(state.projectV1.projectId)}.maze-project.json`);saveAuthorPreference();});
  document.getElementById('importProjectBtn').addEventListener('click',()=>document.getElementById('projectFileInput').click());document.getElementById('projectFileInput').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{const candidate=JSON.parse(stripJsonFence(await readFileText(file)));setV1Project(normalizeLoadedProject(candidate));fillFormFromProject(state.projectV1);if(state.projectV1.content)document.getElementById('viewMode').value='text';else document.getElementById('viewMode').value='structure';updateUI();setMessage(t('imported'),'success');}catch(error){console.error(error);setMessage(`${t('invalidImport')} ${error.message}`,'error');}finally{event.target.value='';}});
  document.getElementById('downloadTextMazeDataBtn').addEventListener('click',()=>{try{const data=createTextMazeData();downloadJson(data,textMazeDataFilename(data.title,data.author));saveAuthorPreference();setMessage(`文章迷路データを保存しました（${textMazeDataFilename(data.title,data.author)}）。`,'success');}catch(error){console.error(error);setMessage(`文章迷路データを保存できません: ${error.message}`,'error');}});
  document.getElementById('importTextMazeDataBtn').addEventListener('click',()=>document.getElementById('textMazeDataFileInput').click());document.getElementById('textMazeDataFileInput').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;try{const candidate=JSON.parse(stripJsonFence(await readFileText(file))),legacyFormat=candidate?.formatVersion===TEXT_MAZE_DATA_LEGACY_FORMAT;setV1Project(textMazeDataToV1(candidate));fillFormFromProject(state.projectV1);document.getElementById('viewMode').value=state.projectV1.content?'text':'structure';updateUI();setMessage(legacyFormat?'旧draft.1文章迷路データをdraft.2へ変換して読み込みました。デザイン設定は初期値を使用しています。':'文章迷路データを読み込みました。デザイン設定は初期値を使用しています。','success');}catch(error){console.error(error);setMessage(`文章迷路データを読み込めません: ${error.message}`,'error');}finally{event.target.value='';}});
  document.getElementById('applyAiResultBtn').addEventListener('click',()=>{try{const raw=document.getElementById('aiResultPaste').value;if(!raw.trim()){setMessage('AI出力を貼り付けてください。','warn');return;}const ok=integrateAiResult(JSON.parse(stripJsonFence(raw)));if(ok){document.getElementById('aiResultPaste').value='';document.getElementById('title').value=state.projectV1.content.title;document.getElementById('viewMode').value='text';setMessage(state.aiReport.warnings.length?`${t('textImported')} (${state.aiReport.warnings.length} 警告)`:t('textImported'),'success');}else setMessage(`${t('invalidText')} ${formatTextErrors(state.aiReport.errors)}`,'error');updateUI();}catch(error){console.error(error);setMessage(`${t('invalidText')} ${error.message}`,'error');}});
  initTooltips();applyMazePreset('compactSquare');applyWritingPreset('blank');applyDesignPreset('system:standard');loadAuthorPreference();setCurrentSeed('');prepareNextSeed();updateUI();setMessage(t('initialMessage'));
}

const LegacyImport=Object.freeze({
  migrateProject:migrateLegacyProjectToV1,
  validateProject:validateLegacyProjectV050,
  validateTextMazeDraft1:validateTextMazeDataDraft1,
  migrateTextMazeDraft1:migrateTextMazeDraft1ToDraft2
});

const MazeCore=Object.freeze({
  legacyImport:LegacyImport,
  MAZE_PRESETS,
  generationPresets:Object.freeze({capture:captureGenerationPresetFromForm,validateFile:validateMazePresetFile,createFile:createMazePresetFile,getUser:()=>clone(userMazePresets)}),
  SYSTEM_WRITING_PRESETS,
  writingPresets:Object.freeze({capture:captureWritingPresetFromForm,normalize:normalizeWritingPreset,validateFile:validateWritingPresetFile,createFile:createWritingPresetFile,getUser:()=>clone(userWritingPresets)}),
  generateV1Project,
  generateDenseMazeV1,
  validateV1Project,
  validateV1MazeStructureLayout,
  v1ProjectStats,
  v1SegmentInfo,
  v1OrderedSegmentIds,
  v1SlotInfo,
  validateAiResult,
  integrateAiResult,
  ensureAiRequest,
  createTextMazeData,
  createTextMazeDataFromProject,
  validateTextMazeData,
  validateTextMazeDataV2,
  normalizeTextMazeData,
  textMazeDataToV1,
  textMazeDataFilename,
  normalizeLoadedProject,
  renderV1ProjectToCanvas,
  renderCanvas,
  fillRenderFormFromV1,
  writePresentationFromForm,
  allowedEdgesV1,
  renderSettingsFromV1,
  SYSTEM_DESIGN_PRESETS,
  stableStringify,
  sha256Hex,
  getProjectV1:()=>clone(state.projectV1),
  state
});
if(typeof globalThis!=='undefined') globalThis.MazeCore=MazeCore;
// Renderer package: the original maker page initialization is disabled.
})();
