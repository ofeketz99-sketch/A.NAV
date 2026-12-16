'use strict';
// v135 · The reminder to save the ANAV file. Every record is made up.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),ctx=vm.createContext({Math,JSON,Date,Number});
vm.runInContext(read('scripts/src/97-backup-reminder.js')+'\nthis.R=BackupReminder;',ctx);
const R=ctx.R,DAY=864e5,T=Date.parse('2026-12-01T10:00:00Z');
const store=(o={})=>({o,getItem:k=>k in o?o[k]:null,setItem(k,v){o[k]=String(v);}});

test('a device with records and no file is reminded at once; with no records there is nothing to save',()=>{
  const s=store({'anav.budget.v1':'{"a":1}'});
  assert.equal(R.state(s,{has:true,now:T}).due,true);assert.equal(R.state(s,{has:true,now:T}).last,null);
  assert.equal(R.state(store(),{has:false,now:T}).due,false);
});
test('after a file: quiet for a week, and after it only when a record changed',()=>{
  const s=store({'anav.budget.v1':'{"a":1}'});R.saved(s,new Date(T).toISOString());
  assert.equal(R.state(s,{has:true,now:T+30*DAY}).due,false,'nothing changed');
  s.setItem('anav.portfolio.v1','{"b":2}');
  assert.equal(R.state(s,{has:true,now:T+6.9*DAY}).due,false,'not a week yet');
  const x=R.state(s,{has:true,now:T+7*DAY});assert.equal(x.due,true);assert.equal(x.days,7);
  R.saved(s,new Date(T+7*DAY).toISOString());assert.equal(R.state(s,{has:true,now:T+20*DAY}).due,false);
});
test('calculators and screen preferences are no reason to remind; text that moves between records is a change',()=>{
  const s=store({'anav.budget.v1':'ab','anav.portfolio.v1':'c'}),m=R.mark(s);
  s.setItem('mirvach.finance.calculators.v1','x');s.setItem('anav.ui.v1','y');assert.equal(R.mark(s),m);
  s.setItem('anav.budget.v1','a');s.setItem('anav.portfolio.v1','bc');assert.notEqual(R.mark(s),m);
});
test('a damaged note, a clock moved back and a storage that throws do not break the page',()=>{
  assert.equal(R.read(store({[R.KEY]:'{oops'})),null);assert.equal(R.read(store({[R.KEY]:'{"at":"x","sig":"1"}'})),null);
  const s=store({'anav.budget.v1':'1'});R.saved(s,new Date(T).toISOString(),'other');assert.equal(R.state(s,{has:true,now:T-DAY}).days,0);
  const bad={getItem(){throw Error('no');},setItem(){throw Error('no');}};assert.equal(R.saved(bad,new Date(T).toISOString()),false);assert.equal(R.state(bad,{has:true,now:T}).due,true);
});
test('the file itself is as it was: the note of the last file stays on the device',()=>{
  const b=read('scripts/src/98-site-backup.js');
  assert.doesNotMatch(b.slice(0,b.indexOf('const blobOf')),/anav\.backup\.v1/);
  assert.match(b,/AbortError'\)return 'השמירה בוטלה'/,'a cancelled share is not marked as saved');
});
