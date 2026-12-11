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

// ---- v080: the total of the period, and the user's own classifications ----
test('the period total counts every month shown, also one that is not whole',()=>{
  const a=I.analyze(state(),{});
  assert.equal(a.total,153000+163000+173000+183000+193000+203000+20000);
  assert.equal(a.n,19);assert.equal(a.partial,1);
  const food=a.groups.find(g=>g.id==='כלב');
  assert.equal(food.all,100000+110000+120000+130000+140000+150000+20000);
  assert.equal(food.total,food.all-20000); // the averages stay on whole months
  const one=I.analyze(state(),{cat:'רכב',from:'2026-02',to:'2026-04'});
  assert.equal(one.total,150000);assert.equal(one.n,3);
});

function tagged(){
  let s=state(),r=B.addDim(s,'מי שילם');s=r.state;const d=r.id;
  r=B.addDimValue(s,d,'אני');s=r.state;const me=r.id;
  r=B.addDimValue(s,d,'משותף');s=r.state;const both=r.id;
  const ids=k=>s.months[k].rows.filter(x=>x.cat==='רכב').map(x=>x.id);
  s=B.setTag(s,[...ids('2026-01'),...ids('2026-02')],d,me).state;
  s=B.setTag(s,ids('2026-03'),d,both).state;
  return {s,d,me,both};
}
test('own classification: group by it and filter by a value',()=>{
  const {s,d,me,both}=tagged();
  const a=I.analyze(s,{by:d});
  assert.equal(a.group,'dim');
  const g=id=>a.groups.find(x=>x.id===id);
  assert.equal(g(me).all,100000);assert.equal(g(both).all,50000);assert.equal(g(me).name,'אני');
  assert.equal(g(I.NOCAT).name,'בלי מי שילם');
  assert.equal(I.analyze(s,{tag:d+'|'+me}).total,100000);
  assert.equal(I.analyze(s,{tag:d+'|'+I.NOCAT}).total,a.total-150000);
});

test('steps: the change from the whole month before, and a three-month average of whole months',()=>{
  const st=plain(I.steps(I.analyze(state(),{cat:'כלב',wholeOnly:false}).series));
  assert.deepEqual(st.map(x=>x.key),['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07']);
  assert.equal(st[0].diff,null);assert.equal(st[1].diff,10000);assert.equal(st[1].pct,10);
  assert.equal(st[1].ma3,null);assert.equal(st[2].ma3,110000);assert.equal(st[5].ma3,140000);
  assert.equal(st[6].whole,false);assert.equal(st[6].diff,null,'a month still running is not compared');assert.equal(st[6].ma3,null);
});
test('compare: two months by category, the largest difference first; not included and other cards are left out',()=>{
  const s=state();s.months['2026-06'].rows.push(row('2026-06-20',9000,'ביגוד',{card:'2222'}),row('2026-06-21',7000,'ביגוד',{share:0}));
  const c=plain(I.compare(s,'2026-06','2026-05'));
  assert.equal(c.rows[0].id,'כלב');assert.equal(c.rows[0].diff,10000);assert.equal(c.rows[0].pct,10000/140000*100);
  assert.equal(c.rows.find(r=>r.id==='ביגוד').a,9000,'the excluded one is left out');assert.equal(c.rows.find(r=>r.id==='ביגוד').pct,null);
  assert.equal(c.total.diff,19000);assert.equal(c.n.a,4);
  assert.equal(plain(I.compare(s,'2026-06','2026-05',{card:'1111'})).rows.find(r=>r.id==='ביגוד'),undefined);
  assert.equal(plain(I.compare(s,'2026-06','2030-01')).total.b,0,'a month that is not there is zero');
});

test('anomalies: a charge far above the usual one at its shop, a category far above its average, a charge twice',()=>{
  const s=state();
  s.months['2026-07'].rows.push(row('2026-07-08',300000,'רכב',{name:'תחנת דלק'}),row('2026-07-09',2500,'שירותים',{name:'קיוסק'}),row('2026-07-09',2500,'שירותים',{name:'קיוסק'}));
  const a=plain(I.anomalies(s,'2026-07'));
  assert.equal(a.charges.length,1);assert.equal(a.charges[0].row.name,'תחנת דלק');assert.equal(a.charges[0].usual,50000);assert.equal(a.charges[0].times,6);
  assert.deepEqual(a.cats.map(c=>c.id),['רכב'],'car went from 500 to 3000; food rises slowly and is not odd');
  assert.equal(a.dups.length,1);assert.equal(a.dups[0].n,2);
  assert.equal(plain(I.anomalies(s,'2026-07',{card:'9999'})).charges.length,0,'another card');
  assert.deepEqual(plain(I.anomalies(s,'2026-02')),{charges:[],cats:[],dups:[]},'too little history');
  assert.deepEqual(plain(I.anomalies(s,'2030-01')),{charges:[],cats:[],dups:[]});
});
