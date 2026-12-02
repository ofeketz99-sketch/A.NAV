'use strict';
// Budget insights (v077): averages, trend, filters and findings. Every shop, card and amount is made up.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,'scripts/src',f+'.js'),'utf8');
const ctx=vm.createContext({Date,Math,Number,String,Object,Array,Set,Map,JSON,Error,RegExp,Infinity});
vm.runInContext(['97-budget-engine','97-budget-insights'].map(read).join('')+'\nthis.B=BudgetEngine;this.I=BudgetInsights;',ctx);
const {B,I}=ctx,plain=x=>JSON.parse(JSON.stringify(x));

let n=0;
const row=(date,cents,cat,o={})=>({id:'r'+(++n),date,name:o.name||'חנות '+cat,cents,cat,need:o.need||'צורך',type:o.type||'שוטף',card:o.card||'1111',share:o.share??1,how:'mine',ok:true,standing:!!o.standing});
const month=(k,rows,o={})=>[k,{cards:Object.fromEntries((o.cards||['1111']).map(c=>[c,{issuer:'x',final:o.final!==false,asOf:''}])),rows}];
// Six whole months, food rising by ₪100 a month, car flat; a seventh month still running.
function state(){
  const ms=[];
  for(let i=0;i<6;i++){
    const k='2026-0'+(i+1);
    ms.push(month(k,[row(k+'-05',100000+i*10000,'כלב'),row(k+'-12',50000,'רכב',{name:'תחנת דלק'}),row(k+'-03',3000,'שירותים',{name:'מינוי',standing:true,need:'מותרות'})]));
  }
  ms.push(month('2026-07',[row('2026-07-02',20000,'כלב')],{final:false}));
  return B.normalize({months:Object.fromEntries(ms)});
}

test('averages count whole months only, unless asked otherwise',()=>{
  const a=I.analyze(state(),{});
  assert.equal(a.months,7);
  assert.deepEqual(plain(a.used),['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06']);
  assert.equal(a.avg,(153000+163000+173000+183000+193000+203000)/6);
  assert.equal(a.median,(173000+183000)/2);
  assert.equal(a.min.key,'2026-01');assert.equal(a.max.key,'2026-06');
  const all=I.analyze(state(),{wholeOnly:false});
  assert.equal(all.used.length,7);
});

test('trend: ₪100 more every month is a clear rise; the last three against the three before',()=>{
  const a=I.analyze(state(),{});
  assert.equal(Math.round(a.trend.slope),10000);
  assert.ok(a.trend.clear);
  assert.equal(Math.round(a.recent.diff),30000);
  const food=a.groups.find(g=>g.id==='כלב'),car=a.groups.find(g=>g.id==='רכב');
  assert.equal(Math.round(food.diff),30000);
  assert.equal(car.diff,0);
  assert.equal(a.groups[0].id,'כלב');                                    // largest first
});

test('filters: range, category (then by sub-category), need, type, card',()=>{
  const s=state();
  assert.equal(I.analyze(s,{from:'2026-03',to:'2026-04'}).used.length,2);
  const car=I.analyze(s,{cat:'רכב'});
  assert.equal(car.avg,50000);assert.equal(car.group,'sub');assert.equal(car.trend.slope,0);
  assert.equal(I.analyze(s,{need:'מותרות'}).avg,3000);
  assert.equal(I.analyze(s,{type:'חדפ'}).avg,0);                          // months stay, with 0
  assert.equal(I.analyze(s,{card:'9999'}).months,0);                     // no file of that card: no months
});

test('a charge left out of the summary is left out; refunds lower the month but are not charges',()=>{
  const s=B.normalize({months:Object.fromEntries([month('2026-01',[row('2026-01-01',10000,'כלב'),row('2026-01-02',99900,'כלב',{share:0}),row('2026-01-03',-2000,'כלב')])])});
  const a=I.analyze(s,{});
  assert.equal(a.avg,8000);
  assert.equal(a.chargesTotal,10000);
  assert.equal(a.shops.length,1);
});

test('gaps, weekdays and sizes',()=>{
  const s=B.normalize({months:Object.fromEntries([month('2026-01',[row('2026-01-04',4000,'כלב')]),month('2026-03',[row('2026-03-01',120000,'רכב')])])});
  const a=I.analyze(s,{});
  assert.deepEqual(plain(a.gaps),['2026-02']);
  assert.equal(a.weekdays[0].n,2);                                       // both on a Sunday
  assert.deepEqual(plain(a.sizes.map(x=>x.n)),[1,0,0,0,1]);
});

test('findings: the rise, the category behind it, the share of luxury',()=>{
  const f=I.findings(I.analyze(state(),{}));
  const kinds=f.map(x=>x.kind);
  assert.equal(kinds[0],'trend');assert.equal(f[0].up,true);
  assert.ok(kinds.includes('group-up'));assert.equal(f.find(x=>x.kind==='group-up').group.id,'כלב');
  assert.ok(kinds.includes('lux'));
  assert.ok(kinds.includes('every-month'));
  assert.deepEqual(plain(I.findings(I.analyze(B.normalize({}),{}))),[]);
});
