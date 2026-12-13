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
      if(document.body.dataset.screenPanel==='notes')document.querySelector('#screenViews [data-screen-panel="inputs"]')?.click();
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
    addToggle(q('dataMenuList'));
    document.querySelectorAll('#investApp .invest-menu-list,#budgetApp .invest-menu-list').forEach(addToggle);
    for(const ev of ['anav:invest-view','anav:budget-view'])window.addEventListener(ev,()=>requestAnimationFrame(keepToShown));
    // The fields can be measured only while their panel is on show, so the page is laid out again when it comes back.
    q('screenViews')?.addEventListener('click',()=>requestAnimationFrame(()=>{keepToShown();if(isLite()&&typeof applyViewportLayout==='function')applyViewportLayout();}));
    phone.addEventListener?.('change',apply);
    window.addEventListener('storage',e=>{if(e.key===KEY)apply();});
    apply();
  })();
