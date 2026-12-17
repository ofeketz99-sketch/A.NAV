  // v146 · "תוכן": a fourth place in the site, opened from its button in the header (#contentBtn, beside the area switch;
  // 98-area-shell.js treats it as an area without tabs, like home). For now it holds one item, the questionnaire of the
  // financial mind (FinQuiz, 97-quiz-data.js); more items are meant to join the hub later (ITEMS).
  // Screens: the hub, the questions (one topic a page) and the results. The answers stay in this browser only, in
  // localStorage anav.quiz.v1 ({version, answers, pos, done, history:[{date,score}]}), and go with the ANAV file (98-site-backup.js).
  (function(){
    const root=q('contentApp'),box=q('contentBody');
    if(!root||!box||typeof FinQuiz==='undefined')return;
    const Z=FinQuiz,KEY='anav.quiz.v1',esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const TOPICS=Z.TOPICS;
    function load(){
      try{const v=JSON.parse(localStorage.getItem(KEY)||'null');
        if(v&&typeof v==='object')return {answers:Z.clean(v.answers),pos:Math.min(TOPICS.length-1,Math.max(0,Number(v.pos)||0)),done:typeof v.done==='string'?v.done:null,
          history:Array.isArray(v.history)?v.history.filter(h=>h&&typeof h.date==='string'&&Number.isFinite(h.score)).slice(-24):[]};}catch(_){}
      return {answers:{},pos:0,done:null,history:[]};
    }
    let st=load(),view='hub';
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({version:Z.VERSION,...st}));}catch(_){}};
    window.addEventListener('storage',e=>{if(e.key===KEY){st=load();if(!root.hidden)draw();}});

    // ---------- pictures ----------
    const tone=s=>s==null?'none':s>=75?'good':s>=55?'mid':'bad';
    function ring(score,size=168){
      const r=size/2-12,c=2*Math.PI*r,v=score==null?0:score/100;
      return '<svg class="cq-ring" viewBox="0 0 '+size+' '+size+'" width="'+size+'" height="'+size+'" aria-hidden="true">'
        +'<circle class="cq-ring-track" cx="'+size/2+'" cy="'+size/2+'" r="'+r+'"/>'
        +'<circle class="cq-ring-fill is-'+tone(score)+'" cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" stroke-dasharray="'+(c*v).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 '+size/2+' '+size/2+')"/>'
        +'</svg>';
    }
    // A radar of the topics (0–100), with the rings at 25, 50, 75 and 100.
    function radar(list){
      const n=list.length,S=320,cx=S/2,cy=S/2,R=112,pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+Math.cos(a)*R*v,cy+Math.sin(a)*R*v];};
      const poly=v=>list.map((_,i)=>pt(i,v).map(x=>x.toFixed(1)).join(',')).join(' ');
      let h='<svg class="cq-radar" viewBox="0 0 '+S+' '+S+'" role="img" aria-label="ציון לפי נושא">';
      for(const f of [.25,.5,.75,1])h+='<polygon class="cq-radar-grid" points="'+poly(f)+'"/>';
      list.forEach((_,i)=>{const [x,y]=pt(i,1);h+='<line class="cq-radar-axis" x1="'+cx+'" y1="'+cy+'" x2="'+x.toFixed(1)+'" y2="'+y.toFixed(1)+'"/>';});
      h+='<polygon class="cq-radar-area" points="'+list.map((t,i)=>pt(i,(t.score??0)/100).map(x=>x.toFixed(1)).join(',')).join(' ')+'"/>';
      list.forEach((t,i)=>{const [x,y]=pt(i,(t.score??0)/100);h+='<circle class="cq-radar-dot is-'+tone(t.score)+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="4"/>';});
      list.forEach((t,i)=>{const [x,y]=pt(i,1.2),anchor=Math.abs(x-cx)<8?'middle':x>cx?'start':'end';
        h+='<text class="cq-radar-label" x="'+x.toFixed(1)+'" y="'+(y+4).toFixed(1)+'" text-anchor="'+anchor+'">'+esc(t.short)+'</text>';});
      return h+'</svg>';
    }
    const bar=(s)=>'<span class="cq-bar"><i class="is-'+tone(s)+'" style="inline-size:'+(s??0)+'%"></i></span>';

    // ---------- the hub ----------
    // Items of the hub. Only the questionnaire is real today; the others say what is coming.
    function hub(){
      const p=Z.progress(st.answers),r=st.done?Z.result(st.answers):null;
      const status=r&&r.score!=null?'<div class="ct-score">'+ring(r.score,92)+'<b>'+r.score+'</b></div>':'';
      const btn=r?'<button type="button" class="invest-btn invest-primary" data-cq="result">לתוצאות</button><button type="button" class="invest-btn" data-cq="quiz">עריכת התשובות</button>'
        :'<button type="button" class="invest-btn invest-primary" data-cq="quiz">'+(p.done?'המשך השאלון':'התחלת השאלון')+'</button>';
      return '<header class="invest-head ct-head"><h2>תוכן</h2><p>שאלונים, מדריכים וכלים ללמידה. הכול נשמר רק בדפדפן הזה.</p></header>'
        +'<div class="ct-grid">'
        +'<article class="ct-card ct-feature">'
          +'<div class="ct-card-copy"><span class="ct-kicker">שאלון</span><h3>הציון הפיננסי המנטלי</h3>'
          +'<p>96 שאלות ב־15 נושאים על הרגלים, חוסן, תכנון וידע. בסוף מקבלים ציון, תמונה לפי נושא ומה כדאי לחזק קודם.</p>'
          +'<div class="ct-meta"><span>כ־15 דקות</span><span>אפשר לעצור ולהמשיך</span><span>'+(p.done?p.done+' מתוך '+p.total+' נענו':'עוד לא התחלת')+'</span></div>'
          +'<div class="ct-progress" aria-hidden="true"><i style="inline-size:'+p.pct+'%"></i></div>'
          +'<div class="ct-actions">'+btn+'</div></div>'+status
        +'</article>'
        +'<article class="ct-card ct-soon"><span class="ct-kicker">בקרוב</span><h3>מדריכים קצרים</h3><p>ריבית דריבית, דמי ניהול, קרן חירום ועוד, בדקה קריאה כל אחד.</p></article>'
        +'<article class="ct-card ct-soon"><span class="ct-kicker">בקרוב</span><h3>מילון מונחים</h3><p>המונחים של הבנק, הפנסיה וההשקעות, במילים פשוטות.</p></article>'
        +'</div>';
    }

    // ---------- the questions ----------
    function questions(){
      const a=st.answers,k=Z.keys(a),t=TOPICS[st.pos],p=Z.progress(a);
      const qs=t.qs.filter(x=>Z.asked(x,k));
      const steps=TOPICS.map((tp,i)=>{
        const list=tp.qs.filter(x=>Z.asked(x,k)),n=list.filter(x=>a[x.id]!==undefined).length;
        const state=n===list.length?'done':n?'part':'';
        return '<button type="button" class="cq-step'+(state?' is-'+state:'')+'" data-cq-topic="'+i+'"'+(i===st.pos?' aria-current="step"':'')+' title="'+esc(tp.name)+'"><span class="cq-step-n">'+(i+1)+'</span><span class="cq-step-name">'+esc(tp.short)+'</span></button>';
      }).join('');
      const items=qs.map(x=>{
        const v=a[x.id],sel=i=>x.multi?(v||[]).includes(i):v===i;
        return '<li class="cq-q'+(v!==undefined?' is-answered':'')+'" data-q="'+x.id+'"><div class="cq-qtext"><span class="cq-num">'+x.n+'</span><span>'+esc(x.text)+'</span></div>'
          +'<div class="cq-opts" role="'+(x.multi?'group':'radiogroup')+'" aria-label="'+esc(x.text)+'">'
          +x.opts.map((o,i)=>'<button type="button" class="cq-opt" role="'+(x.multi?'checkbox':'radio')+'" aria-checked="'+sel(i)+'" data-i="'+i+'">'+esc(o[0])+'</button>').join('')
          +'</div></li>';
      }).join('');
      const last=st.pos===TOPICS.length-1;
      return '<div class="cq">'
        +'<header class="cq-head"><button type="button" class="invest-btn cq-back" data-cq="hub"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>תוכן</button>'
        +'<div class="cq-title"><h2>הציון הפיננסי המנטלי</h2><p>'+p.done+' מתוך '+p.total+' שאלות נענו</p></div>'
        +'<div class="cq-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p.pct+'" aria-label="התקדמות"><i style="inline-size:'+p.pct+'%"></i></div></header>'
        +'<nav class="cq-steps" aria-label="נושאים">'+steps+'</nav>'
        +'<section class="cq-topic" aria-labelledby="cqTopicTitle"><header><span class="cq-kicker">נושא '+(st.pos+1)+' מתוך '+TOPICS.length+'</span><h3 id="cqTopicTitle">'+esc(t.name)+'</h3>'
        +(t.weight?'':'<p>השאלות האלה רק מתאימות את המשך השאלון ואינן נכנסות לציון.</p>')+'</header>'
        +'<ol class="cq-list">'+items+'</ol></section>'
        +'<footer class="cq-foot">'
        +(st.pos?'<button type="button" class="invest-btn" data-cq="prev">הנושא הקודם</button>':'<span></span>')
        +(last?'<button type="button" class="invest-btn invest-primary" data-cq="finish">לתוצאות</button>':'<button type="button" class="invest-btn invest-primary" data-cq="next">הנושא הבא</button>')
        +'</footer></div>';
    }

    // ---------- the results ----------
    function results(){
      const r=Z.result(st.answers);
      if(r.score==null)return '<div class="cq"><div class="ct-card cq-empty"><h3>עוד אין מספיק תשובות</h3><p>עונים על כמה שאלות, ואז הציון מופיע כאן.</p><button type="button" class="invest-btn invest-primary" data-cq="quiz">לשאלון</button></div></div>';
      const topics=r.topics.filter(t=>t.weight);
      const rows=[...topics].filter(t=>t.score!=null).sort((x,y)=>y.score-x.score)
        .map(t=>'<li><span class="cq-row-name">'+esc(t.name)+'</span>'+bar(t.score)+'<b class="cq-figure">'+t.score+'</b></li>').join('');
      const hist=st.history.length>1?'<p class="cq-hist">ציונים קודמים: '+st.history.slice(-6).map(h=>'<span><b class="cq-figure">'+h.score+'</b> <small>'+esc(h.date.split('-').reverse().join('.'))+'</small></span>').join('')+'</p>':'';
      const list=(items,cls)=>items.length?'<ul class="cq-points '+cls+'">'+items.join('')+'</ul>':'';
      const quizQs=Z.ALL.filter(x=>x.quiz);
      const know=quizQs.map(x=>{const v=st.answers[x.id],ok=v!==undefined&&x.opts[v][2]==='ok',right=x.opts.find(o=>o[2]==='ok')[0];
        return '<li class="'+(v===undefined?'is-skip':ok?'is-ok':'is-miss')+'"><span>'+esc(x.text)+'</span><b>'+esc(right)+'</b></li>';}).join('');
      return '<div class="cq cq-results">'
        +'<header class="cq-head"><button type="button" class="invest-btn cq-back" data-cq="hub"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>תוכן</button>'
        +'<div class="cq-title"><h2>הציון הפיננסי המנטלי שלך</h2><p>לפי '+r.answered+' מתוך '+r.total+' שאלות. זו תמונת מצב להכוונה, לא ייעוץ פיננסי.</p></div>'
        +'<div class="cq-head-actions"><button type="button" class="invest-btn" data-cq="quiz">עריכת התשובות</button><button type="button" class="invest-btn" data-cq="restart">התחלה מחדש</button></div></header>'
        +'<div class="cq-board">'
        +'<section class="ct-card cq-hero is-'+tone(r.score)+'"><div class="cq-hero-ring">'+ring(r.score)+'<div class="cq-hero-num"><b class="cq-figure">'+r.score+'</b><small>מתוך 100</small></div></div>'
          +'<div class="cq-hero-copy"><span class="cq-badge">'+esc(r.band)+'</span><p>'+esc(r.summary)+'</p>'+hist+'</div></section>'
        +'<section class="cq-pillars">'+r.pillars.map(p=>'<div class="ct-card cq-pillar is-'+tone(p.score)+'"><span>'+esc(p.name)+'</span><b class="cq-figure">'+(p.score??'—')+'</b>'+bar(p.score)+'</div>').join('')+'</section>'
        +'<section class="ct-card cq-radar-card"><h3>לפי נושא</h3>'+radar(topics)+'</section>'
        +'<section class="ct-card cq-rows-card"><h3>כל הנושאים</h3><ol class="cq-rows">'+rows+'</ol></section>'
        +'<section class="ct-card cq-focus"><h3>מה כדאי לחזק קודם</h3>'
          +(r.focus.length?list(r.focus.map(t=>'<li><b>'+esc(t.name)+' <span class="cq-figure">('+t.score+')</span></b><span>'+esc(t.tip||'')+'</span></li>'),'is-focus'):'<p class="cq-none">אין נושא מתחת ל־70. יפה.</p>')
          +(r.flags.length?'<h4>שווה תשומת לב</h4>'+list(r.flags.map(f=>'<li><span>'+esc(f)+'</span></li>'),'is-flag'):'')
        +'</section>'
        +'<section class="ct-card cq-strong"><h3>החוזקות שלך</h3>'
          +(r.strengths.length?list(r.strengths.map(t=>'<li><b>'+esc(t.name)+' <span class="cq-figure">('+t.score+')</span></b></li>'),'is-strong'):'<p class="cq-none">עוד אין נושא מעל 70. כל צעד קטן מקרב.</p>')
          +'<h4>בדיקת ידע: <span class="cq-figure">'+r.knowledge.right+'/'+r.knowledge.total+'</span></h4><ul class="cq-know">'+know+'</ul>'
        +'</section>'
        +'</div></div>';
    }

    // ---------- drawing and events ----------
    function draw(keepScroll){
      const y=keepScroll?box.scrollTop:0;
      box.innerHTML=view==='quiz'?questions():view==='result'?results():hub();
      root.dataset.contentView=view;
      box.scrollTop=y;
      // the topic on show stays in view in the row of topics (a phone shows only a few at a time)
      const cur=box.querySelector('.cq-step[aria-current]');if(cur){const row=cur.parentNode;row.scrollLeft+=cur.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-cur.offsetWidth)/2;}
    }
    function go(next){
      view=next;draw();
      if(typeof motionAllowed==='function'&&motionAllowed())box.firstElementChild?.animate([{opacity:.4,filter:'blur(8px)'},{opacity:1,filter:'blur(0)'}],{duration:250,easing:'ease-out'});
      (box.querySelector('h2,h3')||box).focus?.({preventScroll:true});
    }
    function finish(){
      const r=Z.result(st.answers);
      if(r.score!=null){const date=new Date().toISOString().slice(0,10);st.done=date;st.history=[...st.history.filter(h=>h.date!==date),{date,score:r.score}].slice(-24);}
      save();go('result');
    }
    box.addEventListener('click',e=>{
      const opt=e.target.closest('.cq-opt');
      if(opt){
        const id=opt.closest('[data-q]').dataset.q,x=Z.ALL.find(z=>z.id===id),i=Number(opt.dataset.i);
        if(x.multi){
          let l=[...(st.answers[id]||[])];
          const solo=x.opts[i][2]==='noinv';   // "not investing" stands alone
          l=l.includes(i)?l.filter(v=>v!==i):solo?[i]:[...l.filter(v=>x.opts[v][2]!=='noinv'),i];
          if(l.length)st.answers[id]=l.sort((p,q2)=>p-q2);else delete st.answers[id];
        }else if(st.answers[id]===i)delete st.answers[id];else st.answers[id]=i;
        st.answers=Z.clean(st.answers);save();draw(true);
        box.querySelector('[data-q="'+id+'"] [data-i="'+i+'"]')?.focus({preventScroll:true});
        return;
      }
      const step=e.target.closest('[data-cq-topic]');
      if(step){st.pos=Number(step.dataset.cqTopic);save();go('quiz');return;}
      const b=e.target.closest('[data-cq]');if(!b)return;
      const act=b.dataset.cq;
      if(act==='hub'||act==='quiz'||act==='result')go(act);
      else if(act==='next'){st.pos=Math.min(TOPICS.length-1,st.pos+1);save();go('quiz');}
      else if(act==='prev'){st.pos=Math.max(0,st.pos-1);save();go('quiz');}
      else if(act==='finish')finish();
      else if(act==='restart'){if(confirm('למחוק את כל התשובות ולהתחיל מחדש? הציונים הקודמים נשמרים.')){st={answers:{},pos:0,done:null,history:st.history};save();go('quiz');}}
    });
    // Arrow keys move inside a group of options, as in a radio group.
    box.addEventListener('keydown',e=>{
      const opt=e.target.closest('.cq-opt');if(!opt||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      const all=[...opt.parentNode.children],i=all.indexOf(opt),step=e.key==='ArrowLeft'||e.key==='ArrowDown'?1:-1;
      e.preventDefault();all[(i+step+all.length)%all.length].focus();
    });
    window.addEventListener('anav:content-view',e=>{if(e.detail?.area==='content'&&!box.innerHTML)draw();});
    draw();
  })();
