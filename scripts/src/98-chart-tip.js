  // Details card for the investment charts: the interface's own card instead of the browser's black-and-white title box.
  // Any .inv-tip-target with data-tip (HTML already escaped by the chart) shows it on hover, focus or touch.
  // [data-tip-mark] inside it is what the card points at; the hover area itself may be a much larger transparent column.
  const ChartTip=(()=>{
    const text=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // Building blocks, so that every chart writes the same card.
    const card=(title,rows,hint)=>'<div class="inv-tip-title">'+title+'</div>'+
      '<dl>'+rows.filter(Boolean).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+(hint?'<small>'+hint+'</small>':'');
    const attr=html=>' data-tip="'+text(html)+'"';
    const tip=document.createElement('div');
    tip.className='inv-tip';tip.id='invTip';tip.setAttribute('role','tooltip');tip.hidden=true;
    document.body.appendChild(tip);
    let anchor=null;
    function hide(){anchor=null;tip.hidden=true;}
    function place(){
      const r=(anchor.querySelector('[data-tip-mark]')||anchor).getBoundingClientRect();
      const w=tip.offsetWidth,h=tip.offsetHeight,pad=8,gap=10,above=r.top-gap-h>=pad;
      tip.style.left=Math.round(Math.min(Math.max(pad,r.left+r.width/2-w/2),Math.max(pad,innerWidth-w-pad)))+'px';
      tip.style.top=Math.round(above?r.top-gap-h:Math.min(r.bottom+gap,innerHeight-h-pad))+'px';
    }
    function show(el){
      if(anchor===el&&!tip.hidden)return;
      anchor=el;tip.innerHTML=el.dataset.tip;tip.hidden=false;place();
    }
    const at=e=>e.target.closest?.('.inv-tip-target[data-tip]');
    document.addEventListener('pointerover',e=>{const el=at(e);if(el)show(el);else if(anchor)hide();});
    document.addEventListener('pointerout',e=>{if(anchor&&!e.relatedTarget)hide();});
    document.addEventListener('focusin',e=>{const el=at(e);if(el&&el.matches(':focus-visible'))show(el);});
    document.addEventListener('focusout',e=>{if(at(e))hide();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tip.hidden)hide();});
    window.addEventListener('scroll',()=>{if(anchor)hide();},{capture:true,passive:true});
    window.addEventListener('resize',hide);
    return {hide,card,attr};
  })();
