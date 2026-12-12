    // ---------- transaction dialog ----------
    document.body.insertAdjacentHTML('beforeend',
      '<datalist id="invSymbols"></datalist>'+
      '<div class="tool-overlay inv-overlay" id="invTxOverlay" hidden><section class="tool-dialog inv-dialog" role="dialog" aria-modal="true" aria-labelledby="invTxTitle">'+
      '<header class="tool-head"><div><h2 id="invTxTitle">פעולה חדשה</h2><p>הסכום, העמלה וההשפעה על המזומן מחושבים אוטומטית.</p></div><button type="button" class="tool-close" data-inv-close aria-label="סגירה">×</button></header>'+
      '<form class="tool-content inv-form" id="invTxForm" novalidate><div class="inv-seg" role="radiogroup" aria-label="סוג פעולה">'+
      ['buy','sell','close','deposit','withdrawal','fx'].map(t=>'<button type="button" role="radio" data-type="'+t+'" aria-checked="false"'+(t==='close'?' class="inv-seg-close"':'')+'>'+(t==='close'?'סגירת פוזיציה':TYPE_LABEL[t])+'</button>').join('')+
      '</div><div class="inv-grid" id="invTxFields"></div><div class="inv-preview" id="invTxPreview" aria-live="polite"></div>'+
      '<div class="inv-form-actions"><button type="submit" class="tool-primary">שמירה</button><button type="submit" class="inv-ghost" data-again title="שומר ופותח טופס חדש עם אותו סוג, תאריך ושוק">שמירה והוספת עוד</button><button type="button" class="inv-ghost" data-inv-close>ביטול</button><button type="button" class="inv-danger" id="invTxDelete" hidden>מחיקה</button></div></form></section></div>'+
      '<div class="tool-overlay inv-overlay" id="invSetOverlay" hidden><section class="tool-dialog inv-dialog" role="dialog" aria-modal="true" aria-labelledby="invSetTitle">'+
      '<header class="tool-head"><div><h2 id="invSetTitle">עמלות ברירת מחדל</h2><p>ממולאות אוטומטית בכל פעולה חדשה, ואפשר לשנות בכל פעולה. שינוי כאן לא משנה פעולות קיימות.</p></div><button type="button" class="tool-close" data-inv-close aria-label="סגירה">×</button></header>'+
      '<form class="tool-content inv-form" id="invSetForm"><div class="inv-grid"></div><div class="inv-form-actions"><button type="submit" class="tool-primary">שמירה</button><button type="button" class="inv-ghost" data-inv-close>ביטול</button></div></form></section></div>'+
      '<div class="inv-toast" id="invToast" role="status" hidden><span></span><button type="button">ביטול</button></div>');
    const overlay=q('invTxOverlay'),form=q('invTxForm');
    let draft=null,editing=null,feeTouched=false,opener=null;
    const field=(name,label,input,hint)=>'<label class="inv-field'+(name==='note'?' inv-wide':'')+'" data-field="'+name+'"><span>'+label+'</span>'+input+'<em class="inv-err" data-err="'+name+'"></em>'+(hint?'<small>'+hint+'</small>':'')+'</label>';
    const inp=(name,val,attrs)=>'<input name="'+name+'" value="'+esc(val??'')+'" '+(attrs||'type="text" inputmode="decimal"')+'>';
    function marketFor(symbol){
      const s=E.cleanSymbol(symbol);
      if(pf.instruments[s])return pf.instruments[s].market;
      return /^(BTC|ETH|SOL|XRP|ADA|DOGE)(USD|USDT)?$/.test(s)?'CRYPTO':'US';
    }
    // Symbols already in the log, newest activity first, for the symbol dropdown.
    function knownSymbols(){
      const info=new Map();
      for(const t of E.ordered(pf.transactions)){if(!t.symbol)continue;const x=info.get(t.symbol)||{symbol:t.symbol,count:0,last:''};x.count++;x.last=t.date;info.set(t.symbol,x);}
      for(const s of Object.keys(pf.instruments))if(!info.has(s))info.set(s,{symbol:s,count:0,last:''});
      const held=Object.fromEntries((calc?.holdings||[]).map(h=>[h.symbol,h.qty]));
      return [...info.values()].map(x=>({...x,name:pf.instruments[x.symbol]?.name||'',held:held[x.symbol]||0})).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:a.symbol.localeCompare(b.symbol));
    }
    const ac={open:false,idx:0,items:[]};
    function acItems(){
      const term=E.cleanSymbol(draft.symbol||''),low=String(draft.symbol||'').trim().toLowerCase();
      let list=knownSymbols();
      if(draft.type==='sell')list=list.filter(x=>x.held>0||x.symbol===term);
      if(term){
        const starts=list.filter(x=>x.symbol.startsWith(term)),has=list.filter(x=>!x.symbol.startsWith(term)&&(x.symbol.includes(term)||(low&&x.name.toLowerCase().includes(low))));
        list=[...starts,...has];
        if(list.length===1&&list[0].symbol===term)return [];
      }
      return list.slice(0,8);
    }
    function renderAc(){
      const box=form.querySelector('.inv-ac'),input=form.querySelector('[name="symbol"]');if(!box||!input)return;
      ac.items=ac.open?acItems():[];
      if(ac.idx>=ac.items.length)ac.idx=0;
      input.setAttribute('aria-expanded',String(!!ac.items.length));
      if(!ac.items.length){box.hidden=true;box.innerHTML='';input.removeAttribute('aria-activedescendant');return;}
      box.hidden=false;
      box.innerHTML=ac.items.map((x,i)=>'<li role="option" id="invAc'+i+'" data-ac="'+esc(x.symbol)+'" aria-selected="'+(i===ac.idx)+'">'+sym(x.symbol)+
        '<span class="inv-ac-name">'+esc(x.name||E.MARKETS[E.instrumentOf(pf,x.symbol).market].label)+'</span>'+
        '<small>'+(x.held?'מוחזקות '+Number(x.held).toLocaleString('en-US',{maximumFractionDigits:8}):x.count?x.count+' פעולות':'')+(x.last?' · '+x.last.slice(8,10)+'/'+x.last.slice(5,7)+'/'+x.last.slice(2,4):'')+'</small></li>').join('');
      input.setAttribute('aria-activedescendant','invAc'+ac.idx);
    }
    function chooseSymbol(symbol){
      draft.symbol=symbol;const m=marketFor(symbol);draft.market=m;
      if(!feeTouched&&!editing)draft.fee=pf.settings.fees[m];
      if(draft.type==='close'||draft.type==='sell'){const held=E.heldOn(pf,E.cleanSymbol(symbol),draft.date||E.todayIso(),editing);if(draft.type==='close'&&held>0)draft.qty=held;
        const lq=mk.quotes[E.cleanSymbol(symbol)];if(draft.type==='close'&&lq&&!draft.price)draft.price=lq.price;}
      ac.open=false;renderFields();form.querySelector('[name="qty"]')?.focus();
    }
    // "Close position" tab: pick an open holding; it becomes a sale of all (or part) of it.
    function closePicker(){
      const list=calc?.holdings||[];
      if(!list.length)return '<div class="inv-wide inv-none">אין כרגע פוזיציות פתוחות לסגירה.</div>';
      const cur=E.cleanSymbol(draft.symbol||'');
      return '<div class="inv-wide inv-close-pick" role="radiogroup" aria-label="פוזיציה לסגירה">'+list.map(h=>
        '<button type="button" role="radio" class="inv-pos-card" data-pick="'+esc(h.symbol)+'" aria-checked="'+(h.symbol===cur)+'">'+sym(h.symbol)+
        '<span>'+num(h.qty)+' יח׳ · עלות '+money(h.avgCost===null?null:E.cents(h.avgCost),h.currency)+'</span>'+
        (h.unrealized!==null?'<span>'+money(h.unrealized,h.currency,{signed:true})+' '+pct(h.unrealizedPct,{signed:true,d:1})+'</span>':'<span class="inv-muted">אין מחיר עדכני</span>')+'</button>').join('')+'</div>';
    }
    function renderFields(){
      const t=draft.type,closing=t==='close',trade=t==='buy'||t==='sell'||closing;
      form.querySelectorAll('[data-type]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.type===t)));
      const yest=new Date(Date.now()-864e5),yIso=yest.getFullYear()+'-'+String(yest.getMonth()+1).padStart(2,'0')+'-'+String(yest.getDate()).padStart(2,'0');
      const dateField=field('date','תאריך',inp('date',draft.date,'type="date" max="'+E.todayIso()+'"'),'<button type="button" class="inv-mini" tabindex="-1" data-date-set="'+E.todayIso()+'">היום</button> <button type="button" class="inv-mini" tabindex="-1" data-date-set="'+yIso+'">אתמול</button>');
      let h='';
      if(trade){
        const market=draft.market||marketFor(draft.symbol),cur=E.MARKETS[market].currency,c=CUR_LABEL[cur];
        const held=draft.symbol?E.heldOn(pf,E.cleanSymbol(draft.symbol),draft.date||E.todayIso(),editing):null;
        if(closing)h+=closePicker();
        if(closing&&!draft.symbol){q('invTxFields').innerHTML=h;preview();return;}
        if(!closing)h+='<div class="inv-field inv-ac-field" data-field="symbol"><label for="invSym"><span>נייר</span></label>'+
          '<input id="invSym" name="symbol" value="'+esc(draft.symbol??'')+'" type="text" autocomplete="off" dir="ltr" placeholder="AAPL" autocapitalize="characters" role="combobox" aria-autocomplete="list" aria-controls="invAcList" aria-expanded="false">'+
          '<ul class="inv-ac" id="invAcList" role="listbox" aria-label="ניירות מהלוג" hidden></ul><em class="inv-err" data-err="symbol"></em>'+
          (t==='sell'&&draft.symbol?'<small>מוחזקות בתאריך: '+held+'</small>':'<small>הקלדה מציגה ניירות שכבר מופיעים בלוג</small>')+'</div>';
        const marketField=field('market','שוק','<select name="market"'+(t==='sell'||closing||pf.instruments[E.cleanSymbol(draft.symbol)]?' disabled':'')+'>'+Object.entries(E.MARKETS).map(([k,m])=>'<option value="'+k+'"'+(k===market?' selected':'')+'>'+m.label+' ('+CUR_LABEL[m.currency]+')</option>').join('')+'</select>');
        const lastQ=draft.symbol?mk.quotes[E.cleanSymbol(draft.symbol)]:null;
        h+=field('qty',closing?'כמות לסגירה':'כמות',inp('qty',draft.qty),(t==='sell'||closing)&&held>0?'<button type="button" class="inv-mini" tabindex="-1" data-fill-qty="'+held+'">כל הכמות ('+held+')</button>'+
          (closing?' <button type="button" class="inv-mini" tabindex="-1" data-fill-qty="'+(Math.round(held/2*1e8)/1e8)+'">חצי</button>':''):'');
        h+=field('price','מחיר ליחידה ('+c+')',inp('price',draft.price),lastQ?'<button type="button" class="inv-mini" tabindex="-1" data-fill-price="'+lastQ.price+'">מחיר אחרון: '+lastQ.price+'</button>':'');
        h+=field('fee','עמלה ('+c+')',inp('fee',draft.fee),'ברירת מחדל ל'+E.MARKETS[market].label+': '+pf.settings.fees[market]+' '+c);
        h+=dateField;   // after the numbers: symbol → quantity → price → fee, then the date (defaults to today)
        if(cur==='USD')h+=field('fxRate','שער דולר ביום העסקה'+(draft.fxSource==='ecb'?' (ECB)':''),inp('fxRate',draft.fxRate)+'<button type="button" class="inv-mini" data-fx-fill>שער ECB לתאריך</button>',draft.opening?'מומלץ באחזקת פתיחה בדולרים: כך העלות נכנסת להון הפתיחה בשקלים.':'לא חובה. מאפשר לחשב רווח בשקלים ולהפריד את השפעת הדולר.');
        // v081: a buy sent from the position calculator carries its stop and target; the engine keeps a plan on a trade's first buy.
        if(t==='buy'&&!editing&&draft.tradePlan){
          const pl=draft.tradePlan,sy=E.cleanSymbol(draft.symbol),open=sy&&E.heldOn(pf,sy,draft.date||E.todayIso(),null)>0;
          h+='<div class="inv-wide inv-plan-note"><span><b>תוכנית מהמחשבון:</b> סטופ <bdi dir="ltr">'+c+esc(String(pl.stop??DASH))+'</bdi> · יעד <bdi dir="ltr">'+c+esc(String(pl.target??DASH))+'</bdi>. '+
            (open?'יש כבר עסקה פתוחה ב־'+esc(sy)+', והתוכנית נשמרת רק בקנייה הראשונה של עסקה.':'נשמרת עם הקנייה ומופיעה בניתוח העסקה.')+'</span>'+
            '<button type="button" class="inv-mini" tabindex="-1" data-drop-plan>בלי תוכנית</button></div>';
        }
        if(t==='buy')h+='<label class="inv-check inv-wide"><input type="checkbox" name="opening"'+(draft.opening?' checked':'')+'><span><b>אחזקה מלפני תחילת התיעוד</b> · לא יורדת מהמזומן, והעלות שלה נספרת כהון שהבאת (לא כרווח)</span></label>';
        h+=marketField;
      }else if(t==='fx'){
        h+=dateField;
        h+=field('from','כיוון','<select name="from"><option value="ILS"'+(draft.from!=='USD'?' selected':'')+'>משקלים לדולרים</option><option value="USD"'+(draft.from==='USD'?' selected':'')+'>מדולרים לשקלים</option></select>');
        h+=field('amount','סכום ('+(draft.from==='USD'?'$':'₪')+')',inp('amount',draft.amount));
        h+=field('rate','שער (₪ לדולר)',inp('rate',draft.rate));
      }else{
        h+=dateField;
        h+=field('amount','סכום',inp('amount',draft.amount));
        h+=field('currency','מטבע','<select name="currency"><option value="ILS"'+(draft.currency!=='USD'?' selected':'')+'>₪ שקל</option><option value="USD"'+(draft.currency==='USD'?' selected':'')+'>$ דולר</option></select>');
      }
      h+=field('note',t==='buy'?'הערה / סיבת הכניסה':t==='sell'||closing?'הערה / סיבת היציאה':'הערה','<textarea name="note" rows="2" maxlength="2000">'+esc(draft.note)+'</textarea>');
      q('invTxFields').innerHTML=h;
      renderAc();
      preview();
    }
    function buildTx(){
      const t=draft.type==='close'?'sell':draft.type,tx={id:editing||E.uid(),type:t,date:draft.date,note:String(draft.note||'').trim()};
      if(t==='buy'||t==='sell'){
        tx.symbol=E.cleanSymbol(draft.symbol);tx.qty=parseNum(draft.qty);tx.price=parseNum(draft.price);tx.fee=parseNum(draft.fee)??0;
        const fx=parseNum(draft.fxRate);if(fx!==undefined){tx.fxRate=fx;if(draft.fxSource==='ecb')tx.fxSource='ecb';}
        const old=editing&&pf.transactions.find(x=>x.id===editing);if(old?.tradePlan)tx.tradePlan=old.tradePlan;
        else if(!editing&&t==='buy'&&draft.tradePlan){const plan=E.normalizePlan(draft.tradePlan);if(plan)tx.tradePlan=plan;} // v081: from the position calculator
        if(t==='buy'&&draft.opening)tx.opening=true;
      }else if(t==='fx'){tx.from=draft.from==='USD'?'USD':'ILS';tx.amount=parseNum(draft.amount);tx.rate=parseNum(draft.rate);}
      else{tx.currency=draft.currency==='USD'?'USD':'ILS';tx.amount=parseNum(draft.amount);}
      return tx;
    }
    function candidateState(tx){
      const instruments={...pf.instruments};
      if(tx.symbol&&!instruments[tx.symbol]){const m=draft.market||marketFor(tx.symbol);instruments[tx.symbol]={symbol:tx.symbol,market:m,currency:E.MARKETS[m].currency,name:'',sector:'',kind:''};}
      const list=editing?pf.transactions.map(x=>x.id===editing?tx:x):[...pf.transactions,tx];
      return {...pf,instruments,transactions:list};
    }
    function preview(){
      const tx=buildTx(),box=q('invTxPreview');
      const ok=(tx.type==='buy'||tx.type==='sell')?tx.qty>0&&tx.price>0&&tx.symbol:tx.amount>0&&(tx.type!=='fx'||tx.rate>0);
      if(!ok){box.innerHTML='';return;}
      const st=candidateState(tx),r=E.compute(st,mk),info=r.txInfo[tx.id]||{};
      const flows=(info.cash||[]).map(([c,v])=>money(v,c,{signed:true})).join(' ו־');
      let h='<span>השפעה על המזומן: '+(tx.opening?'אין (אחזקת פתיחה)':flows||DASH)+'</span>';
      if(tx.type==='sell'&&info.realized!==undefined)h+='<span>רווח ממומש (עלות ממוצעת): '+money(info.realized,E.instrumentOf(st,tx.symbol).currency,{signed:true})+'</span>';
      if(tx.type==='sell'){const tr=r.trades.find(x=>x.id===info.tradeId);if(tr&&tr.status==='closed'&&tr.endDate===tx.date)h+='<span>העסקה נסגרת: נטו '+money(tr.net,tr.currency,{signed:true})+' ב־'+tr.days+' ימים</span>';}
      box.innerHTML=h;
    }
    function openTx(type,id,prefill){
      opener=document.activeElement;editing=id||null;feeTouched=!!id;
      const t=id&&pf.transactions.find(x=>x.id===id);
      if(t){draft={...t,market:t.symbol?E.instrumentOf(pf,t.symbol).market:undefined,qty:t.qty,price:t.price,fee:t.fee,fxRate:t.fxRate,amount:t.amount,rate:t.rate};}
      else{draft={type:type||'buy',date:E.todayIso(),note:'',currency:'ILS',from:'ILS'};draft.market='US';draft.fee=pf.settings.fees.US;if(prefill){Object.assign(draft,prefill);if(prefill.market&&prefill.fee===undefined)draft.fee=pf.settings.fees[prefill.market]??draft.fee;if(prefill.fromCalc)feeTouched=true;}
        if(draft.type==='close'&&draft.symbol)fillClose(draft.symbol);}
      q('invTxTitle').textContent=t?'עריכת '+TYPE_LABEL[t.type]:'פעולה חדשה';
      q('invTxDelete').hidden=!t;
      form.querySelector('[data-again]').hidden=!!t;
      form.querySelectorAll('.inv-seg button').forEach(b=>b.disabled=!!t&&((t.type==='buy'||t.type==='sell')!==(b.dataset.type==='buy'||b.dataset.type==='sell')));
      renderFields();overlay.hidden=false;document.body.classList.add('schedule-open');
      // Focus at once: fast typists start typing as soon as the form appears.
      ac.open=false;
      form.querySelector(t?'[name="qty"],[name="amount"]':draft.type==='close'?(draft.symbol?'[name="price"]':'.inv-pos-card'):'[name="symbol"],[name="amount"]')?.focus();
    }
    function fillClose(symbol){
      const s=E.cleanSymbol(symbol),m=marketFor(s);draft.symbol=s;draft.market=m;
      if(!feeTouched)draft.fee=pf.settings.fees[m];
      draft.qty=E.heldOn(pf,s,draft.date||E.todayIso(),editing)||'';
      const lq=mk.quotes[s];draft.price=lq?lq.price:'';
    }
    function closeOverlays(){overlay.hidden=true;q('invSetOverlay').hidden=true;document.body.classList.remove('schedule-open');opener?.focus?.();}
    form.addEventListener('mousedown',e=>{if(e.target.closest('[data-ac]'))e.preventDefault();});
    form.addEventListener('click',async e=>{
      const opt=e.target.closest('[data-ac]');if(opt){chooseSymbol(opt.dataset.ac);return;}
      if(e.target.closest('[data-drop-plan]')){delete draft.tradePlan;renderFields();form.querySelector('[name="symbol"]')?.focus();return;}
      const pick=e.target.closest('[data-pick]');if(pick){fillClose(pick.dataset.pick);renderFields();form.querySelector('[name="price"]')?.focus();return;}
      const quick=e.target.closest('[data-date-set],[data-fill-qty],[data-fill-price]');
      if(quick){if(quick.dataset.dateSet)draft.date=quick.dataset.dateSet;if(quick.dataset.fillQty)draft.qty=quick.dataset.fillQty;if(quick.dataset.fillPrice)draft.price=quick.dataset.fillPrice;renderFields();
        form.querySelector(quick.dataset.fillQty?'[name="price"]':quick.dataset.fillPrice?'[name="fee"]':'[name="symbol"],[name="amount"]')?.focus();return;}
      if(e.target.closest('[data-fx-fill]')){const btn=e.target.closest('[data-fx-fill]');btn.disabled=true;
        try{const r=await ecbRates([draft.date]);if(r[draft.date]){draft.fxRate=r[draft.date];draft.fxSource='ecb';renderFields();}else{btn.textContent='אין שער לתאריך';}}catch(_){btn.textContent='הטעינה נכשלה';}return;}
      const b=e.target.closest('.inv-seg [data-type]');if(!b||b.disabled)return;
      const isTrade=x=>x==='buy'||x==='sell'||x==='close';
      const prevTrade=isTrade(draft.type);draft.type=b.dataset.type;
      if(!editing&&isTrade(draft.type)&&!prevTrade){draft.market=marketFor(draft.symbol);if(!feeTouched)draft.fee=pf.settings.fees[draft.market];}
      if(draft.type==='close'){const held=draft.symbol&&calc.holdings.some(h=>h.symbol===E.cleanSymbol(draft.symbol));if(held)fillClose(draft.symbol);else draft.symbol='';}
      renderFields();
      if(draft.type==='close')form.querySelector(draft.symbol?'[name="price"]':'.inv-pos-card')?.focus();
    });
    form.addEventListener('input',e=>{
      const n=e.target.name;if(!n)return;
      draft[n]=e.target.type==='checkbox'?e.target.checked:e.target.value;
      if(n==='fee')feeTouched=true;
      if(n==='fxRate')delete draft.fxSource;
      if(n==='opening'){renderFields();return;}
      if(n==='symbol'||n==='market'){
        if(n==='symbol'){draft.symbol=e.target.value.toUpperCase();ac.open=true;ac.idx=0;}
        // v081: a market chosen in the position calculator stays until the symbol is one the log already knows.
        const m=n==='market'?e.target.value:draft.fromCalc&&!pf.instruments[E.cleanSymbol(draft.symbol)]?draft.market:marketFor(draft.symbol);draft.market=m;
        if(!feeTouched&&!editing)draft.fee=pf.settings.fees[m];
        const pos=e.target.selectionStart;renderFields();const el=form.querySelector('[name="'+n+'"]');el?.focus();if(n==='symbol')try{el.setSelectionRange(pos,pos);}catch(_){}
        return;
      }
      if(n==='date'||n==='from'||n==='currency'){renderFields();form.querySelector('[name="'+n+'"]')?.focus();return;}
      form.querySelector('[data-err="'+n+'"]').textContent='';
      preview();
    });
    form.addEventListener('focusin',e=>{if(e.target.name==='symbol'&&!ac.open){ac.open=true;ac.idx=0;renderAc();}});
    form.addEventListener('focusout',e=>{if(e.target.name==='symbol')setTimeout(()=>{if(document.activeElement?.name!=='symbol'){ac.open=false;renderAc();}},120);});
    form.addEventListener('keydown',e=>{
      if(e.target.name!=='symbol'||!ac.items.length)return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ac.idx=(ac.idx+(e.key==='ArrowDown'?1:-1)+ac.items.length)%ac.items.length;renderAc();}
      else if(e.key==='Enter'){e.preventDefault();chooseSymbol(ac.items[ac.idx].symbol);}
      else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ac.open=false;renderAc();}
    },true);
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(draft.type==='close'&&!draft.symbol){q('invTxPreview').textContent='בחר פוזיציה לסגירה';return;}
      const tx=buildTx(),st=candidateState(tx);
      const errors=E.validate(st,tx,mk);
      if(!Object.keys(errors).length){
        const issue=E.compute(st,mk).issues.find(i=>!calc.issues.some(o=>o.txId===i.txId));
        if(issue)errors[(tx.type==='buy'||tx.type==='sell')?'qty':'date']='השינוי יוצר מכירה ללא אחזקה: '+issue.message;
      }
      form.querySelectorAll('[data-err]').forEach(x=>x.textContent=errors[x.dataset.err]||'');
      if(Object.keys(errors).length){form.querySelector('[data-field="'+Object.keys(errors)[0]+'"] input,[data-field="'+Object.keys(errors)[0]+'"] select')?.focus();return;}
      const again=!editing&&e.submitter&&e.submitter.hasAttribute('data-again');
      const keep={date:tx.date,market:draft.market,currency:draft.currency,from:draft.from},againType=draft.type==='close'?'close':tx.type;
      pf=E.normalize(st);persist();
      if(again){refresh();openTx(againType,null,againType==='close'?{date:keep.date}:keep);toast(TYPE_LABEL[tx.type]+(tx.symbol?' '+tx.symbol:'')+' נשמרה · אפשר להזין את הבאה');return;}
      closeOverlays();refresh();
      if(tx.type==='buy'||tx.type==='sell'){const tr=calc.txInfo[tx.id]?.tradeId;if(tr)ui.open.add(tr);renderLog();}
      toast(editing?'הפעולה עודכנה':'הפעולה נשמרה');
    });
    q('invTxDelete').addEventListener('click',()=>{const id=editing;closeOverlays();removeTx(id);});
    document.querySelectorAll('[data-inv-close]').forEach(b=>b.addEventListener('click',closeOverlays));
    ['invTxOverlay','invSetOverlay'].forEach(id=>q(id).addEventListener('pointerdown',e=>{if(e.target===q(id))closeOverlays();}));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!overlay.hidden||!q('invSetOverlay').hidden)){e.preventDefault();closeOverlays();}});

    // Deleting keeps a one-step undo; nothing is lost silently.
    function removeTx(id){
      const idx=pf.transactions.findIndex(t=>t.id===id);if(idx<0)return;
      const removed=pf.transactions[idx],next={...pf,transactions:pf.transactions.filter(t=>t.id!==id)};
      const broken=E.compute(next,mk).issues.filter(i=>!calc.issues.some(o=>o.txId===i.txId));
      if(broken.length&&!confirm('מחיקת הפעולה תשאיר מכירה בלי אחזקה ('+broken[0].message+'). למחוק בכל זאת?'))return;
      pf=next;persist();refresh();
      toast(TYPE_LABEL[removed.type]+(removed.symbol?' '+removed.symbol:'')+' נמחקה',()=>{pf={...pf,transactions:[...pf.transactions.slice(0,idx),removed,...pf.transactions.slice(idx)]};persist();refresh();toast('המחיקה בוטלה');});
    }
    let toastTimer=null;
    function toast(text,undo){
      // An "undo" in the message is the same step as the button, while it is still the last one.
      if(undo){const top=undos.peek(),own=undo;undo=()=>{if(top!==undefined&&undos.peek()===top)undoLast();else own();};}
      const t=q('invToast');t.querySelector('span').textContent=text;const b=t.querySelector('button');
      b.hidden=!undo;b.onclick=()=>{t.hidden=true;undo&&undo();};t.hidden=false;
      clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},undo?7000:2600);
    }

    function undoLast(){
      if(!undos.back(prev=>{pf=prev;persist();}))return;
      refresh();toast('הפעולה האחרונה בוטלה');
    }
    undos.onChange(n=>{const b=q('invUndo');if(b)b.disabled=!n;});
    window.addEventListener('anav:undo',e=>{if(e.detail?.area==='invest')undoLast();});

    // ---------- settings ----------
    function openSettings(){
      opener=document.activeElement;
      const f=q('invSetForm');
      f.querySelector('.inv-grid').innerHTML=Object.entries(E.MARKETS).map(([k,m])=>field(k,'עמלה לפעולה ב'+m.label+' ('+CUR_LABEL[m.currency]+')',inp(k,pf.settings.fees[k]))).join('');
      q('invSetOverlay').hidden=false;document.body.classList.add('schedule-open');f.querySelector('input')?.focus();
    }
    q('invSetForm').addEventListener('submit',e=>{
      e.preventDefault();const f=e.currentTarget,fees={...pf.settings.fees};let bad=false;
      for(const k of Object.keys(E.MARKETS)){const v=parseNum(f.querySelector('[name="'+k+'"]').value);const err=f.querySelector('[data-err="'+k+'"]');
        if(!(v>=0)){err.textContent='0 או יותר';bad=true;}else{err.textContent='';fees[k]=v;}}
      if(bad)return;
      pf={...pf,settings:{...pf.settings,fees}};persist();closeOverlays();refresh();toast('ברירות המחדל עודכנו. פעולות קיימות לא השתנו.');
    });

    // ---------- formula cards ("?") ----------
    InvestFormula=(key,{FX,fxEq,fxNum})=>{
      if(!calc)return null;
      const perL=periodOf('log'),S=PeriodFilter.slice(calc,pf,perL,E),s=S.summary,u=s.byCurrency.USD,i=s.byCurrency.ILS,X=FX.o('×'),M=FX.o('−'),P=FX.o('+'),PCT=X+FX.n('100%');
      const spec={title:'',lines:[],legend:[],note:''},L=(...r)=>spec.lines.push(...r),D=(t,v,h='')=>spec.legend.push([t,v,h]);
      const both=(a,b)=>[a?money(a,'USD',{signed:true}):'',b?money(b,'ILS',{signed:true}):''].filter(Boolean).join(' · ')||money(0,'USD');
      const closed=S.trades.filter(t=>t.status==='closed'),H=asOf(periodOf('holdings')),perP=periodOf('performance'),B=PeriodFilter.broker(calc.performance.rows,perP);
      const inLog=p=>{if(!p.all)D('תקופה',fxNum(esc(p.label)));};
      if(['net','winRate','legWinRate','legs','fees','avgDays'].includes(key))inLog(perL);else if(['deposits','profit','twr'].includes(key))inLog(perP);else inLog(periodOf('holdings'));
      if(key==='net'){
        spec.title='רווח נטו בעסקאות סגורות';
        L(fxEq('נטו לעסקה',FX.sum(FX.v('תמורת מכירות'),'כל המכירות')+M+FX.sum(FX.v('עלות קניות'),'כל הקניות')),
          fxEq('סה״כ',FX.sum(FX.v('נטו לעסקה'),'עסקאות סגורות')));
        D('עסקאות סגורות',fxNum(String(s.closed)));D('תמורת מכירות',both(u.sellVolume,i.sellVolume),'כולל פתוחות');D('סה״כ נטו',both(u.net,i.net));
        spec.note='תמורת מכירה = כמות × מחיר פחות עמלת המכירה. עלות קנייה = כמות × מחיר ועוד עמלת הקנייה. עסקאות פתוחות לא נכללות. כל מטבע מחושב בנפרד.';
      }else if(key==='winRate'){
        spec.title='אחוז הצלחה (עסקאות שלמות)';
        L(fxEq('אחוז הצלחה',FX.frac(FX.v('עסקאות סגורות ברווח'),FX.v('עסקאות סגורות'))+PCT));
        D('עסקאות סגורות ברווח',fxNum(String(u.wins+i.wins)));D('עסקאות סגורות',fxNum(String(s.closed)));
        spec.note='עסקה היא מהקנייה הראשונה ועד שהכמות חוזרת לאפס, גם אם היו בה כמה קניות ומכירות. היא "ברווח" כשהנטו שלה, אחרי עמלות, גדול מאפס.';
      }else if(key==='legWinRate'||key==='legs'){
        spec.title=key==='legs'?'תוצאה של כל חלק':'הצלחה לפי חלקים';
        L(fxEq('תוצאת חלק',FX.v('תמורת המכירה')+M+FX.v('כמות שנמכרה')+X+FX.v('עלות ממוצעת')));
        if(key==='legWinRate')L(fxEq('הצלחה לפי חלקים',FX.frac(FX.v('מכירות ברווח'),FX.v('כל המכירות'))+PCT));
        D('מכירות ברווח',fxNum(String(s.legWins)));D('מכירות בהפסד',fxNum(String(s.legLosses)));D('כל המכירות',fxNum(String(s.legs)));if(s.multiLegTrades)D('עסקאות בכמה חלקים',fxNum(String(s.multiLegTrades)));
        spec.note='כל מכירה היא חלק של העסקה (סווינג). העלות הממוצעת כוללת את עמלות הקנייה, והתמורה היא אחרי עמלת המכירה, כך שסכום החלקים שווה לרווח הממומש של העסקה.';
      }else if(key==='fees'){
        spec.title='עמלות ששולמו';
        L(fxEq('עמלות',FX.sum(FX.v('עמלה'),'כל הקניות והמכירות')));
        D('בדולרים',money(u.fees,'USD'));D('בשקלים',money(i.fees,'ILS'));
        spec.note='כולל עסקאות פתוחות. העמלות כבר מנוכות מהנטו של כל עסקה.';
      }else if(key==='avgDays'){
        spec.title='ממוצע ימי החזקה';
        L(fxEq('ממוצע',FX.frac(FX.sum(FX.v('ימים מפתיחה לסגירה'),'עסקאות סגורות'),FX.v('עסקאות סגורות'))));
        D('סכום הימים',fxNum(String(closed.reduce((a,t)=>a+t.days,0))));D('עסקאות סגורות',fxNum(String(s.closed)));
        spec.note='ימים קלנדריים, מהקנייה הראשונה ועד המכירה שסגרה את העסקה.';
      }else if(key==='total'){
        spec.title='שווי תיק (₪)';
        L(fxEq('שווי',FX.v('מזומן ₪')+P+FX.v('מזומן $')+X+FX.v('שער')+P+FX.sum(FX.v('כמות')+X+FX.v('מחיר')+X+FX.v('שער'),'כל האחזקות')));
        D('מזומן ₪',money(H.cash.ILS,'ILS'));D('מזומן $',money(H.cash.USD,'USD'));D('שער',fxNum(H.usdIls?String(H.usdIls):'—'),'USDILS');D('שווי',H.totalIls===null?DASH:money(H.totalIls,'ILS'));
        spec.note='לנייר שנסחר בשקלים השער הוא 1. אם חסר מחיר לנייר אחד, השווי לא מוצג, כדי לא להציג סכום חלקי.';
      }else if(key==='unrealized'){
        spec.title='רווח שטרם מומש';
        L(fxEq('לכל נייר',FX.v('כמות')+X+FX.v('מחיר נוכחי')+M+FX.v('עלות')),fxEq('סה״כ',FX.sum(FX.v('לכל נייר'),'האחזקות')));
        spec.note='העלות היא שיטת עלות ממוצעת וכוללת עמלות קנייה. הרווח הופך ל"ממומש" רק במכירה.';
      }else if(key==='deposits'){
        spec.title='הפקדות נטו';
        L(fxEq('הפקדות נטו',FX.sum(FX.v('הפקדה'),'כל ההפקדות')+M+FX.sum(FX.v('משיכה'),'כל המשיכות')));
        D('בשקלים',money(perP.all?calc.netDeposits.ILS:depositsIn(perP,'ILS'),'ILS'));
      }else if(key==='profit'){
        spec.title='רווח / הפסד כספי';
        const last=B.last,base=B.base;
        if(perP.all||!base)L(fxEq('רווח',FX.v('שווי אחרון לפי הברוקר')+M+FX.v('הפקדות נטו')));
        else L(fxEq('רווח',FX.v('שווי בסוף')+M+FX.v('שווי בהתחלה')+M+FX.v('הפקדות נטו בתקופה')));
        if(last){if(!perP.all&&base)D('שווי בהתחלה',money(base.value,'ILS'));D(perP.all||!base?'שווי אחרון':'שווי בסוף',money(last.value,'ILS'));D('הפקדות נטו',money(perP.all?last.netDeposits:B.netDeposits,'ILS'));}
      }else if(key==='twr'){
        spec.title='תשואה מצטברת';
        L(fxEq('שינוי',FX.frac(FX.v('שווי')+M+FX.v('הפקדות מאז הרישום הקודם'),FX.v('שווי קודם'))+M+FX.n('1')),
          fxEq('מצטברת',FX.par(FX.par(FX.n('1')+P+FX.v('שינוי<sub>1</sub>'))+X+FX.par(FX.n('1')+P+FX.v('שינוי<sub>2</sub>'))+X+FX.w('…'))+M+FX.n('1')));
        D('רישומים',fxNum(String(B.rows.length)));
        spec.note='שרשור השינויים בין הרישומים (Time-Weighted Return): הפקדה או משיכה לא נספרות כרווח או כהפסד.';
      }else return null;
      return spec;
    };

