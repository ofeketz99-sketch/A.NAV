
  // Fixed-screen navigation: no wheel- or touch-scrolling required on any viewport.
  let screenPanel='inputs';
  let currentFieldPage=0;
  let layoutTab=null;
  const panels=['inputs','summary','chart','notes'];
  function setScreenPanel(panel){
    if(!panels.includes(panel))return;
    screenPanel=panel;
    document.body.dataset.screenPanel=panel;
    q('screenViews').querySelectorAll('[data-screen-panel]').forEach(button=>{
      const selected=button.dataset.screenPanel===panel;
      button.setAttribute('aria-selected',String(selected));
      button.tabIndex=selected?0:-1;
    });
    // A chart rendered while hidden has no measurable geometry.
    if(panel==='chart'&&typeof renderResults==='function')renderResults();
  }
  function applyViewportLayout(){
    const root=q('controlsBody');
    if(!root)return;
    const fields=[...root.children].filter(el=>!el.classList.contains('is-target-off'));   // v121: the target fields not on show
    if(layoutTab!==active){layoutTab=active;currentFieldPage=0;}
    root.dataset.count=String(fields.length);
    const mobile=window.matchMedia('(max-width:1050px)').matches;
    const available=window.innerHeight;
    // Page through inputs on narrow displays. All inputs remain mounted.
    // v109: the light phone version (html.phone-lite, 98-phone-lite.js) has compact rows and one bar less, so a page holds
    // more. Its rows differ in height (a select, a row of bands), so the page is measured: from the first guess, one field
    // less until the last field and the pager are inside the panel. A hidden panel cannot be measured and keeps the guess.
    const lite=document.documentElement.classList.contains('phone-lite');
    // v114: the light version shows every field (one row each, the slider opens under the row tapped), so it has no pages.
    let perPage=!mobile||lite?fields.length:
      available<=640?2:available<=820?3:4;
    const page=()=>{
      const pages=Math.max(1,Math.ceil(fields.length/Math.max(1,perPage)));
      currentFieldPage=Math.min(Math.max(0,currentFieldPage),pages-1);
      fields.forEach((element,index)=>{
        element.hidden=mobile&&(index<currentFieldPage*perPage||index>=(currentFieldPage+1)*perPage);
      });
      root.style.setProperty('--visible-count',String(mobile?Math.min(perPage,fields.length-currentFieldPage*perPage):fields.length));
      q('fieldPager').hidden=!mobile||pages===1;
      q('fieldPageLabel').textContent=(currentFieldPage+1)+' / '+pages;
      q('fieldPagePrev').disabled=currentFieldPage===0;
      q('fieldPageNext').disabled=currentFieldPage===pages-1;
    };
    page();
    const panel=root.closest('.panel');
    // v114: the measured paging of v109 is gone with the pages of the light version (its pages did not line up: a field
    // could be skipped and "הבא" could stop before the last page).
    if(!mobile){
      document.body.dataset.screenPanel='desktop';
    }else{
      document.body.dataset.screenPanel=screenPanel;
    }
  }
  q('screenViews').addEventListener('click',event=>{
    const button=event.target.closest('[data-screen-panel]');
    if(!button||button.dataset.screenPanel===screenPanel)return;
    // The light phone switch already animates its own result panel. Direct navigation in the full
    // phone layout uses the same soft page change, including data and notebook pages.
    if(event.isTrusted&&window.matchMedia('(max-width:1050px)').matches&&typeof fadeSwap==='function'){
      const visible=()=>document.querySelector(screenPanel==='inputs'?'#contentLayout .panel.controls':screenPanel==='notes'?'#contentLayout .notes-panel':'#contentLayout .results');
      fadeSwap('screen-panel',visible,()=>setScreenPanel(button.dataset.screenPanel),visible);
    }else setScreenPanel(button.dataset.screenPanel);
  });
  q('fieldPagePrev').addEventListener('click',()=>{
    const change=()=>{currentFieldPage=Math.max(0,currentFieldPage-1);applyViewportLayout();};
    if(typeof fadeSwap==='function')fadeSwap('field-page',q('controlsBody'),change,q('controlsBody'));
    else change();
  });
  q('fieldPageNext').addEventListener('click',()=>{
    const change=()=>{currentFieldPage++;applyViewportLayout();};
    if(typeof fadeSwap==='function')fadeSwap('field-page',q('controlsBody'),change,q('controlsBody'));
    else change();
  });
  let layoutFrame=null;
  window.addEventListener('resize',()=>{
    if(layoutFrame)cancelAnimationFrame(layoutFrame);
    layoutFrame=requestAnimationFrame(()=>{
      layoutFrame=null;applyViewportLayout();
      if(!window.matchMedia('(max-width:1050px)').matches||screenPanel==='chart')renderResults();
    });
  });
