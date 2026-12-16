  // ── Formula explainers ────────────────────────────────────────────────
  // Every computed result has a "?" that opens a typeset formula in plain
  // Hebrew, followed by the current values that were plugged into it.
  const FX={
    v:t=>`<span class="fx-v">${t}</span>`,
    w:t=>`<span class="fx-w">${t}</span>`,
    n:t=>`<span class="fx-n">${t}</span>`,
    o:t=>`<span class="fx-o">${t}</span>`,
    frac:(a,b)=>`<span class="fx-frac"><span class="fx-top">${a}</span><span class="fx-bot">${b}</span></span>`,
    g:x=>`<span class="fx-g">${x}</span>`,
    par:x=>`<span class="fx-pg"><span class="fx-par">(</span><span class="fx-g">${x}</span><span class="fx-par">)</span></span>`,
    pow:(b,e)=>`<span class="fx-pow"><span class="fx-g">${b}</span><span class="fx-sup">${e}</span></span>`,
    // The sigma, its range and what it sums stay together. Drawn, because the interface font has no sigma glyph.
    sum:(body,under)=>`<span class="fx-g fx-sumg"><span class="fx-sum"><svg class="fx-sigma" viewBox="0 0 20 24" role="img" aria-label="סכום"><path d="M17.5 6V2.5H3L11 12 3 21.5h14.5V18"/></svg>${under?`<span class="fx-under">${under}</span>`:''}</span>${body}</span>`,
    abs:x=>`<span class="fx-pg"><span class="fx-bar">|</span><span class="fx-g">${x}</span><span class="fx-bar">|</span></span>`
  };
  const fxEq=(lhs,rhs)=>`<div class="fx-line"><span class="fx-lhs">${lhs}</span><span class="fx-o fx-is">=</span><span class="fx-rhs">${rhs}</span></div>`;
  const fxNum=t=>`<bdi dir="ltr">${t}</bdi>`;
  const fxPct3=x=>(Number.isFinite(x)?x:0).toFixed(3)+'%';
  const fxPct=x=>Number((Number.isFinite(x)?x:0).toFixed(3)).toLocaleString('en-US',{maximumFractionDigits:3})+'%';
  const fxCount=x=>Math.round(x).toLocaleString('he-IL');
  const X=FX.o('×'),MINUS=FX.o('−'),PLUS=FX.o('+');
  const HUNDRED=X+FX.n('100%');
  const fieldName=(tab,id)=>fieldLabels[tab]?.[id]||configs[tab].fields.find(f=>f[0]===id)?.[1]||id;
  // (1 + rate)^n
  const growth=(rate,n)=>FX.pow(FX.par(FX.n('1')+PLUS+FX.v(rate)),n);
  // Spitzer (annuity) payment: P·r / (1 − (1+r)^−n)
  const annuityRhs=(principal,rate='ריבית',months='חודשים')=>
    FX.frac(FX.v(principal)+X+FX.v(rate),FX.n('1')+MINUS+growth(rate,'−'+months));
  // Future value of an initial sum plus end-of-month deposits.
  const fvRhs=(rate='תשואה')=>
    FX.g(FX.v('סכום התחלתי')+X+growth(rate,FX.v('חודשים')))+PLUS+FX.g(FX.v('הפקדה')+X+
    FX.frac(growth(rate,FX.v('חודשים'))+MINUS+FX.n('1'),FX.v(rate)));
  const ratioPct=(a,b)=>FX.frac(a,b)+HUNDRED;
  const balanceStep=(payment='החזר חודשי')=>fxEq('יתרה חדשה',FX.v('יתרה')+X+FX.par(FX.n('1')+PLUS+FX.v('ריבית'))+MINUS+FX.v(payment));
  const interestSum=()=>FX.sum(FX.v('יתרה')+X+FX.v('ריבית'),'כל החודשים');
  const plannedEvents=tab=>(contributions[tab]||[]).filter(e=>e.month<=Math.round(states[tab].years*12)).length;

  function formulaSpec(slot){
    const tab=active,s=states[tab],spec={lines:[],legend:[],note:''};
    const L=(...rows)=>spec.lines.push(...rows);
    const D=(term,value,hint='')=>spec.legend.push([term,value,hint]);
    if(slot==='baseline'){
      const current=headlineValue(tab,s,contributions[tab]||[]),original=headlineValue(tab,resetBaseline(tab));
      L(fxEq('הפרש',FX.v('תוצאה נוכחית')+MINUS+FX.v('תוצאה בתרחיש הבסיס')));
      D('תוצאה נוכחית',fxNum(headlineText(tab,current)));D('תרחיש הבסיס',fxNum(headlineText(tab,original)));D('הפרש',fxNum(headlineText(tab,current-original)));
      spec.note='תרחיש הבסיס הוא אותו חישוב בדיוק, עם ערכי האיפוס של הסליידרים'+(tab==='savings'||tab==='index'?' וללא שינויי הפקדות מתוזמנים':'')+'.';
      return spec;
    }
    if(tab==='mortgage'){
      const p=Math.max(0,s.price-s.equity),res=schedule(p,s.rate,s.years,s.extra);
      const ins=advanced.mortgage.insurance,income=advanced.mortgage.income,cap=limits[s.kind];
      const monthlyRate=()=>D('ריבית',fxNum(`${fxPct(s.rate)} ÷ 12 = ${fxPct3(s.rate/12)}`),'חודשית');
      const ltv=()=>{L(fxEq('שיעור מימון',ratioPct(FX.v('סכום המשכנתא'),FX.v('מחיר הדירה'))));
        D('סכום המשכנתא',fxNum(money(p)));D('מחיר הדירה',fxNum(money(s.price)));
        spec.note=`תקרת המימון לסוג הנכס שנבחר היא ${pct(cap*100)}.`;};
      if(slot==='hero'){
        L(fxEq('החזר בסיסי',annuityRhs('משכנתא')),fxEq('החזר חודשי',FX.v('החזר בסיסי')+PLUS+FX.v('החזר נוסף')+PLUS+FX.v('ביטוח')));
        D('משכנתא',fxNum(money(p)));monthlyRate();D('חודשים',fxNum(`${s.years} × 12 = ${fxCount(s.years*12)}`));
        D('החזר בסיסי',fxNum(money(res.base)));D('החזר נוסף',fxNum(money(s.extra)));D('ביטוח',fxNum(money(ins)));
        spec.note=s.rate===0?'בריבית אפס ההחזר הבסיסי הוא פשוט המשכנתא חלקי מספר החודשים.':'שיטת שפיצר: ההחזר קבוע לאורך כל התקופה; בהתחלה רובו ריבית, ובהמשך רובו קרן.';
      }else if(slot==='secondary'){
        if(income>0){
          L(fxEq('יחס החזר',ratioPct(FX.v('החזר חודשי כולל'),FX.v('הכנסה חודשית'))));
          D('החזר חודשי כולל',fxNum(money(res.payment+ins)));D('הכנסה חודשית',fxNum(money(income)));
          spec.note='במחשבון, יחס מעל 30% מסומן לבדיקה ומעל 40% מסומן כגבוה.';
        }else{
          L(fxEq('הון עצמי מינימלי',FX.v('מחיר הדירה')+X+FX.par(FX.n('1')+MINUS+FX.v('תקרת מימון'))));
          D('מחיר הדירה',fxNum(money(s.price)));D('תקרת מימון',fxNum(pct(cap*100)));
          spec.note='הסכום שחייב להגיע מהון עצמי, לפני הוצאות רכישה כמו מס ועו״ד.';
        }
      }else if(slot==='meter'||slot==='stat:2'){ltv();if(slot==='meter')spec.note='אחוז ממחיר הנכס שממומן באמצעות משכנתא. '+spec.note;}
      else if(slot==='stat:0'){
        L(fxEq('סכום המשכנתא',FX.v('מחיר הדירה')+MINUS+FX.v('הון עצמי')));
        D('מחיר הדירה',fxNum(money(s.price)));D('הון עצמי',fxNum(money(s.equity)));
      }else if(slot==='stat:1'){
        L(fxEq('סך הריבית',interestSum()));
        D('יתרה התחלתית',fxNum(money(p)));monthlyRate();D('חודשי החזר',fxNum(fxCount(res.months)));
        spec.note='בכל חודש נגבית ריבית על היתרה שנותרה, והסכומים מצטברים עד שהיתרה מתאפסת.';
      }else if(slot==='stat:3'){
        L(balanceStep(),fxEq('משך בשנים',FX.frac(FX.v('חודשים עד סילוק'),FX.n('12'))));
        monthlyRate();D('החזר חודשי',fxNum(money(res.payment)),'ללא ביטוח');D('חודשים עד סילוק',fxNum(fxCount(res.months)));
        spec.note='החישוב רץ חודש אחר חודש עד שהיתרה מתאפסת. החזר נוסף מקטין את היתרה מהר יותר ומקצר את התקופה.';
      }
      return spec;
    }
    if(tab==='savings'||tab==='index'){
      const isIndex=tab==='index',fee=isIndex?s.fees:0;
      const r=futureValue(s,s.rate,fee,contributions[tab]||[],isIndex?null:s.goal);
      const months=Math.round(s.years*12),mrate=Math.pow((1+s.rate/100)*(1-fee/100),1/12)-1;
      const gain=r.value-r.contributed,events=plannedEvents(tab);
      const valueName=isIndex?'שווי התיק':'סכום סופי';
      const taxBasis=Math.max(r.contributed,r.inflationBasis||r.contributed);
      const tax=isIndex&&advanced.index.taxEnabled?Math.max(0,r.value-taxBasis)*advanced.index.taxRate/100:0;
      const deposits=()=>{
        L(fxEq('סך ההפקדות',FX.v('סכום התחלתי')+PLUS+FX.v('הפקדה')+X+FX.v('חודשים')+(events?PLUS+FX.v('שינויים מתוזמנים'):'')));
        D('סכום התחלתי',fxNum(money(s.initial)));D('הפקדה',fxNum(money(s.monthly)),'חודשית');D('חודשים',fxNum(fxCount(months)));
        if(events)D('שינויים מתוזמנים',fxNum(String(events)),'אירועים');
        D('סך ההפקדות',fxNum(money(r.contributed)));
      };
      if(slot==='hero'){
        L(fxEq(valueName,fvRhs(isIndex?'תשואה נטו':'תשואה')));
        if(isIndex)L(fxEq('תשואה נטו',FX.pow(FX.par(FX.par(FX.n('1')+PLUS+FX.v('תשואה שנתית'))+X+FX.par(FX.n('1')+MINUS+FX.v('דמי ניהול'))),FX.frac(FX.n('1'),FX.n('12')))+MINUS+FX.n('1')));
        else L(fxEq('תשואה',FX.pow(FX.par(FX.n('1')+PLUS+FX.v('תשואה שנתית')),FX.frac(FX.n('1'),FX.n('12')))+MINUS+FX.n('1')));
        D('סכום התחלתי',fxNum(money(s.initial)));D('הפקדה',fxNum(money(s.monthly)),'חודשית');
        D('תשואה שנתית',fxNum(fxPct(s.rate)));if(isIndex)D('דמי ניהול',fxNum(fxPct(s.fees)),'שנתיים');
        D(isIndex?'תשואה נטו':'תשואה',fxNum(fxPct3(mrate*100)),'חודשית');D('חודשים',fxNum(`${s.years} × 12 = ${fxCount(months)}`));
        spec.note='ההפקדה נכנסת בסוף כל חודש, והרווח מצטבר גם על הרווחים הקודמים (ריבית דריבית).'+(events?` ${events} שינויי הפקדות מתוזמנים נכנסים לחישוב מהחודש שבו נקבעו.`:'');
      }else if(slot==='stat:0'){deposits();}
      else if(slot==='stat:1'){
        L(fxEq(isIndex?'רווח נומינלי':'רווחים',FX.v(valueName)+MINUS+FX.v('סך ההפקדות')));
        D(valueName,fxNum(money(r.value)));D('סך ההפקדות',fxNum(money(r.contributed)));
        if(isIndex)spec.note='נומינלי: לפני מס ולפני שחיקת אינפלציה.';
      }else if(slot==='stat:2'&&!isIndex){
        L(fxEq('שיעור הרווח',ratioPct(FX.v('רווחים'),FX.v('סכום סופי'))));
        D('רווחים',fxNum(money(gain)));D('סכום סופי',fxNum(money(r.value)));
        spec.note='איזה חלק מהסכום הסופי נוצר מהרווחים ולא מההפקדות.';
      }else if(slot==='stat:3'&&!isIndex){
        L(fxEq('פער מהיעד',FX.abs(FX.v('יעד')+MINUS+FX.v('סכום סופי'))));
        D('יעד',fxNum(money(s.goal)));D('סכום סופי',fxNum(money(r.value)));
        spec.note=s.goal<=r.value?'הסכום הסופי גבוה מהיעד, לכן זה העודף מעליו.':'הסכום הסופי נמוך מהיעד, לכן זה מה שחסר.';
      }else if(slot==='stat:2'&&isIndex){
        L(fxEq('שווי היום',FX.frac(FX.v('שווי התיק'),growth('אינפלציה',FX.v('שנים')))));
        D('שווי התיק',fxNum(money(r.value)));D('אינפלציה',fxNum(fxPct(s.inflation)),'שנתית');D('שנים',fxNum(String(s.years)));
        spec.note='מתרגם את הסכום העתידי לכוח הקנייה של היום.';
      }else if(slot==='stat:3'&&isIndex){
        if(advanced.index.taxEnabled){
          L(fxEq('מס משוער',FX.par(FX.v('שווי התיק')+MINUS+FX.v('בסיס המס'))+X+FX.v('שיעור מס')),fxEq('נטו לאחר מס',FX.v('שווי התיק')+MINUS+FX.v('מס משוער')));
          D('שווי התיק',fxNum(money(r.value)));D('בסיס המס',fxNum(money(taxBasis)));D('שיעור מס',fxNum(fxPct(advanced.index.taxRate)));D('מס משוער',fxNum(money(tax)));
          spec.note='בסיס המס הוא כל הפקדה כשהיא מוצמדת לאינפלציה עד סוף התקופה (ולא פחות מסך ההפקדות), כך שהמס מוטל רק על הרווח הריאלי.';
        }else{
          const noFee=futureValue(s,s.rate,0,contributions.index||[]).value;
          L(fxEq('עלות דמי ניהול',FX.v('שווי ללא דמי ניהול')+MINUS+FX.v('שווי בפועל')));
          D('שווי ללא דמי ניהול',fxNum(money(noFee)));D('שווי בפועל',fxNum(money(r.value)));D('דמי ניהול',fxNum(fxPct(s.fees)),'שנתיים');
          spec.note='כמה תשואה מצטברת נשחקת בגלל דמי הניהול לאורך כל התקופה.';
        }
      }else if(slot==='meter'){
        if(isIndex){
          L(fxEq('תשואה נטו',ratioPct(FX.v('שווי התיק')+MINUS+FX.v('סך ההפקדות')+(advanced.index.taxEnabled?MINUS+FX.v('מס'):''),FX.v('סך ההפקדות'))));
          D('שווי התיק',fxNum(money(r.value)));D('סך ההפקדות',fxNum(money(r.contributed)));if(advanced.index.taxEnabled)D('מס',fxNum(money(tax)),'משוער');
          spec.note='תשואה מצטברת על כל התקופה, לא תשואה שנתית. כל טבעת מלאה מייצגת 100%.';
        }else{
          L(fxEq('התקדמות ליעד',ratioPct(FX.v('סכום סופי'),FX.v('יעד'))));
          D('סכום סופי',fxNum(money(r.value)));D('יעד',fxNum(money(s.goal)));
        }
      }else if(slot==='secondary'){
        if(isIndex&&goalIsActive('index')){
          L(fxEq('התקדמות ליעד',ratioPct(FX.v('שווי התיק'),FX.v('יעד'))));
          D('שווי התיק',fxNum(money(r.value)));D('יעד',fxNum(money(s.goal)));spec.note='שווי נומינלי לפני מס.';
        }else if(isIndex){
          L(fxEq('רווח לכל ₪1,000',FX.frac(FX.v('רווח'),FX.v('סך ההפקדות'))+X+FX.n('1,000')));
          D('רווח',fxNum(money(gain)));D('סך ההפקדות',fxNum(money(r.contributed)));spec.note='כמה שקלים הרוויח כל ₪1,000 שהופקד, לפני מס.';
        }else if(goalIsActive('savings')&&goalPlans.savings.solve==='years'){
          L(fxEq('משך נדרש',FX.w('המשך הקצר ביותר שבו')+FX.v('סכום סופי')+FX.o('≥')+FX.v('יעד')));
          D('יעד',fxNum(money(s.goal)));D('משך שנמצא',fxNum(fxCount(months)+' חודשים'));
          spec.note='היעד נעול, ולכן המחשבון מחפש את משך החיסכון הקצר ביותר שמגיע אליו.';
        }else{
          L(fxEq('חודש היעד',FX.w('החודש הראשון שבו')+FX.v('הצבירה')+FX.o('≥')+FX.v('יעד')),fxEq('זמן ליעד',FX.frac(FX.v('חודש היעד'),FX.n('12'))+FX.w('שנים')));
          D('יעד',fxNum(money(s.goal)));D('חודש היעד',r.reachedMonth===null?'לא מושג בתקופה':fxNum(fxCount(r.reachedMonth)));
          spec.note='הצבירה נבדקת חודש אחר חודש, באותה סימולציה שמציירת את הגרף.';
        }
      }
      return spec;
    }
    if(tab==='loan'){
      const n=Math.round(loanTermYears(s)*12),res=schedule(s.principal,s.rate,loanTermYears(s),s.extra),base=schedule(s.principal,s.rate,loanTermYears(s),0);
      const monthlyRate=()=>D('ריבית',fxNum(`${fxPct(s.rate)} ÷ 12 = ${fxPct3(s.rate/12)}`),'חודשית');
      if(slot==='hero'){
        L(fxEq('החזר בסיסי',annuityRhs('קרן')),fxEq('החזר כולל',FX.v('החזר בסיסי')+PLUS+FX.v('תשלום נוסף')));
        D('קרן',fxNum(money(s.principal)));monthlyRate();D('חודשים',fxNum(fxCount(n)));D('החזר בסיסי',fxNum(money(res.base)));D('תשלום נוסף',fxNum(money(s.extra)));
        spec.note=s.rate===0?'בריבית אפס ההחזר הבסיסי הוא פשוט הקרן חלקי מספר החודשים.':'שיטת שפיצר: החזר חודשי קבוע שבו חלק הריבית יורד וחלק הקרן עולה.';
      }else if(slot==='stat:0'){
        L(fxEq('סך הריבית',interestSum()));
        D('קרן',fxNum(money(s.principal)));monthlyRate();D('חודשי החזר',fxNum(fxCount(res.months)));
        spec.note='בכל חודש נגבית ריבית על היתרה שנותרה, והסכומים מצטברים עד הסילוק.';
      }else if(slot==='stat:1'){
        L(fxEq('סך ההחזרים',FX.v('קרן')+PLUS+FX.v('סך הריבית')));
        D('קרן',fxNum(money(s.principal)));D('סך הריבית',fxNum(money(res.interest)));
      }else if(slot==='stat:2'){
        L(balanceStep('החזר כולל'),fxEq('זמן לסיום',FX.w('מספר החודשים עד')+FX.g(FX.v('יתרה')+FX.o('=')+FX.n('0'))));
        monthlyRate();D('החזר כולל',fxNum(money(res.payment)));D('חודשים',fxNum(fxCount(res.months)));
        spec.note='תשלום נוסף בכל חודש מוריד את היתרה מהר יותר ולכן מקצר את התקופה.';
      }else if(slot==='stat:3'){
        L(fxEq('חיסכון',FX.v('ריבית ללא תשלום נוסף')+MINUS+FX.v('ריבית עם תשלום נוסף')));
        D('ללא תשלום נוסף',fxNum(money(base.interest)));D('עם תשלום נוסף',fxNum(money(res.interest)));
        spec.note='לא כולל עמלות פירעון מוקדם, אם יש.';
      }else if(slot==='secondary'){
        L(fxEq('החזר לכל ₪1,000',FX.frac(FX.v('קרן')+PLUS+FX.v('סך הריבית'),FX.v('קרן'))+X+FX.n('1,000')));
        D('קרן',fxNum(money(s.principal)));D('סך הריבית',fxNum(money(res.interest)));
      }else if(slot==='meter'){
        L(fxEq('חלק הריבית',ratioPct(FX.v('סך הריבית'),FX.v('קרן')+PLUS+FX.v('סך הריבית'))));
        D('סך הריבית',fxNum(money(res.interest)));D('קרן',fxNum(money(s.principal)));
        spec.note='איזה חלק מכל מה שמשלמים לאורך ההלוואה הוא ריבית.';
      }
      return spec;
    }
    if(tab==='position'){
      const p=positionPlan(s),usd=p.cur==='USD';
      const P=v=>fxNum(escapeHtml(positionPrice(v,p.sign))),M=v=>fxNum(money(v)),U=v=>fxNum(positionUnits(v)),R=v=>fxNum(positionPct(v));
      const rate=usd?X+FX.v('שער'):'',rateLegend=()=>{if(usd)D('שער',fxNum(positionPrice(p.fx,'₪')),'שקלים לדולר');};
      const perUnit=()=>FX.par(FX.v('כניסה')+MINUS+FX.v('סטופ'));
      if(slot==='hero'){
        L(fxEq('לפי הסיכון',FX.frac(FX.v('תיק')+X+FX.v('סיכון')+MINUS+FX.v('עמלות'),perUnit()+rate)),
          fxEq('לפי התקרה',FX.frac(FX.v('תיק')+X+FX.v('תקרה'),FX.v('כניסה')+rate)),
          fxEq('כמות',FX.w('הקטן מהשניים, מעוגל למטה')));
        D('תיק',M(p.account));D('סיכון',R(p.riskPct));D('עמלות',M(p.fees),'קנייה ומכירה');D('כניסה',P(p.entry));D('סטופ',P(p.stop));D('תקרה',R(p.capPct));rateLegend();
        D('לפי הסיכון',fxNum(Number(p.byRisk.toFixed(4)).toLocaleString('en-US')));D('לפי התקרה',fxNum(Number(p.byCap.toFixed(4)).toLocaleString('en-US')));
        spec.note=p.dec===6?'בקריפטו הכמות מעוגלת למטה לשש ספרות אחרי הנקודה.':p.dec?'עם שברי מניות הכמות מעוגלת למטה לארבע ספרות אחרי הנקודה.':'הכמות מעוגלת למטה ליחידה שלמה, כך שההפסד בסטופ לא עובר את הסיכון שנבחר.';
      }else if(slot==='stat:0'){
        L(fxEq('שווי',FX.v('כמות')+X+FX.v('כניסה')+rate));D('כמות',U(p.qty));D('כניסה',P(p.entry));rateLegend();
      }else if(slot==='stat:1'){
        L(fxEq('הפסד בסטופ',FX.v('כמות')+X+perUnit()+rate+PLUS+FX.v('עמלות')));
        D('כמות',U(p.qty));D('כניסה',P(p.entry));D('סטופ',P(p.stop));rateLegend();D('עמלות',M(p.fees),'קנייה ומכירה');
        spec.note='הסטופ הוא הוראה, לא הבטחה: פער בפתיחת המסחר יכול לסגור במחיר נמוך יותר.';
      }else if(slot==='stat:2'){   // v138: the break-even (was the stop price, which the ladder shows)
        L(fxEq('נקודת איזון',FX.v('כניסה')+PLUS+FX.frac(FX.v('עמלות'),FX.v('כמות')+rate)));
        D('כניסה',P(p.entry));D('עמלות',M(p.fees),'קנייה ומכירה');D('כמות',U(p.qty));rateLegend();
        spec.note='מעל המחיר הזה העסקה ברווח אחרי עמלות; מתחתיו בהפסד.';
      }else if(slot==='stat:3'){
        L(fxEq('יעד',FX.v('כניסה')+PLUS+FX.v('R')+X+perUnit()),fxEq('רווח ביעד',FX.v('כמות')+X+FX.par(FX.v('יעד')+MINUS+FX.v('כניסה'))+rate+MINUS+FX.v('עמלות')));
        D('כניסה',P(p.entry));D('סטופ',P(p.stop));D('R',fxNum(positionR(p.rr)),'יחס רווח לסיכון');D('יעד',P(p.target));D('כמות',U(p.qty));rateLegend();D('עמלות',M(p.fees));
      }else if(slot==='secondary'){
        L(fxEq('יחס נטו',FX.frac(FX.v('רווח ביעד'),FX.v('הפסד בסטופ'))));D('רווח ביעד',M(p.gain));D('הפסד בסטופ',M(p.loss));
        spec.note='העמלות מקטינות את הרווח ומגדילות את ההפסד, ולכן היחס נמוך מ־R שנבחר.';
      }else if(slot==='meter'){
        // v125: the dial shows the share of the account at risk; the ring and the wedge are explained in the note.
        const d=positionDial(p);
        L(fxEq('בסיכון',ratioPct(FX.v('הפסד בסטופ'),FX.v('תיק'))),fxEq('ביעד',ratioPct(FX.v('רווח ביעד'),FX.v('תיק'))),fxEq('בעסקה',ratioPct(FX.v('שווי הפוזיציה'),FX.v('תיק'))));
        D('הפסד בסטופ',M(p.loss));D('רווח ביעד',M(p.gain));D('שווי הפוזיציה',M(p.valueIls));D('תיק',M(p.account));
        spec.note='הטבעת מוגדלת: כל חצי שלה הוא '+d.half+'% מהתיק. אדום נגד כיוון השעון הוא ההפסד בסטופ, ירוק עם כיוון השעון הוא הרווח ביעד. הפרוסה בפנים בקנה מידה אמיתי: העיגול כולו הוא התיק, הפרוסה היא העסקה, הקצה האדום הוא מה שהסטופ מוריד ממנה והתוספת הירוקה היא מה שהיעד מוסיף לה.';
      }
      return spec;
    }
    // Budget
    const annual=(advanced.budget.annualItems||[]).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
    const expenses=s.housing+s.bills+s.living+s.spending+annual/12,left=s.income-expenses-s.savings;
    const expenseLine=()=>fxEq('הוצאות',FX.v('דיור')+PLUS+FX.v('חשבונות')+PLUS+FX.v('מחיה')+PLUS+FX.v('בזבוזים')+PLUS+FX.frac(FX.v('הוצאות שנתיות'),FX.n('12')));
    const expenseLegend=()=>{for(const [term,id] of [['דיור','housing'],['חשבונות','bills'],['מחיה','living'],['בזבוזים','spending']])D(term,fxNum(money(s[id])),escapeHtml(fieldName('budget',id)));D('הוצאות שנתיות',fxNum(money(annual)));};
    if(slot==='hero'){
      L(fxEq(left>=0?'יתרה פנויה':'גירעון',FX.v('הכנסה')+MINUS+FX.v('הוצאות')+MINUS+FX.v('חיסכון')),expenseLine());
      D('הכנסה',fxNum(money(s.income)));D('הוצאות',fxNum(money(expenses)));D('חיסכון',fxNum(money(s.savings)),'הפרשה חודשית');
      spec.note='תוצאה שלילית פירושה שההוצאות והחיסכון המתוכנן גבוהים מההכנסה.';
    }else if(slot==='stat:0'){L(expenseLine());expenseLegend();spec.note='ההוצאות השנתיות (מההגדרות המתקדמות) מתחלקות שווה בין 12 החודשים.';}
    else if(slot==='stat:1'){L(fxEq('חיסכון שנתי',FX.v('הפרשה חודשית')+X+FX.n('12')));D('הפרשה חודשית',fxNum(money(s.savings)));}
    else if(slot==='stat:2'){L(fxEq('חלק הדיור',ratioPct(FX.v('דיור'),FX.v('הכנסה'))));D('דיור',fxNum(money(s.housing)));D('הכנסה',fxNum(money(s.income)));}
    else if(slot==='stat:3'){L(fxEq('שיעור החיסכון',ratioPct(FX.v('חיסכון'),FX.v('הכנסה'))));D('חיסכון',fxNum(money(s.savings)));D('הכנסה',fxNum(money(s.income)));}
    else if(slot==='secondary'){L(fxEq(left<0?'גירעון שנתי':'עודף שנתי',FX.v('יתרה חודשית')+X+FX.n('12')));D('יתרה חודשית',fxNum(money(left)));spec.note='בהנחה שהתקציב החודשי נשאר קבוע לאורך השנה.';}
    else if(slot==='meter'){
      L(fxEq('ניצול הכנסה',ratioPct(FX.v('הוצאות')+PLUS+FX.v('חיסכון'),FX.v('הכנסה'))));
      D('הוצאות',fxNum(money(expenses)));D('חיסכון',fxNum(money(s.savings)));D('הכנסה',fxNum(money(s.income)));
      spec.note='מעל 100% פירושו גירעון.';
    }
    return spec;
  }

  var formulaPop=document.createElement('div');
  formulaPop.className='formula-pop';formulaPop.id='formulaPop';formulaPop.setAttribute('role','tooltip');formulaPop.hidden=true;
  document.body.appendChild(formulaPop);
  var formulaAnchor=null,formulaKey='',formulaPinned=false,formulaHideTimer=0;
  function formulaTitle(btn){
    const key=btn.dataset.formula;
    if(key==='hero')return q('heroLabel').textContent;
    if(key==='secondary')return q('heroSecondaryLabel').textContent;
    if(key==='baseline')return 'הפרש מתרחיש הבסיס';
    if(key==='meter')return meterLabel.textContent;
    return btn.closest('.stat')?.querySelector('.stat-label-text')?.textContent||'';
  }
  function fillFormulaPop(btn){
    const key=btn.dataset.formula||'';
    // Investment figures bring their own spec (98-investments.js); the typesetting helpers are shared.
    const ext=key.startsWith('inv:')&&typeof InvestFormula==='function'?InvestFormula(key.slice(4),{FX,fxEq,fxNum}):null;
    const spec=ext||formulaSpec(key);
    const accent=getComputedStyle(q('financeApp')).getPropertyValue('--accent').trim();
    if(accent)formulaPop.style.setProperty('--fp-accent',accent);
    formulaPop.innerHTML=`<div class="fp-kicker">איך זה מחושב</div><div class="fp-title">${escapeHtml(ext?ext.title:formulaTitle(btn))}</div>`+
      `<div class="fp-eq">${spec.lines.join('')}</div>`+
      (spec.legend.length?`<div class="fp-where">כאשר, בנתונים הנוכחיים:</div><dl class="fp-legend">${spec.legend.map(([t,v,h])=>`<dt>${t}${h&&h!==t?` <small>${h}</small>`:''}</dt><dd>${v}</dd>`).join('')}</dl>`:'')+
      (spec.note?`<p class="fp-note">${spec.note}</p>`:'');
  }
  // A long formula may break only before + or −, so an operator never hangs at the end of a line.
  function groupTerms(){
    formulaPop.querySelectorAll('.fx-rhs').forEach(rhs=>{
      let term=null;
      for(const node of [...rhs.children]){
        if(!term||(node.classList.contains('fx-o')&&/^[+−]$/.test(node.textContent))){term=document.createElement('span');term.className='fx-term';rhs.appendChild(term);}
        term.appendChild(node);
      }
    });
  }
  // The card grows with its formula; where the screen is narrower, the text shrinks a little, then terms wrap.
  function fitFormula(){
    const eq=formulaPop.querySelector('.fp-eq');if(!eq)return;
    const fits=()=>eq.scrollWidth<=eq.clientWidth+1;
    eq.classList.remove('is-wrap');eq.style.fontSize='';
    if(fits())return;
    eq.style.fontSize='14px';if(fits())return;
    eq.classList.add('is-wrap');eq.style.fontSize='15px';
    for(let size=14;!fits()&&size>=11;size--)eq.style.fontSize=size+'px';
  }
  function placeFormulaPop(){
    if(!formulaAnchor||!formulaAnchor.isConnected)return;
    const r=formulaAnchor.getBoundingClientRect(),w=formulaPop.offsetWidth,h=formulaPop.offsetHeight,gap=9,pad=10;
    const below=r.bottom+gap+h<=innerHeight-pad||r.top-gap-h<pad;
    const top=below?r.bottom+gap:r.top-gap-h;
    const left=Math.min(Math.max(pad,r.left+r.width/2-w*0.78),innerWidth-w-pad);
    formulaPop.classList.toggle('is-above',!below);
    formulaPop.style.transform='';
    formulaPop.style.left=Math.round(left)+'px';
    formulaPop.style.top=Math.round(Math.max(pad,Math.min(top,innerHeight-h-pad)))+'px';
  }
  function openFormula(btn,pinned=false){
    clearTimeout(formulaHideTimer);
    if(formulaAnchor&&formulaAnchor!==btn){formulaAnchor.classList.remove('is-active');formulaAnchor.setAttribute('aria-expanded','false');formulaAnchor.removeAttribute('aria-describedby');}
    formulaAnchor=btn;formulaKey=btn.dataset.formula;formulaPinned=pinned;
    try{fillFormulaPop(btn);groupTerms();}catch(err){formulaPop.innerHTML='<div class="fp-title">לא ניתן להציג את הנוסחה כרגע</div>';}
    btn.classList.add('is-active');btn.setAttribute('aria-expanded','true');btn.setAttribute('aria-describedby','formulaPop');
    formulaPop.classList.toggle('is-pinned',pinned);
    const wasHidden=formulaPop.hidden;
    formulaPop.hidden=false;fitFormula();placeFormulaPop();
    if(wasHidden){formulaPop.classList.remove('is-open');void formulaPop.offsetWidth;}
    formulaPop.classList.add('is-open');
  }
  function closeFormula(){
    clearTimeout(formulaHideTimer);
    if(formulaAnchor){formulaAnchor.classList.remove('is-active');formulaAnchor.setAttribute('aria-expanded','false');formulaAnchor.removeAttribute('aria-describedby');}
    formulaAnchor=null;formulaKey='';formulaPinned=false;
    formulaPop.classList.remove('is-open','is-pinned');formulaPop.hidden=true;
  }
  // v104: switching area hides the "?" a card points at (98-area-shell sends anav:invest-view on every switch).
  window.addEventListener('anav:invest-view',()=>{if(formulaAnchor&&!formulaAnchor.getClientRects().length)closeFormula();});
  // Results re-render on every slider move; keep an open card attached and current.
  function refreshFormulaPop(){
    if(typeof formulaPop==='undefined'||formulaPop.hidden||!formulaKey)return;
    const btn=document.querySelector(`.formula-help[data-formula="${formulaKey}"]`);
    if(!btn){closeFormula();return;}
    openFormula(btn,formulaPinned);
  }
  document.addEventListener('pointerover',e=>{
    const btn=e.target.closest?.('.formula-help');
    if(btn&&e.pointerType!=='touch'&&!(formulaPinned&&formulaAnchor===btn))openFormula(btn,formulaPinned&&formulaAnchor===btn);
  });
  document.addEventListener('pointerout',e=>{
    const btn=e.target.closest?.('.formula-help');
    if(btn&&!formulaPinned&&!btn.contains(e.relatedTarget))formulaHideTimer=setTimeout(closeFormula,90);
  });
  document.addEventListener('focusin',e=>{const btn=e.target.closest?.('.formula-help');if(btn&&formulaAnchor!==btn)openFormula(btn,false);});
  document.addEventListener('focusout',e=>{if(e.target.closest?.('.formula-help')&&!formulaPinned)formulaHideTimer=setTimeout(closeFormula,90);});
  // Capture phase: the "?" inside a stat card must not also open the card's detail dialog.
  function toggleFormula(btn){if(formulaPinned&&formulaAnchor===btn)closeFormula();else openFormula(btn,true);}
  document.addEventListener('click',e=>{
    const btn=e.target.closest?.('.formula-help');
    if(!btn)return;
    e.preventDefault();e.stopPropagation();
    toggleFormula(btn);
  },true);
  document.addEventListener('keydown',e=>{
    const btn=e.target.closest?.('.formula-help');
    if(!btn||(e.key!=='Enter'&&e.key!==' '))return;
    e.preventDefault();e.stopPropagation();
    toggleFormula(btn);
  },true);
  document.addEventListener('pointerdown',e=>{if(formulaPinned&&!e.target.closest?.('.formula-help,.formula-pop'))closeFormula();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!formulaPop.hidden){const a=formulaAnchor;closeFormula();a?.focus?.({preventScroll:true});}});
  window.addEventListener('resize',()=>{if(!formulaPop.hidden){fitFormula();placeFormulaPop();}});
  window.addEventListener('scroll',()=>{if(!formulaPop.hidden){if(formulaPinned)placeFormulaPop();else closeFormula();}},{capture:true,passive:true});
