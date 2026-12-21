
  // Home page, opened from the logo. Reads InvestAPI and BudgetAPI, draws HomeData, and sends the user to the screen that answers.
  // anav.home.v1 holds the chosen period and the index prices only.
  (function(){
    const root=q('homeApp'),box=q('homeBody');
    if(!root||!box||!InvestAPI||!BudgetAPI||typeof HomeData==='undefined')return;
    const A=InvestAPI,F=A.fmt,H=HomeData,B=BudgetEngine,KEY='anav.home.v1';
    const ui={period:'year',spy:null};
    try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&H.PERIODS[s.period])ui.period=s.period;if(Array.isArray(s?.spy?.bars))ui.spy=s.spy;}catch(_){}
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(ui));}catch(_){}};
    const esc=F.esc,DASH=F.DASH,NF=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
    const ltr=s=>'<span class="inv-num">'+s+'</span>',shown=c=>CurrencyView.mode()==='USD'&&CurrencyView.rate()?c/CurrencyView.rate():c;
    const ils=c=>ltr(CurrencyView.money(c/100)),other=c=>'<small class="currency-alt">'+CurrencyView.other(c/100)+'</small>';
    const pct=v=>ltr(Math.abs(v).toFixed(Math.abs(v)<10?1:0)+'%');
    const short=c=>{const v=Math.abs(shown(c))/100,sign=(c<0?'−':'')+(CurrencyView.mode()==='USD'&&CurrencyView.rate()?'$':'₪');return sign+(v>=1e6?(v/1e6).toFixed(1)+'M':v>=1e4?Math.round(v/1e3)+'K':v>=1e3?(v/1e3).toFixed(1)+'K':Math.round(v));};
    const chartNumber=c=>NF.format(Math.round(shown(c)/100));
    const localDay=iso=>{const d=new Date(iso);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    const dm=d=>F.date(d),mon=k=>['ינו׳','פבר׳','מרץ','אפר׳','מאי','יוני','יולי','אוג׳','ספט׳','אוק׳','נוב׳','דצמ׳'][+k.slice(5)-1],signed=c=>ltr((c<0?'−':'+')+CurrencyView.money(Math.abs(c)/100));
    const UP='<i class="inv-tri is-up" aria-hidden="true"></i>',DOWN='<i class="inv-tri" aria-hidden="true"></i>';
    const card=(cls,title,go,side,body)=>'<section class="home-card '+cls+'"><h3>'+(go?'<button type="button" class="home-go" data-go="'+go+'">'+title+'<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7.5 2.5L4 6l3.5 3.5"/></svg></button>':'<span>'+title+'</span>')+(side||'')+'</h3>'+body+'</section>';
    const none=(text,go,label)=>'<div class="home-none"><p>'+text+'</p>'+(go?'<button type="button" class="invest-btn" data-go="'+go+'">'+label+'</button>':'')+'</div>';
    const key=list=>'<span class="home-key">'+list.map(([c,t])=>'<span><i style="background:'+c+'"></i>'+t+'</span>').join('')+'</span>';
    const C={value:'#2f6461',dep:'#b08a55',need:'#2f568c',lux:'#9dbbe0',other:'#b9ab9a',pos:'#2e7a4f',neg:'#b24a3c'};

    // ---------- data ----------
    function collect(){
      const today=A.E.todayIso(),pf=A.pf,calc=A.calc,has=pf.transactions.length>0||pf.snapshots.length>0,source=A.perfSource;
      const inv=has?H.invest({calc,daily:source==='broker'?{rows:[]}:A.daily(),source,key:ui.period,today}):null;
      const p=H.period(ui.period,today),before=has&&!p.all?A.asOf({current:false,to:H.dayBefore(p.from)}):null;
      return {today,has,inv,calc,
        mov:has?H.movers({calc,before,state:pf,key:ui.period,today,E:A.E}):null,
        bud:H.budget(BudgetAPI.state,today),
        backup:BackupReminder.state(localStorage,{has:has||Object.keys(BudgetAPI.state.months).length>0,now:Date.now()}),
        todo:H.todo({budget:BudgetAPI.state,calc:has?calc:null,mk:A.mk,file:BudgetAPI.file(),today,now:Date.now()})};
    }
    let spyTried=false;
    async function loadIndex(inv){
      const bars=A.hist.SPY?.bars,today=A.E.todayIso();
      if(spyTried||!inv||!inv.from||A.mk.stockProvider?.available===false)return;
      const first=[...A.calc.performance.rows.map(r=>r.date),...A.pf.transactions.map(t=>t.date)].sort()[0]||inv.from,from=H.dayBefore(first);
      if(MarketData.covers(ui.spy,from,today,today,Date.now())||(bars&&MarketData.covers(A.hist.SPY,from,today,today,Date.now())))return;
      spyTried=true;
      try{
        const r=await MarketData.fetchHistory('SPY','US',from,today,{});
        if(r.bars.length){ui.spy={bars:r.bars.map(b=>[b[0],0,0,0,b[4]]),from,to:today,fetchedAt:new Date().toISOString()};save();if(!root.hidden)draw();}
      }catch(_){} // the comparison is simply not shown
    }

    // ---------- cards ----------
    function investCard(d){
      const i=d.inv,chips='<span class="inv-chips" role="group" aria-label="תקופת התשואה">'+Object.entries(H.PERIODS).map(([k,t])=>'<button type="button" class="inv-chip" data-period="'+k+'" aria-pressed="'+(ui.period===k)+'">'+t+'</button>').join('')+'</span>';
      if(!i)return card('home-inv','תשואת ההשקעות','invest/log','',none('עדיין אין פעולות או רישומי שווי.','invest/log','להשקעות'));
      const idx=i.twr===null||!i.from||i.from===i.asOf?null:H.benchmark(A.hist.SPY?.bars||ui.spy?.bars,A.hist.USDILS?.bars,i.from,i.asOf);
      const body=i.twr===null
        ?'<div class="home-big"><b>—</b></div><p class="home-mut">'+(i.value===null?'אין עדיין שווי לחישוב. רושמים שווי חשבון או טוענים מחירים במסך הביצועים.':ui.period==='all'?'צריך לפחות שני ערכים כדי לחשב תשואה.':'אין בתקופה הזו מספיק ערכים לחישוב.')+'</p>'
        :'<div class="home-big"><b class="'+(i.twr<0?'is-neg':'')+'">'+ltr((i.twr<0?'−':'+')+Math.abs(i.twr).toFixed(1)+'%')+'</b>'+(i.profit===null?'':'<span class="home-pill'+(i.profit<0?' is-bad':'')+'">'+(i.profit<0?DOWN:UP)+ils(Math.abs(i.profit))+'</span>')+'</div>';
      return card('home-inv','תשואת ההשקעות','invest/performance',chips,body+'<div class="home-row">'+(i.value===null?'':'<span>שווי <b>'+ils(i.value)+'</b>'+other(i.value)+'</span>')+(i.deposits===null?'':'<span>הופקד <b>'+ils(i.deposits)+'</b></span>')+
        (idx?'<span title="שינוי במחיר SPY בין אותם תאריכים, בלי דיבידנד'+(idx.cur==='ILS'?', בשקלים':', בדולרים')+'">S&amp;P 500'+(idx.cur==='ILS'?' בש״ח':' ב־$')+' <b>'+ltr((idx.pct<0?'−':'+')+Math.abs(idx.pct).toFixed(1)+'%')+'</b></span>':'')+'</div>'+
        (i.asOf?'<p class="home-mut">'+(i.source==='broker'?'לפי רישומי הברוקר':'מחושב ממחירים')+', נכון ל־'+dm(i.asOf)+'</p>':''));
    }
    function budgetCard(d){
      const b=d.bud;
      if(!b)return card('home-bud','חיובים','budget/month','',none('עדיין לא יובא קובץ חיובים.','budget/month/import','ייבוא קובץ'));
      const good=b.change!==null&&b.change<0,facts=[];
      facts.push(b.left>=0?'<span>עד התקרה נשאר <b>'+ils(b.left)+'</b>'+(b.perDay?' · '+ils(b.perDay)+' ליום':'')+'</span>':'<span>מעל התקרה ב־<b>'+ils(-b.left)+'</b></span>');
      if(b.next)facts.push('<span>החיוב הבא '+dm(b.next.date)+' <b>'+ils(b.next.sum)+'</b>'+(b.next.final?'':' (לא סופי)')+'</span>');
      if(b.streak>1)facts.push('<span><b>'+b.streak+'</b> חודשים ברצף מתחת לתקרה</span>');
      return card('home-bud','חיובים, '+esc(B.monthName(b.key)),'budget/month/'+b.key,b.whole?'':'<small>חלקי, נכון ל־'+dm(b.asOf)+'</small>',
        '<div class="home-big"><b>'+ils(b.total)+'</b>'+other(b.total)+(b.change===null?'':'<span class="home-pill'+(good?'':' is-bad')+'">'+(good?DOWN:UP)+pct(b.change)+(good?' פחות':' יותר')+' מהממוצע</span>')+'</div>'+
        '<div class="home-row">'+(b.base===null?'<span>אין עדיין חודש מלא להשוואה</span>':'<span>'+(b.whole?'ממוצע':'ממוצע עד אותו יום')+' ('+(b.n===1?'חודש אחד':b.n+' חודשים')+') <b>'+ils(b.base)+'</b></span>')+(b.forecast?'<span title="הממוצע לחודש מלא, כפול היחס עד היום">צפי לסוף החודש <b>'+ils(b.forecast)+'</b></span>':'')+(b.luxPct===null?'':'<span>מותרות <b>'+pct(b.luxPct)+'</b></span>')+'</div>'+
        '<div class="home-row home-facts">'+facts.join('')+'</div>');
    }
    // v098: what needs handling, as a table: the topic, how many, and the way there. The same count as the badges.
    function todoCard(d){
      // v135: the whole-site file. It is a row of its own, not an item of H.todo: no tab holds it, so no badge counts it.
      // data-act is the menu's own action (98-site-backup.js), so a press saves the file right here.
      const b=d.backup,l=b.due?[...d.todo,{label:b.last?'גיבוי: עברו '+b.days+' ימים':'עוד לא נשמר גיבוי',n:null,action:'שמירת גיבוי',act:'site-backup',
        text:(b.last?'יש שינויים מאז הגיבוי האחרון, מ־'+dm(localDay(b.last.at))+'. ':'')+'הנתונים נשמרים רק בדפדפן הזה. הגיבוי הוא קובץ ANAV אחד של כל האתר.'}]:d.todo;
      const foot=b.last?'<p class="home-mut home-backup">גיבוי אחרון: '+ltr(dm(localDay(b.last.at)))+'</p>':'';
      return card('home-mix','דורש טיפול','',l.length?'<small>'+l.length+'</small>':'',l.length?'<div class="home-tablewrap"><table class="inv-table home-todo-t"><thead><tr><th>נושא</th><th>כמה</th><th><span class="inv-sr">פעולה</span></th></tr></thead><tbody>'+
        l.map((t,i)=>'<tr'+(t.bad?' class="is-bad"':'')+' title="'+esc(t.text)+'"><td>'+esc(t.label||t.text)+'</td><td>'+(t.n===null?'':'<b>'+ltr(t.n)+'</b>')+'</td><td><button type="button" class="invest-btn" '+(t.act?'data-act="'+t.act+'"':'data-todo="'+i+'"')+'>'+t.action+'</button></td></tr>').join('')+'</tbody></table></div>'+foot:none('אין כרגע מה לטפל בו.')+foot);
    }
    function valueCard(d){
      const s=d.inv?.series||[],dep=s.some(r=>r.dep!==null);
      const last=s.at(-1);
      return card('home-inv home-wide','שווי התיק'+(dep?' מול מה שהופקד':''),'invest/performance',s.length>1?key([[C.value,'שווי'],...(dep?[[C.dep,'הופקד']]:[])]):'',s.length>1?'<div class="home-chart-value">'+ils(last.value)+other(last.value)+'</div><div class="home-chart" data-chart="value"></div>':none(d.inv?'אין מספיק ערכים בתקופה "'+H.PERIODS[ui.period]+'".':'הגרף יופיע אחרי שיהיו שני ערכים של התיק.'));
    }
    // v098: what changed in the charges, as a table: each category this month against its average, and the total.
    // A row opens its charges over the months of the comparison.
    function changesCard(d){
      const b=d.bud;
      if(!b||!b.n||!b.changes.length)return card('home-bud home-mid','מה השתנה בחיובים','budget/months','',none(b?'ההשוואה תופיע כשיהיה חודש מלא נוסף.':'אין עדיין חיובים.'));
      const from=(b.months[0]||{key:b.key}).key,rows=b.changes.slice().sort((x,y)=>Math.abs(y.diff)-Math.abs(x.diff));
      const dv=v=>'<span class="'+(v<0?'is-pos':v>0?'is-neg':'')+'">'+(v?(v<0?DOWN:UP):'')+signed(v)+'</span>',sp=v=>ltr((v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(Math.abs(v)<10?1:0)+'%'),pv=(v,was)=>v===null||was<5000?DASH:sp(v);
      return card('home-bud home-mid','מה השתנה בחיובים','budget/months','<small>'+(b.whole?'מול הממוצע':'מול אותו יום בממוצע')+' של '+(b.n===1?'חודש אחד':b.n+' חודשים')+'</small>',
        '<div class="home-tablewrap"><table class="inv-table home-diff-t"><thead><tr><th>קטגוריה</th><th>החודש</th><th>ממוצע</th><th>הפרש</th><th>%</th></tr></thead><tbody>'+
        rows.map(c=>'<tr class="home-to" role="button" tabindex="0" data-charges="'+esc(JSON.stringify({cat:c.id||'ללא קטגוריה',from,to:b.key}))+'" title="החיובים"><td><b>'+esc(c.name)+'</b></td><td>'+ils(c.now)+'</td><td>'+ils(c.was)+'</td><td>'+dv(c.diff)+'</td><td>'+pv(c.pct,c.was)+'</td></tr>').join('')+
        (b.base===null?'':'<tr class="bud-sum"><td><b>סה״כ</b></td><td><b>'+ils(b.total)+'</b></td><td><b>'+ils(b.base)+'</b></td><td>'+dv(b.diff)+'</td><td>'+(b.change===null?DASH:sp(b.change))+'</td></tr>')+'</tbody></table></div>');
    }
    const monthsCard=d=>card('home-bud home-mid','חודש אחר חודש','budget/months',d.bud?key([[C.need,'צורך'],[C.lux,'מותרות'],...(d.bud.months.some(m=>m.other>0)?[[C.other,'אחר']]:[])]):'',d.bud?'<div class="home-chart" data-chart="months"></div>':none('אין עדיין חיובים.'));
    const dueCard=d=>card('home-bud home-small','תשלומים שכבר התחייבת','budget/fixed',d.bud?.due.total?'<small>'+ils(d.bud.due.total)+'</small>':'',d.bud?.due.months.length?'<div class="home-chart" data-chart="due"></div>':none(d.bud?'אין תשלומים פתוחים.':'אין עדיין חיובים.'));
    function moversCard(d){
      const m=d.mov;
      if(!m||!m.list.length)return card('home-inv home-third','מה הזיז את התיק','invest/holdings','',none(m&&m.unknown.length?'חסרים מחירים לחישוב.':'אין עדיין תנועה בתקופה "'+H.PERIODS[ui.period]+'".'));
      const max=Math.max(...m.list.map(x=>Math.abs(x.ils)));
      return card('home-inv home-third','מה הזיז את התיק','invest/holdings','<small>'+H.PERIODS[ui.period]+', ברוטו</small>','<div class="home-mov">'+m.list.map(x=>'<b>'+F.sym(x.symbol)+'</b><i class="'+(x.ils<0?'is-neg':'')+'"><u style="width:'+Math.max(1.5,Math.abs(x.ils)/max*100).toFixed(1)+'%"></u></i><b class="'+(x.ils<0?'is-neg':'is-pos')+'">'+signed(x.ils)+'</b>').join('')+'</div>'+
        (m.unknown.length?'<p class="home-mut">לא נכללו, כי חסר מחיר היום או בתחילת התקופה: <bdi dir="ltr">'+m.unknown.slice(0,4).map(esc).join(', ')+(m.unknown.length>4?'…':'')+'</bdi></p>':''));
    }

    // ---------- charts ----------
    const size=el=>[Math.max(220,Math.round(el.clientWidth)),Math.max(120,Math.round(el.clientHeight))];
    const svg=(w,h,label,inner)=>'<svg width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+label+'">'+inner+'</svg>';
    function drawValue(el,s){
      const [W,HH]=size(el),L=8,R=46,T=10,Bt=22,vals=s.flatMap(r=>r.dep===null?[r.value]:[r.value,r.dep]),lo0=Math.min(...vals),hi0=Math.max(...vals),pad=(hi0-lo0||Math.abs(hi0)||1)*.07,lo=lo0-pad,hi=hi0+pad;
      const t0=Date.parse(s[0].date),span=Date.parse(s[s.length-1].date)-t0||1,X=d=>L+(Date.parse(d)-t0)/span*(W-L-R),Y=v=>T+(1-(v-lo)/(hi-lo))*(HH-T-Bt);
      const path=k=>{let on=false;return s.map(r=>{if(r[k]===null){on=false;return '';}const p=(on?'L':'M')+X(r.date).toFixed(1)+' '+Y(r[k]).toFixed(1);on=true;return p;}).join('');};
      const ticks=niceTicks(lo0,hi0,3,{k:moneyScale('ILS'),min:1}).ticks.filter(v=>v>=lo&&v<=hi),last=s[s.length-1],step=Math.max(1,Math.ceil(s.length/90)),cols=s.filter((r,i)=>i%step===0||i===s.length-1);
      const marks=s;   // v154 (B8): axisDates (00-helpers.js) picks the labels
      el.innerHTML=svg(W,HH,'שווי התיק לאורך זמן',ticks.map(v=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" class="home-grid"/><text x="'+(W-R+6)+'" y="'+(Y(v)+4).toFixed(1)+'">'+short(v)+'</text>').join('')+
        '<path d="'+path('value')+'L'+X(last.date).toFixed(1)+' '+(HH-Bt)+'L'+X(s[0].date).toFixed(1)+' '+(HH-Bt)+'Z" fill="'+C.value+'" opacity=".09"/><path d="'+path('dep')+'" class="home-line" stroke="'+C.dep+'"/><path d="'+path('value')+'" class="home-line" stroke="'+C.value+'"/>'+
        '<circle cx="'+X(last.date).toFixed(1)+'" cy="'+Y(last.value).toFixed(1)+'" r="4.5" fill="'+C.value+'" stroke="#fffdf9" stroke-width="2"/>'+
        axisDates(marks,r=>X(r.date)).map(({r,a})=>'<text x="'+X(r.date).toFixed(1)+'" y="'+(HH-5)+'" text-anchor="'+a+'">'+r.date.slice(8)+'/'+r.date.slice(5,7)+'/'+r.date.slice(2,4)+'</text>').join('')+
        cols.map((r,i)=>{const a=i?(X(cols[i-1].date)+X(r.date))/2:L,b=i<cols.length-1?(X(r.date)+X(cols[i+1].date))/2:W-R;return '<g class="inv-tip-target"'+ChartTip.attr(ChartTip.card(dm(r.date),[['שווי',ils(r.value)],r.dep===null?null:['הופקד',ils(r.dep)],r.dep===null?null:['רווח',signed(r.value-r.dep)]]))+'><rect x="'+a.toFixed(1)+'" y="0" width="'+Math.max(1,b-a).toFixed(1)+'" height="'+(HH-Bt)+'" fill="transparent"/><circle data-tip-mark class="home-dot" cx="'+X(r.date).toFixed(1)+'" cy="'+Y(r.value).toFixed(1)+'" r="4" fill="'+C.value+'"/></g>';}).join(''));
    }
    const roof=(x,y,w,h,r)=>{r=Math.min(r,h,w/2);return 'M'+x+' '+(y+h)+'V'+(y+r)+'q0 -'+r+' '+r+' -'+r+'h'+(w-2*r)+'q'+r+' 0 '+r+' '+r+'V'+(y+h)+'Z';};
    function drawMonths(el,b){
      const [W,HH]=size(el),T=20,Bt=20,base=HH-Bt,n=b.months.length,step=W/n,bw=Math.min(40,step*.5),max=Math.max(b.high,...b.months.map(m=>m.total))*1.08||1,y=v=>base-v/max*(base-T),roofY=y(b.high);
      el.innerHTML=svg(W,HH,'חיובים לפי חודש',b.months.map((m,i)=>{
        const x=step*i+(step-bw)/2,parts=[[C.need,m.need],[C.lux,m.lux],[C.other,m.other]].filter(p=>p[1]>0);let at=0;
        const bars=parts.map(([c,v],k)=>{const top=y(at+v),h=Math.max(1,y(at)-top-(k?2:0));at+=v;return k===parts.length-1?'<path d="'+roof(x,top,bw,h,4)+'" fill="'+c+'"/>':'<rect x="'+x+'" y="'+top.toFixed(1)+'" width="'+bw+'" height="'+h.toFixed(1)+'" fill="'+c+'"/>';}).join('');
        return '<g class="inv-tip-target home-hit" data-go="budget/month/'+m.key+'"'+ChartTip.attr(ChartTip.card(esc(B.monthName(m.key)),[['סה״כ',ils(m.total)],['צורך',ils(m.need)],['מותרות',ils(m.lux)],m.other?['אחר',ils(m.other)]:null],m.whole?'':'חודש חלקי'))+'><rect x="'+step*i+'" y="0" width="'+step+'" height="'+base+'" fill="transparent"/><g data-tip-mark'+(m.whole?'':' opacity=".55"')+'>'+bars+'</g><text x="'+(x+bw/2)+'" y="'+(y(Math.max(0,at))-6).toFixed(1)+'" text-anchor="middle" class="home-val">'+chartNumber(m.total)+'</text><text x="'+(x+bw/2)+'" y="'+(HH-5)+'" text-anchor="middle">'+mon(m.key)+'</text></g>';}).join('')+
        '<line x1="0" x2="'+W+'" y1="'+base+'" y2="'+base+'" stroke="#cfc2b2"/><line x1="0" x2="'+W+'" y1="'+roofY.toFixed(1)+'" y2="'+roofY.toFixed(1)+'" class="home-roof"/><text x="'+(W-2)+'" y="'+(roofY-5).toFixed(1)+'" text-anchor="end">'+'התקרה '+chartNumber(b.high)+'</text>');
    }
    function drawDue(el,due){
      const [W,HH]=size(el),T=20,Bt=20,base=HH-Bt,n=Math.max(4,due.months.length),step=W/n,bw=Math.min(34,step*.58),max=Math.max(...due.months.map(m=>m.sum))||1;
      el.innerHTML=svg(W,HH,'תשלומים לפי חודש',due.months.map((m,i)=>{const x=step*i+(step-bw)/2,h=Math.max(1,m.sum/max*(base-T));return '<g class="inv-tip-target"'+ChartTip.attr(ChartTip.card(esc(B.monthName(m.key)),[['תשלומים',ils(m.sum)]]))+'><rect x="'+step*i+'" y="0" width="'+step+'" height="'+base+'" fill="transparent"/><path data-tip-mark d="'+roof(x,base-h,bw,h,4)+'" fill="'+C.need+'"/><text x="'+(x+bw/2)+'" y="'+(base-h-6).toFixed(1)+'" text-anchor="middle" class="home-val">'+chartNumber(m.sum)+'</text><text x="'+(x+bw/2)+'" y="'+(HH-5)+'" text-anchor="middle">'+mon(m.key)+'</text></g>';}).join('')+'<line x1="0" x2="'+W+'" y1="'+base+'" y2="'+base+'" stroke="#cfc2b2"/>');
    }

    // ---------- drawing and going ----------
    let data=null;
    function draw(){
      if(root.hidden)return;
      data=collect();
      const focus=document.activeElement?.dataset?.period,top=box.scrollTop;
      // v150: each card in its own place's currency (00-helpers.js, CurrencyView)
      const I=f=>CurrencyView.within('invest',()=>f(data)),S=f=>CurrencyView.within('ils',()=>f(data));
      box.innerHTML=I(investCard)+S(budgetCard)+S(todoCard)+I(valueCard)+S(changesCard)+S(monthsCard)+S(dueCard)+I(moversCard);
      charts();box.scrollTop=top;
      if(focus)box.querySelector('[data-period="'+focus+'"]')?.focus({preventScroll:true});
      loadIndex(data.inv);
    }
    function charts(){
      for(const el of box.querySelectorAll('[data-chart]')){
        el.innerHTML='';
        if(el.dataset.chart==='value')CurrencyView.within('invest',()=>drawValue(el,data.inv.series));else CurrencyView.within('ils',()=>el.dataset.chart==='months'?drawMonths(el,data.bud):drawDue(el,data.bud.due));
      }
    }
    function go(g){
      window.dispatchEvent(new CustomEvent('anav:go',{detail:{area:g.area,view:g.view}}));
      if(g.area==='budget')BudgetAPI.show(g);
    }
    root.addEventListener('click',e=>{
      const t=e.target.closest('[data-period],[data-todo],[data-go],[data-charges]');if(!t)return;const d=t.dataset;
      // v096: a row of "מה השתנה" opens its charges of that month.
      if(d.charges){window.dispatchEvent(new CustomEvent('anav:go',{detail:{area:'budget',view:'charges'}}));try{BudgetAPI.charges(JSON.parse(d.charges));}catch(_){}}
      else if(d.period){ui.period=d.period;save();draw();}
      else if(d.todo!==undefined)go(data.todo[+d.todo].go);
      else{const [area,view,x]=d.go.split('/');go({area,view,month:B.isMonth(x)?x:'',act:x==='import'?x:''});}
    });
    root.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-charges]')){e.preventDefault();e.target.click();}});
    window.addEventListener('anav:home-view',e=>{if(e.detail.area==='home')draw();});
    window.addEventListener('anav:currency-display',draw);
    A.onRefresh(()=>draw());BudgetAPI.onChange(()=>draw());
    window.addEventListener('anav:backup-saved',()=>draw());
    let rz=null;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!root.hidden&&data)charts();},150);});
    draw();
  })();
