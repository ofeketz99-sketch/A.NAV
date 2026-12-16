  // v104: the position calculator and the investments area. Both directions go through InvestAPI and a click:
  // "גודל תיק מההשקעות" reads the account value and the dollar rate; "נכנסתי · לרשום בלוג" opens the buy form,
  // filled with the market, quantity, price, fee, note and a trade plan (stop, target). Nothing is saved until the form is.
  // v136: the symbol goes with them when one is set; a filled account size and rate are marked as the site's (auto).
  function positionActionsHtml(){
    return '<span class="transfer-prefix">השקעות:</span>'+
      '<button type="button" class="transfer-button pos-log-button" data-pos-act="log" title="פותח טופס קנייה בלוג ההשקעות, ממולא מהמחשבון. נשמר רק אחרי שמירה בטופס">נכנסתי · לרשום בלוג</button>'+
      '<button type="button" class="transfer-button" data-pos-act="fill" title="שווי התיק ושער הדולר מאזור ההשקעות">גודל תיק מההשקעות</button>';
  }
  function fillPositionFromPortfolio(){
    const c=InvestAPI?.calc;
    if(!c){alert('אזור ההשקעות עוד לא נטען.');return;}
    const field=id=>configs.position.fields.find(f=>f[0]===id),s=states.position,done=[];
    if(Number.isFinite(c.totalIls)&&c.totalIls>0){
      const [, ,min,max]=field('account');
      s.account=clamp(Math.round(c.totalIls/100),min,max);(s.auto||(s.auto={})).account=s.account;done.push('גודל תיק '+money(s.account));
    }
    if(Number.isFinite(c.usdIls)&&c.usdIls>0){
      const [, ,min,max]=field('fx');
      s.fx=clamp(Number(c.usdIls.toFixed(4)),min,max);(s.auto||(s.auto={})).fx=s.fx;done.push('שער '+positionPrice(s.fx,'₪'));
    }
    if(!done.length){
      alert(c.missingPrices?.length?'אין עדיין שווי לתיק: חסרים מחירים ל־'+c.missingPrices.join(', ')+'. אפשר לעדכן מחירים בפילוח התיק.':'אין עדיין שווי לתיק באזור ההשקעות.');
      return;
    }
    activate('position');
    const gap=c.totalIls>0?'':' · שווי התיק חסר'+(c.missingPrices?.length?' (אין מחיר ל־'+c.missingPrices.join(', ')+')':'');
    q('saveStatus').textContent='מההשקעות: '+done.join(' · ')+gap+' · ניתן לבטל';
  }
  function logPosition(){
    if(!InvestAPI?.openTx){alert('אזור ההשקעות עוד לא נטען.');return;}
    const s=states.position,p=positionPlan(s);
    if(!(p.qty>0)){alert('אין כמות לקנייה בנתונים האלה, ולכן אין מה לרשום.');return;}
    const P=v=>positionPrice(v,p.sign),r=v=>Number(v.toFixed(v>=1?4:8));
    const note='מחשבון כניסה: סיכון '+positionPct(p.riskPct)+' ('+money(p.budget)+') · סטופ '+P(p.stop)+' (−'+positionPct(p.stopPct)+') · יעד '+P(p.target)+' ('+positionR(p.rr)+')';
    window.dispatchEvent(new CustomEvent('anav:go',{detail:{area:'invest',view:'log'}}));
    InvestAPI.openTx('buy',null,{...(s.symbol?{symbol:s.symbol}:{}),market:p.market,qty:String(p.qty),price:String(r(p.entry)),fee:s.fee,note,
      tradePlan:{stop:r(p.stop),target:r(p.target)},fromCalc:true});
  }
  q('transferActions').addEventListener('click',event=>{
    const button=event.target.closest('[data-pos-act]');
    if(!button||active!=='position')return;
    if(button.dataset.posAct==='fill')fillPositionFromPortfolio();
    else logPosition();
  });

