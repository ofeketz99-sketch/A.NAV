  function formatField(v,unit) {
    if(unit==='$'||unit==='₪.')return positionPrice(v,unit==='$'?'$':'₪');
    if(unit==='R')return positionR(v);
    return unit==='₪'?moneyIls(v):unit==='%'?pct(v):count(v)+' '+unit;
  }
  // v104: price fields of the position calculator follow the chosen market ('$' or shekels with agorot).
  function fieldUnit(tab,id,unit){return tab==='position'&&unit==='$'&&positionMarkets[states.position.market]?.cur==='ILS'?'₪.':unit;}
  const unitText=unit=>unit==='₪.'?'₪':unit;
  // v116: value boxes show grouped digits (100,000) while not being edited; editing shows the plain number (data-raw).
  function numberText(v){
    const n=Number(v);if(!Number.isFinite(n))return String(v??'');
    return n.toLocaleString('en-US',{maximumFractionDigits:Math.abs(n)>0&&Math.abs(n)<1?6:4});
  }
  // Typed text to a number: thousands separators, spaces, units and a typographic minus are accepted.
  const parseTyped=raw=>{const t=String(raw??'').replace(/[,\s\u00a0₪$%R]/g,'').replace(/[−–]/g,'-');return t===''?NaN:Number(t);};
  function setNumber(el,v){if(!el)return;el.dataset.raw=String(v);el.value=document.activeElement===el?String(v):numberText(v);}
  // v106: scaled sliders (sliderScales in 05-config). Their range input runs 0..SLIDER_STEPS; these turn a thumb
  // position into a value and back. The state, the number box and everything else keep the real value.
  const SLIDER_STEPS=1000,sliderAnchors={};
  function sliderScale(tab,id){return sliderScales[tab]?.[id]||null;}
  function sliderField(tab,id){return configs[tab].fields.find(f=>f[0]===id);}
  // The values at the two ends of the slider: the field's range, or for a 'window' a third to three times its anchor.
  function sliderBounds(tab,id){
    const f=sliderField(tab,id),sc=sliderScale(tab,id);
    if(!sc)return [f[2],f[3]];
    if(sc.type!=='window')return [Math.max(f[2],sc.min??f[2]),Math.min(f[3],sc.max??f[3])];   // v113: a slider's own ends
    const anchor=sliderAnchors[tab+'.'+id],base=anchor>0?anchor:states[tab][id]>0?states[tab][id]:f[5];
    return [Math.max(f[2],base/sc.span),Math.min(f[3],base*sc.span)];
  }
  function sliderPos(tab,id,v){
    const [lo,hi]=sliderBounds(tab,id);
    if(!(lo>0)||!(hi>lo))return 0;
    return Math.round(SLIDER_STEPS*clamp(Math.log(Math.max(v,lo)/lo)/Math.log(hi/lo),0,1)*1000)/1000;
  }
  // Snapped to a few significant digits, never finer than the scale's floor: 12,000 rather than 12,345.
  function sliderSnap(sc,v){
    if(!(v>0))return v;
    const grain=Math.max(sc.floor,Math.pow(10,Math.floor(Math.log10(v))-(sc.sig-1)));
    return Number((Math.round(v/grain)*grain).toFixed(10));
  }
  function sliderValue(tab,id,pos){
    const [lo,hi]=sliderBounds(tab,id),f=sliderField(tab,id);
    return clamp(sliderSnap(sliderScale(tab,id),lo*Math.pow(hi/lo,clamp(pos,0,SLIDER_STEPS)/SLIDER_STEPS)),f[2],f[3]);
  }
  // What the range input holds for a value: its position on a scaled slider, else the value itself.
  function sliderDomValue(tab,id,v){return sliderScale(tab,id)?String(sliderPos(tab,id,v)):String(v);}
  // A 'window' slider re-centres on a value typed, reset or stepped past its ends; dragging keeps it still.
  function anchorSlider(tab,id,v,force){
    const sc=sliderScale(tab,id);if(sc?.type!=='window')return false;
    const [lo,hi]=sliderBounds(tab,id);
    if(!force&&v>=lo&&v<=hi&&sliderAnchors[tab+'.'+id]>0)return false;
    sliderAnchors[tab+'.'+id]=v;
    const field=q('range-'+id)?.closest('.field'),ends=field?.querySelectorAll('.limits > span:not(.band-tag)');
    if(ends?.length===2){const unit=fieldUnit(tab,id,sliderField(tab,id)[6]),[a,b]=sliderBounds(tab,id);ends[0].textContent=formatField(a,unit);ends[1].textContent=formatField(b,unit);}
    return true;
  }
  // v106: the rule-of-thumb bands under a slider (sliderBands in 31-position-sizing) and the tag naming the current one.
  function sliderFraction(tab,id,v){
    if(sliderScale(tab,id))return sliderPos(tab,id,v)/SLIDER_STEPS;
    const f=sliderField(tab,id);return clamp((v-f[2])/((f[3]-f[2])||1),0,1);
  }
  function sliderBandsHtml(tab,id){
    const bands=sliderBands[tab]?.[id];if(!bands)return '';
    const f=sliderField(tab,id),thumb=secondaryFields[tab]?.includes(id)?14:18;
    const at=fr=>`calc(${(fr*100).toFixed(4)}% + ${((.5-fr)*thumb).toFixed(2)}px)`;
    return '<div class="slider-bands" aria-hidden="true">'+bands.map(([from,to,tone,label])=>{
      const a=sliderFraction(tab,id,Math.max(from,f[2])),b=sliderFraction(tab,id,Math.min(to,f[3]));
      return b>a?`<span class="slider-band is-${tone}" style="left:${at(a)};right:calc(100% - ${at(b)})" title="${escapeHtml(label)}: ${escapeHtml(formatField(Math.max(from,f[2]),f[6]))}${to===Infinity?' ומעלה':' עד '+escapeHtml(formatField(to,f[6]))}"></span>`:'';
    }).join('')+'</div>';
  }
  function updateBandTag(tab,id){
    const tag=q('range-'+id)?.closest('.field')?.querySelector('.band-tag');if(!tag)return;
    const band=bandOf(sliderBands[tab]?.[id],states[tab][id]);
    tag.textContent=band?band[3]:'';tag.dataset.tone=band?band[2]:'';
  }
  // v127: under each group of the position, what the value stands for in the other ways: R and the target's price or %
  // when the target is set another way, ₪ for a % of the account and % for ₪, the stop's price or its distance.
  function updatePositionEcho(){
    if(active!=='position')return;
    const root=q('controlsBody');if(!root?.querySelector('.pos-echo'))return;
    // v139: a quiet chip with the same number in the other ways — no "=" (it fell on the wrong side of the number in a
    // right-to-left line), no words (the title says them); each number keeps its own left-to-right order.
    const s=states.position,p=positionPlan(s),P=v=>positionPrice(v,p.sign),L=t=>t;
    const text={
      risk:m=>m==='amt'?[positionPct(p.riskPct)]:[money(p.budget)],
      stop:m=>m==='price'?['−'+positionPct(p.stopPct)]:[P(p.stop)],
      target:m=>m==='rr'?[P(p.target),'+'+positionPct(p.targetPct)]:[L(positionR(p.rr))+'',m==='pct'?P(p.target):'+'+positionPct(p.targetPct)],
      cap:m=>m==='amt'?[positionPct(p.capPct)]:[money(p.capValue)]
    };
    const words={risk:m=>m==='amt'?'מהתיק':'בשקלים',stop:m=>m==='price'?'מתחת לכניסה':'מחיר הסטופ',target:m=>m==='rr'?'מחיר היעד והתשואה':m==='pct'?'R ומחיר היעד':'R והתשואה',cap:m=>m==='amt'?'מהתיק':'בשקלים'};
    // The phone has room for one number: the R of a target set another way, the % of an amount or of a stop price.
    const short={risk:()=>L(positionPct(p.riskPct)),stop:()=>L('−'+positionPct(p.stopPct)),target:()=>L(positionR(p.rr)),cap:()=>L(positionPct(p.capPct))};
    root.querySelectorAll('.pos-echo').forEach(el=>{
      const group=el.dataset.echo,mode=positionModeOf(s,group),t=text[group]?.(mode);if(!t)return;
      el.innerHTML=t.map(x=>'<bdi dir="ltr">'+escapeHtml(x)+'</bdi>').join('<i aria-hidden="true"></i>');
      el.title=positionModes[group].label+' · '+words[group](mode)+': '+t.join(' · ');
      el.dataset.short=short[group]();el.toggleAttribute('data-alt',mode!==positionModes[group].modes[0][0]);
    });
  }
  function renderControls(){
    const c=configs[active],s=states[active];
    q('controlTitle').textContent='נתונים';q('controlSubtitle').textContent='';
    const isSaving=active==='savings'||active==='index';
    q('controlFoot').innerHTML=isSaving
      ? `<div class="goal-legend" role="note" aria-label="פירוש מצבי המשתנים"><span class="legend-item"><i class="legend-swatch is-open" aria-hidden="true"></i>חופשי</span><span class="legend-item"><i class="legend-swatch is-pinned" aria-hidden="true"></i>נעול</span><span class="legend-item"><i class="legend-swatch is-computed" aria-hidden="true"></i>מחושב</span></div><div>${escapeHtml(c.foot)}</div>`
      : escapeHtml(c.foot);
    q('scheduleToggle').hidden=!isSaving;
    q('advancedToggle').hidden=!['mortgage','index','budget'].includes(active);
    if(isSaving)q('scheduleCount').textContent=contributions[active].length||'';
    let html='';
    if(active==='mortgage')html='<div class="select-field"><label for="propertyKind">סוג הנכס</label><select id="propertyKind"><option value="first">דירה יחידה · 75%</option><option value="upgrade">דירה חליפית · 70%</option><option value="invest">להשקעה · 50%</option></select></div>';
    // v136: the symbol opens the row (98-position-symbol.js); it sets the market, so the two stand together.
    if(active==='position')html='<div class="select-field pos-market">'+positionSymbol.html()+'<label for="positionMarket">שוק</label><div class="pos-market-row"><select id="positionMarket">'+Object.entries(positionMarkets).map(([k,m])=>`<option value="${k}">${m.label} · ${m.sign}${m.frac?' · יחידות שבורות':''}</option>`).join('')+'</select>'+
      // v105: fractional shares, for brokers that sell part of a share. Crypto is always fractional.
      '<label class="pos-frac" for="positionFractional"><input type="checkbox" id="positionFractional"><span>שברי מניות</span></label></div></div>';
    const byId=Object.fromEntries(c.fields.map(f=>[f[0],f]));
    // v121/v127: the position target as R, % or price (TP); the risk and the cap in % or ₪; the stop in % or as a price (SL).
    // Only the field of the way chosen in each group is on show.
    const modeOn=active==='position'?positionModeFields(s):null;
    const targetOff=id=>!!modeOn&&Object.hasOwn(modeOn,id)&&!modeOn[id];
    for(const id of fieldOrder[active]){
      const [,defaultLabel,min,max,step,,configUnit]=byId[id],unit=fieldUnit(active,id,configUnit);
      const rawLabel=fieldLabels[active][id]||defaultLabel;
      const label=compactFieldLabel(rawLabel);
      const upper=active==='mortgage'&&id==='equity'?Math.min(max,s.price):max;
      const val=clamp(s[id],min,upper);s[id]=val;
      // v106: a scaled slider runs 0..SLIDER_STEPS; its ends show the values there. A window re-centres on every render.
      const scale=sliderScale(active,id);if(scale?.type==='window')sliderAnchors[active+'.'+id]=val;
      const [lo,hi]=scale?sliderBounds(active,id):[min,upper],hasBands=!!sliderBands[active]?.[id];
      const isCustom=Object.hasOwn(resetPoints[active],id);
      const resetLabel=formatField(clamp(getResetPoint(active,id),min,upper),unit);
      const isGoal=isSaving&&id==='goal';
      const goalButton=isGoal?`<button type="button" class="goal-lock-btn" id="goalLock" aria-pressed="${goalIsActive()}" aria-label="${goalIsActive()?'שחרר יעד':'נעל יעד'}">${goalLockHtml(goalIsActive())}</button>`:'';
      const pinned=isSaving&&!isGoal&&goalPinned[active].includes(id);
      const pinButton=isSaving&&!isGoal?`<button type="button" class="field-pin-btn" data-pin-field="${id}" aria-pressed="${pinned}" aria-label="${pinned?'בטל נעילה':'נעל'}: ${escapeHtml(label)}" title="${pinned?'שחרר ערך נעול לעריכה':'נעל את הערך כך שלא ישתנה בחישוב היעד'}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="${pinned?'M8 10V7a4 4 0 0 1 8 0v3':'M8 10V7a4 4 0 0 1 8 0'}"/></svg></button>`:'';
      html+=`<div class="field ${secondaryFields[active]?.includes(id)?'is-secondary':''} ${isGoal?'goal-field':''}${targetOff(id)?' is-target-off':''}" data-field="${id}"><div class="field-top"><div class="field-heading"><button type="button" class="field-handle" aria-label="גרור לשינוי סדר של ${escapeHtml(label)}. במקלדת: חץ למעלה או למטה" title="שנה סדר">⠿</button><label for="range-${id}" title="${escapeHtml(label)}">${escapeHtml(label)}</label>${goalButton}${pinButton}${active==='budget'&&id==='savings'?`<button type="button" class="allocation-field-trigger" data-open-allocation aria-label="פתח פילוח חיסכון חודשי" title="עריכת יעדי חיסכון חודשיים">פילוח ₪</button>`:''}${helpText[active]?.[id]?`<button type="button" class="field-help" aria-label="הסבר על ${escapeHtml(label)}">?<span class="help-pop">${escapeHtml(helpText[active][id])}</span></button>`:''}<button type="button" class="field-reset-point ${isCustom?'is-custom':''}" data-set-reset="${id}" aria-label="קבע את ${escapeHtml(formatField(val,unit))} כנקודת האיפוס של ${escapeHtml(label)}" title="קבע נקודת איפוס · כעת: ${escapeHtml(resetLabel)}">◎</button><button type="button" class="field-reset-original" data-clear-reset="${id}" aria-label="החזר נקודת איפוס מקורית של ${escapeHtml(label)}" title="החזר נקודת איפוס מקורית" ${isCustom?'':'hidden'}>↶</button><button type="button" class="field-rename" data-rename-field="${id}" aria-label="שנה שם ${escapeHtml(label)}" title="עריכת שם">✎</button><button type="button" class="field-mobile-menu" data-field-menu="${id}" aria-label="אפשרויות עבור ${escapeHtml(label)}">⋯</button></div><div class="value-box"><input aria-label="ערך ${escapeHtml(label)}" class="number-input" id="number-${id}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" enterkeyhint="done" min="${min}" max="${upper}" data-raw="${val}" value="${numberText(val)}"><span>${unitText(unit)}</span></div></div><div class="range-control"><input id="range-${id}" type="range" min="${scale?0:min}" max="${scale?SLIDER_STEPS:upper}" step="any" data-slide-step="${scale?1:step}"${scale?` data-scale="${scale.type}"`:""} value="${scale?sliderPos(active,id,val):val}" aria-label="${escapeHtml(label)}"><span class="default-tick" title="איפוס: ${escapeHtml(resetLabel)}" aria-hidden="true"></span><div class="range-touch-layer" aria-hidden="true"></div>${sliderBandsHtml(active,id)}</div><div class="limits"><span>${formatField(lo,unit)}</span>${hasBands?'<span class="band-tag" aria-live="polite"></span>':""}<span>${formatField(hi,unit)}</span></div>${isGoal?`<div class="goal-options" id="goalOptions" ${goalIsActive()?'':'hidden'}><div class="goal-mode-line"><label for="goalSolve" title="משתנה מחושב">חישוב</label><select id="goalSolve" aria-label="בחר משתנה שיחושב אוטומטית">${goalSolveChoices.map(([key,title])=>`<option value="${key}" ${goalPlans[active].solve===key?'selected':''}>${title}</option>`).join('')}</select></div><div id="goalFeedback" class="goal-feedback" aria-live="polite"></div></div>`:''}</div>`;
    }
    q('controlsBody').innerHTML=html;
    applyViewportLayout();
    if(active==='mortgage')q('propertyKind').value=s.kind;
    if(active==='position'){
      q('positionMarket').value=s.market;
      const frac=q('positionFractional'),always=positionMarkets[s.market]?.frac;
      frac.checked=always||s.fractional===true;frac.disabled=!!always;
      // The switch says which way, so the field is named for its group ("יעד", "סטופ"…) unless the user named it.
      for(const [group,g] of Object.entries(positionModes)){
        const mode=positionModeOf(s,group),id=g.modes.find(m=>m[0]===mode)[1];
        const field=q('controlsBody').querySelector('[data-field="'+id+'"]');if(!field)continue;
        const label=field.querySelector('.field-heading label');
        if(label&&!fieldLabels.position[id])label.textContent=g.label;
        field.querySelector('.field-heading').insertAdjacentHTML('beforeend',
          `<div class="pos-target-switch" role="tablist" aria-label="${escapeHtml(g.label)} לפי" data-mode-group="${group}">`+g.modes
            .map(([k,,t,l])=>`<button type="button" role="tab" data-mode="${k}" aria-selected="${k===mode}" title="${escapeHtml(g.label)} לפי ${escapeHtml(l)}">${t}</button>`).join('')+'</div>');
        // v127: what the value stands for in the other ways (R when the target is a price, % when the risk is in ₪…).
        field.querySelector('.value-box').insertAdjacentHTML('beforebegin',`<span class="pos-echo" data-echo="${group}"></span>`);
      }
      updatePositionEcho();
      frac.closest('.pos-frac').title=always?'בקריפטו הכמות תמיד בשברים, עד שש ספרות אחרי הנקודה':'סמנו אם הברוקר מוכר חלק ממניה. הכמות תעוגל למטה לארבע ספרות אחרי הנקודה.';
      // A shekel market has no dollar rate: the field stays in place (its order is saved from the page) but is idle.
      const fxField=q('controlsBody').querySelector('[data-field="fx"]');
      if(fxField&&positionMarkets[s.market]?.cur!=='USD'){
        fxField.classList.add('is-idle');fxField.title='לא בשימוש: מחירי '+positionMarkets[s.market].label+' בשקלים';
        fxField.querySelectorAll('input').forEach(input=>input.disabled=true);
      }
    }
    for(const [id,,,,,,] of c.fields){
      const slider=q('range-'+id),number=q('number-'+id);
      const spec=byId[id],unit=spec[6],zeroStep=spec[4];
      // v116: the value box is a text field, so it can show 100,000. Focus shows the plain number, all of it selected,
      // so a tap and typing replaces it; leaving shows the grouped digits again. Arrow keys still use the adaptive step.
      number.addEventListener('focus',()=>{
        number.value=number.dataset.raw??String(states[active][id]);
        requestAnimationFrame(()=>{if(document.activeElement===number)number.select();});
      });
      number.addEventListener('blur',()=>{number.value=numberText(number.dataset.raw??states[active][id]);});
      slider.addEventListener('keydown',event=>{
        if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(event.key)||event.altKey||event.ctrlKey||event.metaKey)return;
        event.preventDefault();
        const direction=event.key==='ArrowUp'||event.key==='ArrowRight'?1:-1;
        // v106: the number box holds the field's real limits; a scaled slider's own min/max are thumb positions.
        changeValue(id,adaptiveArrowValue(states[active][id],direction,unit,Number(number.min),Number(number.max),zeroStep),'range-arrow');
      });
      if(sliderScale(active,id))slider.addEventListener('input',()=>changeValue(id,sliderValue(active,id,Number(slider.value)),'slider'));
      // A window let go at one of its ends moves along: the next drag goes further in that direction.
      if(sliderScale(active,id)?.type==='window')slider.addEventListener('change',()=>{
        const pos=Number(slider.value);
        if(pos<=0||pos>=SLIDER_STEPS){anchorSlider(active,id,states[active][id],true);slider.value=sliderDomValue(active,id,states[active][id]);paintSlider(slider);}
      });
      if(sliderBands[active]?.[id])updateBandTag(active,id);
      if(!sliderScale(active,id))slider.addEventListener('input',()=>{
        // Native range controls round an exact typed value to their step.
        // Keep step="any" for precise display, but retain the intended
        // increments when users drag the thumb or use keyboard arrows.
        const min=Number(slider.min),max=Number(slider.max);
        const step=Number(slider.dataset.slideStep)||1;
        const snapped=Number((min+Math.round((Number(slider.value)-min)/step)*step).toFixed(10));
        changeValue(id,clamp(snapped,min,max),'slider');
      });
      // Let the user finish typing before calculating. Updating the input on each
      // keystroke used to clamp partial numbers ("6" -> field minimum) and overwrite
      // the remaining digits, e.g. typing 6400 could produce a much larger number.
      // A normal change event fires on blur or when Enter commits an edited number.
      const commitTypedValue=()=>{
        const typed=parseTyped(number.value);
        if(!Number.isFinite(typed)){
          // An empty/invalid edit should not overwrite the previous valid value.
          setNumber(number,states[active][id]);
          return;
        }
        changeValue(id,typed,'number-commit');
      };
      number.addEventListener('change',commitTypedValue);
      number.addEventListener('keydown',event=>{
        if((event.key==='ArrowUp'||event.key==='ArrowDown')&&!event.altKey&&!event.ctrlKey&&!event.metaKey){
          event.preventDefault();
          const typed=parseTyped(number.value);
          const current=Number.isFinite(typed)?typed:states[active][id];
          if(Number.isFinite(current)){
            const direction=event.key==='ArrowUp'?1:-1;
            changeValue(id,adaptiveArrowValue(current,direction,unit,Number(number.min),Number(number.max),zeroStep),'number-arrow');
          }
          return;
        }
        if(event.key==='Enter'){event.preventDefault();number.blur();}
        if(event.key==='Escape'){
          event.preventDefault();
          setNumber(number,states[active][id]);
          number.blur();
        }
      });
      paintSlider(slider);
      configureTouchSlider(slider);
      // Double-click is handled once by the delegated range-control handler below.
    }
    if(active==='mortgage')q('propertyKind').addEventListener('change',e=>{s.kind=e.target.value;renderResults();saveState();});
    if(active==='position')q('positionMarket').addEventListener('change',e=>{
      if(!Object.hasOwn(positionMarkets,e.target.value))return;
      s.market=e.target.value;renderControls();renderResults();saveState();q('positionMarket')?.focus();
    });
    // v121/v127: a new way starts from the value as it is, so nothing moves; the plan then finds the rest from it.
    if(active==='position')q('controlsBody').querySelectorAll('.pos-target-switch').forEach(sw=>sw.addEventListener('click',e=>{
      const b=e.target.closest('[data-mode]');e.stopPropagation();
      if(!b||b.getAttribute('aria-selected')==='true')return;
      const group=sw.dataset.modeGroup,g=positionModes[group],k=b.dataset.mode;
      const id=g.modes.find(m=>m[0]===k)?.[1];if(!id)return;
      const f=c.fields.find(x=>x[0]===id),v=positionModeValue(positionPlan(s),id);
      if(Number.isFinite(v))s[id]=clamp(v,f[2],f[3]);
      s[g.key]=k;renderControls();renderResults();saveState();
      q('controlsBody').querySelector('[data-mode-group="'+group+'"] [data-mode="'+k+'"]')?.focus();
    }));
    if(active==='position')q('positionFractional').addEventListener('change',e=>{
      if(positionMarkets[s.market]?.frac)return;
      s.fractional=e.target.checked;renderResults();saveState();
    });
    if(active==='position')positionSymbol.bind();   // v136: the symbol, its prices and the account size
    syncReleaseLocksButton();
    if(isSaving){
      q('controlsBody').querySelectorAll('[data-pin-field]').forEach(button=>button.addEventListener('click',()=>{
        const tab=active,id=button.dataset.pinField,pins=goalPinned[tab];
        if(pins.includes(id))goalPinned[tab]=pins.filter(x=>x!==id);
        else goalPinned[tab]=[...pins,id];
        if(goalIsActive(tab))goalSolver(tab);
        syncGoalPlanningUI();renderResults();saveState();
      }));
      q('goalLock').addEventListener('click',()=>{
        goalPlans[active].locked=!goalPlans[active].locked;
        if(goalIsActive()){
          goalManuals[active]=Object.fromEntries(['initial','monthly','years','rate'].map(id=>[id,states[active][id]]));
          goalSolver(active);
        }else{goalFeedback[active]=null;goalManuals[active]=null;}
        syncGoalPlanningUI();renderResults();saveState();
      });
      q('goalSolve').addEventListener('change',e=>{
        if(goalPinned[active].includes(e.target.value))return;
        const previous=goalPlans[active].solve;
        if(goalManuals[active]&&Number.isFinite(goalManuals[active][previous]))states[active][previous]=goalManuals[active][previous];
        goalPlans[active].solve=e.target.value;
        goalSolver(active);syncGoalPlanningUI();renderResults();saveState();
      });
      syncGoalPlanningUI();
    }
  }
