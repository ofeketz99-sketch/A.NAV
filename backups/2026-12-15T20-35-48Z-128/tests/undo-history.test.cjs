'use strict';
// Undo history of the investments and budget areas (v078).
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'scripts/src/97-undo-history.js'),'utf8')+'\nthis.U=UndoHistory;',ctx);
const {U}=ctx;

test('every saved change can be undone, newest first',()=>{
  const h=U.create();let s={v:0};h.start(s);
  const save=v=>{s={v};h.saved(s);};
  save(1);save(2);save(3);
  assert.equal(h.size(),3);
  h.back(p=>{s=p;h.saved(s);});assert.equal(s.v,2);
  h.back(p=>{s=p;h.saved(s);});assert.equal(s.v,1);
  assert.equal(h.size(),1);                                   // going back is not a new step
  save(9);assert.equal(h.size(),2);                           // a new change after undo
  h.back(p=>{s=p;h.saved(s);});assert.equal(s.v,1);
});
test('a save with nothing changed is not a step; the list has a limit; reset clears it',()=>{
  const h=U.create(3);let s={v:0};h.start(s);
  h.saved(s);assert.equal(h.size(),0);
  for(let i=1;i<=5;i++){s={v:i};h.saved(s);}
  assert.equal(h.size(),3);assert.equal(h.peek().v,4);           // states 2, 3 and 4 are kept
  h.reset(s);assert.equal(h.size(),0);
  assert.equal(h.back(()=>{throw Error('not called');}),false);
});
test('the hook hears every change of the list size',()=>{
  const h=U.create(),seen=[];h.start({});h.onChange(n=>seen.push(n));
  h.saved({a:1});h.back(()=>{});
  assert.deepEqual(seen,[0,1,0]);
});
