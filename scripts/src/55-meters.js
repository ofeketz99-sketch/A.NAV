  // Animated, semantic ring indicator: financing / goal / gains / interest / budget utilization.
  const meterCircumference=2*Math.PI*31;
  const meterCircumferenceSecondary=2*Math.PI*39;
  const meterCircumferenceTertiary=2*Math.PI*47;
  const meterProgress=q('meterProgress'),meterProgressSecondary=q('meterProgressSecondary'),meterProgressTertiary=q('meterProgressTertiary'),meterTrackSecondary=q('meterTrackSecondary'),meterTrackTertiary=q('meterTrackTertiary'),meterNumber=q('meterNumber'),meterLabel=q('meterLabel'),meter=q('heroMeter');
  // v125: the position calculator draws its own dial (positionDial) in a group of the same SVG; the other rings hide.
  const svgNS='http://www.w3.org/2000/svg',meterPosition=document.createElementNS(svgNS,'g');
  meterPosition.setAttribute('class','meter-position');meterPosition.id='meterPosition';
  meter.querySelector('.meter-svg')?.appendChild(meterPosition);
  function drawPositionDial(p){
    const d=positionDial(p),cx=60,cy=60,top=-Math.PI/2,full=2*Math.PI,k=Math.PI/d.half;
    const pt=(r,a)=>(cx+r*Math.cos(a)).toFixed(2)+' '+(cy+r*Math.sin(a)).toFixed(2);
    const arc=(r,a0,a1,cls)=>a1-a0<1e-3?'':'<path class="'+cls+'" d="M'+pt(r,a0)+'A'+r+' '+r+' 0 '+(a1-a0>Math.PI?1:0)+' 1 '+pt(r,a1)+'"/>';
    const wedge=(r,a0,a1,cls)=>a1-a0<1e-3?'':a1-a0>=full-1e-4?'<circle class="'+cls+'" cx="'+cx+'" cy="'+cy+'" r="'+r+'"/>'
      :'<path class="'+cls+'" d="M'+cx+' '+cy+'L'+pt(r,a0)+'A'+r+' '+r+' 0 '+(a1-a0>Math.PI?1:0)+' 1 '+pt(r,a1)+'Z"/>';
    const line=(r0,r1,a,cls)=>'<path class="'+cls+'" d="M'+pt(r0,a)+'L'+pt(r1,a)+'"/>';
    // A slice the size of a hair still shows: at least 1.2% of the circle.
    const at=v=>top+full*v/100,min=v=>v>0?Math.max(v,1.2):0;
    const end=at(d.share),lossStart=at(Math.max(0,d.share-min(d.lossShare))),gainEnd=at(Math.min(100,d.share+min(d.gainShare)));
    meterPosition.innerHTML=
      '<circle class="mp-face" cx="'+cx+'" cy="'+cy+'" r="38"/>'+
      wedge(38,top,lossStart,'mp-wedge')+wedge(38,lossStart,end,'mp-wedge-loss')+wedge(38,end,gainEnd,'mp-wedge-gain')+
      (d.share>0?line(0,38,end,'mp-edge'):'')+line(0,38,top,'mp-zero')+
      '<circle class="mp-track" cx="'+cx+'" cy="'+cy+'" r="48"/>'+
      arc(48,top-Math.min(Math.PI,d.lossPct*k),top,'mp-loss')+arc(48,top,top+Math.min(Math.PI,d.gainPct*k),'mp-gain')+
      line(40,56,top,'mp-tick');
    return d;
  }
  let meterValue=0,meterTarget=0,meterFrame=0,meterFrameStart=0;
  function meterMetric(){
    const s=states[active];
    if(active==='mortgage'){
      const rate=s.price>0?100*Math.max(0,s.price-s.equity)/s.price:0;
      return {value:rate,label:'שיעור מימון',detail:'אחוז ממחיר הנכס שממומן באמצעות משכנתא'};
    }
    if(active==='savings'){
      const r=futureValue(s,s.rate,0,contributions.savings||[],s.goal);
      const rate=s.goal>0?r.value/s.goal*100:0;
      return {value:rate,label:'מהיעד',detail:'אחוז מהיעד שהגדרת שהסימולציה צפויה להשיג'};
    }
    if(active==='index'){
      const r=futureValue(s,s.rate,s.fees,contributions.index||[]);
      const basis=Math.max(r.contributed,r.inflationBasis||r.contributed);
      const tax=advanced.index.taxEnabled?Math.max(0,r.value-basis)*advanced.index.taxRate/100:0;
      const netGain=r.value-r.contributed-tax;
      const cumulativeReturn=r.contributed>0?100*netGain/r.contributed:0;
      return {value:cumulativeReturn,label:'תשואה נטו',detail:advanced.index.taxEnabled?'תשואה מצטברת ביחס לכלל ההפקדות, אחרי דמי ניהול ואומדן מס. לא תשואה שנתית.':'תשואה מצטברת ביחס לכלל ההפקדות, אחרי דמי ניהול ולפני מס. לא תשואה שנתית.'};
    }
    if(active==='loan'){
      const r=schedule(s.principal,s.rate,loanTermYears(s),s.extra);
      const total=s.principal+r.interest;
      return {value:total>0?100*r.interest/total:0,label:'חלק הריבית',detail:'אחוז הריבית מסך התשלומים לאורך חיי ההלוואה'};
    }
    if(active==='position'){
      const p=positionPlan(s);
      const d=drawPositionDial(p);
      return {value:p.lossPct,label:'מהתיק בסיכון',detail:'ההפסד בסטופ, כולל עמלות, כאחוז מהתיק. בטבעת, בהגדלה של עד '+d.half+'% לכל צד: אדום נגד כיוון השעון הוא ההפסד בסטופ, ירוק עם כיוון השעון הוא הרווח ביעד ('+pct(d.gainPct)+' מהתיק). בפנים, בקנה מידה אמיתי: פרוסת העסקה ('+pct(d.share)+' מהתיק), הקצה האדום שהסטופ מוריד ממנה והתוספת הירוקה שהיעד מוסיף לה.'};
    }
    const annual=(advanced.budget.annualItems||[]).reduce((sum,item)=>sum+(Number(item.amount)||0),0)/12;
    const out=s.housing+s.bills+s.living+s.spending+s.savings+annual;
    return {value:s.income>0?100*out/s.income:(out>0?100:0),label:'ניצול הכנסה',detail:'אחוז ההכנסה המיועד להוצאות ולחיסכון; מעל 100% משמעו גירעון'};
  }
  // v125: one decimal for the position, whose risk is usually 0.5–3% of the account.
  const meterText=v=>active==='position'&&Math.abs(v)<10?(Math.round(v*10)/10).toFixed(1)+'%':Math.round(v)+'%';
  function setMeterRings(totalValue){
    const showMulti=active==='index';
    const first=clamp(totalValue,0,100);
    const second=clamp(totalValue-100,0,100);
    const third=clamp(totalValue-200,0,100);
    const ringCount=showMulti?(totalValue>200?3:(totalValue>100?2:1)):1;
    meter.dataset.rings=String(ringCount);
    meterProgress.style.strokeDashoffset=String(meterCircumference*(1-first/100));
    meterProgress.style.opacity=first>0?'1':'0';
    meterProgressSecondary.style.strokeDashoffset=String(meterCircumferenceSecondary*(1-second/100));
    meterProgressSecondary.style.opacity=showMulti&&totalValue>100&&second>0?'1':'0';
    meterTrackSecondary.style.opacity=showMulti&&totalValue>100?'.82':'0';
    meterProgressTertiary.style.strokeDashoffset=String(meterCircumferenceTertiary*(1-third/100));
    meterProgressTertiary.style.opacity=showMulti&&totalValue>200&&third>0?'1':'0';
    meterTrackTertiary.style.opacity=showMulti&&totalValue>200?'.78':'0';
  }
  // Size the percentage to the usable width inside the INNER ring (r=31/120).
  // This prevents 101%, 153%, 220% and longer values from striking the ring.
  function fitMeterNumber(fromValue,toValue){
    const currentText=meterNumber.textContent;
    meterNumber.style.fontSize='';
    const baseSize=parseFloat(getComputedStyle(meterNumber).fontSize)||23;
    const aperture=meter.getBoundingClientRect().width*0.39;
    let widest=0;
    for(const value of [fromValue,toValue]){
      meterNumber.textContent=meterText(value);
      widest=Math.max(widest,meterNumber.getBoundingClientRect().width);
    }
    meterNumber.textContent=currentText;
    const fitted=widest>0?Math.min(baseSize,baseSize*aperture/widest):baseSize;
    meterNumber.style.fontSize=Math.max(10,Math.floor(fitted*10)/10)+'px';
  }
  window.addEventListener('resize',()=>fitMeterNumber(meterValue,meterTarget));
  if(document.fonts?.ready)document.fonts.ready.then(()=>fitMeterNumber(meterValue,meterTarget));

  function updateMeter(){
    const m=meterMetric();
    const raw=Number.isFinite(m.value)?m.value:0;
    const target=Math.max(-999,Math.min(9999,raw));
    meterLabel.textContent=m.label;
    const multiHint=active==='index'&&raw>100?' כל טבעת מלאה מייצגת 100%.':'';
    meter.setAttribute('aria-label',m.label+': '+pct(raw)+'. '+m.detail+multiHint);
    // The detail is shown in the formula card (98-formula-help); a native title would cover it.
    meter.dataset.mode=active==='position'?'position':'';
    setMeterRings(active==='position'?0:target);
    meter.dataset.state=active==='budget'&&raw>100?'alert':active==='savings'&&raw>=100?'complete':active==='position'&&!(positionPlan(states.position).qty>0)?'alert':'normal';
    if(meterFrame)cancelAnimationFrame(meterFrame);
    const from=meterValue;
    meterTarget=target;
    fitMeterNumber(from,target);
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      meterValue=target;meterNumber.textContent=meterText(target);return;
    }
    const duration=340;
    meterFrameStart=performance.now();
    const animate=(timestamp)=>{
      const t=Math.max(0,Math.min(1,(timestamp-meterFrameStart)/duration));
      const smooth=1-Math.pow(1-t,3);
      const current=from+(meterTarget-from)*smooth;
      meterValue=current;
      meterNumber.textContent=meterText(current);
      if(t<1)meterFrame=requestAnimationFrame(animate);else meterFrame=0;
    };
    meterFrame=requestAnimationFrame(animate);
  }

