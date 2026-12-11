
  // v089: number badges on the tabs, as in apps. The numbers come from HomeData.attention, the same count as the home table
  // "דורש טיפול", and are drawn again after every change, so a badge goes away by itself once the thing is handled.
  // Accent: something to complete. Red: a problem (a damaged file or damaged saved data). No ids are added or changed.
  (function(){
    if(typeof HomeData==='undefined'||!BudgetAPI)return;
    const BUD={month:'budgetTab-month',charges:'budgetTab-charges',fixed:'budgetTab-fixed',months:'budgetTab-months',cards:'budgetTab-cards'};
    const INV={log:'investTab-log',holdings:'investTab-holdings'};
    const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    // The badge is read with the tab's name by a screen reader ("כל החיובים, 5 לטיפול"); the number itself is hidden from it.
    function put(el,n,bad){
      if(!el)return;
      let b=el.querySelector(':scope>.tab-badge');
      if(!n&&!bad){if(b){b.remove();el.querySelector(':scope>.tab-badge-sr')?.remove();}return;}
      if(!b){
        b=Object.assign(document.createElement('span'),{className:'tab-badge'});b.setAttribute('aria-hidden','true');
        el.append(b,Object.assign(document.createElement('span'),{className:'inv-sr tab-badge-sr'}));
      }
      b.textContent=n>99?'99+':n?String(n):'!';
      b.classList.toggle('is-bad',!!bad);b.classList.toggle('is-dot',!n);
      el.querySelector(':scope>.tab-badge-sr').textContent=n?', '+n+' לטיפול':', דורש טיפול';
    }
    let timer=null;
    function draw(){
      const A=InvestAPI,has=!!A&&(A.pf.transactions.length>0||A.pf.snapshots.length>0);
      let a;
      try{a=HomeData.attention({budget:BudgetAPI.state,calc:has?A.calc:null,mk:A?A.mk:{quotes:{}},file:BudgetAPI.file(),today:today(),now:Date.now(),
        month:BudgetAPI.month,stores:{budget:BudgetAPI.damaged(),invest:A?A.damaged():false}});}catch(_){return;}
      for(const [k,id] of Object.entries(BUD))put(q(id),a.tabs.budget[k],false);
      for(const [k,id] of Object.entries(INV))put(q(id),a.tabs.invest[k],false);
      put(q('areaBudgetBtn'),a.area.budget.n,a.area.budget.bad);
      put(q('areaInvestBtn'),a.area.invest.n,a.area.invest.bad);
      put(q('budFileBtn'),0,a.fileBad);
    }
    // The budget calls its hooks before it settles the month shown, so the count waits for the end of that turn.
    const later=()=>{clearTimeout(timer);timer=setTimeout(draw,0);};
    BudgetAPI.onChange(later);if(InvestAPI)InvestAPI.onRefresh(later);
    later();
  })();
