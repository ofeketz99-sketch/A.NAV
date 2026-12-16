'use strict';
// v136: the symbol of the position calculator — suggestions, filled numbers vs typed ones, quote lines, and the wiring.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ctx=vm.createContext({Date,Math,Number,String,Object,Array,Map,Set,JSON,Error,Promise,RegExp,setTimeout,clearTimeout,AbortController});
vm.runInContext(read('scripts/src/97-market-data.js')+read('scripts/src/97-position-quote.js')+'\nthis.MD=MarketData;this.PQ=PositionQuote;',ctx);
const {MD,PQ}=ctx;

const data={
  holdings:[{symbol:'TEVA',market:'TASE',qty:40,valueIls:2400000,name:'טבע'},{symbol:'AAPL',market:'US',qty:3,valueIls:6000000,name:'Apple'}],
  instruments:{TEVA:{market:'TASE',name:'טבע'},AAPL:{market:'US',name:'Apple'},MSFT:{market:'US',name:'Microsoft'},ESLT:{market:'TASE',name:'אלביט'}},
  transactions:[{symbol:'MSFT',date:'2026-10-01'},{symbol:'ESLT',date:'2026-11-20'},{symbol:'AAPL',date:'2026-09-01'}]
};

test('suggestions: held first by value, then the log by last activity; a term matches the start first',()=>{
  assert.deepEqual(Array.from(PQ.suggest('',data),x=>x.symbol),['AAPL','TEVA','ESLT','MSFT']);
  assert.deepEqual(Array.from(PQ.suggest('m',data),x=>x.symbol),['MSFT']);
  assert.deepEqual(Array.from(PQ.suggest('te',data),x=>x.symbol),['TEVA']);
  assert.deepEqual(Array.from(PQ.suggest('אלב',data),x=>x.symbol),['ESLT']);   // by name
  const t=PQ.suggest('',data)[1];
  assert.equal(t.held,40);assert.equal(t.market,'TASE');
  assert.equal(PQ.suggest('',{}).length,0);
});
test('market: the log knows it, crypto by name, otherwise the market on show',()=>{
  assert.equal(PQ.marketOf('teva',data.instruments,'US'),'TASE');
  assert.equal(PQ.marketOf('BTC',{},'US'),'CRYPTO');
  assert.equal(PQ.marketOf('NVDA',{},'TASE'),'TASE');
  assert.equal(PQ.marketOf('NVDA',{},undefined),'US');
  assert.ok(PQ.valid('BRK.B')&&PQ.valid('AAPL')&&!PQ.valid('A A')&&!PQ.valid('')&&!PQ.valid('ABCDEFGHIJKLM'));
});
test('a filled number is replaced only while it is the number the site put there; a typed one stays',()=>{
  assert.equal(PQ.mayReplace(187.2,187.2),true);
  assert.equal(PQ.mayReplace(190,187.2),false);
  assert.equal(PQ.mayReplace(187.2,undefined),false);
  // the account: before it was ever filled, only the calculator's starting value is replaced
  assert.equal(PQ.mayFillAccount(100000,undefined,100000),true);
  assert.equal(PQ.mayFillAccount(250000,undefined,100000),false);
  assert.equal(PQ.mayFillAccount(312000,312000,100000),true);
  assert.equal(PQ.mayFillAccount(300000,312000,100000),false);
});
test('the line next to a price: source and time; an old price says so',()=>{
  const now=Date.parse('2026-12-16T14:30:00');
  const fresh={price:187.2,asOf:new Date(now-20*6e4).toISOString(),source:'twelvedata',fetchedAt:new Date(now).toISOString()};
  const d=PQ.describe(fresh,'stock',now,MD.SOURCES,MD.isStale);
  assert.match(d.text,/^Twelve Data · \d\d:\d\d$/);assert.equal(d.stale,false);
  const old=PQ.describe({...fresh,asOf:new Date(now-6*864e5).toISOString()},'stock',now,MD.SOURCES,MD.isStale);
  assert.equal(old.stale,true);assert.match(old.text,/ · ישן$/);assert.match(old.text,/\d\d\/\d\d \d\d:\d\d/);
  assert.equal(PQ.describe({rate:3.7,asOf:'2026-12-15',source:'ecb'},'fx',now,MD.SOURCES,MD.isStale).text,'ECB (Frankfurter) · 15/12');
  assert.equal(PQ.describe(null),null);
});
// A fake network: /api/market as the site serves it, and the public crypto and rate providers.
function fakeFetch(opts={}){
  return async url=>{
    if(opts.offline)throw new TypeError('Failed to fetch');
    const j=o=>({ok:true,status:200,json:async()=>o});
    if(url.includes('ping=1'))return opts.noKey?j({ok:false,provider:null}):j({ok:true,provider:'twelvedata'});
    if(url.startsWith('/api/market?symbols=')){
      const syms=decodeURIComponent(url.split('=')[1]).split(',');
      const known={AAPL:{price:187.2,currency:'USD'},'TEVA:TASE':{price:61.5,currency:'ILS'}};
      return j({provider:'twelvedata',quotes:syms.filter(s=>known[s]).map(s=>({symbol:s,...known[s],asOf:'2026-12-16T14:00:00Z',source:'twelvedata'})),errors:syms.filter(s=>!known[s]).map(s=>({symbol:s,message:'not found'}))});
    }
    if(url.includes('frankfurter'))return j({date:'2026-12-15',rates:{ILS:3.6512}});
    return {ok:false,status:404,json:async()=>({})};
  };
}
async function look(symbol,market,opts){
  const r=await MD.refresh({instruments:{[symbol]:{market}}},{quotes:{},fx:{}},{symbols:[symbol],fx:market!=='TASE',force:true,fetch:fakeFetch(opts),now:Date.parse('2026-12-16T14:30:00Z')});
  return {r,outcome:PQ.outcome(r.report,symbol,r.market.stockProvider,opts?.offline?false:true)};
}
test('a US stock, a Tel Aviv stock, an unknown symbol, no key, no network',async()=>{
  const us=await look('AAPL','US');
  assert.equal(us.outcome,'ok');assert.equal(us.r.market.quotes.AAPL.price,187.2);assert.equal(us.r.market.fx.USDILS.rate,3.6512);
  const ta=await look('TEVA','TASE');
  assert.equal(ta.outcome,'ok');assert.equal(ta.r.market.quotes.TEVA.price,61.5);assert.equal(ta.r.market.fx.USDILS,undefined);
  assert.equal((await look('ZZZZQ','US')).outcome,'none');
  assert.equal((await look('AAPL','US',{noKey:true})).outcome,'noprovider');
  assert.equal((await look('AAPL','US',{offline:true})).outcome,'offline');
  for(const k of ['none','offline','noprovider','loading'])assert.match(PQ.MESSAGES[k]('X'),/.+/);
});
test('the portfolio is a fresh account size only when every holding has a price that is not old',()=>{
  const now=Date.parse('2026-12-16T14:30:00Z'),k=(s,m)=>MD.kindOf(s,m);
  const h=asOf=>({symbol:'AAPL',market:'US',priceAsOf:asOf,priceSource:'twelvedata'});
  assert.equal(PQ.portfolioValue({totalIls:31200000,holdings:[h('2026-12-16T14:00:00Z')]},now,MD.isStale,k).fresh,true);
  const old=PQ.portfolioValue({totalIls:31200000,holdings:[h('2026-12-01T14:00:00Z')]},now,MD.isStale,k);
  assert.equal(old.fresh,false);assert.equal(old.why,'stale');
  assert.equal(PQ.portfolioValue({totalIls:null,missingPrices:['X'],holdings:[]},now,MD.isStale,k).why,'missing');
  // a price the user typed in the portfolio is not judged old
  assert.equal(PQ.portfolioValue({totalIls:100,holdings:[{symbol:'A',market:'US',priceAsOf:'2026-01-01',priceSource:'manual'}]},now,MD.isStale,k).fresh,true);
});
test('wiring: the field opens the market row, the symbol is saved, reset and sent to the log',()=>{
  const man=require('../tools/manifest.json').javascript,at=n=>man.indexOf(n);
  assert.equal(at('97-position-quote'),at('97-market-data')+1);
  assert.ok(at('98-position-symbol')>at('98-position-edit')&&at('98-position-symbol')<at('99-startup'));
  const ctl=read('scripts/src/40-input-controls.js'),store=read('scripts/src/15-snapshots-and-storage.js'),link=read('scripts/src/98-position-link.js');
  assert.match(ctl,/pos-market">'\+positionSymbol\.html\(\)\+'<label for="positionMarket">/);
  assert.match(ctl,/positionSymbol\.bind\(\)/);
  assert.match(store,/states\.position\.symbol=sym/);
  assert.match(store,/for\(const k of \['entry','fx','account'\]\)/);
  assert.match(read('scripts/src/90-notes-and-activation.js'),/tab==='position'\)\{values\.symbol='';values\.auto=\{\}/);
  assert.match(link,/openTx\('buy',null,\{\.\.\.\(s\.symbol\?\{symbol:s\.symbol\}:\{\}\)/);
  // the storage key and the backup's shape stay; the symbol rides in values.position
  assert.match(read('scripts/src/10-state-model.js'),/STORAGE_KEY='mirvach\.finance\.calculators\.v1'/);
  assert.match(read('scripts/src/18-persistence-and-undo.js'),/values:states/);
});
test('restoring: an old save has no symbol; a bad one is dropped',()=>{
  const src=read('scripts/src/15-snapshots-and-storage.js'),m=src.match(/\{const sym=[\s\S]*?states\.position\.auto\[k\]=a\[k\];\}/)[0];
  const run=position=>{const states={position:{symbol:'',auto:{}}},saved={values:{position}};vm.runInNewContext(m,{states,saved,String,Number});return states.position;};
  assert.deepEqual(JSON.parse(JSON.stringify(run({market:'US'}))),{symbol:'',auto:{}});
  assert.deepEqual(JSON.parse(JSON.stringify(run({symbol:' aapl ',auto:{entry:187.2,fx:'3.6',account:312000,other:1}}))),{symbol:'AAPL',auto:{entry:187.2,account:312000}});
  assert.equal(run({symbol:'<b>'}).symbol,'');
});
