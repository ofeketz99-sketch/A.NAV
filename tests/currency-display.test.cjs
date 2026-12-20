'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const helper=fs.readFileSync(path.join(root,'scripts/src/00-helpers.js'),'utf8');
const part=helper.slice(helper.indexOf('  const moneyIls='),helper.indexOf('  const compactMoney='));

function view(rate=4){
  let settings={};
  const localStorage={getItem:key=>key==='anav.settings.v1'?JSON.stringify(settings):null};
  const result=vm.runInNewContext('const num=new Intl.NumberFormat("he-IL",{maximumFractionDigits:0});const states={position:{fx:'+rate+'}};'+part+';({money,moneyIls,CurrencyView})',{localStorage,Intl,Number});
  return {result,set:value=>{settings=value;}};
}

test('v150: each calculator has its own display currency; the investments default to dollars; the budget is shekels only',()=>{
  const {result,set}=view(4);const V=result.CurrencyView,at=(p,f)=>V.within(p,f);
  // nothing chosen: calculators in shekels, investments in dollars
  assert.equal(at('mortgage',()=>result.money(12000)),'₪12,000');
  assert.equal(at('invest',()=>result.money(12000)),'$3,000');
  // a choice for one calculator does not touch another, nor the budget
  set({cur:{mortgage:'USD',invest:'ILS'}});
  assert.equal(at('mortgage',()=>result.money(12000)),'$3,000');
  assert.equal(at('savings',()=>result.money(12000)),'₪12,000');
  assert.equal(at('invest',()=>result.money(12000)),'₪12,000');
  assert.equal(at('ils',()=>result.money(12000)),'₪12,000');
  assert.equal(at('mortgage',()=>result.money(-20)),'−$5.00');
  assert.equal(result.moneyIls(12000),'₪12,000');
  // the one switch of v147–v149 is read no more
  set({currency:'USD'});
  assert.equal(at('loan',()=>result.money(12000)),'₪12,000');
  assert.equal(V.mode('ils'),'ILS');
  assert.match(fs.readFileSync(path.join(root,'scripts/src/40-input-controls.js'),'utf8'),/unit==='₪'\?moneyIls\(v\)/);
});

test('v150: the second currency (≈ …) only in the position calculator and the investments',()=>{
  const {result,set}=view(4);const V=result.CurrencyView,at=(p,f)=>V.within(p,f);
  assert.equal(at('position',()=>V.other(12000)),'≈ $3,000');
  assert.equal(at('mortgage',()=>V.other(12000)),'');
  assert.equal(at('ils',()=>V.other(12000)),'');
  assert.equal(at('invest',()=>V.other(12000)),'≈ ₪12,000');
  set({cur:{position:'USD'}});
  assert.equal(at('position',()=>V.other(12000)),'≈ ₪12,000');
});

test('a missing exchange rate leaves shekel amounts visible',()=>{
  const {result,set}=view(0);set({cur:{mortgage:'USD'}});
  assert.equal(result.CurrencyView.within('mortgage',()=>result.money(200)),'₪200');
  assert.equal(result.CurrencyView.within('invest',()=>result.money(200)),'₪200');
  assert.equal(result.CurrencyView.within('position',()=>result.CurrencyView.other(200)),'');
});

test('v150: the switches are wired: a calculator and the investments, none in the budget, and each module draws in its place',()=>{
  const read=p=>fs.readFileSync(path.join(root,p),'utf8');
  const sw=read('scripts/src/98-currency-switch.js'),m=JSON.parse(read('tools/manifest.json'));
  assert.ok(m.javascript.indexOf('98-currency-switch')===m.javascript.indexOf('98-settings')+1);
  assert.match(sw,/make\('calcCurrency',\(\)=>active,/);assert.match(sw,/make\('investCurrency',\(\)=>'invest',/);
  assert.match(sw,/delete s\.currency;/);
  assert.match(read('scripts/src/98-budget.js'),/function render\(\)\{return CurrencyView\.within\('ils',renderBody\);\}/);
  assert.match(read('scripts/src/98-investments.js'),/function refresh\(\)\{return CurrencyView\.within\('invest',refreshBody\);\}/);
  assert.match(read('scripts/src/98-home.js'),/I\(investCard\)\+S\(budgetCard\)/);
  assert.doesNotMatch(read('scripts/src/98-settings.js'),/data-currency|dataset\.currency|choice\('currency'/);
});
