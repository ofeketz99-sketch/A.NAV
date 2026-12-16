  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  // v111: also off when "תנועה מופחתת" is chosen in the settings (html.calm-motion, 98-settings.js).
  const motionAllowed=()=>!reduceMotion.matches&&!document.documentElement.classList.contains('calm-motion');
  function rectMap(elements){
    return new Map([...elements].map(el=>[el,el.getBoundingClientRect()]));
  }
  function flipElements(before,elements,direction='y'){
    if(!motionAllowed())return;
    for(const el of elements){
      const from=before.get(el),to=el.getBoundingClientRect();
      if(!from)continue;
      const dx=from.left-to.left,dy=from.top-to.top;
      if(Math.abs(dx)<.5 && Math.abs(dy)<.5)continue;
      el.getAnimations().forEach(animation=>{if(animation.effect?.getKeyframes()?.some(f=>f.transform))animation.cancel();});
      el.animate([
        {transform:`translate3d(${dx}px, ${dy}px, 0)`},
        {transform:'translate3d(0,0,0)'}
      ],{duration:direction==='x'?240:210,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }

  // v117 · A change of screen fades: what is on show fades out, the change is made, and the new screen fades in (opacity only,
  // which the compositor plays), instead of a cut followed by a flash. One lane per place: a second tap while the first
  // is still fading out makes the first change at once and fades out from wherever the screen is.
  const FADE_OUT={duration:130,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'};
  const FADE_IN={duration:280,easing:'cubic-bezier(.22,1,.36,1)'};
  // v133 · Fades come into focus again: what leaves softens into a blur and what arrives sharpens from one (v128 had made them
  // opacity only). blurIn: something that arrives in place (prices that were loading) sharpens from dim.
  const BLUR_IN='blur(6px)',BLUR_OUT='blur(4px)';
  function blurIn(list){
    if(!motionAllowed())return;
    for(const el of shownEls(list))el.animate([{opacity:.25,filter:BLUR_IN},{opacity:1,filter:'blur(0)'}],FADE_IN);
  }
  const fadeLanes=new Map();
  const shownEls=list=>[].concat(list||[]).filter(el=>el&&el.isConnected&&el.getClientRects().length);
  function fadeIn(list){
    if(!motionAllowed())return;
    for(const el of shownEls(list))el.animate([{opacity:0,filter:BLUR_IN},{opacity:1,filter:'blur(0)'}],FADE_IN);
  }
  function fadeSwap(lane,outList,change,inList){
    const prev=fadeLanes.get(lane);
    if(prev)prev.run(false);                       // the first change is made; its fade-out stays until the new one starts
    const els=shownEls(typeof outList==='function'?outList():outList);
    if(!motionAllowed()||!els.length){
      prev?.cancel();change();
      if(prev)fadeIn(typeof inList==='function'?inList():(inList||els));
      return;
    }
    const outs=els.map(el=>{const from=getComputedStyle(el).opacity;return el.animate([{opacity:from,filter:'blur(0)'},{opacity:0,filter:BLUR_OUT}],FADE_OUT);});
    prev?.cancel();
    let done=false;
    const entry={
      run(show=true){
        if(done)return;done=true;
        if(fadeLanes.get(lane)===entry)fadeLanes.delete(lane);
        change();
        if(!show)return;
        fadeIn(typeof inList==='function'?inList():(inList||els));
        entry.cancel();
      },
      cancel(){outs.forEach(a=>a.cancel());}
    };
    fadeLanes.set(lane,entry);
    outs[0].finished.then(()=>entry.run(true),()=>{});
  }

  // v117 · Rows that open or close slide: the height goes from what it was to what it is (or to 0), so what is below moves
  // down or up with it instead of jumping. foldOpen: the change is made first, then each row grows from its old height.
  // foldClose: each row shrinks to 0 and fades, then the change is made. The phone styles give these boxes heights with
  // !important, which an animation cannot override, so the height is played here as an inline !important style, frame by
  // frame (a few rows for a quarter of a second); the fade is an opacity animation. A box being folded has data-folding.
  const FOLD_MS=240,foldEase=p=>1-Math.pow(1-p,4),foldRuns=new WeakMap();
  const FOLD_PROPS=['height','flex-basis','min-height','max-height','overflow','padding-top','padding-bottom','margin-top','margin-bottom'];
  function foldTween(el,from,to,ms,done){
    foldRuns.get(el)?.stop(false);
    const s=el.style,saved=FOLD_PROPS.map(p=>[p,s.getPropertyValue(p),s.getPropertyPriority(p)]);
    const set=(p,v)=>s.setProperty(p,v,'important');
    let live=true;
    const restore=()=>{for(const [p,v,pr] of saved){if(v)s.setProperty(p,v,pr);else s.removeProperty(p);}el.removeAttribute('data-folding');};
    const run={stop(finish){if(!live)return;live=false;foldRuns.delete(el);restore();if(finish!==false)done?.();}};
    foldRuns.set(el,run);el.setAttribute('data-folding','');
    set('overflow','clip');set('min-height','0px');set('max-height','none');
    const frame=p=>{
      const e=foldEase(p),h=from.h+(to.h-from.h)*e;
      set('height',h+'px');set('flex-basis',h+'px');
      for(const k of ['padding-top','padding-bottom','margin-top','margin-bottom'])if(from[k]!==undefined)set(k,(from[k]+(to[k]-from[k])*e)+'px');
    };
    frame(0);
    const t0=performance.now();
    const step=now=>{if(!live)return;const p=Math.min(1,(now-t0)/ms);frame(p);if(p<1)requestAnimationFrame(step);else run.stop();};
    requestAnimationFrame(step);
    return run;
  }
  function foldOpen(list,change,before){
    const els=[].concat(list||[]).filter(Boolean);
    for(const el of els)foldRuns.get(el)?.stop(false);
    const from=before||new Map(els.map(el=>[el,el.getClientRects().length?el.getBoundingClientRect().height:0]));
    change();
    if(!motionAllowed())return;
    for(const el of els){
      if(!el.isConnected||!el.getClientRects().length)continue;
      const h0=from.get(el)??0,h1=el.getBoundingClientRect().height;
      if(Math.abs(h1-h0)<1)continue;
      foldTween(el,{h:h0},{h:h1},FOLD_MS);
      if(!h0)el.animate([{opacity:0},{opacity:1}],{duration:FOLD_MS,easing:'ease-out'});
    }
  }
  function foldClose(list,change){
    const els=[].concat(list||[]).filter(el=>el&&el.isConnected&&el.getClientRects().length);
    if(!motionAllowed()||!els.length){change();return Promise.resolve();}
    const px=v=>parseFloat(v)||0;
    return Promise.all(els.map(el=>new Promise(res=>{
      const cs=getComputedStyle(el);
      const from={h:el.getBoundingClientRect().height,'padding-top':px(cs.paddingTop),'padding-bottom':px(cs.paddingBottom),'margin-top':px(cs.marginTop),'margin-bottom':px(cs.marginBottom)};
      const to={h:0,'padding-top':0,'padding-bottom':0,'margin-top':0,'margin-bottom':0};
      // box-sizing: the height played is the border box, so the padding goes with it
      if(cs.boxSizing!=='border-box')from.h-=from['padding-top']+from['padding-bottom']+px(cs.borderTopWidth)+px(cs.borderBottomWidth);
      const fade=el.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});
      foldTween(el,from,to,200,()=>{res(fade);});
      // stopped early (another fold of the same box): the change still comes
      setTimeout(()=>res(fade),400);
    }))).then(fades=>{
      change();
      // the box is hidden by the change now; its inline styles go back once it is gone
      for(const el of els)foldRuns.get(el)?.stop(false);
      fades.forEach(a=>a.cancel());
    });
  }
