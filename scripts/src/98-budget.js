
  // Budget area: import the card statement, see the month as in the Excel, label charges. Every figure comes from BudgetEngine.
  // Storage: anav.budget.v1 through PortfolioStore (two tabs, damaged text), anav.budget.prev (before a restore), anav.budget.ui.v1.
  // BudgetAPI: what the home page reads and opens.
  let BudgetAPI=null;
  (function(){
    const root=q('budgetApp');
    if(!root||typeof BudgetEngine==='undefined')return;
    const B=BudgetEngine,KEY='anav.budget.v1',PREV_KEY='anav.budget.prev',UI_KEY='anav.budget.ui.v1';
    const browserStorage=(()=>{try{return localStorage;}catch(_){return {length:0,key:()=>null,getItem:()=>null,setItem(){throw Error('storage unavailable');}};}})();
    const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
    const store=PortfolioStore.create({storage:browserStorage,key:KEY,normalize:B.normalize,kind:{
      merge:(b,m,t)=>B.merge(b,m,t,PortfolioStore),
      valid:d=>[d.months,d.shops,d.words,d.gone].every(v=>v===undefined||isObj(v))&&(d.tree===undefined||Array.isArray(d.tree))&&Object.values(d.months||{}).every(m=>isObj(m)&&Array.isArray(m.rows)),
      count:d=>B.countRows(d)+B.countCats(d),missingIds:()=>false}});
    const loaded=store.load();
    let bg=loaded.state;
    // v078: undo history (UndoHistory). Every save records the state before it; the "ביטול" button and Ctrl+Z step back.
    const undos=UndoHistory.create(40);undos.start(bg);
    const ui={month:'',card:'',filter:'all',cat:'',q:'',sort:['amt',-1],sel:new Set(),view:'month',lab:'cats',allStatus:'all',allFrom:'',allTo:'',allCat:'',allBy:null,allQ:'',allLimit:300,labQ:'',del:null,dense:false,cardBack:'',katOpen:new Set(),cmpA:'',cmpB:''};
    try{const s=JSON.parse(localStorage.getItem(UI_KEY)||'null');if(isObj(s)){if(B.isMonth(s.month))ui.month=s.month;ui.dense=s.dense===true;if(typeof s.card==='string')ui.card=s.card.slice(0,12);if(Array.isArray(s.sort)&&['date','name','amt','type','need','cat','sub'].includes(s.sort[0]))ui.sort=[s.sort[0],s.sort[1]>0?1:-1];}}catch(_){}
    ui.ins=BudgetInsightsView.clean((()=>{try{return JSON.parse(localStorage.getItem(UI_KEY)||'null')?.ins;}catch(_){return null;}})());
    // v082: cardBack = the card that was chosen before the home page showed every card. It stays the saved choice.
    const saveUi=()=>{try{localStorage.setItem(UI_KEY,JSON.stringify({month:ui.month,card:ui.card||ui.cardBack||'',sort:ui.sort,dense:ui.dense,ins:ui.ins}));}catch(_){}};

    // ---------- formatting ----------
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NF0=new Intl.NumberFormat('en-US',{maximumFractionDigits:0}),NF2=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const ltr=s=>'<span class="inv-num">'+s+'</span>';
    const ils=c=>ltr(CurrencyView.money(c/100)),ils2=c=>ltr(CurrencyView.money(c/100,2)),pct=v=>ltr(Math.round(v)+'%');
    const DASH='<span class="inv-na">—</span>';
    const dm=d=>d?ltr(d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(2,4)):'';
    const NOCAT='ללא קטגוריה';
    const todayIso=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};

    // ---------- toast and dialog ----------
    document.body.insertAdjacentHTML('beforeend',
      '<div class="tool-overlay inv-overlay bud-overlay" id="budImpOverlay" hidden><section class="tool-dialog inv-dialog bud-import" role="dialog" aria-modal="true" aria-labelledby="budImpTitle">'+
      '<header class="tool-head"><div><h2 id="budImpTitle">ייבוא קבצים</h2><p>הקבצים נקראים בדפדפן ולא נשלחים לשום מקום.</p></div><button type="button" class="tool-close" data-bud-close aria-label="סגירה">×</button></header>'+
      '<div class="tool-content bud-imp-body"><div class="bud-drop" id="budDrop"><strong>גוררים לכאן את הקבצים, אפשר כמה חודשים יחד</strong><span>פירוט עסקאות מישראכרט, קובץ לכל חודש, או האקסל "פיננסים" כדי ללמוד ממנו את הסיווגים</span><button type="button" class="invest-btn" id="budPick">בחירת קבצים</button></div><div class="bud-files" id="budFiles" aria-live="polite"></div><div id="budHaveBox"></div></div>'+
      '<footer class="inv-imp-foot"><span>שום דבר לא נשמר לפני לחיצה על ייבוא.</span><button type="button" class="inv-ghost" data-bud-close>ביטול</button><button type="button" class="tool-primary" id="budGo" disabled>ייבוא</button></footer></section></div>'+
      '<div class="inv-toast" id="budToast" role="status" hidden><span></span><button type="button"></button></div>'+
      // v092: quick classification, one waiting charge at a time.
      '<div class="tool-overlay inv-overlay bud-overlay" id="budQuickOverlay" hidden><section class="tool-dialog inv-dialog bud-quick" role="dialog" aria-modal="true" aria-labelledby="budQuickTitle">'+
      '<header class="tool-head"><div><h2 id="budQuickTitle">סיווג מהיר</h2><p id="budQuickMeta"></p></div><button type="button" class="tool-close" data-quick="close" aria-label="סגירה">×</button></header>'+
      '<div class="tool-content bud-quick-body" id="budQuickBody" aria-live="polite"></div></section></div>');
    let toastTimer=null,opener=null;
    function toast(text,label,run){
      // An "undo" in the message is the same step as the button, while it is still the last one.
      if(label==='ביטול'&&run){const top=undos.peek(),own=run;run=()=>{if(top!==undefined&&undos.peek()===top)undo();else own();};}
      const t=q('budToast'),b=t.querySelector('button');t.querySelector('span').textContent=text;
      b.hidden=!run;b.textContent=label||'';b.onclick=()=>{t.hidden=true;run&&run();};t.hidden=false;
      clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},run?8000:3200);
    }
    function persist(){
      const r=store.save(bg);
      if(r.ok){bg=r.state;undos.saved(bg);file?.save();return true;}
      undos.saved(bg);
      setTimeout(()=>toast(r.reason==='blocked'?'לא נשמר: יש נתונים פגומים שאין מקום להעתיק. צריך להוריד אותם קודם.':'השמירה בדפדפן נכשלה. כדאי להוריד גיבוי.'),0);
      return false;
    }
    function undo(){
      if(!undos.back(prev=>{bg=prev;persist();}))return;
      ui.sel.clear();ui.del=null;render();toast('הפעולה האחרונה בוטלה');
    }
    undos.onChange(n=>{const b=q('budUndo');if(b)b.disabled=!n;});
    window.addEventListener('anav:undo',e=>{if(e.detail?.area==='budget')undo();});
    // One step: new state, saved, drawn, and the way back when asked for.
    function commit(next,text,undo){
      const before=bg;bg=next;persist();render();
      if(text)toast(text,undo?'ביטול':'',undo?()=>{bg=before;persist();render();}:null);
    }
    // ---------- the file in the user's folder ----------
    const canFile=typeof window.showDirectoryPicker==='function'&&typeof indexedDB!=='undefined';
    const FILE={off:['שמירה לקובץ',''],ok:['נשמר בקובץ',''],ask:['חיבור לקובץ','הדפדפן מבקש לאשר שוב גישה לתיקייה'],missing:['הקובץ לא מחובר','התיקייה לא נמצאה. ייתכן ש־Google Drive לא פועל. השינויים נשמרים בדפדפן ויירשמו בקובץ אחר כך.'],
      bad:['הקובץ פגום','הקובץ שבתיקייה לא נקרא, ולכן לא נכתב מעליו'],newer:['צריך לרענן','הקובץ נשמר בגרסה חדשה יותר של האתר'],error:['הקובץ לא נשמר','הכתיבה לקובץ נכשלה. השינויים נשמרים בדפדפן.']};
    const file=canFile?BudgetFile.create({db:BudgetFile.database(),
      B:{normalize:B.normalize,empty:()=>B.normalize(null),merge:(b,m,t)=>B.merge(b,m,t,PortfolioStore),count:B.countRows},
      get:()=>bg,
      // What came from the file. An open "undo" was made against what is no longer there.
      use:s=>{bg=s;const r=store.save(bg);if(r.ok)bg=r.state;undos.reset(bg);q('budToast').hidden=true;render();},
      status:fileStatus,exclusive:f=>navigator.locks?navigator.locks.request('anav-budget-file',f):f()}):null;
    let lastFile='off';
    function fileStatus(s){
      const b=q('budFileBtn');b.hidden=!file;
      const on=s.state!=='off',warn=on&&s.state!=='ok';
      b.textContent=on&&s.pending&&s.state==='ok'?'שומר…':FILE[s.state][0];b.classList.toggle('is-warn',warn);
      b.title=on?(FILE[s.state][1]||s.folder+' / '+BudgetFile.NAME):'בוחרים תיקייה פעם אחת, וכל שינוי נשמר שם';
      q('budFileOther').hidden=q('budFileStop').hidden=!on;
      if(lastFile!==s.state){lastFile=s.state;for(const f of hooks)f();}
    }
    async function pickFolder(){
      let h;try{h=await window.showDirectoryPicker({id:'anav-budget',mode:'readwrite'});}
      catch(e){if(e?.name!=='AbortError')toast('הדפדפן לא אפשר לבחור את התיקייה הזו. כדאי לבחור תיקייה בתוך Drive.');return;}
      const s=await file.choose(BudgetFile.folder(h));
      toast(s==='ok'?'מעכשיו הכול נשמר בקובץ '+BudgetFile.NAME+' בתיקייה '+h.name:FILE[s][1]||FILE[s][0]);
    }
    async function fileClick(){
      const s=file.status();
      if(s.state==='off')return pickFolder();
      if(s.state==='bad'){
        if(confirm(FILE.bad[1]+'. אם Drive עדיין מסנכרן, כדאי לחכות.\n\nלשמור את הקובץ הפגום בצד ולכתוב קובץ חדש ממה שנמצא כאן?'))await file.rewrite();
        else await file.sync();
      }else if(s.state==='ask')await file.allow();else await file.sync();
      const n=file.status();
      toast(n.state==='ok'?'נשמר בתיקייה '+n.folder+', '+new Date(n.savedAt).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}):FILE[n.state][1]);
    }
    const months=()=>Object.keys(bg.months).sort();
    const rows=()=>bg.months[ui.month]?.rows||[];
    // The user's category list. Charges hold ids; what is shown are the names.
    let cat0=null,catKey=[];
    const cats=()=>{if(catKey[0]!==bg.tree||catKey[1]!==bg.gone){cat0=B.catalog(bg);catKey=[bg.tree,bg.gone];}return cat0;};
    const catName=id=>id===NOCAT||id==='ללא'||!id?NOCAT:cats().name(id)||NOCAT;
    const subName=(c,s)=>s?cats().subName(c,s):'';
    // ---------- cards ----------
    // A colour per card by the order it first appeared (validated categorical palette, dataviz); a ninth card is grey.
    const CARD_COLORS=['#2a78d6','#eb6834','#1baf7a','#eda100','#e87ba4','#008300','#6250d6','#e34948'],CARD_OTHER='#9a8f82';
    let cardKey=null,cardInfo=[];
    const cardsAll=()=>{if(cardKey!==bg){cardKey=bg;cardInfo=B.cardList(bg);}return cardInfo;};
    const cardOf=c=>cardsAll().find(x=>x.card===c);
    const cardColor=c=>CARD_COLORS[cardOf(c)?.slot]||CARD_OTHER;
    const cardText=c=>{const x=cardOf(c);return x?.name||((x?.issuer?x.issuer+' ':'')+c);};
    const cardTag=c=>'<span class="bud-ctag" style="--c:'+cardColor(c)+'"><bdi>'+esc(cardText(c))+'</bdi></span>';
    // The month's charges, of the chosen card only. Edits always go through rows(), which holds every card.
    const vis=()=>ui.card?rows().filter(r=>r.card===ui.card):rows();
    const monthsShown=()=>B.onlyCard(bg.months,ui.card);
    const manyCards=()=>{const m=bg.months[ui.month];return !!m&&new Set([...Object.keys(m.cards),...m.rows.map(r=>r.card)]).size>1;};
    // v081: each picker of the bar is shown only on the screens it changes.
    // The month: the month, the fixed charges and card by card. The card: every screen that filters by it.
    const MONTH_VIEWS=['month','fixed','cards'],CARD_VIEWS=['month','charges','fixed','months','insights'];
    const monthMatters=()=>MONTH_VIEWS.includes(ui.view);
    const cardMatters=()=>CARD_VIEWS.includes(ui.view);
    function drawCardPick(){
      const list=cardsAll(),sel=q('budCard');
      if(ui.card&&(list.length<2||!list.some(x=>x.card===ui.card)))ui.card='';
      if(ui.cardBack&&(ui.card||list.length<2||!list.some(x=>x.card===ui.cardBack)))ui.cardBack='';
      sel.hidden=list.length<2||!cardMatters();
      sel.innerHTML='<option value="">כל הכרטיסים</option>'+list.map(x=>'<option value="'+esc(x.card)+'"'+(x.card===ui.card?' selected':'')+'>'+esc(cardText(x.card))+'</option>').join('');
    }
    // The category or sub-category behind a summary tile; null once it was removed.
    const TILES={eat:['אוכל בחוץ'],subs:['שירותים','מינויים'],fuel:['רכב','דלק']};
    function tile(k){
      const [c0,s0]=TILES[k],c=cats().get(c0),s=c&&s0?cats().sub(c,s0):null;
      return c&&(!s0||s)?{name:s?s.name:c.name,has:r=>r.cat===c.id&&(!s||r.sub===s.id)}:null;
    }

    // ---------- drawing ----------
    const hooks=[];
    // v150: the budget is in shekels only, whatever a calculator or the investments show (00-helpers.js, CurrencyView)
    function render(){return CurrencyView.within('ils',renderBody);}
    function renderBody(){
      for(const f of hooks)f();
      const keys=months();
      if(!keys.includes(ui.month))ui.month=keys[keys.length-1]||'';
      const sel=q('budMonth');
      sel.hidden=!keys.length||!monthMatters();
      sel.innerHTML=keys.slice().reverse().map(k=>'<option value="'+k+'"'+(k===ui.month?' selected':'')+'>'+esc(B.monthName(k))+'</option>').join('');
      drawCardPick();
      {const on=new Set((ui.view==='charges'?allShown():vis()).map(r=>r.id));for(const id of [...ui.sel])if(!on.has(id))ui.sel.delete(id);}
      if(root.hidden)return;
      const body=q('budgetBody-'+ui.view),act=document.activeElement;
      // The view is rebuilt on every change: keep the place in the table and the field that was in use.
      const stage=body.closest('.invest-stage'),place=ui.view+'|'+ui.lab,stay=stage&&ui.place===place?stage.scrollTop:null;ui.place=place;
      const wrap=body.querySelector('.bud-wrap'),top=wrap?.scrollTop||0,left=wrap?.scrollLeft||0;
      const at=body.contains(act)?{id:act.id,row:act.closest('tr[data-id]')?.dataset.id,key:act.dataset.k||act.dataset.act,f:act.dataset.f,cat:act.dataset.cat,focus:act.dataset.focus,caret:['budSearch','budLabSearch','budAllSearch'].includes(act.id)?act.selectionStart:null}:null;
      ({month:drawMonth,charges:drawCharges,fixed:drawFixed,months:drawMonths,cards:drawCards,insights:drawInsights,labels:drawLabels})[ui.view](body);
      notice();
      const w2=body.querySelector('.bud-wrap');if(w2){w2.scrollTop=top;w2.scrollLeft=left;}
      if(stay!==null)stage.scrollTop=stay;
      if(at){
        const all=s=>[...body.querySelectorAll(s)];
        const el=at.id?q(at.id):at.focus?all('[data-focus]').find(x=>x.dataset.focus===at.focus):at.row?all('tr[data-id]').find(t=>t.dataset.id===at.row)?.querySelector('[data-k="'+at.key+'"],[data-act="'+at.key+'"]'):at.f?all('[data-f]').find(x=>x.dataset.f===at.f):at.cat!==undefined?all('[data-cat]').find(x=>x.dataset.cat===at.cat):null;
        if(el&&body.contains(el)){el.focus({preventScroll:true});if(at.caret!==null&&el.setSelectionRange)try{el.setSelectionRange(at.caret,at.caret);}catch(_){}}
      }
    }
    function notice(){
      root.querySelectorAll('.inv-store-notice').forEach(x=>x.remove());
      const copies=store.copies(),seen=store.read(KEY+'.damaged-seen');
      if(!store.isBlocked()&&(!copies.length||copies[copies.length-1]===seen))return;
      q('budgetBody-'+ui.view).insertAdjacentHTML('beforebegin','<div class="inv-alert inv-store-notice" role="alert">'+(store.isBlocked()
        ?'נתוני התקציב השמורים פגומים, ואין בדפדפן מקום לשמור להם עותק. שום דבר לא יישמר עד שהם יורדו לקובץ.'
        :'חלק מנתוני התקציב השמורים לא נקראו. העותק המקורי נשמר בדפדפן ולא נמחק.')+
        ' <button type="button" class="invest-btn" data-act="damaged-download">הורדת הנתונים המקוריים</button>'+(store.isBlocked()?'':' <button type="button" class="invest-btn" data-act="damaged-seen">הבנתי</button>')+'</div>');
    }
    const EMPTY='<div class="invest-empty"><svg class="invest-empty-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg><strong>עדיין אין חודשים</strong><p>מעלים את קובץ "פירוט עסקאות" שיורד מאתר ישראכרט. אפשר לבחור כמה חודשים יחד. האתר קורא את החיובים, מסווג את מה שהוא מכיר ומסכם כמו באקסל.</p><button type="button" class="invest-btn invest-primary" data-act="import">ייבוא קובץ</button></div>';
    const FILTERS={all:['הכול',()=>true],review:['לבדיקה',r=>!r.ok],need0:['צורך',r=>r.need==='צורך'],need1:['מותרות',r=>r.need==='מותרות'],type0:['שוטף',r=>r.type==='שוטף'],type1:['חד״פ',r=>r.type==='חדפ'],
      small:['הוצאות קטנות',r=>r.share!==0&&B.mine(r)>0&&B.mine(r)<bg.settings.small*100]};
    const filter=k=>{if(!TILES[k])return FILTERS[k]||FILTERS.all;const x=tile(k);return x?[x.name,x.has]:FILTERS.all;};
    function shown(){
      const f=filter(ui.filter)[1],s=ui.q.trim().toUpperCase();
      const key={date:r=>r.date,name:r=>r.name,amt:r=>r.share===0?r.cents:B.mine(r),type:r=>r.type,need:r=>r.need,cat:r=>r.cat?catName(r.cat):'',sub:r=>subName(r.cat,r.sub)}[ui.sort[0]];
      return vis().filter(r=>f(r)&&(!ui.cat||(r.cat||NOCAT)===ui.cat)&&(!s||(r.name+' '+(r.cat?catName(r.cat):'')+' '+subName(r.cat,r.sub)+' '+dims().map(d=>tagName(r,d)).join(' ')).toUpperCase().includes(s)))
        .sort((a,b)=>{const x=key(a),y=key(b);return (x<y?-1:x>y?1:a.id<b.id?-1:1)*ui.sort[1];});
    }
    // Excel's three-colour scale (smallest, median, largest) in the site's quieter tints.
    function scale(list){
      const v=list.map(B.mine).sort((a,b)=>a-b);if(!v.length)return ()=>'';
      const lo=v[0],mid=v[Math.floor((v.length-1)/2)],hi=v[v.length-1],G=[214,232,208],Y=[250,240,208],R=[240,200,190];
      const mix=(a,b,t)=>'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(',')+')';
      return c=>c<=mid?mix(G,Y,mid===lo?1:(c-lo)/(mid-lo)):mix(Y,R,hi===mid?1:(c-mid)/(hi-mid));
    }
    const opts=(list,v,empty)=>(empty!==null?'<option value="">'+empty+'</option>':'')+list.map(x=>'<option value="'+esc(x)+'"'+(x===v?' selected':'')+'>'+esc(x==='חדפ'?'חד״פ':x)+'</option>').join('');
    const EDIT='__edit';
    // v080: the user's own classifications. One column for each in the tables of charges, and a choice in the bulk bar.
    const NONE='__none',dims=()=>bg.dims||[];
    const tagName=(r,d)=>d.values.find(v=>v.id===r.tags?.[d.id])?.name||'';
    const tagHead=()=>dims().map(d=>'<th>'+esc(d.name)+'</th>').join('');
    const tagCells=r=>dims().map(d=>{const v=r.tags?.[d.id]||'';return '<td class="bud-tagcell" data-label="'+esc(d.name)+'"><select data-k="tag" data-dim="'+esc(d.id)+'" class="'+(v?'':'is-empty')+'" aria-label="'+esc(d.name)+'"><option value="">—</option>'+pairs(d.values,v)+'<option value="'+EDIT+'">עריכת הרשימה…</option></select></td>';}).join('');
    const tagBulk=()=>dims().map(d=>'<select data-k="bulk-tag" data-dim="'+esc(d.id)+'" aria-label="'+esc(d.name)+' לנבחרים"><option value="">'+esc(d.name)+'</option>'+pairs(d.values,null)+'<option value="'+NONE+'">בלי '+esc(d.name)+'</option></select>').join('');
    const pairs=(list,v)=>list.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===v?' selected':'')+'>'+esc(x.name)+'</option>').join('');
    const catOpts=(v,empty,edit)=>(empty!==null?'<option value="">'+empty+'</option>':'')+pairs(cats().list,v)+(edit?'<option value="'+EDIT+'">עריכת הרשימה…</option>':'');
    const subOpts=(c,v,edit)=>'<option value="">—</option>'+pairs(cats().get(c)?.subs||[],v)+(edit?'<option value="'+EDIT+'">עריכת הרשימה…</option>':'');
    // v152 (B10): a charge in another currency is in shekels in the amount column, with the sum as charged on a small
    // second line under it (foreign); the line of details then leaves it out (inTable).
    const isForeign=r=>!!(r.origCur&&r.origCur!=='₪'&&r.orig!==null);
    const foreign=r=>isForeign(r)?'<small class="bud-orig">'+ltr(esc(r.origCur)+(r.origCur.length>1?' ':'')+NF2.format(r.orig))+'</small>':'';
    function detail(r,inTable){
      const a=[];
      if(r.inst)a.push('תשלום '+r.inst.n+' מתוך '+r.inst.of+(r.orig!==null&&!isForeign(r)?' · עסקה '+ils(B.cents(r.orig)):''));
      if(isForeign(r)&&!inTable)a.push(ltr(esc(r.origCur)+' '+NF2.format(r.orig)));
      if(r.standing)a.push('הוראת קבע');if(r.abroad)a.push('בחו״ל');if(r.credit)a.push('קרדיט');if(r.discount)a.push('הנחה '+ltr('₪'+esc(r.discount)));if(r.sec==='pending')a.push('טרם נקלט');
      return a.join(' · ');
    }
    const HOW={excel:['מהאקסל שלך','ok','החיוב הזה כבר סווג באקסל שלך'],learned:['נלמד','ok','לפי סיווג קודם שלך לאותו בית עסק'],word:['מילה שלי','ok','לפי מילה שהגדרת בלשונית סיווגים'],mine:['שלי','ok','סיווגת בעצמך'],rule:['לפי כלל','','לפי מילה מוכרת בשם בית העסק'],old:['אקסל ישן','rev','לפי גיליון ישן באקסל. כדאי לאשר'],none:['לסיווג','rev','בית עסק לא מוכר']};
    function badge(r){
      const h=HOW[r.how]||HOW.none;
      const [text,cls]=r.ok?(h[1]==='rev'?['אושר','ok']:h):(r.how==='none'||r.how==='old'?h:['לאישור','rev']);
      return '<span class="bud-how '+cls+'" title="'+h[2]+'">'+text+'</span>';
    }
    function kpi(label,value,sub,o={}){
      const tag=o.f?'button':'div';
      return '<'+tag+(o.f?' type="button" data-f="'+o.f+'" aria-pressed="'+(ui.filter===o.f)+'"':'')+' class="invest-kpi bud-kpi '+(o.c||'')+'"'+(o.t?' title="'+o.t+'"':'')+'><span>'+label+'</span><strong>'+value+'</strong>'+(Number.isFinite(o.raw)?'<small class="currency-alt">'+CurrencyView.other(o.raw/100)+'</small>':'')+'<small>'+sub+'</small></'+tag+'>';
    }
    const sumOf=(list,has)=>list.reduce((t,r)=>r.share!==0&&has(r)?t+B.mine(r):t,0);
    // v075: monthly targets. Always all the cards together (a target is for the month), so a card filter does not change it.
    // In the month that is still running, "ahead" = more than the part of the month that has passed.
    function goals(){
      if(!ui.month||!Object.keys(bg.targets).length)return '';
      const today=todayIso(),[y,m]=ui.month.split('-').map(Number),days=new Date(y,m,0).getDate();
      const pace=today.slice(0,7)===ui.month?Number(today.slice(8,10))/days:null;
      const list=B.targetReport(bg,B.summary(rows(),bg.settings),pace);
      const over=list.filter(g=>g.over).length;
      // v099: the forecast of each category to the end of the month (HomeData.budget, every card), next to its target.
      const keys=months(),fc=ui.month===keys[keys.length-1]&&!HomeData.whole(ui.month,bg.months[ui.month])?(()=>{try{return HomeData.budget(bg,today)?.catForecast||{};}catch(_){return {};}})():{};
      const risk=g=>!g.over&&fc[g.id]!==undefined&&fc[g.id]>g.target;
      return '<section class="bud-card bud-goals"><h3>יעדים לחודש'+(ui.card?' <small>כל הכרטיסים</small>':'')+'</h3>'+
        (over?'<p class="bud-goal-sum is-over">'+plural(over,'קטגוריה אחת עברה','קטגוריות עברו')+' את היעד</p>':'<p class="bud-goal-sum">'+(pace===null?'כל הקטגוריות בתוך היעד':'עד עכשיו בתוך היעד')+'</p>')+
        list.map(g=>'<button type="button" class="bud-cat bud-goal inv-tip-target'+(g.over?' is-over':g.ahead?' is-ahead':'')+'" data-cat="'+esc(g.id)+'" aria-pressed="'+(ui.cat===g.id)+'"'+
          ChartTip.attr(ChartTip.card(esc(g.name),[['הוצא',ils2(g.spent)],['יעד',ils2(g.target)],[g.over?'מעל היעד':'נשאר',ils2(Math.abs(g.left))],['מהיעד',pct(g.pct)]].concat(pace===null?[]:[['עבר מהחודש',pct(pace*100)]],fc[g.id]!==undefined?[['צפי לסוף החודש',ils2(fc[g.id])]]:[])))+'>'+
          '<span>'+esc(g.name)+'</span><b>'+ils(g.spent)+' <small>/ '+ils(g.target)+'</small></b><i data-tip-mark style="--w:'+Math.min(100,g.pct).toFixed(1)+'%"></i>'+
          '<small class="bud-goal-left">'+(g.over?'מעל היעד ב־'+ils(-g.left):'נשאר '+ils(g.left)+(g.ahead?' · מהר מהקצב של החודש':''))+(fc[g.id]!==undefined?'<span class="bud-goal-fc'+(risk(g)?' is-risk':'')+'"> · צפי '+ils(fc[g.id])+'</span>':'')+'</small></button>').join('')+
        '<button type="button" class="bud-goal-set" data-act="targets">עריכת היעדים</button></section>';
    }
    // v085: the end-of-month forecast of the home page (HomeData.budget), for the latest month while it is not whole.
    // With one card chosen, it is worked out from that card's rows only.
    // v098: the same report for "מה השתנה" in the side column. Both only for the latest month, as on the home page.
    function latestReport(){
      const keys=Object.keys(bg.months).sort();
      if(!ui.month||ui.month!==keys[keys.length-1])return null;
      const one=m=>({...m,rows:m.rows.filter(r=>r.card===ui.card),cards:Object.fromEntries(Object.entries(m.cards).filter(([c])=>c===ui.card))});
      const st=ui.card?{...bg,months:Object.fromEntries(keys.map(k=>[k,one(bg.months[k])]))}:bg;
      try{return HomeData.budget(st,todayIso());}catch(_){return null;}
    }
    function forecast(){
      if(!ui.month||HomeData.whole(ui.month,bg.months[ui.month]||{cards:{}}))return null;
      const x=latestReport();return x&&x.forecast!==null?x:null;
    }
    // v101: what stands out in the month shown (BudgetInsights.anomalies), as a table. Each row opens its charges.
    function oddSide(){
      if(!ui.month)return '';
      const a=BudgetInsights.anomalies(bg,ui.month,{card:ui.card}),O=BudgetInsights.ODD,rows=[];
      for(const x of a.charges.slice(0,5))rows.push(['חיוב גבוה',toCharges({shop:x.row.name,from:ui.month},'<b><bdi>'+esc(x.row.name)+'</bdi></b>'),ils2(x.row.cents),ils2(x.usual)+' <small>(×'+(Math.round(x.times*10)/10)+')</small>']);
      for(const x of a.cats.slice(0,4))rows.push(['קטגוריה גבוהה',toCharges({cat:x.id===BudgetInsights.NOCAT?NOCAT:x.id,from:ui.month},'<b>'+esc(x.id===BudgetInsights.NOCAT?NOCAT:catName(x.id))+'</b>'),ils(x.now),ils(x.avg)+' <small>ממוצע</small>']);
      for(const x of a.dups.slice(0,5))rows.push(['פעמיים באותו יום',toCharges({shop:x.row.name,from:ui.month},'<b><bdi>'+esc(x.row.name)+'</bdi></b>'),ils2(x.row.cents)+' ×'+x.n,dm(x.row.date)]);
      if(!rows.length)return '';
      return '<section class="bud-card bud-odd"><h3>חריגות בחודש</h3><div class="inv-table-wrap"><table class="inv-table bud-odd-t"><thead><tr><th>מה</th><th>סכום</th><th>בדרך כלל</th></tr></thead><tbody>'+
        rows.map(r=>'<tr><td>'+r[1]+'<small class="bud-odd-kind">'+r[0]+'</small></td><td>'+r[2]+'</td><td>'+r[3]+'</td></tr>').join('')+'</tbody></table></div>'+
        '<p class="inv-foot">חיוב גבוה: פי '+O.times+' לפחות מהרגיל בבית העסק. קטגוריה גבוהה: ₪'+NF0.format(O.catOver/100)+' לפחות מעל הממוצע, ומעל הפיזור הרגיל שלה.</p></section>';
    }
    function changesSide(){
      const b=latestReport();if(!b||!b.n||!b.changes.length)return '';
      const from=(b.months[0]||{key:b.key}).key,rows=b.changes.slice().sort((x,y)=>Math.abs(y.diff)-Math.abs(x.diff));
      const dv=v=>'<span class="bud-how '+(v>0?'up':'ok')+'">'+(v>0?'+':'−')+ils(Math.abs(v))+'</span>';
      return '<section class="bud-card bud-changes"><h3>מה השתנה <small>'+(b.whole?'מול הממוצע':'מול אותו יום בממוצע')+'</small></h3><div class="inv-table-wrap"><table class="inv-table bud-changes-t"><thead><tr><th>קטגוריה</th><th>החודש</th><th>ממוצע</th><th>הפרש</th></tr></thead><tbody>'+
        rows.map(c=>'<tr><td>'+toCharges({cat:c.id||NOCAT,from,to:b.key},'<b>'+esc(c.name)+'</b>')+'</td><td>'+ils(c.now)+'</td><td>'+ils(c.was)+'</td><td>'+dv(c.diff)+'</td></tr>').join('')+'</tbody></table></div></section>';
    }
    function drawMonth(body){
      const all=vis(),S=bg.settings,tags=!ui.card&&manyCards();
      q('budgetTitle-month').textContent=(ui.month?B.monthName(ui.month):'החודש')+(ui.month&&ui.card?' · '+cardText(ui.card):'');
      if(!ui.month){q('budgetMeta').textContent='מה חויב בכרטיס, לפי מה שסיווגת.';body.innerHTML=EMPTY;return;}
      const s=B.summary(all,S),list=shown(),col=scale(all.filter(r=>r.share!==0)),part=v=>pct(s.total>0?(v||0)/s.total*100:0)+' מהסך';
      const level={high:'מעל '+NF0.format(S.high),mid:'בין '+NF0.format(S.low)+' ל־'+NF0.format(S.high),low:'מתחת ל־'+NF0.format(S.low)}[s.level];
      const cards=Object.entries(bg.months[ui.month].cards).filter(([c])=>!ui.card||c===ui.card).map(([c,m])=>(m.issuer?esc(m.issuer)+' ':'')+ltr(esc(c))+(bg.cardNames[c]?' ('+esc(bg.cardNames[c])+')':'')+(m.chargeDate?', חיוב '+dm(m.chargeDate):'')+(m.final?'':' <span class="bud-how rev">לא סופי'+(m.asOf?', נכון ל־'+dm(m.asOf):'')+'</span>')).join(' · ');
      // One card: its share of the month instead of the month's thresholds, which are for all the cards together.
      const whole=ui.card?B.summary(rows(),S).total:0,fc=forecast();
      const tiles=(ui.card?kpi('סה״כ בכרטיס',ils(s.total),s.n+' חיובים · '+pct(whole>0?s.total/whole*100:0)+' מהחודש',{c:'bud-total bud-total-card',raw:s.total,t:'כל הכרטיסים יחד בחודש: '+NF0.format(whole/100)+' ₪'})
        :kpi('סה״כ חיובים',ils(s.total),s.n+' חיובים · '+level,{c:'bud-total is-'+s.level,raw:s.total}))+
        (fc?kpi('צפי לסוף החודש',ils(fc.forecast),'לפי '+(fc.n===1?'חודש אחד':fc.n+' חודשים'),{c:'bud-fc'+(!ui.card&&fc.forecast>S.high*100?' is-over':''),raw:fc.forecast,t:'הממוצע לחודש מלא ב־'+fc.n+' החודשים המלאים האחרונים, כפול היחס בין מה שחויב עד היום לממוצע עד אותו יום'+(ui.card?'':'. התקרה: '+NF0.format(S.high)+' ₪')}):'')+
        kpi('מותרות',ils(s.need['מותרות']||0),part(s.need['מותרות']),{f:'need1'})+Object.keys(TILES).map(k=>{const x=tile(k);if(!x)return '';const v=sumOf(all,x.has);return kpi(esc(x.name),ils(v),part(v),{f:k});}).join('')+
        kpi('חד״פ',ils(s.type['חדפ']||0),part(s.type['חדפ']),{f:'type1'})+kpi('שוטף',ils(s.type['שוטף']||0),part(s.type['שוטף']),{f:'type0'})+
        kpi('הוצאות קטנות',ils(s.small),s.smallN+(s.smallPct===null?'':' ('+pct(s.smallPct)+')')+' · '+part(s.small),{f:'small',t:'חיובים קטנים מ־'+NF0.format(S.small)+' ₪. האחוז בסוגריים הוא מתוך מספר החיובים'});
      const th=(k,t)=>'<th aria-sort="'+(ui.sort[0]===k?(ui.sort[1]>0?'ascending':'descending'):'none')+'"><button type="button" data-sort="'+k+'">'+t+(ui.sort[0]===k?' <i class="inv-tri'+(ui.sort[1]>0?' is-up':'')+'" aria-hidden="true"></i>':'')+'</button></th>';
      const line=r=>{
        const c=B.mine(r),d=detail(r,true),off=r.share===0,subs=cats().get(r.cat)?.subs||[];
        return '<tr data-id="'+esc(r.id)+'" class="'+(s.top.has(r.id)?'is-top ':'')+(off?'is-off':'')+'"><td><input type="checkbox" data-k="sel" aria-label="בחירת '+esc(r.name)+'"'+(ui.sel.has(r.id)?' checked':'')+'></td><td>'+dm(r.date)+'</td>'+
          '<td class="bud-shop"'+(d&&ui.dense?ChartTip.attr(ChartTip.card('<bdi>'+esc(r.name)+'</bdi>',[],d)):'')+'>'+shopBtn(r)+(tags?cardTag(r.card):'')+(d&&!ui.dense?'<small>'+d+'</small>':d?'<i class="bud-more" aria-hidden="true"></i>':'')+'</td>'+
          '<td class="bud-amt" style="'+(off?'':'background:'+col(c))+'">'+ils2(off?r.cents:c)+(r.share===.5?'<small>מתוך '+ils2(r.cents)+'</small>':'')+foreign(r)+'</td>'+
          '<td><select data-k="type" aria-label="שוטף או חד״פ">'+opts(B.TYPES,r.type,null)+'</select></td>'+
          '<td><select data-k="need" class="'+(r.need==='מותרות'?'is-lux':r.need?'':'is-empty')+'" aria-label="מותרות או צורך">'+opts(B.NEEDS,r.need,'בחירה')+'</select></td>'+
          '<td><select data-k="cat" class="'+(r.cat?'':'is-empty')+'" aria-label="קטגוריה">'+catOpts(r.cat,'בחירה',true)+'</select></td>'+
          '<td>'+(subs.length?'<select data-k="sub" aria-label="תת קטגוריה">'+subOpts(r.cat,r.sub,true)+'</select>':DASH)+'</td>'+tagCells(r)+'<td>'+badge(r)+'</td>'+
          '<td class="bud-tools">'+(r.ok?'':'<button type="button" data-act="ok" title="אישור ההצעה" aria-label="אישור ההצעה"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></button>')+
          '<button type="button" data-act="half" aria-pressed="'+(r.share===.5)+'" title="רק חצי מהסכום שלי" aria-label="רק חצי מהסכום שלי">½</button>'+
          '<button type="button" data-act="off" aria-pressed="'+off+'" title="לא לכלול בסיכום" aria-label="לא לכלול בסיכום"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></td></tr>';};
      const byCat=Object.entries(s.cat).map(([k,v])=>[k==='ללא'?NOCAT:k,v]).sort((a,b)=>b[1]-a[1]),max=Math.max(1,...byCat.map(c=>c[1]));
      const subsOf=k=>{const o={};for(const r of all)if((r.cat||NOCAT)===k&&r.sub&&r.share!==0){const n=subName(r.cat,r.sub);o[n]=(o[n]||0)+B.mine(r);}return Object.entries(o).sort((a,b)=>b[1]-a[1]);};
      if(filter(ui.filter)===FILTERS.all)ui.filter='all';
      const chips=['all','review','need0','need1','type0','type1'],extra=chips.includes(ui.filter)?[]:[ui.filter];
      q('budgetMeta').innerHTML=cards;
      body.classList.toggle('bud-dense',ui.dense);
      body.innerHTML='<div class="bud-kpis'+(fc?' has-fc':'')+'">'+tiles+'</div>'+
        '<div class="bud-cols"><div class="bud-main"><div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="סינון">'+[...chips,...extra].map(k=>'<button type="button" class="inv-chip" data-f="'+k+'" aria-pressed="'+(ui.filter===k)+'">'+esc(filter(k)[0])+(k==='review'?' '+s.review:'')+'</button>').join('')+'</div>'+
        (ui.card?'<button type="button" class="invest-btn bud-card-off" data-card-off title="חזרה לכל הכרטיסים">'+cardTag(ui.card)+' ×</button>':'')+
        (!ui.card&&ui.cardBack?'<button type="button" class="invest-btn bud-card-back" data-card-back title="דף הבית מציג את כל הכרטיסים. הבחירה שלך נשמרה">חזרה ל־'+cardTag(ui.cardBack)+'</button>':'')+
        (ui.cat?'<button type="button" class="invest-btn" data-cat="'+esc(ui.cat)+'">'+esc(catName(ui.cat))+' ×</button>':'')+
        (s.review?'<button type="button" class="invest-btn invest-primary bud-quick-go" data-act="quick">סיווג מהיר · '+s.review+'</button>':'')+
        (list.some(r=>!r.ok&&r.cat)?'<button type="button" class="invest-btn" data-act="approve">אישור ההצעות שמוצגות</button>':'')+
        '<button type="button" class="invest-btn bud-dense-btn" data-act="dense" aria-pressed="'+ui.dense+'" title="'+(ui.dense?'חזרה לשורות רגילות':'שורות נמוכות וסיכום בשורה אחת, כדי לראות יותר חיובים')+'"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+(ui.dense?'M2.5 4h11M2.5 8h11M2.5 12h11':'M2.5 3h11M2.5 6h11M2.5 9h11M2.5 12h11')+'"/></svg>'+(ui.dense?'רגיל':'צפוף')+'</button>'+
        '<input class="inv-search" id="budSearch" type="search" placeholder="חיפוש בית עסק או קטגוריה" aria-label="חיפוש" value="'+esc(ui.q)+'"></div>'+
        (ui.sel.size?'<div class="bud-bulk"><b>נבחרו '+ui.sel.size+'</b><select data-k="bulk-cat" aria-label="קטגוריה לנבחרים">'+catOpts('','קטגוריה')+'</select><select data-k="bulk-type" aria-label="שוטף או חד״פ לנבחרים">'+opts(B.TYPES,'','שוטף / חד״פ')+'</select>'+tagBulk()+'<button type="button" class="invest-btn" data-act="bulk-half">½ החלק שלי</button><button type="button" class="invest-btn" data-act="bulk-off">לא לכלול</button><button type="button" class="invest-btn" data-act="bulk-clear">ביטול בחירה</button></div>':'')+
        '<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table"><thead><tr><th><input type="checkbox" id="budAll" aria-label="בחירת כל החיובים שמוצגים"'+(list.length&&list.every(r=>ui.sel.has(r.id))?' checked':'')+'></th>'+th('date','תאריך')+th('name','בית עסק')+th('amt','סכום')+th('type','שוטף / חד״פ')+th('need','מותרות או צורך')+th('cat','קטגוריה')+th('sub','תת קטגוריה')+tagHead()+'<th>סיווג</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
        (list.map(line).join('')||'<tr><td colspan="'+(10+dims().length)+'" class="bud-none">'+(ui.cat&&!all.some(r=>(r.cat||NOCAT)===ui.cat&&r.share!==0)?'אין חיובים ב"'+esc(catName(ui.cat))+'" ב'+esc(B.monthName(ui.month))+'.':'אין חיובים שמתאימים לסינון')+'</td></tr>')+'</tbody></table></div>'+
        '<p class="inv-foot"><i class="bud-dot" aria-hidden="true"></i> החיובים הגדולים שמרכיבים יחד עד '+S.top+'% מהחודש: '+s.top.size+', בסך '+ils(s.topSum)+'.</p></div>'+
        '<aside class="bud-side">'+changesSide()+oddSide()+goals()+'<section class="bud-card"><h3>לפי קטגוריה</h3>'+byCat.map(([k,v])=>'<button type="button" class="bud-cat inv-tip-target" data-cat="'+esc(k)+'" aria-pressed="'+(ui.cat===k)+'"'+ChartTip.attr(ChartTip.card(esc(catName(k)),[['סכום',ils2(v)],['חיובים',ltr(all.filter(r=>(r.cat||NOCAT)===k&&r.share!==0).length)],['מהחודש',pct(s.total>0?v/s.total*100:0)]]))+'><span>'+esc(catName(k))+'</span><b>'+ils(v)+'</b><i data-tip-mark style="--w:'+(v>0?Math.max(.8,v/max*100):0).toFixed(1)+'%"></i></button>'+
        (ui.cat===k?subsOf(k).map(([a,b])=>'<div class="bud-sub"><span>'+esc(a)+'</span><b>'+ils(b)+'</b></div>').join('')+catTrend(k):'')).join('')+
        (Object.keys(bg.targets).length?'':'<button type="button" class="bud-goal-set" data-act="targets">קביעת יעד חודשי לקטגוריות</button>')+'</section>'+
        '<details class="bud-card bud-limits"'+(ui.limits?' open':'')+'><summary>הספים שלי</summary>'+[['low','ירוק מתחת ל־'],['high','אדום מעל'],['small','הוצאה קטנה עד'],['top','החיובים הגדולים, %']].map(([k,t])=>'<label class="bud-set"><span>'+t+'</span><input type="number" min="0" inputmode="decimal" id="budSet-'+k+'" data-set="'+k+'" value="'+S[k]+'"></label>').join('')+'</details></aside></div>';
    }
    function drawFixed(body){
      if(!ui.month){body.innerHTML=EMPTY;return;}
      const ms=monthsShown(),keys=Object.keys(ms),list=B.recurring(ms,ui.month,cats()),inst=B.installments(vis()),name=esc(B.monthName(ui.month)),tags=!ui.card&&cardsAll().length>1;
      q('budgetTitle-fixed').textContent='קבועים ותשלומים'+(ui.card?' · '+cardText(ui.card):'');
      body.innerHTML='<div class="bud-two"><section class="bud-card"><h3>הוראות קבע ומינויים</h3><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>בית עסק</th><th>סכום אחרון</th><th>שינוי</th><th>הופיע</th></tr></thead><tbody>'+
        (list.map(f=>'<tr><td class="bud-shop"><b><bdi>'+esc(f.name)+'</bdi></b>'+(tags?cardTag(f.last.card):'')+(f.missing?'<small><span class="bud-how rev">לא הופיע ב'+name+'</span></small>':'')+'</td><td>'+ils2(f.last.cents)+'</td><td>'+(f.change?'<span class="bud-how '+(f.change>0?'up':'ok')+'">'+(f.change>0?'עלה ':'ירד ')+ils2(Math.abs(f.change))+'</span>':DASH)+'</td><td>'+f.months+' מתוך '+keys.length+'</td></tr>').join('')||'<tr><td colspan="4" class="bud-none">אין חיובים קבועים</td></tr>')+'</tbody></table></div></section>'+
        '<section class="bud-card"><h3>עסקאות בתשלומים, '+name+'</h3><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>בית עסק</th><th>החודש</th><th>נותרו</th><th>הערכה ליתרה</th></tr></thead><tbody>'+
        (inst.map(x=>'<tr><td class="bud-shop"><b><bdi>'+esc(x.row.name)+'</bdi></b>'+(tags?cardTag(x.row.card):'')+'<small>תשלום '+x.row.inst.n+' מתוך '+x.row.inst.of+'</small></td><td>'+ils2(x.row.cents)+'</td><td>'+x.left+'</td><td>'+ils(x.rest)+'</td></tr>').join('')||'<tr><td colspan="4" class="bud-none">אין תשלומים בחודש הזה</td></tr>')+'</tbody></table></div><p class="inv-foot">היתרה היא התשלום של החודש כפול מספר התשלומים שנותרו.</p></section></div>'+repeatsCard(ms,name,tags);
    }
    // v100: what comes back every month without a standing order in the file (B.repeats): often a subscription paid by card.
    function repeatsCard(ms,name,tags){
      const list=B.repeats(ms,ui.month);if(!list.length)return '';
      return '<section class="bud-card bud-repeats"><h3>חוזרים כל חודש, בלי הוראת קבע <small>אותו בית עסק פעם בחודש, בסכום דומה</small></h3><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>בית עסק</th><th>חיוב אחרון</th><th>ממוצע</th><th>שינוי</th><th>חודשים</th></tr></thead><tbody>'+
        list.map(f=>'<tr><td class="bud-shop">'+toCharges({shop:f.name},'<b><bdi>'+esc(f.name)+'</bdi></b>')+(tags?cardTag(f.last.card):'')+(f.missing?'<small><span class="bud-how rev">לא הופיע ב'+name+'</span></small>':'')+'</td><td>'+ils2(f.last.cents)+'</td><td>'+ils2(f.avg)+'</td><td>'+(f.change?'<span class="bud-how '+(f.change>0?'up':'ok')+'">'+(f.change>0?'עלה ':'ירד ')+ils2(Math.abs(f.change))+'</span>':DASH)+'</td><td>'+f.months+' מתוך '+f.of+'</td></tr>').join('')+
        '</tbody></table></div></section>';
    }
    function drawMonths(body){
      const ms=monthsShown(),keys=Object.keys(ms).sort();
      q('budgetTitle-months').textContent='חודשים'+(ui.card?' · '+cardText(ui.card):'');
      if(!keys.length){body.innerHTML=EMPTY;return;}
      const S=keys.map(k=>[k,B.summary(ms[k].rows,bg.settings)]),max=Math.max(1,bg.settings.high*100,...S.map(x=>x[1].total))*1.04,gap=B.gaps(ms);
      const sum=n=>S.reduce((t,x)=>t+(x[1].cat[n]||0),0),names=[...new Set(S.flatMap(x=>Object.keys(x[1].cat)))].sort((a,b)=>sum(b)-sum(a));
      const notFinal=k=>Object.values(ms[k].cards).some(c=>!c.final);
      body.innerHTML='<section class="bud-card bud-bars">'+S.map(([k,s])=>'<button type="button" class="bud-bar inv-tip-target'+(k===ui.month?' is-now':'')+(s.total>bg.settings.high*100?' is-over':'')+'" style="--f:'+Math.max(0,s.total/max).toFixed(4)+'" data-open="'+k+'"'+ChartTip.attr(ChartTip.card(esc(B.monthName(k)),[['סה״כ',ils2(s.total)],['חיובים',ltr(s.n)],['מותרות',ils(s.need['מותרות']||0)],['שוטף',ils(s.type['שוטף']||0)]],'לחיצה פותחת את החודש'))+'><span>'+esc(B.monthName(k))+(notFinal(k)?'<small>לא סופי</small>':'')+'</span><i data-tip-mark style="--w:'+Math.max(0,s.total/max*100).toFixed(1)+'%"><u style="inset-inline-start:'+(bg.settings.high*100/max*100).toFixed(1)+'%"></u></i><b>'+ils(s.total)+'</b></button>').join('')+
        '<p class="inv-foot">הקו האנכי הוא הסף <bdi>'+NF0.format(bg.settings.high)+'</bdi>.'+(gap.length?' חסרים: '+esc(gap.map(B.monthName).join(', '))+'.':'')+'</p></section>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-months-table"><thead><tr><th>קטגוריה</th>'+S.map(x=>'<th'+(x[0]===ui.month?' class="is-now"':'')+'>'+esc(B.monthName(x[0]))+'</th>').join('')+'</tr></thead><tbody>'+names.map(n=>'<tr><td>'+toCharges({cat:catIdOf(n),from:keys[0],to:keys[keys.length-1]},'<b>'+esc(catName(n))+'</b>','כל החיובים בקטגוריה')+'</td>'+S.map(x=>'<td>'+(x[1].cat[n]?toCharges({cat:catIdOf(n),from:x[0]},ils(x[1].cat[n])):DASH)+'</td>').join('')+'</tr>').join('')+
        '<tr class="bud-sum"><td><b>סה״כ</b></td>'+S.map(x=>'<td>'+toCharges({from:x[0]},'<b>'+ils(x[1].total)+'</b>')+'</td>').join('')+'</tr></tbody></table></div>'+
        compareMonths(keys);
    }
    // v097: two months side by side, by category (BudgetInsights.compare). The first is the month of the bar, the second the
    // one before it, unless others were picked. Every number opens its charges.
    function compareMonths(keys){
      if(keys.length<2)return '';
      if(!keys.includes(ui.cmpA))ui.cmpA=keys.includes(ui.month)?ui.month:keys[keys.length-1];
      if(!keys.includes(ui.cmpB)||ui.cmpB===ui.cmpA){const i=keys.indexOf(ui.cmpA);ui.cmpB=keys[i>0?i-1:1];}
      const c=BudgetInsights.compare(bg,ui.cmpA,ui.cmpB,{card:ui.card}),A=ui.cmpA,Z=ui.cmpB;
      const pick=(id,v)=>'<select class="bud-month" id="'+id+'" aria-label="'+(id==='budCmpA'?'חודש ראשון':'חודש להשוואה')+'">'+keys.slice().reverse().map(k=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(B.monthName(k))+'</option>').join('')+'</select>';
      const chg=(d,p)=>d?'<span class="bud-how '+(d>0?'up':'ok')+'">'+(d>0?'+':'−')+ils(Math.abs(d))+'</span>'+(p===null?'':' <small>'+pct(Math.abs(p))+'</small>'):DASH;
      const name=id=>id===BudgetInsights.NOCAT?NOCAT:catName(id),cid=id=>id===BudgetInsights.NOCAT?NOCAT:id;
      const part=k=>HomeData.whole(k,bg.months[k])?'':' <span class="bud-how rev">לא מלא</span>';
      return '<section class="bud-card bud-cmp"><div class="bud-cmp-head"><h3>השוואת חודשים</h3><div class="bud-cmp-pick">'+pick('budCmpA',A)+'<span>מול</span>'+pick('budCmpB',Z)+'</div></div>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-cmp-table"><thead><tr><th>קטגוריה</th><th>'+esc(B.monthName(A))+part(A)+'</th><th>'+esc(B.monthName(Z))+part(Z)+'</th><th>הפרש</th></tr></thead><tbody>'+
        c.rows.map(r=>'<tr><td><b>'+esc(name(r.id))+'</b></td><td>'+(r.a?toCharges({cat:cid(r.id),from:A},ils(r.a)):DASH)+'</td><td>'+(r.b?toCharges({cat:cid(r.id),from:Z},ils(r.b)):DASH)+'</td><td>'+chg(r.diff,r.pct)+'</td></tr>').join('')+
        '<tr class="bud-sum"><td><b>סה״כ</b></td><td>'+toCharges({from:A},'<b>'+ils(c.total.a)+'</b>')+'</td><td>'+toCharges({from:Z},'<b>'+ils(c.total.b)+'</b>')+'</td><td>'+chg(c.total.diff,c.total.pct)+'</td></tr></tbody></table></div>'+
        '<p class="inv-foot">'+ltr(c.n.a)+' חיובים מול '+ltr(c.n.b)+'. הפרש חיובי פירושו שב'+esc(B.monthName(A))+' הלך יותר.</p></section>';
    }
    // Card by card: the shown month per card, every month split by card, and the month's categories per card.
    // Always all the cards: the card picker filters the other screens, here it only marks the chosen card.
    function drawCards(body){
      if(!ui.month){body.innerHTML=EMPTY;return;}
      const S=bg.settings,all=rows(),whole=B.summary(all,S),per=B.byCard(all,S),meta=bg.months[ui.month].cards||{},name=esc(B.monthName(ui.month));
      const list=cardsAll(),here=list.filter(x=>per[x.card]||meta[x.card]),many=list.length>1;
      const dd=(k,v)=>'<dt>'+k+'</dt><dd>'+v+'</dd>';
      const sw=c=>'<i class="bud-sw" style="--c:'+cardColor(c)+'" aria-hidden="true"></i>';
      const tiles=here.map(x=>{
        const c=x.card,s=per[c],m=meta[c]||{},share=whole.total>0&&s?Math.max(0,s.total/whole.total*100):0,ph=esc((x.issuer?x.issuer+' ':'')+c);
        return '<article class="bud-cc'+(ui.card===c?' is-on':'')+'" style="--c:'+cardColor(c)+'"><header>'+sw(c)+
          '<input class="bud-cc-name" data-k="card-name" data-card="'+esc(c)+'" data-focus="cn'+esc(c)+'" maxlength="30" value="'+esc(x.name)+'" placeholder="'+ph+'" title="שם לכרטיס, למשל של מי הוא" aria-label="שם לכרטיס '+esc(c)+'" autocomplete="off">'+
          '<small>'+(x.issuer?esc(x.issuer)+' ':'')+ltr('••'+esc(c))+'</small></header>'+
          '<strong>'+ils(s?s.total:0)+'</strong><span class="bud-cc-share">'+(many?pct(share)+' מ'+name:name)+(m.final===false?' <span class="bud-how rev">לא סופי'+(m.asOf?', נכון ל־'+dm(m.asOf):'')+'</span>':'')+'</span>'+
          (many?'<i class="bud-cc-bar" aria-hidden="true"><b style="--w:'+share.toFixed(1)+'%"></b></i>':'')+
          '<dl>'+(s?dd('חיובים',ltr(s.n)+(s.review?' · <span class="bud-how rev">'+s.review+' לבדיקה</span>':''))+dd('ממוצע לחיוב',ils(s.avg))+dd('מותרות',ils(s.need['מותרות']||0))+
            dd('הוראות קבע',s.standingN?ltr(s.standingN)+' · '+ils(s.standing):DASH)+dd('בחו״ל',s.abroad?ils(s.abroad):DASH)+dd('יתרת תשלומים',s.inst?ils(s.inst):DASH)+
            dd('החיוב הגדול',s.largest?'<bdi>'+esc(s.largest.name)+'</bdi> · '+ils(B.mine(s.largest)):DASH):dd('חיובים','0'))+(m.chargeDate?dd('מועד חיוב',dm(m.chargeDate)):'')+'</dl>'+
          (s?'<button type="button" class="invest-btn" data-show-card="'+esc(c)+'">החיובים של הכרטיס</button>':'')+'</article>';
      }).join('');
      if(!many){
        body.innerHTML='<div class="bud-ccs">'+tiles+'</div><p class="inv-none">עד עכשיו יובא פירוט של כרטיס אחד. אחרי ייבוא של כרטיס נוסף יופיעו כאן החלוקה בין הכרטיסים והשוואה בין החודשים.</p>';
        return;
      }
      // Every month, split by card. Colour by card, never by rank; the table under the bars holds the same numbers.
      const keys=months(),T=keys.map(k=>{const p=B.byCard(bg.months[k].rows,S);return [k,p,Object.values(p).reduce((t,s)=>t+s.total,0)];});
      const max=Math.max(1,...T.map(x=>x[2]))*1.04,legend='<div class="bud-legend">'+list.map(x=>'<span>'+sw(x.card)+'<bdi>'+esc(cardText(x.card))+'</bdi></span>').join('')+'</div>';
      const bars=T.map(([k,p,t])=>'<button type="button" class="bud-bar bud-sbar inv-tip-target" data-open="'+k+'"'+
        ChartTip.attr(ChartTip.card(esc(B.monthName(k)),[...list.filter(x=>p[x.card]).map(x=>['<bdi>'+esc(cardText(x.card))+'</bdi>',ils2(p[x.card].total)+' · '+pct(t>0?p[x.card].total/t*100:0)]),['סה״כ',ils2(t)]],'לחיצה פותחת את החודש'))+
        '><span>'+esc(B.monthName(k))+'</span><i data-tip-mark>'+list.filter(x=>p[x.card]?.total>0).map(x=>'<s style="--c:'+cardColor(x.card)+';width:'+(p[x.card].total/max*100).toFixed(2)+'%"></s>').join('')+'</i><b>'+ils(t)+'</b></button>').join('');
      const seen=c=>T.filter(x=>x[1][c]).length,tot=c=>T.reduce((a,x)=>a+(x[1][c]?.total||0),0);
      const head='<th>חודש</th>'+list.map(x=>'<th>'+sw(x.card)+'<bdi>'+esc(cardText(x.card))+'</bdi></th>').join('')+'<th>סה״כ</th>';
      const byMonth='<div class="inv-table-wrap"><table class="inv-table bud-cc-table"><thead><tr>'+head+'</tr></thead><tbody>'+
        T.map(([k,p,t])=>'<tr'+(k===ui.month?' class="is-now"':'')+'><td><b>'+esc(B.monthName(k))+'</b></td>'+list.map(x=>'<td>'+(p[x.card]?toCharges({from:k,card:x.card},ils(p[x.card].total)):DASH)+'</td>').join('')+'<td>'+toCharges({from:k,card:''},'<b>'+ils(t)+'</b>')+'</td></tr>').join('')+
        '<tr class="bud-sum"><td><b>ממוצע לחודש</b></td>'+list.map(x=>'<td>'+(seen(x.card)?ils(Math.round(tot(x.card)/seen(x.card))):DASH)+'</td>').join('')+'<td><b>'+ils(Math.round(T.reduce((a,x)=>a+x[2],0)/T.length))+'</b></td></tr></tbody></table></div>';
      // The shown month's categories, card beside card.
      const catKeys=Object.keys(whole.cat).sort((a,b)=>whole.cat[b]-whole.cat[a]),inMonth=list.filter(x=>per[x.card]);
      const byCat='<div class="inv-table-wrap"><table class="inv-table bud-cc-table"><thead><tr><th>קטגוריה</th>'+inMonth.map(x=>'<th>'+sw(x.card)+'<bdi>'+esc(cardText(x.card))+'</bdi></th>').join('')+'<th>סה״כ</th></tr></thead><tbody>'+
        catKeys.map(k=>'<tr><td><b>'+esc(catName(k))+'</b></td>'+inMonth.map(x=>'<td>'+(per[x.card].cat[k]?ils(per[x.card].cat[k]):DASH)+'</td>').join('')+'<td><b>'+ils(whole.cat[k])+'</b></td></tr>').join('')+
        '<tr class="bud-sum"><td><b>סה״כ</b></td>'+inMonth.map(x=>'<td><b>'+ils(per[x.card].total)+'</b></td>').join('')+'<td><b>'+ils(whole.total)+'</b></td></tr></tbody></table></div>';
      body.innerHTML='<div class="bud-ccs">'+tiles+'</div>'+
        '<div class="bud-two"><section class="bud-card"><h3>כל החודשים, לפי כרטיס</h3>'+legend+'<div class="bud-sbars">'+bars+'</div>'+byMonth+'</section>'+
        '<section class="bud-card"><h3>קטגוריות לפי כרטיס, '+name+'</h3>'+byCat+'</section></div>';
    }
    // v077: the conclusions tab. The card picker in the bar filters it like the other screens; its own filters live in ui.ins.
    function drawInsights(body){
      q('budgetTitle-insights').textContent='מסקנות'+(ui.card?' · '+cardText(ui.card):'');
      BudgetInsightsView.draw(body,{state:bg,card:ui.card,ins:ui.ins,cats:cats().list,EMPTY,save:saveUi,redraw:render,
        // v084: the month opens with the filters of "מסקנות": its category, and need or type (the month table holds one of them; need first).
        openMonth:k=>{if(!bg.months[k])return;ui.month=k;const f=ui.ins||{};
          Object.assign(ui,{filter:{צורך:'need0',מותרות:'need1'}[f.need]||{שוטף:'type0',חדפ:'type1'}[f.type]||'all',cat:f.cat||'',q:''});ui.sel.clear();saveUi();window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));render();},
        charges:o=>openCharges(o),
        h:{esc,ils,ils2,pct,ltr,DASH,monthName:B.monthName,cardText}});
    }
    // Three lists: the categories, the shops that were learned, and the user's words.
    function drawLabels(body){
      const shops=Object.keys(B.learnedOf(bg).shops).length,words=Object.keys(bg.words).length;
      const chip=(k,text,n)=>'<button type="button" class="inv-chip" data-lab="'+k+'" aria-pressed="'+(ui.lab===k)+'">'+text+' '+n+'</button>';
      body.innerHTML='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="מה לערוך">'+chip('cats','קטגוריות',bg.tree.length)+chip('shops','בתי עסק',shops)+chip('words','מילים',words)+chip('dims','הסיווגים שלי',dims().length)+'</div>'+
        (ui.lab==='shops'?'<button type="button" class="invest-btn" data-act="import">לימוד מהאקסל שלי</button>'+(shops?'<input class="inv-search" id="budLabSearch" type="search" placeholder="חיפוש בית עסק או קטגוריה" aria-label="חיפוש" value="'+esc(ui.labQ)+'">':''):'')+'</div>'+
        (({cats:listCats,shops:listShops,words:listWords,dims:listDims})[ui.lab]||listCats)();
    }
    // v086: "כל החיובים" is a tab of its own (it was the first list of "סיווגים").
    function drawCharges(body){body.innerHTML=listAll();}
    // Opens "כל החיובים" with the filters given; what is not given is cleared.
    // v096: also {card} (the card of the bar; '' for every card) and {shop} (a shop by its name, as "מסקנות" shows it).
    function openCharges(o={}){
      const by=o.by||(o.shop?{kind:'shop',key:B.shop(o.shop)||o.shop,label:'בית עסק: '+o.shop}:o.tag?{kind:'tag',key:o.tag,label:tagLabel(o.tag)}:null);
      if(o.card!==undefined){ui.card=o.card;ui.cardBack='';saveUi();}
      if(o.cat==='__none')o={...o,cat:NOCAT};   // "מסקנות" names the charges without a category so (BudgetInsights NOCAT)
      Object.assign(ui,{allStatus:o.status||'all',allFrom:o.from||'',allTo:o.to||o.from||'',allCat:o.cat||'',allBy:by,allQ:o.q||'',allLimit:300});ui.sel.clear();
      window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'charges'}}));render();
    }
    // v087: the bank of classifications. What each category, sub-category, shop, word and value of the user's own
    // classifications took in the last 12 months (or fewer, if fewer were imported), and how many charges.
    // The same rule as everywhere: "not included" rows (share 0) are left out, and a half counts as half.
    function bankStats(){
      const keys=months().slice(-12),o={cat:{},sub:{},shop:{},word:{},tag:{}},W=Object.keys(bg.words),D=dims();
      const add=(t,k,v)=>{const x=t[k]||(t[k]={t:0,n:0});x.t+=v;x.n++;};
      for(const k of keys)for(const r of bg.months[k].rows){
        if(r.share===0)continue;const v=B.mine(r),sh=B.shop(r.name);
        add(o.cat,r.cat||NOCAT,v);if(r.cat&&r.sub)add(o.sub,r.cat+'|'+r.sub,v);add(o.shop,sh,v);
        if(r.how==='word')for(const w of W)if(sh.includes(w))add(o.word,w,v);
        for(const d of D){const t=r.tags?.[d.id];if(t)add(o.tag,d.id+'|'+t,v);}
      }
      return {...o,keys,from:keys[0]||'',span:keys.length};
    }
    const bankHead=st=>'<th>'+(st.span===12?'12 חודשים':st.span===1?'חודש אחד':st.span+' חודשים')+'</th><th>חיובים</th><th>ממוצע לחודש</th>';
    const bankCells=(x,st)=>x?'<td><b>'+ils(x.t)+'</b></td><td>'+ltr(x.n)+'</td><td>'+ils(x.t/Math.max(1,st.span))+'</td>':'<td>'+DASH+'</td><td>0</td><td>'+DASH+'</td>';
    // Links from the bank: the charges of that classification, or its analysis in "מסקנות".
    const goLinks=(attrs,ins)=>'<span class="bud-go"><button type="button" class="bud-all-n" data-go="charges" '+attrs+'>החיובים</button>'+(ins?'<button type="button" class="bud-all-n" data-go="ins" '+attrs+'>ניתוח</button>':'')+'</span>';
    function goBank(d){
      const st=bankStats();
      if(d.go==='charges'){
        const by=d.shop!==undefined?{kind:'shop',key:d.shop,label:'בית עסק: '+d.shop}:d.word!==undefined?{kind:'word',key:d.word,label:'מילה: '+d.word}:d.tag!==undefined?{kind:'tag',key:d.tag,label:tagLabel(d.tag)}:null;
        return openCharges({from:st.from,cat:d.cat||'',by});
      }
      Object.assign(ui.ins,{range:'12',from:'',to:'',cat:d.cat||'',need:'',type:'',tag:d.tag||''});saveUi();
      window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'insights'}}));render();
    }
    function tagLabel(key){const [di,vi]=key.split('|'),d=dims().find(x=>x.id===di);return (d?d.name:'')+': '+(d?.values.find(v=>v.id===vi)?.name||'');}
    const byHas=(by,r)=>!by||(by.kind==='shop'?B.shop(r.name)===by.key:by.kind==='word'?r.how==='word'&&B.shop(r.name).includes(by.key):by.kind==='tag'?(r.tags?.[by.key.split('|')[0]]||'')===by.key.split('|')[1]:true);
    // v079: every charge of every month in one list, and what still waits for a category or for an approval.
    // The card picker in the bar filters it too. Edits, approve, ½, "not included" and the bulk bar work as in the month.
    const STATUS={wait:['מחכים',r=>r.share!==0&&!r.ok],nocat:['בלי קטגוריה',r=>r.share!==0&&!r.cat],review:['לאישור',r=>r.share!==0&&!!r.cat&&!r.ok],
      done:['מסווגים ומאושרים',r=>r.share!==0&&r.ok],off:['לא נכללים',r=>r.share===0],all:['הכול',()=>true]};
    // v086: the months from–to, the category and the card of the bar make the scope; the status chips and the search narrow it.
    function allRows(){const out=[];for(const k of months())for(const r of bg.months[k].rows)out.push(r);return out;}
    const inRange=k=>(!ui.allFrom||k>=ui.allFrom)&&(!ui.allTo||k<=ui.allTo);
    const inCat=r=>!ui.allCat||(r.cat||NOCAT)===ui.allCat;
    function inScope(){const out=[];for(const k of months().reverse()){if(!inRange(k))continue;for(const r of bg.months[k].rows)if((!ui.card||r.card===ui.card)&&inCat(r)&&byHas(ui.allBy,r))out.push(r);}return out;}
    function allShown(){
      const st=(STATUS[ui.allStatus]||STATUS.wait)[1],s=ui.allQ.trim().toUpperCase();
      return inScope().filter(r=>st(r)&&(!s||(r.name+' '+(r.cat?catName(r.cat):'')+' '+subName(r.cat,r.sub)+' '+dims().map(d=>tagName(r,d)).join(' ')).toUpperCase().includes(s)))
        .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:B.mine(b)-B.mine(a));
    }
    function listAll(){
      const keys=months();
      if(!keys.length)return EMPTY;
      if(ui.allFrom&&!keys.includes(ui.allFrom))ui.allFrom='';if(ui.allTo&&!keys.includes(ui.allTo))ui.allTo='';
      if(ui.allFrom&&ui.allTo&&ui.allFrom>ui.allTo)[ui.allFrom,ui.allTo]=[ui.allTo,ui.allFrom];
      if(ui.allCat&&ui.allCat!==NOCAT&&!cats().get(ui.allCat))ui.allCat='';
      const scope=inScope(),n=k=>scope.filter(STATUS[k][1]).length,list=allShown(),page=list.slice(0,ui.allLimit),tags=cardsAll().length>1&&!ui.card;
      const monthOf=new Map();for(const k of keys)for(const r of bg.months[k].rows)monthOf.set(r.id,k);
      const line=r=>{
        const c=B.mine(r),off=r.share===0,subs=cats().get(r.cat)?.subs||[],d=detail(r,true);
        return '<tr data-id="'+esc(r.id)+'" class="'+(off?'is-off':'')+'"><td><input type="checkbox" data-k="sel" aria-label="בחירת '+esc(r.name)+'"'+(ui.sel.has(r.id)?' checked':'')+'></td>'+
          '<td>'+dm(r.date)+'<small class="bud-all-month">'+esc(B.monthName(monthOf.get(r.id)||''))+'</small></td>'+
          '<td class="bud-shop">'+shopBtn(r)+(tags?cardTag(r.card):'')+(d?'<small>'+d+'</small>':'')+'</td>'+
          '<td class="bud-amt">'+ils2(off?r.cents:c)+(r.share===.5?'<small>מתוך '+ils2(r.cents)+'</small>':'')+foreign(r)+'</td>'+
          '<td><select data-k="type" aria-label="שוטף או חד״פ">'+opts(B.TYPES,r.type,null)+'</select></td>'+
          '<td><select data-k="need" class="'+(r.need==='מותרות'?'is-lux':r.need?'':'is-empty')+'" aria-label="מותרות או צורך">'+opts(B.NEEDS,r.need,'בחירה')+'</select></td>'+
          '<td><select data-k="cat" class="'+(r.cat?'':'is-empty')+'" aria-label="קטגוריה">'+catOpts(r.cat,'בחירה',true)+'</select></td>'+
          '<td>'+(subs.length?'<select data-k="sub" aria-label="תת קטגוריה">'+subOpts(r.cat,r.sub,true)+'</select>':DASH)+'</td>'+tagCells(r)+'<td>'+badge(r)+'</td>'+
          '<td class="bud-tools">'+(r.ok||!r.cat?'':'<button type="button" data-act="ok" title="אישור ההצעה" aria-label="אישור ההצעה"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></button>')+
          '<button type="button" data-act="half" aria-pressed="'+(r.share===.5)+'" title="רק חצי מהסכום שלי" aria-label="רק חצי מהסכום שלי">½</button>'+
          '<button type="button" data-act="off" aria-pressed="'+off+'" title="לא לכלול בסיכום" aria-label="לא לכלול בסיכום"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></td></tr>';
      };
      const chip=k=>'<button type="button" class="inv-chip'+(k==='nocat'||k==='review'?' bud-all-wait':'')+'" data-all-status="'+k+'" aria-pressed="'+(ui.allStatus===k)+'">'+STATUS[k][0]+' '+n(k)+'</button>';
      const sum=rs=>rs.reduce((a,r)=>a+(r.share===0?0:B.mine(r)),0);
      const per=keys.slice().reverse().map(k=>{const rs=bg.months[k].rows.filter(r=>(!ui.card||r.card===ui.card)&&inCat(r)&&byHas(ui.allBy,r));return [k,rs.length,sum(rs),rs.filter(STATUS.nocat[1]).length,rs.filter(STATUS.review[1]).length];});
      const cell=(k,v,st)=>'<td>'+(v?'<button type="button" class="bud-all-n'+(st!=='all'?' is-wait':'')+'" data-all-status="'+st+'" data-all-month="'+k+'" title="הצגת החיובים האלה">'+ltr(v)+'</button>':DASH)+'</td>';
      // The numbers of what is shown: in a table, not a sentence.
      const span=keys.filter(inRange).length,total=sum(list),one=ui.allFrom&&ui.allFrom===ui.allTo;
      const mopt=(v,first)=>'<option value="">'+first+'</option>'+keys.slice().reverse().map(k=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(B.monthName(k))+'</option>').join('');
      return '<div class="bud-cols"><div class="bud-main">'+
        '<div class="inv-toolbar bud-all-filters"><div class="inv-chips" role="group" aria-label="מצב הסיווג">'+['all','wait','nocat','review','done','off'].map(chip).join('')+'</div>'+
          '<label class="bud-all-pick"><span>מ־</span><select class="bud-month" id="budAllFrom" aria-label="מחודש">'+mopt(ui.allFrom,'הראשון')+'</select></label>'+
          '<label class="bud-all-pick"><span>עד</span><select class="bud-month" id="budAllTo" aria-label="עד חודש">'+mopt(ui.allTo,'האחרון')+'</select></label>'+
          '<select class="bud-month" id="budAllCat" aria-label="קטגוריה"><option value="">כל הקטגוריות</option>'+pairs(cats().list,ui.allCat)+'<option value="'+esc(NOCAT)+'"'+(ui.allCat===NOCAT?' selected':'')+'>'+esc(NOCAT)+'</option></select>'+
          (n('wait')?'<button type="button" class="invest-btn invest-primary bud-quick-go" data-act="quick">סיווג מהיר · '+n('wait')+'</button>':'')+
          (list.some(r=>!r.ok&&r.cat&&r.share!==0)?'<button type="button" class="invest-btn" data-act="approve">אישור ההצעות שמוצגות</button>':'')+
          '<input class="inv-search" id="budAllSearch" type="search" placeholder="חיפוש בית עסק או קטגוריה" aria-label="חיפוש" value="'+esc(ui.allQ)+'">'+
          (ui.allBy?'<button type="button" class="inv-chip bud-all-by" data-act="all-by-off" aria-pressed="true" title="הסרת הסינון הזה"><bdi>'+esc(ui.allBy.label)+'</bdi> ✕</button>':'')+
          (ui.allFrom||ui.allTo||ui.allCat||ui.allBy||ui.allQ||ui.allStatus!=='all'?'<button type="button" class="invest-btn" data-act="all-reset">ניקוי הסינון</button>':'')+'</div>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-all-total"><thead><tr><th>חיובים</th><th>סה״כ</th><th>חודשים</th><th>ממוצע לחודש</th><th>מחכים</th></tr></thead><tbody><tr>'+
          '<td>'+ltr(list.length)+'</td><td><b>'+ils(total)+'</b></td><td>'+ltr(span)+'</td><td>'+(span?ils(total/span):DASH)+'</td><td>'+(n('wait')?'<button type="button" class="bud-all-n is-wait" data-all-status="wait" title="הצגת מה שמחכה">'+ltr(n('wait'))+'</button>':'0')+'</td></tr></tbody></table></div>'+
        (ui.sel.size?'<div class="bud-bulk"><b>נבחרו '+ui.sel.size+'</b><select data-k="bulk-cat" aria-label="קטגוריה לנבחרים">'+catOpts('','קטגוריה')+'</select><select data-k="bulk-type" aria-label="שוטף או חד״פ לנבחרים">'+opts(B.TYPES,'','שוטף / חד״פ')+'</select>'+tagBulk()+'<button type="button" class="invest-btn" data-act="bulk-half">½ החלק שלי</button><button type="button" class="invest-btn" data-act="bulk-off">לא לכלול</button><button type="button" class="invest-btn" data-act="bulk-clear">ביטול בחירה</button></div>':'')+
        '<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table bud-all"><thead><tr><th><input type="checkbox" id="budAll" aria-label="בחירת כל החיובים שמוצגים"'+(page.length&&page.every(r=>ui.sel.has(r.id))?' checked':'')+'></th><th>תאריך</th><th>בית עסק</th><th>סכום</th><th>שוטף / חד״פ</th><th>מותרות או צורך</th><th>קטגוריה</th><th>תת קטגוריה</th>'+tagHead()+'<th>סיווג</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
          (page.map(line).join('')||'<tr><td colspan="'+(10+dims().length)+'" class="bud-none">'+(ui.allStatus==='wait'?'אין חיובים שמחכים לסיווג או לאישור.':'אין חיובים שמתאימים לסינון.')+'</td></tr>')+'</tbody></table></div>'+
        (list.length>page.length?'<p class="inv-foot">מוצגים '+page.length+' מתוך '+list.length+'. <button type="button" class="invest-btn" data-act="all-more">עוד 300</button></p>':'')+
        '<p class="inv-foot">סיווג של חיוב נלמד לפי בית העסק ומסווג גם את שאר החיובים שלו שעוד לא סווגו, בכל החודשים.</p></div>'+
        '<aside class="bud-side">'+shopCard(scope)+'<section class="bud-card bud-trend"><h3>לאורך החודשים'+(ui.allBy?' <small><bdi>'+esc(ui.allBy.label)+'</bdi></small>':ui.allCat?' <small>'+esc(ui.allCat===NOCAT?NOCAT:catName(ui.allCat))+'</small>':'')+'</h3>'+
          monthBars(per.slice().reverse().map(([k,t,v])=>[k,v,t]),k=>'data-all-status="'+ui.allStatus+'" data-all-month="'+k+'"',k=>inRange(k)&&!!(ui.allFrom||ui.allTo),'לחיצה מציגה את החיובים של החודש')+'</section>'+
          '<section class="bud-card"><h3>לפי חודש'+(ui.allCat?' <small>'+esc(ui.allCat===NOCAT?NOCAT:catName(ui.allCat))+'</small>':'')+'</h3><div class="inv-table-wrap"><table class="inv-table bud-all-months"><thead><tr><th>חודש</th><th>חיובים</th><th>סה״כ</th><th>בלי קטגוריה</th><th>לאישור</th></tr></thead><tbody>'+
          per.map(([k,t,v,a,b])=>'<tr'+(inRange(k)&&(ui.allFrom||ui.allTo)?' class="is-now"':'')+'><td><b>'+esc(B.monthName(k))+'</b></td>'+cell(k,t,'all')+'<td>'+(t?ils(v):DASH)+'</td>'+cell(k,a,'nocat')+cell(k,b,'review')+'</tr>').join('')+'</tbody></table></div>'+
          (one||ui.allFrom||ui.allTo?'<button type="button" class="bud-goal-set" data-all-status="'+ui.allStatus+'" data-all-month="">כל החודשים</button>':'')+'</section></aside></div>';
    }
    const plural=(n,one,many)=>n===1?one:n+' '+many;
    // v141: a shop's name opens every charge of that shop, in every month (the card of the bar stays).
    const shopBtn=r=>'<button type="button" class="bud-shop-go" data-charges="'+esc(JSON.stringify({shop:r.name}))+'" title="כל החיובים של בית העסק"><b><bdi>'+esc(r.name)+'</bdi></b></button>';
    // v141: a total per month as bars, oldest on the left like every chart of the site. list: [[month, cents, charges]].
    // attr(k) makes the bar's click, now(k) marks it. The dashed line is the average of the months shown.
    function monthBars(list,attr,now,hint){
      if(!list.length)return '';
      const vals=list.map(x=>Math.max(0,x[1])),max=Math.max(1,...vals),avg=vals.reduce((a,b)=>a+b,0)/vals.length,peak=list[vals.indexOf(Math.max(...vals))];
      const h=v=>(v>0?Math.max(1.5,v/max*100):0).toFixed(1)+'%';
      return '<div class="bud-mbars" dir="ltr" role="group" aria-label="סכום לכל חודש">'+list.map(([k,v,n],i)=>'<button type="button" class="bud-mbar inv-tip-target'+(now(k)?' is-now':'')+'" '+attr(k)+' aria-label="'+esc(B.monthName(k))+': '+NF0.format(v/100)+' ₪"'+
          ChartTip.attr(ChartTip.card(esc(B.monthName(k)),[['סה״כ',ils2(v)],['חיובים',ltr(n)],['מול הממוצע',ils(v-avg)]],hint))+'><i data-tip-mark style="--h:'+h(vals[i])+'"></i><span>'+k.slice(5)+'/'+k.slice(2,4)+'</span></button>').join('')+
        '<b class="bud-mavg" style="--a:'+(avg/max).toFixed(3)+'" aria-hidden="true"></b></div>'+
        '<p class="inv-foot bud-mbars-foot"><span>ממוצע לחודש '+ils(avg)+'</span><span>הכי הרבה: '+esc(B.monthName(peak[0]))+' '+ils(peak[1])+'</span></p>';
    }
    // v141: the chosen category of the month, month by month (the card of the bar), with its charges and its analysis.
    function catTrend(k){
      const ms=monthsShown(),keys=Object.keys(ms).sort();
      if(!keys.length)return '';
      const list=keys.map(m=>{let v=0,n=0;for(const r of ms[m].rows)if((r.cat||NOCAT)===k&&r.share!==0){v+=B.mine(r);n++;}return [m,v,n];});
      return '<div class="bud-cat-trend">'+monthBars(list,m=>'data-cat-month="'+m+'"',m=>m===ui.month,'לחיצה פותחת את החודש עם הקטגוריה')+
        '<span class="bud-go">'+toCharges({cat:k,from:keys[0],to:keys[keys.length-1]},'כל החיובים בקטגוריה','כל החיובים בקטגוריה, בכל החודשים')+
        '<button type="button" class="bud-all-n" data-go="ins" data-cat="'+esc(k===NOCAT?'__none':k)+'">ניתוח</button></span></div>';
    }
    // v141: when the charges are of one shop: what it took, how often, since when, and under which categories.
    function shopCard(scope){
      if(ui.allBy?.kind!=='shop')return '';
      const rs=scope.filter(r=>r.share!==0);if(!rs.length)return '';
      const total=rs.reduce((a,r)=>a+B.mine(r),0),dates=rs.map(r=>r.date).filter(Boolean).sort(),ms=new Set(dates.map(d=>d.slice(0,7)));
      const by={};for(const r of rs){const c=r.cat||NOCAT;by[c]=(by[c]||0)+B.mine(r);}
      return '<section class="bud-card bud-shop-card"><h3><bdi>'+esc(rs[0].name)+'</bdi></h3><dl>'+
        '<dt>סה״כ</dt><dd><b>'+ils(total)+'</b></dd><dt>חיובים</dt><dd>'+ltr(rs.length)+'</dd><dt>ממוצע לחיוב</dt><dd>'+ils(total/rs.length)+'</dd>'+
        '<dt>חודשים עם חיוב</dt><dd>'+ltr(ms.size)+'</dd>'+(dates.length?'<dt>ראשון</dt><dd>'+dm(dates[0])+'</dd><dt>אחרון</dt><dd>'+dm(dates[dates.length-1])+'</dd>':'')+
        '<dt>קטגוריה</dt><dd>'+Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c])=>esc(catName(c))).join(', ')+'</dd></dl></section>';
    }
    // v141: what was imported, month by month and card by card, and what is still missing (BudgetEngine.coverage).
    function have(){
      const cov=B.coverage(bg,todayIso());
      if(!cov.months.length)return '<section class="bud-have" id="budHave" tabindex="-1"><h3>מה כבר נטען</h3><p class="inv-muted">עוד לא נטען אף קובץ.</p></section>';
      const part=cov.cards.flatMap(c=>cov.months.filter(k=>c.cells[k].state==='partial').map(k=>({card:c.card,month:k})));
      const say=l=>l.map(x=>esc(B.monthName(x.month))+(cov.cards.length>1?' ('+esc(cardText(x.card))+')':'')).join(', ');
      const day=d=>d.split('-').reverse().join('/');
      const cell=x=>x.state==='final'?'<td class="is-ok" title="'+x.n+' חיובים'+(x.chargeDate?', חיוב '+day(x.chargeDate):'')+'">✓ '+ils(x.total)+'</td>'
        :x.state==='partial'?'<td class="is-part" title="'+(x.asOf?'נכון ל־'+day(x.asOf)+'. ':'')+'כדאי לטעון שוב כשהחיוב סופי">חלקי · '+ils(x.total)+'</td>'
        :x.state==='missing'?'<td class="is-miss">חסר</td>':'<td class="inv-muted">—</td>';
      return '<section class="bud-have" id="budHave" tabindex="-1"><h3>מה כבר נטען</h3>'+
        '<p class="'+(cov.missing.length?'inv-neg':'inv-muted')+'">'+(cov.missing.length?'חסרים '+plural(cov.missing.length,'קובץ אחד','קבצים')+': '+say(cov.missing)+'.':'אין חודש חסר מ־'+esc(B.monthName(cov.months[0]))+' עד '+esc(B.monthName(cov.months[cov.months.length-1]))+'.')+
          (part.length?' לא סופי: '+say(part)+'.':'')+'</p>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-have-t"><thead><tr><th>חודש הקניות</th>'+cov.cards.map(c=>'<th>'+cardTag(c.card)+'</th>').join('')+'</tr></thead><tbody>'+
        cov.months.slice().reverse().map(k=>'<tr><td><b>'+esc(B.monthName(k))+'</b></td>'+cov.cards.map(c=>cell(c.cells[k])).join('')+'</tr>').join('')+'</tbody></table></div>'+
        '<p class="inv-foot">החודש הוא חודש הקניות: החיוב של 10/11 הוא אוקטובר. מהחודש שעבר, חודש שאין לו קובץ מסומן חסר.</p></section>';
    }
    // v096: a number that has charges behind it opens them in "כל החיובים".
    const toCharges=(o,inner,title)=>'<button type="button" class="bud-cell" data-charges="'+esc(JSON.stringify(o))+'" title="'+(title||'החיובים')+'">'+inner+'</button>';
    const catIdOf=n=>n==='ללא'||!n?NOCAT:n;
    function used(u){const a=[];if(u?.rows)a.push(plural(u.rows,'חיוב אחד','חיובים'));if(u?.shops)a.push(plural(u.shops,'סיווג אחד שנלמד','סיווגים שנלמדו'));return a.join(' ו־');}
    const CROSS='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    const arrow=d=>'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+(d<0?'M3.5 10L8 5.5l4.5 4.5':'M3.5 6L8 10.5 12.5 6')+'"/></svg>';
    function listCats(){
      const U=B.usage(bg),last=bg.tree.length-1,st=bankStats(),per=st.span===12?'ב־12 חודשים':'ב־'+st.span+' חודשים';
      return '<form class="bud-add" data-form="cat"><input id="budNewCat" maxlength="40" placeholder="שם קטגוריה חדשה" aria-label="שם קטגוריה חדשה" autocomplete="off"><button type="submit" class="invest-btn invest-primary">הוספת קטגוריה</button></form>'+
        '<div class="bud-kats">'+bg.tree.map((c,i)=>{
          const u=U[c.id],id=esc(c.id),n=esc(c.name),asks=ui.del&&ui.del.cat===c.id&&(!ui.del.sub||c.subs.some(s=>s.id===ui.del.sub));
          const btn=(act,title,icon,off)=>'<button type="button" data-act="'+act+'" data-focus="'+act+id+'" title="'+title+'" aria-label="'+title+': '+n+'"'+(off?' disabled':'')+'>'+icon+'</button>';
          // v094: on a phone a category opens for editing with "עריכה"; its numbers and links are always shown.
          return '<article class="bud-kat'+(ui.katOpen.has(c.id)||asks?' is-open':'')+'" data-kat="'+id+'"><button type="button" class="bud-kat-open" data-act="kat-open" data-focus="open'+id+'" aria-expanded="'+(ui.katOpen.has(c.id)||!!asks)+'">עריכה</button><div class="bud-kat-head"><input class="bud-name" data-k="cat-name" data-focus="name'+id+'" maxlength="40" value="'+n+'" aria-label="שם הקטגוריה" autocomplete="off">'+
            '<label class="bud-kat-need">ברירת מחדל <select data-k="cat-need" data-focus="need'+id+'" aria-label="צורך או מותרות: '+n+'">'+opts(B.NEEDS,c.need,null)+'</select></label>'+
            '<label class="bud-check" title="כמו טיול או קיזוז: הסיווג נשמר לחיוב הזה בלבד ולא נלמד לפי בית העסק"><input type="checkbox" data-k="cat-once" data-focus="once'+id+'"'+(c.once?' checked':'')+'> לחיוב בודד</label>'+
            '<label class="bud-kat-target" title="כמה מתכננים להוציא בקטגוריה הזו בחודש, בכל הכרטיסים יחד. ריק = בלי יעד">יעד לחודש <input type="number" min="0" step="1" inputmode="numeric" data-k="cat-target" data-focus="target'+id+'" value="'+(bg.targets[c.id]?bg.targets[c.id]/100:'')+'" placeholder="—" aria-label="יעד חודשי בשקלים: '+n+'"> ₪</label>'+
            '<small class="bud-kat-used">'+(used(u)||'לא בשימוש')+'</small>'+
            '<span class="bud-tools">'+btn('cat-up','הזזה למעלה',arrow(-1),i===0)+btn('cat-down','הזזה למטה',arrow(1),i===last)+btn('cat-del','מחיקה',CROSS,last===0)+'</span></div>'+
            (()=>{const x=st.cat[c.id];return '<div class="bud-kat-stat"><span><b>'+(x?ils(x.t):DASH)+'</b> '+per+'</span><span>'+(x?ltr(x.n):0)+' חיובים</span><span>'+(x?ils(x.t/Math.max(1,st.span)):DASH)+' לחודש</span>'+(x?goLinks('data-cat="'+id+'"',true):'')+'</div>';})()+
            '<div class="bud-kat-subs">'+c.subs.map(s=>'<span class="bud-subchip"'+(st.sub[c.id+'|'+s.id]?' title="'+esc(NF0.format(st.sub[c.id+'|'+s.id].t/100))+' ₪ · '+st.sub[c.id+'|'+s.id].n+' חיובים '+per+'"':'')+'><input data-k="sub-name" data-sub="'+esc(s.id)+'" data-focus="sub'+id+'|'+esc(s.id)+'" maxlength="40" size="'+Math.max(4,Math.min(24,s.name.length))+'" value="'+esc(s.name)+'" aria-label="תת קטגוריה של '+n+'" autocomplete="off"><button type="button" data-act="sub-del" data-sub="'+esc(s.id)+'" aria-label="מחיקת '+esc(s.name)+'" title="מחיקה">'+CROSS+'</button></span>').join('')+
            '<form class="bud-subadd" data-form="sub"><input data-focus="newsub'+id+'" maxlength="40" size="14" placeholder="+ תת קטגוריה" aria-label="תת קטגוריה חדשה ב'+n+'" autocomplete="off"></form></div>'+
            (asks?askDelete(c,u):'')+'</article>';}).join('')+'</div>'+
        '<p class="inv-foot">שינוי שם חל על כל החודשים. "ברירת מחדל" היא מה שייבחר לחיובים חדשים, ומשנה גם חיובים קיימים שהיו לפי ברירת המחדל הקודמת.</p>';
    }
    // Asked only when something uses it: where its charges go.
    function askDelete(c,u){
      const s=ui.del.sub?c.subs.find(x=>x.id===ui.del.sub):null,n=s?plural(u?.subs[s.id]||0,'סיווג אחד','חיובים וסיווגים'):used(u);
      const list=s?c.subs.filter(x=>x.id!==s.id):bg.tree.filter(x=>x.id!==c.id);
      return '<div class="bud-bulk" role="group" aria-label="מחיקה"><span><b>'+esc((s||c).name)+'</b>: '+n+'. להעביר אל</span><select id="budDelTo" aria-label="לאן להעביר"><option value="?">בחירה</option>'+pairs(list,null)+'<option value="">'+(s?'בלי תת קטגוריה':'ללא קטגוריה, לסיווג מחדש')+'</option></select><button type="button" class="invest-btn" data-act="del-go">מחיקה</button><button type="button" class="invest-btn" data-act="del-no">ביטול</button></div>';
    }
    // v080: classifications the user makes: a name and its values (who paid, a project, work or home...).
    function listDims(){
      const U=B.dimUsage(bg),L=dims(),st=bankStats();
      return '<form class="bud-add" data-form="dim"><input id="budNewDim" maxlength="40" placeholder="שם סיווג חדש, למשל: מי שילם, פרויקט, עבודה או בית" aria-label="שם סיווג חדש" autocomplete="off"><button type="submit" class="invest-btn invest-primary">הוספת סיווג</button></form>'+
        (L.length?'<div class="bud-kats">'+L.map(d=>{
          const u=U[d.id],id=esc(d.id),n=esc(d.name);
          return '<article class="bud-kat bud-dim" data-dim="'+id+'"><div class="bud-kat-head"><input class="bud-name" data-k="dim-name" data-focus="dname'+id+'" maxlength="40" value="'+n+'" aria-label="שם הסיווג" autocomplete="off">'+
            '<label class="bud-check" title="ערך שניתן לחיוב יינתן גם לשאר החיובים של אותו בית עסק שעוד אין להם ערך, וגם לחיובים שלו בקבצים הבאים"><input type="checkbox" data-k="dim-shop" data-focus="dshop'+id+'"'+(d.shop?' checked':'')+'> לפי בית העסק</label>'+
            '<small class="bud-kat-used">'+(u?plural(u.rows,'חיוב אחד','חיובים'):'לא בשימוש')+'</small>'+
            '<span class="bud-tools"><button type="button" data-act="dim-del" data-focus="ddel'+id+'" title="מחיקה" aria-label="מחיקה: '+n+'">'+CROSS+'</button></span></div>'+
            '<div class="bud-kat-subs">'+d.values.map(v=>'<span class="bud-subchip" title="'+plural(u?.values[v.id]||0,'חיוב אחד','חיובים')+'"><input data-k="val-name" data-val="'+esc(v.id)+'" data-focus="dval'+id+'|'+esc(v.id)+'" maxlength="40" size="'+Math.max(4,Math.min(24,v.name.length))+'" value="'+esc(v.name)+'" aria-label="ערך של '+n+'" autocomplete="off"><button type="button" data-act="val-del" data-val="'+esc(v.id)+'" aria-label="מחיקת '+esc(v.name)+'" title="מחיקה">'+CROSS+'</button></span>').join('')+
            '<form class="bud-subadd" data-form="dimval"><input data-focus="dnew'+id+'" maxlength="40" size="14" placeholder="+ ערך" aria-label="ערך חדש ב'+n+'" autocomplete="off"></form></div>'+
            (d.values.length?'<div class="inv-table-wrap"><table class="inv-table bud-bank"><thead><tr><th>ערך</th>'+bankHead(st)+'<th><span class="inv-sr">קישורים</span></th></tr></thead><tbody>'+
              d.values.map(v=>{const k=d.id+'|'+v.id,x=st.tag[k];return '<tr><td><b>'+esc(v.name)+'</b></td>'+bankCells(x,st)+'<td>'+(x?goLinks('data-tag="'+esc(k)+'"',true):'')+'</td></tr>';}).join('')+'</tbody></table></div>':'')+
            '</article>';}).join('')+'</div>'
        :'<p class="inv-none">כאן מוסיפים סיווג משלך, מעבר לקטגוריה, לצורך ולמותרות ולשוטף ולחד״פ. לכל סיווג יש ערכים, למשל "מי שילם": אני, בן או בת הזוג, משותף.</p>')+
        '<p class="inv-foot">כל סיווג מקבל עמודה בטבלת החודש וב"כל החיובים", בחירה בפס של החיובים המסומנים, סינון וחלוקה ב"מסקנות" ועמודה בייצוא לאקסל.</p>';
    }
    function labelCells(v,key){
      const subs=cats().get(v.cat)?.subs||[],sel=(k,label,inner)=>'<select data-k="'+k+'" data-focus="'+k+esc(key)+'" aria-label="'+label+': '+esc(key)+'">'+inner+'</select>';
      return '<td>'+sel('l-cat','קטגוריה',catOpts(v.cat,null))+'</td><td>'+(subs.length?sel('l-sub','תת קטגוריה',subOpts(v.cat,v.sub)):DASH)+'</td><td>'+sel('l-type','שוטף או חד״פ',opts(B.TYPES,v.type,null))+'</td><td>'+sel('l-need','מותרות או צורך',opts(B.NEEDS,v.need,null))+'</td>';
    }
    const LAB_HEAD='<th>קטגוריה</th><th>תת קטגוריה</th><th>שוטף / חד״פ</th><th>צורך</th>';
    function listShops(){
      const h=bg.history,L=B.learnedOf(bg).shops,s=ui.labQ.trim().toUpperCase(),all=Object.entries(L).sort((a,b)=>a[0]<b[0]?-1:1);
      if(!all.length)return '<p class="inv-none">עדיין לא נלמד דבר. סיווג של חיוב נזכר כאן לפי בית העסק, ואפשר גם להעלות את האקסל "פיננסים". בינתיים פועלים כללים כלליים: רשתות מזון, ביטוח, סלולר, מינויים נפוצים, דלק, מסעדות, וחיוב בחו״ל כטיול.</p>';
      const list=all.filter(([k,v])=>!s||(k+' '+catName(v.cat)+' '+subName(v.cat,v.sub)).toUpperCase().includes(s)),st=bankStats();
      return '<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table"><thead><tr><th>בית עסק</th>'+LAB_HEAD+bankHead(st)+'<th>מקור</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
        (list.map(([k,v])=>'<tr data-shop="'+esc(k)+'"><td class="bud-shop"><b><bdi>'+esc(k)+'</bdi></b>'+(st.shop[k]?goLinks('data-shop="'+esc(k)+'"',false):'')+'</td>'+labelCells(v,k)+bankCells(st.shop[k],st)+'<td>'+(Object.prototype.hasOwnProperty.call(bg.shops,k)?'שלי':v.firm?'מהאקסל':'גיליון ישן, יוצע לאישור')+'</td><td class="inv-row-tools"><button type="button" data-forget="'+esc(k)+'">מחיקה</button></td></tr>').join('')||'<tr><td colspan="7" class="bud-none">אין בית עסק כזה</td></tr>')+'</tbody></table></div>'+
        '<p class="inv-foot">שינוי כאן מעדכן גם את החיובים שסווגו לפיו.'+(h?' מהאקסל נקראו '+h.rows+' חיובים מסווגים ב־'+h.sheets+' גיליונות.':'')+'</p>';
    }
    function listWords(){
      const list=Object.entries(bg.words).sort((a,b)=>a[0]<b[0]?-1:1),st=bankStats();
      return '<form class="bud-add" data-form="word"><input id="budNewWord" maxlength="60" placeholder="מילה בשם בית העסק" aria-label="מילה בשם בית העסק" autocomplete="off"><select id="budNewWordCat" aria-label="קטגוריה למילה">'+catOpts('','קטגוריה')+'</select><button type="submit" class="invest-btn invest-primary">הוספת מילה</button></form>'+
        (list.length?'<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table"><thead><tr><th>מילה</th>'+LAB_HEAD+'<th>חיובים בכל החודשים</th><th>סה״כ '+(st.span===12?'ב־12 חודשים':'ב־'+st.span+' חודשים')+'</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
        list.map(([k,v])=>'<tr data-word="'+esc(k)+'"><td class="bud-shop"><b><bdi>'+esc(k)+'</bdi></b>'+(st.word[k]?goLinks('data-word="'+esc(k)+'"',false):'')+'</td>'+labelCells(v,k)+'<td>'+B.wordHits(bg,k)+'</td><td>'+(st.word[k]?ils(st.word[k].t):DASH)+'</td><td class="inv-row-tools"><button type="button" data-act="word-del">מחיקה</button></td></tr>').join('')+'</tbody></table></div>'
        :'<p class="inv-none">כל בית עסק שהמילה מופיעה בשמו יקבל את הקטגוריה, גם אם לא ראית אותו קודם.</p>')+
        '<p class="inv-foot">סיווג של בית עסק מסוים וסיווג מהאקסל קודמים למילה. מילה קודמת לכללים הכלליים של האתר, וכך אפשר לשנות אותם.</p>';
    }

    // ---------- edits ----------
    const mapRows=f=>({...bg,months:{...bg.months,[ui.month]:{...bg.months[ui.month],rows:rows().map(f)}}});
    // v079: the rows with these ids, in whatever month they are (the list of all the charges acts on several months).
    const mapIds=(ids,f)=>{const m={};for(const [k,x] of Object.entries(bg.months))m[k]=x.rows.some(r=>ids.has(r.id))?{...x,rows:x.rows.map(r=>ids.has(r.id)?f(r):r)}:x;return {...bg,months:m};};
    function edit(id,patch){
      const before=bg,r=B.setLabel(bg,id,patch);if(!r.row)return;
      commit(r.state);
      if(!r.row.cat)return;
      if(!r.spread)toast('נשמר לחיוב הזה בלבד');
      else toast('נשמר ל"'+r.row.name+'"'+(r.changed?', עודכנו עוד '+r.changed+' חיובים':'')+'. כך יסווג גם בקבצים הבאים.','רק לחיוב הזה',()=>commit(B.setLabel(before,id,patch,true).state));
    }
    function tagEdit(id,dim,val){
      const before=bg,r=B.setTag(bg,[id],dim,val);if(r.error)return void toast(r.error);
      commit(r.state);
      if(r.spread&&val)toast('נשמר לבית העסק'+(r.changed?', עודכנו עוד '+plural(r.changed,'חיוב אחד','חיובים'):'')+'. כך יסווג גם בקבצים הבאים.','רק לחיוב הזה',()=>commit(B.setTag(before,[id],dim,val,true).state));
    }
    function rowAct(id,act){
      const r=allRows().find(x=>x.id===id);if(!r)return;const one=new Set([id]);
      if(act==='ok'){if(!r.cat){toast('צריך לבחור קטגוריה קודם');return;}commit(mapIds(one,x=>({...x,ok:true})));}
      else{const v=act==='half'?.5:0;commit(mapIds(one,x=>({...x,share:x.share===v?1:v})));}
    }
    function bulk(patch,text){
      const ids=new Set(ui.sel);ui.sel.clear();
      commit(mapIds(ids,x=>{const n={...x,...patch};if('cat' in patch){const c=cats().get(n.cat);n.need=c.need;n.sub=cats().sub(c,n.sub)?.id||'';}if('cat' in patch||'type' in patch){n.how='mine';n.ok=!!n.cat;}return n;}),text+' ל־'+ids.size+' חיובים',true);
    }
    // ---------- v092: quick classification ----------
    // The charges that wait, one at a time: large buttons for the categories (the most used first, 1–9 on the keyboard),
    // Enter approves a suggestion, ← skips, → goes back, Esc closes. A choice is learned for the shop as in the table, so
    // other charges of that shop that still waited are classified too and are passed over.
    const quick={ids:[],at:0,sub:null,done:0,spread:0};
    const waits=r=>!!r&&r.share!==0&&!r.ok;
    const rowOf=id=>{for(const m of Object.values(bg.months)){const r=m.rows.find(x=>x.id===id);if(r)return r;}return null;};
    function catOrder(){
      const n={};for(const m of Object.values(bg.months))for(const r of m.rows)if(r.cat)n[r.cat]=(n[r.cat]||0)+1;
      return cats().list.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0));
    }
    function openQuick(list){
      quick.ids=list.filter(waits).map(r=>r.id);Object.assign(quick,{at:0,sub:null,done:0,spread:0});
      if(!quick.ids.length)return void toast('אין חיובים שמחכים לסיווג');
      opener=document.activeElement;q('budQuickOverlay').hidden=false;document.body.classList.add('schedule-open');drawQuick();
    }
    function closeQuick(){
      q('budQuickOverlay').hidden=true;document.body.classList.remove('schedule-open');render();
      if(quick.done)toast('סווגו '+plural(quick.done,'חיוב אחד','חיובים')+(quick.spread?'. עודכנו גם '+quick.spread+' חיובים של אותם בתי עסק':''));
      if(opener?.isConnected)opener.focus();
    }
    // Forward: the next charge that still waits. Back: the one before, as it is now.
    function moveQuick(step){
      quick.sub=null;
      if(step<0){quick.at=Math.max(0,quick.at-1);return drawQuick();}
      do quick.at++;while(quick.at<quick.ids.length&&!waits(rowOf(quick.ids[quick.at])));
      drawQuick();
    }
    function quickSet(patch){
      const id=quick.ids[quick.at],r=B.setLabel(bg,id,patch);if(!r.row)return;
      const was=rowOf(id);commit(r.state);
      if('cat' in patch){if(waits(was))quick.done++;quick.spread+=r.changed||0;}
    }
    function drawQuick(){
      const box=q('budQuickBody'),total=quick.ids.length,left=quick.ids.slice(quick.at).filter(id=>waits(rowOf(id))).length;
      q('budQuickMeta').textContent=quick.at<total?(quick.at+1)+' מתוך '+total+' · נשארו '+left:'';
      if(quick.at>=total){
        box.innerHTML='<div class="bq-done"><strong>'+(quick.done?'סווגו '+plural(quick.done,'חיוב אחד','חיובים'):'אין עוד חיובים שמחכים')+'</strong>'+(quick.spread?'<p>עודכנו גם '+quick.spread+' חיובים אחרים של אותם בתי עסק.</p>':'')+
          '<button type="button" class="tool-primary" data-quick="close">סיום</button></div>';
        box.querySelector('[data-quick="close"]').focus();return;
      }
      const r=rowOf(quick.ids[quick.at]);if(!r){quick.at++;return drawQuick();}
      const d=detail(r),c=r.cat?cats().get(r.cat):null,monthKey=Object.keys(bg.months).find(k=>bg.months[k].rows.includes(r))||'';
      const head='<div class="bq-card'+(waits(r)?'':' is-done')+'"><div class="bq-top"><b class="bq-name"><bdi>'+esc(r.name)+'</bdi></b><span class="bq-amt">'+ils2(r.share===0?r.cents:B.mine(r))+'</span></div>'+
        '<div class="bq-meta">'+dm(r.date)+' · '+esc(B.monthName(monthKey))+(manyCards()?' · '+cardTag(r.card):'')+(d?' · '+d:'')+'</div>'+
        (waits(r)?'':'<div class="bq-state">'+(r.share===0?'לא נכלל':'מסווג: <b>'+esc(catName(r.cat))+(r.sub?' / '+esc(subName(r.cat,r.sub)):'')+'</b>')+'</div>')+'</div>';
      let pick='';
      if(quick.sub&&c&&c.subs.length){
        pick='<h3 class="bq-h">תת קטגוריה ב'+esc(c.name)+'</h3><div class="bq-grid">'+c.subs.map((x,i)=>'<button type="button" class="bq-cat'+(r.sub===x.id?' is-on':'')+'" data-quick-sub="'+esc(x.id)+'">'+(i<9?'<i>'+(i+1)+'</i>':'')+esc(x.name)+'</button>').join('')+
          '<button type="button" class="bq-cat bq-plain" data-quick="next">בלי תת קטגוריה</button></div>';
      }else{
        pick=(waits(r)&&r.cat?'<div class="bq-suggest"><span>הצעה: <b>'+esc(catName(r.cat))+(r.sub?' / '+esc(subName(r.cat,r.sub)):'')+'</b></span><button type="button" class="tool-primary" data-quick="ok">אישור <kbd>Enter</kbd></button></div><h3 class="bq-h">או קטגוריה אחרת</h3>':'<h3 class="bq-h">קטגוריה</h3>')+
          '<div class="bq-grid">'+catOrder().map((x,i)=>'<button type="button" class="bq-cat'+(r.cat===x.id&&!waits(r)?' is-on':'')+'" data-quick-cat="'+esc(x.id)+'">'+(i<9?'<i>'+(i+1)+'</i>':'')+esc(x.name)+'</button>').join('')+'</div>';
      }
      box.innerHTML=head+pick+'<div class="bq-foot"><button type="button" class="invest-btn" data-quick="back"'+(quick.at?'':' disabled')+'>הקודם</button>'+
        '<button type="button" class="invest-btn" data-quick="half" aria-pressed="'+(r.share===.5)+'">½ החלק שלי</button>'+
        '<button type="button" class="invest-btn" data-quick="off" aria-pressed="'+(r.share===0)+'">לא לכלול</button>'+
        '<button type="button" class="invest-btn" data-quick="next">דלג <kbd>←</kbd></button></div>';
      (box.querySelector('[data-quick="ok"]')||box.querySelector('.bq-cat'))?.focus({preventScroll:true});
    }
    {
      const over=q('budQuickOverlay');
      over.addEventListener('pointerdown',e=>{if(e.target===over)closeQuick();});
      over.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,id=quick.ids[quick.at];
        if(d.quick==='close')closeQuick();
        else if(d.quick==='next')moveQuick(1);
        else if(d.quick==='back')moveQuick(-1);
        else if(d.quick==='ok'){const r=rowOf(id);if(r&&r.cat){commit(mapIds(new Set([id]),x=>({...x,ok:true})));quick.done++;}moveQuick(1);}
        else if(d.quick==='half'){commit(mapIds(new Set([id]),x=>({...x,share:x.share===.5?1:.5})));drawQuick();}
        else if(d.quick==='off'){const was=waits(rowOf(id));commit(mapIds(new Set([id]),x=>({...x,share:x.share===0?1:0})));if(was&&!waits(rowOf(id)))moveQuick(1);else drawQuick();}
        else if(d.quickCat!==undefined){quickSet({cat:d.quickCat});const c=cats().get(d.quickCat);if(c&&c.subs.length){quick.sub=d.quickCat;drawQuick();}else moveQuick(1);}
        else if(d.quickSub!==undefined){quickSet({sub:d.quickSub});moveQuick(1);}
      });
      over.addEventListener('keydown',e=>{
        if(e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
        const k=e.key;
        if(/^[1-9]$/.test(k)){const b=over.querySelectorAll('[data-quick-cat],[data-quick-sub]')[+k-1];if(b){e.preventDefault();b.click();}}
        else if(k==='Enter'&&!e.target.closest('button')){const b=over.querySelector('[data-quick="ok"]');if(b){e.preventDefault();b.click();}}
        else if(k==='ArrowLeft'){e.preventDefault();moveQuick(1);}
        else if(k==='ArrowRight'){e.preventDefault();moveQuick(-1);}
      });
    }
    function openLabels(lab){ui.lab=lab;ui.del=null;window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'labels'}}));}
    // Every edit of the lists: an error is said, anything else is saved and can be undone.
    function change(r,text){
      if(r.error){toast(r.error);return false;}
      ui.del=null;q('budToast').hidden=true;
      commit(r.state,text?text+(r.changed?', '+plural(r.changed,'עודכן חיוב אחד','חיובים עודכנו'):''):'',!!text);return true;
    }
    // A name typed in place: saved without redrawing, so the click that ended the typing still lands.
    function rename(t,r){
      if(r.error){t.value=t.defaultValue;toast(r.error);return;}
      const before=bg;bg=r.state;persist();t.value=t.defaultValue=B.clean(t.value);
      toast('השם עודכן','ביטול',()=>{bg=before;persist();render();});
    }
    const katOf=el=>el.closest('[data-kat]')?.dataset.kat,dimOf=el=>el.closest('[data-dim]')?.dataset.dim;
    function act(name,el){
      if(name==='cat-up'||name==='cat-down')return void change(B.moveCat(bg,katOf(el),name==='cat-up'?-1:1));
      if(name==='cat-del'||name==='sub-del'){
        const cat=katOf(el),sub=el.dataset.sub||'',u=B.usage(bg)[cat];
        if(sub?u?.subs[sub]:u){ui.del={cat,sub};render();q('budDelTo').focus();}
        else{const n=sub?subName(cat,sub):catName(cat);change(sub?B.removeSub(bg,cat,sub,''):B.removeCat(bg,cat,''),'"'+n+'" נמחקה');}
        return;
      }
      if(name==='del-no'){ui.del=null;render();return;}
      if(name==='del-go'){
        const to=q('budDelTo').value,{cat,sub}=ui.del;if(to==='?'){toast('צריך לבחור לאן להעביר');q('budDelTo').focus();return;}
        const n=sub?subName(cat,sub):catName(cat);change(sub?B.removeSub(bg,cat,sub,to):B.removeCat(bg,cat,to),'"'+n+'" נמחקה');return;
      }
      if(name==='dim-del'){const d=dims().find(x=>x.id===dimOf(el));if(d)change(B.removeDim(bg,d.id),'"'+d.name+'" נמחק');return;}
      if(name==='val-del'){const d=dims().find(x=>x.id===dimOf(el)),v=d?.values.find(x=>x.id===el.dataset.val);if(v)change(B.removeDimValue(bg,d.id,v.id,''),'"'+v.name+'" נמחק');return;}
      if(name==='word-del'){const w=el.closest('[data-word]').dataset.word;change(B.dropWord(bg,w),'המילה "'+w+'" נמחקה');return;}
      if(name==='dense'){ui.dense=!ui.dense;saveUi();render();return;}
      if(name==='file-other')pickFolder();
      else if(name==='file-stop'){file.stop().then(()=>toast('השמירה לקובץ הופסקה. הקובץ נשאר בתיקייה.'));}
      else if(name==='import')openImport();
      else if(name==='have')openImport('have');
      else if(['ok','half','off'].includes(name))rowAct(el.closest('tr[data-id]').dataset.id,name);
      else if(name==='approve'){const ids=new Set((ui.view==='charges'?allShown():shown()).filter(r=>!r.ok&&r.cat&&r.share!==0).map(r=>r.id));commit(mapIds(ids,x=>({...x,ok:true})),'אושרו '+ids.size+' הצעות',true);}
      else if(name==='all-more'){ui.allLimit+=300;render();}
      else if(name==='kat-open'){const k=el.closest('[data-kat]')?.dataset.kat;if(k!==undefined){ui.katOpen.has(k)?ui.katOpen.delete(k):ui.katOpen.add(k);render();}}
      else if(name==='quick')openQuick(ui.view==='charges'?inScope().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0):vis());
      else if(name==='all-reset'){Object.assign(ui,{allStatus:'all',allFrom:'',allTo:'',allCat:'',allBy:null,allQ:'',allLimit:300});ui.sel.clear();render();}
      else if(name==='all-by-off'){ui.allBy=null;ui.allLimit=300;ui.sel.clear();render();}
      else if(name==='bulk-half')bulk({share:.5},'נרשם חצי');
      else if(name==='bulk-off')bulk({share:0},'לא ייכלל');
      else if(name==='bulk-clear'){ui.sel.clear();render();}
      else if(name==='export-xlsx')exportXlsx();
      else if(name==='undo')undo();
      else if(name==='backup')backup();
      else if(name==='targets')openLabels('cats');
      else if(name==='restore')q('budRestoreFile').click();
      else if(name==='del-month'){if(!ui.month)return toast('אין חודש למחיקה');const m={...bg.months},n=B.monthName(ui.month);delete m[ui.month];ui.sel.clear();commit({...bg,months:m},n+' נמחק',true);}
      else if(name==='damaged-download')store.copies().length||store.isBlocked()?damaged():null;
      else if(name==='damaged-seen'){const c=store.copies();try{localStorage.setItem(KEY+'.damaged-seen',c[c.length-1]);}catch(_){}render();}
    }
    function damaged(){
      const c=store.copies(),text=store.isBlocked()?store.raw():store.read(c[c.length-1]);
      InvestAPI.download('anav-budget-damaged-'+todayIso()+'.txt',new Blob([text||''],{type:'text/plain'}));
      if(store.isBlocked()){store.unblock();render();}
    }
    function closeMenu(){q('budMenu').hidden=true;q('budMenuBtn').setAttribute('aria-expanded','false');}
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;const d=b.dataset;
      if(b.id==='budMenuBtn'){const open=q('budMenu').hidden;q('budMenu').hidden=!open;b.setAttribute('aria-expanded',String(open));if(open)q('budMenu').querySelector('button').focus();return;}
      if(b.id==='budFileBtn')fileClick();
      else if(b.id==='budImport')openImport();
      else if(d.act){closeMenu();act(d.act,b);}
      else if(d.go)goBank(d);
      else if(d.charges){try{openCharges(JSON.parse(d.charges));}catch(_){}}
      else if(d.cardBack!==undefined){ui.card=ui.cardBack;ui.cardBack='';ui.sel.clear();saveUi();render();}
      else if(d.showCard!==undefined){Object.assign(ui,{card:d.showCard,cardBack:'',filter:'all',cat:'',q:''});ui.sel.clear();saveUi();window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));render();}
      else if(d.cardOff!==undefined){ui.card='';ui.cardBack='';ui.sel.clear();saveUi();render();}
      else if(d.f){ui.filter=ui.filter===d.f&&d.f!=='all'?'all':d.f;render();}
      else if(d.cat!==undefined){ui.cat=ui.cat===d.cat?'':d.cat;render();}
      else if(d.sort){ui.sort=ui.sort[0]===d.sort?[d.sort,-ui.sort[1]]:[d.sort,d.sort==='amt'?-1:1];saveUi();render();}
      else if(d.lab){ui.lab=d.lab;ui.del=null;render();}
      else if(d.allStatus!==undefined){ui.allStatus=d.allStatus;if(d.allMonth!==undefined)ui.allFrom=ui.allTo=d.allMonth;ui.allLimit=300;ui.sel.clear();render();}
      else if(d.catMonth){ui.month=d.catMonth;ui.sel.clear();saveUi();render();}
      else if(d.open){ui.month=d.open;saveUi();Object.assign(ui,{filter:'all',cat:'',q:''});ui.sel.clear();window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));}
      else if(d.forget){const shops={...bg.shops};delete shops[d.forget];let history=bg.history;if(history&&history.shops[d.forget]){const s={...history.shops};delete s[d.forget];history={...history,shops:s};}commit(B.relabel({...bg,shops,history}),'"'+d.forget+'" נמחק מהסיווגים',true);}
    });
    root.addEventListener('change',e=>{
      const t=e.target,k=t.dataset.k,id=t.closest('tr[data-id]')?.dataset.id;
      // v083: the category, the chip and the search stay when the month or the card changes, so one category can be followed.
      if(t.id==='budMonth'){ui.month=t.value;ui.sel.clear();saveUi();render();}
      else if(t.id==='budCard'){ui.card=t.value;ui.cardBack='';ui.sel.clear();saveUi();render();}
      else if(k==='card-name'){
        // Saved without redrawing, like the category names, so the click that ended the typing still lands.
        const c=t.dataset.card,before=bg;bg=B.nameCard(bg,c,t.value).state;persist();t.value=t.defaultValue=bg.cardNames[c]||'';drawCardPick();
        toast(bg.cardNames[c]?'השם "'+bg.cardNames[c]+'" נשמר':'השם של הכרטיס נמחק','ביטול',()=>{bg=before;persist();render();});
      }
      else if(t.id==='budAll'){for(const r of (ui.view==='charges'?allShown().slice(0,ui.allLimit):shown()))t.checked?ui.sel.add(r.id):ui.sel.delete(r.id);render();}
      else if(t.id==='budFile'||t.id==='budRestoreFile')return;
      else if(t.id==='budAllFrom'||t.id==='budAllTo'){ui[t.id==='budAllFrom'?'allFrom':'allTo']=t.value;ui.allLimit=300;ui.sel.clear();render();}
      else if(t.id==='budCmpA'||t.id==='budCmpB'){ui[t.id==='budCmpA'?'cmpA':'cmpB']=t.value;render();}
      else if(t.id==='budAllCat'){ui.allCat=t.value;ui.allLimit=300;ui.sel.clear();render();}
      else if(t.dataset.set){const v=Number(t.value);if(t.value!==''&&Number.isFinite(v)&&v>=0&&v<=1e7)commit({...bg,settings:{...bg.settings,[t.dataset.set]:v}});else render();}
      else if(k==='sel'){t.checked?ui.sel.add(id):ui.sel.delete(id);render();}
      else if(k==='bulk-cat'&&t.value)bulk({cat:t.value},'נשמר '+catName(t.value));
      else if(k==='bulk-type'&&t.value)bulk({type:t.value},'נשמר '+(t.value==='חדפ'?'חד״פ':t.value));
      else if(id&&k==='tag'){if(t.value===EDIT){render();openLabels('dims');}else tagEdit(id,t.dataset.dim,t.value);}
      else if(k==='bulk-tag'&&t.value){const d=dims().find(x=>x.id===t.dataset.dim),ids=new Set(ui.sel),v=t.value===NONE?'':t.value;if(!d)return;ui.sel.clear();
        commit(B.setTag(bg,ids,d.id,v,true).state,(v?'נשמר "'+d.values.find(x=>x.id===v).name+'"':'נמחק '+d.name)+' ל־'+ids.size+' חיובים',true);}
      else if(id&&['type','need','cat','sub'].includes(k)){if(t.value===EDIT){render();openLabels('cats');}else edit(id,{[k]:t.value});}
      else if(k==='cat-name')rename(t,B.editCat(bg,katOf(t),{name:t.value}));
      else if(k==='dim-name')rename(t,B.editDim(bg,dimOf(t),{name:t.value}));
      else if(k==='val-name')rename(t,B.renameDimValue(bg,dimOf(t),t.dataset.val,t.value));
      else if(k==='dim-shop')change(B.editDim(bg,dimOf(t),{shop:t.checked}),t.checked?'מעכשיו לפי בית העסק':'מעכשיו לכל חיוב בנפרד');
      else if(k==='sub-name')rename(t,B.renameSub(bg,katOf(t),t.dataset.sub,t.value));
      else if(k==='cat-need')change(B.editCat(bg,katOf(t),{need:t.value}),'ברירת המחדל עודכנה');
      else if(k==='cat-once')change(B.editCat(bg,katOf(t),{once:t.checked}));
      else if(k==='cat-target'){
        const v=t.value.trim(),n=Number(v);
        if(v!==''&&!(Number.isFinite(n)&&n>=0&&n<=1e7)){toast('יעד לא תקין');render();return;}
        change(B.setTarget(bg,katOf(t),v===''?0:Math.round(n*100)),v===''||n===0?'היעד הוסר':'היעד נשמר');
      }
      else if(k?.startsWith('l-')){
        const tr=t.closest('tr'),patch={[k.slice(2)]:t.value};
        if(tr.dataset.shop)change(B.setShop(bg,tr.dataset.shop,patch),'"'+tr.dataset.shop+'" עודכן');
        else change(B.setWord(bg,tr.dataset.word,patch),'"'+tr.dataset.word+'" עודכן');
      }
    });
    root.addEventListener('toggle',e=>{if(e.target.matches('.bud-limits'))ui.limits=e.target.open;},true);
    root.addEventListener('input',e=>{if(e.target.id==='budSearch'){ui.q=e.target.value;render();}else if(e.target.id==='budLabSearch'){ui.labQ=e.target.value;render();}else if(e.target.id==='budAllSearch'){ui.allQ=e.target.value;ui.allLimit=300;render();}});
    root.addEventListener('submit',e=>{
      const kind=e.target.dataset.form;if(!kind)return;e.preventDefault();
      const i=e.target.querySelector('input'),v=B.clean(i.value);
      if(kind==='cat'){if(change(B.addCat(bg,v),v?'"'+v+'" נוספה':'')){root.querySelector('.bud-kats').lastElementChild.scrollIntoView({block:'nearest'});q('budNewCat').focus({preventScroll:true});}}
      else if(kind==='sub'){if(v)change(B.addSub(bg,katOf(i),v),'"'+v+'" נוספה');}
      else if(kind==='dim'){if(change(B.addDim(bg,v),v?'"'+v+'" נוסף. עכשיו מוסיפים לו ערכים':'')){const a=root.querySelector('.bud-kats')?.lastElementChild;a?.scrollIntoView({block:'nearest'});a?.querySelector('[data-form="dimval"] input')?.focus({preventScroll:true});}}
      else if(kind==='dimval'){const d=dimOf(i);if(v&&change(B.addDimValue(bg,d,v),'"'+v+'" נוסף'))root.querySelector('[data-dim="'+CSS.escape(d)+'"] [data-form="dimval"] input')?.focus();}
      else if(kind==='word'){
        const r=B.setWord(bg,v,{cat:q('budNewWordCat').value});
        if(r.error)toast(r.error);else{const n=B.wordHits(r.state,r.word);change(r,'"'+r.word+'" נוספה'+(n?', '+plural(n,'חיוב אחד סווג לפיה','חיובים סווגו לפיה'):''));q('budNewWord').focus();}
      }
    });
    // Enter ends the typing of a name.
    root.addEventListener('keydown',e=>{
      if(!['cat-name','sub-name','card-name','dim-name','val-name'].includes(e.target.dataset?.k))return;
      if(e.key==='Enter'){e.preventDefault();e.target.blur();}
      else if(e.key==='Escape'){e.target.value=e.target.defaultValue;e.target.blur();}
    });
    document.addEventListener('pointerdown',e=>{if(!q('budMenu').hidden&&!e.target.closest('#budMenu,#budMenuBtn'))closeMenu();});
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      if(!q('budImpOverlay').hidden){e.preventDefault();closeImport();}
      else if(!q('budQuickOverlay').hidden){e.preventDefault();closeQuick();}
      else if(!q('budMenu').hidden){closeMenu();q('budMenuBtn').focus();}
    });
    window.addEventListener('anav:budget-view',e=>{ui.view=e.detail.view;render();});
    window.addEventListener('anav:currency-display',render);
    window.addEventListener('storage',e=>{
      if(e.key!==KEY&&e.key!==null)return;
      const next=store.sync(bg);if(!next)return;
      bg=next;undos.reset(bg);q('budToast').hidden=true;file?.save();render(); // an open "undo" was made against what is no longer there
    });

    // ---------- import ----------
    let imp=null;
    function openImport(at){opener=document.activeElement;imp=null;drawImport();q('budImpOverlay').hidden=false;document.body.classList.add('schedule-open');
      if(at==='have'){const h=q('budHave');h.focus({preventScroll:true});h.scrollIntoView({block:'start'});}else q('budPick').focus();}
    function closeImport(){q('budImpOverlay').hidden=true;document.body.classList.remove('schedule-open');imp=null;if(opener?.isConnected)opener.focus();}
    async function read(list){
      q('budFiles').innerHTML='<p class="inv-muted">קורא…</p>';q('budGo').disabled=true;
      const files=[];
      for(const f of list){try{files.push({name:f.name,sheets:await BudgetImport.open(await f.arrayBuffer())});}catch(e){files.push({name:f.name,error:e.message||'לא ניתן לקרוא'});}}
      imp=BudgetImport.plan(files,bg);drawImport();
    }
    // The state as it will be if the preview is confirmed.
    function planned(){
      let s=imp.history?B.relabel({...bg,history:imp.history}):bg,kept=0,n=0,last='';
      for(const p of imp.statements)if(!p.skip){const r=B.addStatement(s,p.s,{pending:p.pending});s=r.state;kept+=r.kept;n+=r.rows.length;last=p.s.period;p.result=r;}
      return {state:s,kept,n,last};
    }
    function drawImport(){
      const go=q('budGo'),box=q('budFiles');q('budHaveBox').innerHTML=have();
      if(!imp){box.innerHTML='';go.disabled=true;go.textContent='ייבוא';return;}
      const todo=imp.statements.filter(p=>!p.skip);if(todo.length||imp.history)planned();
      box.innerHTML=(imp.history?'<article class="bud-file"><header><b>האקסל "פיננסים"</b><span class="bud-how ok">ילמד</span></header><p>'+imp.history.rows+' חיובים מסווגים ב־'+imp.history.sheets+' גיליונות. הסיווגים יחולו על הקבצים של חברת האשראי. הסכומים עצמם לא מיובאים משם.</p></article>':'')+
        imp.statements.map((p,i)=>{
          const s=p.s,n=s.sections,t=s.totals,cur=bg.months[s.period]?.cards?.[s.card],wait=p.result?p.result.rows.filter(r=>!r.ok).length:0;
          return '<article class="bud-file'+(s.matches===false?' is-bad':'')+'"><header><b>'+esc(B.monthName(s.period))+' · '+s.issuer+' '+ltr(esc(s.card))+'</b><span class="bud-how '+(p.skip?'rev">'+esc(p.skip):s.matches===false?'up">הסכום לא תואם לסך שבקובץ':s.matches===null?'rev">אין בקובץ סך להשוואה':'ok">הסכום תואם לסך שבקובץ')+'</span></header>'+
            '<p class="inv-muted"><bdi>'+esc(p.file)+'</bdi>'+(s.chargeDate?' · חיוב '+dm(s.chargeDate):'')+(s.final?'':' · החיוב לא סופי'+(s.asOf?', נכון ל־'+dm(s.asOf):''))+'</p>'+
            (p.skip?'':'<dl><dt>עסקאות למועד החיוב</dt><dd>'+n.regular.length+'</dd><dd>'+ils2(t.regular)+'</dd><dt>חויבו מחוץ למועד (חו״ל ומיידי)</dt><dd>'+n.immediate.length+'</dd><dd>'+ils2(t.immediate)+'</dd><dt class="inv-muted">טרם נקלטו</dt><dd class="inv-muted">'+n.pending.length+'</dd><dd class="inv-muted">'+ils2(t.pending)+'</dd><dt><b>סה״כ חיובים</b></dt><dd><b>'+(n.regular.length+n.immediate.length+(p.pending?n.pending.length:0))+'</b></dd><dd><b>'+ils2(t.regular+t.immediate+(p.pending?t.pending:0))+'</b></dd></dl>'+
            (n.pending.length?'<label class="bud-check"><input type="checkbox" data-pend="'+i+'"'+(p.pending?' checked':'')+'> לכלול גם עסקאות שטרם נקלטו</label>':'')+
            '<p>'+(cur?'החודש כבר קיים ויוחלף בגרסה הזו'+(p.result?.removed?' ('+p.result.removed+' חיובים שאינם בקובץ החדש יוסרו)':'')+'. הסיווגים שלך יישמרו. ':'')+(wait?wait+' חיובים ימתינו לבדיקה.':'כל החיובים סווגו.')+'</p>'+
            (s.problems.length?'<p class="inv-neg">'+s.problems.slice(0,6).map(esc).join('<br>')+(s.problems.length>6?'<br>ועוד '+(s.problems.length-6):'')+'</p>':''))+'</article>';}).join('')+
        imp.bad.map(b=>'<article class="bud-file is-bad"><header><b><bdi>'+esc(b.file)+'</bdi></b></header><p>'+esc(b.message)+'</p></article>').join('');
      go.disabled=!todo.length&&!imp.history;go.textContent=todo.length>1?'ייבוא '+todo.length+' חודשים':todo.length?'ייבוא':imp.history?'לימוד הסיווגים':'ייבוא';
    }
    function confirmImport(){
      if(!imp)return;
      const r=planned(),learned=!!imp.history;
      if(r.last)Object.assign(ui,{month:r.last,filter:'all',cat:'',q:''});
      ui.sel.clear();saveUi();closeImport();
      if(r.last)window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));
      commit(r.state,(r.n?'נקלטו '+r.n+' חיובים':'')+(r.kept?', '+r.kept+' סיווגים שלך נשמרו':'')+(learned?(r.n?'. ':'')+'הסיווגים מהאקסל נלמדו':''),true);
    }
    const over=q('budImpOverlay');
    over.addEventListener('click',e=>{
      if(e.target.closest('[data-bud-close]'))closeImport();
      else if(e.target.closest('#budPick'))q('budFile').click();
      else if(e.target.closest('#budGo'))confirmImport();
    });
    over.addEventListener('pointerdown',e=>{if(e.target===over)closeImport();});
    over.addEventListener('change',e=>{const i=e.target.dataset.pend;if(i!==undefined){imp.statements[+i].pending=e.target.checked;drawImport();over.querySelector('[data-pend="'+i+'"]')?.focus();}});
    for(const ev of ['dragover','dragleave','drop'])q('budDrop').addEventListener(ev,e=>{e.preventDefault();q('budDrop').classList.toggle('is-over',ev==='dragover');if(ev==='drop'&&e.dataTransfer.files.length)read([...e.dataTransfer.files]);});
    q('budFile').addEventListener('change',e=>{const f=[...e.target.files];e.target.value='';if(f.length)read(f);});

    // ---------- export, backup, restore ----------
    function exportXlsx(){
      const keys=months();if(!keys.length)return toast('אין מה לייצא');
      const N=c=>({n:c/100}),sheets=keys.map(k=>({name:B.monthName(k),rows:[['תאריך','בית עסק','סכום בשקלים','שוטף\\חד"פ','מותרות או צורך','קטגוריה','תת קטגוריה','הערה','כרטיס',...dims().map(d=>d.name)],
        ...bg.months[k].rows.filter(r=>r.share!==0).sort((a,b)=>B.mine(b)-B.mine(a)).map(r=>[{d:r.date},r.name,N(B.mine(r)),r.type,r.need,r.cat?catName(r.cat):'',subName(r.cat,r.sub),[r.inst?'תשלום '+r.inst.n+' מתוך '+r.inst.of:'',r.origCur&&r.origCur!=='₪'&&r.orig!==null?r.orig+' '+r.origCur:'',r.share===.5?'חצי מתוך '+NF2.format(r.cents/100):''].filter(Boolean).join(', '),cardText(r.card),...dims().map(d=>tagName(r,d))])]}));
      const S=keys.map(k=>B.summary(bg.months[k].rows,bg.settings));
      const line=(t,f)=>[t,...S.map(f)];
      sheets.unshift({name:'סיכום',rows:[['מדד',...keys.map(B.monthName)],line('סהכ חיובים',s=>N(s.total)),line('מותרות',s=>N(s.need['מותרות']||0)),...Object.keys(TILES).filter(tile).map(k=>[tile(k).name,...keys.map(m=>N(sumOf(bg.months[m].rows,tile(k).has)))]),line('חדפ',s=>N(s.type['חדפ']||0)),line('שוטף',s=>N(s.type['שוטף']||0)),
        line('הוצאות קטנות, סכום',s=>N(s.small)),line('הוצאות קטנות, מתוך החיובים',s=>s.smallPct===null?'':{p:s.smallPct/100}),[],['קטגוריה'],...cats().list.map(c=>line(c.name,s=>s.cat[c.id]?N(s.cat[c.id]):'')),
        ...dims().flatMap(d=>{const by=keys.map(k=>{const o={};for(const r of bg.months[k].rows)if(r.share!==0){const v=r.tags?.[d.id]||NONE;o[v]=(o[v]||0)+B.mine(r);}return o;});
          return [[],[d.name],...[...d.values,{id:NONE,name:'בלי '+d.name}].map(v=>[v.name,...by.map(o=>o[v.id]?N(o[v.id]):'')])];}),
        ...(cardsAll().length>1?(P=>[[],['כרטיס'],...cardsAll().map(x=>[cardText(x.card),...P.map(p=>p[x.card]?N(p[x.card].total):'')])])(keys.map(k=>B.byCard(bg.months[k].rows,bg.settings))):[])]});
      InvestAPI.download('anav-budget-'+todayIso()+'.xlsx',InvestAPI.xlsx(sheets));
    }
    function backup(){InvestAPI.download('anav-budget-'+todayIso()+'.json',new Blob([JSON.stringify({format:'anav-budget-backup',version:1,exportedAt:new Date().toISOString(),budget:bg},null,1)],{type:'application/json'}));}
    // v074: also takes the budget part of a whole-site backup. mode: 'ask' (default), 'check' (validate and count only), 'apply'.
    function restoreBackup(d,mode='ask'){
      if(d?.format==='anav-site-backup')d=d.budget;
      if(d?.format!=='anav-budget-backup'||!isObj(d.budget))throw Error('זה לא קובץ גיבוי של ניהול התקציב');
      const next=B.normalize(d.budget),count={months:Object.keys(next.months).length,rows:B.countRows(next)};
      if(mode==='check')return count;
      if(mode==='ask'&&!confirm('לשחזר '+count.months+' חודשים ו־'+count.rows+' חיובים? הנתונים הנוכחיים יוחלפו (עותק שלהם נשמר בדפדפן).'))return null;
      try{localStorage.setItem(PREV_KEY,JSON.stringify({savedAt:new Date().toISOString(),budget:bg}));}catch(_){}
      ui.sel.clear();commit(next,'הגיבוי שוחזר',true);
      return count;
    }
    q('budRestoreFile').addEventListener('change',async e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      try{restoreBackup(JSON.parse(await f.text()));}
      catch(err){toast('השחזור נכשל: '+(err.message||'קובץ לא תקין'));}
    });
    ui.view=root.querySelector('.invest-view:not([hidden])')?.dataset.view||'month';
    // v089: the month shown and whether the saved data is damaged, for the badges on the tabs (98-tab-badges.js).
    BudgetAPI={get state(){return bg;},get month(){return ui.month;},damaged:()=>{if(store.isBlocked())return true;const c=store.copies();return c.length>0&&c[c.length-1]!==store.read(KEY+'.damaged-seen');},file:()=>file?file.status():null,onChange:f=>hooks.push(f),restoreBackup,toast,
      charges:o=>openCharges(o),
      show:({month,filter,act})=>{
        if(month&&bg.months[month]){ui.month=month;saveUi();}
        // The home page speaks of all the cards together. v082: the card chosen before is kept (cardBack), not erased.
        if(ui.card)ui.cardBack=ui.card;
        Object.assign(ui,{filter:filter||'all',cat:'',q:'',card:''});ui.sel.clear();saveUi();render();
        if(act==='import')openImport();
        else if(act==='quick')openQuick(allRows().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0));
      }};
    render();
    if(file){
      fileStatus(file.status());
      file.start(loaded.status==='ok'||loaded.status==='empty').catch(()=>{});
      // Another computer may have written meanwhile.
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&['ok','missing','error'].includes(file.status().state))file.sync();});
      window.addEventListener('beforeunload',e=>{const s=file.status();if(s.state==='ok'&&s.pending){e.preventDefault();e.returnValue='';}});
    }else q('budFileBtn').hidden=true;
  })();
