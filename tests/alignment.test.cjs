'use strict';
// v142: no drag bubble at the end of the savings / index line, and alignment that follows the content.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');

test('v142: the line chart draws no drag bubble at its end; the end dot stays',()=>{
 const chart=read('scripts/src/62-chart-rendering.js'),css=read('styles/src/99-direct-charts.css');
 assert.doesNotMatch(chart,/chart-edit-halo|data-chart-drag/);
 assert.doesNotMatch(css,/chart-edit-halo/);
 assert.match(chart,/<circle cx="\$\{last\[0\]\}" cy="\$\{last\[1\]\}" r="3\.5"/);
 assert.match(read('scripts/src/98-direct-charts.js'),/data-budget-field/);   // budget bars are still dragged
});

test('v142: tiles centre their figure, actions sit at the end of the row, and the sheet is before the phone layer',()=>{
 const css=read('styles/src/99-alignment.css'),m=JSON.parse(read('tools/manifest.json'));
 assert.match(css,/\.results \.stat\{text-align:center\}/);
 assert.match(css,/\.results \.stat :is\(\.stat-number,\.stat-mini\)\{text-align:center\}/);
 assert.match(css,/\.invest-kpi\{align-items:center;text-align:center\}/);
 assert.match(css,/\.transfer-actions\{justify-content:flex-end\}/);
 assert.ok(m.css.indexOf('99-alignment')>-1&&m.css.indexOf('99-alignment')<m.css.indexOf('99-phone-lite'));
 assert.deepEqual(m.css.slice(-2),['99-phone-lite','99-liquid-switch']);
});
