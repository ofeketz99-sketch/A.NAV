'use strict';
// v116: value boxes with grouped digits, and the vertical position ladder.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const controls=read('scripts/src/40-input-controls.js');
const begin=controls.indexOf('  // v116: value boxes show grouped digits'),end=controls.indexOf('  // v106: scaled sliders');
assert.ok(begin>=0&&end>begin,'value box helpers must exist');
const F=vm.runInNewContext('const document={activeElement:null};'+controls.slice(begin,end)+';({numberText,parseTyped,setNumber,document})');

test('value boxes: grouped digits at rest, the plain number while editing',()=>{
 assert.equal(F.numberText(100000),'100,000');
 assert.equal(F.numberText(2400000),'2,400,000');
 assert.equal(F.numberText(7.25),'7.25');
 assert.equal(F.numberText(3.6123),'3.6123');
 assert.equal(F.numberText(0.012345),'0.012345');
 assert.equal(F.numberText(-5),'-5');
 const el={dataset:{},value:''};
 F.setNumber(el,1250000);assert.equal(el.value,'1,250,000');assert.equal(el.dataset.raw,'1250000');
 F.document.activeElement=el;F.setNumber(el,1300000);assert.equal(el.value,'1300000');F.document.activeElement=null;
});
test('typed text: separators, units and a typographic minus are accepted; junk is not',()=>{
 assert.equal(F.parseTyped('2,500,000'),2500000);
 assert.equal(F.parseTyped(' ₪ 100 000 '),100000);
 assert.equal(F.parseTyped('$1,234.5'),1234.5);
 assert.equal(F.parseTyped('−5'),-5);
 assert.equal(F.parseTyped('2.5R'),2.5);
 assert.ok(Number.isNaN(F.parseTyped('')));
 assert.ok(Number.isNaN(F.parseTyped('abc')));
});
test('the value box is a text field with the same id, and every write goes through setNumber',()=>{
 assert.match(controls,/id="number-\$\{id\}" type="text" inputmode="decimal"[^>]*min="\$\{min\}" max="\$\{upper\}" data-raw="\$\{val\}" value="\$\{numberText\(val\)\}"/);
 const touch=read('scripts/src/45-touch-sliders.js'),goal=read('scripts/src/32-goal-solving.js');
 assert.match(touch,/setNumber\(number,s\[id\]\)/);
 assert.match(touch,/setNumber\(nr,s\.equity\)/);
 assert.match(goal,/setNumber\(n,/);
 for(const src of [controls,touch,goal])assert.doesNotMatch(src,/number\.value=String\(|nr\.value=|n\.value=inputText/);
});

const config=read('scripts/src/05-config.js'),sizing=read('scripts/src/31-position-sizing.js'),results=read('scripts/src/65-calculator-results.js');
const markets=config.match(/const positionMarkets=\{.*\};/)[0];
const a=results.indexOf('  function positionLadder('),b=results.indexOf('  // v106: the plan against common rules of thumb');
assert.ok(a>=0&&b>a,'ladder must exist');
const L=vm.runInNewContext(markets+'\n'+sizing+'\nconst escapeHtml=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]));'+
  'const money=v=>"₪"+Math.round(v).toLocaleString("en-US");\n'+results.slice(a,b)+'\n({positionPlan,positionLadder})');
const tops=(html,cls)=>[...html.matchAll(new RegExp('class="'+cls+'-(\\w+)" style="top:([\\d.]+)%','g'))].reduce((o,m)=>(o[m[1]]=Number(m[2]),o),{});
const base={account:100000,risk:1,entry:100,stop:5,rr:2,maxPos:25,fee:7.5,fx:3.6,market:'US'};

test('the ladder is vertical: target on top, entry in the middle, stop at the bottom',()=>{
 const html=L.positionLadder(L.positionPlan(base));
 const t=tops(html,'pos-tick pos-tick'),m=tops(html,'pos-mark pos-mark');
 assert.ok(t.target<t.entry&&t.entry<t.stop,'ticks');
 assert.ok(m.target<m.entry&&m.entry<m.stop,'labels');
 assert.match(html,/<bdi dir="ltr">\+₪1,818<\/bdi>/);
 assert.match(html,/<bdi dir="ltr">−₪990<\/bdi>/);
 assert.match(html,/class="pos-be"/);
});
test('ladder labels keep their distance when the target is far and the stop is close',()=>{
 const m=tops(L.positionLadder(L.positionPlan({...base,rr:10,stop:.5})),'pos-mark pos-mark');
 assert.ok(m.entry-m.target>=14-1e-9&&m.stop-m.entry>=14-1e-9,JSON.stringify(m));
 assert.ok(m.target>=7&&m.stop<=93);
});
test('the ladder explains missing inputs instead of drawing',()=>{
 assert.match(L.positionLadder(L.positionPlan({...base,entry:0})),/pos-chart-empty/);
});
test('result lines isolate signed numbers and keep a label with its price',()=>{
 assert.match(results,/const L=t=>'\\u2066'\+t\+'\\u2069'/);
 assert.match(results,/nb\('סטופ',P\(p\.stop\)\)/);
 assert.match(results,/L\('\+'\+positionPct\(p\.targetPct\)\)/);
});

// v118: the chart follows the data, and a field's "?" opens with one tap on a touch screen.
test('v118: the scale stays while the prices move inside it, and is set again when they leave it',()=>{
 L.positionLadder.view=null;
 const t0=tops(L.positionLadder(L.positionPlan(base)),'pos-tick pos-tick');
 const t1=tops(L.positionLadder(L.positionPlan({...base,entry:101})),'pos-tick pos-tick');
 assert.ok(t1.entry<t0.entry&&t1.target<t0.target&&t1.stop<t0.stop,'a higher entry moves the whole ladder up: '+JSON.stringify([t0,t1]));
 const far=tops(L.positionLadder(L.positionPlan({...base,entry:300})),'pos-tick pos-tick');
 assert.ok(far.target>0&&far.stop<100&&far.target<far.entry&&far.entry<far.stop,'out of the scale: it is set again');
 const near=L.positionLadder(L.positionPlan({...base,entry:300}));
 assert.match(near,/class="pos-grid" style="top:[\d.]+%" data-k="g-\d+/);    // a ruler at round prices
 assert.match(near,/class="pos-size-fill" style="width:[\d.]+%" data-k="s-fill"/);
 assert.match(near,/class="pos-size-cap" style="inset-inline-start:[\d.]+%"/);
 for(const k of ['m-target','m-entry','m-stop','t-target','t-entry','t-stop','z-gain','z-loss','a-gain','a-loss','be'])assert.match(near,new RegExp('data-k="'+k+'"'));
 L.positionLadder.view=null;
});
test('v118: the parts glide from where they stood, and a "?" is pinned by a tap',()=>{
 const shell=read('scripts/src/60-results-shell.js'),tip=read('scripts/src/98-chart-tip.js');
 assert.match(shell,/const glide=chartSnapshot\(\);q\('chart'\)\.innerHTML=chartContent;chartGlide\(glide\);/);
 assert.match(results,/function chartGlide\(before\)/);
 assert.match(results,/if\(!root\|\|!root\.getClientRects\(\)\.length\)return null;/);  // not while hidden
 assert.match(tip,/if\(e\.pointerType==='touch'&&\(pinned\|\|el\?\.matches\('\.field-help,\.pos-head-state'\)\)\)return;/);  // no open on touch-down, no close on lift
 assert.match(tip,/if\(pinned===btn\)\{hide\(\);return;\}/);
 assert.match(tip,/!e\.target\.closest\?\.\(pinned\?'\.field-help,\.pos-head-state':'\.inv-tip-target,\.field-help'\)\)hide\(\)/);
});

// v121: the target as R, as a gain in % or as a price (TP); R is found from it.
test('v121: a target price or gain gives the same plan as the R it stands for, and stays put when the stop moves',()=>{
 const byR=L.positionPlan({...base,rr:2});
 const byPct=L.positionPlan({...base,target:'pct',tpPct:10,rr:7});
 const byPrice=L.positionPlan({...base,target:'price',tpPrice:110,rr:7});
 for(const p of [byPct,byPrice]){assert.ok(Math.abs(p.rr-2)<1e-9,String(p.rr));assert.ok(Math.abs(p.target-byR.target)<1e-9);assert.equal(p.qty,byR.qty);}
 const moved=L.positionPlan({...base,stop:4,target:'price',tpPrice:110});
 assert.ok(Math.abs(moved.target-110)<1e-9&&Math.abs(moved.rr-2.5)<1e-9);
 assert.equal(L.positionPlan({...base,target:'price',tpPrice:90}).rr,0);   // a target under the entry is no gain
 const cfg=read('scripts/src/05-config.js'),ctl=read('scripts/src/40-input-controls.js'),load=read('scripts/src/15-snapshots-and-storage.js');
 assert.match(cfg,/\['tpPct','תשואה ביעד',0\.1,1000,0\.1,10,'%'\]/);
 assert.match(cfg,/\['tpPrice','מחיר יעד',0\.01,1000000,0\.01,110,'\$'\]/);
 assert.match(ctl,/data-mode="\$\{k\}"/);
 assert.match(cfg,/target:\{key:'target',label:'יעד',modes:\[\['rr','rr','R'/);
 assert.match(load,/for\(const g of Object\.values\(positionModes\)\)if\(g\.modes\.some\(m=>m\[0\]===saved\.values\.position\?\.\[g\.key\]\)\)/);
});
