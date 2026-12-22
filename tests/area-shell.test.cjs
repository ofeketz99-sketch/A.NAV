'use strict';
// Top-level areas (calculators / investments / budget): wiring in the HTML and manifest, and switching behaviour.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const manifest=require('../tools/manifest.json');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const source=fs.readFileSync(path.join(root,'scripts/src/98-area-shell.js'),'utf8');
const views=['log','holdings','performance','cash','analysis','boards'];

test('area switch sits in the header identity and keeps the logo markup intact',()=>{
 const identity=html.match(/<div class="frame-identity">([\s\S]*?)<\/nav>(?:<button type="button" class="content-btn" id="contentBtn"[^>]*>[\s\S]*?<\/button>)?<\/div>/);   // v146: the content button follows the switch
 assert.ok(identity,'switch must be inside .frame-identity');
 assert.match(identity[1],/<strong aria-label="A\.NAV">A<span class="brand-dot" aria-hidden="true"><\/span>NAV<\/strong>/);
 assert.match(identity[1],/data-area-target="calc" aria-controls="contentLayout" aria-selected="true">מחשבונים</);
 assert.match(identity[1],/data-area-target="invest" aria-controls="investApp"/);
});

test('each investments tab controls exactly one matching panel',()=>{
 for(const v of views){
  assert.match(html,new RegExp('id="investTab-'+v+'" data-invest-view="'+v+'" aria-controls="investView-'+v+'"'));
  assert.equal(html.split('id="investView-'+v+'"').length,2,'one panel for '+v);
  assert.match(html,new RegExp('id="investView-'+v+'" role="tabpanel" aria-labelledby="investTab-'+v+'"'));
 }
});

test('investments views are rendered from data: no figures are hard-coded in the HTML',()=>{
 const area=html.slice(html.indexOf('id="investApp"'),html.indexOf('class="mobile-summary"'));
 for(const v of views)assert.match(area,new RegExp('<div class="invest-body" id="investBody-'+v+'"></div>'));
 assert.doesNotMatch(area,/[₪$]\s?\d|\d\s?[₪$%]/);
});

test('calculator DOM and storage are untouched by the shell',()=>{
 for(const id of ['contentLayout','screenViews','tabList','controlsBody','chart','notesInput','marketStrip'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(source,/mirvach\.finance\.calculators\.v1/);
 assert.match(source,/'anav\.shell\.v1'/);
});

test('modules load inside the app closure in dependency order, before startup',()=>{
 const js=manifest.javascript,at=n=>js.indexOf(n);
 assert.ok(at('97-portfolio-engine')>-1&&at('97-portfolio-engine')<at('98-investments'));
 assert.ok(at('98-area-shell')>-1&&at('98-area-shell')<at('98-investments')&&at('98-investments')<at('99-startup'));
 const css=manifest.css,ci=n=>css.indexOf(n);
 assert.ok(ci('99-area-shell')>-1&&ci('99-area-shell')<ci('99-investments'),'investments styles load after the area shell');
 assert.ok(ci('99-investments')>=css.length-18,'investments styles come at the end of the cascade'); // v160: one more file after them (99-polish-160); v109: one more file after them (99-phone-lite); v142: 99-alignment; v143: 99-brutal; v149: 99-growth; v150: 99-young-tokens; v157: 99-young-controls; v158: 99-help-corner
});

// Minimal fake DOM for running the module on its own.
function el(extra={}){
 return Object.assign({dataset:{},attrs:{},hidden:false,inert:false,tabIndex:0,listeners:{},animations:0,rect:{left:0},
  setAttribute(k,v){this.attrs[k]=String(v);},addEventListener(t,f){this.listeners[t]=f;},
  getBoundingClientRect(){return this.rect;},animate(){this.animations++;},
  closest(sel){return this._closest?.(sel)??null;},focus(){}},extra);
}
function setup(saved){
 const areaBtns=['calc','invest','budget'].map((a,i)=>el({dataset:{areaTarget:a},rect:{left:100-i*50}}));
 const viewBtns=views.map(v=>el({dataset:{investView:v}}));
 const panels=views.map(v=>el({dataset:{view:v}}));
 const stage=el();
 const budViews=['month','fixed','months','cards','labels'],budBtns=budViews.map(v=>el({dataset:{budgetView:v}})),budPanels=budViews.map(v=>el({dataset:{view:v}})),budStage=el();
 for(const b of [...areaBtns,...viewBtns,...budBtns])b._closest=()=>b;
 const budgetTabs=el({querySelectorAll:()=>budBtns});
 const budgetApp=el({hidden:true,querySelectorAll:()=>budPanels,querySelector:s=>s==='.invest-stage'?budStage:budPanels.find(p=>!p.hidden)});
 const switcher=el({querySelectorAll:()=>areaBtns,querySelector:s=>areaBtns.find(b=>s.includes('"'+b.dataset.areaTarget+'"'))});
 const tabs=el({querySelectorAll:()=>viewBtns});
 const investApp=el({hidden:true,querySelectorAll:()=>panels,querySelector:s=>s==='.invest-stage'?stage:panels.find(p=>!p.hidden)});
 const nodes={areaSwitch:switcher,investApp,investTabs:tabs,budgetApp,budgetTabs,contentLayout:el(),screenViews:el()};
 const app=el({style:{getPropertyValue:()=>'#3f4f8f'}});
 const store=new Map(saved?[['anav.shell.v1',JSON.stringify(saved)]]:[]);
 const calls={motion:[],layout:0,render:0};
 const winListeners={};
 const ctx={app,q:id=>nodes[id],JSON,Math,
  localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},
  window:{addEventListener:(t,f)=>{winListeners[t]=f;}},
  motionAllowed:()=>true,playNavMotion:(d,c)=>calls.motion.push([d,c]),
  applyViewportLayout:()=>calls.layout++,renderResults:()=>calls.render++};
 vm.runInNewContext(source,ctx);
 return {areaBtns,viewBtns,panels,budPanels,nodes,
  clickBudget:v=>budgetTabs.listeners.click({target:budBtns.find(b=>b.dataset.budgetView===v)}),app,store,calls,winListeners,
  clickArea:a=>switcher.listeners.click({target:areaBtns.find(b=>b.dataset.areaTarget===a)}),
  clickView:v=>tabs.listeners.click({target:viewBtns.find(b=>b.dataset.investView===v)})};
}

test('starts in the calculators area by default',()=>{
 const s=setup();
 assert.equal(s.app.dataset.area,'calc');
 assert.equal(s.nodes.investApp.hidden,true);
 assert.equal(s.nodes.contentLayout.inert,false);
 assert.equal(s.areaBtns[0].attrs['aria-selected'],'true');
});

test('switching areas hides the calculators, persists, and redraws them on return',()=>{
 const s=setup();
 s.clickArea('invest');
 assert.equal(s.app.dataset.area,'invest');
 assert.equal(s.nodes.investApp.hidden,false);
 assert.equal(s.nodes.contentLayout.inert,true);
 assert.deepEqual(JSON.parse(s.store.get('anav.shell.v1')),{area:'invest',view:'log',budgetView:'month'});
 assert.deepEqual(s.calls.motion[0],[-1,'#8e2350']);
 s.clickArea('calc');
 assert.equal(s.nodes.contentLayout.inert,false);
 assert.equal(s.calls.layout,1);
 assert.equal(s.calls.render,1);
 assert.equal(s.calls.motion[1][1],'#3c7d52','leaving investments sweeps out the investments colour');
});

test('only the chosen investments view is visible, and it is restored after reload',()=>{
 const s=setup();
 s.clickArea('invest');s.clickView('performance');
 assert.deepEqual(s.panels.map(p=>p.hidden),[true,true,false,true,true,true]);
 const again=setup(JSON.parse(s.store.get('anav.shell.v1')));
 assert.equal(again.app.dataset.area,'invest');
 assert.deepEqual(again.panels.map(p=>p.hidden),[true,true,false,true,true,true]);
 assert.equal(again.viewBtns[2].attrs['aria-selected'],'true');
});

test('corrupt or unknown saved state falls back to defaults',()=>{
 const s=setup({area:'nope',view:'x'});
 assert.equal(s.app.dataset.area,'calc');
 assert.equal(s.panels[0].hidden,false);
});

test('Ctrl+Z is blocked from the hidden calculators only while investments is open',()=>{
 const s=setup();
 let stopped=0;
 const key={ctrlKey:true,key:'z',stopImmediatePropagation:()=>stopped++};
 s.winListeners.keydown(key);
 assert.equal(stopped,0);
 s.clickArea('invest');
 s.winListeners.keydown(key);
 assert.equal(stopped,1);
});

test('the budget area: own colour and views, the other areas hidden, and older saved state still works',()=>{
 const s=setup({area:'invest',view:'cash'});
 assert.equal(s.app.dataset.area,'invest','state saved before the budget area existed');
 s.clickArea('budget');
 assert.equal(s.app.dataset.area,'budget');assert.equal(s.nodes.budgetApp.hidden,false);assert.equal(s.nodes.investApp.hidden,true);assert.equal(s.nodes.contentLayout.inert,true);
 assert.equal(s.calls.motion[0][1],'#3c7d52');
 s.clickBudget('months');
 assert.deepEqual(s.budPanels.map(p=>p.hidden),[true,true,false,true,true]);
 assert.deepEqual(JSON.parse(s.store.get('anav.shell.v1')),{area:'budget',view:'cash',budgetView:'months'});
 s.clickBudget('cards');
 assert.deepEqual(s.budPanels.map(p=>p.hidden),[true,true,true,false,true]);
 assert.equal(JSON.parse(s.store.get('anav.shell.v1')).budgetView,'cards');
 let stopped=0;s.winListeners.keydown({ctrlKey:true,key:'z',stopImmediatePropagation:()=>stopped++});assert.equal(stopped,1);
 s.clickArea('calc');assert.equal(s.calls.motion[1][1],'#3a64a0');assert.equal(s.nodes.budgetApp.hidden,true);
});

test('v128: the calm layer is last in the cascade; switches are plain segmented controls with no glass and no sliding drop',()=>{
 const js=manifest.javascript,css=manifest.css,st=fs.readFileSync(path.join(root,'styles/src/99-liquid-switch.css'),'utf8');
 assert.equal(css[css.length-1],'99-liquid-switch');
 assert.ok(!js.includes('98-liquid-switch')&&!fs.existsSync(path.join(root,'scripts/src/98-liquid-switch.js')));   // the drop script is gone
 assert.ok(!js.includes('00-splash')&&!css.includes('99-splash')&&!html.includes('id="splash"'));                  // and the splash
 for(const id of ['areaSwitch','investTabs','budgetTabs','tabList','screenViews'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(st,/lq-drop|linear-gradient|radial-gradient|backdrop-filter:blur/);
 // v133: a blur only in motion: in a keyframe or a fade, on something that is (or is becoming) faint
 for(const m of st.replace(/\/\*[\s\S]*?\*\//g,'').matchAll(/\{([^{}]*filter:blur\([1-9][^{}]*)\}/g))assert.match(m[1],/opacity:(0|\.[0-3]\d*)(!important)?[;}]?/,m[1]);
 assert.match(st,/#financeApp \*,#financeApp,\.tool-overlay,\.schedule-overlay,\.inv-overlay\{-webkit-backdrop-filter:none!important;backdrop-filter:none!important\}/);
 assert.match(st,/:is\(\[aria-selected="true"\],\[aria-pressed="true"\]\)/);
 assert.match(st,/--r-s:6px;--r-m:10px;--r-l:14px;/);
 assert.match(st,/prefers-reduced-motion/);assert.match(st,/forced-colors/);
 // nothing else in the styles asks for glass; a blur is motion only (v133): in a keyframe or a fade, never on a surface at rest
 for(const f of fs.readdirSync(path.join(root,'styles/src'))){
  const css=fs.readFileSync(path.join(root,'styles/src',f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');
  assert.doesNotMatch(css,/backdrop-filter:blur/,f);
  for(const m of css.matchAll(/\{([^{}]*filter:blur\([1-9][^{}]*)\}/g))assert.match(m[1],/opacity:(0|\.[0-3]\d*)(!important)?[;}]?/,f+': '+m[1]);
 }
 for(const f of fs.readdirSync(path.join(root,'scripts/src')))
  for(const line of fs.readFileSync(path.join(root,'scripts/src',f),'utf8').split('\n').filter(l=>/filter:'blur\([1-9]|blur\([1-9]px\)'/.test(l)))
   assert.match(line,/\.animate\(|const BLUR_IN=/,f+': '+line.trim().slice(0,80));
});
test('v129: a clean look with the same tools, chosen at the left end of the header or in the settings',()=>{
 const js=fs.readFileSync(path.join(root,'scripts/src/98-settings.js'),'utf8'),st=fs.readFileSync(path.join(root,'styles/src/99-liquid-switch.css'),'utf8');
 const backup=fs.readFileSync(path.join(root,'scripts/src/98-site-backup.js'),'utf8');
 // one choice in the settings key (carried by the site backup), two places to make it
 assert.match(js,/root\.classList\.toggle\('ui-clean',s\.view==='clean'\)/);
 assert.match(js,/function setView\(v\)\{const s=read\(\);s\.view=v==='clean'\?'clean':undefined;write\(s\);lookShift\(apply\);\}/);   // v133: through a cross-fade
 assert.match(js,/sw\.id='viewMode';sw\.setAttribute\('role','radiogroup'\)/);
 assert.match(js,/state\.append\(sw\)/);                                   // at the left end of the header (RTL)
 assert.match(js,/choice\('view','full',s\.view!=='clean','מלא'\)\+choice\('view','clean',s\.view==='clean','נקי'\)/);
 assert.match(backup,/'anav\.settings\.v1'/);assert.match(js,/KEY='anav\.settings\.v1'/);   // no new storage key
 // the layer: computer and tablet only, things fade rather than leave, so nothing moves and the focus still reaches them
 const at=st.indexOf('7 · v129');assert.ok(at>0);const layer=st.slice(at);
 assert.match(layer,/@media \(max-width:760px\)\{#financeApp \.view-mode\{display:none!important\}\}/);
 assert.match(layer,/@media \(min-width:761px\)\{/);
 assert.match(layer,/html\.ui-clean #financeApp\.shell:is\(\[data-area\],:not\(\[data-area\]\)\) #controlsBody \.field:is\(:hover,:focus-within\)/);
 assert.match(layer,/\.results \.formula-help:focus-visible\{opacity:1!important;filter:none!important\}/);
 assert.doesNotMatch(layer,/(range-control|field-help|pos-target-switch|formula-help)[^{]*\{[^}]*display:none/);
});
test('v128: five font weights and a few radii, rounded up so a circle stays a circle; one font family',()=>{
 const all=fs.readdirSync(path.join(root,'styles/src')).map(f=>fs.readFileSync(path.join(root,'styles/src',f),'utf8')).join('\n');
 const weights=new Set([...all.matchAll(/font-weight:\s*(\d{3})/g)].map(m=>m[1]));
 assert.deepEqual([...weights].sort(),['400','500','600','700','800']);
 assert.doesNotMatch(all,/Calibri|Georgia|Frank Ruhl/);
 assert.doesNotMatch(html,/Frank\+Ruhl/);
 for(const v of [5,7,8,9,11,12,13,15,16,17])assert.doesNotMatch(all,new RegExp('border-radius:\\s*'+v+'px\\s*(!important)?\\s*[;}]'),v+'px');
});

test('one background per area: the same colours in the styles and in the sweep, and the sheets set only the accent',()=>{
 const st=fs.readFileSync(path.join(root,'styles/src/99-area-colors.css'),'utf8'),pal=fs.readFileSync(path.join(root,'scripts/src/12-color-palette.js'),'utf8');
 for(const c of ['#8e2350','#3c7d52','#3a64a0','#8a5a2b']){assert.ok(st.includes('--ambient:'+c+'!important'),c);assert.ok(source.includes(c),c);}
 assert.ok(!pal.includes("'--ambient'"));assert.ok(pal.includes("setProperty('--accent',tone.dark)"));
});
test('v133: the looks share one geometry, a two-way switch flips from anywhere on it, fades go through a blur, the changes table fits',()=>{
 const st=fs.readFileSync(path.join(root,'styles/src/99-liquid-switch.css'),'utf8');
 // the clean look changes no geometry: no size of type, padding, margin, gap, grid, width, border width or display
 const clean=st.slice(st.indexOf('/* 7 · v129')).replace(/\/\*[\s\S]*?\*\//g,'').split('\n').filter(l=>/^\s*html\.ui-clean/.test(l));
 assert.ok(clean.length>20);
 for(const l of clean)assert.doesNotMatch(l.slice(l.lastIndexOf('{')),/font-size|padding|margin|gap:|grid-template|width:|height:|display:|border:0|border:1px|border-inline|inset:/,l.slice(0,120));
 // the reveal under the pointer is as strong as the hiding rule (the hidden list names the reset buttons by id)
 assert.match(st,/\.controls \.panel-head:is\(:hover,:focus-within\) \.panel-actions>:is\(#scenarioToggle,#advancedToggle,#resetBtn,#resetAllBtn\),/);
 // a change of look is one cross-fade through a blur, off with reduced motion
 const set=fs.readFileSync(path.join(root,'scripts/src/98-settings.js'),'utf8');
 assert.match(set,/function lookShift\(change\)\{/);
 assert.match(set,/typeof document\.startViewTransition!=='function'\|\|!motionAllowed\(\)/);
 assert.match(set,/root\.classList\.add\('look-vt'\)/);
 assert.match(st,/html\.look-vt::view-transition-old\(root\)\{display:block;mix-blend-mode:normal;animation:look-out \.3s ease both\}/);
 assert.match(st,/@keyframes look-in\{from\{opacity:0;filter:blur\(5px\)\}to\{opacity:1;filter:blur\(0\)\}\}/);
 assert.match(st,/@media \(prefers-reduced-motion:reduce\)\{html\.look-vt::view-transition-old\(root\),html\.look-vt::view-transition-new\(root\)\{animation:none!important\}\}/);
 const amb=fs.readFileSync(path.join(root,'styles/src/99-ambient-motion.css'),'utf8');
 assert.match(amb,/@keyframes vt-focus-in\{from\{opacity:0;filter:blur\(6px\)\}to\{opacity:1;filter:blur\(0\)\}\}/);
 // two-way switches: one capture listener for every switch of exactly two choices with one on; pointer presses only
 assert.ok(manifest.javascript.indexOf('98-two-way')>manifest.javascript.indexOf('98-phone-lite'));
 assert.equal(manifest.javascript[manifest.javascript.indexOf('98-two-way')+1],'99-startup');
 const two=fs.readFileSync(path.join(root,'scripts/src/98-two-way.js'),'utf8');
 assert.match(two,/if\(items\.length!==2\)return null;/);
 assert.match(two,/if\(on\.length!==1\)return null;/);
 assert.match(two,/event\.button!==0\|\|event\.detail===0\|\|event\.defaultPrevented/);
 assert.match(two,/if\(!sw\|\|\(choice&&choice!==sw\.on\)\)return;/);
 assert.match(two,/sw\.other\.click\(\);/);
 assert.match(two,/\},true\);/);
 // "מה השתנה" fits the side column: the name may wrap, less padding, no fixed nowrap on the name
 const bud=fs.readFileSync(path.join(root,'styles/src/99-budget.css'),'utf8');
 assert.match(bud,/\.bud-changes-t td:first-child\{white-space:normal;overflow-wrap:anywhere;min-width:4\.5em\}/);
 assert.match(bud,/\.bud-changes-t :is\(th,td\)\{padding:5px 4px\}/);
});
