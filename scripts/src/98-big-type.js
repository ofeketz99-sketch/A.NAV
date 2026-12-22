
  // v181 · Big text (headings, big figures, card titles, the hero number) gets a thin, half-transparent outline that
  // makes it read on any colour: white text gets a black outline, black text a white one. Explanations and names of
  // entities are not in the list. The colour of each element is read from the page, so a new palette needs no change here.
  (function(){
    const SEL='.hero-number,.hero-secondary-number,.stat-number,.invest-kpi strong,.inv-ch-kpi strong,.bud-kpi strong,.mk-val,.meter-center strong,.chart-title,.big-num,#financeApp h1,#financeApp h2,.field-heading label,.number-input,.value-box>span,.limits>span,.band-tag,.pos-amt,.pos-mark>b';   // small labels and figures of the fields too (the example of v181); explanations are not here
    const lum=(r,g,b)=>{const c=[r,g,b].map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*c[0]+.7152*c[1]+.0722*c[2];};
    let queued=false;
    function mark(){
      queued=false;
      document.querySelectorAll(SEL).forEach(el=>{
        const m=getComputedStyle(el).color.match(/[\d.]+/g);if(!m||m.length<3)return;
        const want=lum(+m[0],+m[1],+m[2])>.5?'big-ol-w':'big-ol-b';   // white text: black outline; black text: white outline
        if(!el.classList.contains(want)){el.classList.remove('big-ol-w','big-ol-b');el.classList.add(want);}
      });
    }
    const later=()=>{if(!queued){queued=true;requestAnimationFrame(mark);}};
    new MutationObserver(later).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','style']});
    window.addEventListener('anav:currency-display',later);
    later();
  })();
