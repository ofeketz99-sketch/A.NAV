'use strict';
// The budget file in the user's folder. The folder and the browser database are in memory; data is made up.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'scripts/src',f+'.js'),'utf8');
const ctx=vm.createContext({Date,Math,Number,String,Object,Array,Set,Map,JSON,TextDecoder,Uint8Array,DataView,Blob,Response,DecompressionStream,Error,RegExp,Promise,setTimeout,clearTimeout});
vm.runInContext(['97-portfolio-engine','97-portfolio-store','97-excel-import','97-budget-engine','97-budget-file'].map(read).join('')+'\nthis.B=BudgetEngine;this.S=PortfolioStore;this.F=BudgetFile;',ctx);
const {B,S,F}=ctx,plain=x=>JSON.parse(JSON.stringify(x));
const memory=()=>{const m=new Map();return {m,get:async k=>m.get(k),set:async(k,v)=>{m.set(k,v);},del:async k=>{m.delete(k);}};};
function disk(files={}){
  const d={files,ok:true,gone:false,fail:false,writes:0,name:'A.NAV'},at=()=>{if(d.gone)throw new F.FileError('missing');};
  d.handle=d;d.permission=async()=>d.ok;d.list=async()=>{at();return Object.keys(files);};
  d.read=async n=>{at();if(!(n in files))throw new F.FileError('missing');return files[n];};
  d.write=async(n,t)=>{at();if(d.fail)throw new F.FileError('error');files[n]=t;d.writes++;};
  return d;
}
// A browser: its copy of the budget, and the file module.
function browser(state,db=memory()){
  const b={bg:state,db,used:0};
  b.f=F.create({db,delay:1,B:{normalize:B.normalize,empty:()=>B.normalize(null),merge:(x,m,t)=>B.merge(x,m,t,S),count:B.countRows},get:()=>b.bg,use:s=>{b.bg=s;b.used++;}});
  b.edit=f=>{b.bg=f(b.bg);b.f.save();return b.f.sync();};
  return b;
}
const charge=(name,a,d)=>({date:d,name,cents:a,orig:a/100,origCur:'₪',voucher:'v'+name,inst:null,credit:false,standing:false,abroad:false,online:false,discount:'',chargedOn:null});
const add=(st,p)=>B.addStatement(st,{period:p,card:'0000',issuer:'x',final:true,asOf:p+'-28',chargeDate:'',sections:{pending:[],immediate:[],regular:['חנות דמיון','מכולת דמיון'].map((n,i)=>charge(n,1000+i,p+'-05'))}},{}).state;
const empty=()=>B.normalize(null),one=()=>add(empty(),'2026-03'),row=(st,n,k='2026-03')=>st.months[k].rows.find(r=>r.name===n);
const set=(st,n,cat)=>B.setLabel(st,row(st,n).id,{cat},true).state,drop=(st,k)=>{const m={...st.months};delete m[k];return {...st,months:m};};
const inFile=d=>B.normalize(F.parse(d.files[F.NAME]));

test('choosing a folder writes the file, every change reaches it, and it is an ordinary backup file',async()=>{
  const d=disk(),a=browser(one());assert.equal(await a.f.choose(d),'ok');
  assert.deepEqual(plain(inFile(d)),plain(one()));
  const j=JSON.parse(d.files[F.NAME]);assert.equal(j.format,'anav-budget-backup');assert.equal(j.version,1);
  await a.edit(s=>add(s,'2026-04'));assert.ok(inFile(d).months['2026-04']);assert.deepEqual(Object.keys(d.files),[F.NAME],'one file');
});
test('a new computer takes the file; data that was already there is kept, and the file decides',async()=>{
  const d=disk(),a=browser(set(one(),'חנות דמיון','ביגוד'));await a.f.choose(d);
  const n=browser(empty());await n.f.choose(d);assert.deepEqual(plain(n.bg),plain(a.bg));
  const b=browser(add(set(one(),'חנות דמיון','כלב'),'2026-05'));await b.f.choose(d);
  assert.equal(row(b.bg,'חנות דמיון').cat,'ביגוד');assert.ok(b.bg.months['2026-05']);assert.ok(inFile(d).months['2026-05']);
});
test('two computers: both edits are kept, deletions hold, and they settle without endless writing',async()=>{
  const d=disk(),a=browser(add(one(),'2026-01')),b=browser(empty());await a.f.choose(d);await b.f.choose(d);
  await a.edit(s=>set(s,'חנות דמיון','ביגוד'));await b.edit(s=>drop(set(s,'מכולת דמיון','כלב'),'2026-01'));await a.f.sync();await b.f.sync();
  for(const x of [a,b]){assert.equal(row(x.bg,'חנות דמיון').cat,'ביגוד');assert.equal(row(x.bg,'מכולת דמיון').cat,'כלב');assert.equal(x.bg.months['2026-01'],undefined);}
  const n=d.writes;for(let i=0;i<3;i++){await a.f.sync();await b.f.sync();}assert.equal(d.writes,n);
});
test('after a restart the folder is remembered; work done while it was away is merged by its real base',async()=>{
  const d=disk(),a=browser(add(one(),'2026-01')),b=browser(empty());await a.f.choose(d);await b.f.choose(d);
  d.ok=false;await a.edit(s=>set(s,'חנות דמיון','ביגוד'));assert.equal(a.f.status().state,'ask');
  d.ok=true;await b.edit(s=>drop(s,'2026-01'));
  const again=browser(a.bg,a.db);await again.f.start();assert.equal(again.f.status().state,'ok');
  assert.equal(row(again.bg,'חנות דמיון').cat,'ביגוד');assert.equal(again.bg.months['2026-01'],undefined);assert.equal(row(inFile(d),'חנות דמיון').cat,'ביגוד');
});
test('an empty or damaged browser copy never empties the file',async()=>{
  const d=disk(),a=browser(add(one(),'2026-04'));await a.f.choose(d);
  const lost=browser(empty(),a.db);await lost.f.start();assert.ok(lost.bg.months['2026-03']&&inFile(d).months['2026-03']);
  const part=browser(drop(a.bg,'2026-04'),a.db);await part.f.start(false);assert.ok(part.bg.months['2026-04']&&inFile(d).months['2026-04']);
});
test('a file that cannot be read is not written over; it can be set aside',async()=>{
  for(const broken of ['','{','[]','{"format":"anav-portfolio-backup"}']){
    const d=disk(),a=browser(one());await a.f.choose(d);d.files[F.NAME]=broken;
    await a.edit(s=>add(s,'2026-04'));assert.equal(a.f.status().state,'bad');assert.equal(d.files[F.NAME],broken);
    assert.equal(await a.f.rewrite(),'ok');assert.ok(inFile(d).months['2026-04']);assert.ok(Object.entries(d.files).some(([n,t])=>/damaged/.test(n)&&t===broken));
  }
  const d=disk(),a=browser(one());await a.f.choose(d);const newer=d.files[F.NAME]=d.files[F.NAME].replace('"version": 1','"version": 2');
  await a.edit(s=>add(s,'2026-04'));assert.equal(a.f.status().state,'newer');assert.equal(d.files[F.NAME],newer);
});
test('a missing folder, a failed write and a deleted file recover by themselves',async()=>{
  const d=disk(),a=browser(one());await a.f.choose(d);
  d.gone=true;await a.edit(s=>add(s,'2026-04'));assert.equal(a.f.status().state,'missing');
  d.gone=false;d.fail=true;await a.f.sync();assert.equal(a.f.status().state,'error');
  d.fail=false;delete d.files[F.NAME];await a.f.sync();assert.equal(a.f.status().state,'ok');assert.ok(inFile(d).months['2026-04']);
});
test('stopping forgets the folder and leaves the file',async()=>{
  const d=disk(),a=browser(one());await a.f.choose(d);await a.f.stop();assert.equal(a.f.status().state,'off');const was=d.files[F.NAME];
  await a.edit(s=>add(s,'2026-04'));assert.equal(d.files[F.NAME],was);
  const again=browser(a.bg,a.db);await again.f.start();assert.equal(again.f.status().state,'off');
});
test('wiring: order, markup, and the headers allow every address the site calls',()=>{
  const man=require('../tools/manifest.json').javascript;assert.ok(man.indexOf('97-budget-engine')<man.indexOf('97-budget-file')&&man.indexOf('97-budget-file')<man.indexOf('98-budget'));
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');for(const id of ['budFileBtn','budFileOther','budFileStop'])assert.match(html,new RegExp('id="'+id+'"'));
  const h=fs.readFileSync(path.join(root,'_headers'),'utf8');assert.match(h,/script-src 'self';/);assert.match(h,/connect-src 'self' https/);
  const calls=['97-market-data','98-market-strip'].map(read).join('');
  for(const x of ['api.exchange.coinbase.com','api.binance.com','api.frankfurter.dev','api.alternative.me','production.dataviz.cnn.io','query1.finance.yahoo.com','api.allorigins.win','corsproxy.io'])assert.equal(h.includes(x),calls.includes(x),x);
  assert.doesNotMatch(read('97-budget-file'),/localStorage|fetch\(/);
});
