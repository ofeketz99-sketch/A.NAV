
  // Liquid glass switches. Every row of tabs gets one glass drop that slides to the selected item and stops softly; the markup, the ids and the way
  // a tab is chosen stay as they were. Where a list is redrawn (the chips inside a view), the drop starts from where it was.
  (function(){
    const NAVS=['areaSwitch','investTabs','budgetTabs','tabList','screenViews'].map(q).filter(Boolean);
    if(!NAVS.length||typeof MutationObserver!=='function')return;
    const ON='[aria-selected="true"],[aria-pressed="true"]',CHIPS='.inv-chips:not(.inv-chips-soft)';
    const places=new Map();
    // What names a list that is rebuilt on every change.
    const keyOf=el=>el.id||[el.closest('.invest-app')?.id,el.closest('[data-view]')?.dataset.view,el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')].join('|');
    function chosen(el){
      const on=[...el.querySelectorAll(ON)].filter(x=>x.closest(el.id?'#'+el.id:'.inv-chips')===el);
      return on.length===1?on[0].closest('.tab-slot')||on[0]:null;
    }
    const dropOf=el=>el.querySelector(':scope>.lq-drop')||el.insertAdjacentElement('afterbegin',Object.assign(document.createElement('i'),{className:'lq-drop',ariaHidden:'true'}));
    const px=r=>({left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
    const SLIDE={duration:380,easing:'cubic-bezier(.32,.72,0,1)'};
    function place(el,animate){
      const item=chosen(el),key=keyOf(el);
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
      // The way and the size are two animations, so the slide stays smooth while the screen below is being drawn.
      drop.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px)'},{transform:'none'}],SLIDE);
      if(Math.abs(from.w-to.w)>=1||Math.abs(from.h-to.h)>=1)drop.animate([{width:from.w+'px',height:from.h+'px'},{width:to.w+'px',height:to.h+'px'}],SLIDE);
    }
    let due=0,anim=true;
    function refresh(){due=0;const a=anim;anim=true;for(const el of [...NAVS,...document.querySelectorAll(CHIPS)])place(el,a);}
    function soon(a){if(!a)anim=false;if(!due)due=requestAnimationFrame(refresh);}
    const mo=new MutationObserver(list=>{
      // Its own drops are not a reason to look again.
      if(list.some(m=>m.type!=='childList'||[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&!/^lq-/.test(n.className))))soon(true);
    });
    for(const el of NAVS)mo.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected']});
    for(const id of ['investApp','budgetApp','homeApp'])if(q(id))mo.observe(q(id),{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected','aria-pressed','hidden']});
    // A change of size moves the drop without a show.
    if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(()=>soon(false));for(const el of NAVS){ro.observe(el);for(const b of el.children)if(!/^lq-/.test(b.className))ro.observe(b);}}
    window.addEventListener('resize',()=>soon(false));
    document.fonts?.ready.then(()=>soon(false));
    soon(false);
  })();
