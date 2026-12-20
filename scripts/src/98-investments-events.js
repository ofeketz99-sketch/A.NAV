    // ---------- page events ----------
    root.addEventListener('click',e=>{
      const el=e.target.closest('[data-act]');if(!el)return;
      const act=el.dataset.act;
      if(act==='add')openTx(el.dataset.type);
      else if(act==='edit')openTx(null,el.dataset.id);
      else if(act==='dup'){const t=pf.transactions.find(x=>x.id===el.dataset.id);if(t){const {id,importKey,source,tradePlan,opening,...rest}=t;openTx(t.type,null,{...rest,date:E.todayIso(),note:'',market:t.symbol?E.instrumentOf(pf,t.symbol).market:undefined});}}
      else if(act==='delete')removeTx(el.dataset.id);
      else if(act==='toggle'){const id=el.dataset.id;ui.open.has(id)?ui.open.delete(id):ui.open.add(id);renderLog();}
      else if(act==='reveal')revealTrade(el.dataset.id);
      else if(act==='period')setPeriod(el.dataset.view,el.dataset.val);
      else if(act==='period-edit'){periodEdit=periodEdit===el.dataset.view?'':el.dataset.view;renderPeriods();q('investView-'+el.dataset.view).querySelector('.inv-period-dates input')?.focus();}
      else if(act==='ui'){ui[el.dataset.key]=el.dataset.val;refresh();}
      else if(act==='sort'){const k=el.dataset.key;ui.sort=ui.sort.key===k?{key:k,dir:-ui.sort.dir}:{key:k,dir:k==='symbol'?1:-1};renderLog();}
      else if(act==='del-snap'){const id=el.dataset.id,i=pf.snapshots.findIndex(s=>s.id===id),rem=pf.snapshots[i];if(i<0)return;pf={...pf,snapshots:pf.snapshots.filter(s=>s.id!==id)};persist();refresh();
        toast('רישום השווי נמחק',()=>{pf={...pf,snapshots:[...pf.snapshots,rem]};persist();refresh();});}
      else if(act==='undo')undoLast();
      else if(act==='import')q('invImportFile').click();
      else if(act==='export-xlsx')exportXlsx();
      else if(act==='backup')downloadBackup();
      else if(act==='damaged-download'){
        const keys=store.copies(),raw=store.isBlocked()?store.raw():store.read(keys[keys.length-1]);
        if(raw!==null){download('anav-portfolio-damaged-'+E.todayIso()+'.txt',new Blob([raw],{type:'text/plain'}));if(store.isBlocked()){store.unblock();refresh();}}
      }
      else if(act==='damaged-seen'){const keys=store.copies();try{localStorage.setItem(NOTICE_KEY,keys[keys.length-1]||'');}catch(_){}placeNotice();}
      else if(act==='restore')q('invRestoreFile').click();
      else if(act==='settings')openSettings();
      else if(act==='prices')refreshPrices(true);
      else if(act==='perf-load')loadPerformanceData();
      else if(act==='fill-fx')fillFx();
      else if(act==='fix-usd')fixUsd(el);
      else if(act==='holdby'){ui.holdBy=el.dataset.val;renderHoldings();}
      else if(act==='instrument')openInstrument(el.dataset.symbol);
      else if(act==='analyze')openTrade(el.dataset.id);
      else if(act==='group-toggle'){const k=el.dataset.symbol;ui.shut.has(k)?ui.shut.delete(k):ui.shut.add(k);renderLog();}
      else if(act==='close-pos'){e.stopPropagation();openTx('close',null,{symbol:el.dataset.symbol});}
      else if(act==='hist-load')loadHistory();
      else if(act==='pattern'){ui.pattern=el.dataset.val;renderAnalysis();}
      if(el.closest('#invMenu'))setMenu(false);
    });
    root.addEventListener('click',()=>saveUi());
    root.addEventListener('change',()=>saveUi());
    root.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-act="toggle"],tr[data-act="analyze"],tr[data-act="group-toggle"]')){e.preventDefault();e.target.click();}
      const bar=e.target.closest?.('.inv-bar-hit[data-act]');if(!bar)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();revealTrade(bar.dataset.id);saveUi();return;}
      const list=[...bar.parentNode.querySelectorAll('.inv-bar-hit')],k=list.indexOf(bar);
      const to={ArrowRight:list[k+1],ArrowLeft:list[k-1],Home:list[0],End:list[list.length-1]}[e.key];
      if(to){e.preventDefault();bar.setAttribute('tabindex','-1');to.setAttribute('tabindex','0');to.focus();}});
    root.addEventListener('input',e=>{if(e.target.id==='invSearch'){ui.search=e.target.value;const pos=e.target.selectionStart;renderLog();const s=q('invSearch');s.focus();s.setSelectionRange(pos,pos);}});
    root.addEventListener('change',e=>{
      const el=e.target;
      if(el.dataset.act==='switch'){ui[el.dataset.key]=el.checked;renderLog();root.querySelector('[data-act="switch"][data-key="'+el.dataset.key+'"]')?.focus();return;}
      if(el.dataset.act==='period-link'){setPeriodLink(el.dataset.view,el.checked);return;}
      if(el.dataset.act==='period-year'){if(el.value)setPeriod(el.dataset.view,el.value);return;}
      if(el.dataset.act==='price'||el.dataset.act==='fx'){
        const v=parseNum(el.value),now=E.todayIso();
        if(el.value.trim()===''){if(el.dataset.act==='price')delete mk.quotes[el.dataset.symbol];else delete mk.fx.USDILS;}
        else if(!(v>0)){el.setCustomValidity('ערך חיובי');el.reportValidity();return;}
        else if(el.dataset.act==='price')mk.quotes[el.dataset.symbol]={price:v,asOf:now,source:'manual'};
        else mk.fx.USDILS={rate:v,asOf:now,source:'manual'};
        persist();refresh();
      }
    });
    root.addEventListener('submit',e=>{
      const f=e.target;
      if(f.dataset.form==='period'){e.preventDefault();const a=f.elements.from.value,b=f.elements.to.value;if(E.isDate(a)&&E.isDate(b))setPeriod(f.dataset.view,'d'+(a<b?a+':'+b:b+':'+a));return;}
      if(f.dataset.form!=='snapshot')return;e.preventDefault();
      const value=parseNum(f.elements.value.value),d=f.elements.date.value,msg=f.querySelector('.inv-form-msg');
      if(!(value>=0)){msg.textContent='שווי לא תקין';return;}
      if(!E.isDate(d)||d>E.todayIso()){msg.textContent='תאריך לא תקין';return;}
      const existing=pf.snapshots.find(s=>s.date===d);
      if(existing&&!confirm('כבר נרשם שווי ל־'+d+'. להחליף אותו?'))return;
      pf={...pf,snapshots:[...pf.snapshots.filter(s=>s.date!==d),{id:E.uid('s'),date:d,value,currency:'ILS',note:''}]};
      persist();refresh();toast('השווי נרשם');
    });
    q('invAdd').addEventListener('click',()=>openTx('buy'));
    const menuBtn=q('invMenuBtn'),menu=q('invMenu');
    function setMenu(open){menu.hidden=!open;menuBtn.setAttribute('aria-expanded',String(open));}
    menuBtn.addEventListener('click',()=>setMenu(menu.hidden));
    document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest('.invest-menu'))setMenu(false);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){setMenu(false);menuBtn.focus();}});
    function activateView(v){q('investTab-'+v)?.click();}
    // Show a trade in the log: opened, scrolled to and marked. A filter or search that hides it is cleared first.
    function revealTrade(id){
      const row=()=>q('investBody-log').querySelector('tr.inv-trade[data-id="'+id+'"]');
      activateView('log');ChartTip.hide();
      ui.logMode='trades';ui.open.add(id);ui.shut.delete(calc.trades.find(t=>t.id===id)?.symbol);renderLog();
      if(!row()){ui.filter='all';ui.search='';renderLog();}
      if(!row()&&!periodOf('log').all){setPeriod('log','all');}
      const tr=row();if(!tr)return;
      tr.classList.add('is-found');
      tr.focus({preventScroll:true});
      tr.scrollIntoView({block:'start',inline:'nearest',behavior:motionAllowed()?'smooth':'auto'});
    }
    // Charts measure their container; redraw when a view becomes visible or the window size changes.
    window.addEventListener('anav:invest-view',e=>{if(calc)refresh();if(e.detail?.area==='invest')autoPrices();});

    // ---------- another tab saved ----------
    window.addEventListener('storage',e=>{
      if(e.key===MK_KEY&&e.newValue){mk=normalizeMarket(readJson(MK_KEY));if(calc)refresh();return;}
      if(e.key!==PF_KEY)return;
      const next=store.sync(pf);if(!next)return;
      pf=next;undos.reset(pf);q('invToast').hidden=true; // an open "undo" was made for the older state
      if(calc)refresh();
    });

    // ---------- market prices ----------
    const ago=iso=>{const t=Date.parse(iso);if(!Number.isFinite(t))return '';const m=Math.round((Date.now()-t)/6e4);
      return m<1?'עכשיו':m<60?'לפני '+m+' דק׳':m<24*60?'לפני '+Math.round(m/60)+' שע׳':date(new Date(t).toISOString().slice(0,10));};
    // "Coinbase · לפני 3 דק׳", "ECB · 24/11/26", "ידני · 20/11/26", with a stale mark when a provider price is too old.
    function srcLabel(qt,kind){
      if(!qt)return 'חסר';
      const s=MarketData.SOURCES[qt.source]||{label:qt.source};
      const when=qt.source==='ecb'||/^\d{4}-\d{2}-\d{2}$/.test(qt.asOf||'')?date(qt.asOf):qt.asOf?ago(qt.asOf):'תאריך לא ידוע';
      const stale=MarketData.isStale(qt,kind,Date.now());
      return '<span'+(stale?' class="inv-stale" title="המחיר ישן. כדאי לרענן או לבדוק את המקור."':' title="'+esc(s.note||'')+'"')+'>'+esc(s.label)+' · '+when+(stale?' · ישן':'')+'</span>';
    }
    let priceJob=null,priceMsg='',lastAuto=0;
    function priceBar(){
      const sp=mk.stockProvider,hasStocks=calc.holdings.some(h=>MarketData.kindOf(h.symbol,h.market)==='stock');
      const stockLine=!hasStocks?'':sp?.available?'מניות: '+esc((MarketData.SOURCES[sp.provider]||{label:sp.provider}).label):'מניות: עדיין אין ספק מחירים מחובר, ולכן המחירים ידניים';
      // v152 (B6): when the prices were asked for (רענון) is not how old they are (המחירים מ־): a refresh on a Sunday
      // brings Friday's close. The age is of the oldest price from a provider; a market out of its hours says so.
      const now=Date.now(),held=calc.holdings.filter(x=>mk.quotes[x.symbol]&&!['manual','excel'].includes(mk.quotes[x.symbol].source));
      const oldest=held.map(x=>mk.quotes[x.symbol].asOf).filter(a=>Number.isFinite(Date.parse(a))).sort()[0];
      const NAMES={US:'שוק ארה״ב',TASE:'בורסת ת״א'};
      const shut=[...new Set(calc.holdings.map(x=>x.market))].filter(m=>NAMES[m]&&!MarketData.isOpen(m,now)).map(m=>NAMES[m]+(m==='TASE'?' סגורה':' סגור'));
      return '<div class="inv-pricebar" role="status"><span>'+(priceJob?'מעדכן מחירים…':mk.lastRefresh?'רענון אחרון '+ago(mk.lastRefresh):'המחירים עוד לא רועננו')+'</span>'+
        (oldest&&!priceJob?'<span>המחירים מ־'+(/^\d{4}-\d{2}-\d{2}$/.test(oldest)?date(oldest):ago(oldest))+'</span>':'')+
        (shut.length?'<span class="inv-muted">'+shut.join(' · ')+'</span>':'')+
        '<span class="inv-muted">קריפטו: Coinbase · דולר: ECB'+(stockLine?' · '+stockLine:'')+'</span>'+(priceMsg?'<span class="inv-neg">'+esc(priceMsg)+'</span>':'')+
        '<button type="button" class="invest-btn" data-act="prices"'+(priceJob?' disabled':'')+'>רענון מחירים</button></div>';
    }
    async function refreshPrices(force){
      if(priceJob)return priceJob;
      const symbols=calc.holdings.map(h=>h.symbol);
      priceMsg='';
      priceJob=(async()=>{
        renderHoldings();
        try{
          const r=await MarketData.refresh(pf,mk,{symbols,force});
          mk=normalizeMarket(r.market);persist();
          const f=r.report.failed;
          if(f.length)priceMsg='לא התקבל מחיר עבור: '+f.map(s=>'\u2066'+s+'\u2069').join(', ')+'. מוצג המחיר האחרון שנשמר.';   // v154 (B9): each symbol isolated left to right (plain text, so LRI…PDI)
        }catch(e){priceMsg='עדכון המחירים נכשל. מוצגים המחירים האחרונים שנשמרו.';}
        finally{priceJob=null;refresh();}
      })();
      return priceJob;
    }
    // Automatic refresh when the investments area is open, at most once a minute; prices that are still fresh are skipped.
    function autoPrices(){
      if(root.hidden||Date.now()-lastAuto<6e4||!calc||(!calc.holdings.length&&mk.fx.USDILS))return;
      lastAuto=Date.now();refreshPrices(false);
    }
    let rz=null;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!root.hidden&&calc)refresh();},150);});

    // ---------- backup / restore ----------
    function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
    function downloadBackup(){
      const data={format:'anav-portfolio-backup',version:1,exportedAt:new Date().toISOString(),portfolio:pf,market:mk};
      download('anav-portfolio-'+E.todayIso()+'.json',new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
    }
    // v074: also takes the investments part of a whole-site backup. mode: 'ask' (default), 'check' (validate and count only), 'apply'.
    function restoreBackup(data,mode='ask'){
      if(data?.format==='anav-site-backup')data=data.portfolio;
      if(data?.format!=='anav-portfolio-backup')throw Error('זה לא קובץ גיבוי של תיק ההשקעות');
      const next=E.normalize(data.portfolio),count={transactions:next.transactions.length,snapshots:next.snapshots.length};
      if(mode==='check')return count;
      if(mode==='ask'&&!confirm('לשחזר '+count.transactions+' פעולות ו־'+count.snapshots+' רישומי שווי? הנתונים הנוכחיים יוחלפו (עותק שלהם נשמר בדפדפן).'))return null;
      try{localStorage.setItem(PREV_KEY,JSON.stringify({savedAt:new Date().toISOString(),portfolio:pf,market:mk}));}catch(_){}
      pf=next;mk=normalizeMarket(data.market);persist();refresh();
      return count;
    }
    q('invRestoreFile').addEventListener('change',async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      try{if(restoreBackup(JSON.parse(await file.text())))toast('הגיבוי שוחזר');}
      catch(err){toast('השחזור נכשל: '+(err.message||'קובץ לא תקין'));}
    });

