'use strict';
// v152: the functional bugs of the UI brief (docs/ui-audit.md §7), fixed in every look.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const strip=s=>s.replace(/\/\*[\s\S]*?\*\//g,'');

test('B1: the side rail rule of the young look reaches only its two toggles, never the keys of the pocket calculator',()=>{
 const css=strip(read('styles/src/99-brutal.css'));
 assert.doesNotMatch(css,/\.side-rail :is\([^)]*\bbutton\b[^)]*\)/);
 assert.match(css,/\.side-rail :is\(\.notes-toggle,\.quick-calc-trigger\)\{[^}]*margin-inline:auto/);
 assert.match(css,/#calcKeys\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
 // no young rule gives the keys an auto margin, which would stop them filling their column
 for(const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g))if(/calc-keys|calcKeys/.test(m[1]))assert.doesNotMatch(m[2],/margin[^;]*auto/,m[1]);
});

test('B5: the cash card is one sum in the investments\' currency, with a labelled row per currency when there are two',()=>{
 const src=read('scripts/src/98-investments.js');
 assert.match(src,/kpi\('מזומן',cashValue\(c\),cashNote\(c\)\)/);
 assert.match(src,/const cashValue=c=>c\.cashIls!==null\?viewIls\(c\.cashIls\):curStack\(c\.cash\);/);
 assert.match(src,/בשקלים '\+money\(c\.cash\.ILS,'ILS'\)/);assert.match(src,/בדולרים '\+money\(c\.cash\.USD,'USD'\)/);
 // the investments convert at their own rate, the one their shekel sums were made with
 assert.match(src,/CurrencyView\._rates\.invest=mk\.fx\.USDILS\?\.rate\|\|null;/);
 const h=read('scripts/src/00-helpers.js'),part=h.slice(h.indexOf('  const moneyIls='),h.indexOf('  const compactMoney='));
 const V=vm.runInNewContext('const num=new Intl.NumberFormat("he-IL",{maximumFractionDigits:0});const states={position:{fx:3.6}};'+part+';CurrencyView',{localStorage:{getItem:()=>null},Intl,Number});
 V._rates.invest=3.3173;
 assert.equal(V.within('invest',()=>V.rate()),3.3173);
 assert.equal(V.within('mortgage',()=>V.rate()),3.6);
 assert.equal(V.within('invest',()=>V.money(53015.5,2)),'$15,981.52');
});

test('B6: a market out of its hours is "closed"; the price bar keeps the refresh and the age of the prices apart',()=>{
 const src=read('scripts/src/97-market-data.js');
 const M=vm.runInNewContext(src+';MarketData',{Intl,Date,Math,Number,String,Object,Array,Set,Map,JSON,Promise,fetch:()=>{throw 0;},setTimeout,clearTimeout,AbortController:class{abort(){}},console});
 const at=s=>Date.parse(s);
 assert.equal(M.isOpen('US',at('2026-12-15T15:00:00Z')),true);    // Tuesday 10:00 New York
 assert.equal(M.isOpen('US',at('2026-12-15T22:00:00Z')),false);   // Tuesday 17:00 New York
 assert.equal(M.isOpen('US',at('2026-12-19T16:00:00Z')),false);   // Saturday
 assert.equal(M.isOpen('TASE',at('2026-12-14T10:00:00Z')),true);  // Monday 12:00 Israel
 assert.equal(M.isOpen('TASE',at('2026-12-18T10:00:00Z')),true);  // Friday 12:00 Israel
 assert.equal(M.isOpen('TASE',at('2026-12-18T12:30:00Z')),false); // Friday 14:30 Israel
 assert.equal(M.isOpen('TASE',at('2026-12-20T10:00:00Z')),false); // Sunday, no longer a trading day
 assert.equal(M.isOpen('CRYPTO',at('2026-12-19T16:00:00Z')),true);
 const ev=read('scripts/src/98-investments-events.js');
 assert.match(ev,/'רענון אחרון '\+ago\(mk\.lastRefresh\)/);assert.match(ev,/'<span>המחירים מ־'/);assert.match(ev,/MarketData\.isOpen\(m,now\)/);
});

test('B7: a box of the young look that cannot grow scrolls instead of cutting (the position chart)',()=>{
 assert.match(strip(read('styles/src/99-brutal-spec.css')),/html\.ui-young #financeApp #chart:has\(>\.pos-chart\)\{overflow-y:auto/);
});

test('B10: a charge in another currency is in shekels, with its sum as charged on a small line under it',()=>{
 const src=read('scripts/src/98-budget.js');
 assert.match(src,/const foreign=r=>isForeign\(r\)\?'<small class="bud-orig">'/);
 assert.equal((src.match(/'<\/small>':''\)\+foreign\(r\)\+'<\/td>'/g)||[]).length,2);
 assert.equal((src.match(/detail\(r,true\)/g)||[]).length,2);
 assert.match(src,/function render\(\)\{return CurrencyView\.within\('ils',renderBody\);\}/);
});

// ---- v153: the young look only ----
const young=()=>strip(read('styles/src/99-brutal.css')+read('styles/src/99-brutal-spec.css')+read('styles/src/99-young-tokens.css'));
test('B12: no blur in the young look: no filter in a hover or an animation, no scale on text (a slider knob has none), whole-pixel moves',()=>{
 const css=young();
 for(const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
  if(/:hover|:active/.test(m[1])&&!/range-thumb|slider-thumb/.test(m[1]))assert.doesNotMatch(m[2],/filter:(?!none)|(^|;)\s*scale:/,m[1].trim().slice(0,90));
 }
 for(const m of css.matchAll(/@keyframes ([\w-]+)\{((?:[^{}]*\{[^{}]*\})*)\}/g)){
  assert.doesNotMatch(m[2],/filter:/,'keyframes '+m[1]);
  if(m[1]!=='b-spark')assert.doesNotMatch(m[2],/scale:/,'keyframes '+m[1]);   // the sparks are dots, no text
 }
 assert.match(css,/--b-off2:round\(calc\(var\(--b-off\) \* \.6\),1px\)/);
 assert.doesNotMatch(css,/will-change/);
});

test('B11: the halves of a pill switch, the rows of the home tables and the add forms have no square corner in a round box',()=>{
 const css=young();
 assert.match(css,/:is\(\.area-switch,\.screen-views,\.notes-mode,\.pos-target-switch,\.lite-view-switch,\.view-mode,\.set-choices\)>button\{border-radius:var\(--radius-pill\)!important\}/);
 assert.match(css,/tr\.home-to>td:first-child\{border-start-start-radius:inherit;border-end-start-radius:inherit\}/);
 assert.doesNotMatch(css,/\.bud-add/);   // a form, not a button
});

test('B2–B3: in the young look the tab handle has its own place, and the moved tab is the bar\'s tab, lifted, without its dot',()=>{
 const css=young();
 assert.match(css,/\.tabs-bar \.tab-slot \.tab\{padding-inline-start:calc\(var\(--b-g3\) \+ 16px\)!important\}/);
 assert.match(css,/\.tab-sort-ghost \.tab::before,html\.ui-young \.tab-sort-ghost \.tab::after\{display:none!important\}/);
 assert.match(css,/\.tab-sort-ghost \.tab\{[^}]*box-shadow:var\(--shadow-hard-lift\)!important/);
 assert.match(css,/\.tab-slot\.is-placeholder \.tab\{border:var\(--b-bw2\) dashed var\(--b-line\)!important/);
});

test('B8: the dates under a time axis are first, last and the middle of the time, never two that touch',()=>{
 const h=read('scripts/src/00-helpers.js'),i=h.indexOf('  const axisDates='),j=h.indexOf('  const compactMoney=');
 const axisDates=vm.runInNewContext(h.slice(i,j)+';axisDates',{Math});
 const day=d=>Date.parse(d)/864e5,x0=day('2026-01-01'),x=r=>(day(r.date)-x0)*2;   // 2px a day
 // most rows in January, one in December: the middle row is in January, beside the first date
 const rows=[...Array(20)].map((_,k)=>({date:'2026-01-'+String(k+1).padStart(2,'0')})).concat([{date:'2026-12-31'}]);
 const got=axisDates(rows,x).map(o=>o.r.date+':'+o.a);
 assert.equal(got[0],'2026-01-01:start');assert.equal(got.at(-1),'2026-12-31:end');
 if(got.length===3){const m=got[1].split(':')[0];assert.ok(Math.abs(x({date:m})-x(rows[0]))>=64&&Math.abs(x(rows.at(-1))-x({date:m}))>=64);}
 const all=axisDates(rows,x).map(o=>x(o.r));for(let k=1;k<all.length;k++)assert.ok(all[k]-all[k-1]>=64);
 // a short span: one label, at the end
 assert.equal(axisDates([{date:'2026-01-01'},{date:'2026-01-10'}],x).map(o=>o.a).join(),'end');
 assert.equal(axisDates([],x).length,0);
 for(const f of ['98-investments','98-investments-history','98-home'])assert.match(read('scripts/src/'+f+'.js'),/axisDates\((dates|marks),r=>X\(r\.date\)\)\.map\(\(\{r,a\}\)=>/,f);
});

test('B7 on low wide screens (young): the position chart and fields scroll, and the hero\'s second column fits',()=>{
 const css=young(),order=read('tools/manifest.json');
 // 99-no-scroll.css hides #chart with !important, so the rule that lets it scroll needs one too
 assert.match(strip(read('styles/src/99-no-scroll.css')),/\.results \.chart-panel #chart\{[^}]*overflow:hidden!important/);
 assert.match(css,/#chart:has\(>\.pos-chart\)\{overflow-y:auto!important/);
 assert.match(css,/\[data-theme=position\] #controlsBody\{grid-template-rows:none!important;grid-auto-rows:max-content!important;[^}]*overflow-y:auto!important/);
 assert.match(css,/\.hero-result \.hero-secondary :is\(\.hero-secondary-main,\.hero-baseline,\.hero-baseline \*\)\{line-height:1\.25\}/);
 // both !important: the young rule comes later and has two ids (#financeApp #chart) against one
 assert.ok(order.indexOf('"99-no-scroll"')<order.indexOf('"99-brutal-spec"'));
});

// ---- v156: the charts (stage 4.5) ----
const helperFn=(name,next)=>{const h=read('scripts/src/00-helpers.js'),i=h.indexOf('  const '+name+'='),j=h.indexOf('  const '+next+'=');return vm.runInNewContext(h.slice(i,j)+';'+name,{Math,Number});};
test('C3: axis values are round, at equal steps, round in the currency on the screen',()=>{
 const nt=helperFn('niceTicks','moneyScale');
 assert.equal(nt(0,12347,4).ticks.join(),'0,5000,10000,15000');
 assert.equal(nt(-830,2400,4).ticks.join(),'-1000,0,1000,2000,3000');
 for(const [a,b] of [[93,107],[1.2e6,1.9e6],[-5,-1],[0.003,0.04]]){const t=nt(a,b,4).ticks,d=t[1]-t[0];
  assert.ok(t[0]<=a&&t.at(-1)>=b,a+'..'+b);for(let k=1;k<t.length;k++)assert.ok(Math.abs(t[k]-t[k-1]-d)<Math.abs(d)*1e-6);
  const m=d/10**Math.floor(Math.log10(d)+1e-9);assert.ok([1,2,2.5,5].some(x=>Math.abs(m-x)<1e-6),String(d));}
 // agorot shown as dollars at 3.3: round dollars, never ₪-round ($6.06K)
 const k=.01/3.3,t=nt(0,2e6,4,{k,min:1}).ticks.map(v=>Math.round(v*k*1e6)/1e6);
 assert.equal(t.join(),'0,2000,4000,6000,8000');
 // a whole ₪ or $ at least
 assert.equal(nt(0,150,4,{k:.01,min:1}).ticks.map(v=>v*.01).join(),'0,1,2');
});

test('C1, C5, C6: one unit, many categories as a sorted list, a scatter with titles',()=>{
 const d=read('scripts/src/98-dashboards.js');
 assert.match(d,/const unitNote=r=>r\.units\.length<2&&r\.units\.every\(u=>SELF_UNIT\.has\(u\)\)\?'':/);
 assert.match(d,/niceTicks\(\.\.\.range\(0\),4,opt\(r\.units\[0\]\)\)/);
 assert.match(d,/class="ch-axis-title">'\+F\.esc\(r\.yMetric\.f\.label\)/);
 assert.match(d,/if\(manyCats\(r,t\)\)return hbars\(r,cfg,w\);/);
 const src=d.replace(/\r\n/g,'\n'),seg=src.slice(src.indexOf('    const manyCats='),src.indexOf('    function donut(r,cfg){'));
 const ctx={Math,String,Number,F:{esc:s=>String(s)},COLORS:['#111'],AXIS:'#222',NEG:'#333',INK:'#444',ids:()=>'',tipOf:()=>'',tipG:(p,t,h,m)=>h+m,short:v=>String(v),plain:v=>String(v)};
 vm.runInNewContext(seg+';this.hbars=hbars;this.manyCats=manyCats;',ctx);
 const mk=n=>({kind:'cat',xs:[...Array(n)].map((_,i)=>'c'+i),series:[{name:'n',unit:'count',points:[...Array(n)].map((_,i)=>({x:i%2?'קטגוריה '+i:'AAPL-'+i,y:i+1}))}]});
 assert.equal(ctx.manyCats(mk(13),'bar'),true);assert.equal(ctx.manyCats(mk(12),'bar'),false);assert.equal(ctx.manyCats(mk(9),'donut'),true);
 const svg=ctx.hbars(mk(30),{type:'bar'},500),bars=svg.match(/data-tip-mark/g).length;
 assert.equal(bars,20);assert.match(svg,/>⋯</);assert.match(svg,/direction="ltr" class="ch-hbars"/);
 assert.match(svg,/direction="rtl" text-anchor="start"[^>]*>קטגוריה 29</);assert.match(svg,/direction="ltr" text-anchor="end"[^>]*>AAPL-28</);
 assert.ok(svg.indexOf('>30<')<svg.indexOf('>1<'));   // largest first
});

test('C7, C8 and the young chart layer',()=>{
 const b=read('scripts/src/98-budget.js'),css=young();
 assert.match(b,/\(s\.total>bg\.settings\.high\*100\?' is-over':''\)\+'" style="--f:'/);
 assert.match(b,/הקו האנכי הוא הסף <bdi>'\+NF0\.format\(bg\.settings\.high\)\+'<\/bdi>/);
 assert.match(css,/\.bud-bar\.is-over i::after\{background:var\(--color-loss\)\}/);
 assert.match(css,/\.bud-bar b\{position:absolute;[^}]*var\(--f\)/);
 assert.match(css,/\.inv-widget>header::after\{content:"⋯"/);
 assert.match(css,/\.inv-widget:is\(:hover,:focus-within\) \.inv-w-tools\{opacity:1!important;pointer-events:auto\}/);
 assert.match(css,/@media \(prefers-reduced-motion:no-preference\)\{\s*html\.ui-young:not\(\.calm-motion\) #financeApp \.inv-w-body svg/);
 assert.match(css,/:is\(\.ch-grid,\.inv-grid,\.home-grid\)\{[^}]*stroke-dasharray:3 4/);
 for(const f of ['98-investments','98-investments-history','98-home'])assert.match(read('scripts/src/'+f+'.js'),/niceTicks\(.*,3,\{k:moneyScale\('ILS'\),min:1\}\)/,f);
});

test('v157: the controls of the young look have one sheet: two heights, pills inside pills, no wrapping, no shadow but the primary action',()=>{
 const css=strip(read('styles/src/99-young-controls.css')),order=JSON.parse(read('tools/manifest.json')).css;
 assert.ok(order.indexOf('99-young-controls')>order.indexOf('99-growth'));
 // nothing here reaches the calm look
 for(const m of css.matchAll(/([^{}]+)\{/g)){const sel=m[1].trim();if(sel.startsWith('@'))continue;assert.match(sel,/^html\.ui-young/,sel);for(const part of sel.split(/,\s*(?=html)/))assert.match(part,/^html\.ui-young/,part);}
 assert.match(css,/\.gr-seg\)\{\s*flex-wrap:nowrap!important/);
 assert.match(css,/>button:not\(\[hidden\]\)\{[^}]*border-radius:var\(--radius-pill\)!important/);
 assert.match(read('styles/src/99-brutal-spec.css'),/--b-h:var\(--control-md\);--b-h-s:var\(--control-sm\);/);
});
