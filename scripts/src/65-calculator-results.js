  function renderResults(){
    const s=states[active];
    if(active==='mortgage'){
      const p=Math.max(0,s.price-s.equity),res=schedule(p,s.rate,s.years,s.extra),base=schedule(p,s.rate,s.years,0);
      const ltv=100*p/s.price,cap=limits[s.kind],shortage=Math.max(0,s.price*(1-cap)-s.equity);
      const insurance=advanced.mortgage.insurance,oneTime=advanced.mortgage.purchaseCosts;
      const yearsActual=res.months/12,yearsSaved=Math.max(0,(base.months-res.months)/12);
      const message=shortage>0?`שימו לב: שיעור המימון הוא ${pct(ltv)}. בהנחת תקרת מימון של ${pct(cap*100)}, חסרים עוד ${money(shortage)} בהון העצמי (לפני הוצאות רכישה).`:`שיעור המימון הוא ${pct(ltv)} — בתוך תקרת המימון של ${pct(cap*100)} שנבחרה. עדיין נדרש אישור בנק ובדיקת כושר החזר.`;
      show('החזר חודשי צפוי',money(res.payment+insurance),'משכנתא',`תשלום בסיסי ${money(res.base)} ${s.extra>0?`+ תוספת ${money(s.extra)}`:''}${insurance?` + ביטוח ${money(insurance)}`:''} בכל חודש.`,[
        ['סכום המשכנתא',money(p),'מחיר הנכס פחות ההון העצמי',p],['סך הריבית',money(res.interest),'בהנחת ריבית קבועה',res.interest,'cost'],['שיעור מימון',pct(ltv),'מסך מחיר הדירה'],['משך החזר בפועל',`${Number(yearsActual.toFixed(1))} שנים`,yearsSaved?`קיצור של ${Number(yearsSaved.toFixed(1))} שנים`:'ללא פירעון מוקדם']
      ],'יתרת המשכנתא לאורך זמן','סימולציית יתרת קרן',lineChart(res.monthlySeries,yearsActual),`סך ההחזרים הכולל: ${money(p+res.interest+insurance*res.months)}. ${oneTime?`הוצאות רכישה נוספות: ${money(oneTime)}. `:''}${insurance?`ביטוח חודשי: ${money(insurance)}. `:''}${advanced.mortgage.stressRise?`אם הריבית הייתה עולה ב־${pct(advanced.mortgage.stressRise)} נקודות אחוז, ההחזר הבסיסי היה ${money(annuity(p,s.rate+advanced.mortgage.stressRise,s.years*12))}. `:''}${s.extra>0?`חיסכון ריבית לעומת ללא תוספת: ${money(base.interest-res.interest)}.`:''}`,message,shortage>0||advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.4?'warn':advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.3?'info':'good',shortage>0?'חסר הון עצמי':advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.4?'יחס החזר גבוה':advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.3?'בדקו כושר החזר':'בטווח המימון',res.payment+insurance);
    }else if(active==='savings'){
      const events=contributions.savings;
      const r=futureValue(s,s.rate,0,events,s.goal),gain=r.value-r.contributed;
      const reached=r.reachedMonth;
      const activeCount=events.filter(e=>e.month<=s.years*12).length;
      show('סכום החיסכון בסוף התקופה',money(r.value),'חיסכון',`תחזית אחרי ${s.years} שנות חיסכון בריבית שנתית של ${pct(s.rate)}.`,[
        ['כסף שהפקדתם',money(r.contributed),'כולל סכום התחלתי',r.contributed],['רווחים מריבית',money(gain),'ריבית דריבית',gain,gain>=0?'gain':'loss'],['שיעור הרווח מסך הצבירה',pct(r.value?gain/r.value*100:0),'ללא מס ועמלות',undefined,gain>=0?'gain':'loss'],['פער מיעד החיסכון',money(Math.abs(s.goal-r.value)),s.goal<=r.value?'מעל היעד':'חסרים ליעד',Math.abs(s.goal-r.value)]
      ],'איך החיסכון גדל','צבירה שנתית',lineChart(r.monthlySeries,s.years,events,r.contributionSeries),`הפקדה חודשית התחלתית: ${money(s.monthly)}${activeCount?` · ${activeCount} שינויים עתידיים`:''}. סך הרווח המחושב: ${money(gain)}.`,reached===null?`בסימולציה הנוכחית לא מגיעים ליעד של ${money(s.goal)} בתוך ${s.years} שנים. הגדלת ההפקדה או משך החיסכון יכולה לשנות זאת.`:reached===0?'הסכום ההתחלתי כבר מכסה את יעד החיסכון שהגדרתם.':`את יעד החיסכון של ${money(s.goal)} צפויים להגיע אחרי כ־${(reached/12).toFixed(1)} שנים, בהנחה שהתשואה נשמרת.`,goalIsActive()&&!goalFeedback.savings?.reached?'warn':reached===null?'warn':'good',goalIsActive()?goalFeedback.savings?.reached?'יעד נעול והושג':'יעד מחוץ לטווח':reached===null?'מתחת ליעד':'יעד מושג',r.value);
    }else if(active==='index'){
      const events=contributions.index;
      const r=futureValue(s,s.rate,s.fees,events),real=r.value/Math.pow(1+s.inflation/100,s.years),gain=r.value-r.contributed;
      const taxBasis=Math.max(r.contributed,r.inflationBasis||r.contributed),estimatedTax=advanced.index.taxEnabled?Math.max(0,r.value-taxBasis)*advanced.index.taxRate/100:0;
      const low=futureValue(s,s.rate-3,s.fees,events).value,high=futureValue(s,s.rate+3,s.fees,events).value;
      const activeCount=events.filter(e=>e.month<=s.years*12).length;
      show('שווי תיק',money(r.value),'S&P 500',`סימולציה לפי תשואה שנתית של ${pct(s.rate)} לפני דמי ניהול${goalIsActive()?' · יעד נעול '+money(s.goal):''}.`,[
        ['סך ההפקדות',money(r.contributed),'הפקדות',r.contributed],['רווח / הפסד נומינלי',money(gain),'לפני מס',gain,gain>=0?'gain':'loss'],['שווי בכסף של היום',money(real),`בהנחת אינפלציה של ${pct(s.inflation)}`,real],[advanced.index.taxEnabled?'נטו לאחר מס משוער':'עלות השפעת דמי ניהול',money(advanced.index.taxEnabled?r.value-estimatedTax:futureValue(s,s.rate,0,events).value-r.value),advanced.index.taxEnabled?'מס משוער: '+money(estimatedTax):'עלות דמי הניהול',undefined,'cost']
      ],'צמיחת התיק','תשואה קבועה',lineChart(r.monthlySeries,s.years,events,r.contributionSeries),`${advanced.index.taxEnabled?`מס משוער: ${money(estimatedTax)} · `:''}${activeCount?`${activeCount} שינויים בהפקדות · `:''}תרחיש של תשואה נמוכה ב־3 נקודות אחוז: ${money(low)} · גבוהה ב־3 נקודות: ${money(high)}.`,`התשואה אינה קבועה. קיימים סיכוני ירידות ומטבע; זו סימולציה, לא תחזית.`,goalIsActive()&&!goalFeedback.index?.reached?'warn':gain<0?'warn':'info',goalIsActive()?goalFeedback.index?.reached?'יעד נעול והושג':'יעד מחוץ לטווח':gain<0?'תרחיש הפסד':'השקעה',r.value);
    }else if(active==='loan'){
      const r=schedule(s.principal,s.rate,loanTermYears(s),s.extra),base=schedule(s.principal,s.rate,loanTermYears(s),0),saved=base.interest-r.interest;
      show('החזר חודשי כולל',money(r.payment),'הלוואה',`החזר בסיסי ${money(r.base)} ${s.extra>0?`+ ${money(s.extra)} להקדמת פירעון`:''}.`,[
        ['סך הריבית',money(r.interest),'עלות המימון',r.interest,'cost'],['סה״כ החזרים',money(s.principal+r.interest),'קרן וריבית',s.principal+r.interest,'cost'],['זמן לסיום',`${count(r.months)} חודשים`,'בכפוף לתשלומים שהוגדרו'],['חיסכון בריבית',money(saved),'ללא עמלות פירעון מוקדם',saved,saved>=0?'gain':'loss']
      ],'יתרת ההלוואה','לוח סילוקין',lineChart(r.monthlySeries,r.months/12),`עלות ההלוואה ביחס לקרן: ${pct(s.principal?r.interest/s.principal*100:0)}.`,`תשלום נוסף מקצר תקופה; ייתכנו עמלות.`,saved>1?'good':'info',saved>1?'קיצור תקופת ההחזר':'החזר מתוכנן',r.payment);
    }else if(active==='position'){
      const p=positionPlan(s),usd=p.cur==='USD',none=!(p.qty>0);
      // v116: signed numbers and prices are isolated left-to-right, so −5% and +10% keep their sign in place in Hebrew text,
      // and a label stays on the line of its price (no-break space).
      const L=t=>'\u2066'+t+'\u2069',P=v=>L(positionPrice(v,p.sign)),M=v=>L(money(v)),nb=(label,value)=>label+'\u00a0'+value;
      const reason=p.limit==='input'?'צריך מחיר כניסה ומרחק לסטופ גדולים מאפס.'
        :p.limit==='fees'?`העמלות בקנייה ובמכירה (${money(p.fees)}) גדולות מהסיכון שנבחר (${money(p.budget)}). אפשר להגדיל את הסיכון או את התיק.`
        :none?`יחידה אחת מסכנת יותר מ־${money(p.budget)}. אפשר להגדיל את הסיכון, לקרב את הסטופ${p.frac?'':' או לסמן שברי מניות'}.`
        :p.limit==='cap'?`הכמות נעצרה בתקרה של ${positionPct(p.capPct)} מהתיק (${money(p.capValue)}), ולכן הסיכון בפועל ${positionPct(p.lossPct)} ולא ${positionPct(p.riskPct)}.`
        :`אם הסטופ נפגע: הפסד של ${money(p.loss)}, ${positionPct(p.lossPct)} מהתיק, כולל עמלות. לא כולל פער מחירים בפתיחה.`;
      // v138: one home for each figure. The hero: the units (and, with a symbol, who it is); the dial: the share of the account
      // at risk; beside it the net ratio. The cards: the money — value, loss, break-even, gain — each with a note shown nowhere
      // else. The ladder: the three prices. So the hero has no line of prices, the chart no caption repeating the state (the
      // hero's chip says it), the bar of loss against gain under the chart is gone (50-composition) and the line under the
      // chart says only what is not on screen: the part of the planned risk the rounding left unused.
      const be=p.entry>0?100*(p.breakeven/p.entry-1):0,gainPct=p.account>0?100*p.gain/p.account:0;
      show('יחידות לקנייה',positionUnits(p.qty,''),'פוזיציה','',[
        ['שווי הפוזיציה',money(p.valueIls),none?'אין כמות לקנייה':`${L(positionPct(p.share))} מהתיק${usd?' · '+P(p.value):''}`,p.valueIls],
        ['הפסד בסטופ',money(p.loss),none?'אין כמות לקנייה':`כולל עמלות ${M(p.fees)}`,p.loss,'loss'],
        ['נקודת איזון',positionPrice(p.breakeven,p.sign),none?'אין כמות לקנייה':`${L('+'+positionPct(be))} מהכניסה · אחרי עמלות`],
        ['רווח ביעד',money(p.gain),none?'אין כמות לקנייה':`${L((gainPct<0?'−':'+')+positionPct(Math.abs(gainPct)))} לתיק · ${L(positionR(p.rr))}`,p.gain,p.gain<0?'loss':'gain']   // v127: R in sight however the target is set
      ],...(positionGuidesOn()?['מדדים ונוסחאות','כללי אצבע',positionGuidesHtml(p)]:['סטופ, כניסה ויעד','',positionLadder(p)]),
      !none&&p.unused>=1?`מהסיכון המתוכנן (${M(p.budget)}) נשארו ${M(p.unused)} לא מנוצלים${p.limit==='cap'?', בגלל התקרה':', בגלל עיגול הכמות'}`:'',
      reason,none?'warn':p.limit==='cap'?'info':'good',none?(p.limit==='fees'?'עמלות גבוהות':'אין כמות'):p.limit==='cap'?'מוגבל בתקרה':'לפי הסיכון שהגדרת');
    }else{
      const annualMonthly=advanced.budget.annualItems.reduce((sum,item)=>sum+item.amount,0)/12;
      const expenses=s.housing+s.bills+s.living+s.spending+annualMonthly,left=s.income-expenses-s.savings;
      const housingShare=s.income?s.housing/s.income*100:0,saveShare=s.income?s.savings/s.income*100:0;
      show(left>=0?'יתרה פנויה בסוף החודש':'גירעון חודשי',money(left),'תקציב',left>=0?'הכנסה פחות הוצאות וחיסכון.':'הוצאות וחיסכון מעל ההכנסה.',[
        ['הוצאות',money(expenses),'ללא חיסכון',expenses,'cost'],['חיסכון שנתי',money(s.savings*12),'בקצב קבוע',s.savings*12,s.savings>=0?'gain':'loss'],['דיור מסך ההכנסה',pct(housingShare),'דיור'],['שיעור החיסכון',pct(saveShare),'מהנטו']
      ],'חלוקת הכנסה','חלוקת תקציב',(budgetFlowMode?budgetFlowChart([['housing','דיור'],['living','מחיה ותחבורה'],['bills','חשבונות'],['spending','בזבוזים'],['savings','חיסכון']].map(([id,label])=>[compactFieldLabel(fieldLabels.budget[id]||label),s[id],id]).concat(annualMonthly?[['הוצאות שנתיות ÷ 12',annualMonthly]]:[]),s.income):budgetBars([['housing','דיור'],['living','מחיה ותחבורה'],['bills','חשבונות'],['spending','בזבוזים'],['savings','חיסכון']].map(([id,label])=>[compactFieldLabel(fieldLabels.budget[id]||label),s[id],id]).concat(annualMonthly?[['הוצאות שנתיות ÷ 12',annualMonthly]]:[]))),`סה״כ הוצאות והפקדות מתוכננות: ${money(expenses+s.savings)} מתוך הכנסה של ${money(s.income)}.`,left<0?`גירעון של ${money(-left)} בחודש. כדאי לצמצם הוצאות או להתאים את החיסכון.`:`אם התקציב יישמר, עודף שנתי: ${money(left*12)}.`,left<0?'warn':left/s.income<.05?'info':'good',left<0?'גירעון חודשי':left/s.income<.05?'מרווח תקציבי נמוך':'עודף תקציבי',left);
    }
    if(typeof positionHeroIdentity==='function')positionHeroIdentity();   // v138: the symbol's head (98-position-symbol.js)
    const budgetToggle=q('budgetChartToggle');budgetToggle.hidden=active!=='budget';
    budgetToggle.setAttribute('aria-pressed',String(budgetFlowMode));
    budgetToggle.textContent=budgetFlowMode?'סרגלים':'תזרים';
    const guideToggle=q('positionGuideToggle');guideToggle.hidden=active!=='position';
    guideToggle.setAttribute('aria-pressed',String(positionGuidesOn()));
    guideToggle.textContent=positionGuidesOn()?'קו מחיר':'מדדים';
    // v130: the switch that lets the ladder be dragged (98-position-edit.js); on only while the ladder is on show.
    const editToggle=q('positionEditToggle');editToggle.hidden=active!=='position';
    editToggle.setAttribute('aria-pressed',String(positionEditOn()&&!positionGuidesOn()));
  }
  // v106: the position tab shows either the price line or the metrics; the choice is kept in its own key.
  function positionGuidesOn(set){
    if(typeof set==='boolean'){positionGuidesOn.on=set;try{localStorage.setItem('anav.position.view.v1',set?'guides':'ladder');}catch(_){}}
    if(positionGuidesOn.on===undefined){try{positionGuidesOn.on=localStorage.getItem('anav.position.view.v1')==='guides';}catch(_){positionGuidesOn.on=false;}}
    return positionGuidesOn.on;
  }
  q('positionGuideToggle').addEventListener('click',()=>{
    if(active!=='position')return;
    positionGuidesOn(!positionGuidesOn());renderResults();
  });
  q('chartModeToggle').addEventListener('click',()=>{
    if(active!=='savings'&&active!=='index')return;
    chartModes[active]=!chartModes[active];renderResults();saveState();
  });

  q('budgetChartToggle').addEventListener('click',()=>{
    if(active!=='budget')return;
    budgetFlowMode=!budgetFlowMode;renderResults();saveState();
  });
  // v118 · The chart follows the data: before it is drawn again, where each of its parts stands (data-k) is noted, and
  // after it every part glides from there to its new place (top, height, width, left), so a moved price, a wider stop or a
  // larger position is seen moving instead of jumping. Parts that are new fade in. Read from the screen (an animation in
  // flight included), so a drag that draws the chart many times a second moves on without a jolt. Only while it is on show.
  function chartSnapshot(){
    const root=q('chart');if(!root||!root.getClientRects().length)return null;
    const m=new Map();
    for(const el of root.querySelectorAll('[data-k]')){const cs=getComputedStyle(el);m.set(el.dataset.k,{top:cs.top,height:cs.height,width:cs.width,left:cs.left});}
    return m.size?m:null;
  }
  function chartGlide(before){
    if(!before||positionEditOn.hold||typeof motionAllowed!=='function'||!motionAllowed())return;   // v130: a drag follows the finger, no glide
    for(const el of q('chart').querySelectorAll('[data-k]')){
      const o=before.get(el.dataset.k);
      if(!o){el.animate([{opacity:0},{opacity:1}],{duration:260,easing:'ease-out'});continue;}
      const cs=getComputedStyle(el),from={},to={};
      for(const k of ['top','height','width','left'])if(o[k]!==cs[k]&&/px$/.test(o[k])&&/px$/.test(cs[k])){from[k]=o[k];to[k]=cs[k];}
      if(Object.keys(from).length)el.animate([from,to],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }
  // v138: the scale comes back to its best fit once nothing is held (not dragged, not typed in); the parts glide there.
  function positionLadderSettle(){
    if(active!=='position'||positionEditOn.hold||positionEditOn.typing||positionGuidesOn())return;
    if(document.querySelector('#controlsBody input[type=range]:active')){positionLadder.settle=setTimeout(positionLadderSettle,500);return;}
    positionLadder.view=null;renderResults();
  }
  // v104: the position on a price ladder; v116: vertical, like a price chart — the target on top, the entry in the
  // middle, the stop at the bottom — with the gain and loss zones on the rail, their ₪ amounts beside them and the
  // break-even after fees as a dotted line. Plain HTML, so it fills a phone's height and a desktop's side column.
  function positionLadder(p){
    if(!(p.entry>0)||!(p.perUnit>0)){positionLadder.view=null;return '<div class="pos-chart pos-chart-empty">צריך מחיר כניסה ומרחק לסטופ גדולים מאפס.</div>';}
    // v118: the scale stays put while the prices move inside it, so a new entry price moves the whole ladder over a still
    // ruler. When it is set, the prices take 68% of it; it is kept while they stay 4% from its ends and take 35% or more,
    // and set again (the parts glide to it) when they leave it.
    const top=Math.max(p.target,p.entry),band=Math.max(1e-12,top-p.stop),v=positionLadder.view;
    let lo,hi;
    // v130: while a price is dragged on the chart, the scale holds still under the finger.
    // v138: the best fit is where it comes back to. A held scale that is not the best fit (after a drag on the chart, or a
    // slider moved in the panel) settles to it once the hands are off for a moment, gliding there; it never stays squeezed.
    const pad=Math.max(p.perUnit*.35,band*.235),fitLo=Math.max(0,p.stop-pad),fitHi=top+pad;
    if(v&&v.sign===p.sign&&(positionEditOn.hold||p.stop>=v.lo+(v.hi-v.lo)*.04&&top<=v.hi-(v.hi-v.lo)*.04&&band>=(v.hi-v.lo)*.35)){lo=v.lo;hi=v.hi;}
    else{lo=fitLo;hi=fitHi;}
    positionLadder.view={lo,hi,sign:p.sign};
    if(typeof setTimeout==='function'){   // (not in the tests' sandbox)
      clearTimeout(positionLadder.settle);
      if(Math.abs(lo-fitLo)+Math.abs(hi-fitHi)>(fitHi-fitLo)*.01)positionLadder.settle=setTimeout(positionLadderSettle,700);
    }
    const span=Math.max(1e-12,hi-lo);
    const y=v=>100*(hi-Math.min(hi,Math.max(lo,v)))/span,f=v=>v.toFixed(3)+'%';
    // Labels keep a minimum distance, so a 10R target never sits on the entry; the ticks on the rail stay exact.
    const G=14,yT=y(p.target),yE=y(p.entry),yS=y(p.stop);
    let lT=Math.max(7,yT),lE=Math.max(lT+G,yE),lS=Math.max(lE+G,yS);
    if(lS>93){lS=93;lE=Math.min(lE,lS-G);lT=Math.min(lT,lE-G);}
    const P=v=>escapeHtml(positionPrice(v,p.sign)),L=t=>`<bdi dir="ltr">${t}</bdi>`;
    const none=!(p.qty>0),gain=none?'—':(p.gain>=0?'+':'−')+money(Math.abs(p.gain)),loss=none?'—':'−'+money(p.loss);
    // v131: a price label is three columns of one width on every label (the name, the move from the entry, the price next
    // to the rail), so the three prices stand one under the other with their decimal points in line. With editing on, the
    // price and the move are buttons that open a box to type in (98-position-edit.js).
    const num=(key,text,cls,label)=>edit?`<button type="button" class="${cls} pos-num" data-pos-num="${key}" dir="ltr" aria-label="${escapeHtml(label+': '+text)}, לחיצה להקלדה" title="${escapeHtml(label)}: לחיצה להקלדה">${escapeHtml(text)}</button>`:`<bdi class="${cls}" dir="ltr">${escapeHtml(text)}</bdi>`;
    const mark=(kind,at,label,price,note)=>`<span class="pos-mark pos-mark-${kind}" style="top:${f(at)}" data-k="m-${kind}"><b>${label}</b><small class="pos-mark-q">${note?num(kind+'-pct',note,'pos-mark-pct',label+' באחוזים מהכניסה'):''}</small>${num(kind,positionPrice(price,p.sign),'pos-mark-price',label==='כניסה'?'מחיר כניסה':label)}</span>`;
    const qT='+'+positionPct(p.targetPct),qS='−'+positionPct(p.stopPct);
    const cols=`--pw:${Math.max(...[p.target,p.entry,p.stop].map(v=>positionPrice(v,p.sign).length))};--qw:${Math.max(qT.length,qS.length)}`;
    const tick=(kind,at)=>`<i class="pos-tick pos-tick-${kind}" style="top:${f(at)}" data-k="t-${kind}" aria-hidden="true"></i>`;
    const grip=(kind,at,label,price)=>`<span class="pos-grip pos-rail-grip pos-grip-${kind}${positionEditOn.drag===kind?' is-drag':''}" style="top:${f(at)}" data-k="p-${kind}" data-pos-grip="${kind}" tabindex="0" role="slider" aria-orientation="vertical" aria-label="${label}" aria-valuemin="${Number(lo.toPrecision(6))}" aria-valuemax="${Number(hi.toPrecision(6))}" aria-valuenow="${Number(price.toPrecision(8))}" aria-valuetext="${escapeHtml(positionPrice(price,p.sign))}" title="${label}: ${escapeHtml(positionPrice(price,p.sign))} · גוררים למעלה או למטה, או חיצים"></span>`;
    const amount=(kind,at,label,value)=>`<span class="pos-amt pos-amt-${kind}" style="top:${f(at)}" data-k="a-${kind}"><small>${label}</small>${L(escapeHtml(value))}</span>`;
    // v118: a faint ruler on the rail at round prices (about five), still while the prices move over it.
    const raw=span/5,mag=Math.pow(10,Math.floor(Math.log10(raw))),r=raw/mag,step=(r<1.5?1:r<3.5?2:r<7.5?5:10)*mag;
    let grid='';
    for(let k=Math.ceil(lo/step);k*step<hi&&grid.length<4000;k++){const at=y(k*step);if(at>1&&at<99)grid+=`<i class="pos-grid" style="top:${f(at)}" data-k="g-${Number((k*step).toPrecision(12))}" aria-hidden="true"></i>`;}
    // v118: how much of the account the position takes, the part at risk at the stop, and the cap, on one bar.
    // v130: with editing on, the bar also carries the chosen risk and the cap as handles, and its scale holds during a drag.
    // v138: the risk and the cap are no longer dragged here: two knobs on a thin bar moved every number of the plan with no
    // sign of what they were (they are set in the panel, where their names are). The bar only shows, and only on the phone,
    // where there are no cards (99-position.css hides it on wider screens: the cards and the dial say the same).
    const edit=positionEditOn()&&!positionGuidesOn();
    const scale=Math.max(p.capPct>0&&p.capPct<100?p.capPct:0,p.share||0,p.lossPct||0,1)*1.1,w=x=>f(Math.min(100,Math.max(0,100*(x||0)/scale)));
    const size=none?'':`<div class="pos-size" role="img" aria-label="${escapeHtml(`הפוזיציה ${positionPct(p.share)} מהתיק, בסיכון בסטופ ${positionPct(p.lossPct)}${p.capPct>0&&p.capPct<100?`, תקרה ${positionPct(p.capPct)}`:''}`)}">`+
      `<div class="pos-size-bar"><span class="pos-size-fill" style="width:${w(p.share)}" data-k="s-fill"></span><span class="pos-size-risk" style="width:${w(p.lossPct)}" data-k="s-risk"></span>`+
      (p.capPct>0&&p.capPct<100?`<i class="pos-size-cap" style="inset-inline-start:${w(p.capPct)}" data-k="s-cap" title="תקרה ${escapeHtml(positionPct(p.capPct))}"></i>`:'')+
      `</div>`+
      `<small><b>${L(escapeHtml(money(p.valueIls)))}</b> · ${L(escapeHtml(positionPct(p.share)))} מהתיק<span class="pos-size-rq"> · <b class="pos-size-r">${L(escapeHtml(positionPct(p.lossPct)))}</b> בסיכון</span></small></div>`;   // v132: the part at risk in its own span (the clean look leaves it to the dial)
    // v120: on the phone the results and the chart are one screen: the units, the state and the reward to risk head the ladder
    // (99-phone-lite.css shows it there only; the desktop keeps its cards above the chart).
    // v121: what decided the quantity, in words: the risk chosen, or the cap of one position (then the risk is smaller).
    const stateWhy=none?'אין כמות שעומדת בסיכון שהוגדר':p.limit==='cap'?`לפי הסיכון היה אפשר לקנות יותר, אבל הפוזיציה הייתה עוברת את התקרה (${positionPct(p.capPct)} מהתיק). לכן הכמות קטנה יותר, והסיכון בפועל ${positionPct(p.lossPct)} ולא ${positionPct(p.riskPct)}.`:`הכמות נקבעה כך שבסטופ ההפסד יהיה ${positionPct(p.riskPct)} מהתיק, כפי שהגדרת.`;
    const state=none?(p.limit==='fees'?'עמלות גבוהות':'אין כמות'):p.limit==='cap'?'מוגבל בתקרה':'לפי הסיכון שהגדרת';
    // v136: the symbol, when one is set, names the units.
    const symbol=typeof states==='object'?states.position?.symbol:'',sym=symbol?`<bdi dir="ltr">${escapeHtml(symbol)}</bdi>`:'';
    const head=`<div class="pos-head"><span class="pos-head-qty" data-k="h-qty"><b>${L(escapeHtml(positionUnits(p.qty,'')))}</b><small>${sym||'יחידות'}</small></span>`+
      `<span class="pos-head-state pos-state-${none?'warn':p.limit==='cap'?'info':'good'}" title="${escapeHtml(stateWhy)}">${state}</span>`+
      `<button type="button" class="pos-edit-chip" data-pos-edit-toggle aria-pressed="${edit}" title="גרירת הכניסה, הסטופ, היעד, הסיכון והתקרה בגרף">עריכה</button>`+
      `<span class="pos-head-rr"><small>רווח לסיכון</small><b>${none||!(p.loss>0)?'—':L('1 : '+(p.gain/p.loss).toFixed(2))}</b></span></div>`;
    // v134: beside the ladder, the risk against the reward (after fees) instead of four small figures: the ratio large,
    // on a scale with its bands (weak under 1.5, fair to 2, good from 2), and what it asks of the trades — how many of ten
    // must reach the target not to lose. The quantity's two limits, the risk per unit and the fees stay in 'מדדים'.
    const rr=positionRrHtml(p);

    return `<div class="pos-chart"><div class="pos-main">${head}<div class="pos-ladder"${edit?' data-edit="on"':''} role="${edit?'group':'img'}" aria-label="${escapeHtml(`יעד ${positionPrice(p.target,p.sign)}, כניסה ${positionPrice(p.entry,p.sign)}, סטופ ${positionPrice(p.stop,p.sign)}. ביעד ${gain}, בסטופ ${loss}.`)}">`+
      `<div class="pos-marks" style="${cols}">`+mark('target',lT,'יעד',p.target,qT)+mark('entry',lE,'כניסה',p.entry,'')+mark('stop',lS,'סטופ',p.stop,qS)+`</div>`+
      `<div class="pos-rail"><span class="pos-zone pos-gain" style="top:${f(yT)};height:${f(yE-yT)}" data-k="z-gain"></span>`+
      `<span class="pos-zone pos-loss" style="top:${f(yE)};height:${f(yS-yE)}" data-k="z-loss"></span>`+grid+
      (none?'':`<i class="pos-be" style="top:${f(y(p.breakeven))}" data-k="be" title="נקודת איזון אחרי עמלות: ${P(p.breakeven)}" aria-hidden="true"></i>`)+
      tick('target',yT)+tick('entry',yE)+tick('stop',yS)+
      (edit?grip('target',yT,'יעד',p.target)+grip('stop',yS,'סטופ',p.stop)+grip('entry',yE,'מחיר כניסה',p.entry):'')+`</div>`+
      `<div class="pos-amts">`+amount('gain',(lT+lE)/2,'ביעד',gain)+amount('loss',(lE+lS)/2,'בסטופ',loss)+`</div></div>`+size+positionOpenHtml(p)+`</div>`+
      rr+`</div>`;
  }
  // v134: the risk : reward panel. Net of fees, as in 'מדדים'; the scale runs to 4 (a larger ratio stands at its end).
  // v137: under the bar, the open risk at the stops of the portfolio before this trade and with it, in ₪ and as a share of
  // the account the calculator sizes from (97-open-risk.js). Positions with no stop are counted apart, never as zero.
  function positionOpenHtml(p){
    const risk=typeof positionOpenRisk==='function'?positionOpenRisk():null;
    if(!risk||(!risk.count&&!risk.noStop.length&&!risk.unknown.length))return '';
    const w=OpenRisk.withTrade(risk,p.qty>0?p.loss:0,p.account);
    const L=t=>`<bdi dir="ltr">${t}</bdi>`,M=v=>L(escapeHtml(money(v))),Pc=v=>v===null?'—':L(escapeHtml(positionPct(v)));
    const list=risk.rows.map(r=>`${r.symbol} ${r.below?'מתחת לסטופ':money(r.lossIls)}`).join(' · ');
    const title=`סיכון פתוח בסטופ, מתוך גודל התיק במחשבון: לפני העסקה ${money(w.before)}${w.beforePct===null?'':` (${positionPct(w.beforePct)})`}, אחריה ${money(w.after)}${w.afterPct===null?'':` (${positionPct(w.afterPct)})`}.`+
      (list?` לפי נייר: ${list}.`:'')+(risk.noStop.length?` בלי סטופ, לא נספרות: ${risk.noStop.map(x=>x.symbol).join(', ')}.`:'')+(risk.unknown.length?` לא חושבו: ${risk.unknown.map(x=>x.symbol).join(', ')}.`:'');
    // v140: in words: what the portfolio loses if every stop is hit, now and with this trade; positions with no stop apart.
    return `<div class="pos-open" title="${escapeHtml(title)}" aria-label="${escapeHtml(title)}" role="note">`+
      `<span class="pos-open-name">אם כל הסטופים בתיק ייפגעו:</span><span>היום</span><b>${M(w.before)} (${Pc(w.beforePct)})</b>`+
      `<span class="pos-open-sep" aria-hidden="true">·</span><span>עם העסקה</span><b class="pos-open-after">${M(w.after)} (${Pc(w.afterPct)})</b>`+
      (risk.noStop.length?`<small class="pos-open-none">${risk.noStop.length} פוזיציות בלי סטופ לא נספרות</small>`:'')+`</div>`;
  }
  // v140: the panel said nothing on its own (no number, a scale running right to left with its marks backwards, a pin with
  // no value). Now: its name, one sentence in shekels ("for every ₪1 at risk the target brings ₪3.40"), a number line read
  // left to right like any number line (weak → good, 0 to 4+) with the ratio written on its pin, and what it asks of the
  // trades in plain words. The ratio is net of fees, as everywhere.
  function positionRrHtml(p){
    const g=positionGuides(p),has=p.qty>0&&p.loss>0&&p.ratio>0,band=has?g.ratio.band:null,tone=has?band[2]:'none';
    const MAX=4,at=v=>(100*Math.min(MAX,Math.max(0,v))/MAX).toFixed(2)+'%';
    const need=g.winNeeded.value,wins=need===null?0:Math.min(10,Math.max(1,Math.ceil(need/10-1e-9)));
    const r2=has?Number(p.ratio.toFixed(2)):0,num=has?'1 : '+r2:'—';
    const bands=sliderBands.position.rr.map(([a,b,t])=>`<span class="pos-rr-band" data-tone="${t}" style="inset-inline-start:${at(a)};width:${(100*(Math.min(MAX,b)-a)/MAX).toFixed(2)}%"></span>`).join('');
    const ticks=[[0,'0'],[1,'1'],[1.5,'1.5'],[2,'2'],[3,'3'],[4,'4+']].map(([v,t])=>`<small class="pos-rr-tick" style="inset-inline-start:${at(v)}">${t}</small>`).join('');
    const pinAt=has?Math.min(MAX,p.ratio)/MAX:0,side=pinAt>.86?' is-end':pinAt<.14?' is-start':'';
    const dots=Array.from({length:10},(_,i)=>`<i class="${i<wins?'is-win':'is-loss'}"></i>`).join('');
    const M=v=>`<bdi dir="ltr">${escapeHtml(money(v))}</bdi>`,unit=typeof CurrencyView!=='undefined'&&CurrencyView.mode()==='USD'?'$':'₪';
    const lead=!has?(p.qty>0?'אחרי עמלות אין רווח ביעד, ולכן אין יחס.':'אין כמות לקנייה בנתונים האלה.')
      :`על כל <b>${unit}1</b> שמסכנים בעסקה, היעד מחזיר <b><bdi dir="ltr">${unit}${escapeHtml(r2.toFixed(2))}</bdi></b> אחרי עמלות (${M(p.gain)} מול ${M(p.loss)}).`;
    const winsText=need===null?'':`מספיק ש־<b>${wins} מתוך 10</b> עסקאות כאלה יגיעו ליעד, והשאר ייעצרו בסטופ, כדי לא להפסיד.`;
    const label=has?`יחס רווח לסיכון ${num}, ${band[3]}. על כל ${unit}1 בסיכון היעד מחזיר ${unit}${r2.toFixed(2)}. ${need===null?'':`מספיק ש־${wins} מתוך 10 עסקאות יגיעו ליעד כדי לא להפסיד.`}`:'יחס רווח לסיכון: אין';
    return `<div class="pos-whys pos-rr" data-tone="${tone}" role="group" aria-label="${escapeHtml(label)}">`+
      `<div class="pos-rr-top"><b class="pos-rr-name">יחס רווח לסיכון</b>${has?`<span class="pos-rr-tag">${band[3]}</span>`:''}</div>`+
      `<p class="pos-rr-lead">${lead}</p>`+
      `<div class="pos-rr-scale" dir="ltr" aria-hidden="true"><div class="pos-rr-bar">${bands}${has?`<i class="pos-rr-pin${side}" style="inset-inline-start:${at(p.ratio)}" data-k="rr-pin"><b>${escapeHtml(String(r2))}</b></i>`:''}</div>${ticks}</div>`+
      (winsText?`<div class="pos-rr-wins"><span class="pos-rr-dots" dir="ltr" aria-hidden="true">${dots}</span><small>${winsText}</small></div>`:'')+
      `</div>`;
  }
  // v106: the plan against common rules of thumb, each with its formula in the user's numbers.
  // Numbers sit in <bdi> so a right-to-left formula keeps them whole.
  function positionGuidesHtml(p){
    const g=positionGuides(p),has=p.qty>0,usd=p.cur==='USD',displayUsd=typeof CurrencyView!=='undefined'&&CurrencyView.mode()==='USD',fx=typeof CurrencyView!=='undefined'?CurrencyView.rate():null;
    const N=v=>`<bdi>${escapeHtml(v)}</bdi>`,M=v=>N(money(v)),Pc=v=>N(positionPct(v));
    const Pr=v=>N(positionPrice(displayUsd&&!usd&&fx?v/fx:v,displayUsd&&fx?'$':p.sign));
    const num=(v,d=2)=>Number(v.toFixed(d)).toLocaleString('en-US');
    const rate=usd&&(!displayUsd||!fx)?` × ${N(positionPrice(p.fx,'₪'))}`:'',L=v=>`<bdi dir="ltr">${v}</bdi>`; // a formula's numbers read left to right
    const quantity=`<div class="pos-calc">`+
      `<p><b>איך חושבה הכמות · </b>לפי הסיכון = ${L(`(${M(p.account)} × ${Pc(p.riskPct)} − ${M(p.fees)}) ÷ (${Pr(p.perUnit)}${rate}) = ${N(num(p.byRisk))}`)} <small>(העמלות: קנייה ומכירה)</small></p>`+
      `<p>לפי התקרה = ${L(`${M(p.account)} × ${Pc(p.capPct)} ÷ (${Pr(p.entry)}${rate}) = ${N(num(p.byCap))}`)}</p>`+
      `<p>כמות = הקטן מהשניים, מעוגל למטה = <strong>${N(positionUnits(p.qty,''))}</strong></p></div>`;
    const dash='—';
    const card=(title,metric,value,formula,range)=>
      `<div class="pos-guide" data-tone="${has||title==='סיכון לעסקה'||title==='10 הפסדים ברצף'?metric.tone:'none'}"><div class="pos-guide-top"><i aria-hidden="true"></i><span>${title}</span><b>${value}</b></div>`+
      `<p class="pos-guide-formula">${formula}</p><p class="pos-guide-range">${range}</p></div>`;
    return `<div class="pos-guides">`+quantity+`<div class="pos-guide-grid">`+
      card('סיכון לעסקה',g.risk,Pc(g.risk.value),has?`הפסד בסטופ ÷ תיק = ${L(`${M(p.loss)} ÷ ${M(p.account)}`)}`:`הסיכון שנבחר: ${M(p.budget)} מתוך ${M(p.account)}`,'עד 1% שמרני · 1–2% מקובל · מעל 2% אגרסיבי')+
      card('יחס רווח לסיכון',g.ratio,has?N(positionR(p.ratio)):dash,has?`רווח ביעד ÷ הפסד בסטופ = ${L(`${M(p.gain)} ÷ ${M(p.loss)}`)}`:'אין כמות לקנייה','2 ומעלה טוב · 1.5–2 סביר · מתחת ל־1.5 חלש · אחרי עמלות')+
      card('הצלחה נדרשת לאיזון',g.winNeeded,g.winNeeded.value===null?dash:Pc(g.winNeeded.value),g.winNeeded.value===null?'אין רווח ביעד אחרי עמלות':`1 ÷ (1 + יחס) = ${L(`1 ÷ ${N(num(1+p.ratio))}`)}`,'כמה מהעסקאות צריכות להגיע ליעד כדי לא להפסיד. נמוך יותר = יותר מרווח לטעות')+
      card('10 הפסדים ברצף',g.streak,N('−'+positionPct(g.streak.value)),`הסיכון בכל הפסד, עשר פעמים = ${L(`1 − (1 − ${Pc(g.risk.value)})<sup>10</sup>`)}`,'עד 10% נסבל · 10–20% כואב · מעל 20% כבד')+
      card('גודל הפוזיציה',g.share,has?Pc(g.share.value):dash,has?`שווי ÷ תיק = ${L(`${M(p.valueIls)} ÷ ${M(p.account)}`)}`:'אין כמות לקנייה','עד 20% מפוזר · 20–35% מרוכז · מעל 35% ריכוז גבוה')+
      `</div><p class="pos-guides-note">כללי אצבע מקובלים למסחר בפוזיציה בודדת. הסטופ יכול להיסגר במחיר נמוך יותר בפער פתיחה.</p></div>`;
  }
