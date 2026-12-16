'use strict';
// Saving the portfolio: two tabs, and stored text that cannot be read. All records here are made up.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=n=>fs.readFileSync(path.join(__dirname,'..','scripts/src',n+'.js'),'utf8');
const {E,S}=vm.runInNewContext(src('97-portfolio-engine')+src('97-portfolio-store')+'\n({E:PortfolioEngine,S:PortfolioStore})',{Date,Math,Number,String,Object,Array,Set,Map,JSON});
const KEY='anav.portfolio.v1';
function memory(init={},limit=Infinity){
  const m=new Map(Object.entries(init));
  return {getItem:k=>m.has(k)?m.get(k):null,key:i=>[...m.keys()][i]??null,get length(){return m.size;},
    setItem(k,v){let n=String(v).length;for(const [a,b] of m)if(a!==k)n+=b.length;if(n>limit)throw Error('quota');m.set(k,String(v));},map:m};
}
let tick=0;
const open=storage=>{const s=S.create({storage,key:KEY,normalize:E.normalize,now:()=>'T'+(++tick)});const l=s.load();return {s,l,pf:l.state};};
const tx=(id,symbol,more={})=>({id,type:'buy',date:'2026-01-05',symbol,qty:1,price:10,fee:0,...more});
const text=(...t)=>JSON.stringify(E.normalize({transactions:t}));
const add=(tab,t)=>{tab.pf=E.normalize({...tab.pf,transactions:[...tab.pf.transactions,t]});const r=tab.s.save(tab.pf);if(r.ok)tab.pf=r.state;return r;};
const stored=m=>JSON.parse(m.getItem(KEY)).transactions;
const syms=list=>list.map(t=>t.symbol).sort().join();

test('two tabs each add a trade: both are kept',()=>{
  const m=memory({[KEY]:text(tx('1','AAA'))}),a=open(m),b=open(m);
  add(a,tx('2','BBB'));const r=add(b,tx('3','CCC'));
  assert.equal(syms(stored(m)),'AAA,BBB,CCC');assert.equal(r.merged,true);assert.equal(syms(b.pf.transactions),'AAA,BBB,CCC');
});
test('a tab that only saved prices does not bring back or remove trades',()=>{
  const m=memory({[KEY]:text(tx('1','AAA'))}),a=open(m),b=open(m);
  add(a,tx('2','BBB'));b.s.save(b.pf);
  assert.equal(syms(stored(m)),'AAA,BBB');
});
test('a delete here survives an add there, and an unchanged stale tab does not resurrect it',()=>{
  const m=memory({[KEY]:text(tx('1','AAA'),tx('2','BBB'))}),a=open(m),b=open(m);
  a.pf={...a.pf,transactions:a.pf.transactions.filter(t=>t.id!=='1')};a.s.save(a.pf);
  add(b,tx('3','CCC'));
  assert.equal(syms(stored(m)),'BBB,CCC');
});
test('an edit in one tab wins over a delete in the other',()=>{
  const m=memory({[KEY]:text(tx('1','AAA'))}),a=open(m),b=open(m);
  a.pf={...a.pf,transactions:[]};a.s.save(a.pf);
  b.pf=E.normalize({...b.pf,transactions:[{...b.pf.transactions[0],price:99}]});b.s.save(b.pf);
  assert.equal(stored(m)[0].price,99);
});
test('field order does not count as an edit',()=>{
  const m=memory({[KEY]:text(tx('1','AAA',{opening:true}))}),a=open(m),b=open(m);
  a.pf={...a.pf,transactions:a.pf.transactions.map(t=>({...t,tradePlan:{reason:'r',tags:[],target:null,stop:null,horizonDays:null,exitReason:''}}))};
  a.s.save(a.pf);b.pf=b.s.sync(b.pf);
  a.pf={...a.pf,transactions:[]};a.s.save(a.pf);b.s.save(b.pf);
  assert.equal(stored(m).length,0);
});
test('sync shows the other tab\'s records and reports nothing twice',()=>{
  const m=memory({[KEY]:text(tx('1','AAA'))}),a=open(m),b=open(m);
  add(a,tx('2','BBB'));
  b.pf=b.s.sync(b.pf);assert.equal(syms(b.pf.transactions),'AAA,BBB');assert.equal(b.s.sync(b.pf),null);
});
test('one account value per date after a merge; ours is kept',()=>{
  const m=memory(),a=open(m),b=open(m),snap=(id,value)=>({id,date:'2026-02-01',value,currency:'ILS',note:''});
  a.s.save({...a.pf,snapshots:[snap('x',1)]});const r=b.s.save({...b.pf,snapshots:[snap('y',2)]});
  assert.equal(r.state.snapshots.length,1);assert.equal(r.state.snapshots[0].value,2);
});
test('unreadable text is copied exactly before anything is written over it',()=>{
  const raw='{"transactions":[{"id":"a","symbol":"OLD"',m=memory({[KEY]:raw}),t=open(m);
  assert.equal(t.l.status,'damaged');assert.equal(m.getItem(KEY),raw);
  add(t,tx('1','NEW'));
  assert.equal(m.getItem(t.s.copies()[0]),raw);assert.equal(syms(stored(m)),'NEW');
  open(m);assert.equal(t.s.copies().length,1);
});
test('valid JSON of the wrong shape counts as unreadable',()=>{
  for(const raw of ['[]','5','"x"','{"transactions":{}}']){const m=memory({[KEY]:raw});assert.equal(open(m).l.status,'damaged');}
});
test('records that cannot be read are dropped from the screen but the original text is kept',()=>{
  const raw=JSON.stringify({transactions:[tx('1','AAA'),{id:'2',type:'mystery',date:'2026-01-01'}]}),m=memory({[KEY]:raw}),t=open(m);
  assert.equal(t.l.status,'partial');assert.equal(t.l.dropped,1);assert.equal(m.getItem(t.s.copies()[0]),raw);
});
test('no room for the copy: nothing is saved until the user takes the data out',()=>{
  const raw='x'.repeat(100),m=memory({[KEY]:raw},150),t=open(m);
  assert.equal(t.s.isBlocked(),true);assert.equal(add(t,tx('1','NEW')).ok,false);assert.equal(m.getItem(KEY),raw);
  t.s.unblock();assert.equal(t.s.isBlocked(),false);
});
test('a failed write keeps what is stored and is reported',()=>{
  const start=text(tx('1','AAA')),m=memory({[KEY]:start},start.length+20),t=open(m);
  const r=add(t,tx('2','BBB'));
  assert.equal(r.ok,false);assert.equal(r.reason,'write');assert.equal(m.getItem(KEY),start);
});
test('another tab leaving unreadable text: it is copied, then our records are saved',()=>{
  const m=memory({[KEY]:text(tx('1','AAA'))}),a=open(m);
  m.map.set(KEY,'broken');assert.equal(a.s.sync(a.pf),null);add(a,tx('2','BBB'));
  assert.equal(syms(stored(m)),'AAA,BBB');assert.equal(m.getItem(a.s.copies()[0]),'broken');
});
test('the app loads and saves the portfolio only through the store',()=>{
  const app=['98-investments','98-investments-dialog','98-investments-events','98-investments-history','98-investments-export'].map(src).join(''); // one file until v076
  assert.match(app,/PortfolioStore\.create\(/);assert.doesNotMatch(app,/setItem\(PF_KEY/);assert.doesNotMatch(app,/readJson\(PF_KEY\)/);
});
