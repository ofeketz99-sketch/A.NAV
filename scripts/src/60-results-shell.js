  let currentStats=[];
  function show(mainLabel,mainValue,tag,description,stats,chartTitle,chartCaption,chartContent,chartBottom,insight,tone='info',status='מידע',mainAmount=null){
    q('heroLabel').textContent=mainLabel;q('heroNumber').textContent=mainValue;q('mobileLabel').textContent=mainLabel;q('mobileNumber').textContent=mainValue;q('heroTag').textContent=tag;q('heroDesc').textContent=description;
    let alt=q('heroCurrencyAlt');if(!alt){alt=document.createElement('small');alt.id='heroCurrencyAlt';alt.className='currency-alt hero-currency-alt';q('heroNumber').after(alt);}
    alt.textContent=Number.isFinite(mainAmount)?CurrencyView.other(mainAmount):'';alt.hidden=!alt.textContent;
    q('stats').innerHTML=stats.map(([label,value,mini,amount,tone],i)=>{
      const other=Number.isFinite(amount)?CurrencyView.other(amount):'';
      // The tile's colour follows what the figure means (gain, loss, cost, neutral), not its place in the grid.
      const semantic=['gain','loss','cost','neutral'].includes(tone)?tone:'neutral';
      return `<button type="button" class="stat" data-stat-index="${i}" data-stat-tone="${semantic}" aria-label="פרטים על ${escapeHtml(label)}"><div class="stat-label"><span class="stat-label-text">${label}</span><span class="formula-help" role="button" tabindex="0" data-formula="stat:${i}" aria-label="איך מחושב: ${escapeHtml(label)}" aria-expanded="false">?</span></div><div class="stat-number"><span class="stat-primary">${value}</span>${other?`<small class="currency-alt">${escapeHtml(other)}</small>`:''}</div>${mini?`<div class="stat-mini">${mini}</div>`:''}</button>`;
    }).join('');currentStats=stats.map(x=>[...x]);
    q('chartTitle').textContent=chartTitle;q('chartCaption').textContent=chartCaption;const glide=chartSnapshot();q('chart').innerHTML=chartContent;chartGlide(glide); hideChartTip();   // v118: the parts glide (65-calculator-results.js)
    q('chartBottom').textContent=chartBottom+(goalIsActive()&&goalFeedback[active]&&!goalFeedback[active].reached?' · '+goalFeedback[active].message:'')+comparisonText();renderComposition();updateMeter();
    const heroStatus=q('heroStatus');
    heroStatus.hidden=!status;
    heroStatus.textContent=status||'';
    heroStatus.dataset.tone=tone||'info';
    heroStatus.title=insight||status||'';
    heroStatus.setAttribute('aria-label',(status||'')+(insight?': '+insight:''));
    updateHeroSecondary();updateTransferActions();
    const toggle=q('riskToggle'),volControl=q('riskVolWrap'),riskLine=q('riskSummary');
    toggle.hidden=active!=='index';toggle.setAttribute('aria-pressed',String(riskSettings.enabled));
    toggle.textContent=riskSettings.enabled?'הסתר טווח':'טווח תרחישים';
    volControl.hidden=active!=='index'||!riskSettings.enabled;
    q('riskVolatility').value=String(riskSettings.volatility);
    riskLine.hidden=!(active==='index'&&riskSettings.enabled&&riskLast);
    if(!riskLine.hidden)riskLine.textContent='הדמיה · 10–90%: '+money(riskLast.low.at(-1))+'–'+money(riskLast.high.at(-1))+
      ' · חציון '+money(riskLast.median.at(-1))+' · '+riskLast.goalShare+'% הגיעו ליעד · לא תחזית.';
    const chartToggle=q('chartModeToggle'),isInvest=active==='savings'||active==='index';
    chartToggle.hidden=!isInvest;if(isInvest){chartToggle.setAttribute('aria-pressed',String(chartModes[active]));chartToggle.textContent=chartModes[active]?'הסתר הפקדות':'הפקדות';}
    refreshFormulaPop();
  }

  function scenarioFor(tab){const rec=scenarios[tab].find(x=>x.id===compareIds[tab])||null;return rec&&compareDrafts[tab]?.id===rec.id?compareDrafts[tab]:rec;}
  function scenarioOutput(tab,rec){
    if(!rec)return null;
    const s=rec.values||{};
    if(tab==='mortgage'){const p=Math.max(0,s.price-s.equity),r=schedule(p,s.rate,s.years,s.extra);return {value:r.payment+(rec.advanced?.insurance||0),series:r.monthlySeries,years:r.months/12};}
    if(tab==='loan'){const r=schedule(s.principal,s.rate,loanTermYears(s),s.extra);return {value:r.payment,series:r.monthlySeries,years:r.months/12};}
    if(tab==='savings'||tab==='index'){
      const r=futureValue(s,s.rate,tab==='index'?s.fees:0,rec.events||[]);
      const tax=tab==='index'&&rec.advanced?.taxEnabled?Math.max(0,r.value-Math.max(r.contributed,r.inflationBasis||r.contributed))*(Number(rec.advanced.taxRate)||0)/100:0;
      return {value:r.value-tax,series:r.monthlySeries,years:s.years};
    }
    if(tab==='position')return {value:positionPlan({...s,market:s.market||states.position.market,fractional:typeof s.fractional==='boolean'?s.fractional:states.position.fractional}).qty,series:null,years:1};
    if(tab==='budget'){const a=(rec.advanced?.annualItems||[]).reduce((total,x)=>total+(Number(x.amount)||0),0)/12;return {value:s.income-s.housing-s.bills-s.living-(s.spending||0)-s.savings-a,series:null,years:1};}
    return null;
  }
  function currentScenarioValue(){return scenarioOutput(active,{values:states[active],events:contributions[active]||[],advanced:advanced[active]||{}});}
  function comparisonText(){const rec=scenarioFor(active),base=rec&&scenarioOutput(active,rec),current=currentScenarioValue();if(!base||!current)return '';
    const delta=current.value-base.value,F=v=>headlineText(active,v);return ` · מול ״${rec.name}״: ${F(base.value)} (פער ${delta>=0?'+':''}${F(delta)})`;
  }
