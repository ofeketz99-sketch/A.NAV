  // One details card for every hover in the site: charts (.inv-tip-target with data-tip), field explanations (.field-help)
  // and every plain title attribute, so the browser's own black box never appears.
  // data-tip is HTML already escaped by the chart. [data-tip-mark] inside the target is what the card points at;
  // the hover area itself may be a much larger transparent column.
  const ChartTip=(()=>{
    const text=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // Building blocks, so that every chart writes the same card.
    const card=(title,rows,hint)=>'<div class="inv-tip-title">'+title+'</div>'+
      '<dl>'+rows.filter(Boolean).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+(hint?'<small>'+hint+'</small>':'');
    const attr=html=>' data-tip="'+text(html)+'"';
    // "title · name: value · name: value" (the calculators' one-line texts) as the same card.
    function cardOf(line){
      const head=[],rows=[],notes=[];
      for(const p of String(line).split(' · ').map(s=>s.trim()).filter(Boolean)){
        const m=/^(.{1,40}?):\s+(.+)$/.exec(p);
        if(m)rows.push([text(m[1]),'<bdi>'+text(m[2])+'</bdi>']);else (rows.length?notes:head).push(text(p));
      }
      return (head.length?'<div class="inv-tip-title">'+head.join(' · ')+'</div>':'')+
        (rows.length?'<dl>'+rows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>':'')+
        (notes.length?'<small>'+notes.join('<br>')+'</small>':'');
    }
    const tip=document.createElement('div');
    tip.className='inv-tip';tip.id='invTip';tip.setAttribute('role','tooltip');tip.hidden=true;
    document.body.appendChild(tip);
    let anchor=null,timer=null,kept=null;
    let pinned=null;   // v118: a field's "?" opened by a tap (below)
    const unpin=()=>{pinned?.classList.remove('is-open');pinned=null;};
    // A title is put aside while its card is open and returned afterwards, so it keeps serving screen readers.
    function giveBack(){if(kept){if(!kept.el.hasAttribute('title'))kept.el.setAttribute('title',kept.title);kept=null;}}
    function hide(){clearTimeout(timer);timer=null;anchor=null;giveBack();tip.hidden=true;tip.classList.remove('is-open');unpin();}
    function place(r){
      const w=tip.offsetWidth,h=tip.offsetHeight,pad=8,gap=11;
      const above=r.top-gap-h>=pad||r.top>innerHeight-r.bottom;
      const left=Math.min(Math.max(pad,r.left+r.width/2-w/2),Math.max(pad,innerWidth-w-pad));
      tip.style.left=Math.round(left)+'px';
      tip.style.top=Math.round(Math.min(Math.max(pad,above?r.top-gap-h:r.bottom+gap),Math.max(pad,innerHeight-h-pad)))+'px';
      tip.style.setProperty('--tip-x',Math.round(Math.min(Math.max(16,r.left+r.width/2-left),w-16))+'px');
      tip.dataset.side=above?'above':'below';
    }
    function open(html,rect,plain){
      const was=tip.hidden;
      tip.classList.toggle('is-plain',!!plain);
      tip.innerHTML=html;tip.hidden=false;place(rect);
      if(was){tip.classList.remove('is-open');void tip.offsetWidth;}
      tip.classList.add('is-open');
    }
    const boxOf=el=>(el.querySelector?.('[data-tip-mark]')||el).getBoundingClientRect();
    // Content of an element's card: chart details, a field explanation, or its title.
    function contentOf(el){
      if(el.matches('.inv-tip-target[data-tip]'))return {html:el.dataset.tip};
      if(el.matches('.field-help')){const p=el.querySelector('.help-pop');return p?{html:'<p>'+text(p.textContent.trim())+'</p>',plain:true}:null;}
      const t=(el.getAttribute('title')||'').trim();if(!t)return null;
      // A title that only repeats the visible text adds nothing, unless the text is cut.
      if(t===el.textContent.trim()&&el.scrollWidth<=el.clientWidth+1)return {silent:true,title:t};
      return {html:t.split('\n').map(x=>'<p>'+text(x)+'</p>').join(''),plain:true,title:t};
    }
    function show(el,now){
      if(anchor===el)return;
      const c=contentOf(el);hide();if(!c)return;
      anchor=el;
      const go=()=>{timer=null;if(anchor===el&&el.isConnected)open(c.html,boxOf(el),c.plain);};
      if(c.title!==undefined){kept={el,title:c.title};el.removeAttribute('title');}
      if(c.silent)return;
      if(c.title!==undefined&&!now)timer=setTimeout(go,280);else go();
    }
    // Text at a point (calculator line charts follow the pointer along the line).
    function showAt(rect,line){clearTimeout(timer);timer=null;anchor=null;giveBack();open(cardOf(line),rect,false);}
    const at=e=>e.target.closest?.('.inv-tip-target[data-tip],.field-help,[title]:not([title=""])');
    // v118 · On a touch screen a field's "?" opens its card with one tap and keeps it open; a tap anywhere else (or on the
    // same "?") closes it. Before, the card opened as the finger touched and closed as it lifted (pointerout).
    document.addEventListener('pointerover',e=>{
      const el=at(e);
      if(e.pointerType==='touch'&&(pinned||el?.matches('.field-help,.pos-head-state')))return;
      // Moving inside the element whose card is open: keep it, unless something inside it has its own.
      if(anchor&&anchor.contains(e.target)&&(!el||el.contains(anchor)))return;
      if(el&&!(e.pointerType==='touch'&&!el.matches('.inv-tip-target,.field-help')))show(el);else if(anchor)hide();
    });
    document.addEventListener('pointerout',e=>{if(anchor&&!pinned&&!e.relatedTarget)hide();});
    let lastPointer='mouse';
    document.addEventListener('pointerdown',e=>{lastPointer=e.pointerType||'mouse';},true);
    document.addEventListener('click',e=>{
      const btn=e.target.closest?.('.field-help,.pos-head-state[title]');   // v121: the state of the position explains itself too
      if(!btn||lastPointer==='mouse')return;
      if(pinned===btn){hide();return;}
      hide();show(btn,true);
      if(anchor===btn){pinned=btn;btn.classList.add('is-open');}
    });
    // A tap or click anywhere else closes the card; a tap on another "?" moves it there (the click above).
    document.addEventListener('pointerdown',e=>{if(anchor&&!e.target.closest?.(pinned?'.field-help,.pos-head-state':'.inv-tip-target,.field-help'))hide();});
    document.addEventListener('focusin',e=>{const el=at(e);if(el&&el===e.target&&el.matches(':focus-visible')&&!el.matches('input,select,textarea'))show(el,true);});
    document.addEventListener('focusout',e=>{if(anchor&&anchor===e.target)hide();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tip.hidden)hide();});
    // A card pinned by a tap stays while the page settles; it follows its "?" if that moves.
    window.addEventListener('scroll',()=>{if(!anchor)return;if(pinned&&anchor.isConnected&&anchor.getClientRects().length)place(boxOf(anchor));else hide();},{capture:true,passive:true});
    window.addEventListener('resize',hide);
    window.addEventListener('blur',hide);
    return {hide,card,attr,showAt};
  })();
