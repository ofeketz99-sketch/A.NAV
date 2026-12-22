'use strict';
// v160 · the tab row keeps room for its hover, the growth tab takes the same tab padding, and the number tiles lean.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const css=fs.readFileSync(path.join(root,'styles/app.css'),'utf8'),js=fs.readFileSync(path.join(root,'scripts/app.js'),'utf8');
test('the tab row has room inside its box for the hover lift and shadow', ()=>{
  assert.match(css,/#tabList\{padding-block:8px!important;margin-block:-8px!important/);
});
test('the growth tab takes the same tab padding as the calculator tabs', ()=>{
  assert.match(css,/#growthTab\{?[^}]*padding-inline-start:36px/);
  assert.match(css,/\.tab-slot \.tab,\s*html #financeApp #growthTab|\.tabs-bar \.tab-slot \.tab,/);
});
test('the number tiles lean toward the pointer, and only with a mouse and without reduced motion', ()=>{
  assert.match(js,/--tilt-x/);assert.match(js,/pointerType!=='mouse'/);assert.match(js,/prefers-reduced-motion: reduce/);
  assert.match(css,/prefers-reduced-motion:no-preference/);
});

// v161 · fewer colours to choose from, the settings' advanced colour section closed by default
test('v161: nine area tones, the old defaults kept, and the advanced per-calculator colours are closed by default', ()=>{
  const bank=fs.readFileSync(path.join(root,'scripts/src/12-color-palette.js'),'utf8');
  const ids=[...bank.matchAll(/\{id:'([a-z]+)'/g)].map(m=>m[1]);
  assert.equal(ids.length,9);
  for(const id of ['indigo','bronze','olive','plum','ocean','teal','charcoal','cognac','clay'])assert.ok(ids.includes(id),id);
  const set=fs.readFileSync(path.join(root,'scripts/src/98-settings.js'),'utf8');
  assert.match(set,/<details class="set-more"><summary>/);
  assert.doesNotMatch(set,/<details class="set-more" open/);
});
test('v161: the palettes that were ugly are fixed and the grid duplicate is gone', ()=>{
  const look=fs.readFileSync(path.join(root,'scripts/src/98-look.js'),'utf8');
  assert.doesNotMatch(look,/id:'grid'/);
  assert.doesNotMatch(look,/#ff5fa2|#c6ff3d|#2e5bff/);
});
