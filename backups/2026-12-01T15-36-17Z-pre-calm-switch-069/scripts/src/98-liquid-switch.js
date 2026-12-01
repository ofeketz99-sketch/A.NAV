
  // Liquid glass switches. Every row of tabs gets one glass drop that flows to the selected item; the markup, the ids and the way
  // a tab is chosen stay as they were. Where a list is redrawn (the chips inside a view), the drop starts from where it was.
  (function(){
    const NAVS=['areaSwitch','investTabs','budgetTabs','tabList','screenViews'].map(q).filter(Boolean);
    if(!NAVS.length||typeof MutationObserver!=='function')return;
    const ON='[aria-selected="true"],[aria-pressed="true"]',CHIPS='.inv-chips:not(.inv-chips-soft)';
    // The bending of what is behind the drop, while it moves. Only Chromium draws an SVG filter there.
    const lens=!!window.chrome&&CSS.supports?.('backdrop-filter','url(#lqLens)');
    if(lens){
      // Red bends sideways at the two ends only; green stays at the middle value, so nothing moves up or down.
      const map="<svg xmlns='http://www.w3.org/2000/svg' width='100' height='40' preserveAspectRatio='none'><defs><linearGradient id='x'><stop offset='0' stop-color='#008000'/><stop offset='.24' stop-color='#808000'/><stop offset='.76' stop-color='#808000'/><stop offset='1' stop-color='#ff8000'/></linearGradient></defs><rect width='100' height='40' fill='url(#x)'/></svg>";
      document.body.insertAdjacentHTML('beforeend','<svg class="lq-defs" width="0" height="0" aria-hidden="true"><filter id="lqLens" x="0" y="0" width="1" height="1" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB"><feImage href="data:image/svg+xml,'+encodeURIComponent(map)+'" preserveAspectRatio="none" x="0" y="0" width="1" height="1" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale=".12" xChannelSelector="R" yChannelSelector="G"/></filter></svg>');
    }
    const places=new Map();
    // What names a list that is rebuilt on every change.
    const keyOf=el=>el.id||[el.closest('.invest-app')?.id,el.closest('[data-view]')?.dataset.view,el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')].join('|');
    function chosen(el){
      const on=[...el.querySelectorAll(ON)].filter(x=>x.closest(el.id?'#'+el.id:'.inv-chips')===el);
      return on.length===1?on[0].closest('.tab-slot')||on[0]:null;
    }
    const part=(el,cls)=>el.querySelector(':scope>.'+cls)||el.insertAdjacentElement(cls==='lq-drop'?'afterbegin':'beforeend',Object.assign(document.createElement('i'),{className:cls,ariaHidden:'true'}));
    const px=r=>({left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});
    // The leading edge goes first, the trailing edge follows, the drop thins on the way and settles with a small swell.
    function flow(a,b){
      const dx=b.x-a.x,row=Math.abs(b.y-a.y)<4,ax=a.x+a.w,bx=b.x+b.w;
      if(!row)return [px(a),{...px({x:(a.x+b.x)/2,y:(a.y+b.y)/2+b.h*.1,w:(a.w+b.w)/2*.8,h:b.h*.8}),offset:.45},px(b)];
      const l=dx>0?a.x+dx*.34:a.x+dx*.9,r=dx>0?ax+(bx-ax)*.9:ax+(bx-ax)*.34;
      return [{...px(a),easing:'cubic-bezier(.45,0,.4,1)'},{...px({x:l,y:b.y+b.h*.09,w:r-l,h:b.h*.82}),offset:.42,easing:'cubic-bezier(.3,.2,.3,1)'},{...px({x:b.x-(dx>0?0:3),y:b.y-b.h*.035,w:b.w+3,h:b.h*1.07}),offset:.76,easing:'ease-in-out'},px(b)];
    }
    function place(el,animate){
      const item=chosen(el),key=keyOf(el);
      if(!item){el.classList.remove('lq');el.querySelectorAll(':scope>.lq-drop,:scope>.lq-lens').forEach(x=>x.remove());return;}
      if(!item.offsetWidth)return;
      const fresh=!el.classList.contains('lq');
      el.classList.add('lq');                                      // makes it the offset parent
      // Layout places, not what is seen: a tab that is being moved is measured where it will end.
      const to={x:item.offsetLeft,y:item.offsetTop,w:item.offsetWidth,h:item.offsetHeight},was=places.get(key);
      const drop=part(el,'lq-drop');
      if(!fresh&&was&&['x','y','w','h'].every(k=>Math.abs(was[k]-to[k])<.5)&&drop.style.width)return;
      let from=was;
      // Interrupted: continue from where the drop is now.
      if(drop.getAnimations().length){const s=getComputedStyle(drop);from={x:parseFloat(s.left),y:parseFloat(s.top),w:parseFloat(s.width),h:parseFloat(s.height)};drop.getAnimations().forEach(a=>a.cancel());}
      places.set(key,to);Object.assign(drop.style,px(to));
      if(lens)Object.assign(part(el,'lq-lens').style,px(to));
      if(!animate||!from||!motionAllowed()||(Math.abs(from.x-to.x)<1&&Math.abs(from.y-to.y)<1))return;
      const o={duration:440+Math.min(260,Math.abs(to.x-from.x)*.6),easing:'linear'},k=flow(from,to);
      drop.animate(k,o);
      if(lens)part(el,'lq-lens').animate(k.map((f,n)=>({...f,opacity:n===0||n===k.length-1?0:1})),o);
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
