  // v109 · The phone version is for work on the go: on phones (≤760px) html.phone-lite keeps the everyday screens and hides
  // the deep ones. Calculators: data, results and chart (no notebook, scenarios, full reset or colour picker). Investments:
  // log, allocation and performance. Budget: this month, all charges and insights. Nothing is deleted or turned off: the
  // hidden screens keep their data, and "גרסה מלאה" in the menu of each area brings everything back on this device
  // (localStorage anav.phone.full.v1). The layout itself is in 99-phone-lite.css; the number of fields on a page in
  // applyViewportLayout (98-fixed-screen.js).
  (function(){
    const root=document.documentElement,app=q('financeApp');
    if(!app||typeof matchMedia!=='function')return;
    const phone=matchMedia('(max-width:760px)'),KEY='anav.phone.full.v1';
    const pocket=q('calcDock'),pocketHome=pocket?.parentNode,pocketNext=pocket?.nextSibling;
    const LITE_VIEWS={invest:['log','holdings','performance'],budget:['month','charges','insights']};
    const full=()=>{try{return localStorage.getItem(KEY)==='1';}catch(e){return false;}};
    const isLite=()=>phone.matches&&!full();
    // A screen that the light version hides is never the one on show: the first screen that it keeps opens instead.
    function keepToShown(){
      if(!isLite())return;
      // v111: the data are always on screen, under the results; the top shows the results or the chart.
      const panel=document.body.dataset.screenPanel;
      if(panel==='notes'||panel==='inputs')document.querySelector('#screenViews [data-screen-panel="summary"]')?.click();
      for(const [area,views] of Object.entries(LITE_VIEWS)){
        const tabs=[...document.querySelectorAll('[data-'+area+'-view]')];
        const on=tabs.find(b=>b.getAttribute('aria-selected')==='true');
        if(on&&!views.includes(on.dataset[area+'View']))tabs.find(b=>b.dataset[area+'View']===views[0])?.click();
      }
    }
    const labels=()=>{for(const b of document.querySelectorAll('.phone-full-toggle'))b.textContent=full()?'גרסה מקוצרת לטלפון':'גרסה מלאה';};
    function fitAreaLabels(){
      const narrow=isLite()&&innerWidth<=360;
      for(const [area,longName,shortName] of [['calc','מחשבונים','חישוב'],['invest','השקעות','תיק'],['budget','ניהול תקציב','תקציב']]){
        const button=document.querySelector('#areaSwitch [data-area-target="'+area+'"]');
        if(button)button.textContent=narrow?shortName:longName;
      }
    }
    function placePocket(on){
      if(!pocket||!pocketHome)return;
      if(on){if(pocket.parentNode!==app)app.append(pocket);}
      else{
        if(pocket.classList.contains('is-open'))openCalc(false);
        if(pocket.parentNode!==pocketHome)pocketHome.insertBefore(pocket,pocketNext);
      }
    }
    if(pocket)new MutationObserver(()=>{
      if(document.body.classList.contains('schedule-open')&&pocket.classList.contains('is-open'))openCalc(false);
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    function apply(){
      const on=isLite();
      placePocket(on);
      if(root.classList.contains('phone-lite')!==on){
        root.classList.toggle('phone-lite',on);
        if(typeof applyViewportLayout==='function')applyViewportLayout();
        if(typeof renderResults==='function')requestAnimationFrame(()=>renderResults());
      }
      labels();fitAreaLabels();keepToShown();
      if(typeof applyShown==='function')applyShown();
    }
    // The switch sits at the end of the menu of each area; it is shown on phones only (.menu-phone).
    function addToggle(list){
      if(!list||list.querySelector('.phone-full-toggle'))return;
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','menuitem');b.className='menu-phone phone-full-toggle';
      b.title='בטלפון: להציג את כל המסכים והכלים, או רק את מה שצריך בדרכים';
      b.addEventListener('click',e=>{
        e.stopPropagation();
        try{localStorage.setItem(KEY,full()?'0':'1');}catch(err){}
        list.hidden=true;
        list.closest('.data-menu,.invest-menu')?.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');
        apply();
      });
      const note=list.querySelector(':scope > .data-menu-note');
      note?list.insertBefore(b,note):list.append(b);
    }
    // v111 · The switch of the top of a calculator ("תוצאות | גרף"), above the results. It only presses the matching button
    // of #screenViews (hidden in the light version), so the view is kept and drawn by 98-fixed-screen.js as before.
    const work=document.querySelector('#contentLayout .workspace');
    if(work&&!work.querySelector(':scope > .lite-view-switch')){
      const sw=document.createElement('div');
      sw.className='lite-view-switch';sw.setAttribute('role','tablist');sw.setAttribute('aria-label','תצוגה עליונה');
      sw.innerHTML='<button type="button" role="tab" data-lite-view="summary">תוצאות</button><button type="button" role="tab" data-lite-view="chart">גרף</button>';
      work.prepend(sw);
      // v117: the top fades out, changes, and fades in while its height slides to the new one (the data below follow),
      // instead of a cut and a fade from nothing. The switch itself answers the tap at once.
      sw.addEventListener('click',e=>{
        const b=e.target.closest('[data-lite-view]');if(!b||b.getAttribute('aria-selected')==='true')return;
        for(const x of sw.children)x.setAttribute('aria-selected',String(x===b));
        const press=()=>document.querySelector('#screenViews [data-screen-panel="'+b.dataset.liteView+'"]')?.click();
        const top=()=>document.querySelector('#contentLayout .workspace>.results');
        if(typeof fadeSwap!=='function'){press();return;}
        fadeSwap('lite-view',top,()=>{const t=top(),h=t?t.getBoundingClientRect().height:0;foldOpen([t],press,new Map([[t,h]]));},top);
      });
      const sync=()=>{const p=document.body.dataset.screenPanel;for(const b of sw.children){const on=b.dataset.liteView===(p==='chart'?'chart':'summary');b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}};
      new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-screen-panel']});
      sync();
    }
    addToggle(q('dataMenuList'));
    document.querySelectorAll('#investApp .invest-menu-list,#budgetApp .invest-menu-list').forEach(addToggle);
    // v120 · On the phone the user chooses what is on show: which calculators are in their row, and whether the investments and
    // the budget are in the row of areas (say, only the position calculator and the budget). Kept on this device only
    // (localStorage anav.phone.show.v1, the list of what is hidden), outside the saved data; the desktop and the full version
    // show everything. One thing at least stays. A hidden calculator or area that is on show gives way to the first one shown;
    // with no calculator left, the calculators' area goes from the row of areas too.
    const SHOW_KEY='anav.phone.show.v1';
    const hiddenSet=()=>{try{const v=JSON.parse(localStorage.getItem(SHOW_KEY)||'[]');return Array.isArray(v)?v.map(String):[];}catch(e){return [];}};
    const calcSlots=()=>[...document.querySelectorAll('#tabList>.tab-slot')];
    const areaBtn=k=>document.querySelector('#areaSwitch [data-area-target="'+k+'"]');
    function applyShown(){
      const off=isLite()?hiddenSet():[];
      const slots=calcSlots(),calcOn=slots.filter(s=>!off.includes(s.dataset.tab));
      for(const s of slots)s.classList.toggle('lite-off',off.includes(s.dataset.tab));
      const areaOff={calc:!calcOn.length,invest:off.includes('area:invest'),budget:off.includes('area:budget')};
      for(const [k,v] of Object.entries(areaOff))areaBtn(k)?.classList.toggle('lite-off',v);
      const on=document.querySelector('#tabList .tab[aria-selected="true"]');
      if(calcOn.length&&on&&off.includes(on.dataset.tab))calcOn[0].querySelector('.tab')?.click();
      const area=document.querySelector('#areaSwitch [aria-selected="true"]')?.dataset.areaTarget;
      if(area&&areaOff[area]){const next=['calc','invest','budget'].find(k=>!areaOff[k]);if(next)areaBtn(next)?.click();}
      fades();
    }
    function openShowSheet(){
      document.querySelector('.lite-show-sheet')?.remove();
      const off=hiddenSet(),items=[...calcSlots().map(s=>[s.dataset.tab,s.querySelector('.tab-label')?.textContent||s.dataset.tab]),['area:invest','השקעות'],['area:budget','ניהול תקציב']];
      const box=([k,label])=>`<label><input type="checkbox" value="${escapeHtml(k)}"${off.includes(k)?'':' checked'}><span>${escapeHtml(label)}</span></label>`;
      const sheet=document.createElement('div');
      sheet.className='lite-show-sheet';
      sheet.innerHTML='<div class="lite-show-card" role="dialog" aria-modal="true" aria-labelledby="liteShowTitle"><b id="liteShowTitle">מה יוצג בטלפון</b>'+
        '<small>רק במכשיר הזה. הנתונים של מה שמוסתר נשמרים.</small><p>מחשבונים</p><div class="lite-show-grid">'+items.slice(0,-2).map(box).join('')+
        '</div><p>אזורים</p><div class="lite-show-grid">'+items.slice(-2).map(box).join('')+'</div><button type="button" class="lite-show-done">סיום</button></div>';
      document.body.append(sheet);
      const boxes=[...sheet.querySelectorAll('input')];
      const guard=()=>{const n=boxes.filter(b=>b.checked).length;for(const b of boxes)b.disabled=b.checked&&n===1;};   // one stays
      sheet.addEventListener('change',()=>{
        try{localStorage.setItem(SHOW_KEY,JSON.stringify(boxes.filter(b=>!b.checked).map(b=>b.value)));}catch(e){}
        guard();applyShown();
      });
      guard();
      const close=()=>{if(!sheet.isConnected)return;const go=()=>sheet.remove();motionAllowed()?sheet.animate([{opacity:1},{opacity:0}],{duration:160}).finished.then(go,go):go();};
      sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('.lite-show-done'))close();});
      sheet.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
      if(motionAllowed()){sheet.animate([{opacity:0},{opacity:1}],{duration:180});sheet.firstChild.animate([{transform:'translateY(18px)'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.22,1,.36,1)'});}
      sheet.querySelector('.lite-show-done').focus();
    }
    function addShowItem(list){
      if(!list||list.querySelector('.phone-show-pick'))return;
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','menuitem');b.className='menu-phone phone-show-pick';b.textContent='מה יוצג בטלפון';
      b.addEventListener('click',e=>{
        e.stopPropagation();list.hidden=true;
        list.closest('.data-menu,.invest-menu')?.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');
        openShowSheet();
      });
      const t=list.querySelector('.phone-full-toggle');t?list.insertBefore(b,t):list.append(b);
    }
    addShowItem(q('dataMenuList'));
    document.querySelectorAll('#investApp .invest-menu-list,#budgetApp .invest-menu-list').forEach(addShowItem);
    for(const ev of ['anav:invest-view','anav:budget-view'])window.addEventListener(ev,()=>requestAnimationFrame(keepToShown));
    // The fields can be measured only while their panel is on show, so the page is laid out again when it comes back.
    q('screenViews')?.addEventListener('click',()=>requestAnimationFrame(()=>{keepToShown();if(isLite()&&typeof applyViewportLayout==='function')applyViewportLayout();}));
    // Back in the calculators, the chosen calculator is brought into view in its row.
    q('areaSwitch')?.addEventListener('click',()=>setTimeout(()=>{const on=q('tabList')?.querySelector('.tab[aria-selected="true"]');if(isLite()&&on)(on.closest('.tab-slot')||on).scrollIntoView({inline:'nearest',block:'nearest'});fades();},80));
    for(const ev of ['anav:invest-view','anav:budget-view'])window.addEventListener(ev,()=>setTimeout(fades,80));
    // v112: the row of calculators fades only on the side where tabs are hidden (99-phone-lite.css, data-fade).
    // v114: a field's slider opens under its row when the row is tapped (not its value, its "?" or its menu), one at a time;
    // the open one stays open when the calculator is drawn again.
    const body=q('controlsBody');let openKey='';
    const activeTab=()=>document.querySelector('#tabList .tab[aria-selected="true"]')?.dataset.tab||'';
    body?.addEventListener('click',e=>{
      if(!isLite())return;
      if(e.target.closest('input,select,textarea,.value-box,.range-control,.field-help,.field-mobile-menu,.pos-target-switch,.goal-options,.goal-lock-btn,[data-set-reset],[data-clear-reset],[data-rename-field]'))return;
      const f=e.target.closest('.field');if(!f||!f.querySelector('.range-control'))return;
      e.preventDefault();   // a tap on the name does not focus the hidden slider
      const open=!f.classList.contains('lite-open');
      // v117: the rows slide open and shut (their height), so the rows below move instead of jumping.
      const rows=[...new Set([...body.querySelectorAll('.field.lite-open'),f])];
      foldOpen(rows,()=>{
        for(const x of body.querySelectorAll('.field.lite-open'))x.classList.remove('lite-open');
        f.classList.toggle('lite-open',open);
      });
      openKey=open?activeTab()+'.'+f.dataset.field:'';
      if(open)reveal(f);else below();
    });
    // v119: no "עוד" any more: every field of a calculator is in one list that is scrolled with the finger (no scroll bar),
    // and the top keeps its own height. The fields that were behind "עוד" (.is-secondary) are always shown in the light
    // version (99-phone-lite.css). The list fades at its foot while there is more below it (data-below).
    const panelEl=body?.closest('.panel');
    function below(){if(!panelEl)return;const on=isLite()&&panelEl.scrollHeight-panelEl.clientHeight-panelEl.scrollTop>2;panelEl.toggleAttribute('data-below',on);}
    // Only the panel scrolls (scrollIntoView would also move its ancestors, which hide their overflow).
    function reveal(el){
      if(!panelEl||!el)return;
      // v117: rows slide open for 240ms; the place is measured once they are open.
      const wait=motionAllowed()?250:0;
      setTimeout(()=>requestAnimationFrame(()=>{
        const p=panelEl.getBoundingClientRect(),r=el.getBoundingClientRect(),pad=8;
        let d=0;if(r.bottom>p.bottom-pad)d=r.bottom-p.bottom+pad;if(r.top-d<p.top+pad)d=r.top-p.top-pad;
        if(Math.abs(d)>1)panelEl.scrollBy({top:d,behavior:motionAllowed()?'smooth':'auto'});
        setTimeout(below,350);below();
      }),wait);
    }
    panelEl?.addEventListener('scroll',below,{passive:true});
    window.addEventListener('resize',below);
    window.addEventListener('resize',fitAreaLabels);
    if(panelEl&&'ResizeObserver' in window)new ResizeObserver(()=>requestAnimationFrame(below)).observe(panelEl);
    // A calculator drawn again (another tab) starts at the top of its list.
    let listTab=activeTab();
    if(body)new MutationObserver(()=>{if(activeTab()!==listTab){listTab=activeTab();panelEl?.scrollTo({top:0});}requestAnimationFrame(below);}).observe(body,{childList:true});
    if(body)new MutationObserver(()=>{
      if(!openKey)return;
      const [tab,id]=openKey.split('.');
      if(tab!==activeTab()){openKey='';return;}
      const f=body.querySelector('.field[data-field="'+id+'"]');if(f&&!f.classList.contains('lite-open'))f.classList.add('lite-open');
    }).observe(body,{childList:true});
    // v113: the same for the views of investments and the budget.
    const rows=['tabList','investTabs','budgetTabs'].map(q).filter(Boolean);
    function fades(){
      for(const row of rows){
        if(!row.offsetWidth)continue;
        const x=Math.abs(row.scrollLeft),max=row.scrollWidth-row.clientWidth;   // RTL: 0 is the right end, the start
        const right=x>1,left=x<max-1;
        row.dataset.fade=right&&left?'both':right?'right':left?'left':'none';
      }
    }
    for(const row of rows){row.addEventListener('scroll',fades,{passive:true});row.addEventListener('click',()=>setTimeout(fades,120));}
    window.addEventListener('resize',fades);
    // v112: the results take their own height, so when they grow or shrink the fields are paged again to the room left.
    const top=document.querySelector('#contentLayout .workspace>.results');
    if(top&&'ResizeObserver' in window){
      let lastH=0,raf=0;
      // v117: while the top slides to a new height (a fold), the layout is redone once, when it stops.
      let settle=0;
      new ResizeObserver(()=>{
        if(!isLite())return;
        if(top.matches('[data-folding]')||top.querySelector('[data-folding]')){clearTimeout(settle);settle=setTimeout(()=>top.dispatchEvent(new Event('anav:settled')),260);return;}
        const h=Math.round(top.getBoundingClientRect().height);
        if(h===lastH)return;lastH=h;
        cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(typeof applyViewportLayout==='function')applyViewportLayout();fades();below();});
      }).observe(top);
      top.addEventListener('anav:settled',()=>{lastH=Math.round(top.getBoundingClientRect().height);if(typeof applyViewportLayout==='function')applyViewportLayout();fades();below();});
    }
    requestAnimationFrame(fades);
    phone.addEventListener?.('change',apply);
    window.addEventListener('storage',e=>{if(e.key===KEY)apply();});
    apply();
  })();
