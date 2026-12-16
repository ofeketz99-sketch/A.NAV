'use strict';
// v116: value boxes with grouped digits, and the vertical position ladder.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');   // a Windows checkout (autocrlf) reads as the repository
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
  'const money=v=>"₪"+Math.round(v).toLocaleString("en-US");\nfunction positionEditOn(){return positionEditOn.on===true}function positionGuidesOn(){return false}\n'+results.slice(a,b)+'\n({positionPlan,positionLadder,positionEditOn,positionRrHtml})');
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
 // v138: the hero has no line of prices (the ladder has them); the cards' notes keep their signs left to right
 assert.match(results,/show\('יחידות לקנייה',positionUnits\(p\.qty,''\),'פוזיציה','',\[/);
 assert.match(results,/\['נקודת איזון',positionPrice\(p\.breakeven,p\.sign\),/);
 assert.match(results,/L\('\+'\+positionPct\(be\)\)/);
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
test('v130: editing from the chart — handles on the ladder and the bar, a still scale while dragging, each drag writes the field on show',()=>{
 L.positionEditOn.on=false;L.positionLadder.view=null;
 const off=L.positionLadder(L.positionPlan(base));
 assert.doesNotMatch(off,/data-pos-grip/);
 assert.match(off,/<div class="pos-ladder" role="img"/);
 L.positionEditOn.on=true;L.positionLadder.view=null;
 const on=L.positionLadder(L.positionPlan(base));
 for(const k of ['entry','stop','target'])assert.match(on,new RegExp('data-pos-grip="'+k+'" tabindex="0" role="slider"'));
 assert.doesNotMatch(on,/data-pos-grip="(risk|cap)"|pos-size-grip/);   // v138: the risk and the cap are set in the panel only
 assert.match(on,/<div class="pos-ladder" data-edit="on" role="group"/);
 assert.match(on,/class="pos-edit-chip" data-pos-edit-toggle aria-pressed="true"/);
 // the scale holds under the finger, however far the price goes
 const v0={...L.positionLadder.view};L.positionEditOn.hold=true;
 L.positionLadder(L.positionPlan({...base,entry:180}));
 assert.deepEqual({...L.positionLadder.view},v0);
 L.positionEditOn.hold=false;L.positionEditOn.on=false;L.positionLadder.view=null;
 // the mapping: a price or a share → the field of the way that is on show
 const edit=read('scripts/src/98-position-edit.js').replace(/\r\n/g,'\n'),cut=edit.indexOf('  {\n    const chartEl');
 assert.ok(cut>0);
 const modes=config.match(/const positionModes=\{[\s\S]*?\n  \};/)[0];
 const block=config.slice(config.indexOf("position:{title:'מחשבון כניסה לפוזיציה'"));
 const fields=[...block.matchAll(/\['(\w+)','[^']*',([\d.]+),([\d.]+)/g)].slice(0,13).map(m=>[m[1],'',Number(m[2]),Number(m[3])]);
 const E=vm.runInNewContext(markets+'\n'+modes+'\n'+sizing+'\nconst clamp=(v,a,b)=>Math.min(b,Math.max(a,v));const states={position:{}};const writes=[];'+
  'const configs={position:{fields:'+JSON.stringify(fields)+'}};function changeValue(id,v){states.position[id]=v;writes.push([id,v]);}\n'+edit.slice(0,cut)+
  '\n({states,writes,positionEditPrice,positionEditShare,positionNiceStep,positionEditTyped,positionTypedNumber})');
 globalThis.__v131E=E;
 const set=s=>{E.states.position=s;E.writes.length=0;};
 set({...base});E.positionEditPrice('stop',90);assert.deepEqual([...E.writes[0]],['stop',10]);
 set({...base,stopBy:'price',stopPrice:95});E.positionEditPrice('stop',92.5);assert.deepEqual([...E.writes[0]],['stopPrice',92.5]);
 set({...base});E.positionEditPrice('stop',120);assert.ok(E.writes[0][1]>0,'a stop never passes the entry');
 set({...base});E.positionEditPrice('target',115);assert.deepEqual([...E.writes[0]],['rr',3]);
 set({...base,target:'pct'});E.positionEditPrice('target',112);assert.deepEqual([...E.writes[0]],['tpPct',12]);
 set({...base,target:'price'});E.positionEditPrice('target',130);assert.deepEqual([...E.writes[0]],['tpPrice',130]);
 set({...base,stopBy:'price',stopPrice:95});E.positionEditPrice('entry',90);assert.ok(E.writes[0][1]>95,'the entry stays above a stop price');
 set({...base});E.positionEditShare('risk',1.5);assert.deepEqual([...E.writes[0]],['risk',1.5]);
 set({...base,riskBy:'amt'});E.positionEditShare('risk',2);assert.deepEqual([...E.writes[0]],['riskAmt',2000]);
 set({...base});E.positionEditShare('cap',40.4);assert.deepEqual([...E.writes[0]],['maxPos',40]);
 set({...base,capBy:'amt'});E.positionEditShare('cap',30);assert.deepEqual([...E.writes[0]],['maxPosAmt',30000]);
 set({...base});E.positionEditPrice('entry',100);assert.equal(E.writes.length,0,'no change, no write');
 assert.equal(E.positionNiceStep(.13),.2);assert.equal(E.positionNiceStep(3),5);
 // the switch: its button, its own key, and it is shown on the position tab only
 const html=read('index.html'),res=read('scripts/src/65-calculator-results.js');
 assert.match(html,/<button id="positionEditToggle" class="chart-mode" type="button" hidden aria-pressed="false"/);
 assert.match(edit,/localStorage\.setItem\('anav\.position\.edit\.v1'/);
 assert.match(res,/editToggle\.hidden=active!=='position'/);
 const manifest=JSON.parse(read('tools/manifest.json')).javascript;
 assert.equal(manifest.indexOf('98-position-edit'),manifest.indexOf('98-position-link')+1);
});
test('v131: the ladder tidied — one column for the prices, numbers typed on the chart, no square on the bar, a quieter clean look',()=>{
 // the labels: name, move and price in one width on all three labels; the prices are buttons only with editing on
 L.positionEditOn.on=false;L.positionLadder.view=null;
 const off=L.positionLadder(L.positionPlan(base));
 assert.match(off,/<div class="pos-marks" style="--pw:\d+;--qw:\d+">/);
 assert.equal((off.match(/<bdi class="pos-mark-price" dir="ltr">/g)||[]).length,3);
 assert.doesNotMatch(off,/data-pos-num/);
 L.positionEditOn.on=true;L.positionLadder.view=null;
 const on=L.positionLadder(L.positionPlan(base));
 for(const k of ['target','target-pct','entry','stop','stop-pct'])assert.match(on,new RegExp('<button type="button" class="[^"]*pos-num" data-pos-num="'+k+'"'));
 L.positionEditOn.on=false;L.positionLadder.view=null;
 // a typed number goes to the field of the way on show
 const E=globalThis.__v131E,set=st=>{E.states.position=st;E.writes.length=0;};
 assert.equal(E.positionTypedNumber('$1,234.50'),1234.5);assert.equal(E.positionTypedNumber('−5%'),-5);assert.ok(Number.isNaN(E.positionTypedNumber('abc')));
 set({...base});E.positionEditTyped('target',115);assert.deepEqual([...E.writes[0]],['rr',3]);
 set({...base});E.positionEditTyped('stop-pct',-8);assert.deepEqual([...E.writes[0]],['stop',8]);
 set({...base,stopBy:'price',stopPrice:95});E.positionEditTyped('stop-pct',10);assert.deepEqual([...E.writes[0]],['stopPrice',90]);
 set({...base,target:'pct'});E.positionEditTyped('target-pct',12);assert.deepEqual([...E.writes[0]],['tpPct',12]);
 set({...base});E.positionEditTyped('entry',0);assert.equal(E.writes.length,0,'a price of zero is not written');
 set({...base});E.positionEditTyped('stop-pct',150);assert.equal(E.writes.length,0,'a stop of 100% or more is not written');
 const edit=read('scripts/src/98-position-edit.js');
 assert.match(edit,/if\(event\.target\.closest\('\.pos-num,\.pos-num-input'\)\)return null;/,'a press on a number is not a drag');
 // the square: the knob's hit area is round and never painted
 const css=read('styles/src/99-position.css');
 assert.doesNotMatch(css,/\.pos-grip:is\(:hover,\.is-drag\)::before\{background/);
 assert.match(css,/\.pos-size-grip::before\{border-radius:50%;background:none!important;box-shadow:none!important\}/);
 // the clean look, second pass: repeated figures fade with the ladder on show (v133: they keep their place too); tools fade
 const sw=read('styles/src/99-liquid-switch.css'),sec=sw.slice(sw.indexOf('/* 8 · v131'),sw.indexOf('/* 9 · v132'));
 assert.ok(sec.length>100);
 assert.match(sec,/\.results:has\(#chart \.pos-ladder\)>\.stat-grid,\n.*\.chart-panel:has\(#chart \.pos-ladder\) #composition\{opacity:0!important;filter:blur\(4px\)!important;/);
 assert.equal((sec.match(/display:none/g)||[]).length,0);
 assert.match(sec,/\.workspace-tools/);assert.match(sec,/#resetAllBtn/);
});
test('v132: the clean look, third pass — one figure beside the ladder, the risk part of the bar line apart, the import button on hover',()=>{
 L.positionEditOn.on=false;L.positionLadder.view=null;
 const html=L.positionLadder(L.positionPlan(base));
 assert.match(html,/ מהתיק<span class="pos-size-rq"> · <b class="pos-size-r">.*?<\/b> בסיכון<\/span><\/small>/);
 assert.equal((html.match(/class="pos-why[ "]/g)||[]).length,0);   // v134: risk : reward in their place
 const sw=read('styles/src/99-liquid-switch.css'),sec=sw.slice(sw.indexOf('/* 9 · v132'));
 assert.ok(sec.length>100&&sw.indexOf('/* 9 · v132')>sw.indexOf('/* 8 · v131'));
 const rules=sec.split('\n').filter(l=>l.startsWith('  html.'));
 assert.equal(rules.length,6);
 assert.ok(rules.every(l=>l.startsWith('  html.ui-clean #financeApp.shell[data-theme="position"]:is([data-area],:not([data-area]))')));
 assert.match(sec,/\.pos-rr>:is\(\.pos-rr-wins,\.pos-rr-note\),\n.*\.pos-size \.pos-size-rq\{opacity:0!important;filter:blur\(4px\)!important;/);
 assert.match(sec,/\.pos-rr:is\(:hover,:focus-within\)>:is\(\.pos-rr-wins,\.pos-rr-note\),\n.*\.pos-size:is\(:hover,:focus-within\) \.pos-size-rq\{opacity:1!important;filter:none!important\}/);
 assert.equal((sec.match(/display:none/g)||[]).length,0);   // v133: they keep their place
 assert.match(sec,/\[data-pos-act="fill"\]\{opacity:0!important/);
 assert.doesNotMatch(sec,/data-pos-act="log"|pos-log-button/);
});
test('v134: risk : reward beside the ladder in place of the four cells',()=>{
 L.positionEditOn.on=false;L.positionLadder.view=null;
 const p=L.positionPlan(base),html=L.positionLadder(p);
 assert.ok(p.qty>0&&p.ratio>0);
 assert.match(html,/<div class="pos-whys pos-rr" data-tone="(good|ok|warn)" role="group" aria-label="[^"]+">/);
 assert.doesNotMatch(html,/pos-rr-num/);   // v138: the ratio is the hero's figure, not repeated beside the ladder
 assert.match(html,/<b class="pos-rr-name">יחס רווח לסיכון<\/b><span class="pos-rr-tag">/);   // v140: named, and said in shekels
 assert.ok(html.includes(`<bdi dir="ltr">₪${p.ratio.toFixed(2)}</bdi>`));
 assert.doesNotMatch(html,/לפי התקרה|סיכון ליחידה|עמלות הלוך ושוב/);
 // how many of ten must reach the target: the smallest count that is at least the break-even share
 const need=100/(1+p.ratio),wins=Math.ceil(need/10-1e-9);
 assert.equal((html.match(/<i class="is-win"><\/i>/g)||[]).length,wins);
 assert.equal((html.match(/<span class="pos-rr-dots"[^>]*>(<i class="[^"]*"><\/i>){10}<\/span>/g)||[]).length,1);
 assert.ok(wins*10>=need&&(wins-1)*10<need);
 assert.ok(html.includes(`מספיק ש־<b>${wins} מתוך 10</b>`));
 // the bands of the scale are the rules of thumb of the target (weak, fair, good) on a scale to 4
 assert.match(html,/class="pos-rr-band" data-tone="warn" style="inset-inline-start:0\.00%;width:37\.50%"/);
 assert.match(html,/class="pos-rr-band" data-tone="ok" style="inset-inline-start:37\.50%;width:12\.50%"/);
 // v140: a number line read left to right like any other (0 at the left, 4+ at the right), the ratio written on its pin
 assert.match(html,/<div class="pos-rr-scale" dir="ltr" aria-hidden="true">/);
 assert.match(html,/<small class="pos-rr-tick" style="inset-inline-start:37\.50%">1\.5<\/small>/);
 assert.match(html,/<small class="pos-rr-tick" style="inset-inline-start:100\.00%">4\+<\/small>/);
 assert.match(html,/class="pos-rr-band" data-tone="good" style="inset-inline-start:50\.00%;width:50\.00%"/);
 const pin=Number(html.match(/class="pos-rr-pin(?: is-\w+)?" style="inset-inline-start:([\d.]+)%" data-k="rr-pin"><b>[\d.]+<\/b>/)[1]);
 assert.ok(Math.abs(pin-Math.min(100,25*p.ratio))<0.01);
 // a large ratio stands at the end; no quantity → a dash and no dots
 const far=L.positionPlan({...base,rr:9});assert.match(L.positionRrHtml(far),/class="pos-rr-pin is-end" style="inset-inline-start:100\.00%"/);
 const none=L.positionPlan({...base,account:100});
 assert.equal(none.qty,0);
 const n=L.positionRrHtml(none);
 assert.match(n,/data-tone="none"/);assert.doesNotMatch(n,/pos-rr-pin|is-win/);assert.match(n,/אין כמות לקנייה/);
 // styles: the panel, the short screens, the clean look keeps the ratio and the scale
 const css=read('styles/src/99-position.css'),sw=read('styles/src/99-liquid-switch.css');
 assert.match(css,/\.pos-rr\{--rr:#7a6c5d;display:flex;/);
 assert.doesNotMatch(css+sw,/\.pos-why\b/);
 assert.match(sw,/ \.pos-rr\{background:transparent!important;border-color:transparent!important;box-shadow:none!important\}/);
});
