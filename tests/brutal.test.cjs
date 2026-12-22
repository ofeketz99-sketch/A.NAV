'use strict';
// v143: the bold look (neo-brutalism) — palettes, fonts and shape chosen in ⚙ → סגנון, and a way back to the calm look.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const src=read('scripts/src/98-look.js'),css=read('styles/src/99-brutal.css');
const ctx={q:()=>null,document:{head:{append(){}},createElement:()=>({})},performance:{now:()=>0}};
const Look=vm.runInNewContext(src+';Look',ctx);
function fakeRoot(){
 const cls=new Set(),props={};
 return {cls,props,dataset:{},classList:{toggle:(c,on)=>on?cls.add(c):cls.delete(c),contains:c=>cls.has(c)},
  style:{setProperty:(k,v)=>{props[k]=v;},removeProperty:k=>{delete props[k];}}};
}

test('v143: text on a colour is black or white, whichever reads better',()=>{
 assert.equal(Look.onColor('#ffe14d'),'#111111');
 assert.equal(Look.onColor('#5b46e0'),'#ffffff');
 assert.equal(Look.onColor('#c6ff3d'),'#111111');
 assert.equal(Look.onColor('#111111'),'#ffffff');
 assert.equal(Look.onColor('#2e5bff'),'#ffffff');
});

test('v143: the bold look is the default; look:"calm" is the look of v142',()=>{
 const r=Look.resolve({});
 // v146: the kraft palette (the design spec's colours) is the default, and stickers stand straight unless chosen
 assert.equal(r.on,true);assert.equal(r.p.id,'kraft');assert.equal(r.bw,2);assert.equal(r.off,4);assert.equal(r.rad,20);
 assert.equal(r.fText.id,'rubik');assert.equal(r.fNum.id,'rubik');assert.equal(r.pat,'diag');assert.equal(r.tilt,false);
 assert.equal(Look.PALETTES[0].id,'kraft');assert.equal(r.p.card,'#fff6e2');assert.equal(r.p.row,'#fffdf8');assert.equal(r.p.muted,'#6b5a43');
 assert.equal(Look.resolve({look:'calm'}).on,false);
});

test('v143: stored values are checked, so an old or hand-edited file cannot break the page',()=>{
 const r=Look.resolve({pal:'nope',bw:99,off:'x',rad:-3,fText:'secular',fNum:'nope',pat:'stripes',colors:{bg:'red',hero:'#ABCDEF',pop:'#12345'}});
 assert.equal(r.p.id,'kraft');assert.equal(r.bw,2);assert.equal(r.off,4);assert.equal(r.rad,20);
 assert.equal(r.fText.id,'secular');   // a known font is kept; the text list in the dialog offers only the text faces
 assert.equal(r.fNum.id,'rubik');assert.equal(r.pat,'diag');
 assert.equal(r.c.bg,'#c9a46b');assert.equal(r.c.hero,'#abcdef');assert.equal(r.c.pop,'#2e7d4f');
 assert.equal(Look.resolve({pal:'grid'}).tilt,false);assert.equal(Look.resolve({pal:'grid',tilt:true}).tilt,true);
 assert.ok(!Look.PALETTES.some(p=>'tilt' in p));
 assert.equal(Look.resolve({pal:'chocolate'}).c.shadow,'#111111');   // v167: the chocolate palette takes its ink for the shadow
});

test('v143: the controls change the settings, and a new palette starts clean',()=>{
 const s={pal:'mint',colors:{bg:'#000000'},tilt:true,pat:'dots'};
 assert.equal(Look.handle({dataset:{lookPal:'kraft'}},s),'style');
 assert.equal(s.pal,'kraft');assert.equal(s.colors,undefined);assert.equal(s.tilt,undefined);assert.equal(s.pat,undefined);
 assert.equal(Look.handle({dataset:{lookMode:'calm'}},s),'look');assert.equal(s.look,'calm');
 assert.equal(Look.handle({dataset:{lookMode:'young'}},s),'look');assert.equal(s.look,undefined);
 Look.handle({dataset:{lookK:'bw',v:'5'}},s);assert.equal(s.bw,5);
 assert.equal(Look.handle({dataset:{lookK:'evil',v:'5'}},s),null);
 Look.handle({dataset:{lookFont:'fNum',v:'karantina'}},s);assert.equal(s.fNum,'karantina');
 assert.equal(Look.handle({dataset:{lookFont:'fNum',v:'comic'}},s),null);
 assert.equal(Look.input({dataset:{lookColor:'hero'},value:'#FF0000'},s),true);assert.equal(s.colors.hero,'#ff0000');
 assert.equal(Look.input({dataset:{lookColor:'evil'},value:'#ff0000'},s),false);assert.equal(Look.input({dataset:{lookColor:'t3'},value:'#E8862A'},s),true);assert.equal(s.colors.t3,'#e8862a');
 Look.handle({dataset:{lookColorsReset:''}},s);assert.equal(s.colors,undefined);
});

test('v143: applying sets the class and the colours on <html>; the calm look takes all of it away',()=>{
 const r=fakeRoot();
 Look.apply(r,{pal:'chocolate',tilt:true});
 assert.ok(r.cls.has('ui-young')&&r.cls.has('b-tilt'));
 assert.equal(r.props['--b-bg'],'#5c3a24');assert.equal(r.props['--b-on-bg'],'#ffffff');assert.equal(r.props['--b-hero-ink'],'#ffffff');
 assert.equal(r.props['--b-bw'],'2px');assert.match(r.props['--b-font'],/^'Rubik'/);assert.equal(r.props['--b-t2'],'#f3e6d0');
 assert.equal(r.dataset.bPattern,'none');
 Look.apply(r,{look:'calm'});
 assert.ok(!r.cls.has('ui-young')&&!r.cls.has('b-tilt'));
 assert.deepEqual(Object.keys(r.props),[]);assert.equal(r.dataset.bPattern,undefined);
});

test('v143: every rule of the bold sheet waits for html.ui-young, so the calm look is untouched',()=>{
 const text=css.replace(/\/\*[\s\S]*?\*\//g,'');
 const sels=[];let buf='';const stack=[];
 for(const ch of text){
  if(ch==='{'){const s=buf.trim();const kind=s.startsWith('@keyframes')?'kf':s.startsWith('@')?'at':'rule';
   if(kind==='rule'&&!stack.includes('kf'))sels.push(s);stack.push(kind);buf='';}
  else if(ch==='}'){stack.pop();buf='';}
  else if(ch===';'&&stack.at(-1)==='rule')buf='';
  else buf+=ch;
 }
 const split=s=>{const out=[];let d=0,cur='';for(const c of s){if(c==='(')d++;if(c===')')d--;if(c===','&&!d){out.push(cur.trim());cur='';}else cur+=c;}out.push(cur.trim());return out;};
 assert.ok(sels.length>60);
 for(const s of sels){
  if(/^\.(b-sparks|look-)/.test(s))continue;   // the sparks (made only in the bold look) and the dialog's own controls
  for(const part of split(s))assert.match(part,/^html\.ui-young/,part);
 }
 assert.match(css,/THE WAY BACK TO THE CALM LOOK/);
 assert.match(css,/v142 \(commit 56e0c5b\)/);
});

test('v143: wired into the settings, loaded before them, and the sheet before the phone layer',()=>{
 const set=read('scripts/src/98-settings.js'),m=JSON.parse(read('tools/manifest.json'));
 assert.match(set,/Look\.apply\(root,s\);/);
 assert.match(set,/look:Look\.controls\(s,esc,'mode'\)/);   // v146: the dialog is split into topics; the look comes first
 assert.match(set,/const kind=Look\.handle\(b,s\);/);
 assert.ok(m.javascript.indexOf('98-look')>-1&&m.javascript.indexOf('98-look')<m.javascript.indexOf('98-settings'));
 assert.ok(m.javascript.indexOf('75-motion-helpers')<m.javascript.indexOf('98-look'));
 assert.ok(m.css.indexOf('99-brutal')>-1&&m.css.indexOf('99-brutal')<m.css.indexOf('99-phone-lite'));
 assert.doesNotMatch(src,/mirvach\.finance\.calculators\.v1/);
});

test('v144: boxes stay straight; a tilt is only for stickers, and shadows have room',()=>{
 const rules=css.replace(/\/\*[\s\S]*?\*\//g,'');
 assert.doesNotMatch(rules,/--b-rot/);
 for(const m of rules.matchAll(/([^{}]+)\{[^{}]*\brotate:-?[0-9.]+deg[^{}]*\}/g)){
  if(/@keyframes|^\s*(from|to|\d+%)/.test(m[1]))continue;
  assert.match(m[1],/hero-status|tab-badge|calc-toggle-badge|settings-btn|tool-close|slider-thumb|svg/,m[1].trim().slice(0,120));
 }
 for(const k of ['b-stamp','b-drop','b-bump'])assert.doesNotMatch(rules.match(new RegExp('@keyframes '+k+'\\{.*'))[0],/rotate/,k);
 assert.match(css,/:is\(\.results,\.stat-grid\)\{gap:calc\(var\(--b-off\) \+ 10px\)!important\}/);
});

test('v148: a short press effect respects motion settings and figures do not bounce',()=>{
 assert.match(src,/pointerdown/);
 assert.match(src,/i<4/);
 assert.match(src,/motionAllowed\(\)/);
 assert.doesNotMatch(src,/b-bump/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)\{html\.ui-young \*/);
 assert.match(css,/html\.ui-young\.calm-motion \*\{animation:none!important\}/);
 assert.match(src,/l\.href='https:\/\/fonts\.googleapis\.com\/css2\?'/);
 assert.match(read('_headers'),/style-src[^;]*https:\/\/fonts\.googleapis\.com/);
 assert.match(read('_headers'),/font-src[^;]*https:\/\/fonts\.gstatic\.com/);
});

test('v145: everything of a field stays in its frame; the knob never covers the limits; a short column goes tight',()=>{
 const rules=css.replace(/\/\*[\s\S]*?\*\//g,'');
 const px=(re)=>Number((rules.match(re)||[])[1]);
 const track=px(/#financeApp input\[type=range\]\{height:(\d+)px!important;margin-block:(?:\d+)px/),margin=px(/#financeApp input\[type=range\]\{height:\d+px!important;margin-block:(\d+)px/);
 const knob=px(/input\[type=range\]::-webkit-slider-thumb\{\s*width:(\d+)px;height:\d+px/);
 assert.ok(track&&knob&&margin>=0);
 assert.ok((knob-track)/2<=margin,'the knob overhangs the track by no more than the space kept around it');
 assert.match(rules,/#controlsBody\.b-tight>\.field input\[type=range\]::-webkit-slider-thumb\{width:10px;height:10px\}/);
 assert.match(rules,/#controlsBody\.b-tight>\.field input\[type=range\]\{height:6px!important;margin-block:2px!important\}/);
 assert.match(src,/if\(!on&&h<60\)body\.classList\.add\('b-tight'\);else if\(on&&h>66\)body\.classList\.remove\('b-tight'\);/);
 assert.match(src,/root\.classList\.contains\('phone-lite'\)\|\|innerWidth<1051/);
 assert.match(rules,/#contentLayout\{padding-bottom:calc\(var\(--b-off\) \+ 1px\)!important\}/);
 assert.match(rules,/\.workspace\{padding:0 calc\(var\(--b-off\) \+ 1px\) 0 0!important\}/);
 assert.match(rules,/\.area-switch \.tab-badge\{position:static!important/);
});

test('v147: a screen switch has no extra entrance or number bounce',()=>{
 assert.doesNotMatch(src,/b-enter/);
 assert.doesNotMatch(css.replace(/\/\*[\s\S]*?\*\//g,''),/b-enter/);
 assert.doesNotMatch(src,/MutationObserver\(list=>/);
});

test('v150: the bold look is now "צעיר" (html.ui-young); old settings keep it, and calm stays calm',()=>{
 assert.doesNotMatch(src,/ui-brutal|מודגש/);
 assert.match(src,/card\('young',r\.on,'צעיר',/);
 for(const look of [undefined,'young','bold'])assert.equal(Look.resolve({look}).on,true,String(look));
 assert.equal(Look.resolve({look:'calm'}).on,false);
 const s={look:'calm'};assert.equal(Look.handle({dataset:{lookMode:'young'}},s),'look');assert.equal(s.look,undefined);
});

test('v150: one token file for the young look, every value inside html.ui-young; a closed corner scale built from the corner choice',()=>{
 const t=read('styles/src/99-young-tokens.css').replace(/\/\*[\s\S]*?\*\//g,'');
 const sels=[...t.matchAll(/([^{}]+)\{/g)].map(m=>m[1].trim());
 assert.deepEqual(sels,['html.ui-young']);
 for(const k of ['--space-1:4px','--space-16:64px','--control-md:40px','--radius-sm:calc(var(--b-r) * .4)','--radius-md:calc(var(--b-r) * .6)','--radius-lg:calc(var(--b-r) * 1.2)','--radius-pill:calc(var(--b-r) * 999)','--motion-base:180ms','--ease-spring:cubic-bezier(.34,1.56,.64,1)','--color-gain:var(--b-pos)'])assert.ok(t.includes(k),k);
 // at the default corner (20px) the scale is the spec's 8 / 12 / 24
 assert.deepEqual([.4,.6,1.2].map(f=>Math.round(20*f)),[8,12,24]);
 assert.match(css,/--r-s:var\(--radius-sm\);--r-m:var\(--radius-md\);--r-l:var\(--radius-lg\);/);
 assert.match(css,/--b-sh:var\(--shadow-hard\);/);
 const order=JSON.parse(read('tools/manifest.json')).css;
 assert.equal(order.indexOf('99-young-tokens')+1,order.indexOf('99-brutal'));
 // one shadow at rest and one lifted: the shadow choice is none or the standard 4px
 assert.equal(Look.resolve({off:5}).off,4);assert.equal(Look.resolve({off:0}).off,0);
});
