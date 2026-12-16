
  // Liquid glass switches. Every row of tabs gets one glass drop that slides to the selected item and stops softly; the markup, the ids and the way
  // a tab is chosen stay as they were. Where a list is redrawn (the chips inside a view), the drop starts from where it was.
  (function(){
    const NAVS=['areaSwitch','investTabs','budgetTabs','tabList','screenViews'].map(q).filter(Boolean);
    if(!NAVS.length||typeof MutationObserver!=='function')return;
    // v121: every switch of two or three choices takes the same drop: the notebook's mode, the phone's top view, the way the
    // position target is set (CHIPS: groups found anew on every look, also those drawn again with the fields).
    const ON='[aria-selected="true"],[aria-pressed="true"]',CHIPS='.inv-chips:not(.inv-chips-soft),.notes-mode,.lite-view-switch,.pos-target-switch';
    const places=new Map();
    // What names a list that is rebuilt on every change.
    const keyOf=el=>el.id||[el.closest('.invest-app')?.id,el.closest('[data-view]')?.dataset.view,el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')].join('|');
    function chosen(el){
      const on=[...el.querySelectorAll(ON)].filter(x=>x.closest(el.id?'#'+el.id:CHIPS)===el);
      return on.length===1?on[0].closest('.tab-slot')||on[0]:null;
    }
    const dropOf=el=>el.querySelector(':scope>.lq-drop')||el.insertAdjacentElement('afterbegin',Object.assign(document.createElement('i'),{className:'lq-drop',ariaHidden:'true'}));
    const px=r=>({left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
    const SLIDE={duration:380,easing:'cubic-bezier(.32,.72,0,1)'};
    // v113: on phones the slide is one transform (the way and the size together), which the compositor plays while the page is
    // being drawn; a change of width is played on the main thread and stuttered there.
    const lean=matchMedia('(max-width:760px),(pointer:coarse)');
    function place(el,animate,pick){
      const item=pick||chosen(el),key=keyOf(el);
      if(!item){el.classList.remove('lq');el.querySelector(':scope>.lq-drop')?.remove();return;}
      if(!item.offsetWidth)return;
      const fresh=!el.classList.contains('lq');
      el.classList.add('lq');                                      // makes it the offset parent
      // Layout places, not what is seen: a tab that is being moved is measured where it will end.
      const to={x:item.offsetLeft,y:item.offsetTop,w:item.offsetWidth,h:item.offsetHeight},was=places.get(key);
      const drop=dropOf(el);
      if(!fresh&&was&&['x','y','w','h'].every(k=>Math.abs(was[k]-to[k])<.5)&&drop.style.width)return;
      let from=was;
      // Interrupted: continue from where the drop is now.
      if(drop.getAnimations().length){
        const d=drop.getBoundingClientRect(),e=el.getBoundingClientRect();
        from={x:d.left-e.left-el.clientLeft+el.scrollLeft,y:d.top-e.top-el.clientTop+el.scrollTop,w:d.width,h:d.height};
        drop.getAnimations().forEach(a=>a.cancel());
      }
      places.set(key,to);Object.assign(drop.style,px(to));
      if(!animate||!from||!motionAllowed()||(Math.abs(from.x-to.x)<1&&Math.abs(from.y-to.y)<1))return;
      if(lean.matches){
        drop.style.transformOrigin='0 0';
        drop.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+(from.w/to.w)+','+(from.h/to.h)+')'},{transform:'none'}],SLIDE);
        return;
      }
      // The way and the size are two animations, so the slide stays smooth while the screen below is being drawn.
      drop.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px)'},{transform:'none'}],SLIDE);
      if(Math.abs(from.w-to.w)>=1||Math.abs(from.h-to.h)>=1)drop.animate([{width:from.w+'px',height:from.h+'px'},{width:to.w+'px',height:to.h+'px'}],SLIDE);
    }
    let due=0,anim=true;
    // v121: a group that is drawn while hidden (the notebook closed) gets its drop when it comes into view.
    const seen=new WeakSet(),groupRo=typeof ResizeObserver==='function'?new ResizeObserver(()=>soon(false)):null;
    function refresh(){
      due=0;const a=anim;anim=true;
      for(const el of document.querySelectorAll(CHIPS))if(!seen.has(el)){seen.add(el);groupRo?.observe(el);}
      for(const el of [...NAVS,...document.querySelectorAll(CHIPS)])place(el,a);
    }
    function soon(a){if(!a)anim=false;if(!due)due=requestAnimationFrame(refresh);}
    const mo=new MutationObserver(list=>{
      // Its own drops are not a reason to look again.
      if(list.some(m=>m.type!=='childList'||[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&!/^lq-/.test(n.className))))soon(true);
    });
    for(const el of NAVS)mo.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected']});
    for(const id of ['investApp','budgetApp','homeApp','financeApp'])if(q(id))mo.observe(q(id),{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected','aria-pressed','hidden']});
    // A change of size moves the drop without a show.
    if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(()=>soon(false));for(const el of NAVS){ro.observe(el);for(const b of el.children)if(!/^lq-/.test(b.className))ro.observe(b);}}
    window.addEventListener('resize',()=>soon(false));
    // v113: the drop sets off when the item is tapped, before the page does the work of the change (the calculators are drawn
    // again in the same click); when the change is made, the drop is already where it belongs and is left alone.
    for(const el of NAVS)el.addEventListener('click',e=>{
      const t=e.target.closest('[role="tab"],.tab,.inv-chip');
      if(!t||!el.contains(t)||t.disabled||t.matches(ON)||!el.classList.contains('lq'))return;
      place(el,true,t.closest('.tab-slot')||t);
    },true);
    document.addEventListener('click',e=>{
      const g=e.target.closest?.(CHIPS),t=e.target.closest?.('[role="tab"],.inv-chip,button');
      if(!g||!t||!g.contains(t)||!g.classList.contains('lq')||t.disabled||t.matches(ON)||NAVS.includes(g))return;
      place(g,true,t);
    },true);
    document.fonts?.ready.then(()=>soon(false));
    soon(false);
  })();
