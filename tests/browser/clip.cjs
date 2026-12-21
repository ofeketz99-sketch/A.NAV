#!/usr/bin/env node
'use strict';
// v135 · Looks for cut text in a real browser, on every screen, in the widths the site is used in. Not part of `npm test`
// (which needs no packages). Every symbol, shop, date and amount is made up.
//   npm install --no-save playwright @fontsource-variable/heebo && npx playwright install chromium
//   npm run test:browser            (CHROME=/path/to/chrome uses an installed browser; SHOTS=folder also keeps pictures)
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),vm=require('node:vm');
const {chromium}=require('playwright');
const root=path.join(__dirname,'../..'),read=f=>fs.readFileSync(path.join(root,'scripts/src',f+'.js'),'utf8');
const SIZES=[[1440,900],[1366,768],[1366,740],[1366,650],[1366,600],[1536,730],[390,844],[360,740]];

// ---- made-up data, through the site's own engines ----
function records(){
  const ctx=vm.createContext({Date,Math,Number,String,Object,Array,Set,Map,JSON,Error,RegExp,Promise,setTimeout,clearTimeout,TextDecoder,Uint8Array,DataView,Blob,Response,DecompressionStream});
  vm.runInContext(['97-portfolio-engine','97-budget-engine'].map(read).join('')+'\nthis.E=PortfolioEngine;this.B=BudgetEngine;',ctx);
  const {E,B}=ctx,iso=d=>d.toISOString().slice(0,10),now=new Date(),cur=iso(now).slice(0,7);
  const row=(name,ils,date,o={})=>({date,name,cents:ils*100,orig:ils,origCur:'₪',voucher:'',inst:null,credit:false,standing:false,abroad:false,online:false,discount:'',chargedOn:null,...o});
  let s=B.normalize(null);
  for(let i=4;i>=0;i--){
    const k=B.shift(cur,-i),rows=[row('סופר לדוגמה',412,k+'-01'),row('חנות לא מוכרת',1284,k+'-01'),row('פיצה לדוגמה',96+i*7,k+'-01'),row('NETFLIX',55,k+'-01',{standing:true})];
    s=B.addStatement(s,{period:k,card:'0000',issuer:'x',final:i>0,asOf:i?B.shift(k,1)+'-11':iso(now),chargeDate:B.shift(k,1)+'-10',sections:{pending:[],immediate:[],regular:rows}},{}).state;
  }
  const day=n=>iso(new Date(now-n*864e5)),tx=[{id:'d',type:'deposit',date:day(300),amount:60000,currency:'ILS',fee:0}];
  // v137: one open position has a stop and one has none, so the open risk shows both lists.
  ['AAA','BBB','CCC','DDD'].forEach((symbol,i)=>{tx.push({id:'b'+i,type:'buy',date:day(200-i*20),symbol,qty:20+i,price:100+i*37.5,fee:5,...(i===2?{tradePlan:{stop:150}}:{})});if(i<2)tx.push({id:'s'+i,type:'sell',date:day(180-i*20),symbol,qty:20+i,price:112+i*20,fee:5});});
  const pf=E.normalize({...E.defaults(),instruments:Object.fromEntries(['AAA','BBB','CCC','DDD'].map(a=>[a,{market:'TASE',currency:'ILS'}])),transactions:tx,snapshots:[[280,60400],[120,63900],[10,66100]].map(([n,value],i)=>({id:'v'+i,date:day(n),value}))});
  return {'anav.budget.v1':JSON.stringify(s),'anav.portfolio.v1':JSON.stringify(pf)};
}

// ---- the site, and its font from a package so that widths do not depend on the network ----
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer((q,r)=>{
  // '/' becomes index.html before the path is made native (on Windows path.normalize turns '/' into '\').
  const f=path.join(root,path.normalize(decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html')));
  if(!f.startsWith(root)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);return r.end();}
  r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);
});
function font(){
  const dir=path.join(path.dirname(require.resolve('@fontsource-variable/heebo/package.json')),'files');
  return [['latin','U+0000-00FF,U+2000-200A,U+2011-206F,U+20AC,U+2122,U+2212'],['hebrew','U+0590-05FF,U+200B-2010,U+20AA,U+25CC,U+FB1D-FB4F']].map(([n,range])=>'@font-face{font-family:Heebo;font-weight:100 900;src:url(data:font/woff2;base64,'+fs.readFileSync(path.join(dir,'heebo-'+n+'-wght-normal.woff2')).toString('base64')+') format("woff2");unicode-range:'+range+'}').join('');
}

// ---- in the page: text that a box hides, with no way to scroll to it ----
function cut(){
  const out=[],hides=v=>v==='hidden'||v==='clip',scrolls=v=>v==='auto'||v==='scroll';
  const walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n;n=walk.nextNode();){
    const e=n.parentElement;
    if(!n.data.trim()||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||e.closest('.inv-sr,.gr-sr,.goal-lock-txt,.inv-act-txt,[aria-hidden="true"]:not(.tab-badge),option,select,textarea'))continue;
    const g=document.createRange();g.selectNodeContents(n);const r=g.getBoundingClientRect();
    if(r.width<2||r.height<2)continue;
    // A line box is taller than its letters, so a few pixels above and below are air.
    const air=Math.min(4,r.height*.2);let x=false,y=false;
    for(let p=e;p&&p!==document.documentElement;p=p.parentElement){
      const s=getComputedStyle(p),z=p.getBoundingClientRect();
      if(p!==e&&s.position==='fixed'&&!z.width)break;
      if(scrolls(s.overflowX))x=true;if(scrolls(s.overflowY))y=true;
      // Rows that run under the edge of a scrolled list are not cut.
      const dx=x?0:hides(s.overflowX)?Math.max(r.right-z.right,z.left-r.left):0,dy=y?0:hides(s.overflowY)?Math.max(r.bottom-z.bottom,z.top-r.top)-air:0;
      if((dx>2&&dx<r.width)||(dy>1&&dy+air<r.height)){
        if(s.textOverflow==='ellipsis'&&dx>2&&dy<=1)break;   // shortened on purpose, with "…"
        out.push(n.data.trim().slice(0,28)+' ['+(p.id||String(p.className.baseVal??p.className).split(' ')[0]||p.tagName)+' '+Math.round(Math.max(dx,dy))+'px]');break;
      }
      if(s.position==='fixed')break;
    }
  }
  // A field of a calculator that is taller than its row runs into the next one.
  const rows=[...document.querySelectorAll('#controlsBody>.field')].filter(f=>f.checkVisibility());
  rows.forEach(f=>{const z=f.getBoundingClientRect();for(const t of f.querySelectorAll('.limits span,.field-top label,.value-box')){const r=t.getBoundingClientRect();if(t.checkVisibility()&&r.height>1&&r.bottom>z.bottom+2)out.push((t.textContent.trim()||'the value box')+' [below its row '+Math.round(r.bottom-z.bottom)+'px]');}});
  // The switch of a field (% | ₪) runs under its value box; a number badge is cut by its button or by the frame.
  rows.forEach(f=>{const b=f.querySelector('.value-box')?.getBoundingClientRect(),w=f.querySelector('.pos-target-switch')?.getBoundingClientRect();if(b&&w&&w.width&&b.width&&w.left<b.right-1&&w.right>b.left+1&&w.top<b.bottom&&w.bottom>b.top)out.push('switch under the box ['+(f.dataset.field||f.querySelector('label')?.textContent)+' '+Math.round(b.right-w.left)+'px]');});
  for(const t of document.querySelectorAll('.tab-badge')){
    if(!t.checkVisibility())continue;const r=t.getBoundingClientRect();
    for(let p=t.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p),z=p.getBoundingClientRect();if(scrolls(s.overflowX))break;if(hides(s.overflowY)&&z.top-r.top>.5){out.push('badge '+t.textContent+' ['+(p.id||p.className)+' '+(z.top-r.top).toFixed(1)+'px]');break;}}
  }
  // v157: the controls of the young look (99-young-controls.css). A switch is one line of one height, what is chosen in it is as
  // round as its track, and nothing in it or in a bar stands outside the frame unless the frame scrolls.
  if(document.documentElement.classList.contains('ui-young')){
    const name=e=>e.id||String(e.className).split(' ')[0],vis=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
    for(const t of document.querySelectorAll('#financeApp :is(.area-switch,.lite-view-switch,.view-mode,.inv-chips:not(.inv-chips-soft),.gr-seg)')){
      if(!vis(t))continue;const z=t.getBoundingClientRect(),h=Math.round(z.height);
      if(!(innerWidth>760&&innerHeight<=760?[36,28]:[40,32]).includes(h))out.push('switch height '+h+' ['+name(t)+']');
      if(z.right>innerWidth+1||z.left<-1)out.push('switch wider than the screen ['+name(t)+']');
      for(const b of t.querySelectorAll('button')){
        if(!vis(b))continue;const r=b.getBoundingClientRect(),s=getComputedStyle(b);
        if(r.top<z.top||r.bottom>z.bottom)out.push(b.textContent.trim()+' stands out of its switch ['+name(t)+']');
        if(b.matches('[aria-pressed="true"],[aria-selected="true"],[aria-checked="true"]')&&parseFloat(s.borderTopRightRadius)<r.height/2-1&&parseFloat(getComputedStyle(t).borderTopRightRadius)>r.height/2)out.push(b.textContent.trim()+' is squarer than its switch ['+name(t)+']');
      }
    }
    for(const bar of document.querySelectorAll('#financeApp :is(.tabs-bar,.invest-bar)')){
      if(!vis(bar))continue;const z=bar.getBoundingClientRect();
      for(const b of bar.querySelectorAll(':is(.workspace-tools,.invest-tools) :is(button,select)')){if(!vis(b)||b.closest('[role=menu]'))continue;const r=b.getBoundingClientRect();if(r.bottom>z.bottom||r.top<z.top||r.left<z.left||r.right>z.right)out.push((b.textContent.trim().slice(0,14)||name(b))+' stands out of the bar');}
    }
    for(const s of document.querySelectorAll('#financeApp .bud-table tr[data-id] select'))if(vis(s)&&s.getBoundingClientRect().width<80)out.push('a select too narrow for its text ['+Math.round(s.getBoundingClientRect().width)+'px]');
  }
  return [...new Set(out)];
}

(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/',css=font(),data=records(),shots=process.env.SHOTS;
  if(shots)fs.mkdirSync(shots,{recursive:true});
  const browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
  let bad=0,screens=0;
  for(const [width,height] of SIZES){
    const phone=width<761,cx=await browser.newContext({viewport:{width,height},isMobile:phone,hasTouch:phone,reducedMotion:'reduce',bypassCSP:true});
    await cx.route(u=>u.hostname!=='127.0.0.1',r=>r.request().url().includes('fonts.googleapis.com')?r.fulfill({contentType:'text/css',headers:{'access-control-allow-origin':'*'},body:css}):r.abort());
    await cx.addInitScript(d=>{for(const k in d)if(!localStorage.getItem(k))localStorage.setItem(k,d[k]);},data);
    const pg=await cx.newPage(),errors=[];pg.on('pageerror',e=>errors.push(String(e)));
    await pg.goto(url);await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(700);
    if(!await pg.evaluate(()=>document.fonts.check('700 14px Heebo','א')&&[...document.fonts].some(f=>f.status==='loaded')))throw Error('Heebo was not loaded');
    const look=async name=>{
      await pg.waitForTimeout(450);screens++;
      const found=await pg.evaluate(cut);
      if(shots)await pg.screenshot({path:path.join(shots,width+'x'+height+'-'+name+'.png')});
      if(found.length){bad+=found.length;console.log('CUT  '+width+'×'+height+' '+name+'\n       '+found.slice(0,12).join('\n       '));}
    };
    const tabs=async sel=>pg.$$eval(sel,l=>l.filter(e=>e.checkVisibility()).map(e=>e.id||e.dataset.tab));
    for(const t of await tabs('#tabList .tab')){await pg.evaluate(t=>(document.getElementById(t)||document.querySelector('#tabList .tab[data-tab="'+t+'"]')).click(),t);await look('calc-'+t);}
    // v136: the symbol of the position calculator: the list of the portfolio's symbols open, then a symbol the site has no
    // price for (no network here), with the line beside the entry price; then back to no symbol.
    if((await tabs('#tabList .tab')).includes('position')){
      const sym=(v,enter)=>pg.evaluate(([v,enter])=>{const i=document.getElementById('positionSymbol');i.focus();i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));if(enter)i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));},[v,enter]);
      await pg.evaluate(()=>document.querySelector('#tabList .tab[data-tab="position"]').click());
      await sym('A',false);await look('calc-position-list');
      await sym('A',true);await pg.waitForTimeout(800);await look('calc-position-symbol');
      if(!await pg.evaluate(()=>document.querySelector('#controlsBody :is(.pos-live,.pos-quote)')?.textContent))throw Error('no line beside the entry price');
      // v137: the pick stays the pick (the old field's blur used to put back the typed 'A').
      const picked=await pg.evaluate(()=>document.getElementById('positionSymbol').value);
      if(picked!=='AAA')throw Error('the symbol picked from the list became '+JSON.stringify(picked));
      await sym('',true);await pg.waitForTimeout(200);
    }
    for(const [area,app] of [['invest','#investApp'],['budget','#budgetApp']]){
      await pg.click('[data-area-target='+area+']');await pg.waitForTimeout(300);
      for(const id of await tabs(app+' .invest-tabs [role=tab]')){await pg.evaluate(i=>document.getElementById(i).click(),id);await look(id);}
    }
    await pg.click('#homeBtn');await look('home');
    if(errors.length){bad+=errors.length;console.log('ERROR '+width+'×'+height+' '+errors.join(' | '));}
    await cx.close();
  }
  await browser.close();server.close();
  console.log(screens+' screens, '+bad+' problems');process.exit(bad?1:0);
})().catch(e=>{console.error(e);process.exit(1);});
