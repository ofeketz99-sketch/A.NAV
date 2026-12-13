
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
    const fields=[...root.children];
    if(layoutTab!==active){layoutTab=active;currentFieldPage=0;}
    root.dataset.count=String(fields.length);
    const mobile=window.matchMedia('(max-width:1050px)').matches;
    const available=window.innerHeight;
    // Page through inputs on narrow displays. All inputs remain mounted.
    // v109: the light phone version (html.phone-lite, 98-phone-lite.js) has compact rows and one bar less, so a page holds
    // more. Its rows differ in height (a select, a row of bands), so the page is measured: from the first guess, one field
    // less until the last field and the pager are inside the panel. A hidden panel cannot be measured and keeps the guess.
    const lite=document.documentElement.classList.contains('phone-lite');
    let perPage=!mobile?fields.length:lite?(available<=640?3:available<=740?4:5):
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
    if(lite&&mobile&&panel&&panel.offsetParent!==null){
      const first=currentFieldPage*perPage;   // keep the first field on show where it was
      const fits=()=>{
        const pager=q('fieldPager'),last=fields.filter(f=>!f.hidden).pop();
        const end=!pager.hidden?pager.getBoundingClientRect().bottom:last?last.getBoundingClientRect().bottom:0;
        return end<=panel.getBoundingClientRect().bottom-parseFloat(getComputedStyle(panel).paddingBottom||0)+1;
      };
      while(perPage>2&&!fits()){perPage--;currentFieldPage=Math.floor(first/perPage);page();}
    }
    if(!mobile){
      document.body.dataset.screenPanel='desktop';
    }else{
      document.body.dataset.screenPanel=screenPanel;
    }
  }
  q('screenViews').addEventListener('click',event=>{
    const button=event.target.closest('[data-screen-panel]');
    if(button)setScreenPanel(button.dataset.screenPanel);
  });
  q('fieldPagePrev').addEventListener('click',()=>{
    currentFieldPage=Math.max(0,currentFieldPage-1);applyViewportLayout();
  });
  q('fieldPageNext').addEventListener('click',()=>{
    currentFieldPage++;applyViewportLayout();
  });
  let layoutFrame=null;
  window.addEventListener('resize',()=>{
    if(layoutFrame)cancelAnimationFrame(layoutFrame);
    layoutFrame=requestAnimationFrame(()=>{
      layoutFrame=null;applyViewportLayout();
      if(!window.matchMedia('(max-width:1050px)').matches||screenPanel==='chart')renderResults();
    });
  });
