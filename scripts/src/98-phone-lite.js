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
      sw.addEventListener('click',e=>{
        const b=e.target.closest('[data-lite-view]');if(!b)return;
        document.querySelector('#screenViews [data-screen-panel="'+b.dataset.liteView+'"]')?.click();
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
      new ResizeObserver(()=>{
        const h=Math.round(top.getBoundingClientRect().height);
        if(!isLite()||h===lastH)return;lastH=h;
        cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(typeof applyViewportLayout==='function')applyViewportLayout();fades();});
      }).observe(top);
    }
    requestAnimationFrame(fades);
    phone.addEventListener?.('change',apply);
    window.addEventListener('storage',e=>{if(e.key===KEY)apply();});
    apply();
  })();
