
  // Investments workspace: the Excel workflow as screens. Every number on screen comes from PortfolioEngine.compute(),
  // so the log, holdings, cash, charts and the Excel export always agree.
  // Storage: anav.portfolio.v1 (user data), anav.market.v1 (prices typed by the user, later a price provider).
  // InvestAPI: a narrow read-only view for later modules (dashboards); set once the workspace is ready.
  let InvestAPI=null;
  // Formula cards for the investment figures; 98-formula-help.js calls it for keys that start with "inv:".
  let InvestFormula=null;
  (function(){
    const root=q('investApp');
    if(!root||typeof PortfolioEngine==='undefined')return;
    const E=PortfolioEngine;
    const PF_KEY='anav.portfolio.v1',MK_KEY='anav.market.v1',PREV_KEY='anav.portfolio.prev';
    const readJson=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(_){return null;}};
    // Reading window.localStorage itself can throw when the browser blocks storage.
    const browserStorage=(()=>{try{return localStorage;}catch(_){return {length:0,key:()=>null,getItem:()=>null,setItem(){throw Error('storage unavailable');}};}})();
    const store=PortfolioStore.create({storage:browserStorage,key:PF_KEY,normalize:E.normalize});
    let pf=store.load().state;
    // v078: undo history (UndoHistory) of the portfolio. Prices are not steps; only what the user changed.
    const undos=UndoHistory.create(40);undos.start(pf);
    let mk=normalizeMarket(readJson(MK_KEY));
    let calc=null;
    const ui={logMode:'trades',filter:'all',actFilter:'all',group:false,showLegs:false,shut:new Set(),search:'',sort:{key:'startDate',dir:-1},open:new Set(),range:'all',holdBy:'symbol',customDays:63,pattern:'',period:{link:true,key:'all',views:{}}};
    // Remember view choices (not data) between visits.
    const UI_KEY='anav.ui.v1',UI_KEEP=['logMode','filter','actFilter','group','showLegs','sort','range','holdBy','customDays','perfSource','pattern','period'];
    try{const s=JSON.parse(localStorage.getItem(UI_KEY)||'null');if(s)for(const k of UI_KEEP)if(s[k]!==undefined)ui[k]=s[k];}catch(_){}
    // Choices saved by older versions: "by stock" and "by parts" were separate lists.
    if(ui.logMode==='symbols'){ui.logMode='trades';ui.group=true;}else if(ui.logMode==='legs'){ui.logMode='trades';ui.showLegs=true;}
    if(!ui.period||typeof ui.period!=='object')ui.period={link:true,key:'all',views:{}};if(!ui.period.views||typeof ui.period.views!=='object')ui.period.views={};
    const saveUi=()=>{try{localStorage.setItem(UI_KEY,JSON.stringify(Object.fromEntries(UI_KEEP.map(k=>[k,ui[k]]))));}catch(_){}};
    function normalizeMarket(raw){
      const m={quotes:{},fx:{},status:{}};
      const meta=v=>({asOf:String(v.asOf||''),source:String(v.source||'manual'),...(v.fetchedAt?{fetchedAt:String(v.fetchedAt)}:{}),...(Number.isFinite(v.previousClose)?{previousClose:v.previousClose}:{})});
      for(const [s,v] of Object.entries(raw?.quotes||{}))if(Number.isFinite(v?.price)&&v.price>0)m.quotes[E.cleanSymbol(s)]={price:v.price,...meta(v)};
      if(Number.isFinite(raw?.fx?.USDILS?.rate)&&raw.fx.USDILS.rate>0)m.fx.USDILS={rate:raw.fx.USDILS.rate,...meta(raw.fx.USDILS)};
      for(const [s,v] of Object.entries(raw?.status||{}))if(v&&typeof v==='object')m.status[s]={error:String(v.error||''),at:String(v.at||'')};
      if(raw?.lastRefresh)m.lastRefresh=String(raw.lastRefresh);
      if(raw?.stockProvider&&typeof raw.stockProvider==='object')m.stockProvider={available:!!raw.stockProvider.available,provider:raw.stockProvider.provider||null};
      return m;
    }
    function persist(){
      const r=store.save(pf);
      if(r.ok)pf=r.state; // may include records another tab saved meanwhile
      undos.saved(pf);
      let marketOk=true;
      try{localStorage.setItem(MK_KEY,JSON.stringify(mk));}catch(_){marketOk=false;}
      if(!r.ok||!marketOk)saveFailed(r.reason);
      return r.ok&&marketOk;
    }
    // Shown after the caller's own message, so "saved" never hides a save that failed.
    function saveFailed(reason){
      setTimeout(()=>toast(reason==='blocked'?'לא נשמר: יש נתונים פגומים שאין מקום להעתיק. צריך להוריד אותם קודם.':'השמירה בדפדפן נכשלה. כדאי להוריד גיבוי.'),0);
    }
    const NOTICE_KEY='anav.portfolio.damaged-seen';
    function storeNotice(){
      const keys=store.copies(),blocked=store.isBlocked();
      if(!blocked&&(!keys.length||keys[keys.length-1]===store.read(NOTICE_KEY)))return '';
      return '<div class="inv-alert inv-store-notice" role="alert">'+(blocked
        ?'נתוני התיק השמורים פגומים, ואין בדפדפן מקום לשמור להם עותק. שום דבר לא יישמר עד שהם יורדו לקובץ.'
        :'חלק מנתוני התיק השמורים לא נקראו. העותק המקורי נשמר בדפדפן ולא נמחק. אפשר להוריד אותו, או לשחזר מגיבוי.')+
        ' <button type="button" class="invest-btn" data-act="damaged-download">הורדת הנתונים המקוריים</button>'+
        (blocked?'':' <button type="button" class="invest-btn" data-act="damaged-seen">הבנתי</button>')+'</div>';
    }
    function placeNotice(){
      const n=storeNotice();
      root.querySelectorAll('.inv-store-notice').forEach(x=>x.remove());
      if(n)root.querySelectorAll('.invest-view .invest-body').forEach(b=>b.insertAdjacentHTML('beforebegin',n)); // outside the body, which each view redraws
    }

    // ---------- formatting ----------
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NF={USD:new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}),ILS:new Intl.NumberFormat('en-US',{style:'currency',currency:'ILS'})};
    const DASH='<span class="inv-na" title="אין נתון">—</span>';
    const tone=v=>v>0?' inv-pos':v<0?' inv-neg':'';
    function money(c,cur,opt){
      if(c===null||c===undefined||!Number.isFinite(c))return DASH;
      const signed=opt?.signed,txt=NF[cur].format(Math.abs(c)/100);
      const sign=c<0?'−':signed&&c>0?'+':'';
      return '<bdi class="inv-num'+(signed?tone(c):'')+'">'+sign+txt+'</bdi>';
    }
    const viewIls=(c,signed=false)=>c===null||!Number.isFinite(c)?DASH:'<bdi class="inv-num'+(signed?tone(c):'')+'">'+(signed&&c>0?'+':'')+CurrencyView.money(c/100,2)+'</bdi><small class="currency-alt">'+CurrencyView.other(c/100)+'</small>';
    const viewHolding=(c,cur,signed=false)=>{
      const fx=CurrencyView.rate();
      if(c===null||!Number.isFinite(c)||!fx)return money(c,cur,{signed});
      return viewIls(cur==='USD'?c*fx:c,signed);
    };
    const compact=(c,cur)=>{const usd=cur==='USD'||CurrencyView.mode()==='USD'&&CurrencyView.rate(),v=Math.abs(cur==='ILS'&&usd?c/CurrencyView.rate():c)/100,s=(c<0?'−':'')+(usd?'$':'₪');return s+(v>=1e6?(v/1e6).toFixed(2).replace(/.?0+$/,'')+'M':v>=1e5?Math.round(v/1e3)+'K':v>=1e3?(v/1e3).toFixed(1).replace(/.0$/,'')+'K':Math.round(v));};
    const num=(v,d=8)=>v===null||v===undefined?DASH:'<bdi class="inv-num">'+Number(v).toLocaleString('en-US',{maximumFractionDigits:d})+'</bdi>';
    const pct=(v,opt)=>v===null||v===undefined||!Number.isFinite(v)?DASH:'<bdi class="inv-num'+(opt?.signed?tone(v):'')+'">'+(v<0?'−':opt?.signed&&v>0?'+':'')+Math.abs(v).toFixed(opt?.d??2)+'%</bdi>';
    const date=d=>d?'<bdi class="inv-num">'+d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(2,4)+'</bdi>':DASH;
    const sym=s=>'<bdi class="inv-sym" dir="ltr">'+esc(s)+'</bdi>';
    const TYPE_LABEL={buy:'קנייה',sell:'מכירה',deposit:'הפקדה',withdrawal:'משיכה',fx:'המרת מט״ח',dividend:'דיבידנד',fee:'עמלה'};
    const CUR_LABEL={USD:'$',ILS:'₪'};
    const parseNum=v=>{const s=String(v??'').replace(/[,\s₪$]/g,'');if(s==='')return undefined;const n=Number(s);return Number.isFinite(n)?n:NaN;};
    const help=key=>key?'<button type="button" class="formula-help inv-help" data-formula="inv:'+key+'" aria-label="איך זה מחושב" aria-expanded="false">?</button>':'';
    const kpi=(label,value,note,cls,fx)=>'<div class="invest-kpi'+(cls?' '+cls:'')+'"><span>'+label+help(fx)+'</span><strong>'+value+'</strong><small>'+(note||'&nbsp;')+'</small></div>';
    const empty=(icon,title,text,action)=>'<div class="invest-empty">'+icon+'<strong>'+title+'</strong><p>'+text+'</p>'+(action||'')+'</div>';
    const ICON={
      log:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="7" width="30" height="34" rx="5"/><path d="M16 17h16M16 24h16M16 31h9"/></svg>',
      pie:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><path d="M24 9v15l11 10"/></svg>',
      line:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 38h32"/><path d="M11 31l8-9 7 5 11-14"/></svg>',
      cash:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 18h22l-6-6M34 30H12l6 6"/></svg>'
    };
    const PALETTE=['#2f6461','#c08a3e','#5b6fa8','#9a5b7a','#6b8f4e','#b4654a','#4f8a9a','#7d6b9e','#a08f4a','#5f7f6a'];

    // ---------- rendering ----------
    const refreshHooks=[];
    // ---------- reference period: one for all the tabs, or one per tab ----------
    const VIEWS=['log','holdings','performance','cash','analysis','boards'];
    const periodOf=view=>PeriodFilter.parse(ui.period.link?ui.period.key:ui.period.views[view]||'all',E.todayIso());
    let pastCache={};
    // The ledger as it stood at the end of a past period, at that day's closing prices. A period that includes today is simply "now".
    function asOf(p){
      if(p.current)return calc;
      return pastCache[p.to]||(pastCache[p.to]=E.compute(PeriodFilter.upTo(pf,p.to),PeriodFilter.marketAt(pf,hist,p.to,E),{today:p.to}));
    }
    let L=null; // what the log shows: the trades, legs, actions and figures of its period
    let periodEdit='';
    function renderPeriods(){
      const today=E.todayIso(),ys=PeriodFilter.years(pf,today);
      for(const view of VIEWS){
        const head=q('investView-'+view)?.querySelector('.invest-head');if(!head)continue;
        let box=head.querySelector('.inv-period');
        if(!box){box=document.createElement('div');box.className='inv-period';head.appendChild(box);}
        if(!pf.transactions.length&&!pf.snapshots.length){box.innerHTML='';continue;}
        const p=periodOf(view),editing=periodEdit===view||p.custom;
        const btn=(key,label,hint)=>'<button type="button" class="inv-chip" data-act="period" data-view="'+view+'" data-val="'+key+'" aria-pressed="'+(p.key===key)+'"'+(hint?' title="'+hint+'"':'')+'>'+label+'</button>';
        const rs=PeriodFilter.ranges(ys);
        const old=ys.length>5?'<select class="inv-period-more" data-act="period-year" data-view="'+view+'" aria-label="שנה קודמת"><option value="">שנים קודמות</option>'+ys.slice(5).map(y=>'<option value="y'+y+'"'+(p.key==='y'+y?' selected':'')+'>'+y+'</option>').join('')+'</select>':'';
        box.innerHTML='<span class="inv-period-label" id="invPeriod-'+view+'">תקופה</span><div class="inv-chips" role="group" aria-labelledby="invPeriod-'+view+'">'+
          btn('all','הכול')+['r30','r91','r365'].map(k=>btn(k,PeriodFilter.REL[k],'עד היום')).join('')+ys.slice(0,5).map(y=>btn('y'+y,y)).join('')+rs.map(k=>btn(k,'<bdi dir="ltr">'+PeriodFilter.parse(k,today).label+'</bdi>',k.slice(1,5)+' עד '+k.slice(6))).join('')+
          '<button type="button" class="inv-chip" data-act="period-edit" data-view="'+view+'" aria-pressed="'+!!p.custom+'" aria-expanded="'+editing+'">תאריכים</button></div>'+old+
          (editing?'<form class="inv-period-dates" data-form="period" data-view="'+view+'"><label><span>מ־</span><input type="date" name="from" required max="'+today+'" value="'+(p.all?'':p.from)+'"></label><label><span>עד</span><input type="date" name="to" required value="'+(p.all?today:p.to>today?today:p.to)+'"></label><button type="submit" class="invest-btn">הצגה</button></form>':'')+
          '<label class="inv-period-link" title="'+(ui.period.link?'הבחירה חלה על כל לשוניות ההשקעות':'הבחירה חלה רק על הלשונית הזו')+'"><input type="checkbox" data-act="period-link" data-view="'+view+'"'+(ui.period.link?' checked':'')+'><i aria-hidden="true"></i><span>לכל הלשוניות</span></label>';
      }
    }
    function setPeriod(view,key){
      if(ui.period.link)ui.period.key=key;else ui.period.views[view]=key;
      periodEdit='';saveUi();refresh();
    }
    function setPeriodLink(view,on){
      const key=periodOf(view).key;
      if(on)ui.period={link:true,key,views:{}};
      else ui.period={link:false,key,views:Object.fromEntries(VIEWS.map(v=>[v,key]))};
      saveUi();refresh();
    }
    // v150: the investments' own currency (dollars unless chosen otherwise), also when they are drawn off screen
    function refresh(){return CurrencyView.within('invest',refreshBody);}
    function refreshBody(){
      CurrencyView._rates.invest=mk.fx.USDILS?.rate||null;   // v152 (B5): the same rate as the sums (00-helpers.js)
      calc=E.compute(pf,mk);pastCache={};
      renderPeriods();
      renderLog();renderHoldings();renderPerformance();renderCash();renderAnalysis();
      for(const f of refreshHooks)try{f();}catch(e){console.error(e);}
      placeNotice();
      const list=q('invSymbols');if(list)list.innerHTML=Object.keys(pf.instruments).sort().map(s=>'<option value="'+esc(s)+'">').join('');
    }
    window.addEventListener('anav:currency-display',refresh);
    // Two currencies in one card: the first at full size, the second smaller beside it (no separator that could hang at a line end).
    // v152 (B5): the cash is one sum in the investments' currency, like the other cards, signed the same way. When there
    // is cash in both currencies, each one is a labelled row under it. Without a dollar rate there is no one sum: the
    // rows stand alone.
    const cashValue=c=>c.cashIls!==null?viewIls(c.cashIls):curStack(c.cash);
    function cashNote(c){
      const both=c.cash.ILS&&c.cash.USD,warn=c.cash.USD<0?'<span class="inv-cash-row inv-neg">מזומן דולרי שלילי: חסרה המרת מט״ח?</span>':'';
      if(!both)return warn||'נגזר מכל הפעולות';
      return '<span class="inv-cash-row">בשקלים '+money(c.cash.ILS,'ILS')+'</span><span class="inv-cash-row">בדולרים '+money(c.cash.USD,'USD')+'</span>'+warn;
    }
    function curStack(map,signed=true){return ['USD','ILS'].filter(c=>map[c]).map(c=>money(map[c],c,{signed})).join('')||money(0,'USD');}
    function curTotals(map,signed=true){return ['USD','ILS'].filter(c=>map[c]).map(c=>money(map[c],c,{signed})).join(' · ')||money(0,'USD');}

    function renderLog(){
      const box=q('investBody-log'),p=periodOf('log');
      L=PeriodFilter.slice(calc,pf,p,E);const s=L.summary;
      if(!pf.transactions.length){box.innerHTML=empty(ICON.log,'עדיין אין פעולות','כל קנייה ומכירה שתרשום כאן הופכת אוטומטית לעסקה, לאחזקה ולתנועת מזומן. אין צורך בנוסחאות.','<div class="inv-quick"><button type="button" class="invest-btn invest-primary" data-act="add" data-type="buy">+ רישום קנייה ראשונה</button><button type="button" class="invest-btn" data-act="import">ייבוא מהאקסל שלי</button></div>');return;}
      const u=s.byCurrency.USD,i=s.byCurrency.ILS;
      const net={USD:u.net,ILS:i.net},fees={USD:u.fees,ILS:i.fees};
      let h='<div class="invest-kpis">'+
        kpi('רווח נטו בעסקאות סגורות',curStack(net),'אחרי כל העמלות','','net')+
        kpi('אחוז הצלחה',pct(s.winRate,{d:0}),s.closed?(u.wins+i.wins)+' מתוך '+s.closed+' עסקאות סגורות ברווח':'אין עדיין עסקאות סגורות','','winRate')+
        kpi('הצלחה לפי חלקים',pct(s.legWinRate,{d:0}),s.legs?s.legWins+' מתוך '+s.legs+' מכירות ברווח':'אין עדיין מכירות','','legWinRate')+
        kpi('עמלות ששולמו',curStack(fees,false),s.trades+' עסקאות · '+s.symbols+' ניירות','','fees')+
        kpi('ממוצע ימי החזקה',s.avgDaysClosed===null?DASH:'<bdi class="inv-num">'+s.avgDaysClosed.toFixed(1)+'</bdi>',s.open?s.open+' עסקאות פתוחות לא נכללות':'עסקאות סגורות','','avgDays')+
        '</div>';
      h+=tradeBars();
      // Two lists only: trades (how each investment ended) and actions (what was actually recorded).
      // Grouping by stock and showing each trade's parts are switches on the same trades table, not separate lists.
      h+='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="מה להציג">'+chip('logMode','trades','עסקאות')+chip('logMode','actions','פעולות')+'</div>'+
        (ui.logMode==='trades'
          ?'<div class="inv-chips inv-chips-soft" role="group" aria-label="סינון עסקאות">'+[['all','הכול'],['open','פתוחות'],['closed','סגורות'],['win','ברווח'],['loss','בהפסד'],['multi','בכמה חלקים']].map(([k,l])=>chip('filter',k,l)).join('')+'</div>'+
            toggle('group','קיבוץ לפי מניה','עסקאות באותה מניה מוצגות יחד, תחת שורת סיכום אחת')+toggle('showLegs','פירוט חלקים','כל מכירה בתוך העסקה (סווינג) מוצגת בשורה משלה, עם התוצאה שלה')
          :'<div class="inv-chips inv-chips-soft" role="group" aria-label="סינון פעולות">'+[['all','הכול'],['buy','קניות'],['sell','מכירות'],['money','תנועות כסף']].map(([k,l])=>chip('actFilter',k,l)).join('')+'</div>')+
        '<input type="search" class="inv-search" id="invSearch" placeholder="חיפוש סימול או הערה" value="'+esc(ui.search)+'" aria-label="חיפוש"></div>';
      h+=ui.logMode==='trades'?tradesTable():actionsTable(L.transactions.filter(t=>ui.actFilter==='all'||(ui.actFilter==='money'?t.type!=='buy'&&t.type!=='sell':t.type===ui.actFilter)));
      if(calc.issues.length)h='<div class="inv-alert" role="alert">'+calc.issues.map(x=>esc(x.message)).join('<br>')+' · הפעולה לא נכללה בחישוב. כדאי לתקן אותה.</div>'+h;
      box.innerHTML=h;
    }
    function chip(key,val,label){return '<button type="button" class="inv-chip" data-act="ui" data-key="'+key+'" data-val="'+val+'" aria-pressed="'+(ui[key]===val)+'">'+label+'</button>';}
    function toggle(key,label,hint){return '<label class="inv-period-link inv-switch" title="'+hint+'"><input type="checkbox" data-act="switch" data-key="'+key+'"'+(ui[key]?' checked':'')+'><i aria-hidden="true"></i><span>'+label+'</span></label>';}
    function matches(text){const s=ui.search.trim().toLowerCase();return !s||text.toLowerCase().includes(s);}
    function tradesTable(){
      const byId=Object.fromEntries(pf.transactions.map(t=>[t.id,t])),legIn=new Set(L.legs.map(l=>l.tradeId));
      // With parts shown, a trade that sold part of its holding in the period is listed even if it closed in another one.
      const base=ui.showLegs?calc.trades.filter(t=>L.trades.includes(t)||legIn.has(t.id)):L.trades;
      let rows=base.filter(t=>{
        if(ui.filter==='open'&&t.status!=='open')return false;
        if(ui.filter==='closed'&&t.status!=='closed')return false;
        if(ui.filter==='win'&&!(t.net>0))return false;
        if(ui.filter==='loss'&&!(t.net<0))return false;
        if(ui.filter==='multi'&&t.legs.length<2)return false;
        return matches(t.symbol+' '+t.txIds.map(id=>byId[id]?.note||'').join(' '));
      });
      const {key,dir}=ui.sort;
      rows=rows.slice().sort((a,b)=>{const x=a[key],y=b[key];if(x===y)return 0;if(x===null||x===undefined)return 1;if(y===null||y===undefined)return -1;return (x<y?-1:1)*dir;});
      if(!rows.length)return '<p class="inv-none">'+(base.length?'אין עסקאות שמתאימות לסינון.':'אין עסקאות בתקופה הזו.')+'</p>';
      const th=(k,l)=>'<th scope="col"><button type="button" data-act="sort" data-key="'+k+'" aria-sort="'+(key===k?(dir>0?'ascending':'descending'):'none')+'">'+l+(key===k?'<i class="inv-tri'+(dir>0?' is-up':'')+'" aria-hidden="true"></i>':'')+'</button></th>';
      let h='<div class="inv-table-wrap"><table class="inv-table inv-trades-table"><thead><tr>'+th('symbol','נייר')+th('status','מצב')+th('startDate','פתיחה')+th('endDate','סגירה')+th('days','ימים')+
        th('buyCost','השקעה')+th('sellProceeds','תמורה')+th('fees','עמלות')+th('net','נטו')+th('returnPct','תשואה')+th('legWins','חלקים')+'<th scope="col"><span class="inv-sr">פעולות</span></th></tr></thead><tbody>';
      if(ui.group){
        // A stock keeps the place of its first trade in the chosen order; one with a single trade needs no summary row.
        const bySym=new Map();for(const t of rows)bySym.has(t.symbol)?bySym.get(t.symbol).push(t):bySym.set(t.symbol,[t]);
        for(const [symbol,list] of bySym){
          if(list.length<2){h+=tradeRow(list[0],byId,false);continue;}
          const shut=ui.shut.has(symbol);h+=groupRow(symbol,list,shut);
          if(!shut)for(const t of list)h+=tradeRow(t,byId,true);
        }
      }else for(const t of rows)h+=tradeRow(t,byId,false);
      h+='</tbody></table></div>';
      if(ui.showLegs){const tot={};for(const l of L.legs)tot[l.currency]=(tot[l.currency]||0)+l.gain;
        h+='<p class="inv-foot">תוצאה של חלק = תמורת המכירה פחות העלות הממוצעת של מה שנמכר. '+L.legs.length+' מכירות'+(periodOf('log').all?'':' בתקופה')+', סך הכול '+curTotals(tot)+'.</p>';}
      return h;
    }
    function tradeRow(t,byId,inGroup){
      const isOpen=ui.open.has(t.id);
      let h='<tr class="inv-trade'+(isOpen?' is-open':'')+(inGroup?' is-grouped':'')+'" data-act="toggle" data-id="'+t.id+'" tabindex="0" aria-expanded="'+isOpen+'"><td><span class="inv-caret" aria-hidden="true"></span>'+sym(t.symbol)+' <small class="inv-tag">'+E.MARKETS[t.market].label+'</small>'+
        (t.symbolTrades>1?' <small class="inv-tag">עסקה '+t.symbolTrade+' מתוך '+t.symbolTrades+'</small>':'')+'</td>'+
        '<td><span class="inv-status inv-'+t.status+'">'+(t.status==='open'?'פתוחה':'סגורה')+'</span></td><td>'+date(t.startDate)+'</td><td>'+date(t.endDate)+'</td>'+
        '<td>'+num(t.days)+(t.status==='open'?' <small class="inv-muted">עד היום</small>':'')+'</td><td>'+money(t.buyCost,t.currency)+'</td><td>'+money(t.sells?t.sellProceeds:null,t.currency)+'</td>'+
        '<td>'+money(t.fees,t.currency)+'</td><td>'+(t.status==='closed'?money(t.net,t.currency,{signed:true}):'<small class="inv-muted" title="רווח ממומש עד עכשיו לפי עלות ממוצעת">ממומש '+money(t.realized,t.currency,{signed:true})+'</small>')+'</td><td>'+pct(t.returnPct,{signed:true})+'</td>'+
        '<td>'+legBadge(t)+'</td><td class="inv-row-tools">'+(t.status==='open'?'<button type="button" class="inv-close-btn" data-act="close-pos" data-symbol="'+esc(t.symbol)+'" title="מכירה של כל הכמות או חלק ממנה">סגירה</button>':'')+'</td></tr>';
      // A single sale that closes the trade is the trade itself; it needs no line of its own.
      if(ui.showLegs&&(t.legs.length>1||t.status==='open'))h+=t.legs.map(l=>legLine(l,t)).join('');
      if(isOpen)h+='<tr class="inv-sub"><td colspan="12"><div class="inv-sub-tools"><button type="button" class="invest-btn inv-sub-btn" data-act="analyze" data-id="'+t.id+'">ניתוח העסקה ותוכנית המסחר</button>'+
        (t.status==='open'?'<button type="button" class="invest-btn inv-sub-btn" data-act="close-pos" data-symbol="'+esc(t.symbol)+'">סגירת הפוזיציה</button>':'')+'</div>'+
        (t.legs.length>1&&!ui.showLegs?legsList(t):'')+actionsTable(t.txIds.map(id=>byId[id]).filter(Boolean),true)+'</td></tr>';
      return h;
    }
    // One part (sale) of a trade, in the columns of the trades table.
    function legLine(l,t){
      const out=!PeriodFilter.has(periodOf('log'),l.endDate);
      return '<tr class="inv-leg-line'+(out?' is-out':'')+'"'+(out?' title="מכירה מחוץ לתקופה שנבחרה"':'')+'><td><span class="inv-leg-mark" aria-hidden="true"></span>חלק '+l.n+' <small class="inv-muted">'+num(l.qty)+' יח׳</small></td>'+
        '<td><span class="inv-result '+(l.gain>0?'is-win':l.gain<0?'is-loss':'is-flat')+'">'+(l.gain>0?'רווח':l.gain<0?'הפסד':'מאוזן')+'</span></td><td>'+date(l.startDate)+'</td><td>'+date(l.endDate)+'</td><td>'+num(l.days)+'</td>'+
        '<td>'+money(l.cost,l.currency)+'</td><td>'+money(l.proceeds,l.currency)+'</td><td>'+money(l.fee,l.currency)+'</td><td>'+money(l.gain,l.currency,{signed:true})+'</td><td>'+pct(l.returnPct,{signed:true})+'</td>'+
        '<td>'+(l.closesTrade?'<small class="inv-muted">סוגר את העסקה</small>':'')+'</td><td></td></tr>';
    }
    // All listed trades in one stock, summed in the same columns.
    function groupRow(symbol,list,shut){
      const cur=list[0].currency,closed=list.filter(t=>t.status==='closed'),open=list.length-closed.length,sum=k=>closed.reduce((a,t)=>a+t[k],0);
      const net=sum('net'),cost=sum('buyCost'),wins=closed.filter(t=>t.net>0).length,first=list.reduce((a,t)=>t.startDate<a?t.startDate:a,list[0].startDate);
      const last=open?null:closed.reduce((a,t)=>t.endDate>a?t.endDate:a,'');
      return '<tr class="inv-trade inv-group'+(shut?'':' is-open')+'" data-act="group-toggle" data-symbol="'+esc(symbol)+'" tabindex="0" aria-expanded="'+!shut+'"><td><span class="inv-caret" aria-hidden="true"></span>'+sym(symbol)+' <small class="inv-tag">'+list.length+' עסקאות</small></td>'+
        '<td>'+(open?'<span class="inv-status inv-open">'+(open===1?'אחת פתוחה':open+' פתוחות')+'</span>':'<span class="inv-status inv-closed">סגורות</span>')+'</td><td>'+date(first)+'</td><td>'+date(last)+'</td><td></td>'+
        '<td>'+money(closed.length?cost:null,cur)+'</td><td>'+money(closed.length?sum('sellProceeds'):null,cur)+'</td><td>'+money(list.reduce((a,t)=>a+t.fees,0),cur)+'</td><td>'+(closed.length?money(net,cur,{signed:true}):DASH)+'</td><td>'+pct(cost?net/cost*100:null,{signed:true})+'</td>'+
        '<td><small class="inv-muted">'+(closed.length?wins+' מתוך '+closed.length+' ברווח':'')+'</small></td><td></td></tr>';
    }
    // A trade with partial exits (swings) is one trade and also several legs: one per sale, each with its own result.
    function legBadge(t){
      if(!t.legs.length)return '<small class="inv-muted">אין מכירות</small>';
      const flat=t.legs.length-t.legWins-t.legLosses;
      return '<span class="inv-legs" title="'+t.legs.length+' מכירות: '+t.legWins+' ברווח, '+t.legLosses+' בהפסד'+(flat?', '+flat+' באפס':'')+'">'+
        '<b>'+t.legs.length+'</b>'+t.legs.map(l=>'<i class="inv-leg-dot '+(l.gain>0?'is-win':l.gain<0?'is-loss':'is-flat')+'"></i>').join('')+'</span>';
    }
    function legRow(l){
      return '<tr><td><small class="inv-muted">חלק '+l.n+'</small></td><td>'+date(l.startDate)+'</td><td>'+date(l.endDate)+'</td><td>'+num(l.days)+'</td>'+
        '<td>'+num(l.qty)+'</td><td>'+money(l.avgCost===null?null:E.cents(l.avgCost),l.currency)+'</td><td>'+money(E.cents(l.price),l.currency)+'</td>'+
        '<td>'+money(l.gain,l.currency,{signed:true})+'</td><td>'+pct(l.returnPct,{signed:true})+'</td>'+
        '<td><span class="inv-result '+(l.gain>0?'is-win':l.gain<0?'is-loss':'is-flat')+'">'+(l.gain>0?'הצלחה':l.gain<0?'הפסד':'מאוזן')+'</span>'+(l.closesTrade?' <small class="inv-muted">סוגר את העסקה</small>':'')+'</td></tr>';
    }
    const LEG_HEAD='<thead><tr><th>חלק</th><th>מתחילת הסווינג</th><th>מכירה</th><th>ימים</th><th>כמות שנמכרה</th><th>עלות ממוצעת</th><th>מחיר מכירה</th><th>רווח / הפסד</th><th>תשואה</th><th>תוצאה</th></tr></thead>';
    function legsList(t){
      const sum=t.legs.reduce((s,l)=>s+l.gain,0);
      return '<div class="inv-legs-box"><div class="inv-legs-head"><b>חלקי העסקה</b><span>'+t.legs.length+' מכירות · '+t.legWins+' ברווח · '+t.legLosses+' בהפסד · ממומש '+money(sum,t.currency,{signed:true})+'</span>'+help('legs')+'</div>'+
        '<div class="inv-table-wrap"><table class="inv-table inv-legs-table">'+LEG_HEAD+'<tbody>'+t.legs.map(legRow).join('')+'</tbody></table></div></div>';
    }
    // v146: the actions of a row are icons in the bold look, with the word in their tip; the calm look keeps the words.
    const ICON_EDIT='<path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z"/>',ICON_DUP='<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5V3A1 1 0 009.5 2h-6A1 1 0 002.5 3v6.5a1 1 0 001 1H4"/>',ICON_DEL='<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9"/>';
    const rowTool=(act,id,label,tip,icon)=>'<button type="button" data-act="'+act+'" data-id="'+id+'" aria-label="'+label+'" title="'+(tip||label)+'"><svg class="inv-act-ico" viewBox="0 0 16 16" aria-hidden="true">'+icon+'</svg><span class="inv-act-txt">'+label+'</span></button>';
    function actionsTable(list,nested){
      const rows=E.ordered(list).reverse().filter(t=>nested||matches((t.symbol||'')+' '+t.note+' '+TYPE_LABEL[t.type]));
      if(!rows.length)return '<p class="inv-none">אין פעולות שמתאימות לחיפוש או לתקופה.</p>';
      // v146: deposits, withdrawals and conversions alone (the cash tab) have no paper, quantity, price, fee or realized gain:
      // those columns are left out; a conversion keeps the price column for its rate.
      const anyTrade=rows.some(t=>t.type==='buy'||t.type==='sell'),anyFx=rows.some(t=>t.type==='fx');
      const col=(on,cell)=>on?cell:'';
      let h='<div class="inv-table-wrap"><table class="inv-table inv-actions'+(anyTrade?'':' is-cash-only')+'"><thead><tr><th>תאריך</th><th>פעולה</th>'+col(!nested&&anyTrade,'<th>נייר</th>')+col(anyTrade,'<th>כמות</th>')+col(anyTrade||anyFx,'<th>'+(anyTrade?'מחיר':'שער')+'</th>')+col(anyTrade,'<th>עמלה</th>')+'<th>השפעה על המזומן</th>'+col(anyTrade,'<th>רווח ממומש</th>')+'<th>הערה</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>';
      for(const t of rows){
        const info=calc.txInfo[t.id]||{},trade=t.type==='buy'||t.type==='sell',cur=trade?E.instrumentOf(pf,t.symbol).currency:null;
        const flows=(info.cash||[]).map(([c,v])=>money(v,c,{signed:true})).join(' ');
        h+='<tr'+(info.ignored?' class="inv-bad" title="לא נכלל בחישוב"':'')+'><td>'+date(t.date)+'</td><td><span class="inv-type inv-type-'+t.type+'">'+TYPE_LABEL[t.type]+'</span></td>'+col(!nested&&anyTrade,'<td>'+(t.symbol?sym(t.symbol):DASH)+'</td>')+
          col(anyTrade,'<td>'+(trade?num(t.qty):DASH)+'</td>')+col(anyTrade||anyFx,'<td>'+(trade?money(E.cents(t.price),cur):t.type==='fx'?(anyTrade?'<small>שער</small> ':'')+num(t.rate,4):DASH)+'</td>')+col(anyTrade,'<td>'+(trade?money(E.cents(t.fee),cur):DASH)+'</td>')+
          '<td>'+(flows||DASH)+'</td>'+col(anyTrade,'<td>'+(info.realized!==undefined?money(info.realized,cur,{signed:true})+(info.realizedIls!==undefined?'<small class="inv-muted"> · ₪ '+money(info.realizedIls,'ILS',{signed:true})+(info.fxEffect?' (מזה דולר '+money(info.fxEffect,'ILS',{signed:true})+')':'')+'</small>':''):DASH)+'</td>')+
          '<td class="inv-note">'+esc(t.note)+'</td><td class="inv-row-tools">'+rowTool('edit',t.id,'עריכה','',ICON_EDIT)+rowTool('dup',t.id,'שכפול','פעולה חדשה עם אותם פרטים, בתאריך היום',ICON_DUP)+rowTool('delete',t.id,'מחיקה','',ICON_DEL)+'</td></tr>';
      }
      return h+'</tbody></table></div>';
    }
    // Net result of each closed trade as a bar, oldest to newest (the Excel "שינוי נטו" column at a glance).
    function tradeBars(){
      const closed=L.trades.filter(t=>t.status==='closed'&&t.currency==='USD').sort((a,b)=>a.endDate<b.endDate?-1:1);
      if(closed.length<2)return '';
      const W=Math.max(320,(q('investBody-log').clientWidth||800)-2),H=120,pad=6,max=Math.max(...closed.map(t=>Math.abs(t.net)))||1;
      const bw=Math.min(28,(W-pad*2)/closed.length*0.7),gap=(W-pad*2)/closed.length,mid=H/2;
      // The bar keeps its true size; an invisible column over the full height of the chart frame is what reacts to the pointer.
      const bars=closed.map((t,i)=>{const hgt=Math.max(1.5,Math.abs(t.net)/max*(mid-10));const x=pad+gap*(i+.5)-bw/2;
        const tip=ChartTip.card(sym(t.symbol)+'<span class="inv-result '+(t.net>0?'is-win':t.net<0?'is-loss':'')+'">'+(t.net>0?'רווח':t.net<0?'הפסד':'ללא שינוי')+'</span>',[
          ['נטו',money(t.net,'USD',{signed:true})],['תשואה',pct(t.returnPct,{signed:true})],['פתיחה',date(t.startDate)],['סגירה',date(t.endDate)],['ימי החזקה',num(t.days)]],'לחיצה מציגה את העסקה בלוג');
        return '<g class="inv-bar-hit inv-tip-target" role="button" tabindex="'+(i?-1:0)+'" aria-label="'+esc(t.symbol)+' '+NF.USD.format(t.net/100)+', הצגה בלוג" data-act="reveal" data-id="'+t.id+'"'+ChartTip.attr(tip)+'>'+
          '<rect class="inv-hit" x="'+(i?pad+gap*i:-40).toFixed(2)+'" y="-80" width="'+(gap+(i?0:pad+40)+(i===closed.length-1?pad+40:0)).toFixed(2)+'" height="'+(H+120)+'"/>'+
          '<rect data-tip-mark x="'+x.toFixed(1)+'" y="'+(t.net>=0?mid-hgt:mid).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+hgt.toFixed(1)+'" rx="2" class="'+(t.net>=0?'inv-bar-pos':'inv-bar-neg')+'"/></g>';}).join('');
      return '<figure class="inv-chart inv-bars"><figcaption>רווח נטו לכל עסקה סגורה ($), מהישנה (משמאל) לחדשה</figcaption><svg viewBox="0 0 '+W+' '+H+'" role="group" aria-label="רווח נטו לפי עסקה" dir="ltr"><line x1="0" x2="'+W+'" y1="'+mid+'" y2="'+mid+'" class="inv-axis"/>'+bars+'</svg></figure>';
    }

    function renderHoldings(){
      const box=q('investBody-holdings'),per=periodOf('holdings'),past=!per.current,c=asOf(per);
      const market=past?PeriodFilter.marketAt(pf,hist,per.to,E):mk,rate=market.fx.USDILS;
      const unreal={USD:0,ILS:0};let unrealKnown=true;
      for(const h of c.holdings){if(h.unrealized===null)unrealKnown=false;else unreal[h.currency]+=h.unrealized;}
      let h='<div class="invest-kpis">'+
        kpi(past?'שווי תיק בסוף התקופה':'שווי תיק',viewIls(c.totalIls),c.totalIls===null?(c.missingPrices.length?'חסר מחיר: '+c.missingPrices.map(s=>'<bdi dir="ltr">'+esc(s)+'</bdi>').join(', '):'חסר שער דולר'):past?'כולל מזומן · '+date(per.to):'כולל מזומן','','total')+
        kpi('מזומן',cashValue(c),cashNote(c))+
        kpi('רווח שטרם מומש',unrealKnown?(CurrencyView.rate()?viewIls(unreal.ILS+unreal.USD*CurrencyView.rate(),true):curStack(unreal)):DASH,unrealKnown?past?'לפי מחירי הסגירה ב־'+date(per.to):'לפי המחירים האחרונים':'חסרים מחירים','','unrealized')+
        (past?kpi('שער דולר (USDILS)',rate?num(rate.rate,4):DASH,rate?'ECB · '+date(rate.asOf):'לא נטען שער לתאריך הזה'):'<div class="invest-kpi"><span>שער דולר (USDILS)</span><strong><input class="inv-inline" type="text" inputmode="decimal" data-act="fx" value="'+(rate?rate.rate:'')+'" placeholder="הזן שער" aria-label="שער דולר"></strong><small>'+(rate?srcLabel(rate,'fx'):'נדרש לשווי בשקלים')+'</small></div>')+
        '</div>';
      const bar=past?pastBar(per,c):priceBar();
      if(!c.holdings.length){box.innerHTML=h+bar+empty(ICON.pie,past?'לא היו אחזקות בסוף התקופה':'אין כרגע אחזקות','אחזקות מחושבות אוטומטית מהקניות והמכירות בלוג.');return;}
      h+=bar;
      if(!past)h+=openRiskHtml(c);   // v137
      const by=[['symbol','נייר'],['sector','סקטור'],['kind','סוג נכס'],['currency','מטבע'],['market','שוק']];
      h+='<div class="inv-toolbar"><span class="inv-muted">פילוח לפי</span><div class="inv-chips" role="group" aria-label="פילוח לפי">'+by.map(([k,l])=>'<button type="button" class="inv-chip" data-act="holdby" data-val="'+k+'" aria-pressed="'+(ui.holdBy===k)+'">'+l+'</button>').join('')+'</div></div>';
      h+='<div class="inv-split">'+donut(c)+'<div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>נייר</th><th>כמות</th><th>עלות ממוצעת</th><th>עלות</th><th>'+(past?'מחיר סגירה':'מחיר נוכחי')+'</th><th>שווי</th><th>רווח / הפסד</th><th>משקל</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>';
      for(const x of c.holdings){
        const ins=E.instrumentOf(pf,x.symbol);
        h+='<tr><td><button type="button" class="inv-link" data-act="instrument" data-symbol="'+esc(x.symbol)+'" title="פרטי הנייר: שם, סקטור, סוג">'+sym(x.symbol)+'</button> <small class="inv-tag">'+E.MARKETS[x.market].label+(ins.sector?' · '+esc(ins.sector):'')+'</small></td><td>'+num(x.qty)+'</td><td>'+money(x.avgCost===null?null:E.cents(x.avgCost),x.currency)+'</td><td>'+viewHolding(x.cost,x.currency)+'</td>'+
          (past?'<td>'+(x.price===null?DASH:money(E.cents(x.price),x.currency)+'<small class="inv-muted inv-src">'+date(x.priceAsOf)+'</small>')+'</td>':'<td><input class="inv-inline" type="text" inputmode="decimal" data-act="price" data-symbol="'+esc(x.symbol)+'" value="'+(x.price??'')+'" placeholder="מחיר" aria-label="מחיר נוכחי של '+esc(x.symbol)+'"><small class="inv-muted inv-src">'+(x.price===null?'חסר':srcLabel(mk.quotes[x.symbol],MarketData.kindOf(x.symbol,x.market)))+'</small></td>')+
          '<td>'+viewHolding(x.value,x.currency)+'</td><td>'+viewHolding(x.unrealized,x.currency,true)+' <small>'+pct(x.unrealizedPct,{signed:true})+'</small></td><td>'+pct(x.weight,{d:1})+'</td>'+
          '<td class="inv-row-tools">'+(past?'':'<button type="button" class="inv-close-btn" data-act="close-pos" data-symbol="'+esc(x.symbol)+'">סגירה</button>')+'</td></tr>';
      }
      h+='</tbody></table></div></div><p class="inv-foot">משקל = שווי הנייר בשקלים מתוך כלל התיק <b>כולל מזומן</b>. עלות כוללת עמלות קנייה (שיטת עלות ממוצעת). ליד כל מחיר מוצגים המקור וזמן המחיר. מחיר שהוקלד ידנית משמש עד שמתקבל מחיר מספק. קריפטו: מחיר ספוט חי מ־Coinbase. דולר: שער הייחוס היומי של הבנק המרכזי האירופי (ECB), שאינו השער היציג של בנק ישראל.</p>';
      box.innerHTML=h;
    }
    // v137: the open risk at the stops (97-open-risk.js): the total in ₪ and as a share of the portfolio, each position's
    // part, and apart, the positions with no stop, which are not counted. A name opens its trade, where the stop is set.
    function openRiskHtml(c){
      const r=OpenRisk.compute(c,pf.settings.fees);
      if(!r.count&&!r.noStop.length&&!r.unknown.length)return '';
      const M=v=>'<bdi class="inv-num">'+CurrencyView.money(v)+'</bdi>';
      const item=(x,inner,why)=>'<button type="button" class="inv-risk-item" data-act="analyze" data-id="'+esc(x.tradeId||'')+'" title="'+esc(why)+'">'+sym(x.symbol)+inner+'</button>';
      const rows=r.rows.map(x=>item(x,'<span>'+(x.below?'מתחת לסטופ':M(x.lossIls))+'</span><small>סטופ '+money(E.cents(x.stop),x.currency)+(x.basis==='cost'?' · לפי עלות':'')+'</small>',
        x.below?'המחיר כבר מתחת לסטופ, ולכן אין הפסד נוסף עד הסטופ. לחיצה פותחת את העסקה.':(x.basis==='cost'?'אין מחיר נוכחי, ולכן ההפסד מחושב ממחיר העלות. ':'')+'מ־'+x.qty+' יחידות עד הסטופ, כולל עמלת מכירה. לחיצה פותחת את העסקה.')).join('');
      const none=r.noStop.map(x=>item(x,x.valueIls!==null?'<small>'+M(x.valueIls)+'</small>':'','אין סטופ בתוכנית העסקה. לחיצה פותחת את העסקה, ושם אפשר להוסיף סטופ.')).join('');
      const unknown=r.unknown.map(x=>item(x,'<small>'+(x.why==='fx'?'חסר שער דולר':'חסר מחיר')+'</small>','יש סטופ, אבל אי אפשר לחשב את ההפסד.')).join('');
      return '<section class="inv-risk" aria-label="סיכון פתוח בסטופ">'+
        '<div class="inv-risk-head"><span>סיכון פתוח בסטופ</span><strong>'+M(r.totalIls)+'</strong><span class="inv-risk-pct">'+(r.pct===null?'אין שווי לתיק':pct(r.pct)+' מהתיק')+'</span><small class="currency-alt">'+CurrencyView.other(r.totalIls)+'</small>'+
        '<small>'+(r.count?(r.count===1?'פוזיציה אחת':r.count+' פוזיציות')+' עם סטופ ·מהמחיר הנוכחי עד הסטופ, כולל עמלת מכירה':'אף פוזיציה פתוחה אינה עם סטופ')+'</small></div>'+
        (rows?'<div class="inv-risk-list">'+rows+'</div>':'')+
        (none?'<div class="inv-risk-list inv-risk-none"><span>בלי סטופ · לא נספרות</span>'+none+'</div>':'')+
        (unknown?'<div class="inv-risk-list inv-risk-none"><span>לא חושבו</span>'+unknown+'</div>':'')+
        '</section>';
    }
    // A past period shows closing prices of its last day; what is missing can be loaded.
    function pastBar(p,c){
      const miss=c.missingPrices,noFx=c.usdIls===null&&(c.holdings.length>0||c.cash.USD!==0);
      return '<div class="inv-pricebar" role="status"><span>מצב התיק בסוף '+(p.custom?date(p.to):esc(p.to.slice(0,4)))+'</span><span class="inv-muted">כמויות ועלויות מהלוג, מחירי סגירה מההיסטוריה ושער ECB מאותו יום</span>'+
        (miss.length||noFx?'<span class="inv-neg">חסר: '+[...miss.map(esc),...(noFx?['שער דולר']:[])].join(', ')+'</span><button type="button" class="invest-btn" data-act="perf-load"'+(hs.running?' disabled':'')+'>'+(hs.running?'טוען…':'טעינת היסטוריה')+'</button>':'')+'</div>';
    }
    const KIND_LABEL={stock:'מניה',etf:'קרן סל (ETF)',crypto:'קריפטו',bond:'אג"ח',fund:'קרן',other:'אחר'};
    function groupKey(by){
      return h=>{const ins=E.instrumentOf(pf,h.symbol);
        if(by==='sector')return ins.sector||'לא מוגדר';
        if(by==='kind')return KIND_LABEL[ins.kind]||(h.market==='CRYPTO'?'קריפטו':'לא מוגדר');
        if(by==='currency')return h.currency==='USD'?'דולר':'שקל';
        if(by==='market')return E.MARKETS[h.market].label;
        return h.symbol;};
    }
    function donut(c){
      let parts,title;
      if(c.totalIls){
        const key=groupKey(ui.holdBy),g=new Map();
        for(const h of c.holdings){const k=key(h);g.set(k,(g.get(k)||0)+h.valueIls);}
        parts=[...g].map(([label,v])=>({label,v})).sort((a,b)=>b.v-a.v);
        const cashIls=c.cashIls;if(cashIls>0)parts.push({label:'מזומן',v:cashIls,cash:true});
        title='חלוקה לפי '+({symbol:'נייר',sector:'סקטור',kind:'סוג נכס',currency:'מטבע',market:'שוק'}[ui.holdBy]||'נייר')+' (שווי ב־'+(CurrencyView.mode()==='USD'?'$':'₪')+', כולל מזומן)';
      }else{
        const usd=c.holdings.filter(h=>h.currency==='USD');if(!usd.length)return '';
        parts=usd.map(h=>({label:h.symbol,v:h.cost}));title='חלוקה לפי עלות ($) · יוצג לפי שווי כשיוזנו מחירים ושער';
      }
      const total=parts.reduce((s,p)=>s+Math.max(0,p.v),0);if(!total)return '';
      let a=-Math.PI/2;const R=62,r=40,cx=70,cy=70;
      const arcs=parts.map((p,i)=>{
        const frac=Math.max(0,p.v)/total,a2=a+frac*Math.PI*2,large=frac>.5?1:0,col=p.cash?'#cfc6b8':PALETTE[i%PALETTE.length];
        const pt=(rad,ang)=>(cx+rad*Math.cos(ang)).toFixed(2)+' '+(cy+rad*Math.sin(ang)).toFixed(2);
        const d=frac>=.9999?'M'+pt(R,0)+' A'+R+' '+R+' 0 1 1 '+pt(R,Math.PI)+' A'+R+' '+R+' 0 1 1 '+pt(R,0)+' M'+pt(r,0)+' A'+r+' '+r+' 0 1 0 '+pt(r,Math.PI)+' A'+r+' '+r+' 0 1 0 '+pt(r,0)+'Z'
          :'M'+pt(R,a)+' A'+R+' '+R+' 0 '+large+' 1 '+pt(R,a2)+' L'+pt(r,a2)+' A'+r+' '+r+' 0 '+large+' 0 '+pt(r,a)+'Z';
        a=a2;return {d,col,label:p.label,frac};
      });
      return '<figure class="inv-chart inv-donut"><figcaption>'+title+'</figcaption><div class="inv-donut-row"><svg viewBox="0 0 140 140" role="img" aria-label="'+title+'">'+arcs.map(x=>'<path d="'+x.d+'" fill="'+x.col+'" fill-rule="evenodd" class="inv-tip-target"'+ChartTip.attr(ChartTip.card(esc(x.label),[['חלק',pct(x.frac*100,{d:1})]]))+'/>').join('')+'</svg>'+
        '<ul class="inv-legend">'+arcs.map(x=>'<li><i style="background:'+x.col+'"></i><bdi dir="ltr">'+esc(x.label)+'</bdi><b>'+(x.frac*100).toFixed(1)+'%</b></li>').join('')+'</ul></div></figure>';
    }

    function renderPerformance(){
      const box=q('investBody-performance'),per=periodOf('performance'),B=PeriodFilter.broker(calc.performance.rows,per),rows=calc.performance.rows;
      if(!ui.perfSource)ui.perfSource=rows.length>=2?'broker':'computed';
      const toggle='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="מקור הביצועים">'+chip('perfSource','broker','לפי רישומי הברוקר')+chip('perfSource','computed','מחושב מהיסטוריית מחירים')+'</div></div>';
      if(ui.perfSource==='computed'){renderComputed(box,toggle,per);return;}
      const last=B.last,twr=per.all?calc.performance.twr:B.twr;
      const form='<form class="inv-snap" data-form="snapshot"><label>שווי החשבון לפי הברוקר<input name="value" type="text" inputmode="decimal" placeholder="₪" required></label><label>תאריך<input name="date" type="date" value="'+E.todayIso()+'" max="'+E.todayIso()+'" required></label><button type="submit" class="invest-btn invest-primary">רישום שווי</button><span class="inv-form-msg" aria-live="polite"></span></form>';
      let h=toggle+'<div class="invest-kpis">'+
        kpi('שווי אחרון',last?viewIls(last.value):DASH,last?'לפי הברוקר · '+date(last.date):per.all?'עדיין לא נרשם':'אין רישום בתקופה')+
        kpi(per.all?'הפקדות נטו':'הפקדות נטו בתקופה',viewIls(per.all?calc.netDeposits.ILS:depositsIn(per,'ILS')),'הפקדות פחות משיכות','','deposits')+
        kpi(per.all?'רווח / הפסד כספי':'רווח / הפסד בתקופה',last?viewIls(B.profit,true):DASH,per.all?'שווי פחות הפקדות נטו':B.base?'מול הרישום מ־'+date(B.base.date)+', בניכוי הפקדות':'שווי פחות הפקדות נטו','','profit')+
        kpi(per.all?'תשואה מצטברת':'תשואה בתקופה',pct(twr,{signed:true}),last&&last.daily!==null?'מהרישום הקודם: '+pct(last.daily,{signed:true}):'שרשור התשואות בין הרישומים, בלי הפקדות','','twr')+
        '</div>'+form;
      if(rows.length<2){box.innerHTML=h+empty(ICON.line,'אין עדיין מספיק נקודות לגרף','רשום את שווי החשבון מהברוקר (כמו בגיליון סה״כ באקסל). מספיקות שתי נקודות כדי לראות קו. ימים שלא נרשמו לא ממולאים ולא מוצגים כאפס.');return;}
      // v102: one time control. The month, 3 months and year that were a second row of chips here are in the period picker.
      const view=B.rows;
      h+=view.length<2?'<p class="inv-none">אין מספיק רישומים '+(per.all?'בטווח הזה':'בתקופה <bdi dir="ltr">'+esc(per.label)+'</bdi>')+'.</p>':equityChart(view);
      h+='<details class="inv-details"><summary>'+(per.all?'כל הרישומים':'הרישומים בתקופה')+' ('+B.rows.length+')</summary><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>תאריך</th><th>שווי</th><th>הפקדה / משיכה</th><th>הפקדות נטו</th><th>רווח / הפסד</th><th>שינוי מהרישום הקודם</th><th></th></tr></thead><tbody>'+
        B.rows.slice().reverse().map(r=>'<tr><td>'+date(r.date)+'</td><td>'+money(r.value,'ILS')+'</td><td>'+(r.flow?money(r.flow,'ILS',{signed:true}):DASH)+'</td><td>'+money(r.netDeposits,'ILS')+'</td><td>'+money(r.profit,'ILS',{signed:true})+'</td><td>'+pct(r.daily,{signed:true})+'</td><td class="inv-row-tools"><button type="button" data-act="del-snap" data-id="'+r.id+'">מחיקה</button></td></tr>').join('')+
        '</tbody></table></div></details><p class="inv-foot">שינוי = (שווי − הפקדות ומשיכות מאז הרישום הקודם) ÷ שווי ברישום הקודם − 1, כמו "תנועה אחוזית" באקסל. ברישום יומי זה השינוי היומי. התשואה המצטברת משרשרת את השינויים, כך שהפקדות לא נספרות כרווח.</p>';
      box.innerHTML=h;
    }
    // Deposits minus withdrawals recorded in a period, per currency.
    const depositsIn=(p,cur)=>pf.transactions.filter(t=>(t.type==='deposit'||t.type==='withdrawal')&&t.currency===cur&&PeriodFilter.has(p,t.date)).reduce((s,t)=>s+(t.type==='deposit'?1:-1)*E.cents(Math.abs(t.amount)),0);
    // Account value vs net deposits (the Excel line chart), with daily % bars underneath.
    function equityChart(rows){
      const W=Math.max(320,(q('investBody-performance').clientWidth||800)-2),H=230,B=64,L=56,R=10,T=12;
      const vals=rows.flatMap(r=>[r.value,r.netDeposits]),nt=niceTicks(Math.min(...vals),Math.max(...vals),3,{k:moneyScale('ILS'),min:1}),min=nt.lo,max=nt.hi,span=max-min||1;   // v156 (C3): round steps
      const t0=Date.parse(rows[0].date),t1=Date.parse(rows[rows.length-1].date),ts=t1-t0||1;
      // Time runs left → right, the usual convention for financial charts (also on Hebrew sites).
      const X=d=>L+(Date.parse(d)-t0)/ts*(W-L-R),Y=v=>T+(1-(v-min)/span)*(H-T-22);
      const path=k=>rows.map((r,i)=>(i?'L':'M')+X(r.date).toFixed(1)+' '+Y(r[k]).toFixed(1)).join(' ');
      const ticks=nt.ticks;
      const dates=rows;   // v154 (B8): axisDates (00-helpers.js) picks the labels
      const dmax=Math.max(.5,...rows.map(r=>Math.abs(r.daily||0)));
      const bw=Math.max(1,Math.min(10,(W-L-R)/rows.length*.7)),bmid=H+B/2;
      const bars=rows.filter(r=>r.daily!==null).map(r=>{const hh=Math.abs(r.daily)/dmax*(B/2-6);return '<rect x="'+(X(r.date)-bw/2).toFixed(1)+'" y="'+(r.daily>=0?bmid-hh:bmid).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(.8,hh).toFixed(1)+'" class="'+(r.daily>=0?'inv-bar-pos':'inv-bar-neg')+'"/>';}).join('');
      return '<figure class="inv-chart inv-equity"><figcaption><span><i class="inv-key inv-key-value"></i>שווי החשבון</span><span><i class="inv-key inv-key-dep"></i>הפקדות נטו</span><span><i class="inv-key inv-key-bar"></i>שינוי מהרישום הקודם %</span></figcaption>'+
        '<svg viewBox="0 0 '+W+' '+(H+B)+'" role="img" aria-label="שווי החשבון מול הפקדות נטו" dir="ltr">'+
        ticks.map(v=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" class="inv-grid"/><text x="'+(L-6)+'" y="'+(Y(v)+3).toFixed(1)+'" class="inv-tick" text-anchor="end">'+compact(v,'ILS')+'</text>').join('')+
        axisDates(dates,r=>X(r.date)).map(({r,a})=>'<text x="'+X(r.date).toFixed(1)+'" y="'+(H-6)+'" class="inv-tick" text-anchor="'+a+'">'+r.date.slice(8,10)+'/'+r.date.slice(5,7)+'/'+r.date.slice(2,4)+'</text>').join('')+
        '<path d="'+path('netDeposits')+'" class="inv-line-dep"/><path d="'+path('value')+'" class="inv-line-value"/>'+
        '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+bmid+'" y2="'+bmid+'" class="inv-axis"/>'+bars+
        dayHits(rows,X,Y,L,W-R,H+B,r=>[['שווי',viewIls(r.value)],['הפקדות נטו',viewIls(r.netDeposits)],r.daily===null?null:['שינוי מהרישום הקודם',pct(r.daily,{signed:true})]])+'</svg></figure>';
    }

    // One transparent column per day, reaching halfway to its neighbours, so a hair-thin bar is still easy to read.
    function dayHits(rows,X,Y,x0,x1,h,cells){
      return rows.map((r,i)=>{const x=X(r.date),a=i?(X(rows[i-1].date)+x)/2:x0,b=i<rows.length-1?(x+X(rows[i+1].date))/2:x1;
        const dot=Number.isFinite(r.value)?'<circle data-tip-mark class="inv-day-dot" cx="'+x.toFixed(1)+'" cy="'+Y(r.value).toFixed(1)+'" r="4"/>':'';
        return '<g class="inv-day inv-tip-target"'+ChartTip.attr(ChartTip.card(date(r.date),cells(r)))+'><rect class="inv-hit" x="'+a.toFixed(2)+'" y="0" width="'+Math.max(.5,b-a).toFixed(2)+'" height="'+h+'"/>'+
          '<line class="inv-day-line" x1="'+x.toFixed(1)+'" x2="'+x.toFixed(1)+'" y1="0" y2="'+h+'"/>'+dot+'</g>';}).join('');
    }

    // Negative dollar cash almost always means currency conversions were not recorded (the Excel has none).
    // Offer one conversion that brings it back to zero; the user checks the date, amount and rate before saving.
    function cashFix(){
      const c=calc;if(!(c.cash.USD<0))return '';
      const need=-c.cash.USD/100,rate=mk.fx.USDILS?.rate||null;
      const first=E.ordered(pf.transactions).find(t=>(t.type==='buy'||t.type==='sell')&&!t.opening&&E.instrumentOf(pf,t.symbol).currency==='USD');
      return '<div class="inv-alert inv-fix" role="note"><div><b>המזומן הדולרי שלילי ('+money(c.cash.USD,'USD')+').</b> כנראה לא נרשמו המרות משקלים לדולרים. אפשר להוסיף המרה אחת שתאזן אותו, ואפשר במקומה לרשום את ההמרות האמיתיות מהברוקר.</div>'+
        '<button type="button" class="invest-btn" data-act="fix-usd" data-usd="'+need.toFixed(2)+'" data-rate="'+(rate||'')+'" data-date="'+(first?.date||E.todayIso())+'">הוספת המרה מאזנת</button></div>';
    }
    // Rate on the date of the first dollar trade (ECB); today's rate only if that day is unavailable.
    async function fixUsd(el){
      const usd=Number(el.dataset.usd),d=el.dataset.date;let rate=Number(el.dataset.rate)||undefined,src='שער היום';
      try{const from=new Date(Date.parse(d+'T00:00:00Z')-7*864e5).toISOString().slice(0,10);
        const h=await MarketData.providers.fxHistory(from,d,fetch.bind(window));const days=Object.keys(h).sort();
        if(days.length){rate=h[days[days.length-1]];src='שער ECB ל־'+days[days.length-1].split('-').reverse().join('/');}}catch(_){}
      openTx('fx',null,{from:'ILS',date:d,rate,amount:rate?(Math.ceil(usd*rate*100)/100).toFixed(2):'',note:'המרה מאזנת: הדולרים שחסרו בתיעוד ('+src+')'});
    }
    function renderCash(){
      const box=q('investBody-cash'),per=periodOf('cash'),past=!per.current,c=asOf(per);
      const moves=pf.transactions.filter(t=>['deposit','withdrawal','fx','dividend','fee'].includes(t.type)&&PeriodFilter.has(per,t.date));
      let h='<div class="invest-kpis">'+
        kpi('מזומן בשקלים',money(c.cash.ILS,'ILS'),past?'בסוף התקופה · '+date(per.to):'אחרי כל הפעולות')+
        kpi('מזומן בדולרים',money(c.cash.USD,'USD'),c.cash.USD<0?'<span class="inv-neg">שלילי: נרשמו קניות בלי המרת מט״ח</span>':past?'בסוף התקופה · '+date(per.to):'אחרי קניות, מכירות והמרות')+
        kpi(per.all?'הפקדות נטו':'הפקדות נטו בתקופה',viewIls(per.all?c.netDeposits.ILS:depositsIn(per,'ILS')),'הפקדות פחות משיכות')+
        (c.openingCapital.ILS||c.openingCapital.USD?kpi('הון פתיחה',['USD','ILS'].filter(k=>c.openingCapital[k]).map(k=>money(c.openingCapital[k],k)).join(' · '),'עלות אחזקות מלפני תחילת התיעוד'+(c.openingIlsMissing?' · <span class="inv-neg">חסר שער דולר בחלק מהן</span>':'')):'')+
        '</div>'+(past?'':cashFix())+'<div class="inv-quick">'+
        '<button type="button" class="invest-btn" data-act="add" data-type="deposit">+ הפקדה</button><button type="button" class="invest-btn" data-act="add" data-type="withdrawal">+ משיכה</button><button type="button" class="invest-btn" data-act="add" data-type="fx">+ המרת מט״ח</button></div>';
      h+=moves.length?actionsTable(moves,false):!per.all?'<p class="inv-none">אין תנועות כספיות בתקופה <bdi dir="ltr">'+esc(per.label)+'</bdi>.</p>':empty(ICON.cash,'אין עדיין תנועות','רשום הפקדות ומשיכות מהבנק, והמרות משקלים לדולרים. קניות ומכירות כבר משנות את המזומן לבד, אין צורך לרשום אותן כאן.');
      box.innerHTML=h;
    }

