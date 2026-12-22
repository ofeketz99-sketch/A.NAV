'use strict';
// v158: the "?" of a result tile sits in the tile's top-left corner.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
test('help corner: stat and KPI "?" are pinned to the top-left corner',()=>{
  const css=read('styles/src/99-help-corner.css');
  assert.match(css,/\.stat-grid>\.stat \.stat-label>\.formula-help,\n#financeApp \.invest-kpi>span>\.formula-help\{position:absolute!important;top:8px;left:8px;right:auto;/);
  assert.match(css,/\.stat-grid>\.stat,\n#financeApp \.invest-kpi:has\(>span>\.formula-help\)\{position:relative\}/);
});
test('help corner: the module comes right before the phone and calm layers',()=>{
  const m=JSON.parse(read('tools/manifest.json'));
  assert.deepEqual(m.css.slice(-3),['99-help-corner','99-phone-lite','99-liquid-switch']);
  assert.ok(read('styles/app.css').includes(read('styles/src/99-help-corner.css')));
});
