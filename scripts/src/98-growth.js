  // v149 · "צמיחת תיק": the growth of a trading account, a seventh tab in the calculators' row. It does not use the slider
  // engine of the other six (its own questions, scenarios on one chart, a Monte Carlo and a table of trades), so it has its own
  // stage (#growthStage, beside main.workspace) and its own storage: localStorage anav.growth.v1
  // ({version, p, open, layers, mc, table, favs:[{name,p}]}), part of the ANAV file (98-site-backup.js).
  // The tab is not one of the six (`configs`): it cannot be moved or renamed, and its slot is not a .tab-slot, so the order
  // and the names of the six (in the calculators' own storage) are untouched. #financeApp.growth-open hides the workspace.
  // A link with ?tool=growth&... (GrowthMath.encode) opens it with those numbers.
  (function(){
    const stage=q('growthStage'),list=q('tabList');
    if(!stage||!list||typeof GrowthMath==='undefined')return;
    const G=GrowthMath,KEY='anav.growth.v1',esc=escapeHtml;
    const LAYERS=['risk','costs','flow'];
    function load(){
      try{
        const v=JSON.parse(localStorage.getItem(KEY)||'null');
        if(v&&typeof v==='object'){
          const favs=Array.isArray(v.favs)?v.favs.filter(f=>f&&typeof f.name==='string'&&f.p).slice(0,12).map(f=>({name:f.name.slice(0,40),p:G.clean(f.p)})):[];
          const layers=Object.fromEntries(LAYERS.map(k=>[k,!!(v.layers&&v.layers[k])]));
          return {p:G.clean(v.p),open:!!v.open,layers,mc:!!v.mc,table:!!v.table,favs,at:Number.isInteger(v.at)?Math.max(0,Math.min(6,v.at)):6};
        }
      }catch(_){}
      return {p:G.clean({}),open:false,layers:{risk:false,costs:false,flow:false},mc:false,table:false,favs:[],at:6};
    }
    let st=load();
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({version:G.VERSION,...st}));}catch(_){}};
    window.addEventListener('storage',e=>{if(e.key===KEY){const o=st.open;st=load();st.open=o;drawAll();}});

    // ---------- formats: one for each kind ----------
    const nf2=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const nf0=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
    const nf1=new Intl.NumberFormat('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
    const usd=v=>(v<0?'-':'')+'$'+nf2.format(Math.abs(v));                     // formatMoney: two decimals, the sign before $
    const usd0=v=>(v<0?'-':'')+'$'+nf0.format(Math.abs(v));
    const short=v=>{const a=Math.abs(v),s=v<0?'-':'';                           // the axis: K and M the same way everywhere
      if(a>=1e9)return s+'$'+(+(a/1e9).toFixed(1))+'B';if(a>=1e6)return s+'$'+(+(a/1e6).toFixed(1))+'M';
      if(a>=1e3)return s+'$'+(+(a/1e3).toFixed(1))+'K';return s+'$'+Math.round(a);};
    const pc=v=>nf1.format(v)+'%';                                                // formatPercent: one decimal
    const cnt=v=>nf0.format(v);
    const ltr=s=>'<bdi dir="ltr">'+s+'</bdi>';
    const months=(i,p)=>i/p.perMonth;
    function span(i,p){                                                           // "≈ 5.6 חודשים" / "≈ 2.3 שנים"
      const m=months(i,p);
      if(m<1)return 'פחות מחודש';
      if(m<24)return 'כ־'+ltr(nf1.format(m))+' חודשים';
      return 'כ־'+ltr(nf1.format(m/12))+' שנים';
    }
    // Lucide icons (ISC), drawn inline at one size and one stroke
    const ICON={
      link:'<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
      download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
      copy:'<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
      refresh:'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
      chevron:'<path d="m6 9 6 6 6-6"/>',
      bookmark:'<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
      trash:'<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
      dice:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M16 8h.01"/><path d="M8 8h.01"/><path d="M8 16h.01"/><path d="M16 16h.01"/><path d="M12 12h.01"/>',
      undo:'<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>'
    };
    const icon=k=>'<svg class="gr-ico" viewBox="0 0 24 24" aria-hidden="true">'+ICON[k]+'</svg>';

    // ---------- the tab ----------
    const slot=document.createElement('div');slot.className='growth-slot';slot.setAttribute('role','presentation');
    const tab=document.createElement('button');tab.type='button';tab.className='tab growth-tab';tab.id='growthTab';
    tab.setAttribute('role','tab');tab.setAttribute('aria-selected','false');tab.setAttribute('aria-controls','growthStage');
    tab.title='כמה עסקאות עד היעד, ואיך הפוזיציה והסיכון משנים את הדרך';
    // v163: the same grip and pencil as the six. The grip is shown but the tab stays last (the order of the six is theirs);
    // the pencil renames this tab only, and the name is kept in the growth storage (st.label).
    const tabName=()=>String(st.label||'צמיחת תיק');
    tab.innerHTML='<span class="tab-label"></span>';tab.querySelector('.tab-label').textContent=tabName();
    const grip=document.createElement('button');grip.type='button';grip.className='tab-grip growth-grip';grip.textContent='⠿';
    grip.title='גרור כדי לשנות סדר · חצים במקלדת';grip.setAttribute('aria-label','גרור לסידור צמיחת תיק או השתמש בחצים');
    const pencil=document.createElement('button');pencil.type='button';pencil.className='tab-rename growth-rename';pencil.textContent='✎';
    pencil.title='שנה שם לשונית';pencil.setAttribute('aria-label','שנה שם לשונית צמיחת תיק');
    pencil.addEventListener('click',e=>{e.stopPropagation();renameTab();});
    function renameTab(){
      const label=tab.querySelector('.tab-label');const input=document.createElement('input');
      input.type='text';input.maxLength=40;input.value=tabName();input.className='field-inline-edit growth-rename-input';input.setAttribute('aria-label','שם הלשונית');
      label.replaceWith(input);input.focus();input.select();let done=false;
      const finish=save=>{if(done)return;done=true;if(save){const v=input.value.trim();st.label=v&&v!=='צמיחת תיק'?v:'';save_();}input.replaceWith(label);label.textContent=tabName();};
      input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();finish(true);}if(e.key==='Escape'){e.preventDefault();finish(false);}});
      input.addEventListener('blur',()=>finish(true));
      input.addEventListener('click',e=>e.stopPropagation());
    }
    function save_(){save();}
    slot.append(tab,grip,pencil);list.append(slot);
    // v166: the growth tab moves in the row with the six (80-tab-navigation.js); its place is kept in this storage as st.at
    tabGrowthAt=st.at;tabGrowthSet=i=>{st.at=i;save();};placeGrowthSlot();
    function setOpen(on,user){
      st.open=!!on;save();
      app.classList.toggle('growth-open',st.open);
      tab.setAttribute('aria-selected',String(st.open));
      if(st.open){
        list.querySelectorAll('.tab:not(.growth-tab)').forEach(b=>b.setAttribute('aria-selected','false'));
        stage.hidden=false;drawAll();
        if(user&&motionAllowed())stage.animate([{opacity:0},{opacity:1}],{duration:160,easing:'ease-out'});
      }else{
        stage.hidden=true;
        list.querySelectorAll('.tab:not(.growth-tab)').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===active?'true':'false'));
      }
    }
    tab.addEventListener('click',()=>{if(!st.open)setOpen(true,true);});
    // any of the six closes it (activate() in 90-notes-and-activation.js marks the one chosen)
    list.addEventListener('click',e=>{const b=e.target.closest('.tab');if(b&&b!==tab&&st.open)setOpen(false);},true);

    // ---------- the inputs ----------
    const p=()=>st.p;
    const field=(k,label,unit,hint,o={})=>{
      const v=p()[k],shown=o.value!==undefined?o.value:v;
      return '<label class="gr-field'+(o.cls?' '+o.cls:'')+'"><span class="gr-label">'+label+(hint?'<small>'+hint+'</small>':'')+'</span>'
        +'<span class="gr-input"><input type="text" inputmode="decimal" dir="ltr" data-k="'+k+'" value="'+esc(fmtIn(shown,k))+'" aria-label="'+esc(label)+'" autocomplete="off">'
        +'<span class="gr-unit" aria-hidden="true">'+unit+'</span></span></label>';
    };
    function fmtIn(v,k){
      if(['start','target','fee','monthly'].includes(k)&&!(k==='fee'&&p().feeType==='pct'))return Math.abs(v)>=1000?nf0.format(v):String(+v.toFixed(2));
      return String(+(+v).toFixed(2));
    }
    const seg=(k,opts,label)=>'<div class="gr-seg" role="radiogroup" aria-label="'+esc(label)+'">'+opts.map(([v,t,title])=>
      '<button type="button" role="radio" data-set="'+k+'" data-val="'+v+'" aria-checked="'+(String(p()[k])===String(v))+'"'+(title?' title="'+esc(title)+'"':'')+'>'+t+'</button>').join('')+'</div>';
    function layer(id,title,summary,body){
      const open=st.layers[id];
      return '<section class="gr-layer'+(open?' is-open':'')+'"><h3><button type="button" class="gr-layer-btn" data-layer="'+id+'" aria-expanded="'+open+'" aria-controls="grLayer-'+id+'">'
        +'<span>'+title+'</span>'+(summary&&!open?'<small class="gr-layer-sum">'+summary+'</small>':'')+icon('chevron')+'</button></h3>'
        +'<div class="gr-layer-body" id="grLayer-'+id+'"'+(open?'':' hidden')+'>'+body+'</div></section>';
    }
    function inputsHtml(){
      const x=p(),s=G.sizing(x),mults=[2,3,5];
      const mult=mults.find(m=>Math.abs(x.target-x.start*m)<0.005);
      const riskSum=x.win<100?pc(x.win)+' הצלחה':'',costSum=[x.fee>0?(x.feeType==='usd'?usd0(x.fee):pc(x.fee))+' עמלה':'',x.slip>0?pc(x.slip)+' החלקה':'',x.taxMode!=='off'?'מס '+pc(x.taxRate):''].filter(Boolean).join(' · ');
      const flowSum=[x.monthly?(x.monthly>0?'+':'')+usd0(x.monthly)+' בחודש':'',x.perMonth!==G.DEF.perMonth?cnt(x.perMonth)+' עסקאות בחודש':'',x.passive!==G.DEF.passive?'פסיבי '+pc(x.passive):''].filter(Boolean).join(' · ');
      return '<div class="gr-panel-head"><div><h2>צמיחת תיק</h2><p>כמה עסקאות עד היעד, ואיך גודל הפוזיציה והסיכון משנים את הדרך.</p></div></div>'
        +'<div class="gr-fields">'
        +field('start','תיק התחלתי','$')
        +'<div class="gr-target">'+field('target','יעד','$')
          +'<div class="gr-chips" role="group" aria-label="יעד מהיר">'+mults.map(m=>'<button type="button" class="gr-chip" data-mult="'+m+'" aria-pressed="'+(mult===m)+'">×'+m+'</button>').join('')+'</div></div>'
        +'<div class="gr-row"><span class="gr-label">מה לחשב</span>'+seg('mode',[['solve','עסקאות עד היעד'],['fixed','לאן מגיעים']],'מה לחשב')+'</div>'
        +(x.mode==='fixed'?field('trades','מספר עסקאות','עסקאות'):'')
        +field('gain','רווח בעסקה מנצחת','%','מהפוזיציה')
        +field('stop','מרחק לסטופ','%','ממחיר הכניסה')
        +'<div class="gr-row"><span class="gr-label">גודל עסקה לפי</span>'+seg('sizeBy',[['size','אחוז מהתיק'],['risk','סיכון מרבי']],'גודל עסקה לפי')+'</div>'
        +(x.sizeBy==='size'?field('size','גודל פוזיציה','%','מהתיק'):field('risk','סיכון מרבי בעסקה','%','מהתיק, אם הסטופ נפגע'))
        +'<p class="gr-derived" id="grDerived" aria-live="polite"></p>'
        +'</div>'
        +'<div class="gr-layers">'
        +layer('risk','סיכון ואחוז הצלחה',riskSum,field('win','אחוז הצלחה','%','מהעסקאות מנצחות')
          +'<p class="gr-note">ב־100% כל עסקה מרוויחה. מתחת לזה, כל עסקה שווה לממוצע שלה: הצלחה × רווח פחות כישלון × סטופ.</p>')
        +layer('costs','עמלות ומס',costSum,
          '<div class="gr-row"><span class="gr-label">עמלה</span>'+seg('feeType',[['usd','$ קבוע'],['pct','% מהפוזיציה']],'סוג עמלה')+'</div>'
          +field('fee','עמלה לכל צד',x.feeType==='usd'?'$':'%','בקנייה ובמכירה')
          +field('slip','החלקה (סליפג׳) לכל צד','%','מהפוזיציה')
          +'<div class="gr-row"><span class="gr-label">מס רווחי הון</span>'+seg('taxMode',[['off','ללא'],['trade','בכל עסקה','מנוכה מכל רווח; הפסד מקוזז מול הרווחים הבאים'],['end','בסוף','משולם פעם אחת על כל הרווח, בסוף']],'מס רווחי הון')+'</div>'
          +(x.taxMode!=='off'?field('taxRate','שיעור המס','%'):''))
        +layer('flow','הפקדות וזמן',flowSum,
          field('monthly','הפקדה חודשית','$','מינוס = משיכה')
          +field('perMonth','עסקאות בחודש','עסקאות','לציר הזמן ולהפקדות')
          +field('passive','מסלול פסיבי להשוואה','% בשנה'))
        +'</div>'
        +'<div class="gr-saved">'+savedHtml()+'</div>';
    }
    function savedHtml(){
      return '<div class="gr-saved-head"><span class="gr-label">תרחישים שמורים</span>'
        +'<button type="button" class="gr-btn gr-quiet" data-act="fav-add">'+icon('bookmark')+'שמירת התרחיש</button></div>'
        +(st.favs.length?'<ul class="gr-favs">'+st.favs.map((f,i)=>'<li><button type="button" class="gr-fav" data-act="fav-load" data-i="'+i+'">'+esc(f.name)+'</button>'
          +'<button type="button" class="gr-icon-btn" data-act="fav-del" data-i="'+i+'" aria-label="מחיקת '+esc(f.name)+'" title="מחיקה">'+icon('trash')+'</button></li>').join('')+'</ul>'
          :'<p class="gr-empty-line">עוד אין תרחישים שמורים. שמרו את המספרים הנוכחיים כדי לחזור אליהם.</p>');
    }

    // ---------- the chart ----------
    const COLORS=['var(--gr-s1)','var(--gr-s2)','var(--gr-s3)'];
    function niceStep(range,n){const raw=range/Math.max(1,n),mag=Math.pow(10,Math.floor(Math.log10(raw))),f=raw/mag;return (f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag;}
    let lastChart=null;
    function chartSvg(P,mc,pas,W){
      const x=p(),H=P.H,narrow=W<520,HGT=narrow?240:300,L=narrow?44:58,young=document.documentElement.classList.contains('ui-young'),R=narrow?(young?94:78):92,T=16,B=34,w=Math.max(narrow&&young?150:200,W-L-R),h=HGT-T-B;
      let max=x.target;
      for(const s of P.list){max=Math.max(max,x.start,...s.path.rows.map(r=>r.close));}
      if(pas)max=Math.max(max,...pas);
      if(mc)max=Math.max(max,Math.min(Math.max(...mc.p90),max*1.6));   // a wide band is cut at the top, not the lines
      const step=niceStep(max,5),top=Math.ceil(max*1.04/step)*step;
      const X=i=>L+i/Math.max(1,H)*w,Y=v=>T+h-v/top*h;
      let g='';
      for(let v=0;v<=top+1e-9;v+=step)g+='<line class="'+(v===0?'gr-zero':'gr-grid')+'" x1="'+L+'" x2="'+(L+w)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'"/>'
        +'<text class="gr-ax" x="'+(L-8)+'" y="'+(Y(v)+4).toFixed(1)+'" text-anchor="end">'+short(v)+'</text>';
      // x ticks: trades, or whole months / years
      const ticks=[];
      if(x.axis==='time'){
        const M=H/x.perMonth,yrs=M>=24,unit=yrs?12:1,span=M/unit,st2=Math.max(1,niceStep(span,6));
        for(let k=0;k*st2<=span+1e-9;k++){const i=k*st2*unit*x.perMonth;if(i<=H)ticks.push([i,(yrs?'שנה ':'חודש ')+cnt(k*st2)]);}
      }else{const st2=Math.max(1,niceStep(H,7));for(let i=0;i<=H;i+=st2)ticks.push([i,cnt(i)]);}
      for(const [i,t] of ticks)g+='<text class="gr-ax" x="'+X(i).toFixed(1)+'" y="'+(T+h+20)+'" text-anchor="middle">'+t+'</text>';
      g+='<text class="gr-ax gr-ax-title" x="'+(L+w)+'" y="'+(HGT-2)+'" text-anchor="end">'+(x.axis==='time'?'זמן':'עסקאות')+'</text>';
      // the Monte Carlo band (10th–90th percentile) and its median
      if(mc){
        const n=Math.min(H,mc.H),up=[],dn=[];
        for(let i=0;i<=n;i++){up.push(X(i).toFixed(1)+','+Y(mc.p90[i]).toFixed(1));dn.unshift(X(i).toFixed(1)+','+Y(mc.p10[i]).toFixed(1));}
        g+='<clipPath id="grClip"><rect x="'+L+'" y="'+T+'" width="'+w+'" height="'+h+'"/></clipPath><g clip-path="url(#grClip)"><polygon class="gr-band" points="'+up.concat(dn).join(' ')+'"/>';
        g+='<polyline class="gr-median" points="'+mc.p50.slice(0,n+1).map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')+'"/></g>';
      }
      if(pas)g+='<polyline class="gr-passive" points="'+pas.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')+'"/>';
      // the goal
      g+='<line class="gr-goal" x1="'+L+'" x2="'+(L+w)+'" y1="'+Y(x.target).toFixed(1)+'" y2="'+Y(x.target).toFixed(1)+'"/>';
      // the series: an area under the first, a line for each, a point where each reaches the goal
      const pts=s=>[[0,x.start],...s.path.rows.map(r=>[r.i,r.close])];
      const first=pts(P.list[0]);
      g+='<polygon class="gr-area" points="'+X(0).toFixed(1)+','+Y(0).toFixed(1)+' '+first.map(([i,v])=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')+' '+X(first[first.length-1][0]).toFixed(1)+','+Y(0).toFixed(1)+'"/>';
      const ends=[];
      P.list.forEach((s,k)=>{
        const a=pts(s);
        g+='<polyline class="gr-line" style="stroke:'+COLORS[k]+'" points="'+a.map(([i,v])=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')+'"/>';
        const last=a[a.length-1];ends.push({k,x:X(last[0]),y:Y(last[1]),label:s.label});
        const hit=s.path.reached;
        if(hit!==null&&hit>0&&hit<=H)g+='<circle class="gr-hit" style="stroke:'+COLORS[k]+'" cx="'+X(hit).toFixed(1)+'" cy="'+Y(s.path.rows[hit-1].close).toFixed(1)+'" r="4.5"/>';
      });
      // labels at the ends of the lines (no legend for up to five series), kept apart
      // a line that ends before the right edge is named above its end; the rest are named at the edge, kept apart
      const early=ends.filter(e=>e.x<L+w-24),lab=[...ends.filter(e=>!early.includes(e)),{k:-1,x:L+w,y:Y(x.target),label:'יעד '+short(x.target),goal:true}];
      early.sort((a,b)=>a.x-b.x).forEach((e,i,arr)=>{const up=i>0&&e.x-arr[i-1].x<90&&arr[i-1].ty===e.y-12;e.ty=e.y-(up?26:12);
        g+='<circle class="gr-end" style="fill:'+COLORS[e.k]+'" cx="'+e.x.toFixed(1)+'" cy="'+e.y.toFixed(1)+'" r="4"/><text class="gr-lbl gr-end-label" style="fill:'+COLORS[e.k]+'" x="'+e.x.toFixed(1)+'" y="'+e.ty.toFixed(1)+'" text-anchor="middle">'+esc(e.label)+'</text>';});
      if(pas)lab.push({k:-2,x:X(H),y:Y(pas[pas.length-1]),label:'פסיבי '+pc(x.passive),pas:true});
      if(mc)lab.push({k:-3,x:X(Math.min(H,mc.H)),y:Math.max(T,Y(mc.p50[Math.min(H,mc.H)])),label:'חציון',mc:true});
      lab.sort((a,b)=>a.y-b.y);
      for(let i=1;i<lab.length;i++)if(lab[i].y-lab[i-1].y<16)lab[i].y=lab[i-1].y+16;
      for(const e of lab){
        const cls=e.goal?'gr-goal-label':e.pas?'gr-pas-label':e.mc?'gr-mc-label':'gr-end-label';
        if(!e.goal&&!e.pas&&!e.mc)g+='<circle class="gr-end" style="fill:'+COLORS[e.k]+'" cx="'+e.x.toFixed(1)+'" cy="'+ends.find(z=>z.k===e.k).y.toFixed(1)+'" r="4"/>';
        g+='<text class="gr-lbl '+cls+'"'+(e.k>=0?' style="fill:'+COLORS[e.k]+'"':'')+' x="'+(W-2)+'" y="'+(e.y+4).toFixed(1)+'">'+esc(e.label)+'</text>';   // Hebrew, set from the right edge
      }
      g+='<line class="gr-cross" id="grCross" x1="0" x2="0" y1="'+T+'" y2="'+(T+h)+'" hidden/>';
      lastChart={P,mc,pas,X,Y,L,w,H,T,h};
      const summary=P.list.map(s=>s.label+': '+(s.path.reached!==null?s.path.reached+' עסקאות ליעד':'לא מגיע ליעד')).join('. ');
      return '<svg class="gr-svg" viewBox="0 0 '+W+' '+HGT+'" width="'+W+'" height="'+HGT+'" role="img" aria-label="'+esc('צמיחת התיק. '+summary)+'" dir="ltr">'+g+'</svg>';
    }
    function tipAt(clientX){
      const c=lastChart,svg=stage.querySelector('.gr-svg'),tip=q('grTip'),cross=q('grCross');
      if(!c||!svg||!tip)return;
      const r=svg.getBoundingClientRect(),scale=r.width/svg.viewBox.baseVal.width,px=(clientX-r.left)/scale;
      const i=Math.round(Math.min(1,Math.max(0,(px-c.L)/c.w))*c.H),x=p();
      cross.setAttribute('x1',c.X(i));cross.setAttribute('x2',c.X(i));cross.removeAttribute('hidden');
      const val=s=>i===0?x.start:s.path.rows[i-1]?.close;
      let h='<b class="gr-tip-head">עסקה '+cnt(i)+' <span>'+span(i,x)+'</span></b>';
      c.P.list.forEach((s,k)=>{const v=val(s);if(v!=null)h+='<span class="gr-tip-row"><i style="background:'+COLORS[k]+'"></i>'+esc(s.label)+'<strong>'+ltr(usd(v))+'</strong></span>';});
      if(c.pas)h+='<span class="gr-tip-row"><i class="is-pas"></i>פסיבי<strong>'+ltr(usd(c.pas[i]))+'</strong></span>';
      if(c.mc&&i<=c.mc.H)h+='<span class="gr-tip-row"><i class="is-mc"></i>אחוזונים 10–90<strong>'+ltr(short(c.mc.p10[i])+' – '+short(c.mc.p90[i]))+'</strong></span>';
      tip.innerHTML=h;tip.hidden=false;
      const box=tip.parentElement.getBoundingClientRect(),tx=c.X(i)*scale+(r.left-box.left);
      const tw=tip.offsetWidth;tip.style.insetInlineStart='auto';
      tip.style.left=Math.max(4,Math.min(box.width-tw-4,tx+(tx>box.width/2?-tw-14:14)))+'px';
    }

    // ---------- the results ----------
    function card(label,value,sub,o={}){
      return '<div class="gr-kpi'+(o.main?' is-main':'')+(o.tone?' is-'+o.tone:'')+'"><span class="gr-kpi-label">'+label+'</span>'
        +'<strong class="gr-kpi-value">'+value+'</strong>'+(sub?'<span class="gr-kpi-sub">'+sub+'</span>':'')+(o.action||'')+'</div>';
    }
    let showRows=240,tableSeries=0;
    function resultsHtml(){
      const x=p(),Q=G.quality(x),P=G.plan(x),s=G.sizing(x);
      const comp=G.run(x,'compound'),fix=G.run(x,'fixed');
      const main=P.list[0],first=main.path;
      const acct=x.start;
      // the cards
      let k1;
      if(x.mode==='solve'){
        const a=comp.reached,b=fix.reached;
        const sub=a===null?'הגדרות לא מתקדמות ליעד':(b!==null?'בפוזיציה קבועה: '+cnt(b)+(b>a?' · חוסך '+cnt(b-a)+' עסקאות':''):'בפוזיציה קבועה: לא מגיע')+' · '+span(a??0,x);
        k1=card('עסקאות עד היעד',a===null?'לא מגיע':ltr(cnt(a)),a===null?'הרווח הצפוי לעסקה לא מכסה את הסיכון והעלויות':sub,{main:true,tone:a===null?'loss':null});
      }else{
        const v=main.path.net;
        k1=card('יתרה אחרי '+cnt(x.trades)+' עסקאות',ltr(usd(v)),(P.list[1]?P.list[1].label+': '+ltr(usd(P.list[1].path.net))+' · ':'')+span(x.trades,x),{main:true,tone:v>=x.target?'gain':null});
      }
      const eff=comp.rows[0]?(comp.rows[0].close-comp.rows[0].open-comp.rows[0].dep)/comp.rows[0].open*100:Q.perAccount;
      const k2=card('תשואה לתיק בכל עסקה',ltr(pc(eff)),pc(Q.perPos)+' מהפוזיציה × '+pc(s.size)+' מהתיק',{tone:eff>0?null:'loss'});
      const k3=card('סיכון אם נמכר בסטופ',ltr(pc(s.risk)),ltr(usd(acct*s.risk/100))+' · יחס סיכוי לסיכון '+ltr('1:'+nf1.format(Q.rr)));   // v162: one main value; the dollars go to the line below

      const endRun=x.mode==='solve'?comp:main.path;
      const k4=card(x.mode==='solve'?'יתרה ביעד':'רווח נטו',x.mode==='solve'?(comp.reached===null?'—':ltr(usd(comp.net))):ltr(usd(main.path.net-main.path.paidIn)),
        x.mode==='solve'?(comp.reached===null?'היעד לא מושג':'אחרי מס ועלויות'):'מעל הכסף שהושקע');
      const ct=endRun.costs+endRun.taxes;
      const k5=ct>0?card('עמלות ומס בדרך',ltr(usd(ct)),'עמלות '+ltr(usd(endRun.costs))+' · מס '+ltr(usd(endRun.taxes)),{tone:'muted'})
        :card('עמלות ומס','—','לא הוגדרו עמלות או מס',{tone:'muted',action:'<button type="button" class="gr-link" data-open-layer="costs">הוספה</button>'});
      // the chart and its tools
      const pas=x.showPassive?G.passive(x,P.H):null;
      const W=Math.round((stage.querySelector('.gr-chart-box')?.clientWidth)||760);
      const mc=st.mc&&x.win<100&&W>=520?G.monteCarlo(x,'compound',P.H):null;   // a phone shows the essentials only
      const cmp=seg('compare',[['method','דריבית מול קבועה'],['gain','תשואה לעסקה'],['size','גודל פוזיציה'],['profile','שמרני מול אגרסיבי']],'השוואה');
      const valsEdit=x.compare==='gain'||x.compare==='size'?'<div class="gr-vals" role="group" aria-label="ערכים להשוואה">'+(x.compare==='gain'?x.gains:x.sizes).map((v,i)=>
        '<label><span class="gr-sr">ערך '+(i+1)+'</span><input type="text" inputmode="decimal" dir="ltr" data-cmp="'+x.compare+'" data-i="'+i+'" value="'+v+'" aria-label="ערך השוואה '+(i+1)+'"><span aria-hidden="true">%</span></label>').join('')+'</div>'
        :x.compare==='profile'?'<p class="gr-vals-note">'+G.PROFILES.map(pr=>pr[0]+': פוזיציה '+pc(pr[1])+', סטופ '+pc(pr[2])).join(' · ')+' · שלך: '+pc(s.size)+', '+pc(x.stop)+'</p>':'';
      const chart='<section class="gr-card gr-chart-card" aria-labelledby="grChartTitle"><div class="gr-chart-top"><h3 id="grChartTitle">הדרך ליעד</h3>'
        +'<div class="gr-chart-tools">'+cmp+seg('axis',[['trades','עסקאות'],['time','זמן']],'ציר אופקי')
        +'<button type="button" class="gr-toggle" data-toggle="showPassive" aria-pressed="'+x.showPassive+'" title="קו של '+pc(x.passive)+' בשנה, באותו תיק ובאותן הפקדות">פסיבי</button></div></div>'
        +valsEdit
        +'<div class="gr-chart-box">'+chartSvg(P,mc,pas,W)+'<div class="gr-tip" id="grTip" role="status" hidden></div></div></section>';
      // quality, the run of losses, the way back
      const verdict=Q.expR>0?'יתרון חיובי: כל עסקה שווה בממוצע '+ltr(nf1.format(Q.expR)+'R')+'.':'יתרון שלילי: בממוצע כל עסקה מפסידה '+ltr(nf1.format(-Q.expR)+'R')+'.';
      const quality='<section class="gr-card"><h3>איכות העסקה</h3><dl class="gr-dl">'
        +'<div><dt>יחס סיכוי לסיכון</dt><dd>'+ltr('1:'+nf1.format(Q.rr))+'</dd></div>'
        +'<div><dt>אחוז הצלחה</dt><dd>'+ltr(pc(x.win))+(x.win===100?' <button type="button" class="gr-link" data-open-layer="risk">שינוי</button>':'')+'</dd></div>'
        +'<div><dt>תוחלת לעסקה</dt><dd class="'+(Q.perPos>0?'is-gain':'is-loss')+'">'+ltr(pc(Q.perPos))+' מהפוזיציה</dd></div>'
        +'<div><dt>אחוז הצלחה לאיזון</dt><dd>'+ltr(pc(Q.breakeven))+'</dd></div></dl>'
        +'<p class="gr-verdict '+(Q.expR>0?'is-gain':'is-loss')+'">'+verdict+'</p></section>';
      const streaks=[3,5,8].map(k=>G.streak(x,k));
      const stress='<section class="gr-card"><h3>רצף הפסדים בפתיחה</h3><table class="gr-mini"><thead><tr><th scope="col">הפסדים</th><th scope="col">התיק</th><th scope="col">ירידה</th><th scope="col">עסקאות לחזור</th></tr></thead><tbody>'
        +streaks.map(z=>'<tr><td>'+z.k+'</td><td>'+ltr(usd(z.balance))+'</td><td class="is-loss">'+ltr('-'+pc(z.drop))+'</td><td>'+(z.back===null?'לא חוזר':ltr(cnt(z.back)))+'</td></tr>').join('')
        +'</tbody></table><p class="gr-note">כל הפסד הוא הסטופ המלא ועלויות. החזרה לפי הממוצע של העסקאות הבאות.</p></section>';
      const drops=[10,20,30,40,50,75];
      const rec='<section class="gr-card"><h3>מה דרוש כדי לחזור</h3><ul class="gr-rec">'
        +drops.map(d=>{const need=G.recovery(d);return '<li><span>ירידה של '+ltr(pc(d))+'</span><i aria-hidden="true"><b style="inline-size:'+Math.min(100,need/300*100).toFixed(1)+'%"></b></i><strong>'+ltr('+'+pc(need))+'</strong></li>';}).join('')
        +'</ul></section>';
      // Monte Carlo
      let mcHtml='<section class="gr-card gr-mc"><div class="gr-card-head"><h3>סימולציית מונטה קרלו</h3>';
      if(x.win>=100){
        mcHtml+='</div><div class="gr-empty">'+icon('dice')+'<p>כשכל עסקה מנצחת אין פיזור. קבעו אחוז הצלחה מתחת ל־100% כדי לראות תרחישים אקראיים.</p><button type="button" class="gr-btn gr-secondary" data-open-layer="risk">קביעת אחוז הצלחה</button></div></section>';
      }else if(!st.mc||!mc){
        mcHtml+='</div><div class="gr-empty">'+icon('dice')+'<p>'+cnt(x.runs)+' מסלולים אקראיים עם אותו אחוז הצלחה ואותו יחס סיכוי לסיכון. מראה את הטווח שבין המסלול הגרוע (אחוזון 10) לטוב (אחוזון 90).</p><button type="button" class="gr-btn gr-secondary" data-act="mc-on">הרצת הסימולציה</button></div></section>';
      }else{
        mcHtml+='<div class="gr-card-tools">'+seg('runs',[[100,'100'],[300,'300'],[500,'500']],'מספר מסלולים')
          +'<button type="button" class="gr-icon-btn" data-act="mc-new" aria-label="הגרלה חדשה" title="הגרלה חדשה">'+icon('refresh')+'</button>'
          +'<button type="button" class="gr-btn gr-quiet" data-act="mc-off">הסתרה</button></div></div>'
          +'<dl class="gr-dl gr-dl-4">'
          +'<div><dt>מגיעים ליעד תוך '+cnt(mc.H)+' עסקאות</dt><dd>'+ltr(pc(mc.reach))+'</dd></div>'
          +'<div><dt>חציון עסקאות ליעד</dt><dd>'+(mc.medianTrades==null?'—':ltr(cnt(Math.round(mc.medianTrades))))+'</dd></div>'
          +'<div><dt>בסוף: אחוזון 10 / 50 / 90</dt><dd>'+ltr(short(mc.p10[mc.H])+' / '+short(mc.p50[mc.H])+' / '+short(mc.p90[mc.H]))+'</dd></div>'
          +'<div><dt>ירידה מהשיא, חציון</dt><dd class="is-loss">'+ltr('-'+pc(mc.medianDD))+'</dd></div>'
          +'</dl>'+(mc.ruin>0?'<p class="gr-verdict is-loss">ב־'+ltr(pc(mc.ruin))+' מהמסלולים התיק נמחק.</p>':'')
          +'<p class="gr-note">אותה הגרלה חוזרת כל עוד לא לוחצים "הגרלה חדשה", ונשלחת גם בקישור.</p></section>';
      }
      // the table
      const ts=P.list[Math.min(tableSeries,P.list.length-1)],rows=ts.path.rows;
      let table='<section class="gr-card gr-table-card"><div class="gr-card-head"><h3><button type="button" class="gr-layer-btn" data-act="table" aria-expanded="'+st.table+'" aria-controls="grTable"><span>פירוט עסקה אחר עסקה</span>'+icon('chevron')+'</button></h3>'
        +'<div class="gr-card-tools">'+(P.list.length>1&&st.table?'<label class="gr-select"><span class="gr-sr">מסלול</span><select data-act="table-series" aria-label="מסלול בטבלה">'+P.list.map((s,i)=>'<option value="'+i+'"'+(s===ts?' selected':'')+'>'+esc(s.label)+'</option>').join('')+'</select></label>':'')
        +'<button type="button" class="gr-btn gr-quiet" data-act="csv">'+icon('download')+'CSV</button></div></div>';
      if(st.table){
        table+='<div class="gr-table-wrap" id="grTable"><table class="gr-table"><thead><tr><th scope="col">עסקה</th><th scope="col">יתרת פתיחה</th><th scope="col">פוזיציה</th><th scope="col">רווח צפוי</th><th scope="col">עמלות</th><th scope="col">מס</th><th scope="col">הפקדה</th><th scope="col">יתרת סגירה</th><th scope="col">מצטבר</th></tr></thead><tbody>'
          +rows.slice(0,showRows).map(r=>'<tr'+(ts.path.reached===r.i?' class="is-hit"':'')+'><td>'+cnt(r.i)+'</td><td>'+usd(r.open)+'</td><td>'+usd(r.pos)+'</td><td class="'+(r.gross>=0?'is-gain':'is-loss')+'">'+usd(r.gross)+'</td><td>'+usd(r.cost)+'</td><td>'+usd(r.tax)+'</td><td>'+(r.dep?usd(r.dep):'—')+'</td><td>'+usd(r.close)+'</td><td>'+pc(r.cum)+'</td></tr>').join('')
          +'</tbody></table>'+(rows.length>showRows?'<button type="button" class="gr-btn gr-quiet gr-more" data-act="more">הצגת כל '+cnt(rows.length)+' העסקאות</button>':'')+'</div>';
      }
      table+='</section>';
      lastPlan=P;
      return '<div class="gr-kpis">'+k1+k2+k3+k4+k5+'</div>'+chart
        +'<div class="gr-analysis">'+quality+stress+rec+'</div>'+mcHtml+table
        +'<p class="gr-foot">סימולציה: כל עסקה שווה לממוצע שלה (מונטה קרלו מגריל זכיות והפסדים). לא כולל פערי מחירים, מינוף ושינויי שער. אינה ייעוץ השקעות.</p>';
    }
    let lastPlan=null;
    function derived(){
      const x=p(),s=G.sizing(x),el=q('grDerived');if(!el)return;
      el.innerHTML=(x.sizeBy==='risk'?'פוזיציה מותרת: '+ltr(pc(s.size))+' · '+ltr(usd(x.start*s.size/100))+(s.capped?' <span class="gr-warn">עד 100% מהתיק, בלי מינוף</span>':'')
        :'סיכון בסטופ: '+ltr(pc(s.risk))+' מהתיק · '+ltr(usd(x.start*s.risk/100)))+' · יחס '+ltr('1:'+nf1.format(G.quality(x).rr));
    }
    function shareBar(){
      return '<div class="gr-actions" role="group" aria-label="שיתוף וייצוא">'
        +'<button type="button" class="gr-btn gr-primary" data-act="share">'+icon('link')+'קישור לשיתוף</button>'
        +'<button type="button" class="gr-btn gr-secondary" data-act="copy">'+icon('copy')+'העתקת סיכום</button>'
        +'<button type="button" class="gr-btn gr-quiet" data-act="reset">'+icon('undo')+'<span>איפוס הערכים</span></button>'
        +'<span class="gr-status" id="grStatus" role="status" aria-live="polite"></span></div>';
    }

    // ---------- drawing ----------
    function drawAll(){
      if(stage.hidden)return;
      const f=document.activeElement,key=f&&stage.contains(f)?(f.dataset.k?'[data-k="'+f.dataset.k+'"]':f.dataset.set?'[data-set="'+f.dataset.set+'"][data-val="'+f.dataset.val+'"]':f.dataset.layer?'[data-layer="'+f.dataset.layer+'"]':null):null;
      stage.innerHTML='<div class="gr"><aside class="gr-inputs" aria-label="נתוני צמיחת התיק">'+inputsHtml()+'</aside>'
        +'<div class="gr-results" aria-live="off">'+shareBar()+'<div id="grOut"></div></div></div>';
      drawResults();derived();
      if(key)stage.querySelector(key)?.focus({preventScroll:true});
    }
    function drawResults(){
      const out=q('grOut');if(!out)return;
      const sc=out.parentElement.scrollTop;
      out.innerHTML=resultsHtml();
      out.parentElement.scrollTop=sc;
    }
    let raf=0;
    const soon=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{drawResults();derived();});};
    new ResizeObserver(()=>{if(!stage.hidden)soon();}).observe(stage);

    // ---------- events ----------
    const parse=s=>{const v=Number(String(s).replace(/[,\s$%₪]/g,'').replace('−','-'));return Number.isFinite(v)?v:null;};
    stage.addEventListener('input',e=>{
      const t=e.target;
      if(t.dataset.k){
        const v=parse(t.value);if(v===null||t.value.trim()==='')return;
        const k=t.dataset.k,x=p(),before=x.start;
        const mult=k==='start'?[2,3,5].find(m=>Math.abs(x.target-before*m)<0.005):null;
        st.p=G.clean({...x,[k]:v});
        if(mult)st.p.target=Math.min(1e10,st.p.start*mult);
        const tgt=stage.querySelector('[data-k="target"]');if(mult&&tgt&&tgt!==t)tgt.value=fmtIn(st.p.target,'target');
        stage.querySelectorAll('.gr-chip').forEach(c=>c.setAttribute('aria-pressed',String(Math.abs(st.p.target-st.p.start*c.dataset.mult)<0.005)));
        save();soon();
      }else if(t.dataset.cmp){
        const v=parse(t.value);if(v===null)return;
        const key=t.dataset.cmp==='gain'?'gains':'sizes',arr=p()[key].slice();arr[+t.dataset.i]=v;
        st.p=G.clean({...p(),[key]:arr});save();
        cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{const out=q('grOut');if(!out)return;
          // redraw without losing the box being typed in
          const id=t.dataset.i,cmp=t.dataset.cmp,pos=t.selectionStart;drawResults();
          const n=stage.querySelector('[data-cmp="'+cmp+'"][data-i="'+id+'"]');if(n){n.focus({preventScroll:true});try{n.setSelectionRange(pos,pos);}catch(_){}}});
      }
    });
    // on leaving a box, it shows the number that was kept (inside its range, with commas)
    stage.addEventListener('focusout',e=>{
      const t=e.target;
      if(t.dataset&&t.dataset.k)t.value=fmtIn(p()[t.dataset.k],t.dataset.k);
      if(t.dataset&&t.dataset.cmp){const key=t.dataset.cmp==='gain'?'gains':'sizes';t.value=p()[key][+t.dataset.i];}
    });
    stage.addEventListener('keydown',e=>{
      const t=e.target;if(!t.dataset||!t.dataset.k||(e.key!=='ArrowUp'&&e.key!=='ArrowDown'))return;
      e.preventDefault();
      const k=t.dataset.k,v=p()[k],dir=e.key==='ArrowUp'?1:-1;
      const nv=adaptiveArrowValue(v,dir,k==='trades'||k==='perMonth'?'חודשים':'',-1e10,1e10,1);
      t.value=String(nv);t.dispatchEvent(new Event('input',{bubbles:true}));t.value=fmtIn(p()[k],k);
    });
    stage.addEventListener('change',e=>{
      const t=e.target;
      if(t.dataset.act==='table-series'){tableSeries=+t.value;showRows=240;drawResults();stage.querySelector('[data-act="table-series"]')?.focus();}
    });
    let resetArmed=0;
    stage.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||!stage.contains(b))return;
      const x=p(),d=b.dataset;
      if(d.set){
        const v=typeof G.DEF[d.set]==='number'?Number(d.val):d.val;
        if(d.set==='sizeBy'&&v!==x.sizeBy){const s=G.sizing(x);st.p=G.clean({...x,sizeBy:v,size:s.size,risk:s.risk});}
        else st.p=G.clean({...x,[d.set]:v});
        save();
        if(['compare','axis','runs'].includes(d.set)){drawResults();stage.querySelector('[data-set="'+d.set+'"][data-val="'+d.val+'"]')?.focus({preventScroll:true});}
        else drawAll();
        return;
      }
      if(d.mult){st.p=G.clean({...x,target:x.start*Number(d.mult)});save();drawAll();return;}
      if(d.layer){st.layers[d.layer]=!st.layers[d.layer];save();drawAll();return;}
      if(d.openLayer){st.layers[d.openLayer]=true;save();drawAll();
        const box=q('grLayer-'+d.openLayer);box?.scrollIntoView({block:'nearest',behavior:motionAllowed()?'smooth':'auto'});box?.querySelector('input')?.focus({preventScroll:true});return;}
      if(d.toggle){st.p=G.clean({...x,[d.toggle]:!x[d.toggle]});save();drawResults();return;}
      switch(d.act){
        case 'mc-on':st.mc=true;save();drawResults();break;
        case 'mc-off':st.mc=false;save();drawResults();break;
        case 'mc-new':st.p=G.clean({...x,seed:1+Math.floor(Math.random()*2147483645)});save();drawResults();stage.querySelector('[data-act="mc-new"]')?.focus({preventScroll:true});break;
        case 'table':st.table=!st.table;showRows=240;save();drawResults();stage.querySelector('[data-act="table"]')?.focus({preventScroll:true});break;
        case 'more':showRows=Infinity;drawResults();break;
        case 'csv':{
          const P=lastPlan||G.plan(x),s=P.list[Math.min(tableSeries,P.list.length-1)];
          const blob=new Blob([G.csv(s.path,x)],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');
          a.href=URL.createObjectURL(blob);a.download='anav-growth-'+new Date().toISOString().slice(0,10)+'.csv';document.body.append(a);a.click();a.remove();
          setTimeout(()=>URL.revokeObjectURL(a.href),1000);status('הטבלה ירדה כקובץ CSV');break;
        }
        case 'share':copy(location.origin+location.pathname+'?'+G.encode(x),'הקישור הועתק. מי שיפתח אותו יראה את אותם מספרים.');break;
        case 'copy':copy(summaryText(),'הסיכום הועתק');break;
        case 'reset':
          if(resetArmed&&Date.now()-resetArmed<4000){resetArmed=0;st.p=G.clean({});save();drawAll();status('הערכים חזרו לברירת המחדל. התרחישים השמורים נשארו.');}
          else{resetArmed=Date.now();b.querySelector('span').textContent='לאשר איפוס?';setTimeout(()=>{if(b.isConnected)b.querySelector('span').textContent='איפוס הערכים';},4000);}
          break;
        case 'fav-add':{
          const name=defaultName(x);
          st.favs=[{name,p:G.clean(x)},...st.favs.filter(f=>f.name!==name)].slice(0,12);save();
          const box=stage.querySelector('.gr-saved');if(box)box.innerHTML=savedHtml();status('נשמר: '+name);break;
        }
        case 'fav-load':{const f=st.favs[+d.i];if(f){st.p=G.clean(f.p);save();drawAll();status('נטען: '+f.name);}break;}
        case 'fav-del':{const f=st.favs[+d.i];st.favs.splice(+d.i,1);save();const box=stage.querySelector('.gr-saved');if(box)box.innerHTML=savedHtml();if(f)status('נמחק: '+f.name);break;}
      }
    });
    function defaultName(x){const s=G.sizing(x);return pc(x.gain)+' · פוזיציה '+pc(s.size)+' · סטופ '+pc(x.stop)+(x.win<100?' · '+pc(x.win)+' הצלחה':'');}
    function summaryText(){
      const x=p(),s=G.sizing(x),c=G.run(x,'compound'),f=G.run(x,'fixed');
      const l=['A/NAV · צמיחת תיק','מ־'+usd(x.start)+' ל־'+usd(x.target),'רווח בעסקה מנצחת '+pc(x.gain)+' · פוזיציה '+pc(s.size)+' · סטופ '+pc(x.stop)+' · סיכון בסטופ '+pc(s.risk)+' ('+usd(x.start*s.risk/100)+')'];
      if(x.win<100)l.push('אחוז הצלחה '+pc(x.win));
      if(x.mode==='solve')l.push('ריבית דריבית: '+(c.reached===null?'לא מגיע ליעד':c.reached+' עסקאות')+' · פוזיציה קבועה: '+(f.reached===null?'לא מגיע ליעד':f.reached+' עסקאות'));
      else{const a=G.run(x,'compound',{horizon:x.trades}),b=G.run(x,'fixed',{horizon:x.trades});l.push('אחרי '+x.trades+' עסקאות: '+usd(a.net)+' בריבית דריבית, '+usd(b.net)+' בפוזיציה קבועה');}
      if(x.fee||x.slip||x.taxMode!=='off')l.push('כולל עמלות'+(x.taxMode!=='off'?' ומס '+pc(x.taxRate)+(x.taxMode==='end'?' בסוף':' בכל עסקה'):''));
      return l.join('\n');
    }
    function status(t){const el=q('grStatus');if(!el)return;el.textContent=t;clearTimeout(status.t);status.t=setTimeout(()=>{if(el.isConnected)el.textContent='';},5000);}
    function copy(text,ok){
      const done=()=>status(ok),fail=()=>{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();
        try{document.execCommand('copy');done();}catch(_){status('לא הצלחתי להעתיק');}ta.remove();};
      if(navigator.clipboard&&window.isSecureContext)navigator.clipboard.writeText(text).then(done,fail);else fail();
    }
    // the tooltip follows the pointer (and the keyboard: arrows on the focused chart)
    stage.addEventListener('pointermove',e=>{if(e.target.closest('.gr-svg'))tipAt(e.clientX);});
    stage.addEventListener('pointerleave',hideTip);
    stage.addEventListener('pointerout',e=>{if(e.target.closest('.gr-svg')&&!e.relatedTarget?.closest?.('.gr-svg'))hideTip();});
    function hideTip(){const t=q('grTip'),c=q('grCross');if(t)t.hidden=true;if(c)c.setAttribute('hidden','');}

    // ---------- a shared link ----------
    function fromLink(){
      if(!location.search)return false;
      const got=G.decode(location.search.slice(1));if(!got)return false;
      st.p=got;save();
      try{history.replaceState(null,'',location.pathname+location.hash);}catch(_){}
      return true;
    }
    const linked=fromLink();
    // after 99-startup has chosen the calculator, so that the tab and the stage agree
    setTimeout(()=>{
      if(linked)window.dispatchEvent(new CustomEvent('anav:go',{detail:{area:'calc'}}));
      if(st.open||linked)setOpen(true);else stage.hidden=true;
    },0);
  })();
