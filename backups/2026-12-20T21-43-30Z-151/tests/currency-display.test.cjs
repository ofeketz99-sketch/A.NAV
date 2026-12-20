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

test('display currency changes the shown amount, not the shekel source or input formatter',()=>{
  const {result,set}=view(4);
  assert.equal(result.money(12000),'₪12,000');
  assert.equal(result.CurrencyView.other(12000),'≈ $3,000');
  set({currency:'USD'});
  assert.equal(result.money(12000),'$3,000');
  assert.equal(result.CurrencyView.other(12000),'≈ ₪12,000');
  assert.equal(result.moneyIls(12000),'₪12,000');
  assert.equal(result.money(-20),'−$5.00');
  assert.match(fs.readFileSync(path.join(root,'scripts/src/40-input-controls.js'),'utf8'),/unit==='₪'\?moneyIls\(v\)/);
});

test('a missing exchange rate leaves shekel amounts visible',()=>{
  const {result,set}=view(0);set({currency:'USD'});
  assert.equal(result.money(200),'₪200');
  assert.equal(result.CurrencyView.other(200),'');
});
