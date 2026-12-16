  // v130 · The position from its chart. A switch ("עריכה בגרף" above the chart, "עריכה" at the head of the ladder on the
  // phone) turns the price ladder into controls: the entry, the stop and the target are dragged up and down the rail, the
  // chosen risk and the cap along the exposure bar. Each drag writes the field that is on show for its group (a stop as a
  // % or as a price, a target as R, % or a price, …; positionModes), through changeValue, so the boxes, the sliders, undo
  // and the saved state follow as if it was typed. The keyboard reaches every handle (arrows, PageUp/PageDown).
  // The choice is kept apart from the calculators' data, in anav.position.edit.v1. No calculation changes.
  function positionEditOn(set){
    if(typeof set==='boolean'){positionEditOn.on=set;try{localStorage.setItem('anav.position.edit.v1',set?'1':'0');}catch(_){}}
    if(positionEditOn.on===undefined){try{positionEditOn.on=localStorage.getItem('anav.position.edit.v1')==='1';}catch(_){positionEditOn.on=false;}}
    return positionEditOn.on;
  }
  // A round step for a span: 1, 2 or 5 times a power of ten.
  function positionNiceStep(x){
    if(!(x>0))return 0;
    const mag=Math.pow(10,Math.floor(Math.log10(x))),r=x/mag;
    return (r<=1?1:r<=2?2:r<=5?5:10)*mag;
  }
  const positionEditRound=(v,d)=>Math.round(v*10**d)/10**d;
  // Writes one field of the position, inside its range; false when nothing changed.
  function positionEditSet(id,value){
    const f=configs.position.fields.find(x=>x[0]===id);
    if(!f||!Number.isFinite(value))return false;
    const v=clamp(value,f[2],f[3]);
    if(Math.abs((Number(states.position[id])||0)-v)<1e-9)return false;
    changeValue(id,v,'chart-drag');
    return true;
  }
  // A price on the ladder for the entry, the stop or the target → the field that sets it now.
  function positionEditPrice(kind,price){
    const s=states.position,p=positionPlan(s);
    if(!(price>0)||!(p.entry>0))return false;
    if(kind==='entry'){
      // A stop or a target set as a price stays where it is, so the entry keeps between them.
      let lo=0,hi=Infinity;
      if(positionModeOf(s,'stop')==='price')lo=p.stop*1.001;
      if(positionModeOf(s,'target')==='price'&&p.target>p.entry)hi=p.target/1.001;
      return positionEditSet('entry',clamp(price,lo,hi));
    }
    if(kind==='stop'){
      const S=Math.min(price,p.entry*.999);
      return positionModeOf(s,'stop')==='price'?positionEditSet('stopPrice',S)
        :positionEditSet('stop',positionEditRound(100*(1-S/p.entry),2));
    }
    if(kind==='target'){
      const T=Math.max(price,p.entry*1.001),mode=positionModeOf(s,'target');
      if(mode==='price')return positionEditSet('tpPrice',T);
      if(mode==='pct')return positionEditSet('tpPct',positionEditRound(100*(T/p.entry-1),2));
      return p.perUnit>0?positionEditSet('rr',positionEditRound((T-p.entry)/p.perUnit,2)):false;
    }
    return false;
  }
  // A % of the account on the exposure bar for the risk or the cap → its field (a % or ₪).
  function positionEditShare(kind,pct){
    const s=states.position,p=positionPlan(s);
    if(!Number.isFinite(pct))return false;
    const x=Math.max(0,pct);
    if(kind==='risk')return positionModeOf(s,'risk')==='amt'?positionEditSet('riskAmt',Math.round(p.account*x/100/10)*10)
      :positionEditSet('risk',positionEditRound(x,x<1?2:1));
    if(kind==='cap')return positionModeOf(s,'cap')==='amt'?positionEditSet('maxPosAmt',Math.round(p.account*x/100/100)*100)
      :positionEditSet('maxPos',Math.round(x));
    return false;
  }
  // v131: a number typed on the ladder. "$1,234.50", "−5%" and "12" all read as numbers.
  function positionTypedNumber(text){
    const v=parseFloat(String(text).replace(/[−–]/g,'-').replace(/[^\d.\-]/g,''));
    return Number.isFinite(v)?v:NaN;
  }
  // A price typed for the entry, the stop or the target goes the way a drag does; a % beside the stop or the target is that
  // distance from the entry, written as a % when that is the way on show and as the price it stands for otherwise.
  function positionEditTyped(key,v){
    const s=states.position,p=positionPlan(s);
    if(!Number.isFinite(v)||!(p.entry>0))return false;
    if(key==='entry'||key==='stop'||key==='target')return v>0&&positionEditPrice(key,v);
    const x=Math.abs(v);
    if(key==='stop-pct')return x>0&&x<100&&(positionModeOf(s,'stop')==='pct'?positionEditSet('stop',x):positionEditPrice('stop',p.entry*(1-x/100)));
    if(key==='target-pct')return x>0&&(positionModeOf(s,'target')==='pct'?positionEditSet('tpPct',x):positionEditPrice('target',p.entry*(1+x/100)));
    return false;
  }
  {
    const chartEl=q('chart');
    let drag=null;
    const isRail=kind=>kind==='entry'||kind==='stop'||kind==='target';
    const editing=()=>active==='position'&&positionEditOn()&&!positionGuidesOn();
    function toggle(){
      if(active!=='position')return;
      const on=!(positionEditOn()&&!positionGuidesOn());
      positionEditOn(on);
      if(on&&positionGuidesOn())positionGuidesOn(false);   // the handles live on the ladder
      renderResults();
    }
    q('positionEditToggle').addEventListener('click',toggle);
    chartEl.addEventListener('click',event=>{
      if(!event.target.closest('[data-pos-edit-toggle]'))return;
      event.preventDefault();toggle();
      chartEl.querySelector('[data-pos-edit-toggle]')?.focus();
    });
    // The handle under the pointer, or the nearest one within reach of it (a thin line is hard to hit with a finger).
    function pick(event){
      if(event.target.closest('.pos-num,.pos-num-input'))return null;   // v131: a number on the chart is typed in, not dragged
      const own=event.target.closest('[data-pos-grip]');
      if(own)return own.dataset.posGrip;
      const ladder=event.target.closest('.pos-ladder[data-edit]'),bar=event.target.closest('.pos-size');
      const grips=ladder?ladder.querySelectorAll('.pos-rail-grip'):bar?bar.querySelectorAll('.pos-size-grip'):[];
      let best=null,dist=ladder?24:18;
      for(const g of grips){
        const r=g.getBoundingClientRect(),d=ladder?Math.abs(event.clientY-(r.top+r.height/2)):Math.abs(event.clientX-(r.left+r.width/2));
        if(d<dist){dist=d;best=g.dataset.posGrip;}
      }
      return best;
    }
    function move(event){
      if(isRail(drag.kind)){
        const rail=chartEl.querySelector('.pos-ladder .pos-rail'),v=positionLadder.view;
        if(!rail||!v)return;
        const r=rail.getBoundingClientRect(),span=v.hi-v.lo;
        const at=clamp((event.clientY-r.top)/Math.max(1,r.height),0,1),step=positionNiceStep(span/Math.max(1,r.height));
        const price=v.hi-at*span;
        positionEditPrice(drag.kind,step?Number((Math.round(price/step)*step).toPrecision(12)):price);
      }else{
        const bar=chartEl.querySelector('.pos-size-bar'),scale=positionLadder.sizeScale;
        if(!bar||!(scale>0))return;
        const r=bar.getBoundingClientRect(),rtl=getComputedStyle(bar).direction==='rtl';
        const at=clamp((rtl?r.right-event.clientX:event.clientX-r.left)/Math.max(1,r.width),0,1);
        positionEditShare(drag.kind,at*scale);
      }
    }
    chartEl.addEventListener('pointerdown',event=>{
      if(drag||event.button!==0||!editing())return;
      const kind=pick(event);if(!kind)return;
      drag={kind,pointerId:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
      positionEditOn.hold=true;positionEditOn.drag=kind;
      chartEl.querySelector(`[data-pos-grip="${kind}"]`)?.classList.add('is-drag');
      try{chartEl.setPointerCapture(event.pointerId);}catch(_){}
      event.preventDefault();event.stopPropagation();
    });
    chartEl.addEventListener('pointermove',event=>{
      if(!drag||drag.pointerId!==event.pointerId)return;
      if(active!=='position'){finish(event);return;}
      if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<3)return;
      drag.moved=true;move(event);
      chartEl.querySelector(`[data-pos-grip="${drag.kind}"]`)?.classList.add('is-drag');
      if(typeof hideChartTip==='function')hideChartTip();
    });
    function finish(event){
      if(!drag||event.pointerId!==drag.pointerId)return;
      const kind=drag.kind;drag=null;
      positionEditOn.hold=false;positionEditOn.drag=null;
      try{chartEl.releasePointerCapture(event.pointerId);}catch(_){}
      if(active==='position'){renderResults();chartEl.querySelector(`[data-pos-grip="${kind}"]`)?.focus({preventScroll:true});}   // the scale may settle again; the parts glide to it
    }
    chartEl.addEventListener('pointerup',finish);
    chartEl.addEventListener('pointercancel',finish);
    chartEl.addEventListener('lostpointercapture',event=>{if(drag&&event.pointerId===drag.pointerId)finish(event);});
    // Keyboard: up / right (left on the bar from right to left) raise a price or a share; PageUp and PageDown take ten steps.
    chartEl.addEventListener('keydown',event=>{
      const g=event.target.closest('[data-pos-grip]');
      if(!g||!editing())return;
      const kind=g.dataset.posGrip,rail=isRail(kind);
      const rtl=!rail&&getComputedStyle(g.parentElement).direction==='rtl';
      const up=['ArrowUp','PageUp',rtl?'ArrowLeft':'ArrowRight'],down=['ArrowDown','PageDown',rtl?'ArrowRight':'ArrowLeft'];
      if(!up.includes(event.key)&&!down.includes(event.key))return;
      event.preventDefault();event.stopImmediatePropagation();
      const sign=up.includes(event.key)?1:-1,times=/^Page/.test(event.key)?10:1,p=positionPlan(states.position);
      if(rail){
        const v=positionLadder.view,step=positionNiceStep((v?v.hi-v.lo:p.entry)/80)||.01;
        const now=kind==='entry'?p.entry:kind==='stop'?p.stop:p.target;
        positionEditPrice(kind,Number((Math.round(now/step)*step+sign*times*step).toPrecision(12)));
      }else{
        const now=kind==='risk'?p.riskPct:p.capPct,step=kind==='risk'?(now<1?.05:.1):1;
        positionEditShare(kind,Number((now+sign*times*step).toFixed(4)));
      }
      chartEl.querySelector(`[data-pos-grip="${kind}"]`)?.focus({preventScroll:true});
    });
    // v131: the numbers on the ladder are typed in. A press on a price (or on the % beside the target or the stop) turns it
    // into a box; Enter or leaving the box sets it, Escape puts it back. A price goes through positionEditPrice, so it is
    // written in the way on show for its group; a % beside the stop or the target sets that distance from the entry.
    function openTyping(btn){
      const key=btn.dataset.posNum,text=btn.textContent.trim(),raw=String(Math.abs(positionTypedNumber(text))||'');
      const box=document.createElement('input');
      box.type='text';box.inputMode='decimal';box.dir='ltr';box.autocomplete='off';box.spellcheck=false;
      box.className=btn.className.replace(/\bpos-num\b/,'pos-num-input');box.value=raw;
      box.setAttribute('aria-label',btn.getAttribute('aria-label')?.replace(/, לחיצה להקלדה$/,'')||key);
      box.style.setProperty('--w',String(Math.max(4,raw.length+1)));
      let done=false;
      const close=commit=>{
        if(done)return;done=true;positionEditOn.typing=false;
        const changed=commit&&box.value.trim()!==raw&&positionEditTyped(key,positionTypedNumber(box.value));
        if(!changed)renderResults();   // nothing written: the label comes back as it was
        if(commit!=='blur')chartEl.querySelector(`[data-pos-num="${key}"]`)?.focus({preventScroll:true});
      };
      box.addEventListener('keydown',event=>{
        if(event.key==='Enter'){event.preventDefault();close(true);}
        else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(false);}
        event.stopPropagation();   // the arrows move the caret in the box, not a handle
      });
      box.addEventListener('input',()=>box.style.setProperty('--w',String(Math.max(4,box.value.length+1))));
      box.addEventListener('blur',()=>close('blur'));
      positionEditOn.typing=true;
      btn.replaceWith(box);box.focus({preventScroll:true});box.select();
    }
    chartEl.addEventListener('click',event=>{
      const btn=event.target.closest('.pos-num');
      if(!btn||!editing())return;
      event.preventDefault();openTyping(btn);
    });
  }
