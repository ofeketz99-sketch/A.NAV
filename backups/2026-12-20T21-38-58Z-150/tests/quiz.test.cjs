'use strict';
// v146: the financial-mind questionnaire (FinQuiz) and the content area that holds it.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const Q=vm.runInNewContext(read('scripts/src/97-quiz-data.js')+';FinQuiz',{});

test('v146: 96 numbered questions in 15 topics, each option scored 0–4 or null',()=>{
 assert.equal(Q.TOPICS.length,15);
 const nums=Q.ALL.filter(q=>typeof q.n==='number').map(q=>q.n).sort((a,b)=>a-b);
 assert.equal(JSON.stringify(nums),JSON.stringify(Array.from({length:96},(_,i)=>i+1)));
 assert.equal(new Set(Q.ALL.map(q=>q.id)).size,Q.ALL.length);
 for(const q of Q.ALL){
  assert.ok(q.opts.length>=2,q.id);
  for(const o of q.opts)assert.ok(o[1]===null||(Number.isInteger(o[1])&&o[1]>=0&&o[1]<=4),q.id+' '+o[0]);
 }
 for(const t of Q.TOPICS)if(t.weight)assert.ok(Q.PILLARS.some(p=>p[0]===t.pillar),t.id);
});

test('v146: stored answers are checked; unknown questions and bad indexes are dropped',()=>{
 const a=Q.clean({q1:2,q2:99,q3:'1',nope:1,q3b:[3,3,1,-1,40]});
 assert.equal(a.q1,2);assert.ok(!('q2' in a));assert.ok(!('q3' in a));assert.ok(!('nope' in a));
 assert.equal(JSON.stringify(a.q3b),'[1,3]');
 assert.equal(JSON.stringify(Q.clean(null)),'{}');
});

test('v146: a question about a partner is asked only to someone with a partner',()=>{
 const single=Q.visible({q2:0}).map(q=>q.id),couple=Q.visible({q2:1}).map(q=>q.id);
 assert.ok(!single.includes('q9'));assert.ok(couple.includes('q9'));
 assert.ok(!Q.visible({q3:0}).some(q=>q.id==='q3b'));assert.ok(Q.visible({q3:1}).some(q=>q.id==='q3b'));
});

test('v146: the score is the weighted average of the topics; best answers give 100, worst near 0',()=>{
 const best={},worst={};
 for(const q of Q.ALL){
  if(q.multi)continue;
  const sc=q.opts.map(o=>o[1]);if(sc.every(s=>s==null))continue;
  best[q.id]=sc.indexOf(Math.max(...sc.filter(s=>s!=null)));
  worst[q.id]=sc.indexOf(Math.min(...sc.filter(s=>s!=null)));
 }
 const hi=Q.result(best),lo=Q.result(worst);
 assert.equal(hi.score,100);assert.equal(hi.band,'מצוין');
 assert.ok(lo.score<=5,String(lo.score));assert.equal(lo.band,'דורש תשומת לב');
 assert.ok(lo.focus.length>0&&lo.focus.every(t=>typeof t.tip==='string'));
 assert.equal(Q.result({}).score,null);
 assert.equal(Q.result({}).topics.find(t=>t.id==='profile').weight,0);
});

test('v146: progress counts only the questions that are asked',()=>{
 const p=Q.progress({q1:0});
 assert.equal(p.done,1);assert.equal(p.total,Q.visible({q1:0}).length);
});

test('v146: the content area is wired in: build order, header button, site backup',()=>{
 const m=JSON.parse(read('tools/manifest.json')),js=JSON.stringify(m),html=read('index.html');
 assert.ok(js.indexOf('97-quiz-data')>js.indexOf('97-budget-insights'));
 assert.ok(js.indexOf('98-content')>js.indexOf('98-home'));
 assert.ok(js.indexOf('99-brutal-spec')>js.indexOf('99-brutal.css')||js.indexOf('99-brutal-spec')>js.indexOf('"styles/src/99-brutal'));
 assert.match(html,/id="contentBtn"/);assert.match(html,/id="contentApp"[^>]*hidden/);assert.match(html,/id="contentBody"/);
 assert.match(read('scripts/src/98-site-backup.js'),/'anav\.quiz\.v1'/);
 assert.match(read('scripts/src/98-content.js'),/anav\.quiz\.v1/);
});

test('v146: every rule of the design-spec sheet belongs to the bold look',()=>{
 const css=read('styles/src/99-brutal-spec.css').replace(/\/\*[\s\S]*?\*\//g,'');
 assert.ok(!/^(@@@|<<<|===|>>>)/m.test(css),'no stray edit markers');
 const sels=[];let depth=0,buf='';
 for(const ch of css){
  if(ch==='{'){const s=buf.trim();if(s&&!s.startsWith('@')&&!/^(from|to|\d+%)/.test(s))sels.push(s);buf='';depth++;}
  else if(ch==='}'){buf='';depth--;}
  else if(ch===';'&&depth>0)buf='';
  else buf+=ch;
 }
 assert.ok(sels.length>50);
 const split=s=>{const out=[];let d=0,cur='';for(const c of s){if(c==='(')d++;if(c===')')d--;if(c===','&&!d){out.push(cur);cur='';}else cur+=c;}out.push(cur);return out;};
 for(const s of sels)for(const part of split(s))assert.match(part.trim(),/^html\.ui-brutal/,part.trim().slice(0,80));
});
