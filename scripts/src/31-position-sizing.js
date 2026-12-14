  // v104: position entry. How many units to buy so that a stop-out costs a chosen share of the account.
  // Pure (no DOM). The account and every result in ₪; prices and the fee in the instrument's currency,
  // converted with the dollar rate (1 for shekel markets). positionMarkets is in 05-config (storage reads it first).
  function positionPlan(s){
    const market=Object.hasOwn(positionMarkets,s?.market)?s.market:'US',m=positionMarkets[market];
    const n=(v,lo,hi)=>Math.min(hi,Math.max(lo,Number.isFinite(Number(v))?Number(v):0));
    const fx=m.cur==='USD'?(Number(s.fx)>0?Number(s.fx):1):1;
    const account=n(s.account,0,1e12),riskPct=n(s.risk,0,100),entry=n(s.entry,0,1e12);
    const stopPct=n(s.stop,0,99.99),capPct=n(s.maxPos,0,100),fee=n(s.fee,0,1e9);
    // v121: the target can be set as R (as before), as a gain in % or as a price (TP); R is found from it, the rest is as before.
    const rr=n(s.target==='pct'?(stopPct>0?n(s.tpPct,0,1e6)/stopPct:0)
      :s.target==='price'?(stopPct>0&&entry>0?(n(s.tpPrice,0,1e12)/entry-1)*100/stopPct:0):s.rr,0,1000);
    const stop=entry*(1-stopPct/100),perUnit=entry-stop;
    const budget=account*riskPct/100;   // ₪ the user agrees to lose at the stop
    const fees=2*fee*fx;                // buy and sell, ₪
    const capValue=account*capPct/100;
    const byRisk=perUnit>0?Math.max(0,(budget-fees)/(perUnit*fx)):0;
    const byCap=entry>0?capValue/(entry*fx):0;
    const raw=Math.min(byRisk,byCap);
    // Rounded down, so the loss at the stop never passes the chosen risk. Crypto keeps six decimals;
    // v105: stocks keep four when the broker sells fractional shares (the user ticks it), else whole units.
    const fractional=s?.fractional===true,dec=m.frac?6:fractional?4:0;
    const qty=positionFloor(raw,dec);
    const limit=entry<=0||perUnit<=0?'input':budget<=fees?'fees':byCap<byRisk?'cap':'risk';
    const value=qty*entry,valueIls=value*fx;
    const loss=qty>0?qty*perUnit*fx+fees:0;
    const target=entry+rr*perUnit;
    const gain=qty>0?qty*rr*perUnit*fx-fees:0;
    return {market,cur:m.cur,sign:m.sign,frac:dec>0,dec,fractional,fx,account,riskPct,entry,stopPct,stop,perUnit,rr,capPct,capValue,fee,fees,budget,
      byRisk,byCap,qty,limit,value,valueIls,loss,gain,target,
      targetPct:entry>0?100*(target-entry)/entry:0,
      lossPct:account>0?100*loss/account:0,
      share:account>0?100*valueIls/account:0,
      ratio:loss>0?gain/loss:0,
      breakeven:qty>0?entry+fees/(qty*fx):entry,
      unused:Math.max(0,budget-loss)};
  }
  // v125: the hero dial of the position calculator. The ring is magnified: half a circle on each side of 12 o'clock
  // is `half` percent of the account, red counter-clockwise for the loss at the stop, green clockwise for the gain at
  // the target. Inside, at true scale (the whole circle = the account), the wedge of the position: its value now
  // (share), the part the stop takes off its end (lossShare) and what the target adds after it (gainShare).
  function positionDial(p){
    const lossPct=Math.max(0,p.lossPct||0),gainPct=p.account>0?100*Math.max(0,p.gain||0)/p.account:0;
    const need=Math.max(lossPct,gainPct)*1.15;
    const half=[1,2,3,5,7.5,10,15,20,30,50,100].find(n=>n>=need)||100;
    const share=Math.min(100,Math.max(0,p.share||0));
    const lossShare=Math.min(share,lossPct),gainShare=Math.min(100-share,gainPct);
    return {lossPct,gainPct,half,share,lossShare,gainShare};
  }
  // v106: rules of thumb, [from, to, tone, label]. Drawn under the sliders (40-input-controls) and used by the
  // metrics view of the results. Common guidance for trading a single position, not advice.
  const sliderBands={position:{
    risk:[[0,1,'good','שמרני'],[1,2,'ok','מקובל'],[2,Infinity,'warn','אגרסיבי']],
    rr:[[0,1.5,'warn','חלש'],[1.5,2,'ok','סביר'],[2,Infinity,'good','טוב']],
    maxPos:[[0,20,'good','מפוזר'],[20,35,'ok','מרוכז'],[35,Infinity,'warn','ריכוז גבוה']]
  }};
  const positionRules={
    streak:[[0,10,'good','נסבל'],[10,20,'ok','כואב'],[20,Infinity,'warn','כבד']]
  };
  function bandOf(bands,v){
    if(!Array.isArray(bands)||!Number.isFinite(v))return null;
    return bands.find(([from,to])=>v>=from&&v<to)||bands[bands.length-1];
  }
  // v106: the plan measured against those rules. Pure numbers and tones; the text is written in 65-calculator-results.
  function positionGuides(p){
    const has=p.qty>0,B=sliderBands.position,tone=(bands,v)=>bandOf(bands,v)?.[2]||'ok';
    const risk=has?p.lossPct:p.riskPct;
    const winNeeded=has&&p.ratio>0?100/(1+p.ratio):null;    // the share of trades that must win to break even
    const streak=100*(1-Math.pow(1-Math.min(100,risk)/100,10)); // the account after ten stop-outs in a row
    return {
      risk:{value:risk,tone:tone(B.risk,risk),band:bandOf(B.risk,risk)},
      ratio:{value:has?p.ratio:null,tone:has?tone(B.rr,p.ratio):'ok',band:has?bandOf(B.rr,p.ratio):null},
      winNeeded:{value:winNeeded,tone:winNeeded===null?'ok':winNeeded<=100/3+1e-9?'good':winNeeded<=40+1e-9?'ok':'warn'},
      streak:{value:streak,tone:tone(positionRules.streak,streak),band:bandOf(positionRules.streak,streak)},
      share:{value:has?p.share:0,tone:tone(B.maxPos,has?p.share:0),band:bandOf(B.maxPos,has?p.share:0)}
    };
  }
  // Down to a number of decimals (0: whole units); a hair of tolerance so 57.0000000001 floating errors stay 57.
  function positionFloor(v,dec){const k=10**(dec||0);return v>0?Math.floor(v*k+1e-6)/k:0;}
  // A price with as many decimals as it needs: 2 from 1 up, 4 under 1, 8 under 0.01.
  function positionPrice(v,sign){
    const x=Number.isFinite(v)?v:0,a=Math.abs(x),d=a>=1||a===0?2:a>=.01?4:8;
    return (x<0?'−':'')+(sign||'')+a.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:d});
  }
  // Units: whole numbers, or up to six decimals for crypto.
  function positionUnits(v,suffix=' יח׳'){
    const x=Number.isFinite(v)?v:0;
    return (x<0?'−':'')+Math.abs(x).toLocaleString('en-US',{maximumFractionDigits:6})+suffix;
  }
  // Percent with up to two decimals: 0.25% stays 0.25%.
  function positionPct(v){return (Number.isFinite(v)?Number(v.toFixed(2)):0).toLocaleString('en-US',{maximumFractionDigits:2})+'%';}
  function positionR(v){return (Number.isFinite(v)?Number(v.toFixed(2)):0)+'R';}

