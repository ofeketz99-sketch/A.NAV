
  // v090 · Phones: the header folds away while a screen of the investments, the budget or home is scrolled down, and comes back
  // on the way up or at the top. The selected tab is kept in view in the row of tabs, which scrolls sideways there.
  (function(){
    const app=q('financeApp');if(!app||typeof matchMedia!=='function')return;
    const phone=matchMedia('(max-width:760px)'),chrome=app.querySelector('.frame-chrome');
    const last=new WeakMap();
    function measure(){if(chrome&&!app.classList.contains('is-compact'))app.style.setProperty('--chrome-h',(chrome.offsetHeight+4)+'px');}
    // Folding changes the height of the screen below, and so its scroll position (most of all at the end of a page, where the
    // position is clamped). Those moves are not the user's: for a moment after a fold they are only recorded, not acted on.
    let calmUntil=0;
    function set(on){
      if(app.classList.contains('is-compact')===on)return;
      if(on)measure();app.classList.toggle('is-compact',on);calmUntil=performance.now()+380;
    }
    function onScroll(e){
      const el=e.target;if(!phone.matches||!el.matches||!el.matches('.invest-stage,.home-stage,.content-stage'))return;
      const y=el.scrollTop,was=last.get(el)??0;last.set(el,y);
      if(performance.now()<calmUntil)return;
      if(y<24){set(false);return;}
      if(y>was+6&&y>70)set(true);
      else if(y<was-28)set(false);
    }
    document.addEventListener('scroll',onScroll,true);
    // Another area or view starts at its own top: the header shows again.
    const show=()=>{set(false);calmUntil=performance.now()+450;};   // the place a tab returns to is not a scroll by the user
    function keepTab(nav){
      if(!phone.matches||!nav)return;
      const on=nav.querySelector('[aria-selected="true"]');if(!on)return;
      const n=nav.getBoundingClientRect(),b=on.getBoundingClientRect();
      if(b.left<n.left+20||b.right>n.right-20)nav.scrollBy({left:(b.left+b.width/2)-(n.left+n.width/2),behavior:document.documentElement.classList.contains('calm-motion')?'auto':'smooth'});
    }
    for(const ev of ['anav:budget-view','anav:invest-view','anav:home-view'])window.addEventListener(ev,()=>{show();requestAnimationFrame(()=>{keepTab(q('budgetTabs'));keepTab(q('investTabs'));});});
    phone.addEventListener?.('change',()=>{show();measure();});
    // v103: on the narrowest phones the calculator tabs scroll too; the one chosen is brought into view.
    // v106: the whole slot, so its "⋯" (at the slot's end) is in view too; and also when the page opens on that tab.
    const keepCalcTab=()=>{
      const l=q('tabList'),on=l?.querySelector('.tab[aria-selected="true"]');
      if(on&&l.scrollWidth>l.clientWidth+1)(on.closest('.tab-slot')||on).scrollIntoView({inline:'nearest',block:'nearest',behavior:'instant'});
    };
    q('tabList')?.addEventListener('click',()=>setTimeout(keepCalcTab,200));   // v117: after the fade-out, when the tab is chosen
    requestAnimationFrame(keepCalcTab);
    measure();
  })();

  // v106 · The phone's own bars (status bar on top, navigation bar below) take the app's frame colour (--edge, which
  // follows the area and the calculator's colour) through <meta name="theme-color">. On phones the page behind the
  // app takes it too (--sys-bar, 99-mobile.css), so no beige strip sits between a bar and the app; browsers that draw
  // their bottom bar in the page's colour match as well.
  (()=>{
    const app=q('financeApp'),meta=document.querySelector('meta[name="theme-color"]');
    if(!app||!meta)return;
    const probe=document.createElement('i');probe.hidden=true;
    const hex=v=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0');
    // A computed colour is 'rgb(r, g, b)' or, from color-mix, 'color(srgb r g b)'.
    function toHex(css){
      let m=/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(css);
      if(m)return '#'+[m[1],m[2],m[3]].map(x=>hex(Number(x)/255)).join('');
      m=/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(css);
      return m?'#'+[m[1],m[2],m[3]].map(x=>hex(Number(x))).join(''):null;
    }
    let last='';
    function paint(){
      app.append(probe);probe.style.color='var(--edge, #e9e1d5)';
      const color=toHex(getComputedStyle(probe).color);probe.remove();
      if(!color||color===last)return;
      // v120: every theme-color tag, the one for a phone in dark mode too (index.html), takes the colour.
      last=color;for(const m of document.querySelectorAll('meta[name="theme-color"]'))m.setAttribute('content',color);
      document.documentElement.style.setProperty('--sys-bar',color);
    }
    new MutationObserver(()=>requestAnimationFrame(paint)).observe(app,{attributes:true,attributeFilter:['data-area','data-theme','style','class']});
    paint();
  })();
