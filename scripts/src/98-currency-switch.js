  // v150 · The ₪ / $ switch of each calculator, and the one of the investments (decision 3 of docs/ui-audit.md).
  // The choice is kept per place in anav.settings.v1 {cur:{…}} and read by CurrencyView (00-helpers.js); the budget and
  // the home's budget cards have no switch: they are in shekels only. Display only: inputs, saved values and every
  // calculation keep their own units. Without a dollar rate (the "שער דולר" field of the position calculator) the $
  // half is off and says why.
  (function(){
    const KEY='anav.settings.v1';
    const read=()=>{try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');return s&&typeof s==='object'?s:{};}catch(_){return {};}};
    function set(place,cur){
      const s=read(),own=place==='invest'?'USD':'ILS';
      s.cur={...(s.cur&&typeof s.cur==='object'?s.cur:{})};
      if(cur===own)delete s.cur[place];else s.cur[place]=cur;
      if(!Object.keys(s.cur).length)delete s.cur;
      delete s.currency;   // the one switch of v147–v149
      try{localStorage.setItem(KEY,JSON.stringify(s));}catch(_){}
      paint();renderResults();window.dispatchEvent(new Event('anav:currency-display'));
    }
    function make(id,place,label){
      const sw=document.createElement('div');
      sw.className='view-mode cur-switch';sw.id=id;sw.setAttribute('role','radiogroup');sw.setAttribute('aria-label',label);
      sw.innerHTML='<button type="button" role="radio" data-cur="ILS" title="שקלים">₪</button><button type="button" role="radio" data-cur="USD">$</button>';
      sw.addEventListener('click',e=>{const b=e.target.closest('[data-cur]');if(b&&!b.disabled)set(place(),b.dataset.cur);});
      sw.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        const next=sw.querySelector('[aria-checked="false"]:not(:disabled)');if(!next)return;
        set(place(),next.dataset.cur);sw.querySelector('[data-cur="'+next.dataset.cur+'"]').focus();
      });
      return sw;
    }
    const calcSw=make('calcCurrency',()=>active,'מטבע התצוגה של המחשבון');
    const invSw=make('investCurrency',()=>'invest','מטבע התצוגה של ההשקעות');
    q('paletteToggle')?.before(calcSw);
    q('investTools')?.prepend(invSw);
    function paint(){
      const rate=CurrencyView.rate();
      for(const [sw,place] of [[calcSw,active],[invSw,'invest']]){
        const shown=CurrencyView.mode(place);
        for(const b of sw.querySelectorAll('[data-cur]')){
          const on=b.dataset.cur===shown;b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;
          if(b.dataset.cur==='USD'){b.disabled=!rate;b.title=rate?'דולרים, לפי שער '+rate.toFixed(4)+' ₪ לדולר':'אין שער דולר: אפשר להזין אותו במחשבון הפוזיציה';}
        }
      }
    }
    // the open calculator is #financeApp[data-theme]; a new dollar rate can turn the $ half on or off
    if(app)new MutationObserver(paint).observe(app,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('anav:finance-state-changed',paint);
    window.addEventListener('anav:currency-display',paint);
    window.addEventListener('storage',e=>{if(e.key===KEY)paint();});
    paint();
  })();
