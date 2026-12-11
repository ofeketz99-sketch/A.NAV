
  // v090 · Phones: the header folds away while a screen of the investments, the budget or home is scrolled down, and comes back
  // on the way up or at the top. The selected tab is kept in view in the row of tabs, which scrolls sideways there.
  (function(){
    const app=q('financeApp');if(!app||typeof matchMedia!=='function')return;
    const phone=matchMedia('(max-width:760px)'),chrome=app.querySelector('.frame-chrome');
    const last=new WeakMap();
    function measure(){if(chrome&&!app.classList.contains('is-compact'))app.style.setProperty('--chrome-h',(chrome.offsetHeight+4)+'px');}
    function onScroll(e){
      const el=e.target;if(!phone.matches||!el.matches||!el.matches('.invest-stage,.home-stage'))return;
      const y=el.scrollTop,was=last.get(el)??0;last.set(el,y);
      if(y<24){app.classList.remove('is-compact');return;}
      if(y>was+6&&y>70){measure();app.classList.add('is-compact');}
      else if(y<was-28)app.classList.remove('is-compact');
    }
    document.addEventListener('scroll',onScroll,true);
    // Another area or view starts at its own top: the header shows again.
    const show=()=>app.classList.remove('is-compact');
    function keepTab(nav){
      if(!phone.matches||!nav)return;
      const on=nav.querySelector('[aria-selected="true"]');if(!on)return;
      const n=nav.getBoundingClientRect(),b=on.getBoundingClientRect();
      if(b.left<n.left+20||b.right>n.right-20)nav.scrollBy({left:(b.left+b.width/2)-(n.left+n.width/2),behavior:'smooth'});
    }
    for(const ev of ['anav:budget-view','anav:invest-view','anav:home-view'])window.addEventListener(ev,()=>{show();requestAnimationFrame(()=>{keepTab(q('budgetTabs'));keepTab(q('investTabs'));});});
    phone.addEventListener?.('change',()=>{show();measure();});
    measure();
  })();
