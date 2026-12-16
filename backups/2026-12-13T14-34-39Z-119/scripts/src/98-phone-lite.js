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
    function apply(){
      const on=isLite();
      if(root.classList.contains('phone-lite')!==on){
        root.classList.toggle('phone-lite',on);
        if(typeof applyViewportLayout==='function')applyViewportLayout();
        if(typeof renderResults==='function')requestAnimationFrame(()=>renderResults());
      }
      labels();keepToShown();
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
      if(e.target.closest('input,select,textarea,.value-box,.range-control,.field-help,.field-mobile-menu,.goal-options,.goal-lock-btn,[data-set-reset],[data-clear-reset],[data-rename-field]'))return;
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
    // v114: "עוד (3)" under the main fields opens the advanced ones (.is-secondary) of the calculator on screen.
    const more=document.createElement('button');
    more.type='button';more.className='lite-more-btn';more.hidden=true;more.setAttribute('aria-expanded','false');
    body?.after(more);
    function moreSync(){
      const n=body?body.querySelectorAll(':scope>.field.is-secondary').length:0,open=q('financeApp').classList.contains('lite-more');
      more.hidden=!isLite()||!n||q('financeApp').classList.contains('lite-all');
      more.textContent=open?'פחות':'עוד '+n+' שדות';
      more.setAttribute('aria-expanded',String(open));
    }
    // v115: opening "עוד" brings the advanced fields into view (the small numbers above fold away, 99-phone-lite.css).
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
    // v117: "עוד" slides: the extra fields grow from nothing while the four small numbers above fold up (lite-fold,
    // 99-phone-lite.css), so the data move up into the room instead of jumping; "פחות" plays it back.
    const appEl=q('financeApp');
    const secondary=()=>body?[...body.querySelectorAll(':scope>.field.is-secondary')]:[];
    const statGrid=()=>document.querySelector('#contentLayout .workspace>.results>.stat-grid');
    more.addEventListener('click',()=>{
      const open=!appEl.classList.contains('lite-more');
      if(open){
        foldOpen(secondary(),()=>{appEl.classList.add('lite-more');moreSync();},new Map(secondary().map(el=>[el,0])));
        const g=statGrid();
        if(g&&document.body.dataset.screenPanel!=='chart')foldClose([g],()=>appEl.classList.add('lite-fold'));
        else appEl.classList.add('lite-fold');
        reveal(more);
      }else{
        const g=statGrid();
        foldClose(secondary(),()=>{appEl.classList.remove('lite-more');moreSync();below();});
        foldOpen(g?[g]:[],()=>appEl.classList.remove('lite-fold'),g?new Map([[g,0]]):undefined);
        panelEl?.scrollTo({top:0,behavior:motionAllowed()?'smooth':'auto'});below();
      }
    });
    // v117: when every field fits in the panel as it is, all are shown and "עוד" is not (lite-all). Measured with the extra
    // fields on show, the small numbers unfolded and no slider open, in one task, so nothing is painted in between.
    let fitDue=0;
    function fitAll(){
      fitDue=0;
      if(!body||!panelEl)return;
      const n=secondary().length,was=appEl.classList.contains('lite-all');
      if(!isLite()||!n||!panelEl.getClientRects().length){if(was){appEl.classList.remove('lite-all');moreSync();}return;}
      if(document.querySelector('#contentLayout [data-folding]')){soonFit(260);return;}   // measured once rows stop sliding
      const hadMore=appEl.classList.contains('lite-more'),hadFold=appEl.classList.contains('lite-fold'),hadDense=appEl.classList.contains('lite-dense');
      const opened=[...body.querySelectorAll('.field.lite-open')];
      opened.forEach(x=>x.classList.remove('lite-open'));
      const hadTop=appEl.style.getPropertyValue('--lite-top-chart');
      appEl.classList.remove('lite-more','lite-fold','lite-dense');appEl.style.removeProperty('--lite-top-chart');appEl.classList.add('lite-all');
      more.hidden=true;
      const room=()=>panelEl.scrollHeight<=panelEl.clientHeight+1;
      // dense: only if none of the small numbers is cut in their one row
      const uncut=()=>[...document.querySelectorAll('#contentLayout .results .stat-number')].every(n=>!n.getClientRects().length||n.scrollWidth<=n.clientWidth+1);
      let fits=room();
      if(!fits){
        appEl.classList.add('lite-dense');fits=room()&&uncut();
        // the chart view: its box gives what is missing, if it stays at least 150px high
        const top=document.querySelector('#contentLayout .workspace>.results');
        if(!fits&&top&&document.body.dataset.screenPanel==='chart'){
          const h=Math.floor(top.getBoundingClientRect().height-(panelEl.scrollHeight-panelEl.clientHeight)-1);
          if(h>=150){appEl.style.setProperty('--lite-top-chart',h+'px');fits=room();}
          if(!fits)appEl.style.removeProperty('--lite-top-chart');
        }
        if(!fits)appEl.classList.remove('lite-dense');
      }
      opened.forEach(x=>x.classList.add('lite-open'));
      if(!fits){appEl.classList.remove('lite-all');appEl.classList.toggle('lite-more',hadMore);appEl.classList.toggle('lite-fold',hadFold);}
      moreSync();below();
      if((hadDense!==appEl.classList.contains('lite-dense')||hadTop!==appEl.style.getPropertyValue('--lite-top-chart'))&&typeof renderResults==='function')requestAnimationFrame(()=>renderResults());
    }
    function soonFit(ms){clearTimeout(fitDue);fitDue=setTimeout(()=>requestAnimationFrame(fitAll),ms||0);}
    if(panelEl&&'ResizeObserver' in window)new ResizeObserver(()=>soonFit(0)).observe(panelEl);
    q('screenViews')?.addEventListener('click',()=>soonFit(0));
    if(body)new MutationObserver(()=>{moreSync();requestAnimationFrame(below);soonFit(0);}).observe(body,{childList:true});
    moreSync();
    phone.addEventListener?.('change',moreSync);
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
        cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(typeof applyViewportLayout==='function')applyViewportLayout();fades();soonFit(0);});
      }).observe(top);
      top.addEventListener('anav:settled',()=>{lastH=Math.round(top.getBoundingClientRect().height);if(typeof applyViewportLayout==='function')applyViewportLayout();fades();soonFit(0);});
    }
    requestAnimationFrame(fades);
    phone.addEventListener?.('change',apply);
    window.addEventListener('storage',e=>{if(e.key===KEY)apply();});
    apply();
  })();
