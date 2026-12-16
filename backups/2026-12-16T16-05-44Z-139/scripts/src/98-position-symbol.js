  // v136: the symbol of the position calculator (pure part: 97-position-quote.js). Optional: without a symbol the calculator
  // is as before. Picking one sets the market, the entry price and the dollar rate through MarketData and /api/market, and
  // shows the source and time of each next to its field. A number the user typed is never replaced by a refresh: the newer
  // price is offered on the same line instead. The account size follows the investments while it is the number they gave.
  // Kept in states.position: symbol, and auto = {entry, fx, account}, the last numbers the site filled (saved with the rest).
  const positionSymbol=(()=>{
    const s=()=>states.position;
    const pq={symbol:'',market:'',status:'idle',quote:null,fx:null,pending:{},seq:0,fetching:false};
    const ac={open:false,idx:0,items:[]};
    const field=id=>configs.position.fields.find(f=>f[0]===id);
    const START_ACCOUNT=field('account')[5];
    const isUsd=()=>positionMarkets[s().market]?.cur==='USD';
    const kind=()=>MarketData.kindOf(s().symbol,s().market);
    const auto=()=>{const st=s();if(!st.auto||typeof st.auto!=='object')st.auto={};return st.auto;};
    const roundPrice=v=>Number(v>=1?v.toFixed(4):v.toPrecision(6));
    function log(){
      const A=typeof InvestAPI!=='undefined'?InvestAPI:null;
      return {holdings:A?.calc?.holdings||[],instruments:A?.pf?.instruments||{},transactions:A?.pf?.transactions||[]};
    }
    // Writes a number the site found. Through changeValue when the calculator is on show, so every control follows.
    function put(id,v){
      const f=field(id);if(!f||!Number.isFinite(v))return;
      const val=clamp(v,f[2],f[3]);
      if(active==='position'&&q('number-'+id))changeValue(id,val,'quote');
      else s()[id]=val;
      auto()[id]=s()[id];
    }
    // A new instrument keeps the shape of the plan: a stop or a target set as a price keeps its distance from the entry.
    function putEntry(price,keepShape){
      if(!keepShape){put('entry',price);return;}
      const st=s(),p=positionPlan(st);
      const f=field('entry'),entry=clamp(price,f[2],f[3]);
      const next=positionPlan({...st,entry,stopBy:'pct',stop:p.stopPct,target:'rr',rr:p.rr});
      st.entry=entry;auto().entry=entry;
      if(positionModeOf(st,'stop')==='price'){const g=field('stopPrice');st.stopPrice=clamp(positionModeValue(next,'stopPrice'),g[2],g[3]);}
      if(positionModeOf(st,'target')==='price'){const g=field('tpPrice');st.tpPrice=clamp(positionModeValue(next,'tpPrice'),g[2],g[3]);}
      if(active==='position'){renderControls();renderResults();}
      saveState();
    }
    // ---------- the lines next to the fields ----------
    function lineFor(id){
      const st=s(),now=Date.now();
      if(id==='account'){
        const a=auto().account;
        if(!Number.isFinite(a)||!PositionQuote.mayReplace(st.account,a))return null;
        return {text:'מההשקעות',title:'שווי התיק מאזור ההשקעות. אחרי שינוי ידני הוא כבר לא מתעדכן לבד.'};
      }
      if(!st.symbol)return null;
      if(id==='fx'&&!isUsd())return null;
      const pend=pq.pending[id];
      if(Number.isFinite(pend)){
        const t=id==='fx'?positionPrice(pend,'₪'):positionPrice(pend,positionMarkets[st.market].sign);
        return {text:'עדכני ⁦'+t+'⁩ · להחליף',title:'הערך שבשדה הוקלד ידנית ולכן לא הוחלף. לחיצה מחליפה אותו במחיר העדכני.',act:'apply',cls:'is-offer'};
      }
      if(id==='entry'){
        if(pq.status==='loading')return {text:PositionQuote.MESSAGES.loading(st.symbol),cls:'is-wait'};
        if(pq.status!=='ok')return pq.status==='idle'?null:{text:PositionQuote.MESSAGES[pq.status](st.symbol),cls:'is-miss',act:'retry',title:PositionQuote.MESSAGES[pq.status](st.symbol)+' · לחיצה מנסה שוב'};
        if(!PositionQuote.mayReplace(st.entry,auto().entry))return {text:'הוקלד ידנית',title:'מחיר הכניסה הוקלד ידנית ולכן לא מתעדכן. לחיצה מחזירה את המחיר מהשוק.',act:'retry',cls:'is-typed'};
        const d=PositionQuote.describe(pq.quote,kind(),now,MarketData.SOURCES,MarketData.isStale);
        return d&&{text:d.text,title:d.title+' · לחיצה מרעננת',act:'retry',cls:d.stale?'is-stale':''};
      }
      if(id==='fx'){
        if(!pq.fx||!PositionQuote.mayReplace(st.fx,auto().fx))return null;
        const d=PositionQuote.describe(pq.fx,'fx',now,MarketData.SOURCES,MarketData.isStale);
        return d&&{text:d.text,title:d.title,cls:d.stale?'is-stale':''};
      }
      return null;
    }
    // ---------- v138: who the symbol is, at the head of the hero ----------
    // The name, the exchange and the logo come from /api/market?profile= once per symbol (kept for the session; a miss is
    // asked again after a minute). Until they come, the head is a blurred placeholder in the shape of what will be there.
    // The price is not repeated here (it is the entry, on the ladder); only the day's move, which is shown nowhere else.
    const prof={cache:new Map(),pending:new Set()};
    const profileKey=()=>s().symbol+'|'+kind();
    // A logo drawn in white for dark pages would vanish on the light tile. Its pixels are measured once: a logo with a clear
    // background whose drawn part is light gets a dark tile (a logo on its own opaque square keeps the light one).
    function logoIsLight(src){
      return new Promise(done=>{
        const img=new Image();
        img.onload=()=>{try{
          const n=32,c=document.createElement('canvas');c.width=c.height=n;
          const g=c.getContext('2d');g.drawImage(img,0,0,n,n);
          const d=g.getImageData(0,0,n,n).data;let sum=0,w=0,clear=0;
          for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;if(a<.2){clear++;continue;}sum+=a*(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);w+=a;}
          done(clear>n*n*.15&&w>0&&sum/w>200);
        }catch(_){done(false);}};
        img.onerror=()=>done(false);img.src=src;
      });
    }
    async function fetchProfile(){
      const sym=s().symbol;if(!sym)return;
      const id=profileKey(),old=prof.cache.get(id);
      if(prof.pending.has(id)||old&&(!old.miss||Date.now()-old.at<60000))return;
      prof.pending.add(id);
      let body=null;
      try{const r=await fetch('/api/market?profile='+encodeURIComponent(sym)+(kind()==='crypto'?'&kind=crypto':''));if(r.ok)body=await r.json();}catch(_){}
      prof.pending.delete(id);
      const str=v=>typeof v==='string'?v.slice(0,120):'';
      const logo=str(body?.logo)&&/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(body.logo)?body.logo:'';
      const light=logo?await logoIsLight(logo):false;
      prof.cache.set(id,{name:str(body?.name),exchange:str(body?.exchange),logo,light,miss:!body||!body.name&&!logo,at:Date.now()});
      hero();
    }
    function hero(){
      const el=q('heroIdentity');if(!el)return;
      const st=s(),sym=active==='position'?st.symbol||'':'';
      if(!sym){if(!el.hidden){el.hidden=true;el.innerHTML='';el.dataset.key='';}return;}
      const pf=prof.cache.get(profileKey());
      if(!pf)fetchProfile();
      const quote=pq.symbol===sym?pq.quote:null;
      const loading=!pf||pq.status==='loading'&&!quote;
      const short=sym.replace(/:TASE$/,''),mono=short.replace(/[^A-Z0-9]/g,'').slice(0,short.length>3?2:3)||'?';
      const day=quote&&quote.price>0&&quote.previousClose>0?100*(quote.price/quote.previousClose-1):null;
      const name=pf?.name||'',where=pf?.exchange||(positionMarkets[st.market]?.label||'');
      const missing=!loading&&!name&&!quote;
      const sub=missing?(pq.status==='offline'?'אין חיבור · אין נתונים על הסימול':'לא נמצאו נתונים על הסימול'):[name,where].filter(Boolean).join(' · ');
      const key=[sym,loading,pf?.logo?pf.logo.length:0,sub,day===null?'':day.toFixed(2)].join('|');
      el.hidden=false;
      if(el.dataset.key===key)return;
      const was=el.dataset.state;
      el.dataset.key=key;el.dataset.state=loading?'loading':missing?'missing':'ready';
      const logo=pf?.logo?`<img src="${pf.logo}" alt="" decoding="async">`:`<span class="hero-id-mono" aria-hidden="true">${escapeHtml(mono)}</span>`;
      const move=day===null?'':`<span class="hero-id-day ${day>0.005?'is-up':day<-0.005?'is-down':''}" title="השינוי היום, מול סגירה קודמת"><bdi dir="ltr">${day>0?'+':day<0?'−':''}${escapeHtml(Math.abs(day).toFixed(2))}%</bdi> היום</span>`;
      el.innerHTML=`<span class="hero-id-logo${pf?.light?' is-light':''}">${logo}</span><span class="hero-id-text"><b dir="ltr">${escapeHtml(short)}</b>`+
        `<small>${loading?'<i class="hero-id-bar"></i>':escapeHtml(sub)}</small></span>${loading?'':move}`;
      el.setAttribute('aria-label',loading?'טוען נתונים על '+short:short+(sub?', '+sub:''));
      el.setAttribute('aria-busy',String(loading));
      if(was==='loading'&&!loading&&typeof motionAllowed==='function'&&motionAllowed())
        el.animate([{filter:'blur(6px)',opacity:.4},{filter:'blur(0)',opacity:1}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    function paint(){
      hero();
      if(active!=='position')return;
      const root=q('controlsBody');if(!root)return;
      for(const id of ['account','entry','fx']){
        const heading=root.querySelector('[data-field="'+id+'"] .field-heading');if(!heading)continue;
        let el=heading.querySelector('.pos-quote');const L=lineFor(id);
        if(!L){el?.remove();continue;}
        if(!el){el=document.createElement('button');el.type='button';el.className='pos-quote';el.dataset.pq=id;heading.querySelector('label')?.after(el);}
        el.textContent=L.text;el.title=L.title||L.text;el.className='pos-quote'+(L.cls?' '+L.cls:'');
        el.dataset.act=L.act||'';el.tabIndex=L.act?0:-1;el.setAttribute('aria-disabled',String(!L.act));
      }
    }
    // ---------- prices ----------
    async function fetchQuote(opts={}){
      const st=s(),symbol=st.symbol,market=st.market;if(!symbol)return;
      const seq=++pq.seq;pq.symbol=symbol;pq.market=market;
      const k=MarketData.kindOf(symbol,market),now=Date.now(),A=typeof InvestAPI!=='undefined'?InvestAPI:null;
      // The portfolio's own quotes are used while they are fresh; nothing is written back to them.
      const held=A?.mk?.quotes?.[symbol],heldFx=A?.mk?.fx?.USDILS;
      const useHeld=!opts.force&&held&&!MarketData.needsRefresh(held,k,now)&&(A.pf?.instruments?.[symbol]?.market||market)===market;
      const useFx=!opts.force&&heldFx&&!MarketData.needsRefresh(heldFx,'fx',now);
      let quote=useHeld?held:null,fx=useFx?heldFx:null,status=useHeld?'ok':'loading';
      if(!useHeld||(!useFx&&isUsd())){
        if(!useHeld){pq.status='loading';pq.quote=null;paint();}
        try{
          const r=await MarketData.refresh({instruments:{[symbol]:{market}}},{quotes:{},fx:{}},{symbols:useHeld?[]:[symbol],fx:isUsd()&&!useFx,force:true});
          if(seq!==pq.seq)return;
          if(!useHeld){quote=r.market.quotes[symbol]||null;status=PositionQuote.outcome(r.report,symbol,r.market.stockProvider,typeof navigator!=='undefined'?navigator.onLine:true);}
          if(!fx)fx=r.market.fx.USDILS||null;
        }catch(e){if(seq!==pq.seq)return;if(!useHeld)status=typeof navigator!=='undefined'&&navigator.onLine===false?'offline':'none';}
      }
      if(seq!==pq.seq||s().symbol!==symbol||s().market!==market)return;
      pq.status=quote?'ok':status==='ok'?'none':status;pq.quote=quote;pq.fx=fx;pq.pending={};
      const pick=!!opts.pick;
      if(quote&&quote.price>0){
        const price=roundPrice(quote.price);
        if(pick||opts.retake||PositionQuote.mayReplace(s().entry,auto().entry))putEntry(price,pick);
        else if(Math.abs(price-s().entry)>1e-9)pq.pending.entry=price;
      }
      if(isUsd()&&fx&&fx.rate>0){
        const rate=Number(fx.rate.toFixed(4)),a=auto().fx;
        if(pick||!Number.isFinite(a)||PositionQuote.mayReplace(s().fx,a))put('fx',rate);
        else if(Math.abs(rate-s().fx)>1e-9)pq.pending.fx=rate;
      }
      saveState();paint();
    }
    // ---------- the account size ----------
    function fillAccount(){
      const A=typeof InvestAPI!=='undefined'?InvestAPI:null;if(!A?.calc)return;
      const v=PositionQuote.portfolioValue(A.calc,Date.now(),MarketData.isStale,(x,m)=>MarketData.kindOf(x,m));
      if(!v.fresh)return;
      const st=s(),f=field('account'),val=clamp(Math.round(v.ils/100),f[2],f[3]);
      if(!PositionQuote.mayFillAccount(st.account,auto().account,START_ACCOUNT))return;
      if(val!==st.account)put('account',val);else auto().account=val;
      saveState();paint();
    }
    // ---------- the field ----------
    function html(){
      const v=escapeHtml(s().symbol||'');
      return '<div class="pos-sym"><label for="positionSymbol">סימול</label><div class="pos-sym-box">'+
        '<input id="positionSymbol" type="text" value="'+v+'" dir="ltr" autocomplete="off" spellcheck="false" autocapitalize="characters" enterkeyhint="done" placeholder="לא חובה" '+
        'role="combobox" aria-autocomplete="list" aria-controls="positionSymbolList" aria-expanded="false" title="סימול הנייר. בחירה ממלאת את השוק, מחיר הכניסה ושער הדולר. אפשר להשאיר ריק.">'+
        '<ul class="pos-sym-ac" id="positionSymbolList" role="listbox" aria-label="ניירות מהתיק ומהלוג" hidden></ul></div></div>';
    }
    function renderList(){
      const input=q('positionSymbol'),box=q('positionSymbolList');if(!input||!box)return;
      ac.items=ac.open?PositionQuote.suggest(input.value,log(),6):[];
      if(ac.items.length===1&&ac.items[0].symbol===PositionQuote.clean(input.value)&&ac.items[0].symbol===s().symbol)ac.items=[];
      if(ac.idx>=ac.items.length)ac.idx=0;
      input.setAttribute('aria-expanded',String(!!ac.items.length));
      if(!ac.items.length){box.hidden=true;box.innerHTML='';input.removeAttribute('aria-activedescendant');return;}
      box.hidden=false;
      box.innerHTML=ac.items.map((x,i)=>'<li role="option" id="posSymOpt'+i+'" data-sym="'+escapeHtml(x.symbol)+'" aria-selected="'+(i===ac.idx)+'"><b dir="ltr">'+escapeHtml(x.symbol)+'</b>'+
        '<span>'+escapeHtml(x.name||positionMarkets[x.market]?.label||'')+'</span><small>'+(x.held>0?'בתיק · '+Number(x.held).toLocaleString('en-US',{maximumFractionDigits:6}):'בלוג')+'</small></li>').join('');
      input.setAttribute('aria-activedescendant','posSymOpt'+ac.idx);
    }
    function choose(raw){
      const st=s(),symbol=PositionQuote.clean(raw);
      ac.open=false;
      if(symbol===st.symbol){renderList();if(symbol&&pq.status!=='ok'&&pq.status!=='loading')fetchQuote({pick:true});return;}
      if(!symbol){st.symbol='';pq.status='idle';pq.quote=null;pq.pending={};pq.seq++;saveState();renderControls();renderResults();ac.quiet=true;q('positionSymbol')?.focus();ac.quiet=false;return;}
      if(!PositionQuote.valid(symbol)){pq.status='invalid';const input=q('positionSymbol');if(input)input.value=st.symbol||'';paintInvalid();return;}
      st.symbol=symbol;st.market=PositionQuote.marketOf(symbol,log().instruments,st.market);
      pq.status='loading';pq.pending={};
      saveState();renderControls();renderResults();
      ac.quiet=true;q('positionSymbol')?.focus();ac.quiet=false;   // back in the field, without opening the list again
      fetchQuote({pick:true});
    }
    function paintInvalid(){
      const heading=q('controlsBody')?.querySelector('[data-field="entry"] .field-heading');if(!heading)return;
      let el=heading.querySelector('.pos-quote');
      if(!el){el=document.createElement('button');el.type='button';el.className='pos-quote';heading.querySelector('label')?.after(el);}
      el.textContent=PositionQuote.MESSAGES.invalid();el.className='pos-quote is-miss';el.dataset.act='';
      pq.status=s().symbol?pq.quote?'ok':'none':'idle';
    }
    // Called by renderControls after the fields are drawn.
    function bind(){
      const input=q('positionSymbol');if(!input)return;
      input.addEventListener('input',()=>{ac.open=true;ac.idx=0;renderList();});
      input.addEventListener('focus',()=>{if(ac.quiet){ac.quiet=false;return;}ac.open=true;renderList();});
      // Leaving the field takes what was typed; leaving the window (another app, another tab) does not.
      // A field that was drawn again (a pick re-renders the panel) is gone: its blur must not pick its old text.
      input.addEventListener('blur',()=>setTimeout(()=>{if(!input.isConnected||document.activeElement===input||typeof document.hasFocus==='function'&&!document.hasFocus())return;const v=input.value;ac.open=false;renderList();if(PositionQuote.clean(v)!==s().symbol)choose(v);},120));
      input.addEventListener('keydown',e=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!ac.items.length){ac.open=true;renderList();}else ac.idx=(ac.idx+(e.key==='ArrowDown'?1:-1)+ac.items.length)%ac.items.length;renderList();e.preventDefault();return;}
        if(e.key==='Enter'){e.preventDefault();choose(ac.items.length?ac.items[ac.idx].symbol:input.value);return;}
        if(e.key==='Escape'){if(ac.items.length){e.preventDefault();e.stopPropagation();ac.open=false;renderList();}else{input.value=s().symbol||'';}}
      });
      q('positionSymbolList').addEventListener('pointerdown',e=>{const li=e.target.closest('[data-sym]');if(!li)return;e.preventDefault();choose(li.dataset.sym);});
      paint();
      const st=s();
      if(st.symbol&&(pq.symbol!==st.symbol||pq.market!==st.market||(pq.quote&&MarketData.needsRefresh(pq.quote,kind(),Date.now())))&&pq.status!=='loading')fetchQuote({});
      fillAccount();
    }
    // The lines are buttons: retry/refresh, or take the newer price into a field the user typed.
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('#controlsBody .pos-quote[data-act]');if(!b||!b.dataset.act||active!=='position')return;
      e.preventDefault();
      const id=b.dataset.pq;
      if(b.dataset.act==='apply'&&Number.isFinite(pq.pending[id])){const v=pq.pending[id];delete pq.pending[id];if(id==='entry')put('entry',v);else put(id,v);saveState();paint();return;}
      if(b.dataset.act==='retry')fetchQuote({force:true,retake:id==='entry'&&!PositionQuote.mayReplace(s().entry,auto().entry)});
    });
    // Every minute while the calculator is on show: a price older than its refresh time is asked for again.
    setInterval(()=>{
      if(active!=='position'||!s().symbol||pq.status==='loading'||typeof document!=='undefined'&&document.visibilityState==='hidden')return;
      if(!pq.quote||MarketData.needsRefresh(pq.quote,kind(),Date.now()))fetchQuote({});
    },60000);
    // The investments may get their prices after the calculator was drawn.
    if(typeof InvestAPI!=='undefined'&&InvestAPI)InvestAPI.onRefresh(()=>{if(active==='position')fillAccount();});
    return {html,bind,paint,hero,fetchQuote,fillAccount,state:pq};
  })();

  // v138: called by renderResults (65-calculator-results.js) for every calculator; the head shows only in position.
  function positionHeroIdentity(){try{positionSymbol.hero();}catch(_){}}

  // v137: the open risk at the stops of the portfolio, for the line under the ladder (65-calculator-results.js).
  function positionOpenRisk(){
    const A=typeof InvestAPI!=='undefined'?InvestAPI:null;if(!A?.calc)return null;
    return OpenRisk.compute(A.calc,A.pf?.settings?.fees);
  }
