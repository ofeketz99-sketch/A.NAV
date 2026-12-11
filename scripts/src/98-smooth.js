
  // v095 · Moving between tabs. Each tab of the investments and the budget keeps its own place in the page: going back to a
  // list finds it where it was, and a tab opened for the first time starts at its top (before, it took the place of the tab
  // before it). The view that opens fades in briefly, unless the system asks for less motion.
  (function(){
    const AREAS={budget:{app:q('budgetApp'),ev:'anav:budget-view'},invest:{app:q('investApp'),ev:'anav:invest-view'}};
    const calm=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion:reduce)'):{matches:true};
    const places={};
    for(const [name,a] of Object.entries(AREAS)){
      if(!a.app)continue;
      const stage=a.app.querySelector('.invest-stage');if(!stage)continue;
      const shown=()=>a.app.querySelector('.invest-view:not([hidden])')?.dataset.view||null;
      let view=shown(),moving=false;
      // While a view is being changed, the scroll that comes from the change itself is not a place to remember.
      stage.addEventListener('scroll',()=>{if(view&&!moving&&!a.app.hidden)places[name+'|'+view]=stage.scrollTop;},{passive:true});
      window.addEventListener(a.ev,e=>{
        if(e.detail?.area!==name||a.app.hidden)return;
        const next=shown();if(!next)return;
        const fresh=next!==view,y=places[name+'|'+next]||0;view=next;moving=true;
        // The view was drawn by now (its own listener came first); its place is set once the layout is done.
        requestAnimationFrame(()=>{
          if(fresh||Math.abs(stage.scrollTop-y)>2)stage.scrollTop=y;
          setTimeout(()=>{moving=false;},120);
          if(fresh&&!calm.matches){
            const panel=a.app.querySelector('.invest-view:not([hidden])');
            panel?.animate([{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:190,easing:'cubic-bezier(.2,.8,.2,1)'});
          }
        });
      });
    }
  })();
