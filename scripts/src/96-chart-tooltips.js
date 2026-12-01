  // Graph tooltip: explicit event descriptions and exact amounts.
  // The card itself is ChartTip (98-chart-tip.js). It is fixed to the window, so no panel can cut it.
  let chartTipOn=false;
  const chart=q('chart');
  function showChartTip(target){const hit=target.closest?.('[data-tip]');if(!hit)return hideChartTip();
    chartTipOn=true;ChartTip.showAt(hit.getBoundingClientRect(),hit.dataset.tip);
  }
  function hideChartTip(){if(!chartTipOn)return;chartTipOn=false;ChartTip.hide();}
  chart.addEventListener('pointerover',e=>{if(e.target.closest('[data-tip]'))showChartTip(e.target);});
  chart.addEventListener('focusin',e=>showChartTip(e.target));
  chart.addEventListener('pointerout',e=>{if(e.target.closest('[data-tip]'))hideChartTip();});
  chart.addEventListener('focusout',hideChartTip);
  chart.addEventListener('click',e=>{if(e.target.closest('[data-tip]')){showChartTip(e.target);setTimeout(hideChartTip,2800);}});
  // Continuous, accurate hover along the whole SVG line, including months between milestones.
  function hoverAt(clientX,clientY){
    const svg=chart.querySelector('svg.line-chart'),m=hoverChartModel;
    if(!svg||!m)return;
    const ctm=svg.getScreenCTM();if(!ctm)return;
    const point=svg.createSVGPoint();point.x=clientX;point.y=clientY;
    const pt=point.matrixTransform(ctm.inverse());
    if(pt.x<m.x0-5||pt.x>m.x0+(m.x1-m.x0)*(m.years/m.horizon)+5||pt.y<m.y1-12||pt.y>m.y0+25){hideChartTip();svg.querySelector('.chart-cursor').style.display='none';return;}
    const index=Math.max(0,Math.min(m.values.length-1,Math.round((pt.x-m.x0)/((m.x1-m.x0)*(m.years/m.horizon))*(m.values.length-1))));
    const month=Math.round(index/(m.values.length-1||1)*m.years*12);
    const x=m.x0+(m.x1-m.x0)*(m.years/m.horizon)*index/(m.values.length-1||1);
    const value=m.values[index];
    const y=m.y0-(Math.max(0,value)/m.max)*(m.y0-m.y1);
    const cursor=svg.querySelector('.chart-cursor');cursor.style.display='';
    const guide=cursor.querySelector('line'),dot=cursor.querySelector('circle');
    guide.setAttribute('x1',x);guide.setAttribute('x2',x);guide.setAttribute('y1',m.y0);guide.setAttribute('y2',y);
    dot.setAttribute('cx',x);dot.setAttribute('cy',y);
    let detail=`${active==='loan'?'חודש '+month:'שנה '+(month/12).toFixed(1).replace(/\.0$/,'')+' · חודש '+month} · ${active==='mortgage'||active==='loan'?'יתרה':'שווי'}: ${money(value)}`;
    if(m.principal){const invested=m.principal[index]??0;detail+=` · הפקדות: ${money(invested)} · ${value-invested>=0?'רווח':'הפסד'}: ${money(Math.abs(value-invested))}`;}
    if(m.compare){const j=Math.round(month/12/(m.compareYears||1)*(m.compare.length-1));if(j>=0&&j<m.compare.length)detail+=` · תרחיש להשוואה: ${money(m.compare[j])}`;}
    if(m.risk&&active==='index'){
      const i=m.risk.months.reduce((best,value,j)=>Math.abs(value-month)<Math.abs(m.risk.months[best]-month)?j:best,0);
      detail+=' · תרחישים מדומים 10–90%: '+money(m.risk.low[i])+'–'+money(m.risk.high[i]);
    }
    const nearby=m.events.filter(e=>Math.abs(e.month-month)<=.6);
    if(nearby.length)detail+=' · '+nearby.map(e=>e.type==='monthly'?`הפקדה חודשית עודכנה ל־${money(e.amount)}`:`הפקדה חד־פעמית ${money(e.amount)}`).join(' · ');
    const pp=svg.createSVGPoint();pp.x=x;pp.y=y;const screen=pp.matrixTransform(ctm);
    chartTipOn=true;ChartTip.showAt({left:screen.x,top:screen.y,bottom:screen.y,width:0},detail);
  }
  chart.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'&&e.pointerType!=='pen')return;
    if(e.target.closest('[data-tip]'))return;
    hoverAt(e.clientX,e.clientY);
  });
  chart.addEventListener('pointerleave',()=>{hideChartTip();const cursor=chart.querySelector('.chart-cursor');if(cursor)cursor.style.display='none';});
  chart.addEventListener('click',e=>{
    if(e.target.closest('[data-tip]'))return;
    if(chart.querySelector('svg.line-chart')){hoverAt(e.clientX,e.clientY);if(e.pointerType!=='mouse')setTimeout(()=>{hideChartTip();const cursor=chart.querySelector('.chart-cursor');if(cursor)cursor.style.display='none';},2600);}
  });
