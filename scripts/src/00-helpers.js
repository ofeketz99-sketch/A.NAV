
(function(){
  'use strict';
  const app=document.getElementById('financeApp');
  const q=id=>document.getElementById(id);
  const num=new Intl.NumberFormat('he-IL',{maximumFractionDigits:0});
  // Text shown inside number inputs: at most two decimals, so values like 30.4166666 stay readable.
  const inputText=v=>{const n=Number(v);return Number.isFinite(n)?String(Number(n.toFixed(2))):String(v);};
  const moneyIls=n=>(n<0?'−':'')+'₪'+num.format(Math.round(Math.abs(Number.isFinite(n)?n:0)));
  // Display preference only. All saved values, inputs and financial calculations remain in their original units.
  // v150 · Chosen per place (decision 3 of docs/ui-audit.md): every calculator has its own ₪ / $ switch, the investments
  // one more (dollars unless chosen otherwise), and the budget and home are in shekels only. anav.settings.v1
  // {cur:{mortgage:'USD',invest:'ILS',...}}; the one 'currency' of v147–v149 is read no more. A place is a calculator's
  // key, 'invest', or 'ils' (always shekels). Without one it is the place on screen: the investments when their area is
  // open, the open calculator in the calculators, and shekels anywhere else. A module that draws one place's numbers
  // while another is on screen says so with within(place, draw).
  const CurrencyView={
    _place:null,
    place(){
      if(this._place)return this._place;
      const area=typeof document!=='undefined'?document.getElementById('financeApp')?.dataset.area:'';
      if(area==='invest')return 'invest';
      return (area==='calc'||!area)&&typeof active==='string'?active:'ils';
    },
    choice(place){
      const own=place==='invest'?'USD':'ILS';if(place==='ils')return 'ILS';
      try{const c=JSON.parse(localStorage.getItem('anav.settings.v1')||'{}').cur,v=c&&typeof c==='object'?c[place]:null;return v==='USD'||v==='ILS'?v:own;}catch(_){return own;}
    },
    // 'USD' only where dollars were chosen and there is a rate to show them with
    mode(place){const p=place||this.place();return this.choice(p)==='USD'&&this.rate(p)?'USD':'ILS';},
    within(place,draw){const was=this._place;this._place=place;try{return draw();}finally{this._place=was;}},
    // the second currency beside a sum (≈ …) only where both belong: the position calculator and the investments
    dual(place){const p=place||this.place();return p==='position'||p==='invest';},
    // v152 (B5): a place may have a rate of its own: the investments convert at the rate their sums were made with
    // (98-investments.js sets it), so a dollar sum is never turned to shekels at one rate and back at another. Anywhere
    // else, the "שער דולר" field of the position calculator.
    _rates:{},
    rate(place){
      const own=Number(this._rates[place||this.place()]);if(Number.isFinite(own)&&own>0)return own;
      const n=Number(states?.position?.fx);return Number.isFinite(n)&&n>0?n:null;
    },
    money(ils,decimals=null){
      if(this.mode()!=='USD')return decimals===2?(ils<0?'−':'')+'₪'+new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(ils)):moneyIls(ils);
      const rate=this.rate();if(!rate)return moneyIls(ils);
      const v=(Number.isFinite(ils)?ils:0)/rate,abs=Math.abs(v);
      const d=decimals===2?2:abs>0&&abs<100?2:0;
      return (v<0?'−':'')+'$'+new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}).format(abs);
    },
    other(ils){const rate=this.rate();if(!rate||!this.dual())return '';
      return '≈ '+(this.mode()==='USD'?moneyIls(ils):(ils<0?'−':'')+'$'+new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(Math.round(Math.abs(ils/rate))));
    }
  };
  const money=n=>CurrencyView.money(n);
  // v154 (B8): the dates under a time axis: the first, the last, and the one nearest the middle of the time between
  // them, each with its anchor. The middle one was the middle row, which sits beside an end when the rows bunch up (many
  // trades in one month), and its label ran into the end's. A label that would come within gap px of another is left out.
  // v156 (C3): round values for a value axis, at equal steps of 1, 2, 2.5 or 5 × 10ⁿ, about `count` of them. Returns the
  // widened range (lo, hi on a step) and the ticks inside it. The charts' values were thirds of the range (₪12,347).
  // k: what one stored unit is on the screen (agorot shown as dollars: 1/(100·rate)); the steps are round there, and at
  // least `min` of it (a whole ₪ or $), and come back in stored units.
  const niceTicks=(lo,hi,count=4,{k=1,min=0}={})=>{
    if(!Number.isFinite(lo)||!Number.isFinite(hi))return {lo:0,hi:1,step:1,ticks:[0,1]};
    if(hi<lo)[lo,hi]=[hi,lo];lo*=k;hi*=k;if(hi===lo){const d=Math.abs(hi)*.1||Math.max(1,min);lo-=d;hi+=d;}
    const raw=(hi-lo)/Math.max(1,count),mag=10**Math.floor(Math.log10(raw)),f=raw/mag;
    const step=Math.max(min,(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*mag),a=Math.floor(lo/step+1e-9)*step,b=Math.ceil(hi/step-1e-9)*step,ticks=[];
    for(let v=a,i=0;v<=b+step*1e-6&&i<50;v=a+step*++i)ticks.push(Math.abs(v)<step*1e-9?0:+(v/k).toPrecision(12));
    return {lo:a/k,hi:b/k,step:step/k,ticks};
  };
  // the k of niceTicks for money stored in agorot or cents, as the place on the screen shows it
  const moneyScale=unit=>unit==='USD'?.01:unit==='ILS'?(CurrencyView.mode()==='USD'&&CurrencyView.rate()?.01/CurrencyView.rate():.01):1;
  const axisDates=(rows,x,gap=64)=>{
    if(!rows.length)return [];
    const a=rows[0],z=rows[rows.length-1],xa=x(a),xz=x(z);
    if(rows.length===1||Math.abs(xz-xa)<gap)return [{r:z,a:'end'}];
    let m=null,best=Infinity;for(const r of rows){const d=Math.abs(x(r)-(xa+xz)/2);if(d<best){best=d;m=r;}}
    return Math.abs(x(m)-xa)>=gap&&Math.abs(xz-x(m))>=gap?[{r:a,a:'start'},{r:m,a:'middle'},{r:z,a:'end'}]:[{r:a,a:'start'},{r:z,a:'end'}];
  };
  const compactMoney=n=>{
    const val=Math.abs(Number.isFinite(n)?n:0),sign=n<0?'−':'';
    if(val>=1e9)return sign+(val/1e9).toFixed(val>=10e9?0:1).replace(/\.0$/,'')+'B';
    if(val>=1e6)return sign+(val/1e6).toFixed(val>=10e6?0:1).replace(/\.0$/,'')+'M';
    if(val>=1e3)return sign+(val/1e3).toFixed(val>=10e3?0:1).replace(/\.0$/,'')+'K';
    return sign+String(Math.round(val));
  };
  const count=n=>num.format(Math.round(n));
  const pct=n=>(Number.isFinite(n)?n:0).toFixed(1)+'%';
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const escapeHtml=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // A compact 1/2/5 scale, adapted to the number currently shown.
  // Examples: 700 -> 50; 7.5% -> 0.5; 500,000 -> 50,000.
  function adaptiveArrowStep(value,unit,zeroStep=1){
    const magnitude=Math.abs(Number(value));
    const whole=unit==='שנים'||unit==='חודשים';
    const floor=whole?1:0.01;
    if(!Number.isFinite(magnitude)||magnitude===0)return Math.max(floor,Number(zeroStep)||floor);
    const scale=Math.pow(10,Math.floor(Math.log10(magnitude)));
    const digit=magnitude/scale;
    let step=(digit>=5?0.5:digit>=2?0.2:0.1)*scale;
    step=whole?Math.max(1,Math.round(step)):Math.max(floor,step);
    return Number(step.toPrecision(12));
  }
  function adaptiveArrowValue(value,direction,unit,min,max,zeroStep=1){
    const current=Number.isFinite(Number(value))?Number(value):0;
    const increment=adaptiveArrowStep(current,unit,zeroStep);
    return clamp(Number((current+(direction>0?1:-1)*increment).toFixed(10)),min,max);
  }
  const fields=(...xs)=>xs;

