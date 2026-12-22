'use strict';
// v104: position entry calculator — sizing math, its wiring, and old saved data.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const config=read('scripts/src/05-config.js'),sizing=read('scripts/src/31-position-sizing.js');
const markets=config.match(/const positionMarkets=\{.*\};/)[0];
const M=vm.runInNewContext(markets+'\n'+sizing+'\n({positionMarkets,positionPlan,positionPrice,positionUnits,positionPct,positionR})');
const base={market:'US',account:100000,risk:1,entry:100,stop:5,rr:2,maxPos:100,fee:0,fx:3.5};

test('quantity: the loss at the stop equals the chosen risk, in shekels',()=>{
 const p=M.positionPlan(base);
 // ₪1,000 risk ÷ ($5 per unit × 3.5) = 57.14 → 57 units, rounded down
 assert.equal(p.budget,1000);
 assert.equal(p.stop,95);
 assert.equal(p.qty,57);
 assert.equal(p.limit,'risk');
 assert.ok(Math.abs(p.loss-57*5*3.5)<1e-9);
 assert.ok(p.loss<=p.budget);
 assert.ok(Math.abs(p.target-110)<1e-9);
 assert.ok(Math.abs(p.gain-57*10*3.5)<1e-9);
});
test('fees are paid twice and come out of the risk budget',()=>{
 const p=M.positionPlan({...base,fee:7.5});
 assert.ok(Math.abs(p.fees-2*7.5*3.5)<1e-9);
 assert.equal(p.qty,Math.floor((1000-52.5)/(5*3.5)));
 assert.ok(p.loss<=p.budget+1e-9);
 assert.ok(p.breakeven>100);
 assert.ok(p.ratio<2);
});
test('the position cap wins when the stop is very close',()=>{
 const p=M.positionPlan({...base,stop:0.5,maxPos:25,fx:1,market:'TASE'});
 assert.equal(p.fx,1);                 // shekel market ignores the dollar rate
 assert.equal(p.limit,'cap');
 assert.equal(p.qty,250);              // ₪25,000 ÷ ₪100
 assert.ok(p.lossPct<1);
 assert.ok(Math.abs(p.share-25)<1e-9);
});
test('crypto keeps six decimals; stocks never buy part of a unit',()=>{
 const c=M.positionPlan({...base,market:'CRYPTO',entry:60000,stop:4});
 assert.ok(c.qty>0&&c.qty<1);
 assert.equal(Number(c.qty.toFixed(6)),c.qty);
 assert.ok(c.loss<=c.budget);
 const s=M.positionPlan({...base,entry:60000,stop:4});
 assert.equal(s.qty,0);
 assert.equal(s.limit,'risk');
});
test('v105: fractional shares keep four decimals, only when ticked',()=>{
 const whole=M.positionPlan(base),part=M.positionPlan({...base,fractional:true});
 assert.equal(whole.qty,57);assert.equal(whole.dec,0);assert.equal(whole.frac,false);
 assert.equal(part.qty,57.1428);       // ₪1,000 ÷ ($5 × 3.5) = 57.142857…, down to four decimals
 assert.equal(part.dec,4);assert.equal(part.frac,true);
 assert.ok(part.loss<=part.budget+1e-9);
 const pricey=M.positionPlan({...base,entry:60000,stop:4,fractional:true});
 assert.ok(pricey.qty>0&&pricey.qty<1);   // a share that costs more than the risk can still be bought in part
 assert.equal(Number(pricey.qty.toFixed(4)),pricey.qty);
 assert.equal(M.positionPlan({...base,fractional:'yes'}).qty,57);   // only a real true turns it on
 assert.equal(M.positionPlan({...base,market:'CRYPTO',fractional:false}).dec,6); // crypto is always fractional
});
test('nothing to buy when the fees eat the risk, or the inputs are empty',()=>{
 const f=M.positionPlan({...base,account:1000,risk:.5,fee:7.5});
 assert.equal(f.limit,'fees');assert.equal(f.qty,0);assert.equal(f.loss,0);assert.equal(f.gain,0);
 const e=M.positionPlan({...base,entry:0});
 assert.equal(e.limit,'input');assert.equal(e.qty,0);
 const u=M.positionPlan({...base,market:'nope'});
 assert.equal(u.market,'US');
});
test('formatting: prices keep agorot or cents, small prices more decimals',()=>{
 assert.equal(M.positionPrice(95,'$'),'$95.00');
 assert.equal(M.positionPrice(1234.5,'₪'),'₪1,234.50');
 assert.equal(M.positionPrice(.1234,'$'),'$0.1234');
 assert.equal(M.positionUnits(57),'57 יח׳');
 assert.equal(M.positionUnits(0.012345,''),'0.012345');
 assert.equal(M.positionPct(.25),'0.25%');
 assert.equal(M.positionR(2.5),'2.5R');
});
test('the sixth tab is wired through the page, the model and the investments form',()=>{
 const html=read('index.html'),js=read('scripts/app.js'),manifest=require('../tools/manifest.json');
 assert.match(html,/data-tab="position"/);
 assert.ok(manifest.javascript.indexOf('31-position-sizing')===manifest.javascript.indexOf('30-financial-math')+1);
 assert.ok(manifest.javascript.indexOf('98-position-link')>manifest.javascript.indexOf('98-investments-export'));
 assert.match(js,/position:\{title:'מחשבון כניסה לפוזיציה'/);
 assert.match(js,/openTrade,openTx,onRefresh/);
 assert.match(js,/draft\.tradePlan\)\{const plan=E\.normalizePlan\(draft\.tradePlan\)/);
 assert.match(js,/anav:go',\{detail:\{area:'invest',view:'log'\}\}/);
});
test('a calculator snapshot saved before the sixth tab keeps its order and colors',()=>{
 const js=read('scripts/app.js');
 const a=js.indexOf('  const num=new Intl.NumberFormat'),b=js.indexOf('  let storageAvailable=false;');
 const ctx={document:{getElementById:()=>null},Intl,Math,Number,Object,Array,Set,String,JSON,Error};
 vm.runInNewContext('(function(){'+js.slice(a,b)+'\nthis.out={restoreSnapshot,states,get tabOrder(){return tabOrder},tabColors,defaultOrder};}).call(this)',ctx);
 const {restoreSnapshot,states,tabColors}=ctx.out;
 restoreSnapshot({version:1,values:{mortgage:{price:2000000}},tabOrder:['budget','loan','index','savings','mortgage'],
  tabColors:{mortgage:'teal',savings:'bronze',index:'olive',loan:'plum',budget:'ocean'}});
 assert.deepEqual([...ctx.out.tabOrder],['budget','loan','index','savings','mortgage','position']);
 assert.equal(states.mortgage.price,2000000);
 assert.equal(states.position.market,'US');
 assert.equal(tabColors.mortgage,'teal');
 assert.notEqual(tabColors.position,'teal'); // the new tab never takes a color the user already gave another tab
 assert.equal(new Set(Object.values(tabColors)).size,Object.keys(tabColors).length);
 restoreSnapshot({version:1,values:{position:{market:'CRYPTO',entry:60000,risk:200}}});
 assert.equal(states.position.market,'CRYPTO');
 assert.equal(states.position.entry,60000);
 assert.equal(states.position.risk,50); // clamped to the field's range (v113: 0.1–50%)
 assert.equal(states.position.fractional,false);
 restoreSnapshot({version:1,values:{position:{fractional:true}}});
 assert.equal(states.position.fractional,true);
 restoreSnapshot({version:1,values:{position:{fractional:'yes'}}});
 assert.equal(states.position.fractional,false); // a reset first, and a non-boolean is ignored
});

// v106: scaled sliders, rule-of-thumb bands and the metrics.
const G=vm.runInNewContext(markets+'\n'+sizing+'\n({positionPlan,positionGuides,bandOf,sliderBands})');
test('v106: the metrics measure the plan against the rules of thumb',()=>{
 const p=G.positionPlan(base),g=G.positionGuides(p);
 assert.equal(g.risk.tone,'good');                       // 1% of the account, no fees
 assert.ok(Math.abs(g.streak.value-(100-100*Math.pow(1-g.risk.value/100,10)))<1e-9 && g.streak.value>9 && g.streak.value<9.6); // ten stop-outs at about 1%
 assert.equal(g.streak.tone,'good');
 assert.ok(Math.abs(g.winNeeded.value-100/3)<1e-9);       // 2R wins one in three to break even
 assert.equal(g.winNeeded.tone,'good');
 assert.equal(g.ratio.tone,'good');
 assert.equal(G.positionGuides(G.positionPlan({...base,risk:3})).risk.tone,'warn');
 assert.equal(G.positionGuides(G.positionPlan({...base,rr:1})).ratio.tone,'warn');
 const none=G.positionGuides(G.positionPlan({...base,entry:0}));
 assert.equal(none.ratio.value,null);assert.equal(none.winNeeded.value,null);
 assert.equal(G.bandOf(G.sliderBands.position.risk,1)[3],'מקובל');   // a band includes its start
 assert.equal(G.bandOf(G.sliderBands.position.maxPos,100)[2],'warn');
});
test('v106/v113: a log slider gives 12 thousand and 1 million room; the price slider runs 0.1 to 3,000',()=>{
 const js=read('scripts/src/40-input-controls.js');
 const a=js.indexOf('  const SLIDER_STEPS'),b=js.indexOf('  // What the range input holds');
 const scales=config.match(/const sliderScales=\{.*\};/)[0];
 const ctx={Math,Number,String,configs:{position:{fields:[['account','',1000,1000000,1000,100000,'₪'],['entry','',0.1,1000000,0.01,100,'$'],['risk','',0.1,50,0.1,1,'%']]}},
  states:{position:{account:12000,entry:100,risk:1}},clamp:(x,lo,hi)=>Math.min(hi,Math.max(lo,x))};
 const S=vm.runInNewContext(scales+'\n'+js.slice(a,b)+'\n({sliderPos,sliderValue,sliderBounds,sliderAnchors,SLIDER_STEPS})',ctx);
 const at=(id,v)=>S.sliderPos('position',id,v)/S.SLIDER_STEPS;
 assert.ok(Math.abs(at('account',12000)-Math.log10(12)/3)<1e-3);   // about a third of the way
 assert.ok(Math.abs(at('account',100000)-2/3)<1e-3);
 assert.equal(S.sliderValue('position','account',S.sliderPos('position','account',12000)),12000);
 assert.equal(S.sliderValue('position','account',S.SLIDER_STEPS),1000000);
 assert.ok(Math.abs(at('risk',1)-Math.log(10)/Math.log(500))<1e-3); // 1% of 0.1–50%
 assert.deepEqual([...S.sliderBounds('position','entry')],[0.1,3000]);   // the slider's own ends
 assert.equal(S.sliderValue('position','entry',S.SLIDER_STEPS),3000);
 assert.equal(S.sliderValue('position','entry',0),0.1);
 assert.equal(at('entry',60000),1);                                  // a higher price (crypto) keeps the thumb at the end
});

test('v107: the touch layer of a slider is found in its box (the reset tick sits between them), and area changes fade',()=>{
 const touch=read('scripts/src/45-touch-sliders.js'),markup=read('scripts/src/40-input-controls.js'),motion=read('styles/src/99-ambient-motion.css');
 assert.match(markup,/<span class="default-tick"[^>]*><\/span><div class="range-touch-layer"/); // the order that hid the layer
 assert.match(touch,/parentElement\?\.querySelector\(':scope > \.range-touch-layer'\)/);
 assert.doesNotMatch(touch,/const layer=slider\.nextElementSibling/);
 assert.doesNotMatch(motion,/translateX\(calc\(var\(--nav-x,0\) \* -?100%\)\)/);   // no sideways push of the colour
 assert.match(motion,/@keyframes fade-out-a\{from\{opacity:1\}to\{opacity:0\}\}/);
});

test('v108: installed from the home screen it runs as an app in the colour of its frame',()=>{
 const html=read('index.html'),css=read('styles/src/99-mobile.css'),m=JSON.parse(read('manifest.webmanifest'));
 assert.match(html,/<link rel="manifest" href="manifest\.webmanifest">/);
 assert.match(html,/name="viewport" content="[^"]*viewport-fit=cover/);
 assert.match(html,/name="apple-mobile-web-app-capable" content="yes"/);
 assert.equal(m.display,'standalone');assert.equal(m.start_url,'./');assert.equal(m.dir,'rtl');
 assert.ok(m.icons.some(i=>i.sizes==='512x512'));
 assert.match(css,/\(display-mode:standalone\)\{html,html body\{background:var\(--sys-bar/);
 assert.match(css,/env\(safe-area-inset-top,0px\)/);assert.match(css,/env\(safe-area-inset-bottom,0px\)/);
});

test('v109: the light phone version keeps the everyday screens, can be turned off, and is last but one in the cascade',()=>{
 const js=read('scripts/src/98-phone-lite.js'),css=read('styles/src/99-phone-lite.css'),fx=read('scripts/src/98-fixed-screen.js'),m=JSON.parse(read('tools/manifest.json'));
 assert.ok(m.javascript.indexOf('98-phone-lite')>m.javascript.indexOf('98-mobile')&&m.javascript.indexOf('98-phone-lite')<m.javascript.indexOf('99-startup'));
 assert.equal(m.css[m.css.length-2],'99-phone-lite');
 assert.match(js,/anav\.phone\.full\.v1/);assert.doesNotMatch(js,/mirvach\.finance\.calculators\.v1/);
 assert.match(js,/invest:\['log','holdings','performance'\],budget:\['month','charges','insights'\]/);
 assert.match(js,/menu-phone phone-full-toggle/);
 for(const id of ['#investTab-cash','#investTab-analysis','#investTab-boards','#budgetTab-fixed','#budgetTab-months','#budgetTab-cards','#budgetTab-labels','#scenarioToggle','#resetAllBtn','#paletteToggle'])assert.ok(css.includes(id),id);
 assert.doesNotMatch(css,/\.sea\b/);   // v128: the waves are gone everywhere
 assert.match(css,/\.value-box\{flex:0 0 132px!important;width:132px!important/);
 assert.match(fx,/let perPage=!mobile\|\|lite\?fields\.length:/);   // v114: no pages in the light version
 assert.match(fx,/available<=640\?2:available<=820\?3:4/);   // the full version pages as before
});

test('v110/v111: one phone screen: results or chart on top, the data always under them, and the top shows one of the two',()=>{
 const css=read('styles/src/99-phone-lite.css'),js=read('scripts/src/98-phone-lite.js');
 assert.match(css,/\.workspace>\.results\{\s*order:1;/);
 assert.match(css,/\.workspace>\.panel\.controls\{order:2;display:flex!important/);
 assert.match(css,/body\[data-screen-panel="chart"\] #financeApp \.workspace>\.results>:is\(\.hero-result,\.stat-grid\)\{display:none!important\}/);
 assert.match(css,/body:not\(\[data-screen-panel="chart"\]\) #financeApp \.workspace>\.results>\.chart-panel\{display:none!important\}/);
 assert.match(css,/html\.phone-lite #financeApp \.screen-views\{display:none!important\}/);
 assert.match(js,/data-lite-view="summary">תוצאות<\/button><button type="button" role="tab" data-lite-view="chart">גרף/);
 assert.match(js,/if\(panel==='notes'\|\|panel==='inputs'\)/);   // the data are never a screen of their own
 assert.match(css,/\.results>\.stat-grid\{\s*flex:none!important;display:grid!important;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);   // v112: 2×2, nothing cut at an edge
});
test('v112: the phone\'s top switch is hidden outside the light version, so the desktop grid is unchanged',()=>{
 const css=read('styles/src/99-phone-lite.css');
 const i=css.indexOf('html:not(.phone-lite) #financeApp .lite-view-switch{display:none!important}');
 assert.ok(i>=0);
 assert.ok(i<css.indexOf('@media'),'the rule is outside the phone media query');
 // every other rule for the switch is inside the light version
 for(const m of css.matchAll(/[^{}]*\.lite-view-switch[^{}]*\{/g))assert.match(m[0],/html(:not)?\(?\.phone-lite/,m[0].trim());
});
test('v112: on the phone the results are never cut: they take their own height, and the fields are paged again when it changes',()=>{
 const css=read('styles/src/99-phone-lite.css'),js=read('scripts/src/98-phone-lite.js');
 assert.match(css,/body:not\(\[data-screen-panel="chart"\]\) #financeApp \.workspace>\.results\{flex:0 0 auto!important;height:auto!important;max-height:52dvh/);
 assert.doesNotMatch(css,/stat\{flex:0 0 46%/);
 assert.match(js,/new ResizeObserver\(/);
 assert.match(js,/applyViewportLayout\(\);fades\(\);/);
 assert.match(css,/:is\(#tabList,#investTabs,#budgetTabs\)\[data-fade="both"\]/);
 assert.match(js,/row\.dataset\.fade=/);
});
test('v113: the position ranges, a slide that the compositor plays on phones, and a header that fits larger text',()=>{
 assert.match(config,/\['account','גודל תיק',1000,1000000,/);
 assert.match(config,/\['risk','סיכון לעסקה',0\.1,50,/);
 assert.match(config,/\['stop','מרחק לסטופ',0\.1,50,/);
 assert.match(config,/\['entry','מחיר כניסה',0\.1,1000000,/);
 assert.match(config,/entry:\{type:'log',sig:3,floor:\.01,min:\.1,max:3000\}/);
 const css=read('styles/src/99-phone-lite.css');   // v128: the sliding drop of v113 is gone (plain segmented controls)
 assert.match(css,/html\.phone-lite #financeApp \.frame-brand-copy\{display:none!important\}/);
 assert.match(css,/#areaSwitch>button\{[^}]*text-overflow:ellipsis/);
});

test('v114: on the phone every field is one row, its slider opens on a tap, and there are no pages (v119: no "עוד")',()=>{
 const js=read('scripts/src/98-phone-lite.js'),css=read('styles/src/99-phone-lite.css'),fx=read('scripts/src/98-fixed-screen.js');
 assert.doesNotMatch(fx,/fits\(\)/);                                   // the measured paging, whose pages did not line up, is gone
 assert.match(css,/html\.phone-lite #financeApp \.panel\.controls>\.field-pager\{display:none!important\}/);
 assert.match(css,/\.field:not\(\.lite-open\) :is\(\.range-control,\.field-mobile-menu\)\{display:none!important\}/);
 assert.match(js,/f\.classList\.toggle\('lite-open',open\)/);
});

test('v115: on the phone a swipe on the fields scrolls the panel, and only the panel scrolls',()=>{
 const js=read('scripts/src/98-phone-lite.js'),css=read('styles/src/99-phone-lite.css');
 // the fields' box is not a scroll box that swallows the swipe (overflow hidden + overscroll none in 99-no-scroll.css)
 assert.match(css,/\.workspace>\.panel\.controls>#controlsBody\{overflow:visible!important;overscroll-behavior:auto!important\}/);
 assert.match(css,/\.panel\.controls\[data-below\]\{-webkit-mask-image/);
 assert.match(js,/if\(open\)reveal\(f\)/);
 assert.doesNotMatch(js.slice(js.indexOf('function reveal')),/^[^\n]*scrollIntoView[^\n]*reveal/m);   // only the panel scrolls
});

test('v117: screens fade out and in, rows slide, and the phone bar has a neutral base',()=>{
 const motion=read('scripts/src/75-motion-helpers.js'),area=read('scripts/src/98-area-shell.js'),smooth=read('scripts/src/98-smooth.js');
 const act=read('scripts/src/90-notes-and-activation.js'),lite=read('scripts/src/98-phone-lite.js'),css=read('styles/src/99-phone-lite.css');
 const mob=read('styles/src/99-mobile.css'),man=JSON.parse(read('manifest.webmanifest'));
 // fade out, change, fade in: opacity only, and the change is made once the old screen is gone
 assert.match(motion,/function fadeSwap\(lane,outList,change,inList\)/);
 assert.match(motion,/\{opacity:from,filter:'blur\(0\)'\},\{opacity:0,filter:BLUR_OUT\}\],FADE_OUT/);   // v133: through a blur again
 assert.match(motion,/outs\[0\]\.finished\.then\(\(\)=>entry\.run\(true\)/);
 assert.match(motion,/function foldOpen\(/);assert.match(motion,/function foldClose\(/);
 // taps fade; changes made by other modules stay at once (anav:go opens a view right after)
 assert.match(area,/setArea\(b\.dataset\.areaTarget,true\)/);
 assert.match(area,/setView\(k,b\.dataset\[a\.data\],true\)/);
 assert.match(area,/const d=e\.detail\|\|\{\};setArea\(d\.area\);/);
 assert.doesNotMatch(area,/opacity:\.55/);                             // the jump to .55 was the blink
 assert.doesNotMatch(smooth,/opacity:\.35/);                           // and the second fade of a view
 assert.match(act,/activate\(b\.dataset\.tab,true\)/);
 assert.match(act,/fadeSwap\('calc-tab'/);
 assert.doesNotMatch(css,/\.workspace>\.results>:is\(\.hero-result,\.stat-grid,\.chart-panel\)\{animation:liteIn/);
 assert.match(lite,/fadeSwap\('lite-view'/);
 // the bar below: the manifest's neutral colour, and the strip under the frame blends into it
 assert.equal(man.theme_color,'#e7e1d9');assert.equal(man.background_color,'#e7e1d9');
 assert.match(mob,/@media \(display-mode:standalone\)\{html,html body\{background:linear-gradient\(to top,#e7e1d9/);
});

test('v119: on the phone the fields are one list scrolled with the finger, main five first, the market last; no "עוד"',()=>{
 const lite=read('scripts/src/98-phone-lite.js'),css=read('styles/src/99-phone-lite.css');
 assert.doesNotMatch(lite,/lite-more|lite-all|lite-dense|lite-fold|fitAll|moreSync/);
 assert.doesNotMatch(css,/lite-more|lite-all|lite-dense|lite-fold/);
 assert.doesNotMatch(css,/#controlsBody>\.field\.is-secondary\{display:none/);
 assert.match(css,/html\.phone-lite #financeApp \.panel\.controls\{scrollbar-width:none\}/);
 assert.match(css,/\.panel\.controls::-webkit-scrollbar\{display:none\}/);
 ['account','entry'].forEach(id=>assert.match(css,new RegExp('#controlsBody>\\[data-field="'+id+'"\\]\\{order:'+(id==='account'?1:3)+'\\}')));
 assert.match(css,/#controlsBody>:is\(\[data-field="risk"\],\[data-field="riskAmt"\]\)\{order:2\}/);   // v127: in % or ₪
 assert.match(css,/#controlsBody>:is\(\[data-field="stop"\],\[data-field="stopPrice"\]\)\{order:4\}/);
 assert.match(css,/#controlsBody>:is\(\[data-field="rr"\],\[data-field="tpPct"\],\[data-field="tpPrice"\]\)\{order:5\}/);   // v121
 assert.match(css,/#controlsBody:has\(>\.pos-market\)>\*\{order:10\}/);
 assert.match(css,/#controlsBody>\.pos-market\{order:20;/);
});

test('v120: every CSS source has balanced braces (a stray "}" in v119 dropped the rule that kept the tab drop in its row)',()=>{
 const fs=require('fs'),path=require('path'),dir=path.join(__dirname,'..','styles','src');
 for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.css'))){
  const t=fs.readFileSync(path.join(dir,f),'utf8').replace(/\/\*[\s\S]*?\*\//g,'');let d=0,min=0;
  for(const c of t){if(c==='{')d++;else if(c==='}'){d--;min=Math.min(min,d);}}
  assert.ok(d===0&&min===0,f+' braces '+d+'/'+min);
 }
});
test('v120: position on the phone is one screen; the user picks what the phone shows; every theme-color tag follows',()=>{
 const lite=read('scripts/src/98-phone-lite.js'),css=read('styles/src/99-phone-lite.css'),res=read('scripts/src/65-calculator-results.js'),mob=read('scripts/src/98-mobile.js');
 assert.match(res,/<div class="pos-main">\$\{head\}<div class="pos-ladder"/);
 assert.match(css,/#financeApp\[data-theme="position"\]:has\(#chart \.pos-ladder\) \.workspace>\.lite-view-switch\{display:none!important\}/);
 assert.match(lite,/const SHOW_KEY='anav\.phone\.show\.v1'/);
 assert.match(lite,/for\(const b of boxes\)b\.disabled=b\.checked&&n===1/);      // one stays
 assert.match(css,/:is\(#tabList>\.tab-slot,#areaSwitch>\[data-area-target\]\)\.lite-off\{display:none!important\}/);
 assert.match(mob,/for\(const m of document\.querySelectorAll\('meta\[name="theme-color"\]'\)\)m\.setAttribute\('content',color\)/);
 assert.equal(JSON.parse(read('manifest.webmanifest')).user_preferences.color_scheme_dark.theme_color,'#e7e1d9');
});
test('v121: the quantity says what decided it; one look for switches and buttons; things come into focus',()=>{
 const res=read('scripts/src/65-calculator-results.js'),css=read('styles/src/99-liquid-switch.css'),mo=read('scripts/src/75-motion-helpers.js');
 assert.doesNotMatch(res,/'נעצר בתקרה'|'בתוך הסיכון'/);
 assert.match(res,/p\.limit==='cap'\?'מוגבל בתקרה':'לפי הסיכון שהגדרת'/);
 assert.match(res,/title="\$\{escapeHtml\(stateWhy\)\}"/);
 // v128: one look for every switch, now a plain segmented control; screens fade in without the blur
 assert.match(css,/#financeApp :is\(\.area-switch,\.screen-views,\.inv-chips:not\(\.inv-chips-soft\),\.notes-mode,\.pos-target-switch,\.lite-view-switch\)\{/);
 assert.match(mo,/el\.animate\(\[\{opacity:0,filter:BLUR_IN\},\{opacity:1,filter:'blur\(0\)'\}\],FADE_IN\)/);   // v133
 assert.doesNotMatch(css,/anavFocusIn|@starting-style/);
});

test('v125: the hero dial shows the share of the account at risk, the loss against the gain, and the position wedge',()=>{
 const D=vm.runInNewContext(markets+'\n'+sizing+'\n({positionPlan,positionDial})');
 const p=D.positionPlan(base),d=D.positionDial(p);
 assert.ok(Math.abs(d.lossPct-p.lossPct)<1e-12);
 assert.ok(Math.abs(d.gainPct-100*p.gain/p.account)<1e-12);
 assert.ok(d.half>=Math.max(d.lossPct,d.gainPct)*1.15);            // both arcs fit in their half of the ring
 assert.ok(Math.abs(d.share-p.share)<1e-12);
 assert.ok(d.lossShare<=d.share&&d.share+d.gainShare<=100);          // the wedge never passes the account
 const none=D.positionDial(D.positionPlan({...base,entry:0}));
 assert.equal(none.lossPct,0);assert.equal(none.gainPct,0);assert.equal(none.share,0);
 const js=read('scripts/src/55-meters.js'),css=read('styles/src/99-position.css'),help=read('scripts/src/98-formula-help.js');
 assert.match(js,/label:'מהתיק בסיכון'/);
 assert.match(js,/meter\.dataset\.mode=active==='position'\?'position':''/);
 assert.match(css,/\.hero-meter\[data-mode="position"\] \.meter-svg>:not\(\.meter-position\)\{display:none\}/);
 assert.match(help,/const d=positionDial\(p\);/);
});

test('v126: under the dial the four position cards are one compact row on a computer or tablet; the phone keeps its layout',()=>{
 const css=read('styles/src/99-position.css');
 assert.match(css,/@media\(min-width:761px\)\{\s*html:not\(\.phone-lite\) #financeApp\[data-theme="position"\] \.results\{grid-template-rows:minmax\(0,\.84fr\) auto minmax\(0,1\.65fr\)!important\}/);
 assert.match(css,/\.results \.stat-grid\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)!important;grid-template-rows:auto!important;/);
 assert.match(css,/#financeApp\[data-theme="position"\] \.results \.stat-mini\{display:none\}/);
});

// v127: the risk and the cap in ₪, the stop as a price (SL), next to the % they were; R shown when the target is a price.
const modesSrc=config.match(/const positionModes=\{[\s\S]*?\n  \};/)[0];
const V=vm.runInNewContext(markets+'\n'+modesSrc+'\n'+sizing+'\n({positionModes,positionPlan,positionModeOf,positionModeFields,positionModeValue})');
test('v127: a risk in ₪, a stop price and a cap in ₪ give the same plan as the % they stand for',()=>{
 const byPct=V.positionPlan({...base,maxPos:25,fee:7.5});
 const byAmt=V.positionPlan({...base,maxPos:3,risk:9,stop:9,fee:7.5,riskBy:'amt',riskAmt:1000,stopBy:'price',stopPrice:95,capBy:'amt',maxPosAmt:25000});
 for(const k of ['qty','stop','budget','capValue','loss','gain','limit'])assert.ok(byPct[k]===byAmt[k]||Math.abs(byPct[k]-byAmt[k])<1e-9,k+': '+byPct[k]+' / '+byAmt[k]);
 assert.ok(Math.abs(byAmt.riskPct-1)<1e-12&&Math.abs(byAmt.stopPct-5)<1e-9&&Math.abs(byAmt.capPct-25)<1e-12);
 // the target in % or as a price keeps its place when the stop is a price
 const t=V.positionPlan({...base,stopBy:'price',stopPrice:96,target:'price',tpPrice:110});
 assert.ok(Math.abs(t.target-110)<1e-9&&Math.abs(t.rr-2.5)<1e-9);
});
test('v127: a stop price at or over the entry is no plan; an amount over the account is the whole account',()=>{
 assert.equal(V.positionPlan({...base,stopBy:'price',stopPrice:100}).limit,'input');
 assert.equal(V.positionPlan({...base,stopBy:'price',stopPrice:130}).qty,0);
 assert.equal(V.positionPlan({...base,riskBy:'amt',riskAmt:500000}).riskPct,100);
 assert.equal(V.positionPlan({...base,capBy:'amt',maxPosAmt:900000}).capPct,100);
 assert.equal(V.positionPlan({...base,account:0,riskBy:'amt',riskAmt:1000}).riskPct,0);
 // an unknown way is the first one: old saved data keeps its %
 assert.equal(V.positionPlan({...base,riskBy:'??',riskAmt:5000}).riskPct,1);
});
test('v127: one field of each group is on show, and a new way starts from the value as it is',()=>{
 const on=V.positionModeFields({riskBy:'amt',stopBy:'nope',target:'price',capBy:'pct'});
 assert.deepEqual({...on},{risk:false,riskAmt:true,stop:true,stopPrice:false,rr:false,tpPct:false,tpPrice:true,maxPos:true,maxPosAmt:false});
 assert.equal(V.positionModeOf({},'target'),'rr');
 const p=V.positionPlan({...base,maxPos:25});
 assert.equal(V.positionModeValue(p,'riskAmt'),1000);
 assert.equal(V.positionModeValue(p,'stopPrice'),95);
 assert.equal(V.positionModeValue(p,'maxPosAmt'),25000);
 assert.equal(V.positionModeValue(p,'tpPrice'),110);
 assert.equal(V.positionModeValue(p,'tpPct'),10);
 assert.equal(V.positionModeValue(V.positionPlan({...base,entry:0.05,stop:4}),'stopPrice'),0.048);   // small prices keep their digits
 const back=V.positionPlan({...base,maxPos:25,riskBy:'amt',riskAmt:V.positionModeValue(p,'riskAmt'),stopBy:'price',stopPrice:V.positionModeValue(p,'stopPrice'),capBy:'amt',maxPosAmt:V.positionModeValue(p,'maxPosAmt')});
 assert.equal(back.qty,p.qty);
});
test('v127: the ways are saved, restored, kept in scenarios and the baseline, and old field orders get the new fields in their group',()=>{
 const state=read('scripts/src/10-state-model.js'),load=read('scripts/src/15-snapshots-and-storage.js'),cmp=read('scripts/src/57-comparisons.js'),sc=read('scripts/src/94-scenarios-and-settings.js');
 assert.match(state,/for\(const g of Object\.values\(positionModes\)\)states\.position\[g\.key\]=g\.modes\[0\]\[0\];/);
 assert.match(load,/states\.position\.target='rr';for\(const g of Object\.values\(positionModes\)\)states\.position\[g\.key\]=g\.modes\[0\]\[0\];/);
 assert.match(load,/o\.splice\(at\+1,0,\.\.\.missing\)/);
 assert.match(cmp,/for\(const g of Object\.values\(positionModes\)\)values\[g\.key\]=states\.position\[g\.key\];/);
 assert.match(sc,/if\(tab==='position'\)for\(const g of Object\.values\(positionModes\)\)if\(g\.modes\.some\(m=>m\[0\]===rec\.values\[g\.key\]\)\)/);
 // every field of a group exists in the config; the new ones have help
 const ids=[...config.matchAll(/\['(\w+)','[^']+',[\d.]+,[\d.]+,[\d.]+,[\d.]+,'[^']*'\]/g)].map(m=>m[1]);
 for(const g of Object.values(V.positionModes))for(const [,id] of g.modes){assert.ok(ids.includes(id),id);assert.match(config,new RegExp(id+":'"));}
 // R and the other ways are in sight next to the box, and R in the card of the gain
 const ctl=read('scripts/src/40-input-controls.js'),res=read('scripts/src/65-calculator-results.js'),move=read('scripts/src/45-touch-sliders.js');
 assert.match(ctl,/\[L\(positionR\(p\.rr\)\)\+'',m==='pct'\?P\(p\.target\)/);   // v139: R first, in a chip of its own numbers
 assert.match(ctl,/class="pos-echo" data-echo="\$\{group\}"/);
 assert.match(move,/updatePositionEcho\(\);/);
 assert.match(res,/\$\{L\(positionR\(p\.rr\)\)\}`,p\.gain,p\.gain<0\?'loss':'gain'\]/);   // v173: the tile also carries its semantic tone
});

// v138: one home for each figure; the symbol's head in the hero; the ladder back to its best fit; buttons on the left.
test('v138: no figure twice — hero without prices, no composition bar, the break-even card, the ratio once',()=>{
 const res=read('scripts/src/65-calculator-results.js').replace(/\r\n/g,'\n'),comp=read('scripts/src/50-composition.js'),css=read('styles/src/99-position.css').replace(/\r\n/g,'\n');
 const branch=res.slice(res.indexOf("}else if(active==='position'){"),res.indexOf('    }else{\n      const annualMonthly'));
 assert.match(branch,/show\('יחידות לקנייה',positionUnits\(p\.qty,''\),'פוזיציה','',\[/);
 assert.deepEqual([...branch.matchAll(/\n        \['([^']+)',/g)].map(m=>m[1]),['שווי הפוזיציה','הפסד בסטופ','נקודת איזון','רווח ביעד']);
 assert.match(branch,/\['סטופ, כניסה ויעד','',positionLadder\(p\)\]/);   // the state is the hero's chip only
 assert.doesNotMatch(branch,/נקודת איזון אחרי עמלות:|nb\('סיכון מתוכנן'/);
 assert.match(comp,/q\('composition'\)\.hidden=active==='position';/);
 assert.doesNotMatch(res,/pos-rr-num/);
 // the card details and the formula follow the new third card
 const wb=read('scripts/src/98-workbench.js'),fh=read('scripts/src/98-formula-help.js');
 assert.match(wb,/else if\(index===2\)\{add\('מחיר כניסה',P\(p\.entry\)\);add\('כמות'/);
 assert.match(fh,/fxEq\('נקודת איזון',FX\.v\('כניסה'\)\+PLUS\+FX\.frac\(FX\.v\('עמלות'\),FX\.v\('כמות'\)\+rate\)\)/);
 // wider screens: no ₪ beside the zones, no exposure bar; the notes of the cards are back; buttons at the left end
 assert.match(css,/#chart \.pos-size\{display:none\}/);assert.match(css,/#chart \.pos-amts\{display:none\}/);
 assert.match(css,/\.results \.stat-mini\{display:block;/);
 assert.match(css,/#financeApp\[data-theme="position"\] \.transfer-actions\{justify-content:flex-end;gap:8px\}/);
 assert.match(css,/#financeApp\[data-theme="position"\] \.transfer-prefix\{display:none\}/);
});
test('v138: the ladder comes back to its best fit; the bar has no knobs',()=>{
 const res=read('scripts/src/65-calculator-results.js'),edit=read('scripts/src/98-position-edit.js');
 assert.match(res,/function positionLadderSettle\(\)\{/);
 assert.match(res,/positionLadder\.settle=setTimeout\(positionLadderSettle,700\)/);
 assert.match(edit,/if\(active==='position'\)\{positionLadder\.view=null;renderResults\(\);/);   // a drag ends at the best fit
 assert.doesNotMatch(res,/knob\(/);
 assert.equal((edit.match(/positionEditShare\(/g)||[]).length,1);   // declared (and tested), never called from the chart
});
test('v138: the symbol\'s head in the hero — one slot, a placeholder while loading, only in position',()=>{
 const html=read('index.html'),sym=read('scripts/src/98-position-symbol.js'),css=read('styles/src/99-position.css');
 assert.match(html,/<div class="hero-copy"><div class="hero-id" id="heroIdentity" aria-live="polite" hidden><\/div><div class="hero-top">/);
 assert.match(sym,/fetch\('\/api\/market\?profile='\+encodeURIComponent\(sym\)/);
 assert.match(sym,/\^data:image\\\/\(png\|jpeg\|webp\|gif\);base64,/);   // only an image is put in the page
 assert.match(sym,/el\.dataset\.state=loading\?'loading':missing\?'missing':'ready'/);
 assert.match(sym,/function positionHeroIdentity\(\)\{try\{positionSymbol\.hero\(\);\}catch\(_\)\{\}\}/);
 assert.match(css,/#financeApp:not\(\[data-theme="position"\]\) \.hero-id,\.hero-id\[hidden\]\{display:none!important\}/);
 assert.match(css,/@keyframes hero-id-breathe\{/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.hero-id\[data-state="loading"\]/);
});
