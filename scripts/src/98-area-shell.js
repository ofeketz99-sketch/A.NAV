
  // Top-level areas (calculators / investments / budget) share one frame (logo, header, footer).
  // The calculator DOM stays mounted while hidden, so its ids, state and storage are untouched by switching.
  // Each area's accent comes from CSS (!important beats the inline per-tab accent), so applyTabAccent can keep running.
  (function(){
    const switcher=q('areaSwitch');
    if(!switcher)return;
    const AREA_KEY='anav.shell.v1';
    // saved: the field of the stored state that holds the area's open view. attr/data: how its tabs name a view.
    // color: the background of the area (--ambient in 99-area-colors.css), swept out when leaving it.
    const CALC_COLOR='#8e2350';
    const AREAS={
      invest:{root:q('investApp'),tabs:q('investTabs'),attr:'[data-invest-view]',data:'investView',saved:'view',color:'#3c7d52',views:['log','holdings','performance','cash','analysis','boards']},
      budget:{root:q('budgetApp'),tabs:q('budgetTabs'),attr:'[data-budget-view]',data:'budgetView',saved:'budgetView',color:'#3a64a0',views:['month','charges','fixed','months','cards','insights','labels']},
      // Opened from the logo; it has no views of its own and nothing to remember.
      home:{root:q('homeApp'),tabs:null,btn:'homeBtn',color:'#8a5a2b',views:[]},
      // v146: the content hub (98-content.js), opened from its button in the header; no tabs either.
      content:{root:q('contentApp'),tabs:null,btn:'contentBtn',color:'#6b4a2b',views:[]}
    };
    for(const k of Object.keys(AREAS))if(!AREAS[k].root||(!AREAS[k].tabs&&!q(AREAS[k].btn)))delete AREAS[k];
    if(!AREAS.invest)return;
    const areas=['calc',...Object.keys(AREAS)];
    const soloBtn=k=>AREAS[k]&&!AREAS[k].tabs?q(AREAS[k].btn):null;   // the button of an area without tabs (home, content)
    const tabbed=()=>Object.entries(AREAS).filter(([,a])=>a.tabs);
    let area='calc';
    const open={};
    for(const [k,a] of tabbed())open[k]=a.views[0];
    try{
      const saved=JSON.parse(localStorage.getItem(AREA_KEY)||'null');
      if(saved&&typeof saved==='object'){
        if(areas.includes(saved.area))area=saved.area;
        for(const [k,a] of tabbed())if(a.views.includes(saved[a.saved]))open[k]=saved[a.saved];
      }
    }catch(_){}
    const persist=()=>{try{localStorage.setItem(AREA_KEY,JSON.stringify(Object.assign({area},...tabbed().map(([k,a])=>({[a.saved]:open[k]})))));}catch(_){}};
    const areaButtons=[...switcher.querySelectorAll('[data-area-target]')];
    for(const [,a] of tabbed())a.buttons=[...a.tabs.querySelectorAll(a.attr)];
    function selectTabs(buttons,attr,value){
      buttons.forEach(b=>{const on=b.dataset[attr]===value;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
    }
    function render(){
      app.dataset.area=area;
      // Hidden calculator controls leave the keyboard order too.
      for(const id of ['contentLayout','screenViews'])q(id).inert=area!=='calc';
      selectTabs(areaButtons,'areaTarget',area);
      for(const k of Object.keys(AREAS))soloBtn(k)?.setAttribute('aria-current',area===k?'page':'false');
      if(soloBtn(area))areaButtons[0].tabIndex=0;   // the switch stays reachable when none of its areas is open
      for(const [k,a] of Object.entries(AREAS)){
        a.root.hidden=area!==k;
        if(!a.tabs)continue;
        selectTabs(a.buttons,a.data,open[k]);
        a.root.querySelectorAll('.invest-view').forEach(panel=>{panel.hidden=panel.dataset.view!==open[k];});
      }
      // Views that draw charts measure themselves once visible.
      if(typeof CustomEvent==='function'){
        window.dispatchEvent(new CustomEvent('anav:invest-view',{detail:{area,view:open.invest}}));
        if(AREAS.home)window.dispatchEvent(new CustomEvent('anav:home-view',{detail:{area}}));
        if(AREAS.content)window.dispatchEvent(new CustomEvent('anav:content-view',{detail:{area}}));
        if(AREAS.budget)window.dispatchEvent(new CustomEvent('anav:budget-view',{detail:{area,view:open.budget}}));
      }
    }
    function enter(el){
      if(!motionAllowed()||!el)return;
      el.animate([{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0)'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});   // v133: into focus
    }
    // v117: a tap fades the area on show out and the new one in (fadeSwap, 75-motion-helpers.js); a change made by another
    // module (anav:go) is made at once, since it may open a view right after.
    const areaRoot=a=>a==='calc'?q('contentLayout'):AREAS[a]?.root;
    function setArea(next,user){
      if(next===area||!areas.includes(next))return;
      if(user&&typeof fadeSwap==='function'){
        fadeSwap('area',()=>areaRoot(area),()=>changeArea(next,false),()=>areaRoot(next));
        return;
      }
      changeArea(next,true);
    }
    function changeArea(next,show){
      if(next===area||!areas.includes(next))return;
      const button=a=>soloBtn(a)||switcher.querySelector('[data-area-target="'+a+'"]'),from=button(area),to=button(next);
      const dir=Math.sign(to.getBoundingClientRect().left-from.getBoundingClientRect().left);
      // v111: the colour on screen (a colour chosen in the settings, 98-settings.js), else the area's own.
      let shown='';try{shown=getComputedStyle(app).getPropertyValue('--ambient').trim();}catch(e){}
      const prevColor=shown||(AREAS[area]?AREAS[area].color:CALC_COLOR);
      area=next;render();persist();
      playNavMotion(dir,prevColor);
      if(area==='calc'){
        // Charts rendered while hidden have no geometry; redo layout now that the calculators are visible again.
        applyViewportLayout();renderResults();if(show)enter(q('contentLayout'));
      }else if(show)enter(AREAS[area].root.querySelector(area==='home'?'.home-stage':area==='content'?'.content-stage':'.invest-stage'));
    }
    function setView(k,next,user){
      const a=AREAS[k];
      if(next===open[k]||!a.views.includes(next))return;
      const shownView=()=>a.root.querySelector('.invest-view:not([hidden])');
      if(user&&typeof fadeSwap==='function'&&!a.root.hidden){
        fadeSwap('view-'+k,shownView,()=>{if(open[k]!==next&&a.views.includes(next)){open[k]=next;render();persist();}},shownView);
        return;
      }
      open[k]=next;render();persist();
      enter(shownView());
    }
    // Arrow keys move between tabs (RTL: left is "next"), Home/End jump to the ends.
    function tabKeys(buttons,choose){
      return e=>{
        const i=buttons.indexOf(e.target.closest('[role="tab"]'));
        if(i<0)return;
        const step={ArrowLeft:1,ArrowRight:-1}[e.key];
        let n=null;
        if(step)n=(i+step+buttons.length)%buttons.length;
        else if(e.key==='Home')n=0;
        else if(e.key==='End')n=buttons.length-1;
        if(n===null)return;
        e.preventDefault();choose(buttons[n]);buttons[n].focus();
      };
    }
    switcher.addEventListener('click',e=>{const b=e.target.closest('[data-area-target]');if(b)setArea(b.dataset.areaTarget,true);});
    switcher.addEventListener('keydown',tabKeys(areaButtons,b=>setArea(b.dataset.areaTarget,true)));
    for(const k of Object.keys(AREAS))soloBtn(k)?.addEventListener('click',()=>setArea(k,true));
    for(const [k,a] of tabbed()){
      a.tabs.addEventListener('click',e=>{const b=e.target.closest(a.attr);if(b)setView(k,b.dataset[a.data],true);});
      a.tabs.addEventListener('keydown',tabKeys(a.buttons,b=>setView(k,b.dataset[a.data],true)));
    }
    // Another module opens a view of its own area (a month chosen in the months list).
    window.addEventListener('anav:open-view',e=>{const d=e.detail||{};if(AREAS[d.area])setView(d.area,d.view);});
    window.addEventListener('anav:go',e=>{const d=e.detail||{};setArea(d.area);if(AREAS[d.area]?.tabs&&d.view)setView(d.area,d.view);});
    // Ctrl+Z belongs to the open area: it must not undo hidden calculator edits while another area is open.
    // v078: in investments and budget it is sent to that area (anav:undo); inside a text field the browser's own undo stays.
    window.addEventListener('keydown',e=>{
      if(area==='calc'||!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey||e.key.toLowerCase()!=='z')return;
      e.stopImmediatePropagation();
      if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
      e.preventDefault?.();if(typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('anav:undo',{detail:{area}}));
    },true);
    render();
  })();
