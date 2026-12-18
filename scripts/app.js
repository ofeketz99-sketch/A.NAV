
(function(){
  'use strict';
  const app=document.getElementById('financeApp');
  const q=id=>document.getElementById(id);
  const num=new Intl.NumberFormat('he-IL',{maximumFractionDigits:0});
  // Text shown inside number inputs: at most two decimals, so values like 30.4166666 stay readable.
  const inputText=v=>{const n=Number(v);return Number.isFinite(n)?String(Number(n.toFixed(2))):String(v);};
  const moneyIls=n=>(n<0?'−':'')+'₪'+num.format(Math.round(Math.abs(Number.isFinite(n)?n:0)));
  // Display preference only. All saved values, inputs and financial calculations remain in their original units.
  const CurrencyView={
    mode(){try{return JSON.parse(localStorage.getItem('anav.settings.v1')||'{}').currency==='USD'?'USD':'ILS';}catch(_){return 'ILS';}},
    rate(){const n=Number(states?.position?.fx);return Number.isFinite(n)&&n>0?n:null;},
    money(ils,decimals=null){
      if(this.mode()!=='USD')return decimals===2?(ils<0?'−':'')+'₪'+new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Math.abs(ils)):moneyIls(ils);
      const rate=this.rate();if(!rate)return moneyIls(ils);
      const v=(Number.isFinite(ils)?ils:0)/rate,abs=Math.abs(v);
      const d=decimals===2?2:abs>0&&abs<100?2:0;
      return (v<0?'−':'')+'$'+new Intl.NumberFormat('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}).format(abs);
    },
    other(ils){const rate=this.rate();if(!rate)return '';
      return '≈ '+(this.mode()==='USD'?moneyIls(ils):(ils<0?'−':'')+'$'+new Intl.NumberFormat('en-US',{maximumFractionDigits:0}).format(Math.round(Math.abs(ils/rate))));
    }
  };
  const money=n=>CurrencyView.money(n);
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

  // Default text is shortened for display only; custom labels remain untouched.
  function compactFieldLabel(value){
    const defaults={
      'הכנסה נטו של משק הבית':'הכנסה נטו',
      'שכירות / משכנתא':'דיור',
      'חשבונות והוצאות בית':'חשבונות',
      'מחיה, קניות ותחבורה':'מחיה ותחבורה',
      'הפרשה חודשית לחיסכון':'חיסכון חודשי',
      'תקופת המשכנתא':'תקופה',
      'תקופת ההחזר':'תקופה',
      'החזר נוסף בכל חודש':'החזר נוסף',
      'ריבית שנתית משוערת':'ריבית שנתית',
      'תשואה שנתית נומינלית':'תשואה שנתית',
      'מספר שנות חיסכון':'תקופה',
      'משך ההשקעה':'תקופה',
      'יעד תיק השקעות':'יעד השקעה'
    };
    return defaults[value]||value;
  }
  const helpText={
    mortgage:{price:'מחיר הנכס, לפני עלויות העסקה.',equity:'הון עצמי זמין, ללא הוצאות רכישה.',rate:'ריבית לסימולציה; בפועל תלויה במסלול הבנק.',years:'תקופה ארוכה מפחיתה החזר ומגדילה ריבית.',extra:'החזר נוסף עשוי לקצר את ההלוואה. לא כולל עמלת פירעון.'},
    savings:{rate:'תשואה שנתית משוערת עם צבירה חודשית; אינה מובטחת.',goal:'יעד נומינלי מחושב בהנחת תשואה קבועה. אפשר לנעול אותו ולפתור משתנה אחר.'},
    index:{goal:'יעד שווי נומינלי לפני מס ובלא קיזוז אינפלציה. נעילת היעד תחשב משתנה נבחר.',rate:'ממוצע שנתי משוער, לפני אינפלציה. היסטורית מדד S&P 500 הניב בערך 10% לשנה בדולרים כולל דיבידנדים לאורך עשרות שנים, אך לא ברצף ולא כהבטחה.',fees:'דמי ניהול מקטינים את הצמיחה המצטברת.',inflation:'שחיקת כוח הקנייה; משמשת לחישוב ערך בכסף של היום.'},
    loan:{months:'בחרו את מספר חודשי ההחזר. כל צעד בסליידר הוא חודש אחד.',rate:'ריבית נומינלית שנתית; חישוב חודשי לפי חלוקה ב־12.',extra:'תשלום נוסף להפחתת קרן, לפני עמלות פירעון.'},
    budget:{spending:'הוצאות נוספות.',savings:'חיסכון חודשי.'},
    position:{account:'שווי התיק בשקלים, כולל מזומן. הכפתור "גודל תיק מההשקעות" ממלא אותו מאזור ההשקעות.',risk:'כמה אחוז מהתיק מוכנים להפסיד אם הסטופ נפגע, כולל עמלת קנייה ומכירה.',entry:'המחיר ליחידה שבו נכנסים, במטבע הנייר.',stop:'כמה אחוז מתחת למחיר הכניסה נמצא הסטופ.',rr:'היעד, בכפולות של המרחק לסטופ: 2 פירושו יעד במרחק כפול מהסטופ.',tpPct:'כמה אחוז מעל מחיר הכניסה נמצא היעד. יחס הרווח לסיכון מחושב ממנו.',tpPrice:'המחיר ליחידה שבו מממשים את הרווח (TP). יחס הרווח לסיכון מחושב ממנו.',riskAmt:'כמה שקלים מוכנים להפסיד אם הסטופ נפגע, כולל עמלת קנייה ומכירה. האחוז מהתיק מחושב ממנו.',stopPrice:'המחיר ליחידה שבו יוצאים בהפסד (SL). המרחק מהכניסה מחושב ממנו.',maxPosAmt:'השווי המרבי של פוזיציה אחת בשקלים, גם כשהסטופ קרוב מאוד.',maxPos:'הגודל המרבי של פוזיציה אחת, באחוזים מהתיק, גם כשהסטופ קרוב מאוד.',fee:'עמלה לכל פעולה במטבע הנייר. נספרת פעמיים: בקנייה ובמכירה.',fx:'שקלים לדולר. משמש רק בניירות שנסחרים בדולרים.'}
  };
  const secondaryFields={mortgage:['extra'],savings:[],index:['fees','inflation'],loan:['extra'],budget:[],position:['maxPos','maxPosAmt','fee','fx']};
  // v106: sliders that are not a straight line. 'log': every step multiplies (12 thousand and 10 million both have room).
  // 'window': the slider spans a third to three times the value it had when something other than the slider last set it.
  // The number box keeps the field's whole range. sig: significant digits the slider snaps to; floor: its finest step.
  // v113: min/max, when given, are the slider's ends inside the field's range: the entry price slider runs 0.1 to 3,000,
  // and a higher price (crypto) is typed in the box, with the thumb at the end.
  const sliderScales={position:{account:{type:'log',sig:2,floor:1000},risk:{type:'log',sig:2,floor:.05},stop:{type:'log',sig:2,floor:.05},entry:{type:'log',sig:3,floor:.01,min:.1,max:3000},tpPrice:{type:'log',sig:3,floor:.01,min:.1,max:3000},tpPct:{type:'log',sig:2,floor:.1},riskAmt:{type:'log',sig:2,floor:10},stopPrice:{type:'log',sig:3,floor:.01,min:.1,max:3000},maxPosAmt:{type:'log',sig:2,floor:100}}};
  // v127: a field in % can also be set as an amount (₪) or a price; one field of a group is on show, with a switch in its row.
  // [mode, field, switch text, title]. The first mode is the old field; 'target' keeps its v121 key. Here and not in 40-input-controls
  // because the storage (15) reads the modes before the controls load.
  const positionModes={
    risk:{key:'riskBy',label:'סיכון לעסקה',modes:[['pct','risk','%','אחוז מהתיק'],['amt','riskAmt','₪','סכום בשקלים']]},
    stop:{key:'stopBy',label:'סטופ',modes:[['pct','stop','%','מרחק באחוזים מהכניסה'],['price','stopPrice','מחיר','מחיר הסטופ (SL)']]},
    target:{key:'target',label:'יעד',modes:[['rr','rr','R','יחס רווח לסיכון'],['pct','tpPct','%','תשואה באחוזים'],['price','tpPrice','מחיר','מחיר יעד (TP)']]},
    cap:{key:'capBy',label:'תקרת פוזיציה',modes:[['pct','maxPos','%','אחוז מהתיק'],['amt','maxPosAmt','₪','סכום בשקלים']]}
  };
  // v104: the position calculator's markets, the same three as the investments area.
  const positionMarkets={US:{label:'ארה״ב',cur:'USD',sign:'$',frac:false},TASE:{label:'ת״א',cur:'ILS',sign:'₪',frac:false},CRYPTO:{label:'קריפטו',cur:'USD',sign:'$',frac:true}};
  const loanTermYears=s=>Number.isFinite(s?.months)?s.months/12:(Number.isFinite(s?.years)?s.years:5);
  const configs={
    mortgage:{title:'מחשבון משכנתא',subtitle:'החזר משכנתא.',foot:'ריבית קבועה לא צמודה · עלויות נוספות בהגדרות מתקדמות.',fields:fields(
      ['price','מחיר הדירה',800000,5000000,50000,2400000,'₪'],
      ['equity','הון עצמי',0,5000000,25000,300000,'₪'],
      ['rate','ריבית שנתית',1,10,.1,4.8,'%'],
      ['years','תקופה',5,30,1,30,'שנים'],
      ['extra','החזר נוסף',0,5000,100,0,'₪']
    )},
    savings:{title:'מחשבון חיסכון',subtitle:'חיסכון לאורך זמן.',foot:'צבירה חודשית · לפני מס.',fields:fields(
      ['initial','סכום התחלתי',0,500000,5000,20000,'₪'],
      ['monthly','הפקדה חודשית',0,15000,250,2000,'₪'],
      ['years','תקופה',1,80,1,15,'שנים'],
      ['rate','תשואה שנתית',0,12,.25,3.5,'%'],
      ['goal','יעד החיסכון',1000,50000000,25000,500000,'₪']
    )},
    index:{title:'מחשבון השקעה במדד',subtitle:'השקעה במדד.',foot:'סימולציה בשקלים, ללא שינוי מטבע ועמלות מסחר. מס בהגדרות מתקדמות.',fields:fields(
      ['goal','יעד השקעה',1000,1000000,25000,500000,'₪'],
      ['initial','השקעה התחלתית',0,500000,5000,30000,'₪'],
      ['monthly','השקעה חודשית',0,15000,250,1500,'₪'],
      ['years','תקופה',1,80,1,20,'שנים'],
      ['rate','תשואה שנתית',-5,15,.5,7,'%'],
      ['fees','דמי ניהול שנתיים',0,2,.05,.2,'%'],
      ['inflation','אינפלציה שנתית',0,6,.25,2.5,'%']
    )},
    loan:{title:'מחשבון הלוואה',subtitle:'חישוב החזר וריבית.',foot:'מודל שפיצר · תקופת הלוואה בחודשים · ריבית קבועה · ללא הצמדה ועמלות.',fields:fields(
      ['principal','סכום ההלוואה',5000,500000,5000,85000,'₪'],
      ['rate','ריבית שנתית',0,20,.25,7.25,'%'],
      ['months','תקופה',1,180,1,60,'חודשים'],
      ['extra','תשלום נוסף בחודש',0,5000,100,0,'₪']
    )},
    budget:{title:'מחשבון תקציב',subtitle:'הכנסות והוצאות.',foot:'הסכומים חודשיים.',fields:fields(
      ['income','הכנסה נטו',2000,50000,500,18000,'₪'],
      ['housing','דיור',0,20000,100,6100,'₪'],
      ['bills','חשבונות',0,10000,100,1400,'₪'],
      ['living','מחיה ותחבורה',0,20000,250,5500,'₪'],
      ['spending','בזבוזים',0,15000,100,0,'₪'],
      ['savings','חיסכון חודשי',0,15000,250,2000,'₪']
    )},
    // v104. Units '$' and '₪.' are prices: '$' follows the chosen market (fieldUnit), '₪.' is shekels with agorot.
    position:{title:'מחשבון כניסה לפוזיציה',subtitle:'גודל פוזיציה לפי סיכון.',foot:'הכמות מעוגלת כלפי מטה · עמלה בקנייה ובמכירה · לא כולל מס, פער מחירים והחלקה.',fields:fields(
      ['account','גודל תיק',1000,1000000,1000,100000,'₪'],
      ['risk','סיכון לעסקה',0.1,50,0.1,1,'%'],
      ['riskAmt','סכום בסיכון',10,500000,10,1000,'₪'],   // v127: the risk, the stop and the cap can be an amount or a price (positionModes)
      ['entry','מחיר כניסה',0.1,1000000,0.01,100,'$'],
      ['stop','מרחק לסטופ',0.1,50,0.1,5,'%'],
      ['stopPrice','מחיר סטופ',0.01,1000000,0.01,95,'$'],
      ['rr','יחס רווח לסיכון',0.5,10,0.5,2,'R'],
      ['tpPct','תשואה ביעד',0.1,1000,0.1,10,'%'],      // v121: the target as a gain in %, or as a price (TP); one of the three is on show
      ['tpPrice','מחיר יעד',0.01,1000000,0.01,110,'$'],
      ['maxPos','תקרת פוזיציה',1,100,1,25,'%'],
      ['maxPosAmt','תקרה בשקלים',100,1000000,100,25000,'₪'],
      ['fee','עמלה לכל צד',0,100,0.5,7.5,'$'],
      ['fx','שער דולר',1,10,0.01,3.6,'₪.']
    )}
  };
  // Each calculator keeps its own inputs. The same snapshot is also stored locally
  // so that values survive tab changes, refreshes and reopening the file.
  const STORAGE_KEY='mirvach.finance.calculators.v1';
  let active='mortgage';
  const states={};
  for (const [key,c] of Object.entries(configs)) states[key]=Object.fromEntries(c.fields.map(f=>[f[0],f[5]]));
  states.mortgage.kind='first';
  states.position.market='US';states.position.fractional=false;states.position.target='rr';   // v121: 'rr' | 'pct' | 'price'
  for(const g of Object.values(positionModes))states.position[g.key]=g.modes[0][0];   // v127: riskBy, stopBy, capBy ('pct' first)
  states.position.symbol='';states.position.auto={};   // v136: optional symbol; auto = the numbers the site filled last
  const allowedKinds=['first','upgrade','invest'];
  const defaultOrder=Object.keys(configs);
  const tabLabels={mortgage:'משכנתא',savings:'חיסכון',index:'השקעה ב־S&P 500',loan:'הלוואה',budget:'תקציב חודשי',position:'כניסה לפוזיציה'};
  const fieldLabels=Object.fromEntries(defaultOrder.map(tab=>[tab,{}]));
  // Missing entries keep the original (factory) reset point.
  const resetPoints=Object.fromEntries(defaultOrder.map(tab=>[tab,{}]));
  function getResetPoint(tab,id){
    const config=configs[tab]?.fields.find(f=>f[0]===id);
    if(!config)return 0;
    const override=resetPoints[tab]?.[id];
    return typeof override==='number'&&Number.isFinite(override)?override:config[5];
  }

  const fieldOrder=Object.fromEntries(defaultOrder.map(tab=>[tab,configs[tab].fields.map(f=>f[0])]));
  // Put the target near the top for first-time users while preserving saved custom order.
  for(const tab of ['savings','index'])fieldOrder[tab]=['goal',...fieldOrder[tab].filter(id=>id!=='goal')];
  let tabOrder=[...defaultOrder];
  let notesText=''; // Existing shared notebook, including notes created in older versions.
  let notesMode='shared';
  const notesByTab=Object.fromEntries(defaultOrder.map(tab=>[tab,'']));
  let notesCollapsed=true;
  const advanced={mortgage:{insurance:0,purchaseCosts:0,stressRise:0,income:0},index:{taxEnabled:false,taxRate:25},budget:{annualItems:[]}};
  const scenarios=Object.fromEntries(defaultOrder.map(tab=>[tab,[]]));
  const compareIds=Object.fromEntries(defaultOrder.map(tab=>[tab,null]));
  const chartModes={savings:false,index:false};
  let budgetFlowMode=false;
  const riskSettings={enabled:false,volatility:18};
  const goalPlans={savings:{locked:false,solve:'monthly'},index:{locked:false,solve:'monthly'}};
  const goalFeedback={savings:null,index:null};
  const goalManuals={savings:null,index:null};
  const goalSolveChoices=[['monthly','הפקדה חודשית'],['years','משך ההשקעה'],['initial','השקעה התחלתית'],['rate','תשואה שנתית']];
  const goalPinned={savings:[],index:[]};
  // Original five accents are preserved exactly; ten extra tones share the same quiet palette.
  const accentBank=[
    // Ordered around the color wheel, from warm earth to green, blue, violet;
    // the achromatic charcoal is deliberately last. IDs remain stable for saved palettes.
    {id:'clay',name:'חמרה כהה',dark:'#744f4d',soft:'#ecddda'},
    {id:'terracotta',name:'טרקוטה',dark:'#935d47',soft:'#f2e3d9'},
    {id:'cognac',name:'קוניאק',dark:'#7a5136',soft:'#eee0d3'},
    {id:'sand',name:'חול עמוק',dark:'#806b58',soft:'#ece3d9'},
    {id:'bronze',name:'ענבר',dark:'#9b6623',soft:'#f1e3cc'},
    {id:'moss',name:'טחב',dark:'#626a42',soft:'#e9eadc'},
    {id:'olive',name:'ירוק עלה',dark:'#4f7a45',soft:'#dfead9'},
    {id:'forest',name:'יער',dark:'#3c6152',soft:'#e1ece5'},
    {id:'teal',name:'טורקיז מעושן',dark:'#396c68',soft:'#dfedeb'},
    {id:'ocean',name:'אוקיינוס',dark:'#2f6f7a',soft:'#d6eaed'},
    {id:'slate',name:'צפחה',dark:'#505e6f',soft:'#e2e7ec'},
    {id:'indigo',name:'אינדיגו',dark:'#3f4f8f',soft:'#dde3f4'},
    {id:'plum',name:'שזיף',dark:'#7d4a6b',soft:'#efdde8'},
    {id:'wine',name:'בורדו',dark:'#76495b',soft:'#efdee5'},
    {id:'charcoal',name:'פחם',dark:'#1f2528',soft:'#e6e0d6'}
  ];
  const legacyTabColors={mortgage:'charcoal',savings:'cognac',index:'olive',loan:'clay',budget:'ocean'};
  const defaultTabColors={mortgage:'indigo',savings:'bronze',index:'olive',loan:'plum',budget:'ocean',position:'teal'};
  const tabColors={...defaultTabColors};
  function applyTabAccent(){
    const tone=accentBank.find(x=>x.id===tabColors[active])||accentBank[0];
    app.style.setProperty('--accent',tone.dark);
    app.style.setProperty('--accent-soft',tone.soft);
    document.querySelectorAll('.tab').forEach(b=>{
      const t=accentBank.find(x=>x.id===tabColors[b.dataset.tab]);
      if(t){b.style.setProperty('--tab-accent',t.dark);b.style.setProperty('--tab-accent-soft',t.soft);}
    });
    const chip=q('paletteChip');if(chip)chip.style.background=tone.dark;
    const button=q('paletteToggle');if(button)button.title='צבע הלשונית: '+tone.name+' · לחץ להחלפה';
  }
  function renderPalette(){
    const current=accentBank.find(x=>x.id===tabColors[active]);
    q('paletteCurrent').textContent='לשונית: '+tabLabels[active]+' · צבע נוכחי: '+current.name;
    q('paletteGrid').innerHTML=accentBank.map(tone=>{
      const owner=defaultOrder.find(t=>tabColors[t]===tone.id);
      const selected=owner===active,blocked=!!owner&&!selected;
      const subtitle=selected?'נבחר ללשונית זו':blocked?'תפוס: '+tabLabels[owner]:'פנוי';
      const accessible=tone.name+', '+subtitle;
      return `<button type="button" class="palette-choice ${selected?'is-selected':''} ${blocked?'is-occupied':''}" data-color="${tone.id}" aria-label="${escapeHtml(accessible)}" aria-pressed="${selected}" title="${escapeHtml(accessible)}" ${blocked?'disabled':''}><i class="palette-dot" style="background:${tone.dark}" aria-hidden="true"></i><span class="palette-copy"><strong>${tone.name}</strong><small>${escapeHtml(subtitle)}</small></span><span class="palette-mark" aria-hidden="true">${selected?'✓':blocked?'●':''}</span></button>`;
    }).join('');
  }


  // Calendar-free timeline, measured in months since the beginning of the projection.
  // Entries of type monthly replace the recurring contribution from that month onward;
  // entries of type once add a contribution only at that month-end.
  const contributions={savings:[],index:[]};
  // Optional scenario constraints are absent from earlier scenario records.
  function normalizeScenarioLockState(tab,raw){
    if((tab!=='savings'&&tab!=='index')||!raw||typeof raw!=='object'||Array.isArray(raw))return null;
    const ids=new Set(configs[tab].fields.map(f=>f[0]).filter(id=>id!=='goal'));
    const pinned=[...new Set(Array.isArray(raw.pinned)?raw.pinned:[])].filter(id=>ids.has(id));
    const allowed=goalSolveChoices.map(([id])=>id).filter(id=>!pinned.includes(id));
    const solve=allowed.includes(raw.solve)?raw.solve:(allowed[0]||'');
    const manuals=raw.manuals&&typeof raw.manuals==='object'&&!Array.isArray(raw.manuals)
      ?Object.fromEntries(goalSolveChoices.map(([id])=>{
        const f=configs[tab].fields.find(x=>x[0]===id);
        return [id,Number.isFinite(raw.manuals[id])?clamp(raw.manuals[id],f[2],f[3]):null];
      })):null;
    return {locked:raw.locked===true,solve,pinned,manuals};
  }
  function restoreSnapshot(saved){
    if(!saved || saved.version!==1 || !saved.values || typeof saved.values!=='object' || Array.isArray(saved.values))throw new Error('פורמט גיבוי לא תקין');
    for(const tab of defaultOrder){
      Object.assign(states[tab],Object.fromEntries(configs[tab].fields.map(f=>[f[0],f[5]])));
      fieldLabels[tab]={};resetPoints[tab]={};fieldOrder[tab]=configs[tab].fields.map(f=>f[0]);
      notesByTab[tab]='';scenarios[tab]=[];compareIds[tab]=null;
      tabLabels[tab]=({mortgage:'משכנתא',savings:'חיסכון',index:'השקעה ב־S&P 500',loan:'הלוואה',budget:'תקציב חודשי',position:'כניסה לפוזיציה'})[tab];
    }
    states.mortgage.kind='first';states.position.market='US';states.position.fractional=false;states.position.target='rr';for(const g of Object.values(positionModes))states.position[g.key]=g.modes[0][0];states.position.symbol='';states.position.auto={};tabOrder=[...defaultOrder];active='mortgage';notesText='';notesMode='shared';notesCollapsed=false;
    Object.assign(tabColors,defaultTabColors);goalPinned.savings=[];goalPinned.index=[];
    contributions.savings=[];contributions.index=[];
    Object.assign(advanced.mortgage,{insurance:0,purchaseCosts:0,stressRise:0,income:0});
    Object.assign(advanced.index,{taxEnabled:false,taxRate:25});advanced.budget.annualItems=[];
    chartModes.savings=false;chartModes.index=false;
    budgetFlowMode=saved.budgetFlowMode===true;
    riskSettings.enabled=saved.riskSettings?.enabled===true;
    riskSettings.volatility=Number.isFinite(saved.riskSettings?.volatility)?clamp(saved.riskSettings.volatility,5,40):18;
    for(const tab of ['savings','index']){goalPlans[tab]={locked:false,solve:'monthly'};goalFeedback[tab]=null;goalManuals[tab]=null;}
    for(const [tab,config] of Object.entries(configs)) {
      const inputs=saved.values[tab];
      if(!inputs || typeof inputs!=='object')continue;
      for(const [id,,min,max] of config.fields) {
        const previous=tab==='loan'&&id==='months'?inputs.years:undefined;
        const val=tab==='loan'&&id==='months'&&!Number.isFinite(inputs.months)&&Number.isFinite(previous)
          ?Math.round(previous*12):inputs[id];
        if(typeof val==='number' && Number.isFinite(val))states[tab][id]=clamp(val,min,max);
      }
    }
    // The equity limit also depends on the apartment price.
    states.mortgage.equity=Math.min(states.mortgage.equity,states.mortgage.price);
    if(allowedKinds.includes(saved.values.mortgage?.kind))states.mortgage.kind=saved.values.mortgage.kind;
    if(Object.hasOwn(positionMarkets,saved.values.position?.market))states.position.market=saved.values.position.market;
    if(typeof saved.values.position?.fractional==='boolean')states.position.fractional=saved.values.position.fractional;
    // v121/v127: how each group of the position is set (target: rr/pct/price; risk, stop, cap: pct or amt/price).
    for(const g of Object.values(positionModes))if(g.modes.some(m=>m[0]===saved.values.position?.[g.key]))states.position[g.key]=saved.values.position[g.key];
    // v136: the symbol (optional) and the numbers the site filled last (entry, fx, account), to tell them from typed ones.
    {const sym=String(saved.values.position?.symbol??'').trim().toUpperCase();if(/^[A-Z0-9.\-]{1,12}$/.test(sym))states.position.symbol=sym;
     const a=saved.values.position?.auto;if(a&&typeof a==='object')for(const k of ['entry','fx','account'])if(typeof a[k]==='number'&&Number.isFinite(a[k]))states.position.auto[k]=a[k];}
    if(Object.hasOwn(configs,saved.active))active=saved.active;
    // v104: an order saved before a tab existed keeps its order; the new tab goes last.
    if(Array.isArray(saved.tabOrder) && saved.tabOrder.length && saved.tabOrder.length<=defaultOrder.length &&
       new Set(saved.tabOrder).size===saved.tabOrder.length && saved.tabOrder.every(x=>defaultOrder.includes(x))) {
      tabOrder=[...saved.tabOrder,...defaultOrder.filter(x=>!saved.tabOrder.includes(x))];
    }
    if(saved.tabLabels && typeof saved.tabLabels==='object'){
      for(const tab of defaultOrder){
        if(typeof saved.tabLabels[tab]==='string' && saved.tabLabels[tab].trim() && saved.tabLabels[tab].length<=65)
          tabLabels[tab]=saved.tabLabels[tab].trim();
      }
    }
    if(saved.fieldLabels && typeof saved.fieldLabels==='object'){
      for(const tab of defaultOrder){
        for(const field of configs[tab].fields){
          const label=saved.fieldLabels[tab]?.[field[0]]??(tab==='loan'&&field[0]==='months'?saved.fieldLabels[tab]?.years:undefined);
          if(typeof label==='string' && label.trim() && label.length<=65)fieldLabels[tab][field[0]]=label.trim();
        }
      }
    }
    if(saved.fieldOrder && typeof saved.fieldOrder==='object'){
      for(const tab of defaultOrder){
        const ids=configs[tab].fields.map(f=>f[0]);
        const proposed=saved.fieldOrder[tab];
        if(Array.isArray(proposed)){
          const safe=[...new Set(proposed.map(id=>tab==='loan'&&id==='years'?'months':id).filter(id=>typeof id==='string' && ids.includes(id)))];
          const newlyAdded=tab==='index'&&!safe.includes('goal')?['goal']:[];
          fieldOrder[tab]=[...newlyAdded,...safe,...ids.filter(id=>!safe.includes(id)&&!newlyAdded.includes(id))];
          // v121: the target fields of an order saved before them stand right after R.
          // v127: the same for the amount and price fields of the risk, the stop and the cap: after the field of their group.
          if(tab==='position')for(const g of Object.values(positionModes)){
            const ids=g.modes.map(m=>m[1]),missing=ids.filter(x=>!safe.includes(x));if(!missing.length)continue;
            const o=fieldOrder[tab].filter(x=>!missing.includes(x)),at=Math.max(...ids.filter(x=>safe.includes(x)).map(x=>o.indexOf(x)));
            o.splice(at+1,0,...missing);fieldOrder[tab]=o;
          }
        }
      }
    }
    // Backward compatible: backups from older versions have no resetPoints.
    if(saved.resetPoints && typeof saved.resetPoints==='object' && !Array.isArray(saved.resetPoints)){
      for(const tab of defaultOrder){
        for(const f of configs[tab].fields){
          const previous=tab==='loan'&&f[0]==='months'?saved.resetPoints[tab]?.years:undefined;
          const value=tab==='loan'&&f[0]==='months'&&!Number.isFinite(saved.resetPoints[tab]?.months)&&Number.isFinite(previous)
            ?Math.round(previous*12):saved.resetPoints[tab]?.[f[0]];
          if(typeof value==='number'&&Number.isFinite(value)){
            const safe=clamp(value,f[2],f[3]);
            if(safe!==f[5])resetPoints[tab][f[0]]=safe;
          }
        }
      }
    }
    if(saved.advanced && typeof saved.advanced==='object'){
      for(const key of ['insurance','purchaseCosts','stressRise','income']){
        if(Number.isFinite(saved.advanced.mortgage?.[key]))advanced.mortgage[key]=clamp(saved.advanced.mortgage[key],0,key==='purchaseCosts'?1000000:key==='insurance'?5000:key==='income'?300000:8);
      }
      if(typeof saved.advanced.index?.taxEnabled==='boolean')advanced.index.taxEnabled=saved.advanced.index.taxEnabled;
      if(Number.isFinite(saved.advanced.index?.taxRate))advanced.index.taxRate=clamp(saved.advanced.index.taxRate,0,50);
      if(Array.isArray(saved.advanced.budget?.annualItems))advanced.budget.annualItems=saved.advanced.budget.annualItems.slice(0,30).filter(item=>item&&typeof item.title==='string'&&Number.isFinite(item.amount)&&item.amount>=0&&item.amount<=1000000).map(item=>({id:String(item.id||'annual'+Math.random()),title:item.title.slice(0,70),amount:item.amount}));
    }
    if(saved.scenarios && typeof saved.scenarios==='object'){
      for(const tab of defaultOrder){
        if(!Array.isArray(saved.scenarios[tab]))continue;
        scenarios[tab]=saved.scenarios[tab].slice(0,12).filter(x=>x&&typeof x.id==='string'&&typeof x.name==='string'&&x.values&&typeof x.values==='object').map(x=>({id:x.id.slice(0,45),name:x.name.slice(0,42),values:tab==='loan'&&Number.isFinite(x.values.years)&&!Number.isFinite(x.values.months)
          ?{...x.values,months:Math.round(x.values.years*12)}:x.values,events:Array.isArray(x.events)?x.events.slice(0,80):[],advanced:x.advanced&&typeof x.advanced==='object'?x.advanced:{},lockState:normalizeScenarioLockState(tab,x.lockState)}));
      }
    }
    if(saved.compareIds && typeof saved.compareIds==='object')for(const tab of defaultOrder){const id=saved.compareIds[tab];if(scenarios[tab].some(x=>x.id===id))compareIds[tab]=id;}
    if(typeof saved.notes==='string')notesText=saved.notes.slice(0,6000);
    if(saved.notesMode==='shared'||saved.notesMode==='separate')notesMode=saved.notesMode;
    if(saved.notesByTab && typeof saved.notesByTab==='object' && !Array.isArray(saved.notesByTab)){
      for(const tab of defaultOrder){
        if(typeof saved.notesByTab[tab]==='string')notesByTab[tab]=saved.notesByTab[tab].slice(0,6000);
      }
    }
    if(typeof saved.notesCollapsed==='boolean')notesCollapsed=saved.notesCollapsed;
    if(saved.contributions && typeof saved.contributions==='object') {
      for(const tab of ['savings','index']){
        if(!Array.isArray(saved.contributions[tab]))continue;
        const loaded=saved.contributions[tab].slice(0,100);
        const seen=new Set();
        for(const e of loaded){
          if(!e || !['monthly','once'].includes(e.type) || !Number.isInteger(e.month) || e.month<1 || e.month>960 ||
             typeof e.amount!=='number' || !Number.isFinite(e.amount) || e.amount<0 || e.amount>10000000)continue;
          if(e.type==='monthly' && seen.has(e.month))continue;
          if(e.type==='monthly')seen.add(e.month);
          const id=typeof e.id==='string' && /^[a-z0-9-]{1,48}$/i.test(e.id)?e.id:'saved-'+tab+'-'+contributions[tab].length;
          contributions[tab].push({id,type:e.type,month:e.month,amount:e.amount});
        }
      }
    }
    // Accept older backups without color data, and never allow two tabs to claim one color.
    if(saved.tabColors && typeof saved.tabColors==='object' && !Array.isArray(saved.tabColors) && !Object.keys(legacyTabColors).every(tab=>saved.tabColors[tab]===legacyTabColors[tab])){
      const requested=defaultOrder.map(tab=>[tab,saved.tabColors[tab]]).filter(([tab,id])=>accentBank.some(t=>t.id===id));
      const taken=new Set();
      for(const [tab,id] of requested){if(!taken.has(id)){tabColors[tab]=id;taken.add(id);}}
      for(const tab of defaultOrder){
        if(!taken.has(tabColors[tab])){taken.add(tabColors[tab]);continue;}
        if(requested.some(([name,id])=>name===tab&&id===tabColors[tab]) && requested.find(([name,id])=>id===tabColors[tab])?.[0]===tab)continue;
        const unused=accentBank.find(t=>!taken.has(t.id));
        if(unused){tabColors[tab]=unused.id;taken.add(unused.id);}
      }
    }
    for(const tab of ['savings','index']){
      if(Array.isArray(saved.goalPinned?.[tab]))goalPinned[tab]=[...new Set(saved.goalPinned[tab].filter(id=>configs[tab].fields.some(f=>f[0]===id&&id!=='goal')))];
      if(typeof saved.chartModes?.[tab]==='boolean')chartModes[tab]=saved.chartModes[tab];
      const plan=saved.goalPlans?.[tab];
      if(plan && typeof plan.locked==='boolean')goalPlans[tab].locked=plan.locked;
      if(plan && goalSolveChoices.some(x=>x[0]===plan.solve))goalPlans[tab].solve=plan.solve;
      const manual=saved.goalManuals?.[tab];
      if(manual && typeof manual==='object'){
        goalManuals[tab]={};
        for(const id of ['initial','monthly','years','rate']){
          const f=configs[tab].fields.find(x=>x[0]===id);
          goalManuals[tab][id]=Number.isFinite(manual[id])?clamp(manual[id],f[2],f[3]):states[tab][id];
        }
      }
    }
  }
  let storageAvailable=false;
  try {
    const checkKey=STORAGE_KEY+'.check';
    localStorage.setItem(checkKey,'1');
    localStorage.removeItem(checkKey);
    storageAvailable=true;
    let saved=null;
    try{saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');}catch(parseError){/* Keep storage usable even when an older snapshot is invalid. */}
    if(saved?.version===1 && saved.values)restoreSnapshot(saved);
  } catch(err) {
    // Disabled storage or malformed saved data should never break the calculators.
    storageAvailable=false;
  }
  if(!storageAvailable){
    q('saveStatus').textContent='הנתונים נשמרים במעבר בין לשוניות בלבד';
    q('saveDot').style.background='#bd9569';
  }
  function snapshot(){return {version:1,active,values:states,tabOrder,tabLabels,fieldLabels,fieldOrder,resetPoints,notes:notesText,notesMode,notesByTab,notesCollapsed,contributions,advanced,scenarios,compareIds,chartModes,budgetFlowMode,riskSettings,goalPlans,goalManuals,goalPinned,tabColors};}
  const undoHistory=[];
  let undoGroup=0,lastRecordedGroup=-1,lastCommitted=JSON.stringify(snapshot()),restoring=false,fromOtherTab=false;
  const maxUndo=45;
  function setUndoState(){const btn=q('undoBtn');if(btn)btn.disabled=!undoHistory.length;}
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('button,input,textarea,select,.field-handle,.tab-grip,.range-touch-layer'))undoGroup++;
  },true);
  let lastKeyAt=0;
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&!e.target.closest('input,textarea,[contenteditable=true]')){
      e.preventDefault();undo();return;
    }
    if(e.key==='Tab'||e.key==='Escape'||e.key==='Shift'||e.key==='Control')return;
    if(Date.now()-lastKeyAt>750)undoGroup++;
    lastKeyAt=Date.now();
  },true);
  function saveState(){
    const data=JSON.stringify(snapshot());
    if(data!==lastCommitted){
      if(!restoring&&lastCommitted && lastRecordedGroup!==undoGroup){
        undoHistory.push(lastCommitted);if(undoHistory.length>maxUndo)undoHistory.shift();
        lastRecordedGroup=undoGroup;
      }
      lastCommitted=data;setUndoState();
    }
    // Notify linked tools after any state change, even if browser storage is unavailable.
    document.dispatchEvent(new Event('anav:finance-state-changed'));
    if(!storageAvailable||fromOtherTab)return; // values just taken from another tab are already stored
    try{localStorage.setItem(STORAGE_KEY,data);}
    catch(err){storageAvailable=false;q('saveStatus').textContent='שמירה מקומית אינה זמינה';q('saveDot').style.background='#bd9569';}
  }
  function refreshAllAfterRestore(){
    app.dataset.theme=active;applyTabAccent();refreshTabLabels();applyTabOrder();setNotesCollapsed(notesCollapsed);
    activate(active);renderNotes();
    if(typeof renderScenarioList==='function' && !q('scenarioOverlay').hidden)renderScenarioList();
    if(typeof renderAdvanced==='function' && !q('advancedOverlay').hidden)renderAdvanced();
  }
  function undo(){
    if(!undoHistory.length)return;
    const prior=undoHistory.pop();restoring=true;
    try{restoreSnapshot(JSON.parse(prior));undoGroup++;lastRecordedGroup=-1;lastCommitted=JSON.stringify(snapshot());refreshAllAfterRestore();}
    finally{restoring=false;setUndoState();saveState();}
    q('saveStatus').textContent='הפעולה האחרונה בוטלה';
  }
  q('undoBtn').addEventListener('click',undo);
  // v074: another tab saved the calculators. Take its values, so this tab never writes an older copy over them.
  // This tab stays on its own calculator. Undo steps were recorded against the older values, so they are dropped.
  window.addEventListener('storage',e=>{
    if(!storageAvailable||(e.key!==STORAGE_KEY&&e.key!==null))return;
    const raw=localStorage.getItem(STORAGE_KEY);
    if(!raw)return;
    let saved=null;try{saved=JSON.parse(raw);}catch(_){return;}
    if(saved?.version!==1||!saved.values)return;
    const mine=active;
    if(JSON.stringify({...saved,active:mine})===lastCommitted)return; // only the other tab's open calculator differs
    restoring=true;fromOtherTab=true;
    try{restoreSnapshot(saved);if(defaultOrder.includes(mine))active=mine;lastCommitted=JSON.stringify(snapshot());undoHistory.length=0;lastRecordedGroup=-1;refreshAllAfterRestore();}
    catch(_){/* a copy this version cannot read is left alone */}
    finally{restoring=false;fromOtherTab=false;setUndoState();}
    document.dispatchEvent(new Event('anav:finance-state-changed'));
  });
  // Fully offline Excel (.xlsx) export. No CDN or outside dependencies.
  function exportExcel(){
    const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
    const sheets=[];
    const addSheet=(name,rows)=>sheets.push({name,rows});
    const now=new Date().toLocaleString('he-IL');
    const overview=[['סקירת המחשבונים','ערך מרכזי','ערך','יחידה'],['עודכן בתאריך',now]];
    for(const tab of defaultOrder){
      const c=configs[tab],s=states[tab];
      const rows=[[tabLabels[tab]],[ 'מועד ייצוא',now],[],['פרמטר','ערך','יחידה','נקודת איפוס']];
      for(const f of c.fields)rows.push([fieldLabels[tab][f[0]]||f[1],s[f[0]],unitText(fieldUnit(tab,f[0],f[6])),getResetPoint(tab,f[0])]);
      rows.push([],['מדד','ערך','יחידה']);
      if(tab==='mortgage'||tab==='loan'){
        const debt=tab==='mortgage'?Math.max(0,s.price-s.equity):s.principal;
        const r=schedule(debt,s.rate,tab==='loan'?loanTermYears(s):s.years,s.extra);
        rows.push(['קרן מקורית',debt,'₪'],['החזר חודשי ללא ביטוח',r.payment,'₪'],['סך הריבית',r.interest,'₪'],['מספר חודשי החזר',r.months]);
        if(tab==='mortgage'){
          rows.push(['הון עצמי',s.equity,'₪'],['ביטוח חודשי',advanced.mortgage.insurance,'₪'],['הוצאות רכישה',advanced.mortgage.purchaseCosts,'₪'],['תרחיש עליית ריבית',advanced.mortgage.stressRise,'%'],['הכנסה חודשית נטו (אופציונלי)',advanced.mortgage.income,'₪']);
        }
        rows.push([],['חודש','שנה','יתרת חוב (₪)']);
        r.monthlySeries.forEach((val,month)=>rows.push([month,Math.round(month/12*100)/100,val]));
        overview.push([tabLabels[tab],'החזר חודשי',r.payment,'₪']);
      }else if(tab==='savings'||tab==='index'){
        const r=futureValue(s,s.rate,tab==='index'?s.fees:0,contributions[tab]||[]);
        rows.push(['סך הפקדות',r.contributed,'₪'],['שווי סוף תקופה',r.value,'₪'],['רווח או הפסד',r.value-r.contributed,'₪']);
        if(tab==='index')rows.push(['מס בדוגמה',advanced.index.taxEnabled?Math.max(0,r.value-Math.max(r.contributed,r.inflationBasis||r.contributed))*advanced.index.taxRate/100:0,'₪'],['שיעור מס לדוגמה',advanced.index.taxRate,'%']);
        rows.push([],['חודש','שנה','שווי מצטבר (₪)','סך הפקדות (₪)','רווח / הפסד (₪)']);
        r.monthlySeries.forEach((value,month)=>rows.push([month,Math.round(month/12*100)/100,value,r.contributionSeries[month],value-r.contributionSeries[month]]));
        rows.push([],['שינויים בהפקדות'],['חודש','סוג שינוי','סכום (₪)']);
        for(const e of contributions[tab])rows.push([e.month,e.type==='monthly'?'הפקדה חודשית חדשה':'הפקדה חד פעמית',e.amount]);
        overview.push([tabLabels[tab],'שווי בסוף תקופה',r.value,'₪']);
      }else if(tab==='position'){
        const p=positionPlan(s);
        if(s.symbol)rows.push(['סימול',s.symbol]);   // v136
        rows.push(['שוק',positionMarkets[p.market].label],['שברי יחידות',p.dec?'כן, '+p.dec+' ספרות':'לא, יחידות שלמות'],['כמות לקנייה',p.qty,'יחידות'],['מחיר סטופ',p.stop,p.sign],['מחיר יעד',p.target,p.sign],
          ['שווי הפוזיציה',p.valueIls,'₪'],['חלק מהתיק',p.share,'%'],['הפסד בסטופ, כולל עמלות',p.loss,'₪'],['רווח ביעד, אחרי עמלות',p.gain,'₪'],
          ['נקודת איזון',p.breakeven,p.sign],['כמות לפי הסיכון',p.byRisk,'יחידות'],['כמות לפי התקרה',p.byCap,'יחידות']);
        overview.push([tabLabels[tab],'כמות לקנייה',p.qty,'יחידות']);
      }else{
        const extra=advanced.budget.annualItems.reduce((sum,x)=>sum+Number(x.amount||0),0)/12;
        const expense=s.housing+s.bills+s.living+s.spending+extra;
        const free=s.income-expense-s.savings;
        rows.push(['הוצאות חודשיות',expense,'₪'],['חיסכון מתוכנן',s.savings,'₪'],['יתרה חופשית',free,'₪'],['הוצאות שנתיות (ממוצע חודשי)',extra,'₪']);
        rows.push([],['הוצאה שנתית','סכום שנתי (₪)','ממוצע חודשי (₪)']);
        advanced.budget.annualItems.forEach(item=>rows.push([item.title,item.amount,item.amount/12]));
        overview.push([tabLabels[tab],'יתרה חודשית',free,'₪']);
      }
      addSheet(({mortgage:'משכנתא',savings:'חיסכון',index:'השקעות',loan:'הלוואה',budget:'תקציב',position:'פוזיציה'}[tab]),rows);
    }
    const scenariosRows=[['לשונית','תרחיש','פרמטר','ערך']];
    for(const tab of defaultOrder)for(const rec of scenarios[tab]||[])for(const [key,value] of Object.entries(rec.values||{}))scenariosRows.push([tabLabels[tab],rec.name,key,value]);
    addSheet('תרחישים',scenariosRows);
    addSheet('סקירה',overview);
    const sheetXml=(rows)=>{
      const colName=i=>{let s='';for(let n=i+1;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols><col min="1" max="1" width="33" customWidth="1"/><col min="2" max="2" width="23" customWidth="1"/><col min="3" max="5" width="22" customWidth="1"/></cols><sheetData>${rows.map((row,ri)=>`<row r="${ri+1}">${row.map((v,ci)=>{if(v===undefined||v===null||v==='')return '';const addr=colName(ci)+(ri+1),style=ri===0?1:((typeof v==='string'&&v==='פרמטר')?1:0);if(typeof v==='number'&&Number.isFinite(v))return `<c r="${addr}" s="${style}"><v>${v}</v></c>`;return `<c r="${addr}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;}).join('')}</row>`).join('')}</sheetData></worksheet>`;
    };
    const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const wb=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${sheets.map((sh,i)=>`<sheet name="${xml(sh.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`;
    const links=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((sh,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length+1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`;
    const types=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((sh,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`;
    const styles=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF43565B"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEAE0D3"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/></cellXfs></styleSheet>`;
    const files=[['[Content_Types].xml',types],['_rels/.rels',`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],['xl/workbook.xml',wb],['xl/_rels/workbook.xml.rels',links],['xl/styles.xml',styles],...sheets.map((sh,i)=>[`xl/worksheets/sheet${i+1}.xml`,sheetXml(sh.rows)])];
    // Small standalone ZIP writer (STORE method) for well-formed XLSX archives.
    const encoder=new TextEncoder();const chunks=[];const central=[];let offset=0;
    const crcTable=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;crcTable[n]=c>>>0;}
    const crc32=bytes=>{let crc=0xFFFFFFFF;for(const byte of bytes)crc=crcTable[(crc^byte)&255]^(crc>>>8);return (crc^0xFFFFFFFF)>>>0;};
    for(const [filename,content] of files){
      const name=encoder.encode(filename),bytes=encoder.encode(content),crc=crc32(bytes);
      const h=new Uint8Array(30+name.length),v=new DataView(h.buffer);
      v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(8,0,true);
      v.setUint32(14,crc,true);v.setUint32(18,bytes.length,true);v.setUint32(22,bytes.length,true);v.setUint16(26,name.length,true);h.set(name,30);
      chunks.push(h,bytes);
      const cd=new Uint8Array(46+name.length),d=new DataView(cd.buffer);
      d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);
      d.setUint32(16,crc,true);d.setUint32(20,bytes.length,true);d.setUint32(24,bytes.length,true);d.setUint16(28,name.length,true);d.setUint32(42,offset,true);cd.set(name,46);
      central.push(cd);offset+=h.length+bytes.length;
    }
    const cdLength=central.reduce((sum,arr)=>sum+arr.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
    ev.setUint32(0,0x06054b50,true);ev.setUint16(8,central.length,true);ev.setUint16(10,central.length,true);ev.setUint32(12,cdLength,true);ev.setUint32(16,offset,true);
    const blob=new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='finance-export-'+new Date().toISOString().slice(0,10)+'.xlsx';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
    q('saveStatus').textContent='קובץ Excel נוצר';
  }
  q('excelBtn').addEventListener('click',()=>{try{exportExcel();}catch(error){alert('לא ניתן לייצא ל־Excel: '+error.message);}});

  q('backupBtn').addEventListener('click',()=>{
    const json=JSON.stringify({kind:'finance-calculators-backup',createdAt:new Date().toISOString(),data:snapshot()},null,2);
    const url=URL.createObjectURL(new Blob([json],{type:'application/json;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='finance-backup-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
    q('saveStatus').textContent='קובץ גיבוי נוצר';
  });
  q('restoreBtn').addEventListener('click',()=>q('restoreFile').click());
  q('restoreFile').addEventListener('change',async e=>{
    const file=e.target.files?.[0];if(!file)return;
    try{
      if(file.size>2500000)throw new Error('קובץ גדול מדי');
      let parsed=JSON.parse(await file.text());
      if(parsed?.format==='anav-site-backup')parsed=parsed.calculators||{}; // v074: the calculators part of a whole-site backup
      if(parsed.kind!=='finance-calculators-backup'||!parsed.data?.values||parsed.data.version!==1)throw new Error('זה אינו קובץ גיבוי נתמך');
      if(!confirm('לשחזר את הנתונים מהקובץ? הפעולה תחליף את הנתונים הנוכחיים. אפשר לבטל אותה באמצעות כפתור ביטול.'))return;
      undoGroup++;saveState();undoHistory.push(lastCommitted);if(undoHistory.length>maxUndo)undoHistory.shift();
      restoring=true;
      try{restoreSnapshot(parsed.data);lastCommitted=JSON.stringify(snapshot());refreshAllAfterRestore();}
      finally{restoring=false;}
      saveState();setUndoState();q('saveStatus').textContent='הגיבוי שוחזר';
    }catch(err){alert('לא ניתן לשחזר: '+err.message);}
    finally{e.target.value='';}
  });
  const limits={first:.75,upgrade:.70,invest:.50};
  function annuity(principal,annualRate,n){ if(principal<=0)return 0; const r=annualRate/1200; return r===0?principal/n:principal*r/(1-Math.pow(1+r,-n)); }
  function schedule(principal,annualRate,years,extra){
    const maxMonths=Math.round(years*12),base=annuity(principal,annualRate,maxMonths),payment=base+extra,r=annualRate/1200;
    let balance=principal,totalInterest=0,months=0;
    const series=[principal],monthlySeries=[principal];
    while(balance>.00001 && months<maxMonths+1){
      const interest=balance*r;
      totalInterest+=interest;
      balance=Math.max(0,balance+interest-payment);
      months++;
      monthlySeries.push(balance);
      if(months%12===0 || balance===0)series.push(balance);
      if(payment<=interest)break;
    }
    if(series[series.length-1]!==0 && balance<1)series.push(0);
    return {base,payment,interest:totalInterest,months,series,monthlySeries};
  }
  function futureValue(s,annual,fee=0,events=[],goal=null){
    const mrate=Math.pow((1+annual/100)*(1-fee/100),1/12)-1;
    const byMonth=new Map();
    for(const event of events){
      if(event.month>Math.round(s.years*12))continue;
      if(!byMonth.has(event.month))byMonth.set(event.month,[]);
      byMonth.get(event.month).push(event);
    }
    let balance=s.initial,contributed=s.initial,monthly=s.monthly;
    const totalMonths=Math.round(s.years*12);
    let inflationBasis=s.initial*Math.pow(1+(Number(s.inflation)||0)/100,totalMonths/12);
    let reachedMonth=goal!==null && balance>=goal?0:null;
    const series=[balance],monthlySeries=[balance],contributionSeries=[contributed];
    for(let i=1;i<=totalMonths;i++) {
      const changes=byMonth.get(i)||[];
      for(const e of changes)if(e.type==='monthly')monthly=e.amount;
      const extra=changes.filter(e=>e.type==='once').reduce((sum,e)=>sum+e.amount,0);
      balance=balance*(1+mrate)+monthly+extra;
      contributed+=monthly+extra;
      if(Number.isFinite(s.inflation))inflationBasis+=(monthly+extra)*Math.pow(1+s.inflation/100,(totalMonths-i)/12);
      monthlySeries.push(balance);contributionSeries.push(contributed);
      if(reachedMonth===null && goal!==null && balance>=goal)reachedMonth=i;
      if(i%12===0)series.push(balance);
    }
    return {value:balance,series,monthlySeries,contributionSeries,contributed,reachedMonth,inflationBasis};
  }
  // v104: position entry. How many units to buy so that a stop-out costs a chosen share of the account.
  // Pure (no DOM). The account and every result in ₪; prices and the fee in the instrument's currency,
  // converted with the dollar rate (1 for shekel markets). positionMarkets is in 05-config (storage reads it first).
  function positionPlan(s){
    const market=Object.hasOwn(positionMarkets,s?.market)?s.market:'US',m=positionMarkets[market];
    const n=(v,lo,hi)=>Math.min(hi,Math.max(lo,Number.isFinite(Number(v))?Number(v):0));
    const fx=m.cur==='USD'?(Number(s.fx)>0?Number(s.fx):1):1;
    const account=n(s.account,0,1e12),entry=n(s.entry,0,1e12),fee=n(s.fee,0,1e9);
    // v127: the risk and the cap can be set in ₪, the stop as a price (SL); each becomes the % it stands for, the rest is as before.
    const ofAccount=v=>account>0?n(100*n(v,0,1e12)/account,0,100):0;
    const riskPct=s?.riskBy==='amt'?ofAccount(s.riskAmt):n(s.risk,0,100);
    const stopPct=s?.stopBy==='price'?(entry>0?n(100*(1-n(s.stopPrice,0,1e12)/entry),0,99.99):0):n(s.stop,0,99.99);
    const capPct=s?.capBy==='amt'?ofAccount(s.maxPosAmt):n(s.maxPos,0,100);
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
  // v127: the way each group of the position is set (positionModes in 05-config); an unknown value is the first way.
  function positionModeOf(s,group){
    const g=positionModes[group],v=s?.[g.key];
    return g.modes.some(m=>m[0]===v)?v:g.modes[0][0];
  }
  // Every field that belongs to a group → whether it is the one on show.
  function positionModeFields(s){
    const out={};
    for(const [group,g] of Object.entries(positionModes)){const mode=positionModeOf(s,group);for(const [k,id] of g.modes)out[id]=k===mode;}
    return out;
  }
  // The value a field of a group has in the plan as it is, rounded to what its box shows; a new way starts from it.
  function positionModeValue(p,id){
    const r=(v,d)=>Math.round(v*10**d)/10**d,price=v=>v>=1?r(v,2):Number(v.toPrecision(4));
    return {risk:r(p.riskPct,2),riskAmt:Math.round(p.budget),stop:r(p.stopPct,2),stopPrice:price(p.stop),
      rr:r(p.rr,2),tpPct:r(p.targetPct,1),tpPrice:price(p.target),maxPos:Math.round(p.capPct),maxPosAmt:Math.round(p.capValue)}[id];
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

  // Inverse future-value solver. Uses exactly the same engine as the chart and
  // includes dated deposits and annual management fees; no independent formula drift.
  function goalIsActive(tab=active){return (tab==='savings'||tab==='index') && !!goalPlans[tab].locked;}
  function goalTargetValue(tab,params=states[tab]){
    return futureValue(params,params.rate,tab==='index'?params.fees:0,contributions[tab]||[]).value;
  }
  function yearLabel(years){
    const n=Math.round(years*12),y=Math.floor(n/12),m=n%12;
    return (y?(y===1?'שנה אחת':y+' שנים'):'')+(y&&m?' ו־':'')+(m?(m===1?'חודש אחד':m+' חודשים'):'')||'0 חודשים';
  }
  function goalSolver(tab){
    if(!goalIsActive(tab)) {goalFeedback[tab]=null;return;}
    const pinned=goalPinned[tab];
    const choices=goalSolveChoices.map(x=>x[0]).filter(id=>!pinned.includes(id));
    if(!choices.includes(goalPlans[tab].solve))goalPlans[tab].solve=choices[0]||'';
    const s=states[tab],field=goalPlans[tab].solve,goal=s.goal;
    if(!field){
      const actual=goalTargetValue(tab),gap=goal-actual,reached=actual>=goal-0.51;
      goalFeedback[tab]={reached,limitReached:!reached,actual,
        message:reached?'כל המשתנים קבועים והיעד מושג. שחרר מנעול כדי לחשב משתנה אחר.':
          `כל המשתנים קבועים · חסרים ${money(Math.max(0,gap))} להגעה ליעד. שחרר לפחות מנעול אחד.`};
      return;
    }
    const spec=configs[tab].fields.find(f=>f[0]===field);
    if(!spec)return;
    const min=spec[2],max=spec[3],events=contributions[tab];
    const valueAt=(v)=>goalTargetValue(tab,{...s,[field]:v});
    let value=s[field],note='',limitReached=false;
    if(field==='monthly'||field==='initial'){
      const base=valueAt(0),coefficient=valueAt(1)-base;
      if(coefficient<=1e-8){
        value=min;limitReached=true;
        note=field==='monthly'?'שינוי הפקדות עתידי מחליף את ההפקדה כבר מהחודש הראשון, לכן ההפקדה ההתחלתית לא משפיעה על היעד.':'לא ניתן לחשב את הפרמטר בתנאים האלה.';
      }else{
        const required=(goal-base)/coefficient;
        value=clamp(Math.ceil(Math.max(0,required)*100-1e-7)/100,min,max);
        if(required>max+.001){limitReached=true;note='כדי להגיע ליעד נדרש ערך מעל המקסימום המוגדר בסליידר.';}
        else if(required<min-0.001){note='היעד מושג כבר בערך המינימלי.';}
      }
    }else if(field==='years'){
      const horizon=futureValue({...s,years:max},s.rate,tab==='index'?s.fees:0,events);
      const first=horizon.monthlySeries.findIndex((val,i)=>i>=Math.round(min*12)&&val+0.5>=goal);
      if(first<0){value=max;limitReached=true;note='לא ניתן להגיע ליעד גם בתקופה המרבית של 80 שנה.';}
      else{
        value=Math.max(min,first/12);
        if(first===Math.round(min*12)&&horizon.monthlySeries[12]>goal+0.5)note='היעד הושג כבר במהלך השנה הראשונה.';
      }
    }else if(field==='rate'){
      const vMin=valueAt(min),vMax=valueAt(max);
      if(vMin>=goal-0.5){value=min;note='היעד מושג גם בתשואה המינימלית.';}
      else if(vMax<goal-0.5){value=max;limitReached=true;note='היעד מחייב תשואה גבוהה מהטווח המוגדר בסליידר.';}
      else{
        let lo=min,hi=max;
        for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(valueAt(mid)>=goal)hi=mid;else lo=mid;}
        value=clamp(Math.ceil(hi*100-1e-9)/100,min,max);
      }
    }
    s[field]=Number(value.toFixed(10));
    const actual=goalTargetValue(tab);
    const reached=actual>=goal-0.51;
    if(!reached&&!note){limitReached=true;note='היעד אינו אפשרי בטווח הפרמטר שנבחר.';}
    const gap=goal-actual;
    goalFeedback[tab]={reached,limitReached,actual,note,
      message:!reached?`לא מגיעים ליעד · חסרים ${money(gap)}. ${note}`:
        note||`היעד מושג עם ${field==='years'?yearLabel(s.years):field==='rate'?pct(s.rate):money(s[field])}${field==='monthly'?' בחודש':field==='initial'?' בהתחלה':''}.`};
  }
  function syncReleaseLocksButton(){
    const button=q('unlockAllGoals'),count=q('unlockCount');
    if(!button||!count)return;
    const supported=active==='savings'||active==='index';
    button.hidden=!supported;
    if(!supported)return;
    const total=goalPinned[active].length+(goalIsActive(active)?1:0);
    button.disabled=total===0;
    count.textContent=String(total);
    count.hidden=total===0;
    button.title=total?'שחרר '+total+' נעילות בגיליון '+tabLabels[active]+' · הערכים עצמם לא ישתנו':'אין נעילות לשחרור בגיליון זה';
    button.setAttribute('aria-label',total?'שחרר את כל '+total+' הנעילות בגיליון '+tabLabels[active]:'אין נעילות לשחרור בגיליון '+tabLabels[active]);
  }
  // v146: one lock for every field. The goal's lock is the same icon as the lock of a single value (40-input-controls.js).
  function goalLockHtml(locked){
    return '<svg class="goal-lock-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="'+(locked?'M8 10V7a4 4 0 0 1 8 0v3':'M8 10V7a4 4 0 0 1 8 0')+'"/></svg><span class="goal-lock-txt">'+(locked?'שחרר יעד':'נעל יעד')+'</span>';
  }
  function syncGoalPlanningUI(){
    if(active!=='savings'&&active!=='index')return;
    const locked=goalIsActive(),plan=goalPlans[active],btn=q('goalLock'),selector=q('goalSolve');
    if(!btn||!selector)return;
    btn.setAttribute('aria-pressed',String(locked));
    btn.innerHTML=goalLockHtml(locked);btn.setAttribute('aria-label',locked?'שחרר יעד':'נעל יעד');   // v146: the lock icon of the other fields, and the word beside it (hidden in the bold look)
    btn.title=locked?'בטל נעילת יעד וחזור לעריכה חופשית':'נעל את סכום היעד וחשב אוטומטית משתנה אחד';
    const opts=q('goalOptions');opts.hidden=!locked;
    const goalRow=q('range-goal')?.closest('.field');if(goalRow)goalRow.classList.toggle('goal-locked',locked);
    const allowed=goalSolveChoices.filter(([id])=>!goalPinned[active].includes(id));
    selector.innerHTML=allowed.length?allowed.map(([id,label])=>`<option value="${id}">${label}</option>`).join(''):'<option value="">אין משתנה פנוי</option>';
    selector.disabled=!allowed.length;
    selector.value=plan.solve||'';
    const info=q('goalFeedback');
    if(locked){
      const f=goalFeedback[active];
      info.textContent=f?.message||'שנה פרמטרים והמערכת תחשב את המשתנה שנבחר.';
      info.dataset.tone=f&&!f.reached?'warn':'good';
    }
    configs[active].fields.forEach(f=>{
      const id=f[0],r=q('range-'+id),n=q('number-'+id);
      if(!r||!n)return;
      const computed=locked&&!!plan.solve&&id===plan.solve;
      const pinned=goalPinned[active].includes(id);
      const lockedTarget=locked&&id==='goal';
      r.disabled=n.disabled=computed||pinned||lockedTarget;
      const row=r.closest('.field');row.classList.toggle('goal-computed',computed);row.classList.toggle('goal-pinned',pinned);
      const pin=row.querySelector('[data-pin-field]');
      if(pin){pin.setAttribute('aria-pressed',String(pinned));pin.setAttribute('aria-label',(pinned?'בטל נעילה':'נעל')+': '+(fieldLabels[active][id]||f[1]));
        pin.title=pinned?'שחרר ערך נעול לעריכה':'נעל את הערך כך שלא ישתנה בחישוב היעד';
        const path=pin.querySelector('path');if(path)path.setAttribute('d',pinned?'M8 10V7a4 4 0 0 1 8 0v3':'M8 10V7a4 4 0 0 1 8 0');}
      r.value=String(states[active][id]);setNumber(n,Number(inputText(states[active][id])));
      if(id==='years')r.dataset.slideStep=locked&&plan.solve==='years'?String(1/12):String(f[4]);
      paintSlider(r);
      if(computed){r.title='ערך מחושב לפי יעד נעול · בחר משתנה אחר כדי לשנות אותו';n.title=r.title;}
      else if(pinned){r.title='ערך נעול וקבוע · לחץ על המנעול כדי לאפשר עריכה';n.title=r.title;}
      else{r.removeAttribute('title');n.removeAttribute('title');}
    });
    syncReleaseLocksButton();
  }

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
  // A vertical touch on a range control must scroll the page, not adjust the value.
  // Touch controls are layered above the native range to avoid its immediate touchstart jump.
  // The native range remains available for mouse and keyboard on desktop.
  function configureTouchSlider(slider) {
    // v107: the reset tick sits between the range and its layer, so the layer was never found and, on touch screens
    // (where it covers the range), every touch on a slider went nowhere. It is looked up in the slider's own box.
    const layer=slider.parentElement?.querySelector(':scope > .range-touch-layer');
    if(!layer)return;
    let drag=null;
    function setFromPoint(x){
      const r=slider.getBoundingClientRect();
      const min=Number(slider.min), max=Number(slider.max), step=Number(slider.dataset.slideStep)||1;
      const halfThumb=8;
      const fraction=Math.max(0,Math.min(1,(x-r.left-halfThumb)/Math.max(1,r.width-2*halfThumb)));
      const value=Math.max(min,Math.min(max,min+Math.round((fraction*(max-min))/step)*step));
      if(value!==Number(slider.value)){
        slider.value=value;
        slider.dispatchEvent(new Event('input',{bubbles:true}));
      }
    }
    layer.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      drag={id:event.pointerId,x:event.clientX,y:event.clientY,mode:null};
      layer.setPointerCapture(event.pointerId);
    });
    layer.addEventListener('pointermove',event=>{
      if(!drag || drag.id!==event.pointerId)return;
      const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
      if(!drag.mode){
        if(Math.hypot(dx,dy)<10)return;
        drag.mode=Math.abs(dx)>Math.abs(dy)*1.3?'horizontal':'vertical';
      }
      if(drag.mode==='horizontal')setFromPoint(event.clientX);
    });
    layer.addEventListener('pointerup',event=>{
      if(!drag || drag.id!==event.pointerId)return;
      // A completed stationary tap is also an intentional value selection.
      const tapped=!drag.mode && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<10;
      if(tapped){
        const now=Date.now();
        if(layer._lastTap && now-layer._lastTap.time<330 && Math.abs(event.clientX-layer._lastTap.x)<18){
          const id=slider.closest('.field')?.dataset.field;
          if(id)changeValue(id,getResetPoint(active,id),'reset');
          layer._lastTap=null;
        } else {setFromPoint(event.clientX);layer._lastTap={time:now,x:event.clientX};}
      }else if(drag.mode==='horizontal')setFromPoint(event.clientX);
      drag=null;
    });
    layer.addEventListener('pointercancel',()=>{drag=null;});
    layer.addEventListener('lostpointercapture',()=>{drag=null;});
  }
  function fById(id){return configs[active].fields.find(f=>f[0]===id);}
  function paintSlider(el){
    const max=Number(el.max),min=Number(el.min),v=Number(el.value);
    el.style.background=`linear-gradient(to right,var(--accent) ${((v-min)/(max-min||1))*100}%,#e9e1d5 0)`;
    const field=el.closest('.field');
    const tick=field?.querySelector('.default-tick');
    if(tick){
      const id=field.dataset.field, f=fById(id);
      // v106: on a scaled slider min/max are thumb positions, so the reset point is placed by its position.
      const scaled=!!el.dataset.scale&&!!sliderScale(active,id);
      const reset=scaled?getResetPoint(active,id):clamp(getResetPoint(active,id),min,max);
      const fraction=scaled?sliderPos(active,id,reset)/SLIDER_STEPS:clamp((reset-min)/(max-min||1),0,1);
      const thumb=field.classList.contains('is-secondary')?14:18;
      // HTML ranges place the thumb centre between half a thumb and
      // (track width - half a thumb), not at 0..100% of the whole track.
      // CSS calc preserves alignment when the layout is resized.
      tick.style.left=`calc(${(fraction*100).toFixed(5)}% + ${((.5-fraction)*thumb).toFixed(3)}px)`;
      // Align vertically to the actual native range track, not a guessed
      // percentage of its containing element (which has unequal margins).
      tick.style.top=(el.offsetTop+el.offsetHeight/2)+'px';
      tick.title='נקודת איפוס: '+formatField(reset,fieldUnit(active,id,f[6]));
    }
  }
  function updateResetControls(id){
    const field=q('range-'+id)?.closest('.field');
    if(!field)return;
    const f=fById(id),current=states[active][id];
    const custom=Object.hasOwn(resetPoints[active],id);
    const setButton=field.querySelector('[data-set-reset]');
    const clearButton=field.querySelector('[data-clear-reset]');
    if(setButton){
      setButton.classList.toggle('is-custom',custom);
      setButton.title='קבע את הערך הנוכחי כנקודת איפוס · כעת: '+formatField(getResetPoint(active,id),fieldUnit(active,id,f[6]));
      setButton.setAttribute('aria-label','קבע את '+formatField(current,fieldUnit(active,id,f[6]))+' כנקודת האיפוס');
    }
    if(clearButton)clearButton.hidden=!custom;
    paintSlider(q('range-'+id));
  }
  function setResetPoint(id,useFactory=false){
    const f=fById(id);if(!f)return;
    if(useFactory)delete resetPoints[active][id];
    else{
      const upper=active==='mortgage'&&id==='equity'?Math.min(f[3],states.mortgage.price):f[3];
      const value=clamp(states[active][id],f[2],upper);
      if(value===f[5])delete resetPoints[active][id];
      else resetPoints[active][id]=value;
    }
    updateResetControls(id);
    updateHeroSecondary();
    saveState();
    q('saveStatus').textContent=useFactory?'נקודת האיפוס המקורית שוחזרה':'נקודת האיפוס עודכנה';
  }
  function changeValue(id,value,origin){
    const c=configs[active],f=c.fields.find(x=>x[0]===id);if(!f)return;
    if((active==='savings'||active==='index')&&goalPinned[active].includes(id))return;
    if(goalIsActive()&&id==='goal')return;
    if(goalIsActive()&&id===goalPlans[active].solve)return;
    const s=states[active],max=active==='mortgage'&&id==='equity'?s.price:f[3];
    s[id]=clamp(value,f[2],max);
    if(goalIsActive()){
      if(goalManuals[active]&&id!=='goal'&&id!==goalPlans[active].solve)goalManuals[active][id]=s[id];
      goalSolver(active);
    }
    if(active==='mortgage'&&id==='price'){
      const fEquity=c.fields.find(x=>x[0]==='equity');
      const equityMax=Math.min(fEquity[3],s.price);
      s.equity=clamp(s.equity,fEquity[2],equityMax);
      const sr=q('range-equity'),nr=q('number-equity');sr.max=nr.max=equityMax;
      sr.closest('.range-control').nextElementSibling.lastElementChild.textContent=money(equityMax);
      sr.value=s.equity;setNumber(nr,s.equity);paintSlider(sr);
    }
    const slider=q('range-'+id),number=q('number-'+id);
    // Always synchronize both native controls, regardless of the event source.
    // In particular, double-click reset must move the actual range thumb.
    // v106: a window slider re-centres on a typed or reset value, or one stepped past its ends.
    if(origin!=='slider')anchorSlider(active,id,s[id],origin==='number-commit'||origin==='reset');
    slider.value=sliderDomValue(active,id,s[id]);
    setNumber(number,s[id]);
    if(sliderBands[active]?.[id])updateBandTag(active,id);
    updatePositionEcho();   // v127: R under a target set as a price, % under an amount, … follow every field
    if(active==='position'&&origin!=='quote')positionSymbol.paint();   // v136: a typed price says so next to its field
    updateResetControls(id);
    if(active==='savings'||active==='index')syncGoalPlanningUI();
    renderResults();
    saveState();
  }
  function renderComposition(){
    const s=states[active];
    // v138: not in position: the loss and the gain are its cards, and a bar of one against the other said them a third time.
    q('composition').hidden=active==='position';
    if(active==='position'){q('composition').innerHTML='';return;}
    let a=0,b=0,al='',bl='',negative=false;
    if(active==='mortgage'){
      a=Math.max(0,s.equity);b=Math.max(0,s.price-s.equity);al='הון עצמי';bl='מימון בנקאי';
    }else if(active==='loan'){
      const result=schedule(s.principal,s.rate,loanTermYears(s),s.extra);
      a=s.principal;b=Math.max(0,result.interest);al='קרן';bl='ריבית';
    }else if(active==='savings'||active==='index'){
      const r=futureValue(s,s.rate,active==='index'?s.fees:0,contributions[active]||[]);
      const gain=r.value-r.contributed;
      negative=gain<0;
      if(negative){a=Math.max(0,r.value);b=-gain;al='שווי נוכחי';bl='הפסד משוער';}
      else{a=Math.max(0,r.contributed);b=gain;al='הפקדות';bl='רווח משוער';}
    }else if(active==='position'){
      const p=positionPlan(s);
      a=p.loss;b=Math.max(0,p.gain);al='הפסד בסטופ';bl='רווח ביעד';
    }else if(active==='budget'){
      const annual=(advanced.budget.annualItems||[]).reduce((sum,e)=>sum+Number(e.amount||0),0)/12;
      const committed=s.housing+s.living+s.bills+s.spending+s.savings+annual;
      negative=committed>s.income;
      if(negative){a=s.income;b=committed-s.income;al='הכנסה';bl='חריגה';}
      else{a=committed;b=Math.max(0,s.income-committed);al='הוצאות וחיסכון';bl='יתרה פנויה';}
    }
    const total=Math.max(.001,a+b),aPct=100*a/total,bPct=100*b/total;
    q('composition').classList.toggle('is-negative',negative);
    q('composition').innerHTML=`<div class="composition-labels"><span><i class="comp-swatch comp-a"></i>${al} <b dir="ltr">${compactMoney(a)}</b></span><span><i class="comp-swatch comp-b"></i>${bl} <b dir="ltr">${compactMoney(b)}</b></span></div><div class="composition-track" role="img" aria-label="${al} ${money(a)}, ${bl} ${money(b)}"><div class="composition-part composition-a" style="width:${aPct}%"></div><div class="composition-part composition-b" style="width:${bPct}%"></div></div>`;
  }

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

  // The baseline mirrors the actual Reset button: user-configured slider reset
  // points, no scheduled savings deposits, and preserved advanced settings.
  function resetBaseline(tab){
    const values=Object.fromEntries(configs[tab].fields.map(f=>[f[0],getResetPoint(tab,f[0])]));
    if(tab==='mortgage'){
      values.equity=Math.min(values.equity,values.price);
      values.kind='first';
    }
    if(tab==='position'){values.market=states.position.market;values.fractional=states.position.fractional;for(const g of Object.values(positionModes))values[g.key]=states.position[g.key];} // choices, not sliders
    return values;
  }
  // v104: the position calculator's headline is a number of units, not shekels.
  function headlineText(tab,v){return tab==='position'?positionUnits(v):money(v);}
  function headlineValue(tab,s,events=[]){
    if(tab==='mortgage')return schedule(Math.max(0,s.price-s.equity),s.rate,s.years,s.extra).payment+advanced.mortgage.insurance;
    if(tab==='loan')return schedule(s.principal,s.rate,loanTermYears(s),s.extra).payment;
    if(tab==='position')return positionPlan(s).qty;
    if(tab==='savings'||tab==='index')return futureValue(s,s.rate,tab==='index'?s.fees:0,events).value;
    const annual=(advanced.budget.annualItems||[]).reduce((sum,item)=>sum+(Number(item.amount)||0),0)/12;
    return s.income-s.housing-s.bills-s.living-s.spending-s.savings-annual;
  }
  function secondaryMetric(){
    const s=states[active];
    if(active==='mortgage'){
      if(advanced.mortgage.income>0){
        const share=100*headlineValue(active,s)/advanced.mortgage.income;
        return {label:'יחס החזר להכנסה',value:pct(share),detail:'כולל ביטוח, לפי ההכנסה שהוגדרה'};
      }
      const required=s.price*(1-limits[s.kind]);
      return {label:'הון עצמי מינימלי',value:money(required),detail:'לפי תקרת המימון לסוג הנכס'};
    }
    if(active==='savings'){
      const r=futureValue(s,s.rate,0,contributions.savings||[],s.goal);
      if(goalIsActive('savings')&&goalPlans.savings.solve==='years')return {label:'משך החיסכון הנדרש',value:yearLabel(s.years),detail:'תקופת מינימום בחודשים לפי חישוב היעד הנעול'};
      if(r.reachedMonth===null)return {label:'זמן להשגת היעד',value:'לא הושג',detail:'בתקופת החיסכון שנבחרה'};
      if(r.reachedMonth===0)return {label:'זמן להשגת היעד',value:'כבר הושג',detail:'הסכום ההתחלתי מכסה את היעד'};
      return {label:'זמן להשגת היעד',value:Number((r.reachedMonth/12).toFixed(1)).toLocaleString('he-IL')+' שנים',detail:'בהנחת התשואה בסימולציה'};
    }
    if(active==='index'){
      const r=futureValue(s,s.rate,s.fees,contributions.index||[]),gain=r.value-r.contributed;
      if(goalIsActive('index'))return {label:'התקדמות ליעד',value:pct(s.goal>0?r.value/s.goal*100:0),detail:'שווי נומינלי לפני מס ביחס ליעד הנעול'};
      if(r.contributed<=0)return {label:'רווח לכל ₪1,000',value:'—',detail:'נדרשות הפקדות לחישוב היחס'};
      return {label:'רווח לכל ₪1,000',value:money(gain/r.contributed*1000),detail:'שקלים לכל ₪1,000 שהופקדו · לפני מס'};
    }
    if(active==='loan'){
      const r=schedule(s.principal,s.rate,loanTermYears(s),s.extra);
      return {label:'החזר לכל ₪1,000',value:money(1000*(s.principal+r.interest)/s.principal),detail:'סך החזר קרן וריבית לאורך התקופה'};
    }
    if(active==='position'){
      const p=positionPlan(s);
      if(!(p.qty>0))return {label:'יחס רווח לסיכון נטו',value:'—',detail:'אין כמות לקנייה בנתונים האלה'};
      return {label:'יחס רווח לסיכון נטו',value:'1 : '+Number(p.ratio.toFixed(2)),detail:'רווח ביעד מול הפסד בסטופ, אחרי עמלות'};
    }
    const annual=(advanced.budget.annualItems||[]).reduce((sum,item)=>sum+(Number(item.amount)||0),0)/12;
    const monthly=s.income-s.housing-s.bills-s.living-s.spending-s.savings-annual;
    return {label:monthly<0?'גירעון שנתי צפוי':'עודף שנתי צפוי',value:money(monthly*12),detail:'אם התקציב החודשי יישאר קבוע'};
  }
  function updateHeroSecondary(){
    const metric=secondaryMetric();
    q('heroSecondaryLabel').textContent=metric.label;
    q('heroSecondaryNumber').textContent=metric.value;
    q('heroSecondaryDesc').textContent=metric.detail;
    const current=headlineValue(active,states[active],contributions[active]||[]);
    const original=headlineValue(active,resetBaseline(active));
    const difference=current-original,units=active==='position',F=v=>headlineText(active,v);
    const nearlyEqual=Math.abs(difference)<(units?1e-9:.5);
    const delta=nearlyEqual?'ללא שינוי':(difference>0?'+':'−')+(units?positionUnits(Math.abs(difference)):Math.abs(difference)>=1000000?'₪'+compactMoney(Math.abs(difference)):money(Math.abs(difference)));
    const baseline=q('heroBaselineDelta');
    baseline.textContent=delta;
    baseline.classList.toggle('is-equal',nearlyEqual);
    q('heroBaseline').dataset.info='תרחיש הבסיס מבוסס על ערכי האיפוס שהגדרת לסליידרים · תוצאה בסיסית: '+F(original)+' · תוצאה נוכחית: '+F(current)+' · הפרש: '+F(difference);
    q('heroBaseline').setAttribute('aria-label','הפרש מתרחיש בסיס נבחר: '+(nearlyEqual?'ללא שינוי':F(difference)));
  }

  let currentStats=[];
  function show(mainLabel,mainValue,tag,description,stats,chartTitle,chartCaption,chartContent,chartBottom,insight,tone='info',status='מידע',mainAmount=null){
    q('heroLabel').textContent=mainLabel;q('heroNumber').textContent=mainValue;q('mobileLabel').textContent=mainLabel;q('mobileNumber').textContent=mainValue;q('heroTag').textContent=tag;q('heroDesc').textContent=description;
    let alt=q('heroCurrencyAlt');if(!alt){alt=document.createElement('small');alt.id='heroCurrencyAlt';alt.className='currency-alt hero-currency-alt';q('heroNumber').after(alt);}
    alt.textContent=Number.isFinite(mainAmount)?CurrencyView.other(mainAmount):'';alt.hidden=!alt.textContent;
    q('stats').innerHTML=stats.map(([label,value,mini,amount],i)=>{
      const other=Number.isFinite(amount)?CurrencyView.other(amount):'';
      return `<button type="button" class="stat" data-stat-index="${i}" aria-label="פרטים על ${escapeHtml(label)}"><div class="stat-label"><span class="stat-label-text">${label}</span><span class="formula-help" role="button" tabindex="0" data-formula="stat:${i}" aria-label="איך מחושב: ${escapeHtml(label)}" aria-expanded="false">?</span></div><div class="stat-number"><span class="stat-primary">${value}</span>${other?`<small class="currency-alt">${escapeHtml(other)}</small>`:''}</div>${mini?`<div class="stat-mini">${mini}</div>`:''}</button>`;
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
  let hoverChartModel=null;
  function lineChart(data,years,events=[],principalSeries=null){
    const values=data.length?data:[0];
    const compare=scenarioFor(active),other=scenarioOutput(active,compare);
    const horizon=Math.max(.01,years,other?.years||0);
    // Match SVG coordinates to the actual chart region so the plot fills it.
    const plot=q('chart').getBoundingClientRect();
    const w=Math.max(360,Math.round(plot.width)||600);
    const compact=window.matchMedia('(max-width:1050px)').matches;
    const h=compact?Math.max(225,Math.min(320,Math.round(w*.6))):
      Math.max(130,Math.min(document.documentElement.classList.contains('ui-brutal')?560:345,Math.round(plot.height)||240));   // v146: the bold look uses the free height
    const x0=34,x1=w-36,y0=h-38,y1=26;
    const risk=active==='index'&&riskSettings.enabled?riskEnvelope(states.index,events,riskSettings.volatility):null;
    riskLast=risk;
    const allValues=[...values,...(other?.series||[]),...(chartModes[active]&&principalSeries?principalSeries:[]),...(risk?.high||[])];
    const max=Math.max(1,...allValues)*1.14;
    const coords=(series,length)=>series.map((v,i)=>[x0+(x1-x0)*(length/horizon)*(i/Math.max(1,series.length-1)),y0-(Math.max(0,v)/max)*(y0-y1)]);
    const coord=coords(values,years);
    const linePath=points=>points.map((p,i)=>(i?'L':'M')+p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' ');
    const path=linePath(coord),last=coord.at(-1);
    const area=path+` L ${last[0]} ${y0} L ${coord[0][0]} ${y0} Z`;
    const axisColor='#c4b6a6';
    const baseline=`<line x1="${x0}" x2="${x1}" y1="${y0}" y2="${y0}" stroke="${axisColor}" stroke-width="1.35"/>`;
    const milestoneCount=Math.min(6,Math.max(4,Math.round(years/5)+3));
    // v146: in years, the marks fall on whole years (2, 4, 6 … rather than 1.7, 3.3); the loan keeps its months.
    const wholeStep=active!=='loan'&&years>=2?Math.max(1,Math.ceil(years/Math.max(1,milestoneCount-1))):0;
    const milestoneYears=wholeStep?[...Array.from({length:Math.floor(years/wholeStep)+1},(_,k)=>k*wholeStep),...(years%wholeStep>wholeStep*.5?[years]:[])]:null;
    const milestoneIndexes=(milestoneYears?[...new Set(milestoneYears.map(y=>Math.round((values.length-1)*y/years)))]:[...new Set(Array.from({length:milestoneCount},(_,step)=>Math.round((values.length-1)*step/Math.max(1,milestoneCount-1))))]).filter(i=>i>=0&&i<coord.length);
    const fmtYear=y=>Number(y.toFixed(1)).toLocaleString('en-US',{maximumFractionDigits:1});
    const axisMarkers=milestoneIndexes.map((i,idx)=>{
      const p=coord[i],v=values[i],x=p[0],actualYear=years*i/Math.max(1,values.length-1);
      // A slight teardrop thickening where an axis marker joins the baseline.
      // Zero vertical slope at its tips makes the point taper naturally into the line.
      const half=8.1,r=2.45;
      const shape=`M ${x-half} ${y0} C ${x-half*.45} ${y0}, ${x-half*.52} ${y0-r}, ${x} ${y0-r} C ${x+half*.52} ${y0-r}, ${x+half*.45} ${y0}, ${x+half} ${y0} C ${x+half*.45} ${y0}, ${x+half*.52} ${y0+r}, ${x} ${y0+r} C ${x-half*.52} ${y0+r}, ${x-half*.45} ${y0}, ${x-half} ${y0} Z`;
      if(i===0)return `<path d="${shape}" fill="${axisColor}"/>`;
      const yearText=fmtYear(actualYear),shiftX=-13,labelX=x+shiftX;
      const labelY=Math.max(14,p[1]-(22+(idx%2)*4));
      const connector=`M ${labelX} ${labelY+4} Q ${x-10} ${Math.max(10,labelY+1)} ${x} ${Math.max(10,p[1]-4)}`;
      const tooltip=`${active==='loan'?'חודש '+Math.round(actualYear*12):'שנה '+yearText} · ${active==='loan'?'יתרה':'שווי'} ${money(v)}`+(principalSeries?.[i]!==undefined?` · הפקדות ${money(principalSeries[i])} · רווח ${money(v-principalSeries[i])}`:'');
      return `<path d="${shape}" fill="${axisColor}"/><line x1="${x}" y1="${y0-4}" x2="${x}" y2="${Math.min(y0-6,p[1]+6)}" stroke="#d8cec0" stroke-width="1" stroke-dasharray="2.4 4.2" opacity=".95"/><path d="${connector}" fill="none" stroke="#bda68b" stroke-width="1.15" stroke-linecap="round" opacity=".9"/><text x="${labelX}" y="${labelY}" direction="ltr" text-anchor="end" fill="#7e7264" style="fill:var(--chart-ax-2,#7e7264)" font-size="10.5" font-family="Calibri, Carlito, Arial, sans-serif">${compactMoney(v)}</text><text x="${x}" y="${y0+19}" text-anchor="middle" fill="#968677" style="fill:var(--chart-ax,#968677)" font-size="10.5" font-family="Calibri, Carlito, Arial, sans-serif">${active==='loan'?Math.round(actualYear*12):yearText}</text><circle cx="${x}" cy="${p[1]}" r="11" opacity="0" fill="#fff" tabindex="0" role="img" aria-label="${tooltip}" data-tip="${tooltip}"/>`;
    }).join('');
    const eventDots=events.filter(e=>e.month<=years*12).map(e=>{
      const p=coord[e.month];if(!p)return '';
      const when=`שנה ${Math.floor((e.month-1)/12)+1}, חודש ${((e.month-1)%12)+1}`;
      const label=e.type==='monthly'?`שינוי הפקדה חודשית ל־${money(e.amount)}`:`הפקדה חד־פעמית של ${money(e.amount)}`;
      const tooltip=`${when} · ${label} · שווי משוער: ${money(values[e.month])}`;
      return `<circle cx="${p[0]}" cy="${p[1]}" r="5.3" fill="#fffdf9" stroke="var(--accent)" stroke-width="2"/><circle cx="${p[0]}" cy="${p[1]}" r="14" fill="transparent" tabindex="0" role="img" aria-label="${tooltip}" data-tip="${tooltip}"/>`;
    }).join('');
    const principalPath=chartModes[active]&&principalSeries?.length===values.length
      ?`<path d="${linePath(coords(principalSeries,years))}" fill="none" stroke="#af8d68" style="stroke:var(--s-dep,#af8d68)" stroke-width="2" stroke-dasharray="3 4" stroke-linecap="round" opacity=".95"/>`:'';
    const riskArea=risk?(()=>{
      const upper=risk.months.map((month,i)=>[x0+(x1-x0)*month/12/horizon,y0-Math.max(0,risk.high[i])/max*(y0-y1)]);
      const lower=risk.months.map((month,i)=>[x0+(x1-x0)*month/12/horizon,y0-Math.max(0,risk.low[i])/max*(y0-y1)]);
      const median=risk.months.map((month,i)=>[x0+(x1-x0)*month/12/horizon,y0-Math.max(0,risk.median[i])/max*(y0-y1)]);
      const outline=linePath(upper)+' '+lower.reverse().map(p=>'L'+p[0].toFixed(2)+' '+p[1].toFixed(2)).join(' ')+' Z';
      return '<path d="'+outline+'" fill="#7e9b86" opacity=".23"/>'+
        '<path d="'+linePath(median)+'" fill="none" stroke="#577666" stroke-width="1.8" stroke-dasharray="5 4" opacity=".85"/>';
    })():'';
    const otherPath=other?.series?`<path d="${linePath(coords(other.series,other.years))}" fill="none" stroke="#9a806c" stroke-width="2.2" stroke-dasharray="7 6" stroke-linecap="round" opacity=".78"/>`:'';
    hoverChartModel={values:[...values],years,horizon,x0,x1,y0,y1,max,
      principal:principalSeries?[...principalSeries]:null,
      events:events.map(e=>({...e})),risk:risk?{months:risk.months,low:risk.low,high:risk.high}:null,compare:other?.series?[...other.series]:null,compareYears:other?.years||0};
    return `<svg class="line-chart" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="גרף שינוי סכום לאורך זמן משמאל לימין"><defs><linearGradient id="lineFill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--accent)" stop-opacity=".15"/><stop offset="1" stop-color="var(--accent)" stop-opacity="0"/></linearGradient></defs><rect x="${x0}" y="${y1-12}" width="${x1-x0}" height="${y0-y1+26}" fill="transparent" pointer-events="all"/>${riskArea}<path d="${area}" fill="url(#lineFill)"/><path d="${path}" fill="none" stroke="var(--accent)" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>${principalPath}${otherPath}${baseline}${axisMarkers}${eventDots}<circle cx="${last[0]}" cy="${last[1]}" r="3.5" fill="var(--accent)" stroke="#fffdf9" stroke-width="1.5"/><g class="chart-cursor" style="display:none" pointer-events="none"><line class="chart-cursor-line" x1="0" y1="${y0}" x2="0" y2="${y0}" stroke="var(--accent)" stroke-opacity=".38" stroke-dasharray="3 4" stroke-width="1.25"/><circle class="chart-cursor-dot" cx="0" cy="${y0}" r="4.5" fill="var(--accent)" stroke="#fffdfa" stroke-width="2"/></g></svg><div class="chart-axis"><span>${active==='loan'?'חודשים':'שנים'}${chartModes[active]?' · קו מנוקד חום: סך הפקדות':''}${other?' · קו מקווקו: '+escapeHtml(compare.name):''}${risk?' · רצועה: טווח 10–90% מההדמיה':''}</span></div>`;
  }
  function budgetBars(items){hoverChartModel=null;
    const max=Math.max(1,...items.map(i=>i[1]))*1.15;
    const total=items.reduce((sum,item)=>sum+Math.max(0,item[1]),0);
    return `<div class="bar-chart">${items.map(([title,v,id],i)=>`<div class="bar-row" ${id?`data-budget-scale="${max}" data-budget-field="${id}" role="button" aria-label="עריכת ${escapeHtml(title)}"`:""} data-tip="${escapeHtml(title)}: ${money(v)} · ${pct(total?100*v/total:0)} מסך ההוצאות וההפקדות" tabindex="0"><div class="bar-name">${escapeHtml(title)}</div><div class="bar-track"><div class="bar-fill" style="width:${100*v/max}%;opacity:${1-i*.12}"></div></div><div class="bar-amount">${money(v)}</div></div>`).join('')}<div class="bar-chart-guide">גרירה לשינוי · לחיצה לעריכה</div></div>`;
  }

  // Stage 6: RTL cash-flow ribbon diagram; every band is derived from monthly budget fields.
  function budgetFlowChart(items,income){
    hoverChartModel=null;
    const chosen=items.map(([title,value,id],i)=>({title:String(title),value:Math.max(0,Number(value)||0),id:id||null,i})).filter(e=>e.value>0);
    const committed=chosen.reduce((sum,e)=>sum+e.value,0);
    const surplus=Math.max(0,income-committed),shortfall=Math.max(0,committed-income);
    if(surplus>0)chosen.push({title:'יתרה פנויה',value:surplus,id:null,i:chosen.length});
    const overall=Math.max(1,committed,income);
    const palette=['#97836c','#b29978','#81927b','#c0ab90','#ab8176','#72867f','#c5ba9f','#91a486'];
    let sourceY=21,destinationY=21;
    const spacing=5.5,totalHeight=154,available=Math.max(60,totalHeight-spacing*Math.max(0,chosen.length-1));
    const parts=chosen.map((item,i)=>{
      const thick=Math.max(1.1,item.value/overall*available);
      const sy=sourceY,dy=destinationY;
      sourceY+=thick;destinationY+=thick+spacing;
      const fill=palette[i%palette.length],title=escapeHtml(item.title),value=money(item.value);
      const path='M 507 '+sy+' C 380 '+sy+' 278 '+dy+' 157 '+dy+
        ' L 157 '+(dy+thick)+' C 278 '+(dy+thick)+' 380 '+(sy+thick)+' 507 '+(sy+thick)+' Z';
      const attr=item.id?' data-budget-field="'+item.id+'" tabindex="0" role="button" aria-label="ערוך '+title+'"':'';
      return '<g class="budget-flow-band"'+attr+' data-tip="'+title+': '+escapeHtml(value)+'">'+
        '<path d="'+path+'" fill="'+fill+'" opacity=".8"/>'+
        '<rect x="147" y="'+dy+'" width="10" height="'+thick+'" rx="1.5" fill="'+fill+'"/></g>';
    }).join('');
    const legend=chosen.map((item,i)=>
      '<div class="flow-legend-item"'+(item.id?' data-budget-field="'+item.id+'" tabindex="0" role="button"':'')+'>'+
      '<i style="background:'+palette[i%palette.length]+'"></i><span>'+escapeHtml(item.title)+'</span><strong>'+money(item.value)+'</strong></div>'
    ).join('');
    return '<div class="budget-flow">'+
      '<div class="budget-flow-head"><strong>הכנסה: '+money(income)+'</strong><span>'+(shortfall?'חריגה מההכנסה: '+money(shortfall):'יתרה פנויה: '+money(surplus))+'</span></div>'+
      '<svg viewBox="0 0 620 195" class="budget-flow-svg" role="group" aria-label="זרימת הכנסה להוצאות, חיסכון ויתרה פנויה" preserveAspectRatio="xMidYMid meet">'+
      '<text x="550" y="17" text-anchor="middle" direction="rtl" font-size="12" fill="#6b5e50">הכנסה</text>'+
      '<text x="120" y="17" text-anchor="middle" direction="rtl" font-size="12" fill="#6b5e50">חלוקה</text>'+
      parts+'<rect x="507" y="21" width="16" height="'+Math.max(1,sourceY-21)+'" rx="3" fill="var(--accent)"/>'+
      '</svg><div class="flow-legend">'+legend+'</div>'+
      '<div class="bar-chart-guide">לחיצה לעריכה</div></div>';
  }
  function renderResults(){
    const s=states[active];
    if(active==='mortgage'){
      const p=Math.max(0,s.price-s.equity),res=schedule(p,s.rate,s.years,s.extra),base=schedule(p,s.rate,s.years,0);
      const ltv=100*p/s.price,cap=limits[s.kind],shortage=Math.max(0,s.price*(1-cap)-s.equity);
      const insurance=advanced.mortgage.insurance,oneTime=advanced.mortgage.purchaseCosts;
      const yearsActual=res.months/12,yearsSaved=Math.max(0,(base.months-res.months)/12);
      const message=shortage>0?`שימו לב: שיעור המימון הוא ${pct(ltv)}. בהנחת תקרת מימון של ${pct(cap*100)}, חסרים עוד ${money(shortage)} בהון העצמי (לפני הוצאות רכישה).`:`שיעור המימון הוא ${pct(ltv)} — בתוך תקרת המימון של ${pct(cap*100)} שנבחרה. עדיין נדרש אישור בנק ובדיקת כושר החזר.`;
      show('החזר חודשי צפוי',money(res.payment+insurance),'משכנתא',`תשלום בסיסי ${money(res.base)} ${s.extra>0?`+ תוספת ${money(s.extra)}`:''}${insurance?` + ביטוח ${money(insurance)}`:''} בכל חודש.`,[
        ['סכום המשכנתא',money(p),'מחיר הנכס פחות ההון העצמי',p],['סך הריבית',money(res.interest),'בהנחת ריבית קבועה',res.interest],['שיעור מימון',pct(ltv),'מסך מחיר הדירה'],['משך החזר בפועל',`${Number(yearsActual.toFixed(1))} שנים`,yearsSaved?`קיצור של ${Number(yearsSaved.toFixed(1))} שנים`:'ללא פירעון מוקדם']
      ],'יתרת המשכנתא לאורך זמן','סימולציית יתרת קרן',lineChart(res.monthlySeries,yearsActual),`סך ההחזרים הכולל: ${money(p+res.interest+insurance*res.months)}. ${oneTime?`הוצאות רכישה נוספות: ${money(oneTime)}. `:''}${insurance?`ביטוח חודשי: ${money(insurance)}. `:''}${advanced.mortgage.stressRise?`אם הריבית הייתה עולה ב־${pct(advanced.mortgage.stressRise)} נקודות אחוז, ההחזר הבסיסי היה ${money(annuity(p,s.rate+advanced.mortgage.stressRise,s.years*12))}. `:''}${s.extra>0?`חיסכון ריבית לעומת ללא תוספת: ${money(base.interest-res.interest)}.`:''}`,message,shortage>0||advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.4?'warn':advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.3?'info':'good',shortage>0?'חסר הון עצמי':advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.4?'יחס החזר גבוה':advanced.mortgage.income>0&&(res.payment+insurance)/advanced.mortgage.income>.3?'בדקו כושר החזר':'בטווח המימון',res.payment+insurance);
    }else if(active==='savings'){
      const events=contributions.savings;
      const r=futureValue(s,s.rate,0,events,s.goal),gain=r.value-r.contributed;
      const reached=r.reachedMonth;
      const activeCount=events.filter(e=>e.month<=s.years*12).length;
      show('סכום החיסכון בסוף התקופה',money(r.value),'חיסכון',`תחזית אחרי ${s.years} שנות חיסכון בריבית שנתית של ${pct(s.rate)}.`,[
        ['כסף שהפקדתם',money(r.contributed),'כולל סכום התחלתי',r.contributed],['רווחים מריבית',money(gain),'ריבית דריבית',gain],['שיעור הרווח מסך הצבירה',pct(r.value?gain/r.value*100:0),'ללא מס ועמלות'],['פער מיעד החיסכון',money(Math.abs(s.goal-r.value)),s.goal<=r.value?'מעל היעד':'חסרים ליעד',Math.abs(s.goal-r.value)]
      ],'איך החיסכון גדל','צבירה שנתית',lineChart(r.monthlySeries,s.years,events,r.contributionSeries),`הפקדה חודשית התחלתית: ${money(s.monthly)}${activeCount?` · ${activeCount} שינויים עתידיים`:''}. סך הרווח המחושב: ${money(gain)}.`,reached===null?`בסימולציה הנוכחית לא מגיעים ליעד של ${money(s.goal)} בתוך ${s.years} שנים. הגדלת ההפקדה או משך החיסכון יכולה לשנות זאת.`:reached===0?'הסכום ההתחלתי כבר מכסה את יעד החיסכון שהגדרתם.':`את יעד החיסכון של ${money(s.goal)} צפויים להגיע אחרי כ־${(reached/12).toFixed(1)} שנים, בהנחה שהתשואה נשמרת.`,goalIsActive()&&!goalFeedback.savings?.reached?'warn':reached===null?'warn':'good',goalIsActive()?goalFeedback.savings?.reached?'יעד נעול והושג':'יעד מחוץ לטווח':reached===null?'מתחת ליעד':'יעד מושג',r.value);
    }else if(active==='index'){
      const events=contributions.index;
      const r=futureValue(s,s.rate,s.fees,events),real=r.value/Math.pow(1+s.inflation/100,s.years),gain=r.value-r.contributed;
      const taxBasis=Math.max(r.contributed,r.inflationBasis||r.contributed),estimatedTax=advanced.index.taxEnabled?Math.max(0,r.value-taxBasis)*advanced.index.taxRate/100:0;
      const low=futureValue(s,s.rate-3,s.fees,events).value,high=futureValue(s,s.rate+3,s.fees,events).value;
      const activeCount=events.filter(e=>e.month<=s.years*12).length;
      show('שווי תיק',money(r.value),'S&P 500',`סימולציה לפי תשואה שנתית של ${pct(s.rate)} לפני דמי ניהול${goalIsActive()?' · יעד נעול '+money(s.goal):''}.`,[
        ['סך ההפקדות',money(r.contributed),'הפקדות',r.contributed],['רווח / הפסד נומינלי',money(gain),'לפני מס',gain],['שווי בכסף של היום',money(real),`בהנחת אינפלציה של ${pct(s.inflation)}`,real],[advanced.index.taxEnabled?'נטו לאחר מס משוער':'עלות השפעת דמי ניהול',money(advanced.index.taxEnabled?r.value-estimatedTax:futureValue(s,s.rate,0,events).value-r.value),advanced.index.taxEnabled?'מס משוער: '+money(estimatedTax):'עלות דמי הניהול']
      ],'צמיחת התיק','תשואה קבועה',lineChart(r.monthlySeries,s.years,events,r.contributionSeries),`${advanced.index.taxEnabled?`מס משוער: ${money(estimatedTax)} · `:''}${activeCount?`${activeCount} שינויים בהפקדות · `:''}תרחיש של תשואה נמוכה ב־3 נקודות אחוז: ${money(low)} · גבוהה ב־3 נקודות: ${money(high)}.`,`התשואה אינה קבועה. קיימים סיכוני ירידות ומטבע; זו סימולציה, לא תחזית.`,goalIsActive()&&!goalFeedback.index?.reached?'warn':gain<0?'warn':'info',goalIsActive()?goalFeedback.index?.reached?'יעד נעול והושג':'יעד מחוץ לטווח':gain<0?'תרחיש הפסד':'השקעה',r.value);
    }else if(active==='loan'){
      const r=schedule(s.principal,s.rate,loanTermYears(s),s.extra),base=schedule(s.principal,s.rate,loanTermYears(s),0),saved=base.interest-r.interest;
      show('החזר חודשי כולל',money(r.payment),'הלוואה',`החזר בסיסי ${money(r.base)} ${s.extra>0?`+ ${money(s.extra)} להקדמת פירעון`:''}.`,[
        ['סך הריבית',money(r.interest),'עלות המימון',r.interest],['סה״כ החזרים',money(s.principal+r.interest),'קרן וריבית',s.principal+r.interest],['זמן לסיום',`${count(r.months)} חודשים`,'בכפוף לתשלומים שהוגדרו'],['חיסכון בריבית',money(saved),'ללא עמלות פירעון מוקדם',saved]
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
        ['הפסד בסטופ',money(p.loss),none?'אין כמות לקנייה':`כולל עמלות ${M(p.fees)}`,p.loss],
        ['נקודת איזון',positionPrice(p.breakeven,p.sign),none?'אין כמות לקנייה':`${L('+'+positionPct(be))} מהכניסה · אחרי עמלות`],
        ['רווח ביעד',money(p.gain),none?'אין כמות לקנייה':`${L((gainPct<0?'−':'+')+positionPct(Math.abs(gainPct)))} לתיק · ${L(positionR(p.rr))}`,p.gain]   // v127: R in sight however the target is set
      ],...(positionGuidesOn()?['מדדים ונוסחאות','כללי אצבע',positionGuidesHtml(p)]:['סטופ, כניסה ויעד','',positionLadder(p)]),
      !none&&p.unused>=1?`מהסיכון המתוכנן (${M(p.budget)}) נשארו ${M(p.unused)} לא מנוצלים${p.limit==='cap'?', בגלל התקרה':', בגלל עיגול הכמות'}`:'',
      reason,none?'warn':p.limit==='cap'?'info':'good',none?(p.limit==='fees'?'עמלות גבוהות':'אין כמות'):p.limit==='cap'?'מוגבל בתקרה':'לפי הסיכון שהגדרת');
    }else{
      const annualMonthly=advanced.budget.annualItems.reduce((sum,item)=>sum+item.amount,0)/12;
      const expenses=s.housing+s.bills+s.living+s.spending+annualMonthly,left=s.income-expenses-s.savings;
      const housingShare=s.income?s.housing/s.income*100:0,saveShare=s.income?s.savings/s.income*100:0;
      show(left>=0?'יתרה פנויה בסוף החודש':'גירעון חודשי',money(left),'תקציב',left>=0?'הכנסה פחות הוצאות וחיסכון.':'הוצאות וחיסכון מעל ההכנסה.',[
        ['הוצאות',money(expenses),'ללא חיסכון',expenses],['חיסכון שנתי',money(s.savings*12),'בקצב קבוע',s.savings*12],['דיור מסך ההכנסה',pct(housingShare),'דיור'],['שיעור החיסכון',pct(saveShare),'מהנטו']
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
  // Future contribution planner; each calculator has an independent timeline.
  let plannerType='monthly',editingEventId=null,plannerFrom=null;
  const scheduleOverlay=q('scheduleOverlay');
  const scheduleYear=q('scheduleYear'),scheduleMonth=q('scheduleMonth');
  for(let year=1;year<=80;year++)scheduleYear.add(new Option(`שנה ${year}`,String(year)));
  for(let month=1;month<=12;month++)scheduleMonth.add(new Option(`חודש ${month}`,String(month)));
  const scheduleAmount=q('scheduleAmount'),scheduleRange=q('scheduleRange');
  const scheduleError=q('scheduleError');
  function setPlannerError(message=''){
    scheduleError.hidden=!message;
    scheduleError.textContent=message;
  }
  function setPlannerType(type){
    plannerType=type;
    document.querySelectorAll('.schedule-type-btn').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.kind===type)));
    q('scheduleAmountLabel').textContent=type==='monthly'?'סכום חודשי חדש (₪)':'סכום חד־פעמי (₪)';
    scheduleAmount.step=type==='monthly'?'250':'5000';
    scheduleRange.step=scheduleAmount.step;
    scheduleRange.max=String(Math.max(type==='monthly'?50000:1000000,Math.ceil(Number(scheduleAmount.value)/Number(scheduleRange.step))*Number(scheduleRange.step)));
    scheduleRange.value=String(clamp(Number(scheduleAmount.value)||0,0,Number(scheduleRange.max)));
    paintSlider(scheduleRange);
    q('scheduleHelp').textContent=type==='monthly'?'מהחודש שנבחר ההפקדה החודשית תשתנה לסכום החדש. אפשר להגדיר שינוי נוסף בהמשך.':'סכום נוסף שיופקד רק בסוף החודש שבחרת, מלבד ההפקדה החודשית הרגילה.';
    setPlannerError();
  }
  function resetPlannerForm(){
    editingEventId=null;
    scheduleYear.value=String(Math.min(states[active].years,6));
    scheduleMonth.value='1';
    scheduleAmount.value=String(states[active].monthly);
    setPlannerType('monthly');
    q('scheduleSubmit').textContent='הוסף שינוי';
    q('scheduleCancel').hidden=true;
  }
  function sortedEvents(tab){return [...contributions[tab]].sort((a,b)=>a.month-b.month || (a.type==='monthly'?-1:1));}
  function renderPlannerList(){
    const events=sortedEvents(plannerFrom);
    q('scheduleExistingCount').textContent=`${events.length} שינויים`;
    if(!events.length){q('scheduleList').innerHTML='<div class="schedule-empty">עדיין לא הוגדרו שינויים עתידיים</div>';return;}
    const horizon=states[plannerFrom].years*12;
    q('scheduleList').innerHTML=events.map(e=>{
      const year=Math.floor((e.month-1)/12)+1,month=(e.month-1)%12+1;
      return `<div class="schedule-entry"><div class="schedule-entry-main"><div class="schedule-entry-title">${e.type==='monthly'?'הפקדה חודשית חדשה':'הפקדה חד־פעמית'} · ${money(e.amount)}</div><div class="schedule-entry-meta">שנה ${year}, חודש ${month} · חודש ${e.month} לתוכנית ${e.month>horizon?'<span class="schedule-entry-outside">· מחוץ לתקופה</span>':''}</div></div><div class="schedule-entry-actions"><button type="button" data-action="edit" data-id="${e.id}">ערוך</button><button type="button" data-action="delete" data-id="${e.id}">מחק</button></div></div>`;
    }).join('');
  }
  function openPlanner(){
    if(active!=='savings' && active!=='index')return;
    plannerFrom=active;
    resetPlannerForm();
    renderPlannerList();
    scheduleOverlay.hidden=false;
    document.body.classList.add('schedule-open');
    q('scheduleClose').focus();
  }
  function closePlanner(){
    scheduleOverlay.hidden=true;
    document.body.classList.remove('schedule-open');
    plannerFrom=null;
    if(q('scheduleToggle').offsetParent!==null)q('scheduleToggle').focus();
  }
  function updateContributionUI(){
    if(active==='savings'||active==='index')q('scheduleCount').textContent=contributions[active].length||'';
    if(goalIsActive()){goalSolver(active);syncGoalPlanningUI();}
    renderResults();
    saveState();
  }
  function savePlannerEvent(){
    if(!plannerFrom)return;
    const year=Number(scheduleYear.value),monthOfYear=Number(scheduleMonth.value);
    const month=(year-1)*12+monthOfYear,amount=Number(scheduleAmount.value);
    if(!Number.isFinite(amount)||amount<0||amount>10000000||scheduleAmount.value==='')return setPlannerError('נא להזין סכום תקין בין 0 ל־10,000,000 ₪.');
    if(month>states[plannerFrom].years*12)return setPlannerError('התאריך שבחרת נמצא אחרי סוף התקופה. אפשר להאריך את תקופת החיסכון במחשבון.');
    const entries=contributions[plannerFrom];
    if(plannerType==='monthly' && entries.some(e=>e.type==='monthly' && e.month===month && e.id!==editingEventId))return setPlannerError('כבר קיים שינוי בהפקדה החודשית במועד הזה. אפשר לערוך אותו ברשימה.');
    if(editingEventId){
      const item=entries.find(e=>e.id===editingEventId);
      if(item)Object.assign(item,{type:plannerType,month,amount});
    } else {
      entries.push({id:'e-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),type:plannerType,month,amount});
    }
    resetPlannerForm();
    renderPlannerList();
    updateContributionUI();
  }
  function editPlannerEvent(id){
    const event=contributions[plannerFrom].find(e=>e.id===id);
    if(!event)return;
    editingEventId=id;
    scheduleYear.value=String(Math.floor((event.month-1)/12)+1);
    scheduleMonth.value=String((event.month-1)%12+1);
    scheduleAmount.value=String(event.amount);
    setPlannerType(event.type);
    q('scheduleSubmit').textContent='שמור שינוי';
    q('scheduleCancel').hidden=false;
    scheduleAmount.focus();
  }
  q('scheduleToggle').addEventListener('click',openPlanner);
  q('scheduleClose').addEventListener('click',closePlanner);
  scheduleOverlay.addEventListener('pointerdown',e=>{if(e.target===scheduleOverlay)closePlanner();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape' && !scheduleOverlay.hidden){e.stopPropagation();closePlanner();}});
  document.querySelectorAll('.schedule-type-btn').forEach(btn=>btn.addEventListener('click',()=>{
    scheduleAmount.value=String(btn.dataset.kind==='monthly'?states[plannerFrom].monthly:25000);
    setPlannerType(btn.dataset.kind);
  }));
  scheduleAmount.addEventListener('input',()=>{
    const val=Number(scheduleAmount.value)||0,step=Number(scheduleRange.step);
    scheduleRange.max=String(Math.max(plannerType==='monthly'?50000:1000000,Math.ceil(val/step)*step));
    scheduleRange.value=String(val);paintSlider(scheduleRange);setPlannerError();
  });
  scheduleRange.addEventListener('input',()=>{scheduleAmount.value=scheduleRange.value;paintSlider(scheduleRange);setPlannerError();});
  configureTouchSlider(scheduleRange);
  q('scheduleSubmit').addEventListener('click',savePlannerEvent);
  q('scheduleCancel').addEventListener('click',resetPlannerForm);
  q('scheduleList').addEventListener('click',e=>{
    const btn=e.target.closest('button[data-action]');if(!btn||!plannerFrom)return;
    const id=btn.dataset.id;
    if(btn.dataset.action==='edit')editPlannerEvent(id);
    if(btn.dataset.action==='delete'){
      contributions[plannerFrom]=contributions[plannerFrom].filter(e=>e.id!==id);
      if(editingEventId===id)resetPlannerForm();
      renderPlannerList();updateContributionUI();
    }
  });
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  // v111: also off when "תנועה מופחתת" is chosen in the settings (html.calm-motion, 98-settings.js).
  const motionAllowed=()=>!reduceMotion.matches&&!document.documentElement.classList.contains('calm-motion');
  function rectMap(elements){
    return new Map([...elements].map(el=>[el,el.getBoundingClientRect()]));
  }
  function flipElements(before,elements,direction='y'){
    if(!motionAllowed())return;
    for(const el of elements){
      const from=before.get(el),to=el.getBoundingClientRect();
      if(!from)continue;
      const dx=from.left-to.left,dy=from.top-to.top;
      if(Math.abs(dx)<.5 && Math.abs(dy)<.5)continue;
      el.getAnimations().forEach(animation=>{if(animation.effect?.getKeyframes()?.some(f=>f.transform))animation.cancel();});
      el.animate([
        {transform:`translate3d(${dx}px, ${dy}px, 0)`},
        {transform:'translate3d(0,0,0)'}
      ],{duration:direction==='x'?240:210,easing:'cubic-bezier(.22,1,.36,1)'});
    }
  }

  // v117 · A change of screen fades: what is on show fades out, the change is made, and the new screen fades in (opacity only,
  // which the compositor plays), instead of a cut followed by a flash. One lane per place: a second tap while the first
  // is still fading out makes the first change at once and fades out from wherever the screen is.
  const FADE_OUT={duration:130,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'};
  const FADE_IN={duration:280,easing:'cubic-bezier(.22,1,.36,1)'};
  // v133 · Fades come into focus again: what leaves softens into a blur and what arrives sharpens from one (v128 had made them
  // opacity only). blurIn: something that arrives in place (prices that were loading) sharpens from dim.
  const BLUR_IN='blur(6px)',BLUR_OUT='blur(4px)';
  function blurIn(list){
    if(!motionAllowed())return;
    for(const el of shownEls(list))el.animate([{opacity:.25,filter:BLUR_IN},{opacity:1,filter:'blur(0)'}],FADE_IN);
  }
  const fadeLanes=new Map();
  const shownEls=list=>[].concat(list||[]).filter(el=>el&&el.isConnected&&el.getClientRects().length);
  function fadeIn(list){
    if(!motionAllowed())return;
    for(const el of shownEls(list))el.animate([{opacity:0,filter:BLUR_IN},{opacity:1,filter:'blur(0)'}],FADE_IN);
  }
  function fadeSwap(lane,outList,change,inList){
    const prev=fadeLanes.get(lane);
    if(prev)prev.run(false);                       // the first change is made; its fade-out stays until the new one starts
    const els=shownEls(typeof outList==='function'?outList():outList);
    if(!motionAllowed()||!els.length){
      prev?.cancel();change();
      if(prev)fadeIn(typeof inList==='function'?inList():(inList||els));
      return;
    }
    const outs=els.map(el=>{const from=getComputedStyle(el).opacity;return el.animate([{opacity:from,filter:'blur(0)'},{opacity:0,filter:BLUR_OUT}],FADE_OUT);});
    prev?.cancel();
    let done=false;
    const entry={
      run(show=true){
        if(done)return;done=true;
        if(fadeLanes.get(lane)===entry)fadeLanes.delete(lane);
        change();
        if(!show)return;
        fadeIn(typeof inList==='function'?inList():(inList||els));
        entry.cancel();
      },
      cancel(){outs.forEach(a=>a.cancel());}
    };
    fadeLanes.set(lane,entry);
    outs[0].finished.then(()=>entry.run(true),()=>{});
  }

  // v117 · Rows that open or close slide: the height goes from what it was to what it is (or to 0), so what is below moves
  // down or up with it instead of jumping. foldOpen: the change is made first, then each row grows from its old height.
  // foldClose: each row shrinks to 0 and fades, then the change is made. The phone styles give these boxes heights with
  // !important, which an animation cannot override, so the height is played here as an inline !important style, frame by
  // frame (a few rows for a quarter of a second); the fade is an opacity animation. A box being folded has data-folding.
  const FOLD_MS=240,foldEase=p=>1-Math.pow(1-p,4),foldRuns=new WeakMap();
  const FOLD_PROPS=['height','flex-basis','min-height','max-height','overflow','padding-top','padding-bottom','margin-top','margin-bottom'];
  function foldTween(el,from,to,ms,done){
    foldRuns.get(el)?.stop(false);
    const s=el.style,saved=FOLD_PROPS.map(p=>[p,s.getPropertyValue(p),s.getPropertyPriority(p)]);
    const set=(p,v)=>s.setProperty(p,v,'important');
    let live=true;
    const restore=()=>{for(const [p,v,pr] of saved){if(v)s.setProperty(p,v,pr);else s.removeProperty(p);}el.removeAttribute('data-folding');};
    const run={stop(finish){if(!live)return;live=false;foldRuns.delete(el);restore();if(finish!==false)done?.();}};
    foldRuns.set(el,run);el.setAttribute('data-folding','');
    set('overflow','clip');set('min-height','0px');set('max-height','none');
    const frame=p=>{
      const e=foldEase(p),h=from.h+(to.h-from.h)*e;
      set('height',h+'px');set('flex-basis',h+'px');
      for(const k of ['padding-top','padding-bottom','margin-top','margin-bottom'])if(from[k]!==undefined)set(k,(from[k]+(to[k]-from[k])*e)+'px');
    };
    frame(0);
    const t0=performance.now();
    const step=now=>{if(!live)return;const p=Math.min(1,(now-t0)/ms);frame(p);if(p<1)requestAnimationFrame(step);else run.stop();};
    requestAnimationFrame(step);
    return run;
  }
  function foldOpen(list,change,before){
    const els=[].concat(list||[]).filter(Boolean);
    for(const el of els)foldRuns.get(el)?.stop(false);
    const from=before||new Map(els.map(el=>[el,el.getClientRects().length?el.getBoundingClientRect().height:0]));
    change();
    if(!motionAllowed())return;
    for(const el of els){
      if(!el.isConnected||!el.getClientRects().length)continue;
      const h0=from.get(el)??0,h1=el.getBoundingClientRect().height;
      if(Math.abs(h1-h0)<1)continue;
      foldTween(el,{h:h0},{h:h1},FOLD_MS);
      if(!h0)el.animate([{opacity:0},{opacity:1}],{duration:FOLD_MS,easing:'ease-out'});
    }
  }
  function foldClose(list,change){
    const els=[].concat(list||[]).filter(el=>el&&el.isConnected&&el.getClientRects().length);
    if(!motionAllowed()||!els.length){change();return Promise.resolve();}
    const px=v=>parseFloat(v)||0;
    return Promise.all(els.map(el=>new Promise(res=>{
      const cs=getComputedStyle(el);
      const from={h:el.getBoundingClientRect().height,'padding-top':px(cs.paddingTop),'padding-bottom':px(cs.paddingBottom),'margin-top':px(cs.marginTop),'margin-bottom':px(cs.marginBottom)};
      const to={h:0,'padding-top':0,'padding-bottom':0,'margin-top':0,'margin-bottom':0};
      // box-sizing: the height played is the border box, so the padding goes with it
      if(cs.boxSizing!=='border-box')from.h-=from['padding-top']+from['padding-bottom']+px(cs.borderTopWidth)+px(cs.borderBottomWidth);
      const fade=el.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease-in',fill:'forwards'});
      foldTween(el,from,to,200,()=>{res(fade);});
      // stopped early (another fold of the same box): the change still comes
      setTimeout(()=>res(fade),400);
    }))).then(fades=>{
      change();
      // the box is hidden by the change now; its inline styles go back once it is gone
      for(const el of els)foldRuns.get(el)?.stop(false);
      fades.forEach(a=>a.cancel());
    });
  }
  function compactTabName(value){
    return value==='השקעה ב־S&P 500'?'S&P 500':value==='תקציב חודשי'?'תקציב':value==='כניסה לפוזיציה'?'פוזיציה':value;
  }
  // Direct manipulation: each tab has its own grip and inline edit control.
  // No extra arrangement menu or nested editable input inside a button.
  const tabList=q('tabList');
  for(const btn of [...tabList.querySelectorAll('.tab')]){
    const id=btn.dataset.tab;
    const slot=document.createElement('div');
    slot.className='tab-slot';slot.dataset.tab=id;slot.setAttribute('role','presentation');
    const label=document.createElement('span');label.className='tab-label';
    label.textContent=compactTabName(tabLabels[id]);btn.replaceChildren(label);
    const grip=document.createElement('button');grip.type='button';grip.className='tab-grip';
    grip.textContent='⠿';grip.title='גרור כדי לשנות סדר · חצים במקלדת';
    const edit=document.createElement('button');edit.type='button';edit.className='tab-rename';
    edit.dataset.renameTab=id;edit.textContent='✎';edit.title='שנה שם לשונית';
    slot.append(btn,grip,edit);
    tabList.appendChild(slot);
  }
  function refreshTabLabels(){
    for(const slot of tabList.querySelectorAll('.tab-slot')){
      const tab=slot.dataset.tab;
      slot.querySelector('.tab-label').textContent=compactTabName(tabLabels[tab]);
      slot.querySelector('.tab-rename').setAttribute('aria-label','שנה שם '+tabLabels[tab]);
      slot.querySelector('.tab-grip').setAttribute('aria-label','גרור לסידור '+tabLabels[tab]+' או השתמש בחצים');
    }
  }
  function applyTabOrder(animate=false){
    const slots=[...tabList.querySelectorAll(':scope > .tab-slot')];
    if(slots.every((el,i)=>el.dataset.tab===tabOrder[i]))return;
    const before=animate?rectMap(slots):null;
    const existing=Object.fromEntries(slots.map(el=>[el.dataset.tab,el]));
    tabOrder.forEach(tab=>tabList.appendChild(existing[tab]));
    if(before)flipElements(before,slots,'x');
  }
  // Browser RTL layouts visually proceed right-to-left, so ArrowLeft advances to the next tab.
  function moveDirectTab(id,delta){
    const from=tabOrder.indexOf(id),to=from+delta;
    if(from<0||to<0||to>=tabOrder.length)return;
    tabOrder.splice(from,1);tabOrder.splice(to,0,id);
    applyTabOrder(true);saveState();
  }
  let tabSort=null;
  function finishTabSort(cancel=false){
    if(!tabSort)return;
    const drag=tabSort;tabSort=null;
    document.body.classList.remove('sorting-active');
    drag.ghost?.remove();drag.slot.classList.remove('is-placeholder');
    try{if(tabList.hasPointerCapture(drag.pointerId))tabList.releasePointerCapture(drag.pointerId);}catch(e){}
    if(cancel){tabOrder=[...drag.oldOrder];applyTabOrder(true);}
    else if(drag.started){tabOrder=[...tabList.querySelectorAll(':scope > .tab-slot')].map(x=>x.dataset.tab);saveState();}
  }
  tabList.addEventListener('pointerdown',e=>{
    const grip=e.target.closest('.tab-grip');
    if(!grip||e.button!==0||tabSort)return;
    const slot=grip.closest('.tab-slot');
    tabSort={slot,pointerId:e.pointerId,x:e.clientX,y:e.clientY,
      box:slot.getBoundingClientRect(),oldOrder:[...tabOrder],started:false,ghost:null};
    tabList.setPointerCapture(e.pointerId);
  });
  tabList.addEventListener('pointermove',e=>{
    const drag=tabSort;
    if(!drag||drag.pointerId!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.started){
      if(Math.hypot(dx,dy)<5)return;
      drag.started=true;
      const ghost=drag.slot.cloneNode(true);
      ghost.classList.add('tab-sort-ghost');ghost.setAttribute('aria-hidden','true');
      ghost.style.left=drag.box.left+'px';ghost.style.top=drag.box.top+'px';
      ghost.style.width=drag.box.width+'px';ghost.style.height=drag.box.height+'px';
      document.body.appendChild(ghost);drag.ghost=ghost;
      drag.slot.classList.add('is-placeholder');
      document.body.classList.add('sorting-active');
    }
    e.preventDefault();
    drag.ghost.style.transform=`translate3d(${dx}px,${dy}px,0) scale(1.025)`;
    const others=[...tabList.querySelectorAll(':scope > .tab-slot')].filter(el=>el!==drag.slot);
    const target=others.find(el=>{
      const r=el.getBoundingClientRect();
      return e.clientX>r.left+r.width/2;
    })||null;
    // In RTL, appendChild puts the dragged tab at the far left end.
    if(drag.slot.nextElementSibling!==target){
      const before=rectMap([...others,drag.slot]);
      tabList.insertBefore(drag.slot,target);
      flipElements(before,others,'x');
    }
  });
  tabList.addEventListener('pointerup',e=>{if(tabSort&&e.pointerId===tabSort.pointerId)finishTabSort();});
  tabList.addEventListener('pointercancel',e=>{if(tabSort&&e.pointerId===tabSort.pointerId)finishTabSort(true);});
  tabList.addEventListener('lostpointercapture',()=>{if(tabSort)finishTabSort();});
  tabList.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&tabSort){e.preventDefault();finishTabSort(true);return;}
    if(!e.target.matches('.tab-grip'))return;
    if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
    e.preventDefault();
    moveDirectTab(e.target.closest('.tab-slot').dataset.tab,e.key==='ArrowLeft'?1:-1);
    e.target.focus({preventScroll:true});
  });
  function editInline(host,oldText,onSave,cls='field-inline-edit',limit=65){
    if(host.dataset.editing)return;
    host.dataset.editing='true';
    const input=document.createElement('input');input.type='text';input.maxLength=limit;
    input.className=cls;input.value=oldText;input.setAttribute('aria-label','עריכת כותרת');
    host.replaceWith(input);
    let done=false;
    function finish(save){
      if(done)return;done=true;
      input.replaceWith(host);delete host.dataset.editing;
      const value=input.value.trim();
      if(save&&value)onSave(value);
    }
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();finish(true);}
      else if(e.key==='Escape'){e.preventDefault();finish(false);}
      e.stopPropagation();
    });
    input.addEventListener('blur',()=>finish(true));
    input.focus();input.select();
  }
  function renameTab(id){
    const slot=tabList.querySelector(`.tab-slot[data-tab="${id}"]`);
    if(!slot||slot.querySelector('.tab-inline-edit'))return;
    const input=document.createElement('input');
    input.className='tab-inline-edit';input.type='text';input.maxLength=50;
    input.value=tabLabels[id];input.setAttribute('aria-label','עריכת שם לשונית');
    slot.classList.add('is-editing');slot.appendChild(input);
    let done=false;
    function finish(commit){
      if(done)return;done=true;
      const value=input.value.trim();
      input.remove();slot.classList.remove('is-editing');
      if(commit&&value){tabLabels[id]=value;refreshTabLabels();renderNotes();saveState();}
    }
    input.addEventListener('keydown',e=>{
      if(e.key==='Enter'){e.preventDefault();finish(true);}
      if(e.key==='Escape'){e.preventDefault();finish(false);}
      e.stopPropagation();
    });
    input.addEventListener('blur',()=>finish(true));
    input.focus();input.select();
  }
  tabList.addEventListener('click',e=>{
    const edit=e.target.closest('[data-rename-tab]');
    if(edit){e.stopPropagation();renameTab(edit.dataset.renameTab);}
  });
  tabList.addEventListener('dblclick',e=>{
    const btn=e.target.closest('.tab');
    if(btn){e.preventDefault();renameTab(btn.dataset.tab);}
  });
  q('controlsBody').addEventListener('click',e=>{
    const edit=e.target.closest('[data-rename-field]');if(!edit)return;
    const id=edit.dataset.renameField;
    const label=edit.closest('.field-heading').querySelector('label');
    const fallback=configs[active].fields.find(f=>f[0]===id)?.[1]||id;
    editInline(label,fieldLabels[active][id]||fallback,value=>{
      fieldLabels[active][id]=value;
      label.textContent=value;label.title=value;
      edit.setAttribute('aria-label','שנה שם '+value);
      const r=q('range-'+id),n=q('number-'+id);
      r.setAttribute('aria-label',value);n.setAttribute('aria-label','ערך '+value);
      edit.closest('.field').querySelector('.field-handle').setAttribute('aria-label','גרור לשינוי סדר של '+value);
      if(active==='budget')renderResults();
      saveState();
    });
  });
  q('controlsBody').addEventListener('dblclick',e=>{
    if(e.target.tagName!=='LABEL')return;
    e.preventDefault();e.target.closest('.field-heading').querySelector('.field-rename').click();
  });
  // Field reorder runs only from the dedicated grip; vertical touch scroll over ranges remains safe.
  let fieldSort=null;
  const controlList=q('controlsBody');
  function setFieldOrderFromDOM(){fieldOrder[active]=[...controlList.querySelectorAll('.field')].map(x=>x.dataset.field);saveState();}
  function finishFieldSort(cancel=false){
    if(!fieldSort)return;
    const drag=fieldSort;fieldSort=null;
    document.body.classList.remove('sorting-active');
    drag.ghost?.remove();drag.field.classList.remove('is-placeholder');
    try{if(controlList.hasPointerCapture(drag.pointerId))controlList.releasePointerCapture(drag.pointerId);}catch(e){}
    if(cancel){
      const byId=Object.fromEntries([...controlList.querySelectorAll('.field')].map(el=>[el.dataset.field,el]));
      const before=rectMap(Object.values(byId));
      drag.oldOrder.forEach(id=>controlList.appendChild(byId[id]));
      flipElements(before,Object.values(byId));
    }else if(drag.started)setFieldOrderFromDOM();
  }
  controlList.addEventListener('pointerdown',e=>{
    const handle=e.target.closest('.field-handle');
    if(!handle || e.button!==0 || fieldSort)return;
    const field=handle.closest('.field');
    fieldSort={handle,field,id:field.dataset.field,pointerId:e.pointerId,x:e.clientX,y:e.clientY,
      box:field.getBoundingClientRect(),oldOrder:[...fieldOrder[active]],started:false,ghost:null};
    controlList.setPointerCapture(e.pointerId);
  });
  controlList.addEventListener('pointermove',e=>{
    const drag=fieldSort;
    if(!drag || e.pointerId!==drag.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.started){
      if(Math.hypot(dx,dy)<6)return;
      drag.started=true;
      const ghost=drag.field.cloneNode(true);
      ghost.classList.add('field-sort-ghost');ghost.setAttribute('aria-hidden','true');
      ghost.style.left=drag.box.left+'px';ghost.style.top=drag.box.top+'px';
      ghost.style.width=drag.box.width+'px';ghost.style.height=drag.box.height+'px';
      document.body.append(ghost);drag.ghost=ghost;
      drag.field.classList.add('is-placeholder');
      document.body.classList.add('sorting-active');
    }
    e.preventDefault();
    drag.ghost.style.transform=`translate3d(${dx}px,${dy}px,0) scale(1.014)`;
    const fields=[...controlList.querySelectorAll('.field')];
    const others=fields.filter(field=>field!==drag.field);
    const next=others.find(field=>{
      const r=field.getBoundingClientRect();
      return e.clientY<r.top+r.height/2;
    })||null;
    if(drag.field.nextElementSibling!==next){
      const before=rectMap(fields);
      controlList.insertBefore(drag.field,next);
      flipElements(before,others);
    }
  });
  controlList.addEventListener('pointerup',e=>{if(fieldSort&&e.pointerId===fieldSort.pointerId)finishFieldSort();});
  controlList.addEventListener('pointercancel',e=>{if(fieldSort&&e.pointerId===fieldSort.pointerId)finishFieldSort(true);});
  controlList.addEventListener('lostpointercapture',e=>{
    if(fieldSort && e.target===controlList)finishFieldSort(false);
  },true);
  controlList.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&fieldSort){finishFieldSort(true);return;}
    if(!e.target.matches('.field-handle'))return;
    if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
    e.preventDefault();
    const field=e.target.closest('.field');
    const index=fieldOrder[active].indexOf(field.dataset.field);
    const to=index+(e.key==='ArrowUp'?-1:1);
    if(to<0||to>=fieldOrder[active].length)return;
    const before=rectMap([...controlList.querySelectorAll('.field')]);
    const other=[...controlList.querySelectorAll('.field')][to];
    if(to<index)controlList.insertBefore(field,other);
    else controlList.insertBefore(field,other.nextSibling);
    flipElements(before,[...controlList.querySelectorAll('.field')]);
    setFieldOrderFromDOM();
    e.target.focus();
  });
  function setNotesCollapsed(collapsed){
    if(collapsed && document.getElementById('calcDock')?.classList.contains('is-open'))openCalc(false);
    notesCollapsed=collapsed;
    q('contentLayout').classList.toggle('notes-collapsed',collapsed);
    q('notesBody').hidden=collapsed; // Also remove hidden controls from keyboard and accessibility navigation.
    q('notesToggle').textContent=collapsed?'פתח':'הסתר';
    q('notesToggle').setAttribute('aria-expanded',String(!collapsed));
    if(motionAllowed()){
      const panel=document.querySelector('.notes-panel');
      panel.animate(collapsed?[
        {transform:'scaleX(1)',opacity:1},{transform:'scaleX(.985)',opacity:.94},{transform:'scaleX(1.005)',opacity:1},{transform:'scaleX(1)',opacity:1}
      ]:[
        {transform:'scale(.985)',opacity:.9},{transform:'scale(1.004)',opacity:1},{transform:'scale(1)',opacity:1}
      ] ,{duration:270,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    saveState();
  }
  // Visual direction of a tab change (-1 = target tab lies to the left, 1 = to the right), independent of RTL and tab order.
  function navDirection(from,to){
    if(from===to)return 0;
    const a=document.querySelector('.tab[data-tab="'+from+'"]'),b=document.querySelector('.tab[data-tab="'+to+'"]');
    return a&&b?Math.sign(b.getBoundingClientRect().left-a.getBoundingClientRect().left):0;
  }
  // Content and the ambient glow flow in from the side of the chosen tab.
  // The new tab's colour enters from its own side and pushes the previous colour out the other way.
  function playNavMotion(dir,prevColor){
    app.style.setProperty('--nav-x',String(dir||0));
    if(!dir||!prevColor||!motionAllowed())return;
    app.style.setProperty('--ambient-prev',prevColor);
    app.dataset.sweep=app.dataset.sweep==='a'?'b':'a';
  }
  // Tab change: with the View Transitions API the outgoing panels leave while the incoming ones arrive, so there is never an empty frame.
  let navTransition=null;
  function activate(tab,user){
    const navDir=navDirection(active,tab),prevColor=''; // the sheets share one background, so nothing is swept out
    const apply=inPlace=>{active=tab;app.dataset.theme=tab;applyTabAccent();document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===tab?'true':'false'));if(goalIsActive()){if(!goalManuals[tab])goalManuals[tab]=Object.fromEntries(['initial','monthly','years','rate'].map(id=>[id,states[tab][id]]));goalSolver(tab);}playNavMotion(navDir,prevColor);renderControls();renderResults();renderNotes();if(inPlace&&motionAllowed()){for(const el of [q('controlsBody'),document.querySelector('.results')]){el.classList.remove('animate-in');void el.offsetWidth;el.classList.add('animate-in');}}saveState();};
    if(navTransition){try{navTransition.skipTransition();}catch(e){}navTransition=null;}
    // v107: phones and touch screens skip the View Transition (two full-panel snapshots per change, which dropped
    // frames there) and take the light in-place fade instead.
    const light=typeof matchMedia==='function'&&matchMedia('(max-width:760px),(pointer:coarse)').matches;
    // v117: on phones a tap fades the calculator out and the next one in (fadeSwap, 75-motion-helpers.js; opacity only),
    // instead of a cut and a fade from .6. The results and the data fade; the row of calculators and the view switch stay.
    if(user&&navDir&&light&&typeof fadeSwap==='function'){
      const parts=()=>[...document.querySelectorAll('#contentLayout .workspace>:is(.results,.panel.controls)')];
      fadeSwap('calc-tab',parts,()=>{if(active!==tab)apply(false);},parts);
      return;
    }
    if(navDir&&motionAllowed()&&!light&&typeof document.startViewTransition==='function'){
      const root=document.documentElement;
      root.style.setProperty('--nav-x',String(navDir));
      root.classList.add('nav-vt');
      const transition=navTransition=document.startViewTransition(()=>apply(false));
      transition.finished.catch(()=>{}).then(()=>{if(navTransition===transition){navTransition=null;root.classList.remove('nav-vt');}});
    }else apply(true);
  }
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>activate(b.dataset.tab,true)));
  const notesInput=q('notesInput');
  function renderNotes(){
    const isShared=notesMode==='shared';
    const note=isShared?notesText:notesByTab[active];
    if(notesInput.value!==note)notesInput.value=note;
    q('notesCounter').textContent=note.length+' תווים';
    q('notesModeShared').setAttribute('aria-pressed',String(isShared));
    q('notesModeSeparate').setAttribute('aria-pressed',String(!isShared));
    notesInput.setAttribute('aria-label',isShared?'פנקס משותף':'פנקס של '+tabLabels[active]);
    notesInput.placeholder=isShared?'הערות לכל הלשוניות...':'הערות עבור '+tabLabels[active]+'...';
  }
  document.querySelectorAll('[data-notes-mode]').forEach(button=>button.addEventListener('click',()=>{
    const mode=button.dataset.notesMode;
    if(mode===notesMode)return;
    notesMode=mode;
    renderNotes();
    saveState();
  }));
  notesInput.addEventListener('input',()=>{
    if(notesMode==='shared')notesText=notesInput.value;
    else notesByTab[active]=notesInput.value;
    q('notesCounter').textContent=notesInput.value.length+' תווים';
    saveState();
    q('notesSaveStatus').textContent=storageAvailable?'נשמר מקומית':'נשמר רק עד סגירת הדף';
  });
  q('notesToggle').addEventListener('click',()=>setNotesCollapsed(!notesCollapsed));
  q('unlockAllGoals').addEventListener('click',()=>{
    if(active!=='savings'&&active!=='index')return;
    if(!goalPinned[active].length&&!goalIsActive(active))return;
    // Unlocks are purely state changes: keep all current slider values,
    // including the last automatically solved value and custom reset points.
    goalPinned[active]=[];
    goalPlans[active].locked=false;
    goalFeedback[active]=null;
    goalManuals[active]=null;
    syncGoalPlanningUI();
    renderResults();
    saveState();
    q('saveStatus').textContent='כל הנעילות בגיליון שוחררו';
  });
  // Standard reset keeps locked values and scheduled deposits.
  function resetCalculatorValues(tab,full=false){
    const isSaving=tab==='savings'||tab==='index';
    const pinned=!full&&isSaving?goalPinned[tab]:[];
    const locked=!full&&isSaving&&goalPlans[tab].locked;
    const computed=locked?goalPlans[tab].solve:null;
    const values={...states[tab]};
    for(const [id] of configs[tab].fields){
      if(pinned.includes(id)||(locked&&(id==='goal'||id===computed)))continue;
      values[id]=getResetPoint(tab,id);
    }
    if(tab==='mortgage'){values.kind='first';values.equity=Math.min(values.equity,values.price);}
    if(tab==='position'){values.symbol='';values.auto={};}   // v136: a reset starts without a symbol and without filled prices
    states[tab]=values;
    if(full){
      compareIds[tab]=null;
      if(tab==='mortgage')Object.assign(advanced.mortgage,{insurance:0,purchaseCosts:0,stressRise:0,income:0});
      if(tab==='index')Object.assign(advanced.index,{taxEnabled:false,taxRate:25});
      if(tab==='budget')advanced.budget.annualItems=[];
      if(isSaving){
        contributions[tab]=[];
        goalPlans[tab]={locked:false,solve:'monthly'};
        goalPinned[tab]=[];
        goalFeedback[tab]=null;
        goalManuals[tab]=null;
      }
    }else if(locked){
      if(!goalManuals[tab])goalManuals[tab]=Object.fromEntries(goalSolveChoices.map(([id])=>[id,states[tab][id]]));
      for(const [id] of goalSolveChoices)if(id!==computed&&!pinned.includes(id))goalManuals[tab][id]=states[tab][id];
      goalSolver(tab);
    }
  }
  q('resetBtn').addEventListener('click',()=>{
    resetCalculatorValues(active,false);activate(active);
    q('saveStatus').textContent='הערכים החופשיים אופסו; נעילות והפקדות נשמרו';
  });
  q('resetAllBtn').addEventListener('click',()=>{
    if(!confirm('לאפס את כל הגיליון? נעילות, שינויי הפקדות והגדרות מתקדמות יימחקו. תרחישים שמורים ונקודות איפוס אישיות יישמרו.'))return;
    resetCalculatorValues(active,true);activate(active);
    q('saveStatus').textContent='הגיליון אופס במלואו; תרחישים שמורים נשמרו';
  });


  // v128: the drifting sea waves behind the frame are gone; the background is one quiet tone (99-liquid-switch.css).
  // Details close when another tool opens; focus retained for keyboard users.
  let lastToolOpener=null;
  const toolOverlays=['scenarioOverlay','advancedOverlay','paletteOverlay'];
  function openTool(name){toolOverlays.forEach(id=>{q(id).hidden=id!==name;});lastToolOpener=document.activeElement;
    if(name==='scenarioOverlay')renderScenarioList();if(name==='advancedOverlay')renderAdvanced();if(name==='paletteOverlay')renderPalette();
    document.body.classList.add('schedule-open');q(name).querySelector('.tool-close')?.focus();}
  function closeTool(){toolOverlays.forEach(id=>q(id).hidden=true);document.body.classList.remove('schedule-open');lastToolOpener?.focus?.();}
  q('paletteToggle').addEventListener('click',()=>openTool('paletteOverlay'));
  q('paletteGrid').addEventListener('click',e=>{
    const b=e.target.closest('button[data-color]');if(!b||b.disabled)return;
    const candidate=b.dataset.color,owned=defaultOrder.find(t=>tabColors[t]===candidate);
    if(owned&&owned!==active)return;
    tabColors[active]=candidate;applyTabAccent();renderPalette();renderResults();saveState();
    q('saveStatus').textContent='צבע הלשונית עודכן';
  });
  q('scenarioToggle').addEventListener('click',()=>openTool('scenarioOverlay'));
  q('advancedToggle').addEventListener('click',()=>openTool('advancedOverlay'));
  document.querySelectorAll('[data-close-tool]').forEach(b=>b.addEventListener('click',closeTool));
  toolOverlays.forEach(id=>q(id).addEventListener('pointerdown',e=>{if(e.target===q(id))closeTool();}));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toolOverlays.some(id=>!q(id).hidden)){e.preventDefault();closeTool();}});
  function snapshotFor(tab){
    const lockState=normalizeScenarioLockState(tab,tab==='savings'||tab==='index'?{
      locked:goalPlans[tab].locked,solve:goalPlans[tab].solve,
      pinned:goalPinned[tab],manuals:goalManuals[tab]
    }:null);
    return {values:structuredClone(states[tab]),events:structuredClone(contributions[tab]||[]),
      advanced:structuredClone(advanced[tab]||{}),...(lockState?{lockState}:{})};
  }
  // Legacy scenarios have no lockState; never keep unrelated currently active locks.
  function loadScenarioRecord(tab,rec){
    for(const [id,,min,max] of configs[tab].fields)
      if(Number.isFinite(rec.values[id]))states[tab][id]=clamp(rec.values[id],min,max);
    if(tab==='mortgage'){
      if(allowedKinds.includes(rec.values.kind))states.mortgage.kind=rec.values.kind;
      states.mortgage.equity=Math.min(states.mortgage.equity,states.mortgage.price);
    }
    if(tab==='position'&&Object.hasOwn(positionMarkets,rec.values.market))states.position.market=rec.values.market;
    if(tab==='position'&&typeof rec.values.fractional==='boolean')states.position.fractional=rec.values.fractional;
    if(tab==='position')for(const g of Object.values(positionModes))if(g.modes.some(m=>m[0]===rec.values[g.key]))states.position[g.key]=rec.values[g.key];   // v127
    if(tab==='savings'||tab==='index'){
      contributions[tab]=Array.isArray(rec.events)?structuredClone(rec.events):[];
      const locks=normalizeScenarioLockState(tab,rec.lockState);
      goalPinned[tab]=locks?.pinned||[];
      goalPlans[tab]={locked:locks?.locked||false,solve:locks?.solve||'monthly'};
      goalManuals[tab]=locks?.manuals?Object.fromEntries(goalSolveChoices.map(([id])=>[
        id,Number.isFinite(locks.manuals[id])?locks.manuals[id]:states[tab][id]
      ])):null;
      goalFeedback[tab]=null;
    }
    if(advanced[tab]&&rec.advanced)Object.assign(advanced[tab],structuredClone(rec.advanced));
    if((tab==='savings'||tab==='index')&&goalPlans[tab].locked){
      if(!goalManuals[tab])goalManuals[tab]=Object.fromEntries(goalSolveChoices.map(([id])=>[id,states[tab][id]]));
      goalSolver(tab);
    }
  }
  function renderScenarioList(){
    const list=q('scenarioList');const listItems=scenarios[active];
    list.innerHTML=listItems.length?listItems.map(x=>`<div class="scenario-row"><div><strong>${escapeHtml(x.name)}</strong><small>${x.events?.length||0} אירועי הפקדה</small></div><div class="scenario-actions"><button type="button" data-scenario="${x.id}" data-action="load">טען</button><button type="button" data-scenario="${x.id}" data-action="compare" aria-pressed="${compareIds[active]===x.id}">${compareIds[active]===x.id?'בטל השוואה':'השווה'}</button><button type="button" data-scenario="${x.id}" data-action="delete">מחק</button></div></div>`).join(''):'<p class="tool-small">עדיין לא שמרת תרחישים למחשבון הזה.</p>';
    renderCompareWorkbench();
  }

  // Stage 5: a two-column editable comparison. Draft edits never change the saved scenario.
  const compareDrafts=Object.create(null);
  const compareEditableIds={
    mortgage:['price','equity','rate','years'],
    savings:['initial','monthly','years','rate'],
    index:['initial','monthly','years','rate'],
    loan:['principal','rate','months','extra'],
    budget:['income','housing','living','savings'],
    position:['account','risk','entry','stop']
  };
  function updateCompareSummary(){
    const container=q('compareWorkbench');
    if(container.hidden)return;
    const present=currentScenarioValue(),comparison=scenarioOutput(active,scenarioFor(active));
    if(!present||!comparison)return;
    const delta=present.value-comparison.value;
    q('compareCurrentValue').textContent=headlineText(active,present.value);
    q('compareDraftValue').textContent=headlineText(active,comparison.value);
    q('compareDifference').textContent=(delta>=0?'+':'−')+headlineText(active,Math.abs(delta));
    q('compareDifference').dataset.tone=Math.abs(delta)<(active==='position'?1e-9:.5)?'neutral':delta>=0?'positive':'negative';
  }
  function renderCompareWorkbench(){
    const wrapper=q('compareWorkbench'),rec=scenarios[active].find(x=>x.id===compareIds[active]);
    if(!rec){wrapper.hidden=true;wrapper.innerHTML='';delete compareDrafts[active];return;}
    wrapper.hidden=false;
    if(compareDrafts[active]?.id!==rec.id)compareDrafts[active]=structuredClone(rec);
    const draft=compareDrafts[active],fields=compareEditableIds[active].map(id=>configs[active].fields.find(f=>f[0]===id)).filter(Boolean);
    function pane(side,source,title){
      return '<section class="compare-pane"><strong>'+escapeHtml(title)+'</strong>'+
      fields.map(f=>{
        const id=f[0],value=Number.isFinite(source[id])?source[id]:f[5];
        const locked=side==='current'&&(goalPinned[active]?.includes(id)||(goalIsActive()&&goalPlans[active].solve===id));
        const label=compactFieldLabel(fieldLabels[active][id]||f[1]);
        return '<label class="compare-edit-row"><span>'+escapeHtml(label)+'</span><input type="number" inputmode="decimal" data-compare-side="'+side+'" data-compare-id="'+id+'" min="'+f[2]+'" max="'+f[3]+'" step="any" value="'+value+'"'+(locked?' disabled title="ערך נעול או מחושב"':'')+'></label>';
      }).join('')+'</section>';
    }
    wrapper.innerHTML='<div class="compare-workbench-head"><strong>השוואה חיה</strong><span>עריכת הצד השמאלי אינה משנה את התרחיש המקורי עד לשמירה כעותק</span></div>'+
      '<div class="compare-dual">'+pane('current',states[active],'הגיליון הנוכחי')+pane('draft',draft.values,rec.name+' · עותק לעריכה')+'</div>'+
      '<div class="compare-summary"><div><small>נוכחי</small><strong id="compareCurrentValue"></strong></div><div><small>להשוואה</small><strong id="compareDraftValue"></strong></div><div><small>הפרש</small><strong id="compareDifference"></strong></div></div>'+
      '<div class="compare-actions"><button type="button" class="tool-primary" id="compareSaveCopy">שמור את התרחיש הערוך כעותק</button><span>שינויי ההשוואה זמניים עד לשמירה</span></div>';
    updateCompareSummary();
  }
  q('compareWorkbench').addEventListener('input',event=>{
    const input=event.target.closest('[data-compare-id]');if(!input||input.value==='')return;
    const tab=active,id=input.dataset.compareId,f=configs[tab].fields.find(x=>x[0]===id);
    if(!f)return;
    const val=Number(input.value);if(!Number.isFinite(val))return;
    const limited=clamp(val,f[2],tab==='mortgage'&&id==='equity'?Math.min(f[3],input.dataset.compareSide==='draft'?compareDrafts[tab].values.price:states[tab].price):f[3]);
    if(input.dataset.compareSide==='current'){
      changeValue(id,limited,'compare-editor');
    }else{
      const draft=compareDrafts[tab];if(!draft)return;
      draft.values[id]=limited;
      if(tab==='mortgage')draft.values.equity=Math.min(draft.values.equity,draft.values.price);
      renderResults();
    }
    updateCompareSummary();
  });
  q('compareWorkbench').addEventListener('click',event=>{
    if(!event.target.closest('#compareSaveCopy'))return;
    const tab=active,draft=compareDrafts[tab];if(!draft)return;
    if(scenarios[tab].length>=12){q('scenarioMessage').textContent='יש מקום לעד 12 תרחישים. מחק תרחיש כדי לשמור עותק.';return;}
    const copy=structuredClone(draft);copy.id='s'+Date.now()+Math.floor(Math.random()*10000);
    copy.name=(draft.name+' · עותק').slice(0,42);
    if(copy.lockState)copy.lockState={locked:false,solve:'monthly',pinned:[],manuals:null};
    scenarios[tab].push(copy);compareIds[tab]=copy.id;delete compareDrafts[tab];
    q('scenarioMessage').textContent='ההשוואה הערוכה נשמרה כתרחיש חדש.';
    renderScenarioList();renderResults();saveState();
  });
  q('scenarioSave').addEventListener('click',()=>{
    const name=q('scenarioName').value.trim();if(!name){q('scenarioMessage').textContent='יש להזין שם לתרחיש.';return;}
    if(scenarios[active].length>=12){q('scenarioMessage').textContent='אפשר לשמור עד 12 תרחישים למחשבון.';return;}
    const x={id:'s'+Date.now()+Math.floor(Math.random()*9999),name:name.slice(0,42),...snapshotFor(active)};
    scenarios[active].push(x);q('scenarioName').value='';q('scenarioMessage').textContent='התרחיש נשמר.';renderScenarioList();saveState();
  });
  q('scenarioList').addEventListener('click',e=>{
    const b=e.target.closest('button[data-scenario]');if(!b)return;
    const tab=active,rec=scenarios[tab].find(x=>x.id===b.dataset.scenario);if(!rec)return;
    if(b.dataset.action==='compare'){compareIds[tab]=compareIds[tab]===rec.id?null:rec.id;delete compareDrafts[tab];renderScenarioList();renderResults();saveState();return;}
    if(b.dataset.action==='delete'){scenarios[tab]=scenarios[tab].filter(x=>x.id!==rec.id);if(compareIds[tab]===rec.id){compareIds[tab]=null;delete compareDrafts[tab];}renderScenarioList();renderResults();saveState();return;}
    if(b.dataset.action==='load'){
      loadScenarioRecord(tab,rec);
      closeTool();activate(tab);saveState();
    }
  });
  function renderAdvanced(){
    const body=q('advancedBody');
    if(active==='mortgage'){
      body.innerHTML=`<div class="advanced-grid"><div class="adv-field"><label for="adv-insurance">ביטוח משכנתא חודשי (₪)</label><input id="adv-insurance" data-advanced="insurance" type="number" min="0" max="5000" step="10" value="${advanced.mortgage.insurance}"></div><div class="adv-field"><label for="adv-purchaseCosts">הוצאות רכישה חד־פעמיות (₪)</label><input id="adv-purchaseCosts" data-advanced="purchaseCosts" type="number" min="0" max="1000000" step="1000" value="${advanced.mortgage.purchaseCosts}"></div><div class="adv-field"><label for="adv-stressRise">בדיקת רגישות: עליית ריבית (נקודות %)</label><input id="adv-stressRise" data-advanced="stressRise" type="number" min="0" max="8" step="0.25" value="${advanced.mortgage.stressRise}"></div><div class="adv-field"><label for="adv-income">הכנסה חודשית נטו (אופציונלי, ₪)</label><input id="adv-income" data-advanced="income" type="number" min="0" max="300000" step="500" value="${advanced.mortgage.income}"></div></div><p class="adv-note">החישוב הבסיסי הוא מסלול אחד בריבית קבועה ולא צמודה. בדיקת הרגישות מציגה החזר היפותטי בריבית גבוהה יותר ואינה מדמה שינוי באמצע תקופת ההלוואה. הוצאות הרכישה הן בנוסף להון העצמי הדרוש לרכישה.</p>`;
    }else if(active==='index'){
      body.innerHTML=`<div class="adv-box"><label class="adv-check"><input type="checkbox" data-advanced="taxEnabled" ${advanced.index.taxEnabled?'checked':''}>להציג אומדן מס רווחי הון</label></div><div class="advanced-grid"><div class="adv-field"><label for="adv-taxRate">שיעור מס לדוגמה (%)</label><input id="adv-taxRate" data-advanced="taxRate" type="number" min="0" max="50" step="1" value="${advanced.index.taxRate}"></div></div><p class="adv-note">ברירת המחדל היא 25% לצורך הדגמה בלבד. האומדן מחושב על רווח חיובי מעל בסיס עלות מוצמד לאינפלציה; בפועל חישוב המס עשוי להתבסס על מטבע, ניכויים, מכירות חלקיות וסוג נייר הערך. אין כאן חישוב מס אישי או ייעוץ מס.</p>`;
    }else if(active==='budget'){
      body.innerHTML=`<p class="adv-note">הוספת הוצאות שנתיות חד־פעמיות או תקופתיות (כמו ביטוח רכב, טסט וחופשה). סך ההוצאות יחולק ב־12 ויובא בחשבון בתקציב החודשי.</p><div class="tool-save"><input id="annualTitle" placeholder="שם ההוצאה" maxlength="70" aria-label="שם הוצאה שנתית"><input id="annualAmount" style="width:110px;flex:none" type="number" min="0" max="1000000" step="100" placeholder="₪ לשנה" aria-label="סכום שנתי"><button id="annualAdd" class="tool-primary" type="button">הוסף</button></div><div id="annualList"></div><p class="adv-note" id="annualAverage"></p>`;
      renderAnnual();
    }
    body.querySelectorAll('[data-advanced]').forEach(el=>el.addEventListener('input',()=>{
      const key=el.dataset.advanced;
      if(el.type==='checkbox')advanced[active][key]=el.checked;
      else if(el.value!==''&&Number.isFinite(Number(el.value)))advanced[active][key]=clamp(Number(el.value),Number(el.min),Number(el.max));
      renderResults();saveState();
    }));
    q('annualAdd')?.addEventListener('click',()=>{
      const title=q('annualTitle').value.trim(),amount=Number(q('annualAmount').value);
      if(!title||!Number.isFinite(amount)||amount<=0||amount>1000000||advanced.budget.annualItems.length>=30)return;
      advanced.budget.annualItems.push({id:'a'+Date.now(),title:title.slice(0,70),amount});q('annualTitle').value='';q('annualAmount').value='';renderAnnual();renderResults();saveState();
    });
  }
  function renderAnnual(){
    const list=q('annualList');if(!list)return;
    list.innerHTML=advanced.budget.annualItems.map(item=>`<div class="annual-row"><span style="flex:1;font-size:12px;min-width:0">${escapeHtml(item.title)}</span><span style="font-size:12px">${money(item.amount)}</span><button type="button" data-annual-delete="${escapeHtml(item.id)}">מחק</button></div>`).join('');
    const total=advanced.budget.annualItems.reduce((a,i)=>a+i.amount,0);
    q('annualAverage').textContent=`הוצאות שנתיות: ${money(total)} · הפרשה חודשית ממוצעת: ${money(total/12)}.`;
  }
  q('advancedBody').addEventListener('click',e=>{
    const b=e.target.closest('[data-annual-delete]');if(!b)return;
    advanced.budget.annualItems=advanced.budget.annualItems.filter(item=>item.id!==b.dataset.annualDelete);renderAnnual();renderResults();saveState();
  });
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
  // Touch contextual actions instead of relying on hover or tiny drag handles.
  const menu=document.createElement('div');menu.className='action-menu';menu.hidden=true;document.body.append(menu);
  let menuAnchor=null;
  const hideMenu=()=>{if(!menu.hidden){menu.hidden=true;menuAnchor=null;}};
  function showActionMenu(anchor,items){
    // v103: a second tap on the same "⋯" closes it.
    if(!menu.hidden&&menuAnchor===anchor){hideMenu();return;}
    menuAnchor=anchor;
    menu.replaceChildren();items.forEach(([text,action])=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',()=>{hideMenu();action();});menu.append(b);});
    menu.hidden=false;const r=anchor.getBoundingClientRect();menu.style.top=Math.min(window.innerHeight-170,r.bottom+5)+'px';menu.style.left=Math.max(10,Math.min(window.innerWidth-160,r.left))+'px';
  }
  // v103: the menu closes on any tap outside it, also where the control under the finger stops the event (so in the capture
  // phase), and when the page moves on: a scroll, another screen or area, a new size, Escape, or leaving the page.
  document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!e.target.closest('.field-mobile-menu,.tab-mobile-menu'))hideMenu();},true);
  document.addEventListener('scroll',e=>{if(!menu.hidden&&!menu.contains(e.target))hideMenu();},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){hideMenu();e.stopPropagation();}},true);
  document.addEventListener('visibilitychange',hideMenu);
  window.addEventListener('resize',hideMenu);
  for(const ev of ['anav:budget-view','anav:invest-view','anav:home-view'])window.addEventListener(ev,hideMenu);
  {const mo=new MutationObserver(hideMenu);mo.observe(document.body,{attributes:true,attributeFilter:['data-screen-panel']});
   const app=document.getElementById('financeApp');if(app)mo.observe(app,{attributes:true,attributeFilter:['data-area','data-theme']});}
  controlList.addEventListener('click',e=>{
    const set=e.target.closest('[data-set-reset]');
    if(set){e.preventDefault();setResetPoint(set.dataset.setReset);return;}
    const clear=e.target.closest('[data-clear-reset]');
    if(clear){e.preventDefault();setResetPoint(clear.dataset.clearReset,true);return;}
    const btn=e.target.closest('[data-field-menu]');if(!btn)return;
    const id=btn.dataset.fieldMenu,field=btn.closest('.field');
    const items=[
      ['קבע ערך נוכחי כנקודת איפוס',()=>setResetPoint(id)],
      ...(Object.hasOwn(resetPoints[active],id)?[['שחזר נקודת איפוס מקורית',()=>setResetPoint(id,true)]]:[]),
      ['עריכת שם',()=>field.querySelector('.field-rename').click()],
      ['הזז למעלה',()=>moveFieldByButton(id,-1)],
      ['הזז למטה',()=>moveFieldByButton(id,1)]
    ];
    showActionMenu(btn,items);
  });
  function moveFieldByButton(id,delta){
    const order=fieldOrder[active],from=order.indexOf(id),to=from+delta;
    if(to<0||to>=order.length)return;
    const before=rectMap([...controlList.querySelectorAll('.field')]);
    order.splice(from,1);order.splice(to,0,id);
    const byId=Object.fromEntries([...controlList.querySelectorAll('.field')].map(el=>[el.dataset.field,el]));
    order.forEach(key=>controlList.append(byId[key]));flipElements(before,Object.values(byId));saveState();
  }
  for(const slot of tabList.querySelectorAll('.tab-slot')){
    const btn=document.createElement('button');btn.className='tab-mobile-menu';btn.type='button';btn.textContent='⋯';btn.setAttribute('aria-label','אפשרויות לשונית');slot.append(btn);
  }
  tabList.addEventListener('click',e=>{
    const btn=e.target.closest('.tab-mobile-menu');if(!btn)return;
    const id=btn.closest('.tab-slot').dataset.tab;
    showActionMenu(btn,[['עריכת שם',()=>btn.closest('.tab-slot').querySelector('.tab-rename').click()],['הזז שמאלה',()=>moveDirectTab(id,1)],['הזז ימינה',()=>moveDirectTab(id,-1)]]);
  });
  // Lightweight arithmetic parser, no eval or arbitrary code execution.
  const calcDisplay=q('calcDisplay'),calcBox=q('quickCalc');
  const calcDock=q('calcDock'),calcToggle=q('quickCalcToggle');
  function openCalc(open){
    if(open && notesCollapsed)setNotesCollapsed(false);
    calcDock.classList.toggle('is-open',open);
    calcToggle.setAttribute('aria-expanded',String(open));
    calcToggle.setAttribute('aria-label',open?'סגירת מחשבון כיס':'פתיחת מחשבון כיס');
    calcBox.inert=!open;
    calcBox.setAttribute('aria-hidden',String(!open));
    // Preserve the scroll position on mobile; the accordion opens in place.
  }
  calcToggle.addEventListener('click',()=>openCalc(!calcDock.classList.contains('is-open')));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&calcDock.classList.contains('is-open')){openCalc(false);calcToggle.focus();}});
  function evalMath(expression){
    const input=expression.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\s+/g,'');
    if(!/^[0-9+*/().-]{1,120}$/.test(input))throw new Error('ביטוי לא תקין');
    let pos=0;
    function num(){let start=pos;while(/[0-9.]/.test(input[pos]||''))pos++;if(start===pos)throw Error();const n=Number(input.slice(start,pos));if(!Number.isFinite(n))throw Error();return n;}
    function primary(){if(input[pos]==='+'){pos++;return primary();}if(input[pos]==='-'){pos++;return -primary();}if(input[pos]==='('){pos++;const v=expr();if(input[pos++]!==')')throw Error();return v;}return num();}
    function term(){let v=primary();while(input[pos]==='*'||input[pos]==='/'){const op=input[pos++],r=primary();v=op==='*'?v*r:v/r;if(!Number.isFinite(v))throw Error();}return v;}
    function expr(){let v=term();while(input[pos]==='+'||input[pos]==='-'){const op=input[pos++],r=term();v=op==='+'?v+r:v-r;}return v;}
    const result=expr();if(pos!==input.length||!Number.isFinite(result))throw Error();return result;
  }
  function calcEquals(){try{const n=evalMath(calcDisplay.value);calcDisplay.value=String(Number(n.toPrecision(12)));q('calcError').textContent='';}catch(e){q('calcError').textContent='תרגיל לא תקין';}}
  q('calcKeys').addEventListener('click',e=>{const key=e.target.closest('[data-calc]')?.dataset.calc;if(!key)return;
    if(key==='C')calcDisplay.value='';else if(key==='back')calcDisplay.value=calcDisplay.value.slice(0,-1);else if(key==='=')calcEquals();else calcDisplay.value+=key;
    calcDisplay.focus();
  });
  calcDisplay.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();calcEquals();}});

  // Interactive result cards and budget chart direct editing.
  const statExplanations={
    mortgage:['מחיר הדירה פחות ההון העצמי.','סך הריבית לאורך תקופת המשכנתא.','יחס סכום המשכנתא למחיר הדירה.','משך ההחזר בפועל.'],
    savings:['הסכום ההתחלתי וכל ההפקדות.','ההפרש בין שווי החיסכון לסך ההפקדות.','הרווח מתוך השווי הסופי של החיסכון.','הפער בין הצבירה העתידית ליעד.'],
    index:['סך ההפקדות לתיק.','הרווח המשוער מעבר להפקדות.','שווי עתידי במונחי כוח קנייה של היום.','עלות דמי הניהול או השפעת המס בהגדרות.'],
    loan:['סך הריבית שתשולם.','הקרן והריבית יחד.','מספר שנות ההחזר בפועל.','פער ריבית לעומת תרחיש ללא תשלום נוסף.'],
    position:['הכמות כפול מחיר הכניסה, בשקלים.','מה יורד מהתיק אם הסטופ נפגע: המרחק לסטופ על כל הכמות, ועוד עמלת קנייה ומכירה.','המחיר שבו העסקה יוצאת בלי רווח ובלי הפסד, אחרי עמלת הקנייה והמכירה.','מה נשאר אם המחיר מגיע ליעד, אחרי שתי העמלות.'],
    budget:['הוצאות חודשיות, כולל חלק יחסי של הוצאות שנתיות, ללא חיסכון.','ההפרשה החודשית כפול 12.','עלויות הדיור כאחוז מההכנסה.','החיסכון החודשי כאחוז מההכנסה.']
  };

  // Live, model-derived drill-downs; do not reuse fixed illustrative figures.
  function metricBreakdown(tab,index){
    const s=states[tab],rows=[];
    const add=(title,value)=>rows.push([title,String(value)]);
    if(tab==='mortgage'){
      const principal=Math.max(0,s.price-s.equity);
      const result=schedule(principal,s.rate,s.years,s.extra);
      const standard=schedule(principal,s.rate,s.years,0);
      if(index===0){add('מחיר הנכס',money(s.price));add('הון עצמי',money(s.equity));add('יתרת מימון',money(principal));}
      else if(index===1){add('סך הריבית',money(result.interest));add('ללא תוספת החזר',money(standard.interest));add('חיסכון ריבית',money(Math.max(0,standard.interest-result.interest)));}
      else if(index===2){add('סכום המימון',money(principal));add('מחיר הנכס',money(s.price));add('תקרת המימון שנבחרה',pct(limits[s.kind]*100));}
      else{add('חודשי החזר',count(result.months));add('תקופה ללא תוספת',count(standard.months)+' חודשים');add('חודשים שנחסכו',count(Math.max(0,standard.months-result.months)));}
    }else if(tab==='savings'||tab==='index'){
      const events=contributions[tab]||[];
      const r=futureValue(s,s.rate,tab==='index'?s.fees:0,events);
      const gain=r.value-r.contributed;
      if(index===0){add('הפקדה התחלתית',money(s.initial));add('כל ההפקדות יחד',money(r.contributed));add('אירועי הפקדה מתוכננים',count(events.filter(x=>x.month<=s.years*12).length));}
      else if(index===1){add('שווי סופי',money(r.value));add('סך ההפקדות',money(r.contributed));add(gain<0?'הפסד נומינלי':'רווח נומינלי',money(Math.abs(gain)));}
      else if(index===2&&tab==='savings'){add('שווי סופי',money(r.value));add('רווח נומינלי',money(gain));add('חלק הרווחים בתיק',pct(r.value?100*gain/r.value:0));}
      else if(index===2){add('שווי נומינלי',money(r.value));add('אינפלציה שנתית',pct(s.inflation));add('שווי בכסף של היום',money(r.value/Math.pow(1+s.inflation/100,s.years)));}
      else if(tab==='savings'){add('יעד חיסכון',money(s.goal));add('תחזית צבירה',money(r.value));add(r.value>=s.goal?'עודף ביחס ליעד':'חסר ביחס ליעד',money(Math.abs(r.value-s.goal)));}
      else{
        const withoutFees=futureValue(s,s.rate,0,events).value;
        const basis=Math.max(r.contributed,r.inflationBasis||r.contributed);
        const tax=advanced.index.taxEnabled?Math.max(0,r.value-basis)*advanced.index.taxRate/100:0;
        if(advanced.index.taxEnabled){add('שווי לפני מס',money(r.value));add('מס משוער',money(tax));add('שווי לאחר מס משוער',money(r.value-tax));}
        else{add('שווי ללא דמי ניהול',money(withoutFees));add('עלות מצטברת של דמי הניהול',money(withoutFees-r.value));add('שווי לאחר דמי ניהול',money(r.value));}
      }
    }else if(tab==='loan'){
      const r=schedule(s.principal,s.rate,loanTermYears(s),s.extra);
      const base=schedule(s.principal,s.rate,loanTermYears(s),0);
      if(index===0){add('קרן ההלוואה',money(s.principal));add('ריבית שנתית',pct(s.rate));add('ריבית מצטברת',money(r.interest));}
      else if(index===1){add('סכום הקרן',money(s.principal));add('סך הריבית',money(r.interest));add('עלות כוללת',money(s.principal+r.interest));}
      else if(index===2){add('חודשי החזר',count(r.months));add('ללא תוספת החזר',count(base.months)+' חודשים');add('חודשים שנחסכו',count(Math.max(0,base.months-r.months)));}
      else{add('ללא תוספת החזר',money(base.interest));add('עם התשלום הנוסף',money(r.interest));add('חיסכון ריבית משוער',money(Math.max(0,base.interest-r.interest)));}
    }else if(tab==='position'){
      const p=positionPlan(s),P=v=>positionPrice(v,p.sign);
      if(index===0){add('כמות',positionUnits(p.qty));add('מחיר כניסה',P(p.entry));if(p.cur==='USD'){add('שווי בדולרים',P(p.value));add('שער דולר',positionPrice(p.fx,'₪'));}add('שווי בשקלים',money(p.valueIls));add('חלק מהתיק',positionPct(p.share));}
      else if(index===1){add('סיכון ליחידה',P(p.perUnit));add('כמות',positionUnits(p.qty));add('עמלות קנייה ומכירה',money(p.fees));add('הפסד בסטופ',money(p.loss));add('הסיכון שנבחר',money(p.budget)+' · '+positionPct(p.riskPct));}
      else if(index===2){add('מחיר כניסה',P(p.entry));add('כמות',positionUnits(p.qty));add('עמלות קנייה ומכירה',money(p.fees));if(p.cur==='USD')add('שער דולר',positionPrice(p.fx,'₪'));add('נקודת איזון',P(p.breakeven));add('מעל הכניסה',positionPct(p.entry>0?100*(p.breakeven/p.entry-1):0));}   // v138: was the stop price, which the ladder shows
      else{add('מחיר יעד',P(p.target));add('יחס רווח לסיכון',positionR(p.rr));add('רווח לפני עמלות',money(p.qty>0?p.gain+p.fees:0));add('רווח אחרי עמלות',money(p.gain));}
    }else if(tab==='budget'){
      const annual=(advanced.budget.annualItems||[]).reduce((sum,item)=>sum+Number(item.amount||0),0)/12;
      const total=s.housing+s.living+s.bills+s.spending+annual;
      if(index===0){add('דיור',money(s.housing));add('מחיה ותחבורה',money(s.living));add('חשבונות ופנאי',money(s.bills+s.spending));add('הוצאות שנתיות בחישוב חודשי',money(annual));add('סה״כ הוצאות',money(total));}
      else if(index===1){add('חיסכון חודשי',money(s.savings));add('חיסכון שנתי',money(s.savings*12));add('חלק מההכנסה',pct(s.income?100*s.savings/s.income:0));}
      else if(index===2){add('עלות דיור חודשית',money(s.housing));add('הכנסה נטו',money(s.income));add('שיעור הדיור',pct(s.income?100*s.housing/s.income:0));}
      else{add('הכנסה נטו',money(s.income));add('חיסכון חודשי',money(s.savings));add('יתרה פנויה לאחר הכול',money(s.income-total-s.savings));}
    }
    return rows;
  }
  let statOpener=null;
  function closeStatDetail(){q('statOverlay').hidden=true;document.body.classList.remove('schedule-open');statOpener?.focus?.();}
  q('stats').addEventListener('click',e=>{
    const btn=e.target.closest('[data-stat-index]');if(!btn)return;
    const idx=Number(btn.dataset.statIndex),stat=currentStats[idx];if(!stat)return;
    statOpener=btn;q('statDetailTitle').textContent=stat[0];q('statDetailValue').textContent=stat[1];
    q('statDetailInfo').textContent=statExplanations[active]?.[idx]||stat[2]||'מדד מחושב.';
    q('statDetailBreakdown').innerHTML=metricBreakdown(active,idx).map(([label,value])=>
      '<div class="stat-detail-row"><span>'+escapeHtml(label)+'</span><strong dir="auto">'+escapeHtml(value)+'</strong></div>'
    ).join('');
    q('statDetailFooter').textContent=(stat[2]||'')+' · כל הסכומים מתעדכנים לפי הנחות הסימולציה.';
    q('statOverlay').hidden=false;document.body.classList.add('schedule-open');q('statClose').focus();
  });
  q('statClose').addEventListener('click',closeStatDetail);
  q('statOverlay').addEventListener('pointerdown',e=>{if(e.target===q('statOverlay'))closeStatDetail();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!q('statOverlay').hidden){e.preventDefault();closeStatDetail();}});
  function focusBudgetField(id){
    if(active!=='budget'||!id)return;const input=q('number-'+id);if(!input)return;
    const field=input.closest('.field');field.classList.remove('field-attention');void field.offsetWidth;field.classList.add('field-attention');
    field.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'nearest'});
    if(!input.readOnly&&!input.disabled)input.focus({preventScroll:true});
    setTimeout(()=>field.classList.remove('field-attention'),1200);
  }
  q('chart').addEventListener('click',e=>{const bar=e.target.closest('[data-budget-field]');if(bar)focusBudgetField(bar.dataset.budgetField);});
  q('chart').addEventListener('keydown',e=>{
    const bar=e.target.closest('[data-budget-field]');if(bar&&(e.key==='Enter'||e.key===' ')){e.preventDefault();focusBudgetField(bar.dataset.budgetField);}
  });

  // Stage 4: edit budget categories and investment contributions directly in a chart.
  let chartDrag=null,chartSuppressClick=false;
  function chartFieldSpec(tab,id){return configs[tab].fields.find(f=>f[0]===id);}
  chart.addEventListener('pointerdown',event=>{
    if(event.button!==0||chartDrag)return;
    const handle=event.target.closest('[data-chart-drag]');
    const track=event.target.closest('.bar-track');
    const budgetRow=track?.closest('[data-budget-field]');
    if(!handle&&!budgetRow)return;
    if(handle){
      const tab=active,s=states[tab],f=chartFieldSpec(tab,'monthly');
      const ctm=handle.ownerSVGElement?.getScreenCTM(),model=hoverChartModel;
      if(!f||!ctm||!model)return;
      const events=contributions[tab]||[];
      const base=futureValue({...s,monthly:0},s.rate,tab==='index'?s.fees:0,events).value;
      const sensitivity=futureValue({...s,monthly:1},s.rate,tab==='index'?s.fees:0,events).value-base;
      if(!Number.isFinite(sensitivity)||sensitivity<=1e-8)return;
      chartDrag={type:'line',tab,id:'monthly',pointerId:event.pointerId,svg:handle.ownerSVGElement,ctm,model:{...model},base,sensitivity,field:f,x:event.clientX,y:event.clientY,moved:false};
    }else if(active==='budget'){
      const id=budgetRow.dataset.budgetField,f=chartFieldSpec(active,id);
      if(!f)return;
      chartDrag={type:'budget',tab:active,id,pointerId:event.pointerId,rect:track.getBoundingClientRect(),scale:Number(budgetRow.dataset.budgetScale),field:f,x:event.clientX,y:event.clientY,moved:false};
    }
    if(chartDrag){try{chart.setPointerCapture(event.pointerId);}catch(e){}event.preventDefault();}
  });
  chart.addEventListener('pointermove',event=>{
    const drag=chartDrag;
    if(!drag||drag.pointerId!==event.pointerId||active!==drag.tab)return;
    if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<4)return;
    drag.moved=true;
    let value;
    if(drag.type==='budget'){
      const ratio=clamp((drag.rect.right-event.clientX)/Math.max(1,drag.rect.width),0,1);
      value=ratio*drag.scale;
    }else{
      const point=drag.svg.createSVGPoint();point.x=event.clientX;point.y=event.clientY;
      const p=point.matrixTransform(drag.ctm.inverse()),m=drag.model;
      const requested=clamp((m.y0-p.y)/(m.y0-m.y1)*m.max,0,m.max*1.12);
      value=(requested-drag.base)/drag.sensitivity;
    }
    const f=drag.field,step=f[4]||1;
    value=clamp(f[2]+Math.round((value-f[2])/step)*step,f[2],f[3]);
    if(Number.isFinite(value)&&Math.abs(states[drag.tab][drag.id]-value)>1e-7){
      changeValue(drag.id,Number(value.toFixed(10)),'chart-drag');
      hideChartTip();
    }
  });
  function finishChartDrag(event){
    if(!chartDrag||event.pointerId!==chartDrag.pointerId)return;
    chartSuppressClick=chartDrag.moved;
    chartDrag=null;
    try{chart.releasePointerCapture(event.pointerId);}catch(e){}
  }
  chart.addEventListener('pointerup',finishChartDrag);
  chart.addEventListener('pointercancel',finishChartDrag);
  chart.addEventListener('click',event=>{
    if(!chartSuppressClick)return;
    chartSuppressClick=false;event.preventDefault();event.stopImmediatePropagation();
  },true);
  chart.addEventListener('keydown',event=>{
    const handle=event.target.closest('[data-chart-drag]');
    const bar=event.target.closest('[data-budget-field]');
    if((!handle&&!bar)||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))return;
    const id=handle?'monthly':bar.dataset.budgetField,f=chartFieldSpec(active,id);
    if(!f||goalPinned[active]?.includes(id))return;
    const sign=event.key==='ArrowUp'||event.key==='ArrowRight'?1:-1;
    event.preventDefault();event.stopImmediatePropagation();
    changeValue(id,adaptiveArrowValue(states[active][id],sign,f[6],f[2],f[3],f[4]),'chart-keyboard');
    const target=chart.querySelector(handle?'[data-chart-drag]':'[data-budget-field="'+id+'"]');
    target?.focus();
  });

  // Stage 7: explicit, one-time transfers. Never couple calculator values implicitly.
  function availableTransfers(tab){
    if(tab==='mortgage')return [{id:'mortgage-budget',to:'budget',field:'housing',label:'החזר ← תקציב',hint:'שכירות / משכנתא'}];
    if(tab==='budget')return [
      {id:'budget-savings',to:'savings',field:'monthly',label:'חיסכון ← תוכנית',hint:'הפקדה חודשית'},
      {id:'budget-index',to:'index',field:'monthly',label:'חיסכון ← השקעות',hint:'השקעה חודשית'}
    ];
    if(tab==='savings')return [{id:'savings-index',to:'index',field:'monthly',label:'הפקדה ← השקעות',hint:'השקעה חודשית'}];
    return [];
  }
  function transferValue(tab,route){
    if(tab==='mortgage'){
      const s=states.mortgage,r=schedule(Math.max(0,s.price-s.equity),s.rate,s.years,s.extra);
      return Math.round(r.payment+advanced.mortgage.insurance);
    }
    if(tab==='budget')return states.budget.savings;
    if(tab==='savings')return states.savings.monthly;
    return 0;
  }
  function updateTransferActions(){
    const holder=q('transferActions'),routes=availableTransfers(active);
    if(active==='position'){holder.hidden=false;holder.innerHTML=positionActionsHtml();return;} // 98-position-link
    holder.hidden=!routes.length;
    if(!routes.length){holder.innerHTML='';return;}
    holder.innerHTML='<span class="transfer-prefix">העברת נתונים:</span>'+
      routes.map(route=>'<button type="button" class="transfer-button" data-transfer="'+route.id+'" title="העברה חד־פעמית">'+escapeHtml(route.label)+'</button>').join('');
  }
  q('transferActions').addEventListener('click',event=>{
    const button=event.target.closest('[data-transfer]');if(!button)return;
    const source=active,route=availableTransfers(source).find(x=>x.id===button.dataset.transfer);
    if(!route)return;
    const f=configs[route.to].fields.find(x=>x[0]===route.field);if(!f)return;
    const value=transferValue(source,route);
    if(!Number.isFinite(value)||value<f[2]||value>f[3]){
      alert('לא ניתן להעביר '+money(value)+' · הערך מחוץ לטווח הקלט של המחשבון המקבל. ניתן להזין ערך מתאים ידנית.');
      return;
    }
    if(goalPinned[route.to]?.includes(route.field)||
      (goalPlans[route.to]?.locked&&goalPlans[route.to].solve===route.field)){
      alert('המשתנה במחשבון המקבל נעול או מחושב אוטומטית. שחרר נעילה תחילה.');
      return;
    }
    const old=states[route.to][route.field],label=fieldLabels[route.to][route.field]||f[1];
    if(!confirm('להעביר '+money(value)+' מ־'+compactTabName(tabLabels[source])+' אל '+compactTabName(tabLabels[route.to])+'?'+
      '\nהשדה: '+label+'\nערך קודם: '+money(old)+
      '\nהעברה חד־פעמית.'))return;
    states[route.to][route.field]=value;
    if(goalPlans[route.to]?.locked){
      if(!goalManuals[route.to])goalManuals[route.to]=Object.fromEntries(goalSolveChoices.map(([id])=>[id,states[route.to][id]]));
      goalManuals[route.to][route.field]=value;
      goalSolver(route.to);
    }
    activate(route.to);
    q('saveStatus').textContent='הועבר '+money(value)+' אל '+compactTabName(tabLabels[route.to])+' · ניתן לבטל באמצעות ביטול פעולה';
  });

  // Stage 8: deterministic Monte Carlo illustration, not an investment forecast.
  let riskLast=null;
  function riskEnvelope(s,events=[],volatility=18,samples=220){
    const totalMonths=Math.round(s.years*12),months=[0];
    for(let i=12;i<=totalMonths;i+=12)months.push(i);
    if(months[months.length-1]!==totalMonths)months.push(totalMonths);
    const buckets=months.map(()=>[]);
    const monthIndex=new Map(months.map((month,i)=>[month,i]));
    const byMonth=new Map();
    for(const e of events){
      if(!Number.isInteger(e.month)||e.month<1||e.month>totalMonths)continue;
      if(!byMonth.has(e.month))byMonth.set(e.month,[]);
      byMonth.get(e.month).push(e);
    }
    let hits=0;
    for(let run=0;run<samples;run++){
      let seed=(0x9E3779B9 ^ Math.imul(run+1,0x85EBCA6B))>>>0;
      const random=()=>{
        seed=(seed+0x6D2B79F5)>>>0;
        let t=seed;
        t=Math.imul(t^(t>>>15),t|1);
        t^=t+Math.imul(t^(t>>>7),t|61);
        return ((t^(t>>>14))>>>0)/4294967296;
      };
      let balance=s.initial,monthly=s.monthly,growth=1;
      buckets[0].push(balance);
      for(let month=1;month<=totalMonths;month++){
        if((month-1)%12===0){
          const u=Math.max(1e-9,random()),v=random();
          const normal=Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
          const annualGross=Math.max(.03,1+(s.rate+volatility*normal)/100)*(1-s.fees/100);
          growth=Math.pow(annualGross,1/12);
        }
        let extra=0;
        for(const event of byMonth.get(month)||[]){
          if(event.type==='monthly')monthly=event.amount;
          else if(event.type==='once')extra+=event.amount;
        }
        balance=Math.max(0,balance*growth+monthly+extra);
        const at=monthIndex.get(month);
        if(at!==undefined)buckets[at].push(balance);
      }
      if(balance>=s.goal)hits++;
    }
    const percentile=(arr,p)=>{
      const n=(arr.length-1)*p,i=Math.floor(n);
      return arr[i]+(arr[Math.min(i+1,arr.length-1)]-arr[i])*(n-i);
    };
    const low=[],median=[],high=[];
    for(const bucket of buckets){
      bucket.sort((a,b)=>a-b);
      low.push(percentile(bucket,.10));
      median.push(percentile(bucket,.50));
      high.push(percentile(bucket,.90));
    }
    return {months,low,median,high,goalShare:Math.round(100*hits/samples),runs:samples,volatility};
  }
  q('riskToggle').addEventListener('click',()=>{
    if(active!=='index')return;
    riskSettings.enabled=!riskSettings.enabled;
    renderResults();saveState();
  });
  q('riskVolatility').addEventListener('change',event=>{
    const v=Number(event.target.value);
    if(!Number.isFinite(v)||v<5||v>40)return;
    riskSettings.volatility=v;renderResults();saveState();
  });

  // Fixed-screen navigation: no wheel- or touch-scrolling required on any viewport.
  let screenPanel='inputs';
  let currentFieldPage=0;
  let layoutTab=null;
  const panels=['inputs','summary','chart','notes'];
  function setScreenPanel(panel){
    if(!panels.includes(panel))return;
    screenPanel=panel;
    document.body.dataset.screenPanel=panel;
    q('screenViews').querySelectorAll('[data-screen-panel]').forEach(button=>{
      const selected=button.dataset.screenPanel===panel;
      button.setAttribute('aria-selected',String(selected));
      button.tabIndex=selected?0:-1;
    });
    // A chart rendered while hidden has no measurable geometry.
    if(panel==='chart'&&typeof renderResults==='function')renderResults();
  }
  function applyViewportLayout(){
    const root=q('controlsBody');
    if(!root)return;
    const fields=[...root.children].filter(el=>!el.classList.contains('is-target-off'));   // v121: the target fields not on show
    if(layoutTab!==active){layoutTab=active;currentFieldPage=0;}
    root.dataset.count=String(fields.length);
    const mobile=window.matchMedia('(max-width:1050px)').matches;
    const available=window.innerHeight;
    // Page through inputs on narrow displays. All inputs remain mounted.
    // v109: the light phone version (html.phone-lite, 98-phone-lite.js) has compact rows and one bar less, so a page holds
    // more. Its rows differ in height (a select, a row of bands), so the page is measured: from the first guess, one field
    // less until the last field and the pager are inside the panel. A hidden panel cannot be measured and keeps the guess.
    const lite=document.documentElement.classList.contains('phone-lite');
    // v114: the light version shows every field (one row each, the slider opens under the row tapped), so it has no pages.
    let perPage=!mobile||lite?fields.length:
      available<=640?2:available<=820?3:4;
    const page=()=>{
      const pages=Math.max(1,Math.ceil(fields.length/Math.max(1,perPage)));
      currentFieldPage=Math.min(Math.max(0,currentFieldPage),pages-1);
      fields.forEach((element,index)=>{
        element.hidden=mobile&&(index<currentFieldPage*perPage||index>=(currentFieldPage+1)*perPage);
      });
      root.style.setProperty('--visible-count',String(mobile?Math.min(perPage,fields.length-currentFieldPage*perPage):fields.length));
      q('fieldPager').hidden=!mobile||pages===1;
      q('fieldPageLabel').textContent=(currentFieldPage+1)+' / '+pages;
      q('fieldPagePrev').disabled=currentFieldPage===0;
      q('fieldPageNext').disabled=currentFieldPage===pages-1;
    };
    page();
    const panel=root.closest('.panel');
    // v114: the measured paging of v109 is gone with the pages of the light version (its pages did not line up: a field
    // could be skipped and "הבא" could stop before the last page).
    if(!mobile){
      document.body.dataset.screenPanel='desktop';
    }else{
      document.body.dataset.screenPanel=screenPanel;
    }
  }
  q('screenViews').addEventListener('click',event=>{
    const button=event.target.closest('[data-screen-panel]');
    if(!button||button.dataset.screenPanel===screenPanel)return;
    // The light phone switch already animates its own result panel. Direct navigation in the full
    // phone layout uses the same soft page change, including data and notebook pages.
    if(event.isTrusted&&window.matchMedia('(max-width:1050px)').matches&&typeof fadeSwap==='function'){
      const visible=()=>document.querySelector(screenPanel==='inputs'?'#contentLayout .panel.controls':screenPanel==='notes'?'#contentLayout .notes-panel':'#contentLayout .results');
      fadeSwap('screen-panel',visible,()=>setScreenPanel(button.dataset.screenPanel),visible);
    }else setScreenPanel(button.dataset.screenPanel);
  });
  q('fieldPagePrev').addEventListener('click',()=>{
    const change=()=>{currentFieldPage=Math.max(0,currentFieldPage-1);applyViewportLayout();};
    if(typeof fadeSwap==='function')fadeSwap('field-page',q('controlsBody'),change,q('controlsBody'));
    else change();
  });
  q('fieldPageNext').addEventListener('click',()=>{
    const change=()=>{currentFieldPage++;applyViewportLayout();};
    if(typeof fadeSwap==='function')fadeSwap('field-page',q('controlsBody'),change,q('controlsBody'));
    else change();
  });
  let layoutFrame=null;
  window.addEventListener('resize',()=>{
    if(layoutFrame)cancelAnimationFrame(layoutFrame);
    layoutFrame=requestAnimationFrame(()=>{
      layoutFrame=null;applyViewportLayout();
      if(!window.matchMedia('(max-width:1050px)').matches||screenPanel==='chart')renderResults();
    });
  });

  // Overlay paging: forms stay fully reachable without free scrolling.
  const modalPages=new WeakMap();
  const paginatedOverlayIds=['scenarioOverlay','advancedOverlay','paletteOverlay','scheduleOverlay'];
  function updateModalPage(overlay){
    if(overlay.hidden)return;
    const state=modalPages.get(overlay);
    if(!state)return;
    const height=state.content.clientHeight;
    if(height<=0)return;
    const full=state.inner.scrollHeight;
    const step=Math.max(90,height-16);
    const maxOffset=Math.max(0,full-height);
    const pageCount=Math.max(1,Math.ceil(maxOffset/step)+1);
    state.page=Math.min(Math.max(0,state.page),pageCount-1);
    const offset=Math.min(maxOffset,state.page*step);
    state.inner.style.transform='translate3d(0,'+(-offset)+'px,0)';
    state.pager.hidden=pageCount<=1;
    state.label.textContent=(state.page+1)+' / '+pageCount;
    state.previous.disabled=state.page===0;
    state.next.disabled=state.page===pageCount-1;
  }
  function ensureModalPager(overlay){
    if(overlay.hidden)return;
    let state=modalPages.get(overlay);
    if(!state){
      const dialog=overlay.querySelector('.tool-dialog,.schedule-dialog');
      const content=dialog?.querySelector('.tool-content,.schedule-body');
      if(!dialog||!content)return;
      const inner=document.createElement('div');
      inner.className='modal-page-inner';
      while(content.firstChild)inner.appendChild(content.firstChild);
      content.appendChild(inner);
      const pager=document.createElement('nav');
      pager.className='modal-pager';
      pager.setAttribute('aria-label','עמודי חלונית');
      pager.innerHTML='<button type="button" data-modal-prev aria-label="הקודם">הקודם</button>'+
        '<span class="modal-page-count" aria-live="polite"></span>'+
        '<button type="button" data-modal-next aria-label="הבא">הבא</button>';
      dialog.appendChild(pager);
      state={
        content,inner,pager,page:0,
        label:pager.querySelector('.modal-page-count'),
        previous:pager.querySelector('[data-modal-prev]'),
        next:pager.querySelector('[data-modal-next]')
      };
      modalPages.set(overlay,state);
      const turnPage=delta=>{
        const before=state.page;
        state.page=Math.max(0,state.page+delta);
        updateModalPage(overlay);
        if(state.page!==before&&motionAllowed()){
          state.pageBlur?.cancel();
          state.pageBlur=inner.animate([{opacity:1,filter:'blur(0)'},{opacity:.55,filter:'blur(3px)',offset:.45},{opacity:1,filter:'blur(0)'}],{duration:220,easing:'ease-out'});   // v133: a dip through a blur
        }
      };
      state.previous.addEventListener('click',()=>turnPage(-1));
      state.next.addEventListener('click',()=>turnPage(1));
      let raf=null;
      const observer=new MutationObserver(()=>{
        if(raf)cancelAnimationFrame(raf);
        raf=requestAnimationFrame(()=>{raf=null;updateModalPage(overlay);});
      });
      observer.observe(inner,{childList:true,subtree:true,characterData:true});
    }
    state.page=0;
    requestAnimationFrame(()=>updateModalPage(overlay));
  }
  paginatedOverlayIds.forEach(id=>{
    const overlay=q(id);
    const observer=new MutationObserver(()=>{
      if(!overlay.hidden)ensureModalPager(overlay);
    });
    observer.observe(overlay,{attributes:true,attributeFilter:['hidden']});
  });
  window.addEventListener('resize',()=>{
    paginatedOverlayIds.forEach(id=>{
      const overlay=q(id);
      if(!overlay.hidden)requestAnimationFrame(()=>updateModalPage(overlay));
    });
  });

  // Each destination stores its own monthly amount. Changes flow only to the budget.
  (() => {
    const STORAGE='anav.allocation.planner.v1',MAX=24,PAGE=4,LIMIT=configs.budget.fields.find(f=>f[0]==='savings')[3];
    const colors=['#387d82','#a78e6e','#7289a5','#b57868','#7b8671','#9b7aa0','#c29c57'];
    const currency=new Intl.NumberFormat('he-IL',{style:'currency',currency:'ILS',maximumFractionDigits:2});
    const clean=n=>Math.round(Math.max(0,Math.min(LIMIT,Number(n)||0))*100)/100;
    const defaults=()=>({version:2,items:[]});
    function normalize(raw){
      if(!raw||typeof raw!=='object')return defaults();
      const rows=Array.isArray(raw.items)?raw.items.slice(0,MAX):[];
      let amounts;
      if(raw.version===2)amounts=rows.map(x=>clean(x?.amount));
      else{
        const weights=rows.map(x=>Math.max(0,Number(x?.pct)||0));
        const sum=weights.reduce((a,b)=>a+b,0);
        const total=Math.round(clean(raw.linkedToBudget?states.budget.savings:raw.amount)*100);
        let left=total;
        amounts=rows.map((x,i)=>{const cents=i===rows.length-1?left:Math.min(left,Math.round(total*(sum?weights[i]/sum:1/rows.length)));left-=cents;return cents/100;});
      }
      let left=LIMIT;
      const items=rows.map((x,i)=>{
        const amount=Math.min(left,amounts[i]);left=Math.round((left-amount)*100)/100;
        return {id:i+1,name:typeof x?.name==='string'?x.name.slice(0,60):'יעד '+(i+1),amount};
      });
      return {version:2,items};
    }
    let allocation;
    try{allocation=normalize(JSON.parse(localStorage.getItem(STORAGE)||'null'));}catch(_){allocation=defaults();}
    let page=0,opener=null;
    const get=id=>document.getElementById(id);
    const total=()=>Math.round(allocation.items.reduce((sum,item)=>sum+Math.round(item.amount*100),0))/100;
    const persist=()=>{try{localStorage.setItem(STORAGE,JSON.stringify(allocation));}catch(_){}};
    const remaining=i=>Math.max(0,Math.round((LIMIT-total()+allocation.items[i].amount)*100)/100);
    function syncBudget(){if(active==='budget')changeValue('savings',total(),'allocation');}
    const overlay=document.createElement('div');overlay.id='allocationOverlay';overlay.className='tool-overlay allocation-overlay';overlay.hidden=true;
    overlay.innerHTML=`<section class="tool-dialog allocation-dialog" role="dialog" aria-modal="true" aria-labelledby="allocationTitle">
      <header class="tool-head"><div><h2 id="allocationTitle">פילוח החיסכון החודשי</h2><p>יעדי חיסכון אישיים בסכומים חודשיים</p></div><button type="button" class="tool-close" id="allocationClose" aria-label="סגירה">×</button></header>
      <div class="allocation-content">
        <div class="allocation-summary"><span>סה״כ מוקצה</span><strong id="allocationAssigned"></strong><small id="allocationBudgetNote" aria-live="polite"></small></div>
        <div class="allocation-bar" id="allocationBar" role="img" aria-label="פילוח יעדי חיסכון"></div>
        <div class="allocation-list-head"><strong>יעדי החיסכון</strong><small id="allocationCount"></small></div>
        <div class="allocation-list" id="allocationList"></div>
        <nav class="allocation-pager" id="allocationPager" aria-label="עמודי יעדים"><button type="button" id="allocationPrev">הקודם</button><span id="allocationPage"></span><button type="button" id="allocationNext">הבא</button></nav>
        <div class="allocation-actions"><button type="button" class="tool-primary" id="allocationAdd">+ הוסף יעד</button><button type="button" class="allocation-reset" id="allocationReset">נקה פילוח</button></div>
        <p class="tool-hint">שינוי סכום באחד היעדים מעדכן את החיסכון הראשי בתקציב. שינוי ידני של החיסכון הראשי לא משנה את היעדים.</p>
      </div>
    </section>`;
    document.body.appendChild(overlay);
    function summary(){
      const sum=total();
      get('allocationAssigned').textContent=currency.format(sum);
      const budget=states.budget.savings;
      get('allocationBudgetNote').textContent=Math.abs(budget-sum)<.005?'תואם לתקציב':'חיסכון ראשי: '+currency.format(budget)+' · הוגדר עצמאית';
      get('allocationCount').textContent=allocation.items.length+' יעדים';
      const bar=get('allocationBar');bar.replaceChildren();
      allocation.items.forEach((item,i)=>{
        if(!sum||!item.amount)return;
        const piece=document.createElement('span');piece.style.width=(100*item.amount/sum)+'%';piece.style.background=colors[i%colors.length];
        piece.title=(item.name||'יעד '+(i+1))+': '+currency.format(item.amount);bar.append(piece);
      });
    }
    function setAmount(i,n){
      const amount=Math.min(clean(n),remaining(i));
      allocation.items[i].amount=amount;
      persist();syncBudget();summary();
      return amount;
    }
    function render(){
      const pages=Math.max(1,Math.ceil(allocation.items.length/PAGE));
      page=Math.min(page,pages-1);summary();
      const list=get('allocationList');list.replaceChildren();
      if(!allocation.items.length){const empty=document.createElement('p');empty.className='allocation-empty';empty.textContent='לא הוגדרו יעדים. הוסף יעד והזן את סכום החיסכון החודשי שלו.';list.append(empty);}
      allocation.items.slice(page*PAGE,(page+1)*PAGE).forEach((item,offset)=>{
        const i=page*PAGE+offset;
        const row=document.createElement('div');row.className='allocation-row';
        const head=document.createElement('div');head.className='allocation-row-head';
        const dot=document.createElement('i');dot.className='allocation-dot';dot.style.background=colors[i%colors.length];
        const name=document.createElement('input');name.className='allocation-name';name.type='text';name.maxLength=60;name.value=item.name;name.setAttribute('aria-label','שם יעד '+(i+1));
        name.addEventListener('input',()=>{item.name=name.value;persist();summary();});
        const value=document.createElement('strong');value.className='allocation-value';value.textContent=currency.format(item.amount);
        const del=document.createElement('button');del.type='button';del.className='allocation-delete';del.textContent='×';del.title='מחק יעד';del.setAttribute('aria-label','מחק יעד '+(i+1));
        del.addEventListener('click',()=>{allocation.items.splice(i,1);persist();syncBudget();render();});
        head.append(dot,name,value,del);
        const bottom=document.createElement('div');bottom.className='allocation-row-bottom';
        const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max=String(remaining(i));slider.step='any';slider.value=String(item.amount);slider.setAttribute('aria-label','סכום חודשי עבור '+item.name);
        const amount=document.createElement('input');amount.type='number';amount.inputMode='decimal';amount.min='0';amount.max=String(remaining(i));amount.step=String(adaptiveArrowStep(item.amount,'₪',50));amount.value=String(item.amount);amount.className='allocation-amount-input';amount.setAttribute('aria-label','סכום בשקלים ליעד '+(i+1));
        const applyArrow=(event,target)=>{
          const isNumber=target===amount;
          const keys=isNumber?['ArrowUp','ArrowDown']:['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'];
          if(!keys.includes(event.key)||event.altKey||event.ctrlKey||event.metaKey)return false;
          event.preventDefault();
          const direction=event.key==='ArrowUp'||event.key==='ArrowRight'?1:-1;
          const valueNow=Number(target.value);
          const saved=setAmount(i,adaptiveArrowValue(valueNow,direction,'₪',0,remaining(i),50));
          amount.value=String(saved);amount.step=String(adaptiveArrowStep(saved,'₪',50));
          slider.value=String(saved);value.textContent=currency.format(saved);
          // Keep other destinations' limits accurate without replacing the focused input.
          list.querySelectorAll('.allocation-row').forEach((visible,j)=>{
            const other=page*PAGE+j,maxValue=String(remaining(other));
            visible.querySelector('.allocation-amount-input').max=maxValue;
            visible.querySelector('input[type=range]').max=maxValue;
          });
          return true;
        };
        amount.addEventListener('input',()=>{amount.step=String(adaptiveArrowStep(Number(amount.value),'₪',50));});
        slider.addEventListener('keydown',event=>applyArrow(event,slider));
        slider.addEventListener('input',()=>{const n=Math.round(Number(slider.value)/10)*10;const saved=setAmount(i,n);amount.value=String(saved);value.textContent=currency.format(saved);});
        slider.addEventListener('change',render);
        amount.addEventListener('change',()=>{setAmount(i,amount.value);render();});
        amount.addEventListener('keydown',e=>{
          if(applyArrow(e,amount))return;
          if(e.key==='Enter'){e.preventDefault();amount.blur();}
        });
        const unit=document.createElement('span');unit.textContent='₪';
        bottom.append(slider,amount,unit);row.append(head,bottom);list.append(row);
      });
      get('allocationPager').hidden=pages<=1;get('allocationPage').textContent=(page+1)+' / '+pages;
      get('allocationPrev').disabled=page===0;get('allocationNext').disabled=page===pages-1;
      get('allocationAdd').disabled=allocation.items.length>=MAX;
    }
    function close(){overlay.hidden=true;document.body.classList.remove('schedule-open');opener?.focus?.();}
    get('controlsBody').addEventListener('click',e=>{
      if(!e.target.closest('[data-open-allocation]')||active!=='budget')return;
      document.querySelectorAll('.tool-overlay:not([hidden])').forEach(el=>el.hidden=true);
      opener=document.activeElement;overlay.hidden=false;document.body.classList.add('schedule-open');render();get('allocationClose').focus();
    });
    get('allocationClose').addEventListener('click',close);
    overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden){e.preventDefault();e.stopImmediatePropagation();close();}},{capture:true});
    get('allocationAdd').addEventListener('click',()=>{
      if(allocation.items.length>=MAX)return;
      const i=allocation.items.length;allocation.items.push({id:i+1,name:'יעד '+(i+1),amount:0});
      page=Math.floor(i/PAGE);persist();render();get('allocationList').querySelector('.allocation-row:last-child .allocation-name')?.focus();
    });
    get('allocationReset').addEventListener('click',()=>{
      if(!window.confirm('למחוק את כל יעדי החיסכון ולאפס את החיסכון הראשי לאפס?'))return;
      allocation=defaults();page=0;persist();syncBudget();render();
    });
    get('allocationPrev').addEventListener('click',()=>{page--;render();});
    get('allocationNext').addEventListener('click',()=>{page++;render();});
  })();

  // Export / backup / restore / print live in one menu; the original button ids are unchanged.
  (function(){
    const menu=q('dataMenu'),btn=q('dataMenuBtn'),list=q('dataMenuList');
    if(!menu||!btn||!list)return;
    // v106: on a phone the menu opened past the screen's edge. It opens toward the side with room.
    const fit=()=>{
      delete list.dataset.flip;
      const r=list.getBoundingClientRect();
      if(r.right>innerWidth-6||r.left<6)list.dataset.flip='';
      const f=list.getBoundingClientRect();
      if(f.right>innerWidth-6||f.left<6)delete list.dataset.flip; // no better on the other side either
    };
    const setOpen=open=>{list.hidden=!open;btn.setAttribute('aria-expanded',String(open));if(open)fit();};
    const close=()=>{if(!list.hidden)setOpen(false);};
    btn.addEventListener('click',e=>{e.stopPropagation();setOpen(list.hidden);});
    list.addEventListener('click',e=>{if(e.target.closest('button'))setOpen(false);});
    document.addEventListener('click',e=>{if(!list.hidden&&!menu.contains(e.target))setOpen(false);});
    // v106: a phone does not send 'click' for a tap on a plain area, so the menu stayed open. Any touch outside it
    // closes it (in the capture phase, as some controls stop the event), and so do scrolling, resizing and moving
    // to another area, screen or calculator tab: the menu is part of the calculators' toolbar.
    document.addEventListener('pointerdown',e=>{if(!list.hidden&&!menu.contains(e.target))setOpen(false);},true);
    document.addEventListener('scroll',e=>{if(!list.hidden&&!list.contains(e.target))close();},true);
    window.addEventListener('resize',close);
    document.addEventListener('visibilitychange',close);
    for(const ev of ['anav:budget-view','anav:invest-view','anav:home-view'])window.addEventListener(ev,close);
    {const mo=new MutationObserver(close);mo.observe(document.body,{attributes:true,attributeFilter:['data-screen-panel']});
     const app=document.getElementById('financeApp');if(app)mo.observe(app,{attributes:true,attributeFilter:['data-area','data-theme']});}
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){setOpen(false);btn.focus();}});
    q('printBtn').addEventListener('click',()=>{setTimeout(()=>window.print(),50);});
  })();

  // Header market strip: live S&P 500, BTC and USD/ILS quotes with daily change colour, and the CNN Fear & Greed gauge.
  // S&P 500, USD/ILS and CNN come from the site's own function (/api/market?strip=1), never through public CORS proxies (v073).
  // Everything is decorative and loaded after the page; failures leave a quiet placeholder.
  (function(){
    const strip=q('marketStrip');
    if(!strip)return;
    const conn=navigator.connection;
    if(conn&&conn.saveData)return;
    // Live quotes: price plus daily change, coloured by direction.
    async function getJson(urls){
      for(const url of urls){
        try{
          const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),7000);
          const r=await fetch(url,{signal:ctl.signal});clearTimeout(t);
          if(r.ok)return await r.json();
        }catch(e){}
      }
      throw new Error('unreachable');
    }
    function setQuote(id,price,pct,digits,prefix){
      const tile=q(id);
      if(!tile)return;
      if(!Number.isFinite(price)||!(price>0)){if(!tile.classList.contains('mk-up')&&!tile.classList.contains('mk-down')&&!tile.classList.contains('mk-flat'))tile.classList.add('mk-offline');return;}
      const first=!tile.matches('.mk-up,.mk-down,.mk-flat');   // v121: a price that was loading comes into focus
      tile.querySelector('.mk-val').textContent=prefix+price.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
      if(first&&typeof blurIn==='function')requestAnimationFrame(()=>blurIn([tile.querySelector('.mk-val'),tile.querySelector('.mk-chg')]));
      tile.classList.remove('mk-offline','mk-up','mk-down','mk-flat');
      if(!Number.isFinite(pct)){tile.querySelector('.mk-chg').textContent='';tile.classList.add('mk-flat');return;}
      tile.querySelector('.mk-chg').innerHTML='<i class="inv-tri'+(pct>=0?' is-up':'')+'" aria-hidden="true"></i>'+Math.abs(pct).toFixed(2)+'%';
      tile.classList.add(pct>=0?'mk-up':'mk-down');
    }
    const change=x=>x&&x.previousClose>0?(x.price/x.previousClose-1)*100:NaN;
    const SRC={twelvedata:'Twelve Data',yahoo:'Yahoo Finance',cnn:'CNN',ecb:'ECB, שער יומי'};
    const when=iso=>{const t=Date.parse(iso||'');return Number.isFinite(t)?new Date(t).toLocaleString('he-IL',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}):'';};
    function tileTitle(id,name,x){const tile=q(id);if(tile&&x)tile.title=[name,SRC[x.source]||x.source,when(x.asOf)].filter(Boolean).join(' · ');}
    async function loadBtc(){
      try{
        const j=await getJson(['https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT']);
        setQuote('mkBtc',Number(j.lastPrice),Number(j.priceChangePercent),0,'$');
      }catch(e){
        try{
          const j=await getJson(['https://api.exchange.coinbase.com/products/BTC-USD/stats']);
          const last=Number(j.last),open=Number(j.open);
          setQuote('mkBtc',last,(last/open-1)*100,0,'$');
        }catch(e2){if(!q('mkBtc').classList.contains('mk-up')&&!q('mkBtc').classList.contains('mk-down'))q('mkBtc').classList.add('mk-offline');}
      }
    }
    const rate=v=>v<25?'EXTREME FEAR':v<45?'FEAR':v<55?'NEUTRAL':v<75?'GREED':'EXTREME GREED';
    const BANDS=[0,25,45,55,75,100];
    const NS='http://www.w3.org/2000/svg';
    function pt(v,r){const a=Math.PI*(1-v/100);return [(50+r*Math.cos(a)).toFixed(2),(50-r*Math.sin(a)).toFixed(2)];}
    function arc(v0,v1,r){const p0=pt(v0,r),p1=pt(v1,r);return 'M'+p0.join(' ')+' A'+r+' '+r+' 0 0 1 '+p1.join(' ');}
    function el(name,attrs){const e=document.createElementNS(NS,name);for(const k in attrs)e.setAttribute(k,attrs[k]);return e;}
    // CNN style half-circle gauge in one neutral tone: the active band is dark, the needle shows the exact value.
    function drawDial(now){
      const svg=q('mkDial');svg.textContent='';
      const gap=1.2;
      BANDS.slice(0,-1).forEach((lo,i)=>{
        const hi=BANDS[i+1],active=now>=lo&&(now<hi||(i===BANDS.length-2&&now<=hi));
        svg.appendChild(el('path',{d:arc(lo+gap,hi-gap,41),fill:'none','stroke-width':active?8:6,'stroke-linecap':'butt',stroke:active?'#3f372f':'rgba(60,45,30,.20)'}));
      });
      const tip=pt(now,33);
      svg.appendChild(el('line',{x1:50,y1:50,x2:tip[0],y2:tip[1],stroke:'#3f372f','stroke-width':2.2,'stroke-linecap':'round'}));
      svg.appendChild(el('circle',{cx:50,cy:50,r:3.2,fill:'#3f372f'}));
    }
    // points: oldest first, numbers 0-100
    function drawFng(points,label,source){
      const tile=q('mkFng'),val=q('mkFngVal'),lbl=q('mkFngLbl');
      const values=points.filter(Number.isFinite);
      if(!values.length){tile.classList.add('mk-offline');return;}
      const now=Math.max(0,Math.min(100,values[values.length-1]));
      if(!tile.dataset.band&&typeof blurIn==='function')requestAnimationFrame(()=>blurIn([val,lbl]));   // v121: the first value
      val.textContent=String(Math.round(now));
      lbl.textContent=label||rate(now);
      drawDial(now);
      tile.title='Fear & Greed '+Math.round(now)+' · '+lbl.textContent+(source==='crypto'?' · crypto index':' · CNN');
      tile.classList.toggle('mk-crypto',source==='crypto');
      tile.dataset.band=now<25?'xfear':now<45?'fear':now<55?'neutral':now<75?'greed':'xgreed';
      tile.classList.remove('mk-offline');
    }
    // CNN through the site function; when it is not there (a plain static server) the crypto index stands in, marked as such.
    const FNG_KEY='anav.fng.v4';
    async function fromCrypto(){
      const r=await fetch('https://api.alternative.me/fng/?limit=30&format=json');
      const j=await r.json();
      const pts=j.data.map(d=>Number(d.value)).reverse();
      return {points:pts,label:rate(pts[pts.length-1]),source:'crypto'};
    }
    async function showFng(fng){
      let cached=null;
      try{cached=JSON.parse(localStorage.getItem(FNG_KEY)||'null');}catch(e){}
      let res=fng?{points:fng.history,label:fng.rating||rate(fng.score),source:'cnn'}:null;
      if(!res&&cached&&cached.res&&cached.res.source==='cnn'&&Date.now()-cached.t<1800000)res=cached.res;
      if(!res){try{res=await fromCrypto();}catch(e){}}
      if(res){drawFng(res.points,res.label,res.source);try{localStorage.setItem(FNG_KEY,JSON.stringify({t:Date.now(),res}));}catch(e){}}
      else if(cached&&cached.res)drawFng(cached.res.points,cached.res.label,cached.res.source);
      else q('mkFng').classList.add('mk-offline');
    }
    // USD/ILS without the function: the last two ECB daily rates (change from the previous business day).
    async function usdFromEcb(){
      const from=new Date(Date.now()-10*864e5).toISOString().slice(0,10);
      const j=await getJson(['https://api.frankfurter.dev/v1/'+from+'..?base=USD&symbols=ILS']);
      const days=Object.keys(j.rates||{}).sort(),last=days[days.length-1],prev=days[days.length-2];
      const price=Number(last&&j.rates[last].ILS),before=Number(prev&&j.rates[prev].ILS);
      return price>0?{price,previousClose:before>0?before:null,asOf:last+'T16:00:00Z',source:'ecb'}:null;
    }
    async function loadStrip(){
      let j=null;
      try{j=await getJson(['/api/market?strip=1']);}catch(e){}
      showFng(j&&j.fng);
      const spx=j&&j.spx;
      setQuote('mkSpx',spx?spx.price:NaN,change(spx),2,'');tileTitle('mkSpx','S&P 500',spx);
      let fx=j&&j.usdils;
      if(!fx){try{fx=await usdFromEcb();}catch(e){}}
      setQuote('mkUsd',fx?fx.price:NaN,change(fx),3,'₪');tileTitle('mkUsd','דולר / שקל',fx);
    }
    function start(){
      if(!strip.getClientRects().length)return; // hidden in narrow layouts: do not load anything
      try{localStorage.removeItem("anav.fng.v3");}catch(e){}
      loadBtc();loadStrip();
      setInterval(()=>{if(!document.hidden)loadBtc();},120000);
      setInterval(()=>{if(!document.hidden)loadStrip();},300000);
    }
    const later=()=>('requestIdleCallback' in window?requestIdleCallback(start,{timeout:4000}):setTimeout(start,1500));
    if(document.readyState==='complete')later();else window.addEventListener('load',later,{once:true});
  })();

  // Portfolio engine: pure calculations (no DOM). Tables, cards, charts and the Excel export all read compute().
  // Source data = transactions + broker snapshots + settings. Market prices live in a separate layer.
  // Money is summed in integer minor units (cents/agorot) so totals never drift; quantities keep 8 decimals.
  const PortfolioEngine=(()=>{
    const SCHEMA=1;
    const MARKETS={
      US:{label:'ארה״ב',currency:'USD'},
      TASE:{label:'ת״א',currency:'ILS'},
      CRYPTO:{label:'קריפטו',currency:'USD'}
    };
    const TYPES=['buy','sell','deposit','withdrawal','fx','dividend','fee'];
    const CURRENCIES=['USD','ILS'];
    const EPS=1e-9;
    const cents=x=>Math.round((Number(x)||0)*100);
    const q8=x=>Math.round((Number(x)||0)*1e8)/1e8;
    const isDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
    const dayDiff=(a,b)=>Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5);
    const todayIso=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    const uid=p=>(p||'t')+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
    const cleanSymbol=s=>String(s||'').trim().toUpperCase().replace(/\s+/g,'');

    // Trade plan kept on the trade's first buy: reason, tags, target, stop, planned holding days, exit reason.
    function normalizePlan(p){
      if(!p||typeof p!=='object')return null;
      const txt=(v,n)=>String(v??'').trim().slice(0,n);
      const pos=v=>{const x=Number(v);return Number.isFinite(x)&&x>0?x:null;};
      const out={reason:txt(p.reason,600),tags:(Array.isArray(p.tags)?p.tags:String(p.tags||'').split(','))
        .map(x=>txt(x,30)).filter(Boolean).slice(0,10),target:pos(p.target),stop:pos(p.stop),
        horizonDays:pos(p.horizonDays)?Math.round(pos(p.horizonDays)):null,exitReason:txt(p.exitReason,600)};
      return out.reason||out.tags.length||out.target||out.stop||out.horizonDays||out.exitReason?out:null;
    }
    function defaults(){
      return {schema:SCHEMA,settings:{fees:{US:7.5,TASE:7,CRYPTO:0}},instruments:{},transactions:[],snapshots:[]};
    }
    // Accepts anything (old versions, partial backups) and returns a valid state; unknown records are dropped, never guessed.
    function normalize(raw){
      const s=defaults();
      if(!raw||typeof raw!=='object')return s;
      const fees=raw.settings?.fees||{};
      for(const m of Object.keys(MARKETS))if(Number.isFinite(fees[m])&&fees[m]>=0)s.settings.fees[m]=fees[m];
      for(const [sym,ins] of Object.entries(raw.instruments||{})){
        const symbol=cleanSymbol(sym);if(!symbol||!ins)continue;
        const market=MARKETS[ins.market]?ins.market:'US';
        s.instruments[symbol]={symbol,market,currency:MARKETS[market].currency,name:String(ins.name||''),sector:String(ins.sector||''),kind:String(ins.kind||'')};
      }
      for(const t of Array.isArray(raw.transactions)?raw.transactions:[]){
        if(!t||!TYPES.includes(t.type)||!isDate(t.date))continue;
        const tx={id:String(t.id||uid()),type:t.type,date:t.date,note:String(t.note||'').slice(0,2000)};
        if(t.type==='buy'||t.type==='sell'){
          tx.symbol=cleanSymbol(t.symbol);if(!tx.symbol)continue;
          tx.qty=q8(t.qty);tx.price=Number(t.price)||0;tx.fee=Math.max(0,Number(t.fee)||0);
          if(Number.isFinite(t.fxRate)&&t.fxRate>0){tx.fxRate=t.fxRate;if(t.fxSource==='ecb')tx.fxSource='ecb';}
          const plan=normalizePlan(t.tradePlan);if(plan)tx.tradePlan=plan;
          if(t.type==='buy'&&t.opening===true)tx.opening=true;
        }else if(t.type==='fx'){
          tx.from=CURRENCIES.includes(t.from)?t.from:'ILS';tx.amount=Number(t.amount)||0;tx.rate=Number(t.rate)||0;
        }else{
          tx.currency=CURRENCIES.includes(t.currency)?t.currency:'ILS';tx.amount=Number(t.amount)||0;
          if(t.symbol)tx.symbol=cleanSymbol(t.symbol);
        }
        if(t.source)tx.source=String(t.source);
        if(t.importKey)tx.importKey=String(t.importKey);
        s.transactions.push(tx);
      }
      for(const p of Array.isArray(raw.snapshots)?raw.snapshots:[]){
        if(!p||!isDate(p.date)||!Number.isFinite(Number(p.value)))continue;
        s.snapshots.push({id:String(p.id||uid('s')),date:p.date,value:Number(p.value),currency:'ILS',note:String(p.note||'')});
      }
      return s;
    }
    function instrumentOf(state,symbol){
      return state.instruments[symbol]||{symbol,market:'US',currency:'USD',name:'',sector:'',kind:''};
    }
    // Chronological order; same-day records keep the order they were entered in.
    function ordered(list){return list.map((t,i)=>[t,i]).sort((a,b)=>a[0].date<b[0].date?-1:a[0].date>b[0].date?1:a[1]-b[1]).map(x=>x[0]);}

    // Cash effect of one transaction, per currency, in minor units. Trades create their own cash flow,
    // so a deposit is never also typed as a cash movement for a purchase (no double counting).
    function cashFlows(tx,state){
      if(tx.type==='buy'||tx.type==='sell'){
        // A holding from before tracking began: its cost was paid outside the tracked cash.
        if(tx.opening)return [];
        const cur=instrumentOf(state,tx.symbol).currency,gross=cents(tx.qty*tx.price),fee=cents(tx.fee);
        return [[cur,tx.type==='buy'?-(gross+fee):gross-fee]];
      }
      if(tx.type==='fx'){
        const to=tx.from==='ILS'?'USD':'ILS';
        const out=tx.from==='ILS'?tx.amount/tx.rate:tx.amount*tx.rate;
        return [[tx.from,-cents(tx.amount)],[to,cents(out)]];
      }
      const sign=tx.type==='deposit'||tx.type==='dividend'?1:-1;
      return [[tx.currency,sign*cents(Math.abs(tx.amount))]];
    }

    function compute(raw,market,opts){
      const state=raw&&raw.schema===SCHEMA?raw:normalize(raw);
      const today=opts?.today||todayIso();
      const quotes=market?.quotes||{},usdIls=market?.fx?.USDILS?.rate;
      const cash={USD:0,ILS:0},netDeposits={USD:0,ILS:0},openingCapital={USD:0,ILS:0},depositEvents=[];
      const pos={},trades=[],issues=[],txInfo={};
      for(const tx of ordered(state.transactions)){
        const flows=cashFlows(tx,state);
        for(const [cur,c] of flows)cash[cur]+=c;
        txInfo[tx.id]={cash:flows};
        if(tx.type==='deposit'||tx.type==='withdrawal'){
          const c=flows[0][1];netDeposits[tx.currency]+=c;depositEvents.push({date:tx.date,currency:tx.currency,cents:c});
        }
        if(tx.type!=='buy'&&tx.type!=='sell')continue;
        // Opening holdings count as capital brought in (at cost), so profit is not inflated by their value.
        if(tx.opening){
          const cur=instrumentOf(state,tx.symbol).currency,c=cents(tx.qty*tx.price)+cents(tx.fee);
          openingCapital[cur]+=c;
          if(cur==='ILS')depositEvents.push({date:tx.date,currency:'ILS',cents:c,opening:true});
          else if(tx.fxRate)depositEvents.push({date:tx.date,currency:'ILS',cents:Math.round(c*tx.fxRate),opening:true});
        }
        const ins=instrumentOf(state,tx.symbol);
        const p=pos[tx.symbol]||(pos[tx.symbol]={symbol:tx.symbol,currency:ins.currency,qty:0,cost:0,costIls:0,ilsKnown:true,realized:0,realizedIls:0,realizedIlsKnown:true,fees:0,trade:null});
        const gross=cents(tx.qty*tx.price),fee=cents(tx.fee);
        if(tx.type==='buy'){
          if(!p.trade){
            p.trade={id:'tr-'+tx.id,symbol:tx.symbol,currency:ins.currency,market:ins.market,txIds:[],startDate:tx.date,endDate:null,status:'open',
              buys:0,sells:0,boughtQty:0,soldQty:0,buyCost:0,sellProceeds:0,fees:0,realized:0,maxQty:0,plan:tx.tradePlan||null,legs:[],segStart:tx.date};
            trades.push(p.trade);
          }
          p.qty=q8(p.qty+tx.qty);p.cost+=gross+fee;p.fees+=fee;
          if(ins.currency==='USD'){if(tx.fxRate)p.costIls+=Math.round((gross+fee)*tx.fxRate);else p.ilsKnown=false;}
          const t=p.trade;
          // A buy after a sale starts a new swing (leg); consecutive sales share the leg's start.
          if(t.legs.length&&t.lastWasSell)t.segStart=tx.date;
          t.lastWasSell=false;
          t.txIds.push(tx.id);t.buys++;t.boughtQty=q8(t.boughtQty+tx.qty);t.buyCost+=gross+fee;t.fees+=fee;t.maxQty=Math.max(t.maxQty,p.qty);
          txInfo[tx.id].tradeId=t.id;
        }else{
          if(tx.qty>p.qty+EPS){issues.push({txId:tx.id,code:'oversell',held:p.qty,message:'מכירה של '+tx.qty+' '+tx.symbol+' כשמוחזקות רק '+p.qty});cash[ins.currency]-=flows[0][1];txInfo[tx.id].cash=[];txInfo[tx.id].ignored=true;continue;}
          const closing=Math.abs(tx.qty-p.qty)<=EPS;
          const removed=closing?p.cost:Math.round(p.cost*tx.qty/p.qty);
          const proceeds=gross-fee,gain=proceeds-removed;
          p.realized+=gain;p.fees+=fee;
          if(ins.currency==='USD'){
            const removedIls=closing?p.costIls:Math.round(p.costIls*tx.qty/p.qty);
            if(p.ilsKnown&&tx.fxRate){const g=Math.round(proceeds*tx.fxRate)-removedIls;p.realizedIls+=g;txInfo[tx.id].realizedIls=g;txInfo[tx.id].fxEffect=g-Math.round(gain*tx.fxRate);}
            else p.realizedIlsKnown=false;
            p.costIls-=removedIls;
          }
          p.cost-=removed;p.qty=closing?0:q8(p.qty-tx.qty);
          const t=p.trade;
          if(t){t.txIds.push(tx.id);t.sells++;t.soldQty=q8(t.soldQty+tx.qty);t.sellProceeds+=proceeds;t.fees+=fee;t.realized+=gain;txInfo[tx.id].tradeId=t.id;
            // Each sale is one leg of the trade: its result is measured against the average cost of what was sold.
            t.legs.push({id:'lg-'+tx.id,txId:tx.id,tradeId:t.id,symbol:t.symbol,currency:t.currency,market:t.market,n:t.legs.length+1,
              startDate:t.segStart,endDate:tx.date,days:dayDiff(t.segStart,tx.date),qty:tx.qty,price:tx.price,avgCost:tx.qty?removed/100/tx.qty:null,
              cost:removed,proceeds,fee,gain,returnPct:removed?gain/removed*100:null,closesTrade:closing});
            t.lastWasSell=true;}
          txInfo[tx.id].realized=gain;
          if(p.qty===0){
            if(t){t.status='closed';t.endDate=tx.date;}
            p.trade=null;p.cost=0;p.costIls=0;p.ilsKnown=true;
          }
        }
      }
      // Trade metrics: net = everything received − everything paid, after fees (the Excel "שינוי נטו", fees always included).
      for(const t of trades){
        delete t.segStart;delete t.lastWasSell;
        t.legWins=t.legs.filter(l=>l.gain>0).length;t.legLosses=t.legs.filter(l=>l.gain<0).length;
        t.net=t.status==='closed'?t.sellProceeds-t.buyCost:null;
        t.days=dayDiff(t.startDate,t.endDate||today);
        t.gross=t.net===null?null:t.net+t.fees;
        t.returnPct=t.net===null||!t.buyCost?null:t.net/t.buyCost*100;
      }
      // Holdings with market value. A missing price stays missing: value, profit and weight are null, never 0.
      const holdings=Object.values(pos).filter(p=>p.qty>EPS).map(p=>{
        const ins=instrumentOf(state,p.symbol),quote=quotes[p.symbol];
        const price=quote&&Number.isFinite(quote.price)?quote.price:null;
        const value=price===null?null:cents(p.qty*price);
        const unrealized=value===null?null:value-p.cost;
        const fx=ins.currency==='USD'?usdIls:1;
        return {symbol:p.symbol,market:ins.market,currency:ins.currency,name:ins.name,sector:ins.sector,kind:ins.kind,qty:p.qty,cost:p.cost,
          avgCost:p.qty?p.cost/100/p.qty:null,price,priceAsOf:quote?.asOf||null,priceSource:quote?.source||null,value,unrealized,
          unrealizedPct:unrealized===null||!p.cost?null:unrealized/p.cost*100,realized:p.realized,
          valueIls:value===null||!Number.isFinite(fx)?null:Math.round(value*fx),
          costIls:ins.currency==='USD'?(p.ilsKnown?p.costIls:null):p.cost,
          tradeId:p.trade?.id||null};
      }).sort((a,b)=>(b.valueIls??-1)-(a.valueIls??-1)||a.symbol.localeCompare(b.symbol));
      const cashIls=Number.isFinite(usdIls)?cash.ILS+Math.round(cash.USD*usdIls):null;
      const missing=holdings.filter(h=>h.valueIls===null).map(h=>h.symbol);
      const totalIls=cashIls===null||missing.length?null:cashIls+holdings.reduce((s,h)=>s+h.valueIls,0);
      for(const h of holdings)h.weight=totalIls?h.valueIls/totalIls*100:null;
      const closed=trades.filter(t=>t.status==='closed');
      const byCur=cur=>{
        const c=closed.filter(t=>t.currency===cur),all=trades.filter(t=>t.currency===cur);
        return {closed:c.length,wins:c.filter(t=>t.net>0).length,net:c.reduce((s,t)=>s+t.net,0),
          fees:all.reduce((s,t)=>s+t.fees,0),buyVolume:all.reduce((s,t)=>s+t.buyCost,0),sellVolume:all.reduce((s,t)=>s+t.sellProceeds,0)};
      };
      // All trades in the same symbol, as one history: separate trades (flat in between) stay separate, and are also summed here.
      const bySymbol=[];
      for(const t of trades){
        let g=bySymbol.find(x=>x.symbol===t.symbol);
        if(!g){g={symbol:t.symbol,currency:t.currency,market:t.market,tradeIds:[],trades:0,closed:0,wins:0,losses:0,open:0,net:0,realized:0,buyCost:0,fees:0,legs:0,legWins:0,firstDate:t.startDate,lastDate:t.endDate||today};bySymbol.push(g);}
        g.tradeIds.push(t.id);g.trades++;g.legs+=t.legs.length;g.legWins+=t.legWins;g.fees+=t.fees;g.realized+=t.realized;
        if(t.status==='closed'){g.closed++;g.net+=t.net;g.buyCost+=t.buyCost;if(t.net>0)g.wins++;else if(t.net<0)g.losses++;}else g.open++;
        if(t.startDate<g.firstDate)g.firstDate=t.startDate;const end=t.endDate||today;if(end>g.lastDate)g.lastDate=end;
      }
      for(const g of bySymbol){
        g.returnPct=g.buyCost?g.net/g.buyCost*100:null;
        g.tradeIds.forEach((id,i)=>{const t=trades.find(x=>x.id===id);t.symbolTrade=i+1;t.symbolTrades=g.trades;});
      }
      const legs=trades.flatMap(t=>t.legs);
      const summary={
        trades:trades.length,open:trades.length-closed.length,closed:closed.length,
        legs:legs.length,legWins:legs.filter(l=>l.gain>0).length,legLosses:legs.filter(l=>l.gain<0).length,
        legWinRate:legs.length?legs.filter(l=>l.gain>0).length/legs.length*100:null,
        multiLegTrades:trades.filter(t=>t.legs.length>1).length,
        symbols:new Set(trades.map(t=>t.symbol)).size,
        winRate:closed.length?closed.filter(t=>t.net>0).length/closed.length*100:null,
        avgDaysClosed:closed.length?closed.reduce((s,t)=>s+t.days,0)/closed.length:null,
        byCurrency:{USD:byCur('USD'),ILS:byCur('ILS')}
      };
      return {state,today,cash,cashIls,netDeposits,holdings,trades,bySymbol,issues,txInfo,summary,totalIls,missingPrices:missing,usdIls:Number.isFinite(usdIls)?usdIls:null,
        openingCapital,openingIlsMissing:state.transactions.some(t=>t.opening&&instrumentOf(state,t.symbol).currency==='USD'&&!t.fxRate),
        performance:performance(state.snapshots,depositEvents)};
    }

    // Broker snapshots vs deposits (the Excel equity sheet). Daily return removes the day's deposits/withdrawals,
    // exactly like the sheet's "תנועה אחוזית": r = (V − F) / V_prev − 1. Period return chains the daily returns (TWR).
    function performance(snapshots,depositEvents){
      const snaps=ordered(snapshots).filter((s,i,a)=>i===a.length-1||a[i+1].date!==s.date);
      const ils=depositEvents.filter(e=>e.currency==='ILS');
      let k=0,cum=0,prev=null;const rows=[];
      for(const s of snaps){
        let flow=0;
        while(k<ils.length&&ils[k].date<=s.date){if(!prev||ils[k].date>prev.date)flow+=ils[k].cents;cum+=ils[k].cents;k++;}
        const value=cents(s.value);
        const daily=prev&&prev.value?((value-flow)/prev.value-1)*100:null;
        rows.push({date:s.date,value,netDeposits:cum,profit:value-cum,flow,daily,id:s.id});
        prev={date:s.date,value};
      }
      let twr=null;
      for(const r of rows)if(r.daily!==null)twr=((twr===null?1:1+twr/100)*(1+r.daily/100)-1)*100;
      return {rows,twr};
    }

    // Validation for the form: runs the whole ledger with the candidate so a sale can be checked against what was held on that date.
    function validate(state,tx,market){
      const errors={};
      if(!isDate(tx.date))errors.date='צריך תאריך';
      else if(tx.date>todayIso())errors.date='תאריך עתידי';
      if(tx.type==='buy'||tx.type==='sell'){
        if(!cleanSymbol(tx.symbol))errors.symbol='צריך סימול';
        if(!(tx.qty>0))errors.qty='כמות חיובית';
        if(!(tx.price>0))errors.price='מחיר חיובי';
        if(!(tx.fee>=0))errors.fee='עמלה 0 או יותר';
        if(tx.fxRate!==undefined&&!(tx.fxRate>0))errors.fxRate='שער חיובי';
      }else if(tx.type==='fx'){
        if(!(tx.amount>0))errors.amount='סכום חיובי';
        if(!(tx.rate>0))errors.rate='שער חיובי';
      }else if(!(tx.amount>0))errors.amount='סכום חיובי';
      if(!Object.keys(errors).length&&tx.type==='sell'){
        const others=state.transactions.filter(t=>t.id!==tx.id);
        const r=compute({...state,transactions:[...others,tx]},market,{});
        const bad=r.issues.find(i=>i.txId===tx.id);
        if(bad)errors.qty='מוחזקות רק '+bad.held+' יחידות בתאריך זה';
        // Editing an earlier sale must not break a later one either.
        const later=r.issues.find(i=>i.txId!==tx.id);
        if(!bad&&later)errors.qty='השינוי יוצר מכירה ללא אחזקה בהמשך ('+later.message+')';
      }
      return errors;
    }
    function heldOn(state,symbol,date,excludeId){
      let qty=0;
      for(const t of ordered(state.transactions)){
        if(t.id===excludeId||t.symbol!==symbol||t.date>date)continue;
        if(t.type==='buy')qty=q8(qty+t.qty);else if(t.type==='sell')qty=Math.max(0,q8(qty-t.qty));
      }
      return qty;
    }
    return {SCHEMA,MARKETS,TYPES,defaults,normalize,normalizePlan,compute,validate,heldOn,cashFlows,instrumentOf,ordered,cleanSymbol,isDate,todayIso,uid,cents,dayDiff};
  })();
  // Portfolio storage. Two rules: a save never drops records another tab wrote, and unreadable data is never overwritten
  // before a copy of the exact text is kept. No DOM here; tests run it with a fake storage.
  const PortfolioStore=(()=>{
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    // Three-way merge of lists of records with ids. Deleting wins only over a record the other side left unchanged.
    function mergeList(base,mine,theirs){
      const by=list=>new Map(list.map(x=>[x.id,x])),B=by(base),M=by(mine),T=by(theirs),out=[];
      for(const m of mine){
        const b=B.get(m.id),t=T.get(m.id);
        if(!b){out.push(m);continue;}                              // new here
        if(!t){if(!same(m,b))out.push(m);continue;}                // deleted there; kept only if edited here
        out.push(same(m,b)?t:m);                                   // edited here wins, otherwise take theirs
      }
      for(const t of theirs){
        if(M.has(t.id))continue;
        const b=B.get(t.id);
        if(!b||!same(t,b))out.push(t);                             // new there, or deleted here but edited there
      }
      return out;
    }
    function mergeMap(base,mine,theirs){
      const out={};
      for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)])){
        const b=base[k],m=mine[k],t=theirs[k];
        const pick=same(m,b)?t:same(t,b)?m:(m===undefined?t:m);
        if(pick!==undefined)out[k]=pick;
      }
      return out;
    }
    function merge(base,mine,theirs){
      const snaps=mergeList(base.snapshots,mine.snapshots,theirs.snapshots),byDate=new Map();
      for(const s of snaps)if(!byDate.has(s.date))byDate.set(s.date,s); // one account value per date; ours comes first
      return {...mine,settings:{...mine.settings,fees:mergeMap(base.settings.fees,mine.settings.fees,theirs.settings.fees)},
        instruments:mergeMap(base.instruments,mine.instruments,theirs.instruments),
        transactions:mergeList(base.transactions,mine.transactions,theirs.transactions),snapshots:[...byDate.values()]};
    }
    // What is stored: how to merge two versions, and how to tell that text was read in full. The portfolio is the default;
    // the budget passes its own.
    const size=x=>Array.isArray(x)?x.length:0;
    const PORTFOLIO={merge,
      valid:d=>[d.transactions,d.snapshots].every(v=>v===undefined||Array.isArray(v)),
      count:d=>size(d.transactions)+size(d.snapshots),
      missingIds:d=>[...(d.transactions||[]),...(d.snapshots||[])].some(x=>x&&!x.id)};
    function create({storage,key,normalize,kind=PORTFOLIO,now=()=>new Date().toISOString()}){
      const PREFIX=key+'.damaged.';
      let lastRaw=null,base=normalize(null),blocked=false;
      // Same shape and field order as a record read back from storage, so only real edits count as edits.
      const clean=x=>normalize(JSON.parse(JSON.stringify(x)));
      const get=k=>{try{return storage.getItem(k);}catch(_){return null;}};
      function copies(){
        const out=[];
        try{for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k&&k.startsWith(PREFIX))out.push(k);}}catch(_){}
        return out.sort();
      }
      // Keeps the exact text. The same text is kept once.
      function keep(raw){
        try{
          for(const k of copies())if(storage.getItem(k)===raw)return true;
          const at=PREFIX+now();let k=at,n=1;
          while(storage.getItem(k)!==null)k=at+'-'+(++n);
          storage.setItem(k,raw);return storage.getItem(k)===raw;
        }catch(_){return false;}
      }
      function parse(raw){
        if(raw===null)return {status:'empty',state:normalize(null),ids:false};
        let data=null;
        try{data=JSON.parse(raw);}catch(_){return {status:'damaged'};}
        if(!data||typeof data!=='object'||Array.isArray(data)||!kind.valid(data))return {status:'damaged'};
        let state;try{state=normalize(data);}catch(_){return {status:'damaged'};}
        const dropped=kind.count(data)-kind.count(state);
        const ids=kind.missingIds(data);
        return {status:dropped>0?'partial':'ok',state,dropped,ids};
      }
      function load(){
        const raw=get(key),p=parse(raw);
        lastRaw=raw;blocked=false;
        if(p.status==='damaged'||p.status==='partial')blocked=!keep(raw);
        const state=p.state||normalize(null);
        base=clean(state);
        if(p.ids&&!blocked)save(state); // records from very old data get their ids once, so tabs agree on them
        return {state,status:p.status,dropped:p.dropped||0,blocked};
      }
      function save(state){
        if(blocked)return {ok:false,reason:'blocked',state};
        const raw=get(key);
        let next=state,merged=false;
        if(raw!==lastRaw&&raw!==null){
          const p=parse(raw);
          if((p.status==='damaged'||p.status==='partial')&&!keep(raw)){blocked=true;return {ok:false,reason:'blocked',state};}
          if(p.state){next=kind.merge(base,clean(state),p.state);merged=true;}
        }
        const text=JSON.stringify(next);
        if(text!==raw){try{storage.setItem(key,text);}catch(_){return {ok:false,reason:'write',state};}}
        lastRaw=text;base=clean(next);
        return {ok:true,merged,state:next};
      }
      // Another tab wrote. Returns the state to show, or null when there is nothing new.
      function sync(state){
        const raw=get(key);
        if(raw===null||raw===lastRaw||blocked)return null;
        const p=parse(raw);
        if(!p.state)return null;                                   // the next save keeps a copy of it
        const next=kind.merge(base,clean(state),p.state);
        lastRaw=raw;base=clean(p.state);
        return next;
      }
      return {load,save,sync,copies,read:get,raw:()=>get(key),isBlocked:()=>blocked,unblock:()=>{blocked=false;}};
    }
    return {create,merge,mergeList,mergeMap};
  })();

  // Undo history for the investments and budget areas (v078). No DOM. The area tells it after every save; the state that was
  // there before goes on the list. Going back saves the older state again, and that save is not recorded as a new step.
  // reset(): after a change that came from elsewhere (another tab, the file), the older steps would undo it too, so they go.
  const UndoHistory=(()=>{
    function create(limit=40){
      const list=[];let saved=null,busy=false,hook=null;
      const changed=()=>{if(hook)hook(list.length);};
      return {
        start(state){saved=state;changed();},
        saved(state){
          if(!busy&&saved!==null&&state!==saved){list.push(saved);if(list.length>limit)list.shift();}
          saved=state;changed();
        },
        reset(state){list.length=0;saved=state;changed();},
        // apply(prev) puts prev back and saves it.
        back(apply){
          if(!list.length)return false;
          const prev=list.pop();busy=true;
          try{apply(prev);}finally{busy=false;}
          changed();return true;
        },
        peek:()=>list[list.length-1],
        size:()=>list.length,
        onChange(f){hook=f;changed();}
      };
    }
    return {create};
  })();

  // Excel import: reads the user's workbook (no libraries), recognises sheets by their headers and turns rows into
  // transactions, broker snapshots and prices. Nothing is written until the user confirms the preview.
  // Re-importing the same file finds every row again by its import key and skips it, so nothing is doubled silently.
  const ExcelImport=(()=>{
    const E=PortfolioEngine;
    // ---------- unzip (.xlsx is a zip; entries are stored or deflated) ----------
    // Some programs (the card company's site) write every tag with a prefix: <x:row> instead of <row>.
    function plain(xml){
      const m=xml.slice(0,600).match(/<([A-Za-z]\w*):(?:workbook|worksheet|sst|styleSheet)[\s>]/);
      return m?xml.replace(new RegExp('<(/?)'+m[1]+':','g'),'<$1'):xml;
    }
    async function unzip(buffer){
      const u=new Uint8Array(buffer),dv=new DataView(u.buffer,u.byteOffset,u.byteLength),dec=new TextDecoder();
      let eocd=-1;for(let i=u.length-22;i>=Math.max(0,u.length-66000);i--)if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}
      if(eocd<0)throw Error('הקובץ אינו קובץ Excel תקין (xlsx)');
      const count=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);const out={};
      for(let k=0;k<count;k++){
        if(dv.getUint32(p,true)!==0x02014b50)throw Error('מבנה קובץ פגום');
        const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nlen=dv.getUint16(p+28,true),xlen=dv.getUint16(p+30,true),clen=dv.getUint16(p+32,true),loc=dv.getUint32(p+42,true);
        const name=dec.decode(u.subarray(p+46,p+46+nlen));p+=46+nlen+xlen+clen;
        if(!/\.(xml|rels)$/i.test(name))continue;
        const start=loc+30+dv.getUint16(loc+26,true)+dv.getUint16(loc+28,true),raw=u.subarray(start,start+csize);
        let bytes;
        if(method===0)bytes=raw;
        else if(method===8){
          if(typeof DecompressionStream!=='function')throw Error('הדפדפן לא תומך בפתיחת הקובץ. נסה דפדפן עדכני');
          bytes=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
        }else continue;
        out[name]=plain(dec.decode(bytes));
      }
      return out;
    }
    // ---------- workbook XML → sheets of cells ----------
    const xmlText=s=>String(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(+n)).replace(/&amp;/g,'&');
    const texts=x=>[...x.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>xmlText(m[1])).join('');
    function colIndex(ref){let n=0;for(const ch of ref.replace(/\d+/g,''))n=n*26+ch.charCodeAt(0)-64;return n-1;}
    function readWorkbook(files){
      const wb=files['xl/workbook.xml'];if(!wb)throw Error('לא נמצא workbook בקובץ');
      const shared=files['xl/sharedStrings.xml']?[...files['xl/sharedStrings.xml'].matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m=>texts(m[1])):[];
      const rels={};for(const m of (files['xl/_rels/workbook.xml.rels']||'').matchAll(/<Relationship\b[^>]*>/g)){const id=(m[0].match(/Id="([^"]+)"/)||[])[1],t=(m[0].match(/Target="([^"]+)"/)||[])[1];if(id&&t)rels[id]=t.replace(/^\/?(xl\/)?/,'xl/');}
      const sheets=[];
      for(const m of wb.matchAll(/<sheet\b[^>]*>/g)){
        const name=xmlText((m[0].match(/name="([^"]*)"/)||[])[1]||''),rid=(m[0].match(/r:id="([^"]+)"/)||[])[1];
        const x=files[rels[rid]];if(!x)continue;
        const rows=[];
        for(const r of x.matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)){
          const rn=+((r[0].match(/\br="(\d+)"/)||[])[1]||rows.length+1),cells=[];
          for(const c of (r[1]||'').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){
            const ref=(c[1].match(/\br="([A-Z]+\d+)"/)||[])[1];if(!ref)continue;
            const t=(c[1].match(/\bt="(\w+)"/)||[])[1]||'n',inner=c[2]||'',v=(inner.match(/<v>([\s\S]*?)<\/v>/)||[])[1];
            let val=null;
            if(t==='s')val=v===undefined?null:shared[+v]??'';
            else if(t==='inlineStr')val=texts(inner);
            else if(t==='str'||t==='e')val=v===undefined?null:xmlText(v);
            else if(t==='b')val=v==='1';
            else val=v===undefined?null:Number(v);
            cells[colIndex(ref)]={v:val,f:/<f[\s>/]/.test(inner)};
          }
          rows.push({n:rn,cells});
        }
        sheets.push({name,rows});
      }
      return {sheets};
    }
    // ---------- recognising sheets by header ----------
    const norm=s=>String(s??'').replace(/["'״׳`]/g,'').replace(/\\/g,'/').replace(/\s+/g,' ').trim();
    const KINDS={
      trades:{label:'לוג עסקאות',need:['תאריך','סוג פעולה','שם נייר','כמות','שער ביצוע'],opt:{fee:'עמלת פעולה',total:['תמורה במטח','תמורה במט ח'],currency:'מטבע'}},
      cashflows:{label:'הפקדות ומשיכות',need:['תאריך','סוג פעולה','סכום פעולה']},
      equity:{label:'שווי חשבון יומי',need:['תאריך','ערך חשבון'],opt:{flow:'הפקדה/משיכה'}},
      holdings:{label:'מחירים מתמונת התיק',need:['סימבול','שער']}
    };
    function detect(sheet){
      for(const row of sheet.rows.slice(0,6)){
        const heads=row.cells.map(c=>norm(c?.v));
        for(const [kind,def] of Object.entries(KINDS)){
          if(!def.need.every(h=>heads.includes(norm(h))))continue;
          const col={};def.need.forEach(h=>col[h]=heads.indexOf(norm(h)));
          for(const [k,h] of Object.entries(def.opt||{})){const list=Array.isArray(h)?h:[h];const i=heads.findIndex(x=>list.map(norm).includes(x));if(i>=0)col[k]=i;}
          return {kind,headerRow:row.n,col};
        }
      }
      return null;
    }
    // ---------- cell helpers ----------
    function parseDate(v){
      if(typeof v==='number'&&v>20000&&v<80000){const d=new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5);return d.toISOString().slice(0,10);}
      if(typeof v!=='string')return null;
      const s=v.trim();let m=s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
      if(m){const y=m[3].length===2?2000+ +m[3]:+m[3],mo=+m[2],d=+m[1];const iso=y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');return mo>=1&&mo<=12&&d>=1&&d<=31&&E.isDate(iso)&&new Date(iso+'T00:00:00Z').getUTCDate()===d?iso:null;}
      m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);return m&&E.isDate(m[0])?m[0]:null;
    }
    const numOf=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v.replace(/[,₪$\s]/g,'')))?Number(v.replace(/[,₪$\s]/g,'')):null;
    // A text cell in the date column that does not even look like a date is a label row (SUMMARY, totals).
    const isLabel=v=>typeof v==='string'&&v.trim()!==''&&!/\d{1,4}[/.-]\d{1,2}/.test(v);
    const textOf=v=>v===null||v===undefined?'':String(v).trim();
    // "ACME CORP (ACME)" → ACME, "BETA LTD (BTA US)" → BTA, "GAMA US" → GAMA, "DELTA SYSTEM(DLT" → DLT
    function symbolOf(text){
      const s=textOf(text);if(!s)return '';
      const par=s.match(/\(([^)]*)\)?\s*$/);
      const core=par?par[1]:s;
      const tok=core.trim().split(/\s+/);
      const pick=tok.length>1&&/^(US|TA|IL|UN|UQ)$/i.test(tok[tok.length-1])?tok.slice(0,-1).join(''):par?tok.join(''):tok[0];
      return E.cleanSymbol(pick);
    }
    const r2=v=>Math.round(v*100)/100;
    // ---------- planning: every row gets a status before anything is saved ----------
    function plan(state,workbook,market){
      const haveQuote=s=>!!market?.quotes?.[s],haveFx=!!market?.fx?.USDILS;
      const existingKeys=new Set(state.transactions.map(t=>t.importKey).filter(Boolean));
      const sig=t=>[t.type,t.date,t.symbol||'',t.qty??'',t.price??'',t.amount??'',t.currency||''].join('|');
      const existingSig=new Set(state.transactions.filter(t=>!t.importKey).map(sig));
      const snapByDate=Object.fromEntries(state.snapshots.map(s=>[s.date,s]));
      const result={sheets:[],instruments:{}};
      for(const sheet of workbook.sheets){
        const d=detect(sheet);
        if(!d){result.sheets.push({name:sheet.name,kind:null,rows:[],notes:['לא זוהה כגיליון נתונים. לא ייובא.']});continue;}
        const out={name:sheet.name,kind:d.kind,label:KINDS[d.kind].label,rows:[],notes:[]};
        const seen={};
        const keyOf=(parts)=>{const base=sheet.name+'|'+d.kind+'|'+parts.join('|');seen[base]=(seen[base]||0)+1;return base+'#'+seen[base];};
        const body=sheet.rows.filter(r=>r.n>d.headerRow);
        const cell=(r,i)=>i===undefined||i<0?null:r.cells[i]?.v??null;
        if(d.kind==='trades'){
          let lastType='',block='';const stats={noFee:0,sign:0};
          for(const r of body){
            const c=d.col,typeText=textOf(cell(r,c['סוג פעולה'])),symText=textOf(cell(r,c['שם נייר']));
            const dateRaw=cell(r,c['תאריך']),date=parseDate(dateRaw),qty=numOf(cell(r,c['כמות'])),price=numOf(cell(r,c['שער ביצוע']));
            if(typeText)lastType=typeText;
            if(symText)block=symText;
            if(!date&&qty===null&&price===null)continue;               // empty or summary line
            if(isLabel(dateRaw))continue;                                // label row such as SUMMARY
            const row={row:r.n,status:'new',message:'',excel:{date:dateRaw,type:typeText||lastType,symbol:block,qty,price}};
            out.rows.push(row);
            const type=/קני/.test(lastType)?'buy':/מכיר/.test(lastType)?'sell':null;
            if(!date){row.status='error';row.message='תאריך לא מזוהה';continue;}
            if(!type){row.status='error';row.message='סוג פעולה לא מזוהה: '+(lastType||'ריק');continue;}
            const symbol=symbolOf(block);
            if(!symbol){row.status='error';row.message='חסר שם נייר';continue;}
            if(!(qty>0)||!(price>0)){row.status='error';row.message='כמות או מחיר חסרים';continue;}
            const curText=textOf(cell(r,c.currency));
            const market=/שקל/.test(lastType)||/₪|ש"?ח|ILS/i.test(curText)?'TASE':/^(BTC|ETH|SOL|XRP|ADA|DOGE)(USD|USDT)?$/.test(symbol)?'CRYPTO':'US';
            const feeCell=numOf(cell(r,c.fee)),fee=feeCell!==null&&feeCell>=0?feeCell:state.settings.fees[market];
            const tx={id:E.uid(),type,date,symbol,qty:Math.round(qty*1e8)/1e8,price,fee,note:'',source:'excel'};
            tx.importKey=keyOf([date,type,symbol,qty,price,fee]);
            row.record=tx;row.market=market;
            if(!state.instruments[symbol]&&!result.instruments[symbol])result.instruments[symbol]={symbol,market,currency:E.MARKETS[market].currency,name:block!==symbol?block:'',sector:'',kind:''};
            if(feeCell===null)row.message='עמלה לא רשומה, נלקחה ברירת המחדל';
            // Compare with the sheet's own total, and explain a difference instead of copying it.
            const total=numOf(cell(r,c.total));
            if(total!==null){
              const site=type==='buy'?-(qty*price+fee):qty*price-fee;
              if(Math.abs(total-site)>0.05){
                if(Math.sign(total)!==Math.sign(site)&&Math.abs(Math.abs(total)-Math.abs(site))<0.05+2*fee){stats.sign++;row.note='באקסל הסימן של התמורה הפוך';}
                else if(Math.abs(Math.abs(total)-qty*price)<0.05&&fee>0){stats.noFee++;row.note='באקסל העמלה לא נכללה בתמורה';}
                else row.note='באקסל: '+r2(total)+' · באתר: '+r2(site);
              }
            }
            if(existingKeys.has(tx.importKey)){row.status='dup';row.message='יובא כבר בעבר';}
            else if(existingSig.has(sig(tx))){row.status='dup';row.message='קיימת כבר פעולה זהה';}
          }
          if(stats.noFee)out.notes.push('ב־'+stats.noFee+' שורות התמורה באקסל לא כוללת עמלה. באתר העמלה נכללת תמיד, ולכן הנטו קטן יותר.');
          if(stats.sign)out.notes.push('ב־'+stats.sign+' שורות הסימן של התמורה באקסל הפוך. באתר הסימן נקבע לפי סוג הפעולה.');
        }else if(d.kind==='cashflows'){
          for(const r of body){
            const c=d.col,dateRaw=cell(r,c['תאריך']),date=parseDate(dateRaw),typeText=textOf(cell(r,c['סוג פעולה'])),amount=numOf(cell(r,c['סכום פעולה']));
            if(isLabel(dateRaw)||(!date&&amount===null))continue;          // total line
            const row={row:r.n,status:'new',message:'',excel:{date:dateRaw,type:typeText,amount}};out.rows.push(row);
            if(!date){row.status='error';row.message='תאריך לא מזוהה';continue;}
            if(amount===null||amount===0){row.status='error';row.message='סכום חסר';continue;}
            const type=/משיכ/.test(typeText)||(!/הפקד/.test(typeText)&&amount<0)?'withdrawal':'deposit';
            const tx={id:E.uid(),type,date,currency:'ILS',amount:Math.abs(amount),note:'',source:'excel'};
            tx.importKey=keyOf([date,type,Math.abs(amount)]);row.record=tx;
            if(existingKeys.has(tx.importKey)){row.status='dup';row.message='יובא כבר בעבר';}
            else if(existingSig.has(sig(tx))){row.status='dup';row.message='קיימת כבר פעולה זהה';}
          }
        }else if(d.kind==='equity'){
          let flowSum=0;
          for(const r of body){
            const c=d.col,dateRaw=cell(r,c['תאריך']),date=parseDate(dateRaw),value=numOf(cell(r,c['ערך חשבון']));
            if(isLabel(dateRaw)||(!date&&value===null))continue;
            flowSum+=numOf(cell(r,c.flow))||0;
            const row={row:r.n,status:'new',message:'',excel:{date:dateRaw,value}};out.rows.push(row);
            if(!date){row.status='error';row.message='תאריך לא מזוהה';continue;}
            if(value===null){row.status='error';row.message='שווי חסר';continue;}
            row.record={id:E.uid('s'),date,value,currency:'ILS',note:''};
            const old=snapByDate[date];
            if(old&&Math.abs(old.value-value)<0.005){row.status='dup';row.message='כבר רשום';}
            else if(old){row.status='conflict';row.message='כבר רשום שווי אחר לתאריך הזה: '+old.value;}
          }
          // A date repeated in the sheet: the same value is imported once; different values are a conflict for the user.
          const byDate={};for(const r of out.rows)if(r.record)(byDate[r.record.date]||(byDate[r.record.date]=[])).push(r);
          for(const list of Object.values(byDate)){
            if(list.length<2)continue;
            const same=list.every(r=>Math.abs(r.record.value-list[0].record.value)<0.005);
            list.forEach((r,i)=>{if(r.status!=='new')return;
              if(same&&i>0){r.status='dup';r.message='שורה כפולה בגיליון (שורה '+list[0].row+')';}
              else if(!same){r.status='conflict';r.message='לתאריך הזה יש בגיליון כמה ערכים שונים';}});
          }
          if(d.col.flow!==undefined)out.notes.push('עמודת ההפקדות בגיליון הזה לא מיובאת. ההפקדות נלקחות מגיליון ההפקדות, כדי שלא ייספרו פעמיים'+(flowSum?' (סכום העמודה כאן: ₪'+r2(flowSum).toLocaleString('en-US')+')':'')+'.');
        }else if(d.kind==='holdings'){
          for(const r of body){
            const c=d.col,s=textOf(cell(r,c['סימבול'])),price=numOf(cell(r,c['שער']));
            if(!s||price===null)continue;
            const row={row:r.n,status:'new',message:'',excel:{symbol:s,price}};out.rows.push(row);
            if(s.toUpperCase()==='USD'){row.record={fx:'USDILS',rate:price};row.message='שער דולר';if(haveFx){row.status='dup';row.message='שער דולר כבר קיים באתר';}}
            else{const sym=symbolOf(s);if(!sym||!/^[A-Z0-9.]+$/.test(sym)){row.status='skip';row.message='לא סימול';continue;}row.record={symbol:sym,price};if(haveQuote(sym)){row.status='dup';row.message='מחיר כבר קיים באתר';}}
          }
          out.notes.push('תאריך המחירים לא מופיע באקסל, ולכן הם יסומנו "מהאקסל" עד שיעודכנו. מחיר שכבר הוזן באתר לא יוחלף.');
        }
        result.sheets.push(out);
      }
      validate(state,result);
      return result;
    }
    // Run the whole ledger with the new rows; a sale that finds nothing to sell becomes a row error instead of a silent skip.
    function validate(state,result){
      for(let pass=0;pass<5;pass++){
        const merged=merge(state,result);
        const r=E.compute(merged.state,{},{});
        if(!r.issues.length)return;
        let changed=false;
        for(const issue of r.issues)for(const sh of result.sheets)for(const row of sh.rows)
          if(row.record&&row.record.id===issue.txId&&row.status==='new'){row.status='error';row.oversell=true;row.message='מכירה ללא אחזקה מספקת ('+issue.held+' מוחזקות)';changed=true;}
        if(!changed)return;
      }
    }
    // After the user includes or excludes a sheet, sale checks are redone from scratch.
    function revalidate(state,result){
      for(const sh of result.sheets)for(const row of sh.rows)if(row.oversell){row.status='new';row.message='';row.oversell=false;}
      validate(state,result);
    }
    // Same day: deposits, then buys, then sales (the 2025 sheet lists a trade's sale row first).
    const RANK={deposit:0,withdrawal:0,fx:1,buy:2,sell:3};
    function merge(state,result){
      const take=sh=>sh.include!==false;
      const tx=[],snaps=[],quotes={};let fx=null;
      for(const sh of result.sheets){
        if(!sh.kind||!take(sh))continue;
        for(const row of sh.rows){
          if(row.status!=='new'||!row.record)continue;
          if(sh.kind==='trades'||sh.kind==='cashflows')tx.push(row.record);
          else if(sh.kind==='equity')snaps.push(row.record);
          else if(row.record.fx)fx=row.record.rate;else quotes[row.record.symbol]=row.record.price;
        }
      }
      tx.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(RANK[a.type]??5)-(RANK[b.type]??5));
      const instruments={...state.instruments};
      for(const t of tx)if(t.symbol&&!instruments[t.symbol]&&result.instruments[t.symbol])instruments[t.symbol]=result.instruments[t.symbol];
      return {state:{...state,instruments,transactions:[...state.transactions,...tx],snapshots:[...state.snapshots,...snaps]},quotes,fx,counts:{transactions:tx.length,snapshots:snaps.length,prices:Object.keys(quotes).length+(fx?1:0)}};
    }
    function counts(sheet){const c={new:0,dup:0,error:0,conflict:0,skip:0};for(const r of sheet.rows)c[r.status]=(c[r.status]||0)+1;return c;}
    return {unzip,readWorkbook,detect,parseDate,symbolOf,plan,revalidate,merge,counts,KINDS};
  })();

  // Market data layer: one interface over several providers, so the portfolio never depends on a specific vendor.
  // - Crypto (BTC, ETH…): Coinbase public API, no key, live spot price.
  // - USD/ILS: ECB reference rate via Frankfurter, no key, one rate per business day.
  // - Stocks and ETFs (US, TASE): a keyed provider behind the site's own server function (/api/market),
  //   so the API key never reaches the browser or the repository. Until it is configured, stocks keep manual prices.
  // Every quote keeps its source, the time of the price, and when it was fetched; old quotes are marked stale, never hidden.
  const MarketData=(()=>{
    const CRYPTO=/^(BTC|ETH|SOL|XRP|ADA|DOGE|LTC|AVAX|LINK|DOT)(USD|USDT)?$/;
    const HOUR=36e5,DAY=864e5;
    // How old a price may be before it is shown as stale. Stocks: the last close is valid over a weekend.
    const MAX_AGE={crypto:HOUR,fx:4*DAY,stock:4*DAY};
    // How often to ask again (separate from staleness): live crypto often, stocks every 15 minutes, the daily FX rate a few times a day.
    const REFRESH_AFTER={crypto:5*6e4,fx:6*HOUR,stock:15*6e4};
    const needsRefresh=(q,kind,now)=>!q||['manual','excel'].includes(q.source)||!(now-Date.parse(q.fetchedAt||q.asOf||0)<REFRESH_AFTER[kind]);
    const SOURCES={
      manual:{label:'הוזן ידנית'},excel:{label:'מהאקסל'},
      coinbase:{label:'Coinbase',url:'https://www.coinbase.com',note:'מחיר ספוט חי'},
      ecb:{label:'ECB (Frankfurter)',url:'https://www.frankfurter.app',note:'שער ייחוס יומי של הבנק המרכזי האירופי'},
      twelvedata:{label:'Twelve Data',url:'https://twelvedata.com',note:'לפי תנאי התוכנית'},
      yahoo:{label:'Yahoo',url:'https://finance.yahoo.com',note:'מחיר מושהה, כשלאתר אין מפתח לספק המניות'}   // v136
    };
    const kindOf=(symbol,market)=>market==='CRYPTO'||CRYPTO.test(symbol)?'crypto':'stock';
    const baseCoin=s=>s.replace(/(USD|USDT)$/,'');
    function isStale(q,kind,now){
      if(!q||!q.asOf)return true;
      if(q.source==='manual'||q.source==='excel')return false;   // the user's own number: shown with its date, not judged
      const t=Date.parse(q.asOf);
      return !Number.isFinite(t)||now-t>MAX_AGE[kind];
    }
    // Same request twice at once → one network call.
    const inflight=new Map();
    function once(key,fn){if(inflight.has(key))return inflight.get(key);const p=Promise.resolve().then(fn).finally(()=>inflight.delete(key));inflight.set(key,p);return p;}
    async function getJson(fetchFn,url,timeout=9000){
      const ctl=typeof AbortController==='function'?new AbortController():null;
      const t=ctl?setTimeout(()=>ctl.abort(),timeout):null;
      try{
        const r=await fetchFn(url,ctl?{signal:ctl.signal}:undefined);
        if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e;}
        return await r.json();
      }finally{if(t)clearTimeout(t);}
    }
    const providers={
      async crypto(symbols,fetchFn){
        const out={};
        await Promise.all(symbols.map(async s=>{
          const j=await once('cb:'+s,()=>getJson(fetchFn,'https://api.exchange.coinbase.com/products/'+baseCoin(s)+'-USD/ticker'));
          const price=Number(j.price);
          if(Number.isFinite(price)&&price>0)out[s]={price,asOf:j.time||new Date().toISOString(),source:'coinbase',currency:'USD'};
        }));
        return out;
      },
      async fx(fetchFn){
        const j=await once('fx',()=>getJson(fetchFn,'https://api.frankfurter.dev/v1/latest?base=USD&symbols=ILS'));
        const rate=Number(j?.rates?.ILS);
        if(!(rate>0))throw new Error('אין שער בתשובה');
        return {rate,asOf:j.date,source:'ecb'};
      },
      // Daily USD/ILS history (ECB). Used to suggest the rate on a trade date; missing days stay missing.
      async fxHistory(from,to,fetchFn){
        const j=await once('fxh:'+from+':'+to,()=>getJson(fetchFn,'https://api.frankfurter.dev/v1/'+from+'..'+to+'?base=USD&symbols=ILS'));
        const out={};for(const [d,v] of Object.entries(j?.rates||{}))if(v?.ILS>0)out[d]=v.ILS;return out;
      },
      async stocks(items,fetchFn,endpoint){
        const qs=items.map(i=>i.market==='TASE'?i.symbol+':TASE':i.symbol).join(',');
        const j=await once('st:'+qs,()=>getJson(fetchFn,endpoint+'?symbols='+encodeURIComponent(qs),12000));
        const out={};
        for(const x of j?.quotes||[]){
          const s=String(x.symbol||'').split(':')[0].toUpperCase();
          if(Number.isFinite(x.price)&&x.price>0)out[s]={price:x.price,asOf:x.asOf||null,source:x.source||'twelvedata',currency:x.currency||null,previousClose:Number.isFinite(x.previousClose)?x.previousClose:null};
        }
        return {quotes:out,errors:j?.errors||[]};
      },
      async stockStatus(fetchFn,endpoint){
        try{const j=await once('ping',()=>getJson(fetchFn,endpoint+'?ping=1',5000));return {available:!!j?.ok,provider:j?.provider||null};}
        catch(e){return {available:false,provider:null,error:e.status===404?'no-function':'unreachable'};}
      }
    };
    // Refresh what the portfolio needs. Failures keep the previous quote and record the error next to it.
    async function refresh(state,market,opts){
      const fetchFn=opts?.fetch||(typeof fetch==='function'?fetch.bind(globalThis):null);
      const now=opts?.now??Date.now(),force=!!opts?.force,endpoint=opts?.endpoint||'/api/market';
      const next={quotes:{...market.quotes},fx:{...market.fx},status:{...(market.status||{})}};
      const report={updated:[],failed:[],unsupported:[],fresh:[]};
      const symbols=opts?.symbols||[];
      const want=symbols.map(s=>({symbol:s,market:state.instruments[s]?.market||(CRYPTO.test(s)?'CRYPTO':'US')}));
      const due=want.filter(i=>force||needsRefresh(next.quotes[i.symbol],kindOf(i.symbol,i.market),now));
      for(const i of want)if(!due.includes(i))report.fresh.push(i.symbol);
      const jobs=[];
      const crypto=due.filter(i=>kindOf(i.symbol,i.market)==='crypto').map(i=>i.symbol);
      if(crypto.length)jobs.push(providers.crypto(crypto,fetchFn).then(q=>{for(const s of crypto){if(q[s]){next.quotes[s]={...q[s],fetchedAt:new Date(now).toISOString()};report.updated.push(s);}else report.failed.push(s);}})
        .catch(e=>{for(const s of crypto){report.failed.push(s);next.status[s]={error:String(e.message||e),at:new Date(now).toISOString()};}}));
      const stocks=due.filter(i=>kindOf(i.symbol,i.market)==='stock');
      if(stocks.length)jobs.push(providers.stockStatus(fetchFn,endpoint).then(async st=>{
        next.stockProvider=st;
        if(!st.available){for(const i of stocks)report.unsupported.push(i.symbol);return;}
        const r=await providers.stocks(stocks,fetchFn,endpoint);
        for(const i of stocks){if(r.quotes[i.symbol]){next.quotes[i.symbol]={...r.quotes[i.symbol],fetchedAt:new Date(now).toISOString()};report.updated.push(i.symbol);}else report.failed.push(i.symbol);}
      }).catch(e=>{for(const i of stocks)report.failed.push(i.symbol);}));
      // Like stock prices: a typed or imported rate is a fallback until a provider answers.
      const cur=next.fx.USDILS;
      const fxDue=opts?.fx!==false&&(force||needsRefresh(cur,'fx',now));
      if(fxDue)jobs.push(providers.fx(fetchFn).then(fx=>{next.fx.USDILS={...fx,fetchedAt:new Date(now).toISOString()};report.updated.push('USDILS');}).catch(()=>report.failed.push('USDILS')));
      await Promise.all(jobs);
      for(const s of report.updated)delete next.status[s];
      next.lastRefresh=new Date(now).toISOString();
      return {market:next,report};
    }
    // ---------- daily history for trade analysis ----------
    // Bars: [date, open, high, low, close]. Stocks through the site function (provider key stays on the server),
    // crypto from Coinbase in chunks of up to 300 days.
    async function fetchHistory(symbol,market,from,to,opts){
      const fetchFn=opts?.fetch||(typeof fetch==='function'?fetch.bind(globalThis):null),endpoint=opts?.endpoint||'/api/market';
      if(kindOf(symbol,market)==='crypto'){
        const out=[];let start=from;
        while(start<=to){
          const endD=new Date(Date.parse(start+'T00:00:00Z')+289*DAY).toISOString().slice(0,10),stop=endD<to?endD:to;
          const rows=await once('cbh:'+symbol+start+stop,()=>getJson(fetchFn,'https://api.exchange.coinbase.com/products/'+baseCoin(symbol)+'-USD/candles?granularity=86400&start='+start+'T00:00:00Z&end='+stop+'T23:59:59Z'));
          for(const r of rows||[])out.push([new Date(r[0]*1000).toISOString().slice(0,10),r[3],r[2],r[1],r[4]]);
          start=new Date(Date.parse(stop+'T00:00:00Z')+DAY).toISOString().slice(0,10);
        }
        return {bars:mergeBars([],out),source:'coinbase'};
      }
      const s=market==='TASE'?symbol+':TASE':symbol;
      const r=await fetchFn(endpoint+'?history='+encodeURIComponent(s)+'&start='+from+'&end='+to);
      if(r.status===429){const e=new Error('rate-limit');e.rateLimit=true;throw e;}
      if(r.status===503){const e=new Error('not-configured');e.notConfigured=true;throw e;}
      if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e;}
      const j=await r.json();
      return {bars:Array.isArray(j.bars)?j.bars:[],source:j.provider||'twelvedata',error:j.error||null};
    }
    function mergeBars(a,b){const m=new Map();for(const x of a||[])m.set(x[0],x);for(const x of b||[])m.set(x[0],x);return [...m.values()].sort((x,y)=>x[0]<y[0]?-1:1);}
    // A stored entry covers [from, to] when it was fetched for that range; a range ending today is refreshed after 12 hours.
    function covers(entry,from,to,today,now){
      if(!entry)return false;
      if(entry.from>from||entry.to<to)return false;
      if(to>=today&&now-Date.parse(entry.fetchedAt||0)>12*HOUR)return false;
      return true;
    }
    return {refresh,isStale,needsRefresh,kindOf,SOURCES,MAX_AGE,REFRESH_AFTER,providers,CRYPTO,fetchHistory,mergeBars,covers};
  })();
  // v136: the symbol of the position calculator. Pure (no DOM), tested in Node: which symbols to suggest, the market of a
  // symbol, whether a number the site filled may be replaced, how a quote is described next to its field, and whether the
  // portfolio has a value fresh enough to size from. The DOM part is 98-position-symbol.js.
  const PositionQuote=(()=>{
    const CRYPTO=/^(BTC|ETH|SOL|XRP|ADA|DOGE|LTC|AVAX|LINK|DOT)(USD|USDT)?$/;
    const clean=s=>String(s||'').trim().toUpperCase().replace(/\s+/g,'');
    // Same characters the server accepts (netlify/functions/market.mjs), without the :TASE suffix.
    const valid=s=>/^[A-Z0-9.\-]{1,12}$/.test(s);
    // Held first (largest value first), then the rest of the log by last activity. A term matches the start of a symbol
    // first, then anywhere in the symbol or the name. An exact single match is still returned (the list shows it is known).
    function suggest(term,data,limit=8){
      const holdings=data?.holdings||[],instruments=data?.instruments||{},transactions=data?.transactions||[];
      const info=new Map();
      const row=s=>info.get(s)||{symbol:s,market:instruments[s]?.market||null,name:instruments[s]?.name||'',held:0,valueIls:-1,last:''};
      for(const h of holdings){const x=row(h.symbol);x.market=h.market||x.market;x.name=h.name||x.name;x.held=Number(h.qty)||0;x.valueIls=Number.isFinite(h.valueIls)?h.valueIls:0;info.set(h.symbol,x);}
      for(const t of transactions){if(!t?.symbol)continue;const x=row(t.symbol);if(String(t.date||'')>x.last)x.last=String(t.date);info.set(t.symbol,x);}
      for(const s of Object.keys(instruments))if(!info.has(s))info.set(s,row(s));
      let list=[...info.values()].sort((a,b)=>(b.held>0)-(a.held>0)||b.valueIls-a.valueIls||(a.last<b.last?1:a.last>b.last?-1:0)||a.symbol.localeCompare(b.symbol));
      const t=clean(term),low=String(term||'').trim().toLowerCase();
      if(t){
        const starts=list.filter(x=>x.symbol.startsWith(t)),has=list.filter(x=>!x.symbol.startsWith(t)&&(x.symbol.includes(t)||(low&&x.name.toLowerCase().includes(low))));
        list=[...starts,...has];
      }
      return list.slice(0,limit);
    }
    // The market a symbol trades in: the log knows it; crypto is recognised by name; otherwise the market on show stays.
    function marketOf(symbol,instruments,current){
      const s=clean(symbol);
      if(instruments?.[s]?.market)return instruments[s].market;
      if(CRYPTO.test(s))return 'CRYPTO';
      return current||'US';
    }
    // A number the site filled may be replaced only while it is still the number the site put there.
    function mayReplace(current,auto){
      if(!Number.isFinite(auto)||!Number.isFinite(current))return false;
      return Math.abs(current-auto)<=1e-9*Math.max(1,Math.abs(auto));
    }
    // Account size: filled from the investments while untouched (equal to the last filled value), or, before it was ever
    // filled, while it still is the calculator's starting value. A number the user typed stays.
    function mayFillAccount(account,auto,start){
      return Number.isFinite(auto)?mayReplace(account,auto):account===start;
    }
    const two=n=>String(n).padStart(2,'0');
    // "16:02" today, "15/12 16:02" another day, "15/12" for a rate that has only a date.
    function when(asOf,now){
      if(!asOf)return '';
      if(/^\d{4}-\d{2}-\d{2}$/.test(asOf))return asOf.slice(8,10)+'/'+asOf.slice(5,7);
      const d=new Date(asOf);if(Number.isNaN(d.getTime()))return '';
      const n=new Date(now),hm=two(d.getHours())+':'+two(d.getMinutes());
      return d.toDateString()===n.toDateString()?hm:two(d.getDate())+'/'+two(d.getMonth()+1)+' '+hm;
    }
    // {text, stale, title} for a quote: its source and time; an old price says so, it is never hidden.
    function describe(q,kind,now,sources,isStale){
      if(!q)return null;
      const src=sources?.[q.source]?.label||(q.source==='yahoo'?'Yahoo':q.source||'');
      const t=when(q.asOf,now),stale=typeof isStale==='function'?!!isStale(q,kind,now):false;
      return {text:[src,t].filter(Boolean).join(' · ')+(stale?' · ישן':''),stale,
        title:'מקור: '+src+(q.asOf?' · מחיר מ־'+q.asOf:'')+(q.fetchedAt?' · נבדק '+when(q.fetchedAt,now):'')+(stale?' · המחיר ישן, כדאי לבדוק לפני כניסה':'')};
    }
    // What a refresh of one symbol ended in: 'ok', 'offline' (no network), 'noprovider' (the site has no stock prices)
    // or 'none' (the provider has no price for it).
    function outcome(report,symbol,stockProvider,online){
      if(report?.updated?.includes(symbol)||report?.fresh?.includes(symbol))return 'ok';
      if(online===false)return 'offline';
      if(report?.unsupported?.includes(symbol))return stockProvider?.error==='unreachable'?'offline':'noprovider';
      return 'none';
    }
    const MESSAGES={
      loading:s=>'מחפש מחיר ל־'+s+'…',
      none:s=>'אין מחיר ל־'+s+' · להקליד ידנית',
      offline:()=>'אין חיבור · להקליד ידנית',
      noprovider:()=>'אין ספק מחירים · להקליד ידנית',
      invalid:()=>'סימול לא תקין · אותיות באנגלית ומספרים'
    };
    // The portfolio's value, in agorot, when every holding has a price that is not old; otherwise why not.
    function portfolioValue(calc,now,isStale,kindOf){
      if(!calc||!(calc.totalIls>0))return {ils:null,fresh:false,why:calc?.missingPrices?.length?'missing':'empty'};
      const old=(calc.holdings||[]).filter(h=>typeof isStale==='function'&&isStale({asOf:h.priceAsOf,source:h.priceSource},kindOf?kindOf(h.symbol,h.market):'stock',now)).map(h=>h.symbol);
      return {ils:calc.totalIls,fresh:!old.length,why:old.length?'stale':null,stale:old};
    }
    return {clean,valid,suggest,marketOf,mayReplace,mayFillAccount,when,describe,outcome,MESSAGES,portfolioValue,CRYPTO};
  })();
  // v137: the open risk of the portfolio — what every open position would lose if its stop were hit now. Pure (no DOM),
  // tested in Node; read by the holdings view (98-investments.js) and by the position calculator (65-calculator-results.js).
  // A position's stop is the trade plan's (kept on the trade's first buy). The loss runs from the current price (from the
  // average cost when there is no price, and then it says so) down to the stop, plus the fee of the sale, in ₪.
  // A position without a stop is listed apart and never counted as zero. A price already under its stop adds nothing more.
  const OpenRisk=(()=>{
    function compute(calc,fees){
      const rows=[],noStop=[],unknown=[];
      const trades=new Map((calc?.trades||[]).map(t=>[t.id,t]));
      const usdIls=Number(calc?.usdIls)>0?Number(calc.usdIls):null;
      for(const h of calc?.holdings||[]){
        const trade=trades.get(h.tradeId)||null,stop=Number(trade?.plan?.stop);
        const valueIls=Number.isFinite(h.valueIls)?h.valueIls/100:null;
        const base={symbol:h.symbol,market:h.market,currency:h.currency,qty:h.qty,tradeId:h.tradeId||null,valueIls};
        if(!(stop>0)){noStop.push(base);continue;}
        const hasPrice=Number.isFinite(h.price)&&h.price>0,ref=hasPrice?h.price:Number(h.avgCost);
        const fx=h.currency==='USD'?usdIls:1;
        if(!(ref>0)||!(fx>0)){unknown.push({...base,stop,why:!(ref>0)?'price':'fx'});continue;}
        const fee=Math.max(0,Number(fees?.[h.market])||0);
        const below=ref<=stop;
        const lossIls=below?0:(h.qty*(ref-stop)+fee)*fx;
        rows.push({...base,stop,ref,basis:hasPrice?'price':'cost',fee,fx,below,lossIls,stopPct:100*(1-stop/ref)});
      }
      rows.sort((a,b)=>b.lossIls-a.lossIls||a.symbol.localeCompare(b.symbol));
      noStop.sort((a,b)=>(b.valueIls??-1)-(a.valueIls??-1)||a.symbol.localeCompare(b.symbol));
      const totalIls=rows.reduce((s,r)=>s+r.lossIls,0);
      const accountIls=Number(calc?.totalIls)>0?calc.totalIls/100:null;
      return {rows,noStop,unknown,totalIls,accountIls,pct:accountIls?100*totalIls/accountIls:null,count:rows.length};
    }
    // The calculator: the open risk before the new trade and with it, as a share of the account it sizes from.
    function withTrade(risk,loss,account){
      const before=risk?.totalIls||0,add=Number(loss)>0?Number(loss):0,after=before+add;
      const pc=v=>Number(account)>0?100*v/account:null;
      return {before,after,add,beforePct:pc(before),afterPct:pc(after),noStop:risk?.noStop?.length||0,unknown:risk?.unknown?.length||0};
    }
    return {compute,withTrade};
  })();

  // Trade analysis on daily bars ([date, open, high, low, close]). Pure calculations, no DOM.
  // Everything is measured on end-of-day data: highs and lows are the day's extremes, so on the entry and exit days
  // they may come from before the purchase or after the sale. Results say so instead of claiming intraday precision.
  const TradeAnalysis=(()=>{
    // Thresholds for patterns, shown to the user next to each pattern.
    const TH={upThenLoss:5,ranAfter:10,droppedAfter:-10,nearLevel:0.5};
    const HORIZONS=[['d1',1,'יום מסחר'],['w1',5,'שבוע (5 ימי מסחר)'],['m1',21,'חודש (21 ימי מסחר)']];
    const addDays=(iso,n)=>{const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
    // Range of history a trade needs: a little before entry, and enough after exit for a month plus a custom period.
    function windowFor(trade,today,customDays){
      const after=Math.max(45,(customDays||0)+15);
      const end=trade.endDate?addDays(trade.endDate,after):today;
      return {from:addDays(trade.startDate,-20),to:end>today?today:end};
    }
    const firstAfter=(bars,date)=>{let lo=0,hi=bars.length;while(lo<hi){const m=(lo+hi)>>1;if(bars[m][0]>date)hi=m;else lo=m+1;}return lo;};
    const firstOnOrAfter=(bars,date)=>{let lo=0,hi=bars.length;while(lo<hi){const m=(lo+hi)>>1;if(bars[m][0]>=date)hi=m;else lo=m+1;}return lo;};
    const pct=(a,b)=>b?(a/b-1)*100:null;

    // Split adjustment. Providers return history adjusted for later splits, while trades are recorded at the real price.
    // Compare each trade price with that day's close; if they clearly differ, scale the history to the trade prices.
    // The factor snaps to a common split ratio when one is close (e.g. 1:20, 4:1), otherwise the median ratio is used.
    const RATIOS=[2,3,4,5,6,8,10,12,15,20,25,30,40,50,100].flatMap(r=>[r,1/r]);
    function scaleFor(txs,bars){
      const B=Array.isArray(bars)?bars:[],rs=[];
      for(const t of txs||[]){
        if(!(t&&(t.type==='buy'||t.type==='sell')&&t.price>0))continue;
        let i=firstOnOrAfter(B,t.date);const b=B[i]&&B[i][0]===t.date?B[i]:B[i-1]&&Math.abs(Date.parse(t.date)-Date.parse(B[i-1][0]))<=3*864e5?B[i-1]:null;
        if(b&&b[4]>0)rs.push(t.price/b[4]);
      }
      if(!rs.length)return {factor:1,adjusted:false,samples:0};
      rs.sort((a,b)=>a-b);const m=rs[Math.floor(rs.length/2)];
      if(m>=0.8&&m<=1.25)return {factor:1,adjusted:false,samples:rs.length};
      const snap=RATIOS.find(r=>Math.abs(m/r-1)<0.15);
      return {factor:snap||m,adjusted:true,exact:!!snap,samples:rs.length};
    }
    const scaleBars=(bars,f)=>f===1?bars:bars.map(b=>[b[0],b[1]*f,b[2]*f,b[3]*f,b[4]*f]);
    function analyze(trade,txs,bars,opts){
      const today=opts?.today,customDays=opts?.customDays||63;
      const list=(txs||[]).filter(t=>t&&(t.type==='buy'||t.type==='sell')).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
      const scale=scaleFor(list,bars);
      bars=scaleBars(Array.isArray(bars)?bars:[],scale.factor);
      const buys=list.filter(t=>t.type==='buy'),sells=list.filter(t=>t.type==='sell');
      const bq=buys.reduce((s,t)=>s+t.qty,0);
      const avgEntry=bq?buys.reduce((s,t)=>s+t.qty*t.price,0)/bq:null;
      const sq=sells.reduce((s,t)=>s+t.qty,0);
      const avgExit=sq?sells.reduce((s,t)=>s+t.qty*t.price,0)/sq:null;
      const B=Array.isArray(bars)?bars:[];
      const end=trade.endDate||today;
      const hold=B.filter(b=>b[0]>=trade.startDate&&b[0]<=end);
      const res={tradeId:trade.id,symbol:trade.symbol,currency:trade.currency,status:trade.status,startDate:trade.startDate,endDate:trade.endDate,days:trade.days,
        net:trade.net,returnPct:trade.returnPct,avgEntry,avgExit,coverage:hold.length?'ok':B.length?'partial':'none',bars:B.length,
        mfe:null,mae:null,exits:[],after:{},hypothetical:{},plan:null,adherence:{},patterns:[],scale};
      if(hold.length&&avgEntry){
        let hi=hold[0],lo=hold[0];for(const b of hold){if(b[2]>hi[2])hi=b;if(b[3]<lo[3])lo=b;}
        res.mfe={pct:pct(hi[2],avgEntry),price:hi[2],date:hi[0]};
        res.mae={pct:pct(lo[3],avgEntry),price:lo[3],date:lo[0]};
      }
      // After each sale: k trading days later (close), and a custom number of calendar days.
      for(const s of sells){
        const i=firstAfter(B,s.date),row={txId:s.id,date:s.date,qty:s.qty,price:s.price,after:{}};
        for(const [key,k] of HORIZONS){const b=B[i+k-1];row.after[key]=b?{date:b[0],close:b[4],pct:pct(b[4],s.price)}:null;}
        const cb=B[firstOnOrAfter(B,addDays(s.date,customDays))];
        row.after.custom=cb&&cb[0]>s.date?{date:cb[0],close:cb[4],pct:pct(cb[4],s.price),days:customDays}:null;
        res.exits.push(row);
      }
      // Weighted by quantity sold; a horizon counts only exits that already have data, and says how many.
      for(const key of [...HORIZONS.map(h=>h[0]),'custom']){
        const have=res.exits.filter(e=>e.after[key]);
        const q=have.reduce((s,e)=>s+e.qty,0);
        res.after[key]=have.length?{pct:have.reduce((s,e)=>s+e.qty*e.after[key].pct,0)/q,exits:have.length,of:res.exits.length}:null;
        // Hypothetical: the sold quantity kept until then, sold at that close. No extra fees, no dividends.
        res.hypothetical[key]=have.length?{diff:Math.round(have.reduce((s,e)=>s+e.qty*(e.after[key].close-e.price),0)*100),exits:have.length,of:res.exits.length}:null;
      }
      // Plan and how the trade followed it (the plan is judged on its own terms, not by what happened later).
      const p=trade.plan||null;
      if(p){
        res.plan=p;
        const target=Number(p.target)||null,stop=Number(p.stop)||null,tol=TH.nearLevel/100;
        if(target){const b=hold.find(x=>x[2]>=target);res.adherence.targetReached=b?{date:b[0]}:false;}
        if(stop){const b=hold.find(x=>x[3]<=stop);res.adherence.stopTouched=b?{date:b[0]}:false;}
        if(trade.status==='closed'&&avgExit){
          const last=sells[sells.length-1].price;
          res.adherence.exit=target&&last>=target*(1-tol)?'target':stop&&last<=stop*(1+tol)?(last<stop*(1-tol)?'below-stop':'stop'):target?'before-target':stop?'above-stop':'no-levels';
        }
        if(p.horizonDays>0&&trade.days!==null){
          const r=trade.days/p.horizonDays;
          res.adherence.holding=trade.status==='open'?(r>1?'over-plan':'within-plan'):r<0.75?'shorter':r>1.25?'longer':'as-planned';
        }
      }
      // Patterns with explicit definitions (see PATTERNS).
      if(trade.status==='closed'){
        if(trade.net<0&&res.mfe&&res.mfe.pct>=TH.upThenLoss)res.patterns.push('upThenLoss');
        if(res.after.m1&&res.after.m1.pct>=TH.ranAfter)res.patterns.push('ranAfter');
        if(res.after.m1&&res.after.m1.pct<=TH.droppedAfter)res.patterns.push('droppedAfter');
        if(res.adherence.exit==='before-target')res.patterns.push('beforeTarget');
        if(res.adherence.exit==='below-stop')res.patterns.push('belowStop');
      }
      if(!p)res.patterns.push('noPlan');
      return res;
    }
    const PATTERNS={
      upThenLoss:{label:'עלתה ונסגרה בהפסד',def:'עסקה סגורה עם נטו שלילי, שבמהלכה הגבוה היומי הגיע ל־'+TH.upThenLoss+'% ומעלה מעל מחיר הכניסה הממוצע.'},
      ranAfter:{label:'המשיכה לעלות אחרי היציאה',def:'חודש (21 ימי מסחר) אחרי המכירות, מחיר הסגירה גבוה ב־'+TH.ranAfter+'% ומעלה ממחיר המכירה (ממוצע משוקלל לפי כמות). זו תוצאה בדיעבד, לא בהכרח טעות.'},
      droppedAfter:{label:'ירדה אחרי היציאה',def:'חודש אחרי המכירות, מחיר הסגירה נמוך ב־'+Math.abs(TH.droppedAfter)+'% ומעלה ממחיר המכירה.'},
      beforeTarget:{label:'יצאה לפני היעד',def:'נקבע יעד, והמכירה האחרונה הייתה מתחתיו ומעל הסטופ.'},
      belowStop:{label:'נסגרה מתחת לסטופ',def:'המכירה האחרונה נעשתה במחיר נמוך מהסטופ שנקבע (מעבר לסטייה של '+TH.nearLevel+'%).'},
      noPlan:{label:'בלי תוכנית',def:'לא נרשמו לעסקה יעד, סטופ, סיבה או תקופה מתוכננת.'}
    };
    function summarize(list){
      const done=list.filter(a=>a.status==='closed');
      const avg=key=>{const v=done.map(a=>a.after[key]?.pct).filter(x=>x!==null&&x!==undefined);return v.length?{pct:v.reduce((s,x)=>s+x,0)/v.length,n:v.length}:null;};
      const counts={};for(const k of Object.keys(PATTERNS))counts[k]=list.filter(a=>a.patterns.includes(k)).length;
      const withMfe=done.filter(a=>a.mfe);
      return {closed:done.length,withHistory:done.filter(a=>a.coverage!=='none').length,counts,
        after:{d1:avg('d1'),w1:avg('w1'),m1:avg('m1')},
        avgMfe:withMfe.length?withMfe.reduce((s,a)=>s+a.mfe.pct,0)/withMfe.length:null,
        avgMae:withMfe.length?withMfe.reduce((s,a)=>s+a.mae.pct,0)/withMfe.length:null};
    }
    return {analyze,summarize,windowFor,scaleFor,scaleBars,PATTERNS,HORIZONS,TH,addDays};
  })();

  // Daily portfolio value rebuilt from the ledger and daily closes (no broker figures needed). Pure, no DOM.
  // Value(day) = Σ quantity × close × (USD/ILS for dollar assets) + cash in ₪ + cash in $ × USD/ILS, in agorot.
  // A day is left out (null), never filled with zero, when a held asset has no close within CARRY days or the dollar rate is missing.
  // Daily change removes that day's deposits, withdrawals and opening holdings: (V − F) / V_prev − 1; the period return chains them.
  const DailyPerformance=(()=>{
    const CARRY_DAYS=5,FX_CARRY_DAYS=7;
    const dayNum=d=>Date.parse(d+'T00:00:00Z')/864e5;
    // last bar on or before the date, if it is recent enough
    function lastOnOrBefore(bars,date,maxAge){
      let lo=0,hi=bars.length;while(lo<hi){const m=(lo+hi)>>1;if(bars[m][0]<=date)lo=m+1;else hi=m;}
      const b=bars[lo-1];return b&&dayNum(date)-dayNum(b[0])<=maxAge?b:null;
    }
    function compute(state,hist,opts){
      const E=PortfolioEngine,today=opts?.today||E.todayIso();
      const txs=E.ordered(state.transactions);
      const empty={rows:[],twr:null,complete:0,days:0,missing:{}};
      if(!txs.length)return empty;
      const from=opts?.from||txs[0].date;
      const fx=(hist.USDILS&&hist.USDILS.bars)||[];
      const symbols=[...new Set(txs.filter(t=>t.symbol&&(t.type==='buy'||t.type==='sell')).map(t=>t.symbol))];
      // Split adjustment per holding period (from first buy until flat), so a split between two trades is handled too.
      const periods={};
      for(const s of symbols){
        const list=[],tx=txs.filter(t=>t.symbol===s&&(t.type==='buy'||t.type==='sell'));let q=0,cur=null;
        for(const t of tx){if(!cur){cur={start:t.date,end:null,txs:[]};list.push(cur);}cur.txs.push(t);q+=t.type==='buy'?t.qty:-t.qty;if(q<=1e-9){cur.end=t.date;cur=null;q=0;}}
        for(const p of list)p.factor=typeof TradeAnalysis!=='undefined'?TradeAnalysis.scaleFor(p.txs,hist[s]?.bars||[]).factor:1;
        periods[s]=list;
      }
      const factorOn=(s,d)=>{for(const p of periods[s]||[])if(d>=p.start&&(!p.end||d<=p.end))return p.factor;return 1;};
      const set=new Set();
      for(const s of symbols)for(const b of hist[s]?.bars||[])if(b[0]>=from&&b[0]<=today)set.add(b[0]);
      for(const b of fx)if(b[0]>=from&&b[0]<=today)set.add(b[0]);
      const dates=[...set].sort();
      if(!dates.length)return empty;
      // Flows are accumulated since the last complete day, so a gap is bridged in one step instead of being dropped.
      const qty={},cash={USD:0,ILS:0};let k=0,prev=null,twr=null,pending=0,broken=false;const rows=[],missing={};
      for(const d of dates){
        let flow=0;
        const rateBar=lastOnOrBefore(fx,d,FX_CARRY_DAYS),rate=rateBar?rateBar[4]:null;
        while(k<txs.length&&txs[k].date<=d){
          const t=txs[k++];
          for(const [cur,c] of E.cashFlows(t,state))cash[cur]+=c;
          if(t.type==='buy')qty[t.symbol]=(qty[t.symbol]||0)+t.qty;
          if(t.type==='sell')qty[t.symbol]=Math.max(0,(qty[t.symbol]||0)-t.qty);
          // Money that entered or left the portfolio is not a gain or loss.
          if(t.type==='deposit'||t.type==='withdrawal'){const c=(t.type==='deposit'?1:-1)*E.cents(Math.abs(t.amount));flow+=t.currency==='ILS'?c:rate?Math.round(c*rate):NaN;}
          if(t.opening){const ins=E.instrumentOf(state,t.symbol),c=E.cents(t.qty*t.price)+E.cents(t.fee);flow+=ins.currency==='ILS'?c:rate?Math.round(c*rate):NaN;}
        }
        let value=Math.round(cash.ILS),miss=[];
        const usdExposure=cash.USD!==0||symbols.some(s=>qty[s]>1e-9&&E.instrumentOf(state,s).currency==='USD');
        if(usdExposure){if(rate)value+=Math.round(cash.USD*rate);else miss.push('USDILS');}
        for(const s of symbols){
          if(!(qty[s]>1e-9))continue;
          const b=lastOnOrBefore(hist[s]?.bars||[],d,CARRY_DAYS);
          if(!b){miss.push(s);continue;}
          const v=qty[s]*b[4]*factorOn(s,d)*100,cur=E.instrumentOf(state,s).currency;
          value+=Math.round(cur==='USD'?(rate?v*rate:NaN):v);
        }
        const ok=!miss.length&&Number.isFinite(value)&&Number.isFinite(flow);
        for(const s of miss)missing[s]=(missing[s]||0)+1;
        if(Number.isFinite(flow))pending+=flow;else broken=true;
        let daily=null,since=null;
        if(ok&&prev&&prev.value&&!broken){daily=((value-pending)/prev.value-1)*100;since=prev.date;}
        if(daily!==null)twr=((twr===null?1:1+twr/100)*(1+daily/100)-1)*100;
        const row={date:d,value:ok?value:null,flow:Number.isFinite(flow)?flow:null,daily,since,missing:miss};
        rows.push(row);
        if(ok){prev=row;pending=0;broken=false;}
      }
      const complete=rows.filter(r=>r.value!==null).length;
      return {rows,twr,complete,days:rows.length,missing};
    }
    return {compute,lastOnOrBefore,CARRY_DAYS,FX_CARRY_DAYS};
  })();

  // Reference periods for the investment screens: all, one year, a range of years, or two dates. Pure, no DOM.
  // Keys (also what is stored): 'all', 'y2026', 'y2024-2026', 'd2025-03-01:2025-09-30', and (v102) the last days up to today:
  // 'r30', 'r91', 'r182', 'r365' (a month, 3 months, half a year, a year).
  const REL={r30:'חודש',r91:'3 חודשים',r182:'חצי שנה',r365:'שנה'};
  // Which records belong to a period:
  //   closed trade → the period in which it closed (that is when its result became final);
  //   open trade   → every period that overlaps the time it has been held;
  //   leg (sale), action, deposit, broker record, day → its own date;
  //   holdings and cash → their state at the end of the period.
  const PeriodFilter=(()=>{
    const okDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
    const dmy=d=>d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(2,4);
    const yy=y=>String(y).slice(2);
    function parse(key,today){
      const all={key:'all',all:true,from:'',to:'9999-12-31',label:'הכול',current:true};
      let m=/^y(\d{4})(?:-(\d{4}))?$/.exec(key||''),from,to,label;
      if(REL[key]&&okDate(today)){const d=new Date(Date.parse(today+'T00:00:00Z')-(+key.slice(1))*864e5).toISOString().slice(0,10);return {key,all:false,from:d,to:today,label:REL[key],current:true,custom:false,rel:true};}
      if(m){const a=+m[1],b=+(m[2]||m[1]);if(b<a)return all;from=a+'-01-01';to=b+'-12-31';label=a===b?String(a):yy(a)+'–'+yy(b);}
      else if((m=/^d([\d-]{10}):([\d-]{10})$/.exec(key||''))&&okDate(m[1])&&okDate(m[2])){from=m[1]<m[2]?m[1]:m[2];to=m[1]<m[2]?m[2]:m[1];label=dmy(from)+'–'+dmy(to);}
      else return all;
      return {key,all:false,from,to,label,current:to>=today,custom:key[0]==='d'};
    }
    const has=(p,d)=>p.all||(!!d&&d>=p.from&&d<=p.to);
    // Years offered: from the first record, and at least the last three; newest first.
    function years(state,today){
      const now=+today.slice(0,4),first=[...state.transactions,...state.snapshots].reduce((y,x)=>Math.min(y,+x.date.slice(0,4)),now);
      const out=[];for(let y=now;y>=Math.min(first,now-2);y--)out.push(y);
      return out;
    }
    // Ranges of neighbouring years that end at the current year, then the older pairs.
    function ranges(list){
      const now=list[0],out=[];
      for(let i=1;i<list.length&&out.length<3;i++)out.push('y'+list[i]+'-'+now);
      return out;
    }
    const tradeIn=(p,t)=>p.all||(t.status==='closed'?has(p,t.endDate):t.startDate<=p.to);
    // The log figures of a period, in the same shape as PortfolioEngine.compute().summary.
    function slice(calc,state,p,E){
      if(p.all)return {trades:calc.trades,legs:calc.trades.flatMap(t=>t.legs),transactions:state.transactions,summary:calc.summary};
      const trades=calc.trades.filter(t=>tradeIn(p,t)),closed=trades.filter(t=>t.status==='closed');
      const legs=calc.trades.flatMap(t=>t.legs).filter(l=>has(p,l.endDate));
      const transactions=state.transactions.filter(t=>has(p,t.date));
      const fees={USD:0,ILS:0},buys={USD:0,ILS:0},sells={USD:0,ILS:0};
      for(const t of transactions)if((t.type==='buy'||t.type==='sell')&&!calc.txInfo[t.id]?.ignored){
        const cur=E.instrumentOf(state,t.symbol).currency,fee=E.cents(t.fee),gross=E.cents(t.qty*t.price);
        fees[cur]+=fee;if(t.type==='buy')buys[cur]+=gross+fee;else sells[cur]+=gross-fee;
      }
      const byCur=cur=>{const c=closed.filter(t=>t.currency===cur);
        return {closed:c.length,wins:c.filter(t=>t.net>0).length,net:c.reduce((s,t)=>s+t.net,0),fees:fees[cur],buyVolume:buys[cur],sellVolume:sells[cur]};};
      const wins=legs.filter(l=>l.gain>0).length;
      return {trades,legs,transactions,summary:{
        trades:trades.length,open:trades.length-closed.length,closed:closed.length,
        legs:legs.length,legWins:wins,legLosses:legs.filter(l=>l.gain<0).length,legWinRate:legs.length?wins/legs.length*100:null,
        multiLegTrades:trades.filter(t=>t.legs.length>1).length,symbols:new Set(trades.map(t=>t.symbol)).size,
        winRate:closed.length?closed.filter(t=>t.net>0).length/closed.length*100:null,
        avgDaysClosed:closed.length?closed.reduce((s,t)=>s+t.days,0)/closed.length:null,
        byCurrency:{USD:byCur('USD'),ILS:byCur('ILS')}}};
    }
    // Broker records of a period. The result of the period is measured from the last record before it.
    function broker(rows,p){
      if(p.all){const last=rows[rows.length-1];return {rows,base:null,last,profit:last?last.profit:null,netDeposits:last?last.netDeposits:null};}
      const inside=rows.filter(r=>has(p,r.date)),before=rows.filter(r=>r.date<p.from),base=before[before.length-1]||null,last=inside[inside.length-1]||null;
      let twr=null;for(const r of inside)if(r.daily!==null)twr=((twr===null?1:1+twr/100)*(1+r.daily/100)-1)*100;
      return {rows:inside,base,last,twr,profit:last?last.profit-(base?base.profit:0):null,netDeposits:last?last.netDeposits-(base?base.netDeposits:0):null};
    }
    // Closing prices and dollar rate on a past date, for the state of the portfolio at the end of a period.
    function marketAt(state,hist,date,E){
      const out={quotes:{},fx:{}},at=(bars,days)=>DailyPerformance.lastOnOrBefore(bars||[],date,days);
      const fx=at(hist.USDILS?.bars,DailyPerformance.FX_CARRY_DAYS);
      if(fx)out.fx.USDILS={rate:fx[4],asOf:fx[0],source:hist.USDILS.source||'ecb'};
      const open={};
      for(const t of E.ordered(state.transactions)){
        if(t.date>date||(t.type!=='buy'&&t.type!=='sell'))continue;
        const o=open[t.symbol]||(open[t.symbol]={qty:0,txs:[]});
        o.txs.push(t);o.qty+=t.type==='buy'?t.qty:-t.qty;if(o.qty<=1e-9)delete open[t.symbol];
      }
      for(const [s,o] of Object.entries(open)){
        const bar=at(hist[s]?.bars,DailyPerformance.CARRY_DAYS);if(!bar)continue;
        // The whole holding decides the split factor, as in the daily value.
        const txs=[...o.txs];let q=o.qty;
        for(const t of E.ordered(state.transactions)){if(t.symbol!==s||t.date<=date||(t.type!=='buy'&&t.type!=='sell')||q<=1e-9)continue;txs.push(t);q+=t.type==='buy'?t.qty:-t.qty;}
        out.quotes[s]={price:bar[4]*TradeAnalysis.scaleFor(txs,hist[s].bars).factor,asOf:bar[0],source:hist[s].source||'history'};
      }
      return out;
    }
    const upTo=(state,date)=>({...state,transactions:state.transactions.filter(t=>t.date<=date),snapshots:state.snapshots.filter(s=>s.date<=date)});
    return {parse,has,years,ranges,tradeIn,slice,broker,marketAt,upTo,REL};
  })();

  // Chart data layer: typed datasets built from the portfolio, aggregation rules, chart-type rules and drill-down.
  // Pure (no DOM). Money is kept in minor units per currency; a metric never mixes ₪ and $.
  const ChartData=(()=>{
    const UNIT={ILS:{label:'₪',money:true},USD:{label:'$',money:true},pct:{label:'%'},days:{label:'ימים'},count:{label:'מספר'},qty:{label:'יח׳'}};
    const TYPE_LABEL={buy:'קנייה',sell:'מכירה',deposit:'הפקדה',withdrawal:'משיכה',fx:'המרת מט״ח',dividend:'דיבידנד',fee:'עמלה'};
    const KIND={stock:'מניה',etf:'קרן סל',crypto:'קריפטו',bond:'אג״ח',fund:'קרן',other:'אחר'};
    const AGGS={sum:'סכום',avg:'ממוצע',count:'ספירה',cum:'מצטבר',last:'ערך אחרון',min:'מינימום',max:'מקסימום'};
    // Which aggregations make sense per unit: percentages and levels are never summed.
    function aggsFor(field){
      if(!field)return ['count'];
      if(field.level)return ['last','avg','min','max'];
      if(field.unit==='pct')return ['avg','min','max','count'];
      if(field.unit==='days')return ['avg','min','max','sum','count'];
      return ['sum','avg','cum','min','max','count'];
    }
    // ---------- datasets ----------
    function build(ctx){
      const {pf,calc,daily,E}=ctx;
      const ins=s=>E.instrumentOf(pf,s);
      const ds={};
      ds.trades={label:'עסקאות',key:'trades',fields:{
          endDate:{label:'תאריך סגירה',type:'date'},startDate:{label:'תאריך פתיחה',type:'date'},
          symbol:{label:'נייר',type:'cat'},market:{label:'שוק',type:'cat'},sector:{label:'סקטור',type:'cat'},kind:{label:'סוג נכס',type:'cat'},
          status:{label:'מצב',type:'cat'},result:{label:'תוצאה',type:'cat'},tag:{label:'תגית',type:'cat'},
          netUSD:{label:'נטו ($)',type:'num',unit:'USD'},netILS:{label:'נטו (₪)',type:'num',unit:'ILS'},
          feesUSD:{label:'עמלות ($)',type:'num',unit:'USD'},returnPct:{label:'תשואה לעסקה',type:'num',unit:'pct'},days:{label:'ימי החזקה',type:'num',unit:'days'}},
        rows:calc.trades.map(t=>{const i=ins(t.symbol),tags=t.plan?.tags||[];return {id:t.id,endDate:t.endDate,startDate:t.startDate,symbol:t.symbol,market:E.MARKETS[t.market].label,
          sector:i.sector||'לא מוגדר',kind:KIND[i.kind]||(t.market==='CRYPTO'?'קריפטו':'לא מוגדר'),status:t.status==='open'?'פתוחה':'סגורה',
          result:t.status!=='closed'?'פתוחה':t.net>0?'רווח':t.net<0?'הפסד':'איזון',tag:tags[0]||'ללא תגית',tags,
          netUSD:t.status==='closed'&&t.currency==='USD'?t.net:null,netILS:t.status==='closed'&&t.currency==='ILS'?t.net:null,
          feesUSD:t.currency==='USD'?t.fees:null,returnPct:t.returnPct,days:t.days};})};
      ds.actions={label:'פעולות',key:'actions',fields:{
          date:{label:'תאריך',type:'date'},type:{label:'סוג פעולה',type:'cat'},symbol:{label:'נייר',type:'cat'},
          cashUSD:{label:'השפעה על המזומן ($)',type:'num',unit:'USD'},cashILS:{label:'השפעה על המזומן (₪)',type:'num',unit:'ILS'},
          feeUSD:{label:'עמלה ($)',type:'num',unit:'USD'},feeILS:{label:'עמלה (₪)',type:'num',unit:'ILS'},
          depositsILS:{label:'הפקדות פחות משיכות (₪)',type:'num',unit:'ILS'},realizedUSD:{label:'רווח ממומש ($)',type:'num',unit:'USD'}},
        rows:pf.transactions.map(t=>{const info=calc.txInfo[t.id]||{},f=Object.fromEntries(info.cash||[]),cur=t.symbol?ins(t.symbol).currency:t.currency;
          const trade=t.type==='buy'||t.type==='sell',fee=trade?E.cents(t.fee):null;
          return {id:t.id,date:t.date,type:TYPE_LABEL[t.type],symbol:t.symbol||'—',cashUSD:f.USD??null,cashILS:f.ILS??null,
            feeUSD:trade&&cur==='USD'?fee:null,feeILS:trade&&cur==='ILS'?fee:null,
            depositsILS:(t.type==='deposit'||t.type==='withdrawal')&&t.currency==='ILS'?f.ILS:null,realizedUSD:cur==='USD'&&info.realized!==undefined?info.realized:null};})};
      ds.holdings={label:'אחזקות',key:'holdings',fields:{
          symbol:{label:'נייר',type:'cat'},sector:{label:'סקטור',type:'cat'},kind:{label:'סוג נכס',type:'cat'},currency:{label:'מטבע',type:'cat'},market:{label:'שוק',type:'cat'},
          valueIls:{label:'שווי (₪)',type:'num',unit:'ILS'},weight:{label:'משקל בתיק',type:'num',unit:'pct'},
          unrealizedUSD:{label:'רווח לא ממומש ($)',type:'num',unit:'USD'},unrealizedPct:{label:'רווח לא ממומש %',type:'num',unit:'pct'}},
        rows:calc.holdings.map(h=>{const i=ins(h.symbol);return {id:h.symbol,symbol:h.symbol,sector:i.sector||'לא מוגדר',kind:KIND[i.kind]||(h.market==='CRYPTO'?'קריפטו':'לא מוגדר'),
          currency:h.currency==='USD'?'דולר':'שקל',market:E.MARKETS[h.market].label,valueIls:h.valueIls,weight:h.weight,
          unrealizedUSD:h.currency==='USD'?h.unrealized:null,unrealizedPct:h.unrealizedPct};})};
      ds.daily={label:'שווי יומי מחושב',key:'daily',fields:{
          date:{label:'תאריך',type:'date'},value:{label:'שווי התיק (₪)',type:'num',unit:'ILS',level:true},
          daily:{label:'שינוי יומי',type:'num',unit:'pct'},flow:{label:'הפקדות ומשיכות (₪)',type:'num',unit:'ILS'}},
        rows:(daily?.rows||[]).filter(r=>r.value!==null).map(r=>({id:r.date,date:r.date,value:r.value,daily:r.daily,flow:r.flow||null}))};
      ds.broker={label:'שווי לפי הברוקר',key:'broker',fields:{
          date:{label:'תאריך',type:'date'},value:{label:'שווי החשבון (₪)',type:'num',unit:'ILS',level:true},
          netDeposits:{label:'הפקדות נטו מצטברות (₪)',type:'num',unit:'ILS',level:true},profit:{label:'רווח / הפסד (₪)',type:'num',unit:'ILS',level:true},
          daily:{label:'שינוי מהרישום הקודם',type:'num',unit:'pct'}},
        rows:calc.performance.rows.map(r=>({id:r.id||r.date,date:r.date,value:r.value,netDeposits:r.netDeposits,profit:r.profit,daily:r.daily}))};
      return ds;
    }
    // ---------- bucketing ----------
    const GRAINS={day:'יום',week:'שבוע',month:'חודש',quarter:'רבעון',year:'שנה'};
    function bucket(d,g){
      if(!d)return null;
      if(g==='day')return d;
      if(g==='month')return d.slice(0,7);
      if(g==='year')return d.slice(0,4);
      if(g==='quarter')return d.slice(0,4)+'-Q'+(Math.floor((+d.slice(5,7)-1)/3)+1);
      const dt=new Date(d+'T00:00:00Z'),wd=(dt.getUTCDay()+6)%7;dt.setUTCDate(dt.getUTCDate()-wd);return dt.toISOString().slice(0,10);
    }
    // ---------- validation and suggestions ----------
    const TYPES={line:'קו',area:'שטח',bar:'עמודות',stacked:'עמודות מוערמות',donut:'טבעת',scatter:'פיזור',heatmap:'מפת חום',kpi:'כרטיס מדד',table:'טבלה מסכמת'};
    function check(cfg,ds){
      const d=ds[cfg.dataset],errors=[],why={};
      if(!d)return {errors:['מקור נתונים לא קיים'],types:[],why};
      const xf=cfg.x?d.fields[cfg.x]:null,gf=cfg.group?d.fields[cfg.group]:null;
      const ms=(cfg.metrics||[]).filter(m=>m&&(m.agg==='count'||d.fields[m.field]));
      if(!ms.length)errors.push('צריך לבחור מדד');
      for(const m of ms){if(m.agg!=='count'&&!aggsFor(d.fields[m.field]).includes(m.agg))errors.push('"'+AGGS[m.agg]+'" לא מתאים ל"'+d.fields[m.field].label+'"');}
      const units=[...new Set(ms.map(m=>m.agg==='count'?'count':d.fields[m.field].unit))];
      if(units.length>2)errors.push('אפשר לשלב לכל היותר שתי יחידות מידה (ציר ימני ושמאלי)');
      if(units.includes('ILS')&&units.includes('USD'))errors.push('אין לערבב שקלים ודולרים באותו גרף');
      const types=[];
      const allow=(t,ok,reason)=>{if(ok)types.push(t);else why[t]=reason;};
      allow('line',xf?.type==='date'&&ms.length>=1,'קו מתאים לציר זמן');
      allow('area',xf?.type==='date'&&ms.length===1&&units.length===1,'שטח מתאים למדד אחד על ציר זמן');
      allow('bar',!!xf&&ms.length>=1,'צריך ציר קטגוריה או זמן');
      allow('stacked',!!xf&&!!gf&&ms.length===1&&!ms.some(m=>d.fields[m.field]?.unit==='pct'||d.fields[m.field]?.level||m.agg==='avg'),'מוערמות דורשות פיצול לקבוצות ומדד שאפשר לחבר');
      allow('donut',xf?.type==='cat'&&!gf&&ms.length===1&&!ms.some(m=>d.fields[m.field]?.unit==='pct'||m.agg==='avg'||m.agg==='cum'),'טבעת מתאימה לחלוקה של סכום אחד לפי קטגוריה');
      allow('scatter',!xf&&ms.length===2&&ms.every(m=>m.agg!=='count'),'פיזור דורש שני מדדים, בלי ציר X (כל רשומה היא נקודה)');
      allow('heatmap',!!xf&&!!gf&&ms.length===1,'מפת חום דורשת ציר ופיצול לקבוצות');
      allow('kpi',ms.length===1&&!xf,'כרטיס מדד מציג מספר אחד, בלי ציר');
      allow('table',ms.length>=1,'');
      if(cfg.type&&!types.includes(cfg.type))errors.push('סוג הגרף "'+TYPES[cfg.type]+'" לא מתאים: '+(why[cfg.type]||''));
      return {errors,types,why,units};
    }
    function suggest(cfg,ds){
      const c=check({...cfg,type:null},ds),t=c.types;
      const d=ds[cfg.dataset],xf=cfg.x?d?.fields[cfg.x]:null;
      const pref=!xf?(t.includes('scatter')?'scatter':'kpi'):xf.type==='date'?(cfg.group&&t.includes('stacked')?'stacked':(cfg.metrics||[]).some(m=>d.fields[m.field]?.level||m.agg==='cum')?'line':'bar'):t.includes('donut')?'donut':'bar';
      return t.includes(pref)?pref:t[0]||'table';
    }
    // ---------- aggregation ----------
    function agg(kind,vals,prev){
      const v=vals.filter(x=>x!==null&&x!==undefined&&Number.isFinite(x));
      if(kind==='count')return vals.length;
      if(!v.length)return null;
      if(kind==='sum'||kind==='cum')return v.reduce((s,x)=>s+x,0);
      if(kind==='avg')return v.reduce((s,x)=>s+x,0)/v.length;
      if(kind==='min')return Math.min(...v);
      if(kind==='max')return Math.max(...v);
      if(kind==='last')return v[v.length-1];
      return null;
    }
    // Rows → series. Each point keeps the ids of its records for drill-down.
    function compute(cfg,ds,opts){
      const d=ds[cfg.dataset];const c=check(cfg,ds);if(c.errors.length)return {errors:c.errors};
      const xf=cfg.x?d.fields[cfg.x]:null,dateKey=Object.keys(d.fields).find(k=>d.fields[k].type==='date');
      let rows=d.rows.slice();
      // shared period filter on the dataset's date field
      const from=opts?.from||cfg.from,to=opts?.to||cfg.to;
      const dk=xf?.type==='date'?cfg.x:dateKey;
      if(dk&&(from||to))rows=rows.filter(r=>r[dk]&&(!from||r[dk]>=from)&&(!to||r[dk]<=to));
      for(const f of cfg.filters||[])if(f&&f.field&&f.value!==undefined&&f.value!=='')rows=rows.filter(r=>String(r[f.field])===String(f.value)||(f.field==='tag'&&(r.tags||[]).includes(f.value)));
      if(xf?.type==='date')rows.sort((a,b)=>a[cfg.x]<b[cfg.x]?-1:1);
      const ms=cfg.metrics.map(m=>({...m,f:m.agg==='count'?{label:'מספר רשומות',unit:'count'}:d.fields[m.field]}));
      const units=[...new Set(ms.map(m=>m.f.unit))];
      if(cfg.type==='scatter'){
        const pts=rows.filter(r=>Number.isFinite(r[ms[0].field])&&Number.isFinite(r[ms[1].field])).map(r=>({x:r[ms[0].field],y:r[ms[1].field],ids:[r.id],label:r.symbol||r.date||''}));
        return {kind:'scatter',xMetric:ms[0],yMetric:ms[1],points:pts,count:rows.length};
      }
      if(!xf){
        return {kind:'single',series:ms.map(m=>({name:(AGGS[m.agg]||'')+' '+m.f.label,unit:m.f.unit,points:[{x:'',y:agg(m.agg,rows.map(r=>m.agg==='count'?1:r[m.field])),ids:rows.map(r=>r.id)}]})),count:rows.length};
      }
      const keyOf=r=>xf.type==='date'?bucket(r[cfg.x],cfg.grain||'month'):String(r[cfg.x]??'—');
      const groups=cfg.group?[...new Set(rows.map(r=>String(r[cfg.group]??'—')))]:[null];
      const xs=[...new Set(rows.map(keyOf))].filter(x=>x!==null);
      if(xf.type!=='date'&&ms.length){const tot=x=>agg(ms[0].agg==='count'?'count':'sum',rows.filter(r=>keyOf(r)===x).map(r=>ms[0].agg==='count'?1:r[ms[0].field]))||0;xs.sort((a,b)=>tot(b)-tot(a));}
      const series=[];
      for(const m of ms)for(const g of groups){
        const pts=[];let run=0;
        for(const x of xs){
          const rs=rows.filter(r=>keyOf(r)===x&&(g===null||String(r[cfg.group]??'—')===g));
          let y=rs.length?agg(m.agg==='cum'?'sum':m.agg,rs.map(r=>m.agg==='count'?1:r[m.field])):null;
          if(m.agg==='cum'){run+=y||0;y=run;}
          pts.push({x,y,ids:rs.map(r=>r.id)});
        }
        series.push({name:(g!==null?g+' · ':'')+(ms.length>1||g===null?(AGGS[m.agg]+' '+m.f.label):''),group:g,metric:m.field,agg:m.agg,unit:m.f.unit,axis:units.indexOf(m.f.unit),points:pts});
      }
      return {kind:xf.type==='date'?'time':'cat',xs,series,units,count:rows.length,grain:cfg.grain||'month'};
    }
    return {build,check,suggest,compute,aggsFor,bucket,UNIT,AGGS,TYPES,GRAINS};
  })();

  // Budget engine: card charges by month, label suggestions and the month summary. No DOM, no storage, no network.
  // Amounts are whole agorot. A month is named after its purchases: the charge of 10/11 is October.
  // Only public words are used as rules; everything personal is learned from the user's own labels and stays in the browser.
  const BudgetEngine=(()=>{
    const MONTHS=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
    const isMonth=k=>/^\d{4}-(0[1-9]|1[0-2])$/.test(String(k));
    const isDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(String(d))&&!Number.isNaN(Date.parse(d+'T00:00:00Z'));
    const monthName=k=>MONTHS[+k.slice(5)-1]+' '+k.slice(2,4);
    const shift=(k,n)=>new Date(Date.UTC(+k.slice(0,4),+k.slice(5)-1+n,1)).toISOString().slice(0,7);
    const cents=v=>Math.round(v*100);
    const clean=s=>String(s??'').replace(/[‎‏‪-‮⁦-⁩]/g,'').replace(/[ \t ]+/g,' ').trim();
    // One shop, several spellings: random suffixes, trailing spaces and dashes, upper and lower case.
    const shop=s=>clean(s).toUpperCase().replace(/\*P[0-9A-Z]{5,}$/,'').replace(/ADOBE\.COM/,'ADOBE').replace(/["'`׳״.]/g,'').replace(/[\s\-–?]+$/,'').replace(/\s+/g,' ').trim();

    // ---------- labels, as in the user's Excel template ----------
    const TYPES=['שוטף','חדפ'],NEEDS=['צורך','מותרות','אחר'];
    const FOOD='סופר/בית מרקחת',GROCERY='קניות סופר\\בית מרקחת';
    const TREE={
      [FOOD]:{need:'צורך',subs:[GROCERY,'קניות לבית','השלמות','מוצרי עבודה']},
      'רכב':{need:'צורך',subs:['דלק','טיפולים','אחר']},
      'שירותים':{need:'צורך',subs:['מינויים','תשלומים לגופים']},
      'כלב':{need:'צורך',subs:['טיפולים','מוצרים לכלב']},
      'אוכל בחוץ':{need:'מותרות',subs:[]},'אלכוהול':{need:'מותרות',subs:[]},'הפלגה':{need:'מותרות',subs:[]},
      'ביגוד':{need:'מותרות',subs:[]},'קניות מותרות':{need:'מותרות',subs:[]},
      'קיזוז':{need:'אחר',subs:[]},'טיול - מקוזז':{need:'מותרות',subs:[]},'טיול - לא מקוזז':{need:'מותרות',subs:[]}
    };
    // The list the user edits starts from TREE. A category and a sub-category keep their id for good (the first ones use their
    // original name), so a rename touches no charge. once: it describes one charge (a trip, an offset), not the shop, so it is
    // never remembered for the shop. A removed id points to where its charges went ('' = nowhere).
    const freshTree=()=>Object.entries(TREE).map(([id,c])=>({id,name:id,need:c.need,once:/^(טיול|קיזוז)/.test(id),subs:c.subs.map(s=>({id:s,name:s})),gone:{}}));
    const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:undefined;
    function catalog(state){
      const list=state?.tree||freshTree(),gone=state?.gone||{},by=new Map(list.map(c=>[c.id,c]));
      const get=id=>{for(let k=id,i=0;k&&i<99;i++){if(by.has(k))return by.get(k);k=own(gone,k);}return null;};
      const sub=(c,id)=>{for(let k=id,i=0;c&&k&&i<99;i++){const s=c.subs.find(x=>x.id===k);if(s)return s;k=own(c.gone,k);}return null;};
      return {list,get,sub,
        name:id=>get(id)?.name||'',subName:(c,id)=>sub(get(c),id)?.name||'',once:id=>!!get(id)?.once,
        // By what is written in a sheet: the present name first, then the original one.
        match:n=>list.find(c=>c.name===n)||get(n),matchSub:(c,n)=>c?.subs.find(s=>s.name===n)||sub(c,n),
        fit:v=>{const c=get(v.cat);if(!c)return null;const s=sub(c,v.sub)?.id||'';return c.id===v.cat&&s===v.sub?v:{...v,cat:c.id,sub:s};}};
    }
    const FIRST=catalog(null);
    const RULES=[
      [/דמי כרטיס/,'קיזוז','','שוטף'],
      [/העברה ?בBIT|PAYBOX|פייבוקס/i,'קיזוז','','שוטף'],
      [/וטרינר|חיות מחמד|PET ?SHOP/i,'כלב','מוצרים לכלב','שוטף'],
      [/ADOBE|SPOTIFY|YOUTUBE|NETFLIX|OPENAI|CHATGPT|ANTHROPIC|MICROSOFT|GOOGLE|ICLOUD|APPLE COM|DISNEY|פנגו|סלופארק|רב-פס/i,'שירותים','מינויים','שוטף'],
      [/ביטוח|הפניקס|הראל|מגדל |כלל חברה|חברת החשמל|פרטנר|סלקום|פלאפון|הוט מובייל|בזק|מכבי|כללית|מאוחדת|לאומית|מס הכנסה|עירית|עיריית|ארנונה|תאגיד המים/,'שירותים','תשלומים לגופים','שוטף'],
      [/מוסך|צמיג|^טסט |מרכז שירות/,'רכב','טיפולים','חדפ'],
      [/משקאות|^יין |DRINK|הבירה|WINE/i,'אלכוהול','','שוטף'],
      [/WOLT|תן ביס|10BIS|מקדונלד|MC ?DONALD|בורגר|פיצה|חומוס|פלאפל|שווארמה|קפה|ארומה|מסעד|ביסטרו|גלידה|גלידריה|דומינוס/i,'אוכל בחוץ','','שוטף'],
      [/שופרסל|רמי לוי|ויקטורי|יוחננוף|טיב טעם|סטופ ?מרקט|קרפור|AM:?PM|מרקט|צרכני|סופר ?פארם|גוד פארם|סופר|קצבי|מאפה|מכולת/i,FOOD,GROCERY,'שוטף'],
      [/H&M|ZARA|קסטרו|גולף|NIKE|ADIDAS|יד שני/i,'ביגוד','','חדפ'],
      [/STEAM|IKEA|איקאה|KSP|AMAZON|ALIEXPRESS|ALIPAY|EBAY|IHERB|סינמה/i,'קניות מותרות','','חדפ'],
      [/BOOKING|RENTALCARS|AIRBNB|EL ?AL|אל על|HOTEL|ישראייר|ארקיע|WIZZ|RYANAIR/i,'טיול - לא מקוזז','','חדפ']
    ];
    // how: excel = this very charge was labelled in the workbook; learned = same shop; word = a word the user chose; rule = a
    // public word; old = an older vocabulary; none. Only the first three are certain.
    function suggest(r,learned){
      const k=shop(r.name),L=learned?.shops?.[k],C=learned?.cats||FIRST;let d;
      // null when the category was removed without a replacement: the next rule gets its turn.
      const done=(cat,sub,type,how,need)=>{const c=C.get(cat);return c?{cat:c.id,sub:C.sub(c,sub)?.id||'',type,need:need||c.need||'',how}:null;};
      const x=learned?.exact?.[r.date+'|'+r.cents+'|'+k];
      if(x&&(d=done(x.cat,x.sub,x.type,'excel',x.need)))return d;
      if(r.cents<0&&(d=done('קיזוז','','חדפ','rule')))return d;
      if(L&&L.firm&&(d=done(L.cat,L.sub,L.type,'learned',L.need)))return d;
      // The longest of the user's words that is part of the name.
      if(r.cents>=0)for(const w of learned?.wordList||[])if(k.includes(w)){const v=learned.words[w];if((d=done(v.cat,v.sub,v.type,'word',v.need)))return d;}
      if(r.abroad&&(d=done('טיול - לא מקוזז','','חדפ','rule')))return d;
      const n=clean(r.name);
      // A petrol station is fuel only when the sum is a tank, otherwise it is its shop.
      if(/דלק|^פז |סונול|דור אלון|^אלון|^תחנת /.test(n)&&(d=r.cents>=8000?done('רכב','דלק','שוטף','rule'):done(FOOD,'השלמות','שוטף','rule')))return d;
      for(const [re,cat,sub,type] of RULES)if((re.test(n)||re.test(k))&&(d=done(cat,sub,r.inst&&cat!=='שירותים'?'חדפ':type,'rule')))return d;
      if(L&&(d=done(L.cat,L.sub,L.type,'old',L.need)))return d;
      return {cat:'',sub:'',type:r.standing?'שוטף':'חדפ',need:'',how:'none'};
    }
    // Ready without a look: certain labels, and rules that are not a trip or money passed between people.
    const ready=(r,s,C)=>['excel','learned','word'].includes(s.how)||(s.how==='rule'&&(r.cents<=0||!(C||FIRST).once(s.cat)));
    const label=(r,learned)=>{const s=suggest(r,learned);return {...r,...s,ok:ready(r,s,learned?.cats)};};

    // ---------- months ----------
    // Rows of one statement, each with an id that stays the same when a newer file of the month is read.
    function build(st,learned,opts){
      const seen={},rows=[];
      for(const sec of ['regular','immediate',...(opts?.pending?['pending']:[])])for(const r of st.sections[sec]){
        const base=st.card+'|'+(r.voucher?r.voucher+'|'+r.cents:[r.date,shop(r.name),r.cents].join('|'));seen[base]=(seen[base]||0)+1;
        rows.push(label({...r,sec,card:st.card,id:st.period+'|'+base+'#'+seen[base],share:1},learned));
      }
      return rows;
    }
    // A newer file of a month replaces the older one; labels, approvals and shares stay with their charge.
    // A charge that was pending has no voucher yet, so it is found by sum, date and the start of its name.
    function mergeRows(old,rows){
      const by=new Map((old||[]).map(r=>[r.id,r])),used=new Set(),a=s=>shop(s);let kept=0;
      const match=r=>{
        if(by.has(r.id))return by.get(r.id);
        return (old||[]).find(o=>o.sec==='pending'&&!used.has(o.id)&&o.cents===r.cents&&o.date===r.date&&(a(r.name).startsWith(a(o.name).slice(0,12))||a(o.name).startsWith(a(r.name).slice(0,12))));
      };
      const out=rows.map(r=>{
        const o=match(r);if(!o)return r;used.add(o.id);
        const tags=o.tags?{tags:o.tags}:{};
        if(o.how==='mine'){kept++;return {...r,cat:o.cat,sub:o.sub,need:o.need,type:o.type,how:'mine',ok:!!o.cat,share:o.share,...tags};}
        return {...r,share:o.share,ok:r.ok||(o.ok&&o.cat===r.cat),...tags};
      });
      return {rows:out,kept,added:rows.length-used.size,removed:(old||[]).filter(o=>!used.has(o.id)).length};
    }
    // Puts a statement into the state. Other cards of the same month are left alone.
    function addStatement(state,st,opts){
      const month=state.months[st.period]||{cards:{},rows:[]},mine=month.rows.filter(r=>r.card===st.card),rest=month.rows.filter(r=>r.card!==st.card);
      const m=mergeRows(mine,build(st,learnedOf(state),opts));m.rows=tagByShop(state,m.rows);
      const meta={issuer:st.issuer,final:st.final,asOf:st.asOf,chargeDate:st.chargeDate};
      return {...m,state:{...state,months:{...state.months,[st.period]:{cards:{...month.cards,[st.card]:meta},rows:[...rest,...m.rows]}}}};
    }
    const learnedOf=state=>({exact:state.history?.exact||{},shops:{...(state.history?.shops||{}),...state.shops},words:state.words||{},
      wordList:Object.keys(state.words||{}).sort((a,b)=>b.length-a.length||(a<b?-1:1)),cats:catalog(state)});
    // New knowledge (a workbook was read, a shop was forgotten): every row the user did not label gets a fresh suggestion.
    function relabel(state){
      const L=learnedOf(state),months={};
      for(const [k,m] of Object.entries(state.months))months[k]={...m,rows:m.rows.map(r=>{if(r.how==='mine')return r;const n=label(r,L);return {...n,ok:n.ok||(r.ok&&r.cat===n.cat)};})};
      return {...state,months};
    }
    // The user labels a charge; unless it is one-time (or asked for this charge only) the shop is remembered everywhere.
    function setLabel(state,id,patch,only){
      let row=null;
      for(const m of Object.values(state.months))row=row||m.rows.find(r=>r.id===id);
      if(!row)return {state,row:null,changed:0};
      const r={...row,...patch},C=catalog(state),c=C.get(r.cat);
      if('cat' in patch){r.need=c?.need||'';r.sub=C.sub(c,r.sub)?.id||'';}
      r.how='mine';r.ok=!!r.cat;
      const k=shop(r.name),spread=!only&&r.cat&&!C.once(r.cat);let changed=0;
      const same={cat:r.cat,sub:r.sub,type:r.type,need:r.need};
      const months={};
      for(const [key,m] of Object.entries(state.months))months[key]={...m,rows:m.rows.map(o=>{
        if(o.id===id)return r;
        if(!spread||o.how==='mine'||o.how==='excel'||o.cents<=0||shop(o.name)!==k)return o;
        changed++;return {...o,...same,how:'learned',ok:true};
      })};
      return {state:{...state,months,shops:spread?{...state.shops,[k]:{...same,firm:true}}:state.shops},row:r,changed,spread:!!spread};
    }

    // ---------- editing the list ----------
    // Every label there is: charges, remembered shops, words, and what the workbook taught. f returns the new label or null.
    function mapLabels(state,f){
      const obj=o=>{const out={};for(const [k,v] of Object.entries(o||{})){const n=f(v,false);if(n)out[k]=n;}return out;},months={};
      for(const [k,m] of Object.entries(state.months))months[k]={...m,rows:m.rows.map(r=>r.cat?f(r,true)||{...r,cat:'',sub:'',need:'',how:'none',ok:false}:r)};
      return {...state,months,shops:obj(state.shops),words:obj(state.words),history:state.history?{...state.history,exact:obj(state.history.exact),shops:obj(state.history.shops)}:null};
    }
    const newId=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
    const LIMIT={cats:60,subs:40,name:40};
    function nameError(list,name,self){
      if(!name)return 'צריך לכתוב שם';
      if(name.length>LIMIT.name)return 'השם ארוך מדי';
      if(/^ללא( קטגוריה)?$/.test(name))return 'השם הזה שמור';
      return list.some(x=>x.id!==self&&x.name.toUpperCase()===name.toUpperCase())?'השם כבר קיים':'';
    }
    const setCat=(state,id,f)=>({...state,tree:state.tree.map(c=>c.id===id?f(c):c)});
    function addCat(state,raw){
      const name=clean(raw),error=nameError(state.tree,name)||(state.tree.length>=LIMIT.cats?'יש יותר מדי קטגוריות':'');if(error)return {error};
      // A first category that was removed comes back as itself, so the general rules know it again.
      const back=own(TREE,name)&&!state.tree.some(c=>c.id===name)?freshTree().find(c=>c.id===name):null;
      const c=back||{id:newId('c-'),name,need:'צורך',once:false,subs:[],gone:{}},gone={...state.gone};delete gone[c.id];
      return {state:{...state,tree:[...state.tree,c],gone},id:c.id};
    }
    // A new need becomes the need of the labels that had the old one; a charge that was set otherwise keeps its own.
    function editCat(state,id,patch){
      const c=state.tree.find(x=>x.id===id);if(!c)return {error:'הקטגוריה לא נמצאה'};
      const p={...patch};let changed=0,s=state;
      if('name' in p){p.name=clean(p.name);const error=nameError(state.tree,p.name,id);if(error)return {error};}
      if('need' in p&&!NEEDS.includes(p.need))return {error:'ערך לא תקין'};
      if('need' in p&&p.need!==c.need)s=mapLabels(s,(v,row)=>{if(v.cat!==id||v.need!==c.need)return v;if(row)changed++;return {...v,need:p.need};});
      return {state:setCat(s,id,x=>({...x,...p})),changed};
    }
    function moveCat(state,id,by){
      const tree=[...state.tree],i=tree.findIndex(c=>c.id===id),j=i+by;
      if(i<0||j<0||j>=tree.length)return {state};
      [tree[i],tree[j]]=[tree[j],tree[i]];return {state:{...state,tree}};
    }
    // Its charges go to another category, where a sub-category of the same name is kept, or wait for a label.
    function removeCat(state,id,to){
      const c=state.tree.find(x=>x.id===id),t=to?state.tree.find(x=>x.id===to&&x.id!==id):null;
      if(!c||(to&&!t))return {error:'הקטגוריה לא נמצאה'};
      if(state.tree.length<2)return {error:'צריכה להישאר לפחות קטגוריה אחת'};
      let changed=0;
      const s=mapLabels(state,(v,row)=>{
        if(v.cat!==id)return v;if(row)changed++;if(!t)return null;
        const name=c.subs.find(x=>x.id===v.sub)?.name;return {...v,cat:t.id,sub:(name&&t.subs.find(x=>x.name===name)?.id)||''};
      });
      const targets={...s.targets};delete targets[id];
      return {state:{...s,tree:s.tree.filter(x=>x.id!==id),gone:{...s.gone,[id]:t?t.id:''},targets},changed};
    }
    function addSub(state,id,raw){
      const c=state.tree.find(x=>x.id===id),name=clean(raw);if(!c)return {error:'הקטגוריה לא נמצאה'};
      const error=nameError(c.subs,name)||(c.subs.length>=LIMIT.subs?'יש יותר מדי תת קטגוריות':'');if(error)return {error};
      const back=own(TREE,id)?.subs.includes(name)&&!c.subs.some(s=>s.id===name),s={id:back?name:newId('s-'),name},gone={...c.gone};delete gone[s.id];
      return {state:setCat(state,id,x=>({...x,subs:[...x.subs,s],gone})),id:s.id};
    }
    function renameSub(state,id,sub,raw){
      const c=state.tree.find(x=>x.id===id),name=clean(raw);if(!c)return {error:'הקטגוריה לא נמצאה'};
      const error=nameError(c.subs,name,sub);if(error)return {error};
      return {state:setCat(state,id,x=>({...x,subs:x.subs.map(s=>s.id===sub?{...s,name}:s)}))};
    }
    function removeSub(state,id,sub,to){
      const c=state.tree.find(x=>x.id===id);if(!c||(to&&!c.subs.some(s=>s.id===to&&to!==sub)))return {error:'תת הקטגוריה לא נמצאה'};
      let changed=0;
      const s=mapLabels(state,(v,row)=>{if(v.cat!==id||v.sub!==sub)return v;if(row)changed++;return {...v,sub:to||''};});
      return {state:setCat(s,id,x=>({...x,subs:x.subs.filter(y=>y.id!==sub),gone:{...x.gone,[sub]:to||''}})),changed};
    }
    function relabelled(C,old,patch){
      const v={cat:old?.cat||'',sub:old?.sub||'',type:old?.type||'שוטף',need:old?.need||'',...patch},c=C.get(v.cat);if(!c)return null;
      return {cat:c.id,sub:C.sub(c,v.sub)?.id||'',type:TYPES.includes(v.type)?v.type:'שוטף',need:'cat' in patch||!NEEDS.includes(v.need)?c.need:v.need};
    }
    // The remembered label of a shop. Charges that follow it change with it; a charge labelled otherwise by hand stays.
    function setShop(state,k,patch){
      const old=learnedOf(state).shops[k];if(!old)return {error:'בית העסק לא נמצא'};
      const v=relabelled(catalog(state),old,patch);if(!v)return {error:'ערך לא תקין'};
      let changed=0;const months={},alike=r=>['cat','sub','type','need'].every(f=>r[f]===old[f]);
      for(const [key,m] of Object.entries(state.months))months[key]={...m,rows:m.rows.map(r=>{
        if(shop(r.name)!==k||r.how==='excel'||r.cents<=0||(r.how==='mine'&&!alike(r)))return r;
        changed++;return {...r,...v,how:r.how==='mine'?'mine':'learned',ok:true};
      })};
      return {state:{...state,months,shops:{...state.shops,[k]:{...v,firm:true}}},changed};
    }
    // Words: any shop whose name contains the word. A remembered shop and the workbook come first.
    function setWord(state,raw,patch){
      const w=shop(raw);if(w.length<2)return {error:'צריך לפחות שתי אותיות'};
      const v=relabelled(catalog(state),own(state.words,w),patch);if(!v)return {error:'צריך לבחור קטגוריה'};
      return {state:relabel({...state,words:{...state.words,[w]:v}}),word:w};
    }
    function dropWord(state,w){const words={...state.words};delete words[w];return {state:relabel({...state,words})};}
    const wordHits=(state,w)=>Object.values(state.months).reduce((n,m)=>n+m.rows.filter(r=>r.how==='word'&&shop(r.name).includes(w)).length,0);
    // How much each category and sub-category is used.
    function usage(state){
      const out={},at=id=>out[id]=out[id]||{rows:0,shops:0,subs:{}};
      for(const m of Object.values(state.months))for(const r of m.rows)if(r.cat){const u=at(r.cat);u.rows++;if(r.sub)u.subs[r.sub]=(u.subs[r.sub]||0)+1;}
      const L=learnedOf(state);
      for(const v of [...Object.values(L.shops),...Object.values(L.words)]){const u=at(v.cat);u.shops++;if(v.sub)u.subs[v.sub]=(u.subs[v.sub]||0)+1;}
      return out;
    }

    // ---------- summaries ----------
    const mine=r=>Math.round(r.cents*(r.share??1));
    function summary(rows,set){
      const t={total:0,n:0,need:{},type:{},cat:{},sub:{},small:0,smallN:0,spend:0,spendN:0,review:0};
      const add=(o,k,v)=>{o[k]=(o[k]||0)+v;};
      for(const r of rows){
        if(!r.ok)t.review++;
        if(r.share===0)continue;
        const v=mine(r);t.n++;t.total+=v;
        add(t.need,r.need||'ללא',v);add(t.type,r.type||'ללא',v);add(t.cat,r.cat||'ללא',v);if(r.sub)add(t.sub,r.sub,v);
        if(v>0){t.spend+=v;t.spendN++;if(v<set.small*100){t.small+=v;t.smallN++;}}
      }
      t.smallPct=t.spendN?t.smallN/t.spendN*100:null;
      t.level=t.total>set.high*100?'high':t.total>=set.low*100?'mid':'low';
      // The largest charges that together stay within the first X% of the month (the Excel highlight).
      const top=new Set();let acc=0;
      for(const r of [...rows].sort((a,b)=>mine(b)-mine(a))){const v=mine(r);if(v<=0||acc+v>t.total*set.top/100)break;acc+=v;top.add(r.id);}
      t.top=top;t.topSum=acc;
      return t;
    }
    // Charges that come back every month. The card company also marks single online purchases as standing orders,
    // so one month is enough only for a known service in the shown month.
    function recurring(months,now,cats){
      const service=(cats||FIRST).get('שירותים')?.id;
      const keys=Object.keys(months).sort(),g={};
      for(const k of keys)for(const r of months[k].rows)if(r.share!==0&&r.cents>0&&!r.inst&&r.sec!=='pending')(g[shop(r.name)]=g[shop(r.name)]||[]).push({...r,month:k});
      const out=[];
      for(const list of Object.values(g)){
        const at=new Set(list.map(r=>r.month));
        if(!list.some(r=>r.standing)||!(at.size>1||(list[0].month===now&&list[0].cat===service)))continue;
        list.sort((a,b)=>a.month<b.month?-1:a.month>b.month?1:a.date<b.date?-1:1);
        const last=list[list.length-1],prev=[...list].reverse().find(r=>r.month<last.month)||null;
        out.push({name:last.name,last,prev,months:at.size,change:prev?last.cents-prev.cents:0,missing:!at.has(now)&&last.month<now});
      }
      return out.sort((a,b)=>b.last.cents-a.last.cents);
    }
    // v100: charges that come back every month without a standing order in the file (a subscription paid by card, a gym...):
    // the same shop in at least 3 of the last 6 months up to now, once in each of those months, each amount within 25% of
    // their median. Shops with a standing order are left to recurring(). missing: not (yet) in the month now.
    function repeats(months,now){
      const keys=Object.keys(months).sort().filter(k=>k<=now).slice(-6),g={},standing=new Set();
      for(const k of keys)for(const r of months[k].rows){
        const s=shop(r.name);if(r.standing){standing.add(s);continue;}
        if(r.share===0||r.cents<=0||r.inst||r.sec==='pending')continue;
        (g[s]=g[s]||[]).push({...r,month:k});
      }
      const out=[];
      for(const [s,list] of Object.entries(g)){
        if(standing.has(s))continue;
        const per={};for(const r of list)per[r.month]=(per[r.month]||0)+1;
        const ms=Object.keys(per);
        if(ms.length<3||ms.some(m=>per[m]>1))continue;
        const amts=list.map(r=>r.cents).sort((a,b)=>a-b),med=amts[Math.floor((amts.length-1)/2)];
        if(amts.some(v=>Math.abs(v-med)>med*.25))continue;
        list.sort((a,b)=>a.month<b.month?-1:1);
        const last=list[list.length-1],prev=list[list.length-2];
        out.push({name:last.name,last,prev,months:ms.length,of:keys.length,avg:Math.round(amts.reduce((a,b)=>a+b,0)/amts.length),change:last.cents-prev.cents,missing:!per[now]});
      }
      return out.sort((a,b)=>b.avg-a.avg);
    }
    const installments=rows=>rows.filter(r=>r.inst).map(r=>({row:r,left:r.inst.of-r.inst.n,rest:r.cents*(r.inst.of-r.inst.n)}));
    function gaps(months){
      const keys=Object.keys(months).sort(),out=[];
      for(let k=keys[0];k&&k<keys[keys.length-1];k=shift(k,1))if(!months[k])out.push(k);
      return out;
    }
    // v141: which statement (month × card) was imported, and what is still missing. A card is expected from its first
    // month on; the range runs to the last month imported, or to the month before `today` (its statement is due), if later.
    // cell: {state:'final'|'partial'|'missing'|'before', n, total, asOf, chargeDate}.
    function coverage(state,today){
      const keys=Object.keys(state.months||{}).sort();
      if(!keys.length)return {months:[],cards:[],missing:[]};
      const due=isDate(today)?shift(today.slice(0,7),-1):'',end=due>keys[keys.length-1]?due:keys[keys.length-1];
      const months=[];for(let k=keys[0];k<=end;k=shift(k,1))months.push(k);
      const cards=cardList(state).map(x=>{
        const cells={},miss=[];
        for(const k of months){
          const m=state.months[k],meta=m?.cards?.[x.card],rs=m?m.rows.filter(r=>r.card===x.card):[];
          if(meta||rs.length)cells[k]={state:meta&&meta.final===false?'partial':'final',n:rs.length,total:rs.reduce((a,r)=>a+r.cents,0),asOf:meta?.asOf||'',chargeDate:meta?.chargeDate||''};
          else if(k<x.first)cells[k]={state:'before'};
          else{cells[k]={state:'missing'};miss.push(k);}
        }
        return {card:x.card,issuer:x.issuer,name:x.name||'',cells,missing:miss};
      });
      return {months,cards,missing:cards.flatMap(c=>c.missing.map(k=>({card:c.card,month:k})))};
    }

    // ---------- cards ----------
    // Every card there is, in the order it first appeared. slot is its place in that order: its colour follows the card
    // and does not move when months are added, removed or filtered.
    function cardList(state){
      const at=new Map(),seen=(c,k,issuer)=>{
        if(!c)return;const x=at.get(c)||{card:c,issuer:'',first:k,last:k,months:new Set()};
        if(issuer)x.issuer=issuer;if(k<x.first)x.first=k;if(k>x.last)x.last=k;x.months.add(k);at.set(c,x);
      };
      for(const k of Object.keys(state.months).sort()){
        const m=state.months[k];
        for(const [c,v] of Object.entries(m.cards||{}))seen(c,k,v.issuer);
        for(const r of m.rows)seen(r.card,k,'');
      }
      return [...at.values()].sort((a,b)=>a.first<b.first?-1:a.first>b.first?1:a.card<b.card?-1:1)
        .map((x,slot)=>({card:x.card,issuer:x.issuer,first:x.first,last:x.last,months:x.months.size,slot,name:state.cardNames?.[x.card]||''}));
    }
    // The name the user gave a card, or the company and the last digits.
    const cardLabel=(state,c)=>state.cardNames?.[c]||c;
    // One summary per card of the rows given; the month's total is the sum of the cards' totals.
    function byCard(rows,set){
      const g={};for(const r of rows)(g[r.card]=g[r.card]||[]).push(r);
      const out={};
      for(const [c,list] of Object.entries(g)){
        const s=summary(list,set),live=list.filter(r=>r.share!==0);
        out[c]={...s,rows:list.length,avg:s.spendN?Math.round(s.spend/s.spendN):0,
          largest:live.reduce((m,r)=>!m||mine(r)>mine(m)?r:m,null),
          standing:sumIf(live,r=>r.standing),standingN:live.filter(r=>r.standing).length,
          abroad:sumIf(live,r=>r.abroad),inst:installments(list).reduce((t,x)=>t+x.rest,0)};
      }
      return out;
    }
    const sumIf=(list,has)=>list.reduce((t,r)=>has(r)?t+mine(r):t,0);
    // Only the rows of one card, in every month (for the screens that filter by card).
    function onlyCard(months,c){
      if(!c)return months;
      const out={};
      for(const [k,m] of Object.entries(months)){const rows=m.rows.filter(r=>r.card===c);if(rows.length||m.cards?.[c])out[k]={cards:m.cards?.[c]?{[c]:m.cards[c]}:{},rows};}
      return out;
    }
    const CARD_NAME=30;
    function nameCard(state,c,raw){
      const name=clean(raw).slice(0,CARD_NAME),cardNames={...state.cardNames};
      if(name&&name!==c)cardNames[c]=name;else delete cardNames[c];
      return {state:{...state,cardNames}};
    }

    // ---------- monthly targets per category (v075) ----------
    // state.targets: {categoryId: agorot}. One amount per month for all the cards together; no target = nothing shown.
    const TARGET_MAX=1e9;
    function setTarget(state,id,cents){
      if(!state.tree.some(c=>c.id===id))return {error:'הקטגוריה לא נמצאה'};
      const targets={...state.targets};
      if(Number.isInteger(cents)&&cents>0&&cents<=TARGET_MAX)targets[id]=cents;else delete targets[id];
      return {state:{...state,targets}};
    }
    // sum: summary() of the month. Categories in the user's order; pace = the part of the month that has passed (0-1), or null.
    // ahead: over half the target, and more than the part of the month that has passed (a bill early in the month is not a warning).
    function targetReport(state,sum,pace){
      return state.tree.filter(c=>state.targets?.[c.id]>0).map(c=>{
        const target=state.targets[c.id],spent=sum.cat[c.id]||0;
        return {id:c.id,name:c.name,target,spent,left:target-spent,pct:spent/target*100,over:spent>target,
          ahead:pace!==null&&pace!==undefined&&pace<1&&spent<=target&&spent>target*Math.max(pace,.5)};
      });
    }

    // ---------- the user's own classifications (v080) ----------
    // state.dims: [{id,name,shop,values:[{id,name}]}]; a charge keeps its values in r.tags ({dimId: valueId}, only the ones set).
    // shop: a value given to a charge also goes to the other charges of the same shop that have none, and to the next files;
    // it is remembered in state.dimShops ({dimId: {shop: valueId}}). Without it the value is for the chosen charges only.
    const DIMS={dims:8,values:40};
    const dimNameError=(list,name,self)=>!name?'צריך לכתוב שם':name.length>LIMIT.name?'השם ארוך מדי':/^ללא\b/.test(name)?'השם הזה שמור':
      list.some(x=>x.id!==self&&x.name.toUpperCase()===name.toUpperCase())?'השם כבר קיים':'';
    const setDim=(state,id,f)=>({...state,dims:(state.dims||[]).map(d=>d.id===id?f(d):d)});
    // f(tags,row) returns the new tags of a charge; a charge whose tags did not change stays the same object.
    function mapTags(state,f){
      let changed=0;const months={};
      for(const [k,m] of Object.entries(state.months)){
        let any=false;const rows=m.rows.map(r=>{const cur=r.tags||{},t=f(cur,r);if(t===cur)return r;any=true;changed++;const n={...r};if(Object.keys(t).length)n.tags=t;else delete n.tags;return n;});
        months[k]=any?{...m,rows}:m;
      }
      return {state:{...state,months},changed};
    }
    function addDim(state,raw){
      const dims=state.dims||[],name=clean(raw),error=dimNameError(dims,name)||(dims.length>=DIMS.dims?'אפשר עד '+DIMS.dims+' סיווגים משלך':'');
      if(error)return {error};
      const d={id:newId('d-'),name,shop:false,values:[]};
      return {state:{...state,dims:[...dims,d]},id:d.id};
    }
    function editDim(state,id,patch){
      const d=(state.dims||[]).find(x=>x.id===id);if(!d)return {error:'הסיווג לא נמצא'};
      const p={};
      if('name' in patch){p.name=clean(patch.name);const error=dimNameError(state.dims,p.name,id);if(error)return {error};}
      if('shop' in patch)p.shop=!!patch.shop;
      return {state:setDim(state,id,x=>({...x,...p}))};
    }
    function removeDim(state,id){
      if(!(state.dims||[]).some(x=>x.id===id))return {error:'הסיווג לא נמצא'};
      const r=mapTags(state,t=>{if(!(id in t))return t;const n={...t};delete n[id];return n;}),dimShops={...r.state.dimShops};delete dimShops[id];
      return {state:{...r.state,dims:r.state.dims.filter(x=>x.id!==id),dimShops},changed:r.changed};
    }
    function addDimValue(state,id,raw){
      const d=(state.dims||[]).find(x=>x.id===id),name=clean(raw);if(!d)return {error:'הסיווג לא נמצא'};
      const error=dimNameError(d.values,name)||(d.values.length>=DIMS.values?'יש יותר מדי ערכים':'');if(error)return {error};
      const v={id:newId('v-'),name};
      return {state:setDim(state,id,x=>({...x,values:[...x.values,v]})),id:v.id};
    }
    function renameDimValue(state,id,val,raw){
      const d=(state.dims||[]).find(x=>x.id===id),name=clean(raw);if(!d||!d.values.some(v=>v.id===val))return {error:'הערך לא נמצא'};
      const error=dimNameError(d.values,name,val);if(error)return {error};
      return {state:setDim(state,id,x=>({...x,values:x.values.map(v=>v.id===val?{...v,name}:v)}))};
    }
    // Its charges go to another value of the same classification, or stay without one.
    function removeDimValue(state,id,val,to){
      const d=(state.dims||[]).find(x=>x.id===id);if(!d||!d.values.some(v=>v.id===val))return {error:'הערך לא נמצא'};
      if(to&&(to===val||!d.values.some(v=>v.id===to)))return {error:'הערך לא נמצא'};
      const r=mapTags(state,t=>{if(t[id]!==val)return t;const n={...t};if(to)n[id]=to;else delete n[id];return n;});
      const shops={};for(const [k,v] of Object.entries(state.dimShops?.[id]||{}))if(v!==val)shops[k]=v;else if(to)shops[k]=to;
      return {state:{...setDim(r.state,id,x=>({...x,values:x.values.filter(v=>v.id!==val)})),dimShops:{...state.dimShops,[id]:shops}},changed:r.changed};
    }
    // Gives the value (or '' = none) to these charges; with a classification by shop, also to the shop's other charges that
    // have no value yet, and to its next charges. only: these charges and nothing else.
    function setTag(state,ids,id,val,only){
      const d=(state.dims||[]).find(x=>x.id===id);if(!d)return {error:'הסיווג לא נמצא'};
      if(val&&!d.values.some(v=>v.id===val))return {error:'הערך לא נמצא'};
      const set=ids instanceof Set?ids:new Set(ids),spread=d.shop&&!only,keys=new Set();
      if(spread)for(const m of Object.values(state.months))for(const r of m.rows)if(set.has(r.id))keys.add(shop(r.name));
      const put=t=>{if((t[id]||'')===val)return t;const n={...t};if(val)n[id]=val;else delete n[id];return n;};
      let own=0;
      const r=mapTags(state,(t,row)=>{
        if(set.has(row.id)){const n=put(t);if(n!==t)own++;return n;}
        return spread&&val&&!t[id]&&keys.has(shop(row.name))?put(t):t;
      });
      let dimShops=state.dimShops||{};
      if(spread){const m={...dimShops[id]};for(const k of keys)if(val)m[k]=val;else delete m[k];dimShops={...dimShops,[id]:m};}
      return {state:{...r.state,dimShops},changed:r.changed-own,spread:!!spread&&keys.size>0};
    }
    // New charges of a remembered shop get its value; a value already there stays.
    function tagByShop(state,rows){
      const dims=(state.dims||[]).filter(d=>d.shop&&Object.keys(state.dimShops?.[d.id]||{}).length);if(!dims.length)return rows;
      return rows.map(r=>{
        const cur=r.tags||{};let t=cur;
        for(const d of dims){const v=state.dimShops[d.id][shop(r.name)];if(v&&!t[d.id]&&d.values.some(x=>x.id===v))t={...t,[d.id]:v};}
        return t===cur?r:{...r,tags:t};
      });
    }
    // How many charges have each value.
    function dimUsage(state){
      const out={};
      for(const m of Object.values(state.months))for(const r of m.rows)for(const [d,v] of Object.entries(r.tags||{})){const o=out[d]=out[d]||{rows:0,values:{}};o.rows++;o.values[v]=(o.values[v]||0)+1;}
      return out;
    }

    // ---------- stored state ----------
    const SETTINGS={small:100,low:3000,high:4000,top:40};
    const str=(v,n)=>String(v??'').slice(0,n),isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
    function normLabel(v,C){
      const c=v&&typeof v==='object'?C.get(v.cat):null;if(!c)return null;
      return {cat:c.id,sub:C.sub(c,v.sub)?.id||'',type:TYPES.includes(v.type)?v.type:'שוטף',need:NEEDS.includes(v.need)?v.need:c.need};
    }
    function normGone(o,present){
      const out={};
      if(o&&typeof o==='object'&&!Array.isArray(o))for(const [k,v] of Object.entries(o))if(!present.has(k))out[str(k,60)]=typeof v==='string'?str(v,60):'';
      return out;
    }
    function normTree(list){
      if(!Array.isArray(list))return freshTree();
      const out=[],ids=new Set(),text=v=>clean(str(v,LIMIT.name));
      for(const c of list.slice(0,LIMIT.cats)){
        const id=str(c?.id,60),name=text(c?.name);if(!id||!name||ids.has(id))continue;ids.add(id);
        const subs=[],seen=new Set();
        for(const s of Array.isArray(c.subs)?c.subs.slice(0,LIMIT.subs):[]){const sid=str(s?.id,60),n=text(s?.name);if(sid&&n&&!seen.has(sid)){seen.add(sid);subs.push({id:sid,name:n});}}
        out.push({id,name,need:NEEDS.includes(c.need)?c.need:'צורך',once:!!c.once,subs,gone:normGone(c.gone,seen)});
      }
      return out.length?out:freshTree();
    }
    function normRow(r,C){
      if(!r||typeof r!=='object'||!isDate(r.date)||!Number.isInteger(r.cents)||!r.id)return null;
      const c=C.get(r.cat),cat=c?.id||'',i=r.inst;
      return {id:str(r.id,200),date:r.date,name:str(r.name,160),cents:r.cents,orig:Number.isFinite(r.orig)?r.orig:null,origCur:str(r.origCur,6),voucher:str(r.voucher,40),
        inst:i&&Number.isInteger(i.n)&&Number.isInteger(i.of)&&i.n>0&&i.of>=i.n?{n:i.n,of:i.of}:null,
        credit:!!r.credit,standing:!!r.standing,abroad:!!r.abroad,online:!!r.online,discount:str(r.discount,20),chargedOn:isDate(r.chargedOn)?r.chargedOn:null,
        sec:['regular','immediate','pending'].includes(r.sec)?r.sec:'regular',card:str(r.card,12),share:[0,.5,1].includes(r.share)?r.share:1,
        cat,sub:C.sub(c,r.sub)?.id||'',need:NEEDS.includes(r.need)?r.need:'',type:TYPES.includes(r.type)?r.type:'חדפ',
        how:['excel','learned','word','mine','rule','old','none'].includes(r.how)?r.how:'none',ok:!!r.ok&&!!cat};
    }
    function normDims(list){
      const out=[],ids=new Set(),names=new Set(),text=v=>clean(str(v,LIMIT.name));
      for(const d of Array.isArray(list)?list.slice(0,DIMS.dims):[]){
        const id=str(d?.id,60),name=text(d?.name);if(!id||!name||ids.has(id)||names.has(name.toUpperCase()))continue;ids.add(id);names.add(name.toUpperCase());
        const values=[],seen=new Set();
        for(const v of Array.isArray(d.values)?d.values.slice(0,DIMS.values):[]){const vid=str(v?.id,60),n=text(v?.name);if(vid&&n&&!seen.has(vid)){seen.add(vid);values.push({id:vid,name:n});}}
        out.push({id,name,shop:!!d.shop,values});
      }
      return out;
    }
    function normTags(t,D){
      if(!isObj(t))return null;const o={};
      for(const [d,v] of Object.entries(t))if(D.get(d)?.has(v))o[d]=v;
      return Object.keys(o).length?o:null;
    }
    function normalize(raw){
      const s={schema:1,settings:{...SETTINGS},tree:freshTree(),gone:{},months:{},shops:{},words:{},history:null,cardNames:{},targets:{},dims:[],dimShops:{}};
      if(!raw||typeof raw!=='object')return s;
      for(const k of Object.keys(SETTINGS)){const v=raw.settings?.[k];if(Number.isFinite(v)&&v>=0&&v<=1e7)s.settings[k]=v;}
      s.tree=normTree(raw.tree);s.gone=normGone(raw.gone,new Set(s.tree.map(c=>c.id)));
      s.dims=normDims(raw.dims);const D=new Map(s.dims.map(d=>[d.id,new Set(d.values.map(v=>v.id))]));
      const C=catalog(s);
      for(const [k,m] of Object.entries(raw.months||{})){
        if(!isMonth(k)||!m||!Array.isArray(m.rows))continue;
        const rows=[],ids=new Set();
        for(const r of m.rows){const n=normRow(r,C);if(n&&!ids.has(n.id)){ids.add(n.id);const t=normTags(r.tags,D);if(t)n.tags=t;rows.push(n);}}
        const cards={};for(const [c,v] of Object.entries(m.cards||{}))if(v&&typeof v==='object')cards[str(c,12)]={issuer:str(v.issuer,40),final:v.final!==false,asOf:isDate(v.asOf)?v.asOf:'',chargeDate:isDate(v.chargeDate)?v.chargeDate:''};
        s.months[k]={cards,rows};
      }
      for(const [k,v] of Object.entries(raw.shops||{})){const l=normLabel(v,C);if(l)s.shops[str(k,160)]={...l,firm:true};}
      for(const [k,v] of Object.entries(raw.words||{})){const l=normLabel(v,C),w=shop(str(k,80));if(l&&w.length>1)s.words[w]=l;}
      if(isObj(raw.targets)){const ids=new Set(s.tree.map(c=>c.id));for(const [k,v] of Object.entries(raw.targets))if(ids.has(k)&&Number.isInteger(v)&&v>0&&v<=TARGET_MAX)s.targets[k]=v;}
      if(isObj(raw.dimShops))for(const [d,m] of Object.entries(raw.dimShops)){const vals=D.get(d);if(!vals||!isObj(m))continue;const o={};for(const [k,v] of Object.entries(m))if(vals.has(v))o[str(k,160)]=v;s.dimShops[d]=o;}
      if(isObj(raw.cardNames))for(const [k,v] of Object.entries(raw.cardNames)){const n=clean(str(v,CARD_NAME));if(k&&n)s.cardNames[str(k,12)]=n;}
      const h=raw.history;
      if(h&&typeof h==='object'){
        const exact={},shops={};
        for(const [k,v] of Object.entries(h.exact||{})){const l=normLabel(v,C);if(l)exact[str(k,200)]=l;}
        for(const [k,v] of Object.entries(h.shops||{})){const l=normLabel(v,C);if(l)shops[str(k,160)]={...l,firm:!!v.firm,d:isDate(v.d)?v.d:''};}
        s.history={exact,shops,rows:Number.isInteger(h.rows)?h.rows:0,sheets:Number.isInteger(h.sheets)?h.sheets:0};
      }
      return s;
    }
    // Categories the user added: losing one while reading must be noticed like losing a charge.
    const countCats=raw=>Array.isArray(raw?.tree)?raw.tree.filter(c=>String(c?.id||'').startsWith('c-')).length:0;
    const countRows=raw=>Object.values(raw?.months||{}).reduce((n,m)=>n+(Array.isArray(m?.rows)?m.rows.length:0),0);
    // For PortfolioStore: two tabs, three-way merge. Rows of a month merge by id, everything else by key.
    function merge(base,here,there,tools){
      const months={},keys=new Set([...Object.keys(here.months),...Object.keys(there.months)]);
      for(const k of keys){
        const b=base.months[k],h=here.months[k],t=there.months[k];
        const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
        if(!h){if(!b||!same(t,b))months[k]=t;continue;}
        if(!t){if(!b||!same(h,b))months[k]=h;continue;}
        months[k]={cards:tools.mergeMap(b?.cards||{},h.cards,t.cards),rows:tools.mergeList(b?.rows||[],h.rows,t.rows)};
      }
      const pick=(b,h,t)=>JSON.stringify(h)===JSON.stringify(b)?t:h;
      const order=x=>x.tree.map(c=>c.id).join('|');
      let tree=tools.mergeList(base.tree,here.tree,there.tree);
      // The order is this tab's, unless only the other tab changed it.
      if(order(here)===order(base)){const at=new Map(there.tree.map((c,i)=>[c.id,i]));tree=[...tree].sort((a,b)=>(at.get(a.id)??99)-(at.get(b.id)??99));}
      if(!tree.length)tree=freshTree();
      const gone=tools.mergeMap(base.gone,here.gone,there.gone);for(const c of tree)delete gone[c.id];
      const out={schema:1,settings:tools.mergeMap(base.settings,here.settings,there.settings),tree,gone,months,shops:tools.mergeMap(base.shops,here.shops,there.shops),words:tools.mergeMap(base.words,here.words,there.words),history:pick(base.history,here.history,there.history),
        cardNames:tools.mergeMap(base.cardNames||{},here.cardNames||{},there.cardNames||{}),
        targets:tools.mergeMap(base.targets||{},here.targets||{},there.targets||{}),
        dims:tools.mergeList(base.dims||[],here.dims||[],there.dims||[]),dimShops:tools.mergeMap(base.dimShops||{},here.dimShops||{},there.dimShops||{})};
      for(const k of Object.keys(out.dimShops))if(!out.dims.some(d=>d.id===k))delete out.dimShops[k];
      for(const k of Object.keys(out.targets))if(!tree.some(c=>c.id===k))delete out.targets[k];
      // One tab may have labelled with what the other one removed.
      // A value one tab removed may still be on a charge the other tab tagged.
      const D=new Map(out.dims.map(d=>[d.id,new Set(d.values.map(v=>v.id))]));
      const clean2=mapTags(out,t=>{const n=normTags(t,D)||{};return Object.keys(n).length===Object.keys(t).length?t:n;}).state;
      return mapLabels(clean2,catalog(clean2).fit);
    }
    return {addDim,editDim,removeDim,addDimValue,renameDimValue,removeDimValue,setTag,tagByShop,dimUsage,DIMS,setTarget,targetReport,MONTHS,TYPES,NEEDS,TREE,SETTINGS,FOOD,GROCERY,isMonth,isDate,monthName,shift,cents,clean,shop,freshTree,catalog,suggest,ready,build,mergeRows,addStatement,learnedOf,relabel,setLabel,addCat,editCat,moveCat,removeCat,addSub,renameSub,removeSub,setShop,setWord,dropWord,wordHits,usage,mine,summary,recurring,repeats,installments,gaps,coverage,cardList,cardLabel,byCard,onlyCard,nameCard,normalize,normLabel,countRows,countCats,merge};
  })();

  // Reads the card company's statement (Isracard, "פירוט עסקאות") and the user's own budget workbook. No DOM.
  // The statement is checked against the total printed in it; nothing is saved here.
  const BudgetImport=(()=>{
    const B=BudgetEngine,clean=B.clean;
    const cellsOf=sheet=>sheet.rows.map(r=>Array.from(r.cells,c=>c?.v??null));
    async function open(buffer){return ExcelImport.readWorkbook(await ExcelImport.unzip(buffer)).sheets.map(s=>({name:s.name,rows:cellsOf(s),nums:s.rows.map(r=>r.n)}));}
    function date(v){
      if(typeof v==='number'&&v>20000&&v<80000)return new Date(Date.UTC(1899,11,30)+Math.round(v)*864e5).toISOString().slice(0,10);
      const m=clean(v).match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);if(!m)return null;
      const y=m[3].length===2?2000+ +m[3]:+m[3],d=new Date(Date.UTC(y,+m[2]-1,+m[1]));
      return d.getUTCDate()===+m[1]&&d.getUTCMonth()===+m[2]-1?d.toISOString().slice(0,10):null;
    }
    const num=v=>{if(typeof v==='number')return Number.isFinite(v)?v:null;const s=String(v??'').replace(/[^\d.\-]/g,'');return /\d/.test(s)&&Number.isFinite(+s)?+s:null;};
    // ---------- statement ----------
    const SECTIONS=[['pending',/^עסקאות שטרם נקלטו$/],['regular',/^עסקאות למועד חיוב$/],['immediate',/^עסקאות בחיוב (מחוץ למועד|מיידי)$/]];
    function statement(sheets){
      for(const sh of sheets){
        const flat=sh.rows.map(r=>r.map(clean));
        if(!flat.some(r=>r[0]==='פירוט עסקאות')||!flat.some(r=>r[0]==='תאריך רכישה'))continue;
        const out={issuer:'ישראכרט',card:'',month:'',period:'',chargeDate:'',final:true,asOf:'',declared:null,sections:{pending:[],regular:[],immediate:[]},totals:{},matches:null,problems:[]};
        const all=flat.map(r=>r.join(' ')).join('\n');
        const mm=all.match(/פירוט עסקאות\s+(\S+) (\d{4})/);
        if(mm&&B.MONTHS.includes(mm[1]))out.month=mm[2]+'-'+String(B.MONTHS.indexOf(mm[1])+1).padStart(2,'0');
        if(!out.month)throw Error('לא נמצא חודש החיוב בקובץ');
        const cd=all.match(/לחיוב ב-?(\d{1,2})\.(\d{1,2})/);if(cd)out.chargeDate=out.month.slice(0,4)+'-'+cd[2].padStart(2,'0')+'-'+cd[1].padStart(2,'0');
        const ca=all.match(/- (\d{4})(?!\d)/);if(ca)out.card=ca[1];
        out.final=!/החיוב אינו סופי/.test(all);
        const ao=all.match(/נכונים לתאריך (\d{2})\/(\d{2})\/(\d{4})/);if(ao)out.asOf=ao[3]+'-'+ao[2]+'-'+ao[1];
        let sec=null,col=null;
        sh.rows.forEach((raw,i)=>{
          const r=flat[i],head=r[0]||'',at='שורה '+(sh.nums?.[i]??i+1);
          const s=SECTIONS.find(([,re])=>re.test(head));if(s){sec=s[0];col=null;return;}
          if(head==='תאריך רכישה'){col={};r.forEach((h,j)=>{col[h]=j;});return;}
          if(!sec||!col)return;
          if(/^סה"?כ/.test(r[1]||'')){if(sec==='regular')out.declared=num(raw[col['סכום חיוב']]);return;}
          const d=date(raw[0]);
          if(!d){if(head&&r[1])out.problems.push(at+': תאריך לא מזוהה');return;}
          const get=h=>col[h]===undefined?null:raw[col[h]];
          const amount=num(get('סכום חיוב')??get('סכום עסקה'));
          if(amount===null){out.problems.push(at+': סכום לא מזוהה');return;}
          const cur=clean(get('מטבע חיוב')||'₪');
          if(cur!=='₪'){out.problems.push(at+': חיוב ב־'+cur+' לא נכלל');return;}
          const ex=String(get('פירוט נוסף')??'').split(/[\r\n]+/).map(clean).filter(Boolean).join(' · '),inst=ex.match(/תשלום (\d+) מתוך (\d+)/);
          out.sections[sec].push({date:d,name:clean(get('שם בית עסק')),cents:B.cents(amount),orig:num(get('סכום עסקה')),origCur:clean(get('מטבע עסקה')),voucher:clean(get("מס' שובר")),
            inst:inst?{n:+inst[1],of:+inst[2]}:null,credit:/קרדיט/.test(ex),standing:/הוראת קבע/.test(ex),abroad:/בוצע בחו/.test(ex),online:/אתר חו/.test(ex),
            discount:(ex.match(/הנחה ₪?\s*([\d.,]+)/)||[])[1]||'',chargedOn:date(get('חיוב בחשבון הבנק'))});
        });
        out.period=B.shift(out.month,-1);
        for(const k of Object.keys(out.sections))out.totals[k]=out.sections[k].reduce((a,r)=>a+r.cents,0);
        out.matches=out.declared===null?null:B.cents(out.declared)===out.totals.regular;
        return out;
      }
      return null;
    }
    // ---------- the user's budget workbook: what each charge and shop was labelled ----------
    const F=B.FOOD,OLD={'כלב':'כלב','אוכל':F,'קניות':F,'סופר':F,'השלמות':F,'דלק':'רכב','רכב':'רכב','שירותים':'שירותים'};
    // Older sheets used another vocabulary. Returns null when the old label does not say enough.
    function canon(cat,sub,cats){
      const C=cats||B.catalog(null);cat=clean(cat);sub=clean(sub);
      const to=(id,s)=>{const c=C.get(id);return c?{cat:c.id,sub:C.sub(c,s)?.id||''}:null;};
      const c=cat&&C.match(cat);
      if(c)return sub==='הפלגה'&&c.id!=='הפלגה'&&C.get('הפלגה')?to('הפלגה',''):{cat:c.id,sub:C.matchSub(c,sub)?.id||''};
      if(sub==='הפלגה')return to('הפלגה','');
      if(cat==='פינוק')return /אוכל בחוץ/.test(sub)?to('אוכל בחוץ',''):/מותרות/.test(sub)?to('קניות מותרות',''):null;
      // A dog's own name may serve as the category; the sub-label then says what it is.
      const o=OLD[cat]||(/כלב/.test(sub)?'כלב':'');if(!o)return null;
      return to(o,cat==='דלק'||sub==='דלק'?'דלק':o==='כלב'?(/טיפול/.test(sub)?'טיפולים':'מוצרים לכלב'):o===F?(cat==='השלמות'?'השלמות':/לבית/.test(sub)?'קניות לבית':/עבודה/.test(sub)?'מוצרי עבודה':B.GROCERY):'');
    }
    function history(sheets,state){
      const C=B.catalog(state),out={exact:{},shops:{},rows:0,sheets:0};
      for(const sh of sheets){
        const hr=sh.rows.findIndex(r=>r.some(v=>clean(v)==='בית עסק')&&r.some(v=>clean(v)==='סכום בשקלים'));if(hr<0)continue;
        const H={};sh.rows[hr].forEach((v,i)=>{const t=clean(v);if(t&&H[t]===undefined)H[t]=i;});
        const at=(r,h)=>H[h]===undefined?'':clean(r[H[h]]),body=sh.rows.slice(hr+1).filter(r=>date(r[H['תאריך']])&&at(r,'בית עסק'));
        // A sheet that already uses the current tree outranks older vocabularies.
        const cats=body.map(r=>at(r,'קטגוריה')).filter(Boolean);
        const firm=cats.length>0&&cats.filter(c=>C.match(c)).length>=cats.length*.9&&H['מותרות או צורך']!==undefined;
        let used=0;
        for(const r of body){
          const d=date(r[H['תאריך']]),name=at(r,'בית עסק'),a=num(r[H['סכום בשקלים']]),c=canon(at(r,'קטגוריה'),at(r,'תת קטגוריה'),C);
          if(a===null||!c)continue;
          const type=at(r,'שוטף\\חד"פ'),need=at(r,'מותרות או צורך'),k=B.shop(name);
          const val={cat:c.cat,sub:c.sub,type:B.TYPES.includes(type)?type:'שוטף',need:B.NEEDS.includes(need)?need:C.get(c.cat).need};used++;
          if(firm)out.exact[d+'|'+B.cents(a)+'|'+k]=val;
          if(C.once(c.cat)&&!/BIT/.test(k))continue;
          const old=out.shops[k];
          if(!old||(firm&&!old.firm)||(firm===old.firm&&d>=old.d))out.shops[k]={...val,d,firm};
        }
        if(used){out.sheets++;out.rows+=used;}
      }
      return out.rows?out:null;
    }
    // What a set of files holds. Several downloads of one month and card: only the newest counts.
    function plan(files,state){
      const statements=[];let hist=null;const bad=[];
      for(const f of files){
        if(f.error){bad.push({file:f.name,message:f.error});continue;}
        try{
          const s=statement(f.sheets);
          if(s)statements.push({file:f.name,s,pending:false,skip:''});
          else{const h=history(f.sheets,state);if(h)hist=h;else bad.push({file:f.name,message:'לא זוהה כפירוט עסקאות של ישראכרט או כאקסל "פיננסים"'});}
        }catch(e){bad.push({file:f.name,message:e.message||'לא ניתן לקרוא'});}
      }
      const key=p=>p.s.period+'|'+p.s.card;
      statements.sort((a,b)=>key(a)<key(b)?-1:key(a)>key(b)?1:a.s.asOf<b.s.asOf?-1:a.s.asOf>b.s.asOf?1:0);
      statements.forEach((p,i)=>{
        const cur=state.months[p.s.period]?.cards?.[p.s.card];
        if(statements.slice(i+1).some(x=>key(x)===key(p)))p.skip='יש קובץ חדש יותר לחודש הזה';
        else if(cur?.asOf&&p.s.asOf&&p.s.asOf<cur.asOf)p.skip='כבר נקלט קובץ חדש יותר';
      });
      return {statements,history:hist,bad};
    }
    return {open,date,num,statement,history,canon,plan};
  })();

  // Keeps the budget in one file, in a folder the user chose once (for example in Google Drive on this computer). The file is the
  // ordinary backup file. The browser copy stays as it was; the file is written after every change and read when the site opens.
  // Nothing is written over a file that was not read first, and two versions are merged. No DOM.
  const BudgetFile=(()=>{
    const NAME='anav-budget.json',FORMAT='anav-budget-backup';
    const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
    class FileError extends Error{constructor(reason){super(reason);this.reason=reason;}}
    function parse(text){
      let d=null;try{d=JSON.parse(text);}catch(_){throw new FileError('bad');}
      if(!d||d.format!==FORMAT||!d.budget||typeof d.budget!=='object'||Array.isArray(d.budget))throw new FileError('bad');
      if(d.version>1||d.budget.schema>1)throw new FileError('newer');
      return d.budget;
    }
    const text=(budget,now)=>JSON.stringify({format:FORMAT,version:1,exportedAt:now.toISOString(),budget},null,1);
    function folder(dir){
      const guard=async f=>{try{return await f();}catch(e){throw e instanceof FileError?e:new FileError(e?.name==='NotAllowedError'||e?.name==='SecurityError'?'ask':e?.name==='NotFoundError'?'missing':'error');}};
      return {handle:dir,name:dir.name,
        async permission(ask){try{const o={mode:'readwrite'};let p=dir.queryPermission?await dir.queryPermission(o):'granted';if(p!=='granted'&&ask)p=await dir.requestPermission(o);return p==='granted';}catch(_){return false;}},
        // Listing first tells a folder that is gone from a file that was not written yet.
        list:()=>guard(async()=>{const out=[];for await(const n of dir.keys())out.push(n);return out;}),
        read:name=>guard(async()=>(await (await dir.getFileHandle(name)).getFile()).text()),
        write:(name,t)=>guard(async()=>{
          const f=await dir.getFileHandle(name,{create:true}),w=await f.createWritable();
          try{await w.write(t);await w.close();}catch(e){try{await w.abort();}catch(_){}throw e;}
          if(await (await f.getFile()).text()!==t)throw new FileError('error');
        })};
    }
    function database(){
      let db=null;
      const open=()=>db||(db=new Promise((ok,no)=>{const r=indexedDB.open('anav-budget-file',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>{db=null;no(r.error);};}));
      const run=async(mode,f)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('kv',mode),r=f(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);});};
      return {get:k=>run('readonly',s=>s.get(k)),set:(k,v)=>run('readwrite',s=>s.put(v,k)),del:k=>run('readwrite',s=>s.delete(k))};
    }
    // B: normalize, merge(base, here, there), empty(), count. get() the budget on screen, use(state) replaces and stores it in the
    // browser, status(s) is told of every change: off, ok, ask, missing, bad, newer, error.
    function create({db,B,get,use,status=()=>{},exclusive=f=>f(),now=()=>new Date(),delay=1200}){
      const clean=x=>B.normalize(JSON.parse(JSON.stringify(x)));
      // base: what the file held the last time this browser saw it. null: not known, so nothing counts as deleted.
      let dir=null,base=null,last=null,timer=null,busy=0,queue=Promise.resolve();
      const st={state:'off',folder:'',savedAt:null,pending:false};
      const tell=p=>{Object.assign(st,p);st.pending=busy>0||!!timer;status({...st});};
      async function remember(b){base=b;await db.set('base',b);}
      function join(theirs){
        const mine=clean(get());
        if(same(mine,theirs))return;
        if(base===null){use(clean(B.merge(B.empty(),theirs,mine)));return;}   // first meeting: both are kept, the file decides
        if(same(theirs,base))return;
        use(same(mine,base)?theirs:clean(B.merge(base,mine,theirs)));
      }
      async function work(){
        if(!await dir.permission(false))throw new FileError('ask');
        if((await dir.list()).includes(NAME)){
          const t=await dir.read(NAME);
          if(t!==last){const theirs=B.normalize(parse(t));join(theirs);last=t;await remember(theirs);}
        }else last=null;
        const s=clean(get());
        if(last===null||!same(s,base)){const t=text(s,now());await dir.write(NAME,t);last=t;await remember(s);}
        tell({state:'ok',savedAt:now().toISOString()});
      }
      function sync(){
        if(timer){clearTimeout(timer);timer=null;}
        const run=()=>exclusive(async()=>{
          if(!dir)return;
          busy++;tell({});
          try{await work();}catch(e){if(dir)tell({state:e instanceof FileError?e.reason:'error'});}
          finally{busy--;tell({});}
        });
        const p=queue.then(run,run);queue=p.catch(()=>{});return p;
      }
      function save(){if(!dir)return;clearTimeout(timer);timer=setTimeout(()=>{timer=null;sync();},delay);tell({});}
      // whole: the browser copy was read in full. When it was not, or it is empty, what is missing from it was not deleted.
      async function start(whole=true){
        const h=await db.get('folder');if(!h)return;
        dir=h.list?h:folder(h);st.folder=dir.name;
        const b=await db.get('base');base=b&&whole&&B.count(get())>0?B.normalize(b):null;
        await sync();
      }
      async function choose(d){dir=d;base=null;last=null;st.folder=d.name;await db.set('folder',d.handle);await db.del('base');await sync();return st.state;}
      async function allow(){if(dir&&await dir.permission(true))await sync();return st.state;}
      // A damaged file is set aside under another name and written again.
      async function rewrite(){
        try{await dir.write('anav-budget-damaged-'+now().toISOString().replace(/[:.]/g,'-')+'.txt',await dir.read(NAME));const s=clean(get()),t=text(s,now());await dir.write(NAME,t);last=t;await remember(s);}
        catch(e){tell({state:e.reason||'error'});return st.state;}
        await sync();return st.state;
      }
      async function stop(){if(timer){clearTimeout(timer);timer=null;}await queue;dir=null;base=last=null;await db.del('folder');await db.del('base');tell({state:'off',folder:'',savedAt:null});}
      return {start,choose,allow,save,sync,rewrite,stop,status:()=>({...st})};
    }
    return {NAME,FORMAT,FileError,parse,text,folder,database,create};
  })();

  // Home page figures. Pure, no DOM. Nothing is computed twice: investments come from PortfolioEngine, PeriodFilter and
  // DailyPerformance, the budget from BudgetEngine; this file only picks, compares and lists. What is not known is null, never 0.
  const HomeData=(()=>{
    const dayBefore=d=>new Date(Date.parse(d+'T00:00:00Z')-864e5).toISOString().slice(0,10);
    const chain=rows=>{let t=null;for(const r of rows)if(r.daily!==null)t=((t===null?1:1+t/100)*(1+r.daily/100)-1)*100;return t;};
    const PERIODS={month:'החודש',year:'השנה',all:'מההתחלה'};
    function period(key,today){
      const k=key==='month'?'d'+today.slice(0,8)+'01:'+today:key==='year'?'y'+today.slice(0,4):'all';
      return PeriodFilter.parse(k,today);
    }

    // ---------- investments ----------
    // source: the same one the performance screen shows (broker records, or days computed from prices).
    function invest({calc,daily,source,key,today}){
      const p=period(key,today),out={source,period:p,value:null,asOf:'',deposits:null,twr:null,profit:null,from:'',series:[]};
      if(source==='broker'){
        const B=PeriodFilter.broker(calc.performance.rows,p),all=calc.performance.rows,last=all[all.length-1];
        if(last)Object.assign(out,{value:last.value,asOf:last.date,deposits:last.netDeposits});
        if(B.last)Object.assign(out,{twr:p.all?calc.performance.twr:B.twr,profit:B.profit,from:(B.base||B.rows[0]).date});
        out.series=(B.base?[B.base,...B.rows]:B.rows).map(r=>({date:r.date,value:r.value,dep:r.netDeposits}));
        return out;
      }
      // Deposits add up as long as every day's flow is known.
      let dep=0,known=true;const rows=daily.rows.map(r=>{if(r.flow===null)known=false;else dep+=r.flow;return {...r,dep:known?dep:null};});
      const full=rows.filter(r=>r.value!==null),last=full[full.length-1];
      if(!last)return out;
      Object.assign(out,{value:last.value,asOf:last.date,deposits:last.dep});
      const inside=rows.filter(r=>PeriodFilter.has(p,r.date)),fullIn=inside.filter(r=>r.value!==null),base=p.all?null:full.filter(r=>r.date<p.from).pop()||null;
      if(!fullIn.length)return out;
      const end=fullIn[fullIn.length-1];
      out.twr=chain(p.all?inside.slice(1):inside);out.from=(base||fullIn[0]).date;
      out.profit=end.dep===null||(base&&base.dep===null)?null:end.value-end.dep-(base?base.value-base.dep:0);
      out.series=(base?[base,...fullIn]:fullIn).map(r=>({date:r.date,value:r.value,dep:r.dep}));
      return out;
    }
    // What each symbol added or took in the period: worth at the end − worth at the start − bought + sold, at today's dollar rate.
    // before: the ledger as it stood the day before the period, or null for "from the beginning".
    function movers({calc,before,state,key,today,E}){
      const p=period(key,today),g={},unknown=new Set(),at=s=>g[s]=g[s]||{symbol:s,cur:E.instrumentOf(state,s).currency,v:0};
      for(const h of calc.holdings)if(h.value===null)unknown.add(h.symbol);else at(h.symbol).v+=h.value;
      for(const h of before?.holdings||[])if(h.value===null)unknown.add(h.symbol);else at(h.symbol).v-=h.value;
      for(const t of state.transactions){
        if((t.type!=='buy'&&t.type!=='sell')||!PeriodFilter.has(p,t.date)||t.date>today||calc.txInfo[t.id]?.ignored)continue;
        const gross=E.cents(t.qty*t.price),fee=E.cents(t.fee||0);at(t.symbol).v+=t.type==='buy'?-(gross+fee):gross-fee;
      }
      const list=[];
      for(const x of Object.values(g)){
        if(unknown.has(x.symbol))continue;
        if(x.cur==='USD'&&!Number.isFinite(calc.usdIls)){unknown.add(x.symbol);continue;}
        const ils=Math.round(x.v*(x.cur==='USD'?calc.usdIls:1));if(ils)list.push({symbol:x.symbol,ils});
      }
      list.sort((a,b)=>b.ils-a.ils);
      const up=list.filter(x=>x.ils>0),down=list.filter(x=>x.ils<0),n=Math.min(down.length,up.length>=3?2:5-up.length);
      return {list:[...up.slice(0,5-n),...(n?down.slice(-n):[])],total:list.length,unknown:[...unknown]};
    }
    // Change of an index between two dates; in shekels when the dollar rate of both days is known.
    function benchmark(bars,fx,from,to){
      const at=(b,d)=>DailyPerformance.lastOnOrBefore(b||[],d,DailyPerformance.CARRY_DAYS+2),a=at(bars,from),b=at(bars,to);
      if(!a||!b||!a[4]||a[0]===b[0])return null;
      const fa=at(fx,from),fb=at(fx,to),r=b[4]/a[4];
      return fa&&fb?{pct:(r*fb[4]/fa[4]-1)*100,cur:'ILS'}:{pct:(r-1)*100,cur:'USD'};
    }

    // ---------- budget ----------
    const monthEnd=k=>new Date(Date.UTC(+k.slice(0,4),+k.slice(5),0)).toISOString().slice(0,10);
    const asOf=m=>Object.values(m.cards).reduce((a,c)=>c.asOf&&(!a||c.asOf<a)?c.asOf:a,'');
    // A month counts as whole when its file is final, or was taken after its last day.
    const whole=(k,m)=>Object.values(m.cards).every(c=>c.final||(c.asOf&&c.asOf>=monthEnd(k)));
    const back=(d,n)=>{const [y,m,day]=d.split('-').map(Number),last=new Date(Date.UTC(y,m-n,0)).getUTCDate();return new Date(Date.UTC(y,m-1-n,Math.min(day,last))).toISOString().slice(0,10);};
    const diffMonths=(a,b)=>(+a.slice(0,4)-+b.slice(0,4))*12+(+a.slice(5)-+b.slice(5));
    function budget(state,today){
      const B=BudgetEngine,keys=Object.keys(state.months).sort();if(!keys.length)return null;
      const key=keys[keys.length-1],M=state.months[key],set=state.settings,C=B.catalog(state),full=whole(key,M),cut=full?'':asOf(M);
      const sum=rows=>{const t={total:0,cat:{}};for(const r of rows){if(r.share===0)continue;const v=B.mine(r);t.total+=v;t.cat[r.cat]=(t.cat[r.cat]||0)+v;}return t;};
      const now=sum(M.rows),prior=keys.slice(0,-1).filter(k=>whole(k,state.months[k])).slice(-6);
      // Against the same day of earlier months while this one is not whole.
      const parts=prior.map(k=>sum(cut?state.months[k].rows.filter(r=>r.date<=back(cut,diffMonths(key,k))):state.months[k].rows)),wholes=prior.map(k=>sum(state.months[k].rows));
      const avg=list=>list.length?list.reduce((a,x)=>a+x.total,0)/list.length:null;
      const base=avg(parts),fullAvg=avg(wholes),n=prior.length;
      const ids=new Set([...Object.keys(now.cat),...parts.flatMap(p=>Object.keys(p.cat))]),changes=[];
      if(n)for(const id of ids){
        const was=parts.reduce((a,p)=>a+(p.cat[id]||0),0)/n,v=Math.round((now.cat[id]||0)-was);
        if(Math.abs(v)>=100)changes.push({id,name:id?C.name(id)||'ללא קטגוריה':'ללא קטגוריה',diff:v,pct:was>0?v/was*100:null,now:now.cat[id]||0,was:Math.round(was)});
      }
      changes.sort((a,b)=>Math.abs(b.diff)-Math.abs(a.diff));
      // v099: per category, what usually still comes after this day: today's sum plus the average rest of the month
      // (the whole-month average less the average up to the same day). Only while the month is not whole, with two months to go by.
      const catForecast={};
      if(!full&&n>=2)for(const id of new Set([...ids,...wholes.flatMap(w=>Object.keys(w.cat))])){
        const part=parts.reduce((a,p)=>a+(p.cat[id]||0),0)/n,all=wholes.reduce((a,w)=>a+(w.cat[id]||0),0)/n;
        catForecast[id]=Math.round((now.cat[id]||0)+Math.max(0,all-part));
      }
      const top=changes.slice(0,5).sort((a,b)=>a.diff-b.diff),s=B.summary(M.rows,set),high=set.high*100;
      const months=keys.slice(-6).map(k=>{const x=B.summary(state.months[k].rows,set);return {key:k,total:x.total,need:x.need['צורך']||0,lux:x.need['מותרות']||0,other:x.total-(x.need['צורך']||0)-(x.need['מותרות']||0),whole:whole(k,state.months[k])};});
      // Months in a row under the ceiling, up to the last whole one. A missing month ends the row.
      let streak=0,prev=null;
      for(const k of keys.filter(x=>whole(x,state.months[x])).reverse()){if((prev&&diffMonths(prev,k)!==1)||B.summary(state.months[k].rows,set).total>=high)break;streak++;prev=k;}
      const left=high-now.total,inMonth=today.slice(0,7)===key,days=inMonth?Math.round((Date.parse(monthEnd(key))-Date.parse(today))/864e5)+1:0;
      return {key,whole:full,asOf:cut,total:now.total,count:s.n,level:s.level,luxPct:s.total>0?(s.need['מותרות']||0)/s.total*100:null,base,n,
        change:base>0?(now.total/base-1)*100:null,diff:base===null?null:Math.round(now.total-base),
        forecast:!full&&n>=2&&base>0?Math.round(now.total*fullAvg/base):null,
        changes:top,catForecast,months,high,left,perDay:days&&left>0?left/days:null,days,streak,next:nextCharge(state,today),due:commitments(state,key,today)};
    }
    // The nearest charge to come that is written in a file: what the bank will take, so shares do not count here.
    function nextCharge(state,today){
      let best=null;
      for(const m of Object.values(state.months))for(const [card,c] of Object.entries(m.cards))if(c.chargeDate&&c.chargeDate>=today){
        const sum=m.rows.filter(r=>r.card===card&&r.sec==='regular').reduce((a,r)=>a+r.cents,0);
        if(!best||c.chargeDate<best.date)best={date:c.chargeDate,sum,final:c.final};else if(c.chargeDate===best.date){best.sum+=sum;best.final=best.final&&c.final;}
      }
      return best;
    }
    // Instalments that are still to come, by month, from the latest month's file.
    function commitments(state,key,today){
      const B=BudgetEngine,out={},first=today.slice(0,7);let total=0;
      for(const x of B.installments(state.months[key].rows)){
        if(x.row.share===0)continue;const v=B.mine(x.row);
        for(let i=1;i<=x.left;i++){const k=B.shift(key,i);if(k<first)continue;out[k]=(out[k]||0)+v;total+=v;}
      }
      const keys=Object.keys(out).sort();
      return {total,months:keys.slice(0,6).map(k=>({key:k,sum:out[k]})),more:keys.length>6};
    }
    // One sentence about the change, from the figures only.
    function sentence(b,money){
      if(!b||b.diff===null||!b.n)return '';
      const down=b.changes.filter(c=>c.diff<0),up=b.changes.filter(c=>c.diff>0).reverse(),names=l=>l.slice(0,2).map(c=>'"'+c.name+'"').join(' וב');
      const when=b.whole?'מול חודש רגיל':'מול אותו יום בחודשים קודמים';
      if(Math.abs(b.diff)<100)return 'כמעט כמו חודש רגיל.';
      if(b.diff<0)return 'הוצאת '+money(-b.diff)+' פחות '+when+(down.length?', בעיקר ב'+names(down):'')+'.'+(up.length?' "'+up[0].name+'" עלה ב־'+money(up[0].diff)+'.':'');
      return 'הוצאת '+money(b.diff)+' יותר '+when+(up.length?', בעיקר ב'+names(up):'')+'.'+(down.length?' ב"'+down[0].name+'" ירדת ב־'+money(-down[0].diff)+'.':'');
    }

    // ---------- what needs attention ----------
    // items: {text, action, go}. go says which screen answers it; the screen itself does the rest.
    // v089: one count of what needs handling. The badges on the tabs and the home table "דורש טיפול" both read it, so they agree.
    // tabs: how many items each tab holds. bad: a problem (drawn in red). month: the month shown in "החודש" (the latest when not given).
    // stores: {budget,invest} true when the saved data of that area is damaged.
    function attention({budget:state,calc,mk,file,today,now,month,stores}){
      const B=BudgetEngine,out=[],keys=state?Object.keys(state.months).sort():[],nm=k=>B.monthName(k);
      const tabs={budget:{month:0,charges:0,fixed:0,months:0,cards:0},invest:{log:0,holdings:0}};
      // label: the topic in a word or two, for a table; n: how many (null when it is not a count).
      const add=(text,action,go,bad,tab,n,label)=>{out.push({text,action,go,bad:!!bad,tab:tab||'',label:label||text,n:n??null});if(tab){const [a,t]=tab.split('.');tabs[a][t]+=n||1;}};
      const fileBad=!!file&&['bad','error','missing','ask','newer'].includes(file.state);
      if(fileBad)add({bad:'קובץ התקציב פגום',error:'קובץ התקציב לא נשמר',missing:'התיקייה של קובץ התקציב לא נמצאה',ask:'קובץ התקציב מחכה לאישור גישה',newer:'קובץ התקציב מגרסה חדשה יותר'}[file.state],'לתקציב',{area:'budget',view:'month'},true);
      if(keys.length){
        // Waiting: no category yet, or a suggestion not approved. "Not included" charges wait for nothing.
        const waits=r=>r.share!==0&&!r.ok;
        const wait=keys.map(k=>[k,state.months[k].rows.filter(waits).length]).filter(x=>x[1]),n=wait.reduce((a,x)=>a+x[1],0);
        if(n)add(n===1?'חיוב אחד ממתין לסיווג':n+' חיובים ממתינים לסיווג','לסיווג',{area:'budget',view:'month',month:wait[wait.length-1][0],filter:'review',act:'quick'},false,'budget.charges',n,'חיובים לסיווג');
        const shown=state.months[month]?month:keys[keys.length-1];
        tabs.budget.month=state.months[shown].rows.filter(waits).length;
        const gap=B.gaps(state.months),last=keys[keys.length-1],cur=today.slice(0,7);
        // The file of a month is out once its charge day passed, the 10th of the next month.
        for(let k=B.shift(last,1);k<cur&&(B.shift(k,1)<cur||today.slice(8)>='10');k=B.shift(k,1))gap.push(k);
        if(gap.length)add((gap.length===1?'חסר קובץ: ':'חסרים '+gap.length+' חודשים: ')+gap.slice(0,3).map(nm).join(', ')+(gap.length>3?'…':''),'ייבוא',{area:'budget',view:'month',act:'import'},false,'budget.months',gap.length,'חסר קובץ: '+gap.slice(0,2).map(nm).join(', ')+(gap.length>2?'…':''));
        const soft=keys.filter(k=>Object.values(state.months[k].cards).some(c=>!c.final&&c.chargeDate&&c.chargeDate<today));
        if(soft.length)add((soft.length===1?nm(soft[0])+' הורד לפני שהחיוב היה סופי':soft.length+' חודשים הורדו לפני שהחיוב היה סופי'),'ייבוא',{area:'budget',view:'month',act:'import'},false,'budget.months',soft.length,'הורד לפני שהחיוב היה סופי');
        const rec=B.recurring(state.months,last,B.catalog(state));
        const rise=rec.filter(x=>x.change>0&&x.last.month===last&&x.change>=x.last.cents*.01);
        if(rise.length)add(rise.length===1?'"'+rise[0].name+'" התייקר':rise.length+' חיובים קבועים התייקרו','לפרטים',{area:'budget',view:'fixed'},false,'budget.fixed',rise.length,'חיוב קבוע שהתייקר');
        // A standing charge that did not come in the latest month, once that month is whole (before that it may still come).
        const miss=whole(last,state.months[last])?rec.filter(x=>x.missing&&x.prev!==null&&x.last.month===B.shift(last,-1)):[];
        if(miss.length)add(miss.length===1?'"'+miss[0].name+'" לא חויב ב'+nm(last):miss.length+' חיובים קבועים לא חויבו ב'+nm(last),'לפרטים',{area:'budget',view:'fixed'},false,'budget.fixed',miss.length,'חיוב קבוע שלא חויב ב'+nm(last));
        // A card that had a file the month before the latest, and has none in the latest one.
        if(keys.length>1){
          const prevKey=keys[keys.length-2],had=Object.keys(state.months[prevKey].cards||{}),inLast=state.months[last].cards||{};
          const gone=B.shift(last,-1)===prevKey?had.filter(c=>!inLast[c]):[];
          if(gone.length&&Object.keys(inLast).length)add((gone.length===1?'אין קובץ של כרטיס '+gone[0]:'אין קבצים של '+gone.length+' כרטיסים')+' ב'+nm(last),'ייבוא',{area:'budget',view:'cards',act:'import'},false,'budget.cards',gone.length,'כרטיס בלי קובץ ב'+nm(last));
        }
      }else add('עדיין לא יובא קובץ חיובים','ייבוא',{area:'budget',view:'month',act:'import'});
      if(calc&&calc.holdings.length){
        if(calc.missingPrices.length)add(calc.missingPrices.length===1?'חסר מחיר לנייר אחד':'חסר מחיר ל־'+calc.missingPrices.length+' ניירות','לתיק',{area:'invest',view:'holdings'},false,'invest.holdings',calc.missingPrices.length,'ניירות בלי מחיר');
        const old=calc.holdings.filter(h=>h.price!==null&&MarketData.isStale(mk.quotes[h.symbol],MarketData.kindOf(h.symbol,h.market),now));
        if(old.length)add(old.length===1?'מחיר ישן לנייר אחד':'מחירים ישנים ל־'+old.length+' ניירות','לתיק',{area:'invest',view:'holdings'},false,'invest.holdings',old.length,'מחיר ישן');
        if(calc.issues.length)add(calc.issues.length===1?'פעולה אחת בלוג דורשת בדיקה':calc.issues.length+' פעולות בלוג דורשות בדיקה','ללוג',{area:'invest',view:'log'},false,'invest.log',calc.issues.length,'פעולות לבדיקה בלוג');
      }
      const T=tabs.budget,I=tabs.invest,bBad=fileBad||!!stores?.budget,iBad=!!stores?.invest;
      // The area counts different items once: the waiting charges of "החודש" are among those of "כל החיובים".
      return {items:out,tabs,fileBad,area:{budget:{n:T.charges+T.fixed+T.months+T.cards+(fileBad?1:0),bad:bBad},invest:{n:I.log+I.holdings,bad:iBad}}};
    }
    const todo=o=>attention(o).items;
    return {PERIODS,period,invest,movers,benchmark,budget,nextCharge,commitments,sentence,todo,attention,whole,monthEnd,back,dayBefore};
  })();

  // Budget insights (v077): averages, trends and patterns over the months that were imported. No DOM; tests run it in Node.
  // Amounts are whole agorot and always "my part" (BudgetEngine.mine). A charge left out of the summary (share 0) is left out here too.
  // filter: {from,to: month keys or '', card, cat ('' = all, NOCAT = without a category), need, type, wholeOnly,
  //   tag: 'dimId|valueId' or 'dimId|'+NOCAT (one of the user's own classifications, v080), by: '' or a dimId to group by it}
  const BudgetInsights=(()=>{
    const B=BudgetEngine,NOCAT='__none';
    const monthEnd=k=>new Date(Date.UTC(+k.slice(0,4),+k.slice(5),0)).toISOString().slice(0,10);
    // Same rule as the home page: a month is whole when every card's file is final, or was taken after the month's last day.
    const whole=m=>{const k=m.key,c=Object.values(m.cards||{});return c.length>0&&c.every(x=>x.final||(x.asOf&&x.asOf>=monthEnd(k)));};
    const index=k=>+k.slice(0,4)*12+(+k.slice(5)-1);
    const sum=list=>list.reduce((a,b)=>a+b,0);
    const mean=list=>list.length?sum(list)/list.length:null;
    function median(list){if(!list.length)return null;const v=[...list].sort((a,b)=>a-b),i=v.length>>1;return v.length%2?v[i]:(v[i-1]+v[i])/2;}
    // Least squares over calendar months (a missing month keeps its place on the x axis).
    function fit(points){
      if(points.length<3)return null;
      const xs=points.map(p=>p.x),ys=points.map(p=>p.y),mx=mean(xs),my=mean(ys);
      let sxy=0,sxx=0,syy=0;for(let i=0;i<xs.length;i++){sxy+=(xs[i]-mx)*(ys[i]-my);sxx+=(xs[i]-mx)**2;syy+=(ys[i]-my)**2;}
      if(!sxx)return null;
      const slope=sxy/sxx;
      return {slope,at:x=>my+slope*(x-mx),r2:syy?sxy*sxy/(sxx*syy):1,pct:my>0?slope/my*100:null};
    }
    // Months in the chosen range, oldest first.
    function range(state,f){
      return Object.keys(state.months).sort().filter(k=>(!f.from||k>=f.from)&&(!f.to||k<=f.to));
    }
    function keep(f){
      const [td,tv]=f.tag?f.tag.split('|'):['',''];
      return r=>r.share!==0&&(!td||(tv===NOCAT?!r.tags?.[td]:r.tags?.[td]===tv))&&(!f.card||r.card===f.card)&&(!f.cat||(f.cat===NOCAT?!r.cat:r.cat===f.cat))&&(!f.need||(f.need==='ללא'?!r.need:r.need===f.need))&&(!f.type||r.type===f.type);
    }
    // A month whose rows are all filtered out still counts as a month with 0 (a category not bought this month is a real 0),
    // except with a card filter: a month without that card's file has no data for it.
    function analyze(state,filter,opts){
      const f={from:'',to:'',card:'',cat:'',need:'',type:'',wholeOnly:true,tag:'',by:'',...filter},ok=keep(f),C=B.catalog(state);
      const by=f.by?(state.dims||[]).find(d=>d.id===f.by)||null:null;
      const series=[];
      for(const k of range(state,f)){
        const m=state.months[k];
        if(f.card&&!m.cards?.[f.card]&&!m.rows.some(r=>r.card===f.card))continue;
        const rows=m.rows.filter(ok),cards=f.card?{[f.card]:m.cards?.[f.card]||{final:true}}:m.cards;
        const t={key:k,total:0,n:0,cat:{},sub:{},dim:{},need:{},type:{},whole:whole({key:k,cards}),rows};
        for(const r of rows){
          const v=B.mine(r);t.total+=v;t.n++;
          const c=r.cat||NOCAT;t.cat[c]=(t.cat[c]||0)+v;
          if(r.cat)t.sub[r.sub||NOCAT]=(t.sub[r.sub||NOCAT]||0)+v;
          if(by){const d=r.tags?.[by.id]||NOCAT;t.dim[d]=(t.dim[d]||0)+v;}
          t.need[r.need||'ללא']=(t.need[r.need||'ללא']||0)+v;t.type[r.type||'ללא']=(t.type[r.type||'ללא']||0)+v;
        }
        series.push(t);
      }
      const used=f.wholeOnly?series.filter(s=>s.whole):series;
      const totals=used.map(s=>s.total);
      const out={filter:f,series,used:used.map(s=>s.key),months:series.length,
        total:sum(series.map(s=>s.total)),n:sum(series.map(s=>s.n)),partial:series.filter(s=>!s.whole).length,avg:mean(totals),median:median(totals),
        min:used.length?used.reduce((a,s)=>s.total<a.total?s:a):null,max:used.length?used.reduce((a,s)=>s.total>a.total?s:a):null,
        perCharge:null,charges:sum(used.map(s=>s.n)),trend:null,recent:null,gaps:[]};
      out.perCharge=out.charges?sum(totals)/out.charges:null;
      const keys=series.map(s=>s.key);
      for(let i=1;i<keys.length;i++)for(let x=index(keys[i-1])+1;x<index(keys[i]);x++)out.gaps.push(String(Math.floor(x/12))+'-'+String(x%12+1).padStart(2,'0'));
      const t=fit(used.map(s=>({x:index(s.key),y:s.total})));
      if(t)out.trend={slope:t.slope,pct:t.pct,r2:t.r2,line:series.map(s=>({key:s.key,value:t.at(index(s.key))})),
        // A line is "clear" when it explains at least a third of the ups and downs; otherwise it is called noise.
        clear:t.r2>=1/3&&used.length>=4};
      // The last three whole months against the three before them.
      if(used.length>=6){const a=mean(totals.slice(-3)),b=mean(totals.slice(-6,-3));out.recent={now:a,before:b,diff:a-b,pct:b>0?(a/b-1)*100:null};}
      else if(used.length>=2){const a=totals[totals.length-1],b=mean(totals.slice(0,-1));out.recent={now:a,before:b,diff:a-b,pct:b>0?(a/b-1)*100:null,last:true};}
      // ---- by category (or by sub-category when one category is chosen) ----
      // By one of the user's own classifications when asked; otherwise by category (or sub-category inside one).
      const groupOf=by?'dim':f.cat&&f.cat!==NOCAT?'sub':'cat';
      // Every group with money in the period, also one seen only in a month that is not whole (it has a period total, avg 0).
      const ids=new Set(series.flatMap(s=>Object.keys(s[groupOf])));
      const nameOf=id=>groupOf==='dim'?(id===NOCAT?'בלי '+by.name:by.values.find(v=>v.id===id)?.name||'בלי '+by.name):groupOf==='cat'?(id===NOCAT?'ללא קטגוריה':C.name(id)||'ללא קטגוריה'):(id===NOCAT?'בלי תת קטגוריה':C.subName(f.cat,id)||'בלי תת קטגוריה');
      out.group=groupOf;out.by=by;
      out.groups=[...ids].map(id=>{
        const vals=used.map(s=>s[groupOf][id]||0),tot=sum(vals),g=fit(used.map((s,i)=>({x:index(s.key),y:vals[i]})));
        const r=vals.length>=6?{now:mean(vals.slice(-3)),before:mean(vals.slice(-6,-3))}:vals.length>=2?{now:vals[vals.length-1],before:mean(vals.slice(0,-1))}:null;
        // all: every month in the period, whole or not (the money really spent); total, avg and share: the months used.
        return {id,name:nameOf(id),all:sum(series.map(s=>s[groupOf][id]||0)),total:tot,avg:mean(vals),share:sum(totals)>0?tot/sum(totals)*100:null,months:vals.filter(v=>v!==0).length,values:vals,
          trendPct:g?g.pct:null,clear:!!g&&g.r2>=1/3&&vals.length>=4,diff:r?r.now-r.before:null,pct:r&&r.before>0?(r.now/r.before-1)*100:null};
      }).sort((a,b)=>b.total-a.total||b.all-a.all);
      // ---- splits per month: need and type ----
      const split=key=>{const names=[...new Set(series.flatMap(s=>Object.keys(s[key])))];return names.map(n=>({name:n,values:series.map(s=>s[key][n]||0),total:sum(used.map(s=>s[key][n]||0))}));};
      out.need=split('need');out.type=split('type');
      // ---- shops, weekdays and sizes: charges, not refunds ----
      const charges=used.flatMap(s=>s.rows.filter(r=>B.mine(r)>0));
      const shops=new Map();
      for(const r of charges){
        const k=B.shop(r.name)||r.name,x=shops.get(k)||{name:r.name,total:0,n:0,months:new Set(),cat:r.cat};
        x.total+=B.mine(r);x.n++;x.months.add(r.date.slice(0,7));shops.set(k,x);
      }
      out.shops=[...shops.values()].map(x=>({name:x.name,total:x.total,n:x.n,months:x.months.size,avg:x.total/x.n,cat:x.cat})).sort((a,b)=>b.total-a.total);
      out.weekdays=Array.from({length:7},(_,d)=>({day:d,total:0,n:0}));
      for(const r of charges){const d=new Date(r.date+'T12:00:00Z').getUTCDay();out.weekdays[d].total+=B.mine(r);out.weekdays[d].n++;}
      const SIZES=[[0,5000,'עד ₪50'],[5000,20000,'₪50–200'],[20000,50000,'₪200–500'],[50000,100000,'₪500–1,000'],[100000,Infinity,'מעל ₪1,000']];
      out.sizes=SIZES.map(([lo,hi,label])=>{const list=charges.filter(r=>B.mine(r)>lo-1&&B.mine(r)<hi);return {label,lo,hi,n:list.length,total:sum(list.map(B.mine))};});
      out.standing=sum(charges.filter(r=>r.standing).map(B.mine));out.abroad=sum(charges.filter(r=>r.abroad).map(B.mine));
      out.chargesTotal=sum(charges.map(B.mine));
      return out;
    }
    // Plain findings, strongest first. The screen writes them in words; here they are only facts with numbers.
    function findings(a){
      const out=[];
      if(!a.used.length)return out;
      if(a.trend&&a.trend.clear&&a.trend.pct!==null&&Math.abs(a.trend.pct)>=1)out.push({kind:'trend',up:a.trend.slope>0,slope:a.trend.slope,pct:a.trend.pct});
      else if(a.trend)out.push({kind:'flat',pct:a.trend.pct});
      if(a.recent&&a.recent.pct!==null&&Math.abs(a.recent.pct)>=5)out.push({kind:'recent',...a.recent});
      const moving=a.groups.filter(g=>g.diff!==null&&Math.abs(g.diff)>=10000&&g.pct!==null&&Math.abs(g.pct)>=15).sort((x,y)=>Math.abs(y.diff)-Math.abs(x.diff));
      const up=moving.find(g=>g.diff>0),down=moving.find(g=>g.diff<0);
      if(up)out.push({kind:'group-up',group:up});
      if(down)out.push({kind:'group-down',group:down});
      if(a.groups.length>=2){const top=a.groups[0];if(top.share>=25)out.push({kind:'biggest',group:top});}
      const lux=a.need.find(x=>x.name==='מותרות'),all=sum(a.need.map(x=>x.total));
      if(lux&&all>0)out.push({kind:'lux',pct:lux.total/all*100});
      const small=a.sizes[0];if(a.charges>=20&&small.n/a.charges>=.4)out.push({kind:'small',share:small.n/a.charges*100,total:small.total,n:small.n});
      if(a.chargesTotal>0&&a.standing/a.chargesTotal>=.2)out.push({kind:'standing',pct:a.standing/a.chargesTotal*100,avg:a.standing/a.used.length});
      const loyal=a.shops.filter(s=>s.months===a.used.length&&a.used.length>=3).slice(0,3);
      if(loyal.length)out.push({kind:'every-month',shops:loyal});
      if(a.max&&a.avg>0&&a.max.total>a.avg*1.3)out.push({kind:'peak',month:a.max});
      return out;
    }
    // v097: month by month (a category, when one is filtered): the change from the whole month before it and the average of the
    // last three whole months. A month that is not whole gets neither, and does not enter the average.
    function steps(series){
      const out=[],win=[];let prev=null;
      for(const s of series){
        const diff=s.whole&&prev?s.total-prev.total:null;
        if(s.whole){win.push(s.total);if(win.length>3)win.shift();}
        out.push({key:s.key,total:s.total,n:s.n,whole:s.whole,diff,pct:diff!==null&&prev.total>0?diff/prev.total*100:null,ma3:s.whole&&win.length===3?mean(win):null});
        if(s.whole)prev=s;
      }
      return out;
    }
    // v097: two months side by side, category by category: each month, the difference (a − b) and the change in percent of b.
    // "Not included" charges are left out and a half counts as half, as everywhere. card: one card only, when given.
    function compare(state,a,b,o={}){
      const of=k=>{const t={total:0,n:0,cat:{}},m=state.months[k];if(!m)return t;
        for(const r of m.rows){if(r.share===0||(o.card&&r.card!==o.card))continue;const v=B.mine(r),c=r.cat||NOCAT;t.total+=v;t.n++;t.cat[c]=(t.cat[c]||0)+v;}return t;};
      const A=of(a),Z=of(b),pct=(x,y)=>y>0?(x-y)/y*100:null;
      const rows=[...new Set([...Object.keys(A.cat),...Object.keys(Z.cat)])].map(id=>{const x=A.cat[id]||0,y=Z.cat[id]||0;return {id,a:x,b:y,diff:x-y,pct:pct(x,y)};})
        .sort((p,q)=>Math.abs(q.diff)-Math.abs(p.diff)||q.a-p.a);
      return {a,b,rows,total:{a:A.total,b:Z.total,diff:A.total-Z.total,pct:pct(A.total,Z.total)},n:{a:A.n,b:Z.n}};
    }
    // v101: what stands out in one month. Thresholds, kept here in one place:
    //   charges: a charge at least ×3 the usual one at the same shop (the median of at least 3 charges there in the months before)
    //            and ₪100 above it;
    //   cats:    a category ₪200 or more above its average in the whole months before (at least 4), and above it by two standard
    //            deviations;
    //   dups:    the same shop, card, day and amount more than once.
    // "Not included" charges and refunds are left out. card: one card only, when given.
    const ODD={times:3,shopOver:10000,shopMin:3,catOver:20000,catSd:2,catMin:4};
    function anomalies(state,month,o={}){
      const M=state.months[month],out={charges:[],cats:[],dups:[]};if(!M)return out;
      const keys=Object.keys(state.months).sort(),before=keys.filter(k=>k<month),ok=r=>r.share!==0&&r.cents>0&&(!o.card||r.card===o.card);
      const hist={};for(const k of before)for(const r of state.months[k].rows)if(ok(r))(hist[B.shop(r.name)]=hist[B.shop(r.name)]||[]).push(r.cents);
      for(const r of M.rows){
        if(!ok(r))continue;const h=hist[B.shop(r.name)];if(!h||h.length<ODD.shopMin)continue;
        const usual=median(h);if(r.cents>=usual*ODD.times&&r.cents-usual>=ODD.shopOver)out.charges.push({row:r,usual,times:r.cents/usual});
      }
      out.charges.sort((a,b)=>b.times-a.times);
      const wb=before.filter(k=>whole({key:k,cards:state.months[k].cards})).slice(-12);
      if(wb.length>=ODD.catMin){
        const per=k=>{const t={};for(const r of state.months[k].rows)if(r.share!==0&&(!o.card||r.card===o.card)){const c=r.cat||NOCAT;t[c]=(t[c]||0)+B.mine(r);}return t;};
        const past=wb.map(per),now=per(month);
        for(const [id,v] of Object.entries(now)){
          if(id===NOCAT)continue;   // charges still to classify are a gap in the classification, not spending
          const vals=past.map(t=>t[id]||0),avg=mean(vals),sd=Math.sqrt(mean(vals.map(x=>(x-avg)**2)));
          if(v-avg>=ODD.catOver&&v>avg+ODD.catSd*sd)out.cats.push({id,now:v,avg,sd});
        }
        out.cats.sort((a,b)=>(b.now-b.avg)-(a.now-a.avg));
      }
      const seen={};for(const r of M.rows)if(ok(r)){const k=B.shop(r.name)+'|'+r.card+'|'+r.date+'|'+r.cents;(seen[k]=seen[k]||[]).push(r);}
      out.dups=Object.values(seen).filter(l=>l.length>1).map(l=>({row:l[0],n:l.length}));
      return out;
    }
    return {analyze,findings,steps,compare,anomalies,ODD,median,fit,whole,NOCAT};
  })();
  // v146 · The financial-mind questionnaire (FinQuiz): 96 questions in 15 topics, and the score made from them. No DOM.
  // An answer is the index of its option (a multiple-choice question keeps a list of indexes). Every option has a score
  // from 0 (a risk) to 4 (a strong habit), or null when it describes the person and says nothing good or bad (age, family).
  // A question with `when` is asked only when an earlier answer makes it relevant (a mortgage, a partner, self-employment...).
  // The score: each topic is the average of its answered questions on 0–100; the whole is the weighted average of the topics.
  // Stored by 98-content.js in localStorage anav.quiz.v1 ({version:1, answers:{id:value}, done, history:[{date,score}]}).
  const FinQuiz=(()=>{
    const VERSION=1;
    // [label, score, key]; key names an option other questions look at
    const yes4=[['כן',4],['לא',0]],no4=[['לא',4],['כן',0]];
    const pctLow=(bad)=>[['עד '+bad[0]+'%',4],[bad[0]+'–'+bad[1]+'%',3],[bad[1]+'–'+bad[2]+'%',2],[bad[2]+'–'+bad[3]+'%',1],['מעל '+bad[3]+'%',0],['לא יודע',1]];
    const recency=[['בחצי השנה האחרונה',4],['בשנה האחרונה',3],['לפני יותר משנה',1],['אף פעם',0]];
    const often=[['תמיד',4],['לרוב',3],['לפעמים',2],['כמעט אף פעם',0]];
    const T=(id,name,short,qs,weight=1,pillar=null)=>({id,name,short,qs,weight,pillar});
    const Q=(n,text,opts,x={})=>({id:'q'+n,n,text,opts,...x});
    const TOPICS=[
      T('profile','פרטים אישיים ומשק בית','משק בית',[
        Q(1,'מה הגיל שלך?',[['עד 24',null,'young'],['25–34',null],['35–44',null],['45–54',null],['55–64',null],['65 ומעלה',null,'senior']]),
        Q(2,'מה המצב המשפחתי שלך?',[['רווק/ה',null],['בזוגיות',null,'partner'],['נשוי/אה',null,'partner'],['גרוש/ה',null],['אלמן/ה',null]]),
        Q(3,'האם יש לך ילדים? אם כן, כמה?',[['אין',null],['1',null,'kids'],['2',null,'kids'],['3 ומעלה',null,'kids']]),
        Q('3b','באילו גילאים הילדים? (אפשר לבחור כמה)',[['0–5',null],['6–12',null],['13–18',null],['מעל 18',null]],{multi:true,when:a=>a.has('kids')}),
        Q(4,'כמה אנשים תלויים בהכנסה שלך?',[['אף אחד',null],['1',null,'deps'],['2',null,'deps'],['3 ומעלה',null,'deps']]),
        Q(5,'האם יש לך חיית מחמד?',[['לא',null],['כן',null]]),
        Q(6,'באיזה אזור אתה גר?',[['מרכז',null],['ירושלים והסביבה',null],['צפון',null],['דרום',null],['שרון ושפלה',null],['יהודה ושומרון',null]]),
        Q(7,'האם אתה סטודנט?',[['לא',null],['כן',null,'student']]),
        Q(8,'האם אתה מקבל עזרה כלכלית מההורים?',[['לא',4],['מדי פעם',3],['באופן קבוע, בחלק קטן',2],['באופן קבוע, בחלק גדול',1]])
      ],0),
      T('couple','כסף בזוגיות ובמשפחה','זוגיות',[
        Q(9,'האם יש לכם חשבון בנק משותף?',[['כן, משותף מלא',4],['משותף להוצאות ונפרד לשאר',4],['לא, הכול נפרד',2]],{when:a=>a.has('partner')}),
        Q(10,'באיזו תדירות אתם מדברים על כסף?',[['כל שבוע',4],['כל חודש',4],['רק כשיש בעיה',1],['כמעט אף פעם',0]],{when:a=>a.has('partner')}),
        Q(11,'האם הסתרת פעם הוצאה או חוב מבן זוג או ממשפחה?',[['אף פעם',4],['פעם או פעמיים, משהו קטן',2],['כן, יותר מפעם',0]])
      ],.8,'mind'),
      T('income','תעסוקה והכנסה','הכנסה',[
        Q(12,'מה מצב התעסוקה שלך?',[['שכיר',3,'employed'],['עצמאי',3,'self'],['משולב, שכיר ועצמאי',4,'self'],['לא עובד כרגע',0]]),
        Q(13,'כמה זמן אתה במקום העבודה או בעיסוק הנוכחי?',[['פחות משנה',1],['1–3 שנים',2],['3–7 שנים',3],['מעל 7 שנים',4]]),
        Q(14,'עד כמה ההכנסה שלך קבועה מחודש לחודש?',[['כמעט זהה',4],['משתנה מעט',3],['משתנה הרבה',1],['אין הכנסה קבועה',0]]),
        Q(15,'כמה מקורות הכנסה יש לך, ואיזה חלק מגיע מהעיקרי?',[['מקור אחד בלבד',2],['כמה מקורות, העיקרי מעל 80%',3],['כמה מקורות, העיקרי 50–80%',4],['כמה מקורות, אף אחד לא עיקרי',3]]),
        Q(16,'ההכנסה שלך בשלוש השנים האחרונות, מול ההוצאות?',[['ההכנסה גדלה, ההוצאות פחות',4],['גדלו שתיהן באותו קצב',2],['ההוצאות גדלו מהר יותר',0],['ההכנסה לא גדלה',1]])
      ],1,'grow'),
      T('housing','דיור','דיור',[
        Q(17,'מה מצב הדיור שלך?',[['שכירות',null,'rent'],['דירה בבעלות עם משכנתא',null,'mortgage'],['דירה בבעלות בלי משכנתא',null],['גר עם ההורים',null,'parents']]),
        Q(18,'מה אחוז שכר הדירה או המשכנתא מההכנסה הנטו?',pctLow([25,30,40,50]),{when:a=>a.has('rent')||a.has('mortgage')}),
        Q(19,'האם אתה מכיר את המסלולים, הריביות והיתרה של המשכנתא?',[['מכיר הכול',4],['מכיר חלק',2],['לא ממש',0]],{when:a=>a.has('mortgage')})
      ],1,'control'),
      T('transport','תחבורה','תחבורה',[
        Q(20,'האם בבעלותך רכב?',[['לא',null],['כן, אחד',null,'car'],['יותר מאחד',null,'car']]),
        Q(21,'האם יש לך אמצעי תחבורה נוספים, כמו אופנוע, קורקינט או אופניים חשמליים?',[['לא',null],['כן',null]]),
        Q(22,'מה אחוז ההוצאה הכוללת על תחבורה מההכנסה הנטו (דלק, ביטוח, טיפולים וירידת ערך)?',pctLow([10,15,20,25])),
        Q(23,'איך מימנת את הרכב?',[['מזומן',4],['עזרה מההורים',3],['הלוואה',1],['ליסינג',1]],{when:a=>a.has('car')})
      ],.7,'control'),
      T('fixed','הוצאות קבועות ומחיה','הוצאות קבועות',[
        Q(24,'מה אחוז ההוצאה על ביטוחים מההכנסה הנטו?',pctLow([5,8,12,15])),
        Q(25,'מה אחוז החשבונות השוטפים (חשמל, מים, ארנונה ותקשורת) מההכנסה הנטו?',pctLow([8,12,15,20])),
        Q(26,'מה אחוז ההוצאה על אוכל ומחיה מההכנסה הנטו?',pctLow([15,20,30,40])),
        Q(27,'מתי לאחרונה עברת על המנויים והוראות הקבע וביטלת מה שמיותר?',recency),
        Q(28,'מתי לאחרונה התמקחת או השווית מחירים על ביטוח, תקשורת או עמלות בנק?',recency)
      ],1,'control'),
      T('tracking','מעקב, תקציב ותזרים','מעקב ותזרים',[
        Q(29,'האם אתה עוקב באופן שוטף אחר ההוצאות וההכנסות?',[['כן, כל שבוע',4],['כן, כל חודש',3],['מדי פעם',1],['לא',0]]),
        Q(30,'האם אתה יודע בכמה גדל או קטן ההון העצמי שלך לאורך זמן?',[['כן, בדיוק',4],['בערך',2],['לא',0]]),
        Q(31,'האם אתה קובע תקציב חודשי מראש, ועומד בו?',[['כן, ועומד בו כמעט תמיד',4],['כן, ועומד בו לפעמים',2],['כן, אבל כמעט לא עומד בו',1],['לא קובע תקציב',0]]),
        Q(32,'האם אתה מתכנן מראש הוצאות לא חודשיות, כמו חגים, חופשות, טסט וביטוחים?',often),
        Q(33,'באיזה חלק מהחודשים בשנה האחרונה ההוצאות עברו את ההכנסות?',[['אף חודש',4],['חודש או שניים',3],['כשליש מהחודשים',1],['רוב החודשים',0]]),
        Q(34,'כמה פעמים היית במינוס בשנה האחרונה?',[['אף פעם',4],['1–2 פעמים',2],['3–6 פעמים',1],['כמעט כל הזמן',0]]),
        Q(35,'האם אתה יודע מה הריבית שאתה משלם על המינוס?',[['כן',4],['בערך',2],['לא',0],['לא רלוונטי, אני לא במינוס',4]]),
        Q(36,'האם חזר לך צ\'ק או חיוב בשנה האחרונה?',no4),
        Q(37,'האם אתה נמנע מלבדוק את היתרה בחשבון?',[['אף פעם, בודק בקלות',4],['לפעמים',2],['כן, לרוב נמנע',0]])
      ],1.3,'control'),
      T('credit','כרטיסי אשראי ותשלומים','אשראי',[
        Q(38,'כמה כרטיסי אשראי יש ברשותך?',[['אין',4],['1',4],['2',3],['3–4',1],['5 ומעלה',0]]),
        Q(39,'האם אתה מכיר את התנאים והעמלות של כל כרטיס?',[['כן, של כולם',4],['של חלק',2],['לא',0]]),
        Q(40,'האם אתה נוהג לפרוס קניות לתשלומים?',[['אף פעם',4],['רק בקנייה גדולה, בלי ריבית',3],['לעיתים קרובות',1],['כמעט בכל קנייה',0]]),
        Q(41,'איזה אחוז מההכנסה הנטו כבר תפוס בתשלומים עתידיים?',pctLow([0,5,10,20]).map((o,i)=>i===0?['אין תשלומים פתוחים',4]:o)),
        Q(42,'האם אתה משתמש בכרטיס אשראי מתגלגל, שדוחה חלק מהחיוב בריבית?',no4)
      ],1.1,'control'),
      T('spending','הרגלי צריכה','צריכה',[
        Q(43,'האם אתה יודע כמה מההוצאות הן "צורך" וכמה "מותרות"?',[['כן, בדיוק',4],['בערך',2],['לא',0]]),
        Q(44,'כמה קניות מותרות אתה מבצע בממוצע בחודש?',[['0–1',4],['2–4',3],['5–10',1],['יותר מ־10',0]]),
        Q(45,'איזה אחוז מההכנסה הנטו נחשב בעיניך ל"קנייה מוגזמת"?',[['עד 2%',3],['2–5%',4],['5–10%',3],['מעל 10%',1],['לא חשבתי על זה',1]]),
        Q(46,'על איזה חלק מכלל הקניות אתה מתחרט בדיעבד?',[['כמעט אף אחת',4],['עד 10%',3],['10–25%',1],['יותר מרבע',0]]),
        Q(47,'על איזה חלק מהקניות המוגזמות אתה מתחרט בדיעבד?',[['כמעט אף אחת',4],['פחות ממחצית',2],['רובן',0],['אין לי קניות כאלה',4]]),
        Q(48,'כמה זמן אתה ממתין בדרך כלל לפני קנייה גדולה?',[['קונה מיד',0],['יום או יומיים',2],['שבוע',3],['שבועיים ומעלה',4]]),
        Q(49,'האם אתה נוטה לקנות כשאתה לחוץ, עצוב או משועמם?',[['כמעט אף פעם',4],['לפעמים',2],['לעיתים קרובות',0]]),
        Q(50,'האם קנית משהו בשנה האחרונה בעיקר כי אנשים סביבך קנו?',[['לא',4],['פעם אחת',2],['כמה פעמים',0]]),
        Q(51,'האם אתה מהמר או קונה כרטיסי הגרלה? איזה חלק מההכנסה?',[['לא',4],['לעיתים רחוקות, סכום זניח',3],['באופן קבוע, עד 2%',1],['יותר מ־2% מההכנסה',0]])
      ],1.2,'mind'),
      T('debt','חובות והלוואות','חובות',[
        Q(52,'האם יש לך חובות פתוחים כיום? על מה?',[['אין חובות',4],['משכנתא בלבד',3,'debt'],['רכב או לימודים',2,'debt'],['הלוואות צרכניות או אשראי',1,'debt'],['כמה סוגים יחד',0,'debt']]),
        Q(53,'האם לקחת הלוואות? לאיזו מטרה?',[['לא לקחתי',4],['רכישה מתוכננת (דירה, לימודים)',3,'loan'],['רכישה חדשה (רכב, מוצר)',1,'loan'],['כיסוי חוב או מינוס',0,'loan']]),
        Q(54,'מה הריבית על ההלוואות שלך?',[['מכיר את כולן, עד 5%',4],['מכיר את כולן, חלק מעל 5%',2],['מכיר את כולן, חלק מעל 10%',1],['לא יודע',0]],{when:a=>a.has('loan')||a.has('debt')}),
        Q(55,'מה אחוז ההחזר החודשי של החובות מההכנסה הנטו?',pctLow([10,20,30,40]),{when:a=>a.has('loan')||a.has('debt')}),
        Q(56,'מה היקף החוב הכולל ביחס להכנסה השנתית?',[['פחות מחצי',4],['חצי עד שנה',3],['שנה עד שלוש',2],['מעל שלוש שנים',1],['לא יודע',0]],{when:a=>a.has('loan')||a.has('debt')}),
        Q(57,'האם איחרת בתשלום או פיגרת בהחזר בשנתיים האחרונות?',no4),
        Q(58,'האם לקחת פעם הלוואה כדי להחזיר הלוואה אחרת?',no4),
        Q(59,'האם יש לך תוכנית מסודרת לסגירת החובות, עם תאריך יעד?',[['כן, כתובה עם תאריך',4],['יש כיוון, בלי תאריך',2],['לא',0]],{when:a=>a.has('loan')||a.has('debt')}),
        Q(60,'האם בדקת אי פעם את דוח נתוני האשראי שלך?',[['כן, בשנה האחרונה',4],['כן, מזמן',2],['לא',0]]),
        Q(61,'האם אתה ערב להלוואה של מישהו אחר?',[['לא',4],['כן, לבן משפחה קרוב',1],['כן',0]]),
        Q(62,'האם הלווית כסף לחברים או למשפחה, והוא הוחזר?',[['לא הלוויתי',4],['כן, והוחזר',4],['כן, הוחזר בחלקו',2],['כן, ולא הוחזר',1]])
      ],1.5,'safe'),
      T('safety','קרן חירום וחוסן','קרן חירום',[
        Q(63,'האם יש לך הפרדה ברורה בין קרן חירום לכספים להשקעה?',[['כן',4],['חלקית',2],['לא',0],['אין לי קרן חירום',0]]),
        Q(64,'כמה חודשי מחיה תוכל לממן אם ההכנסה תיפסק מחר?',[['פחות מחודש',0],['1–2 חודשים',1],['3–5 חודשים',3],['6 חודשים ומעלה',4]]),
        Q(65,'איך היית מממן הוצאה פתאומית בגובה משכורת חודשית?',[['מהחיסכון, בלי לחשוב פעמיים',4],['מהחיסכון, אבל זה יכאב',3],['בתשלומים או במינוס',1],['הלוואה או עזרה מאחרים',0]]),
        Q(66,'האם נאלצת למשוך מהחסכונות בשנה האחרונה?',[['לא',4],['כן, למטרה מתוכננת',3],['כן, בגלל אירוע לא צפוי',2],['כן, כדי לסגור את החודש',0]]),
        Q(67,'האם כספי החירום נזילים וזמינים תוך ימים ספורים?',[['כן',4],['חלקם',2],['לא',0],['אין לי כספי חירום',0]])
      ],1.5,'safe'),
      T('saving','חיסכון והשקעות','חיסכון והשקעות',[
        Q(68,'האם אתה מצליח לחסוך באופן שוטף? איזה אחוז מההכנסה הנטו?',[['לא חוסך',0],['עד 5%',1],['5–10%',2],['10–20%',3],['מעל 20%',4]]),
        Q(69,'האם החיסכון אוטומטי, או מה שנשאר?',[['אוטומטי, בתחילת החודש',4],['ידני, אבל קבוע',3],['מה שנשאר בסוף החודש',1],['לא חוסך',0]]),
        Q(70,'איפה מנוהלים החסכונות שלך כיום?',[['בעו"ש',0],['פיקדון או חיסכון בבנק',2],['קופת גמל להשקעה או פוליסת חיסכון',3],['פיזור בין כמה אפיקים',4],['אין חסכונות',0]]),
        Q(71,'האם אתה משקיע? באילו אפיקים? (אפשר לבחור כמה)',[['לא משקיע',null,'noinv'],['קרנות מחקות מדד',null,'inv'],['מניות בודדות',null,'inv'],['קרנות נאמנות',null,'inv'],['נדל"ן',null,'inv'],['קריפטו',null,'inv'],['אג"ח',null,'inv']],{multi:true,score:list=>list.includes(0)||!list.length?1:Math.min(4,1+list.length)}),
        Q(72,'מה טווח הזמן של הכסף המושקע?',[['פחות משנה',0],['1–3 שנים',2],['3–10 שנים',3],['מעל 10 שנים',4]],{when:a=>a.has('inv')}),
        Q(73,'איזה חלק מהתיק נמצא בהשקעה הגדולה ביותר?',[['עד 10%',4],['10–25%',3],['25–50%',1],['מעל 50%',0],['קרן מדד רחבה אחת',4]],{when:a=>a.has('inv')}),
        Q(74,'האם אתה יודע כמה דמי ניהול ועמלות אתה משלם בשנה?',[['כן, בדיוק',4],['בערך',2],['לא',0]],{when:a=>a.has('inv')}),
        Q(75,'איך הגבת בפעם האחרונה שההשקעות ירדו בחדות?',[['לא עשיתי כלום',4],['קניתי עוד',4],['מכרתי חלק',1],['מכרתי הכול',0],['עוד לא קרה לי',2]],{when:a=>a.has('inv')}),
        Q(76,'האם השקעת פעם כסף שהיית צריך לטווח קצר, או כסף שלווית?',no4,{when:a=>a.has('inv')}),
        Q(77,'האם השקעת פעם לפי המלצה בלי לבדוק בעצמך?',[['אף פעם',4],['פעם אחת',2],['כמה פעמים',0]],{when:a=>a.has('inv')}),
        Q(78,'האם אתה משווה את התשואה שלך למדד רלוונטי?',[['כן, באופן קבוע',4],['לפעמים',2],['לא',0]],{when:a=>a.has('inv')})
      ],1.3,'grow'),
      T('protect','פנסיה, ביטוח ומיסים','פנסיה וביטוח',[
        Q(79,'עד כמה אתה מכיר את המוצרים הפנסיוניים שלך (פנסיה, קרן השתלמות, קופת גמל)?',[['מכיר היטב ובודק כל שנה',4],['מכיר באופן כללי',2],['לא ממש',0]]),
        Q(80,'האם אתה יודע באיזה מסלול השקעה נמצאת הפנסיה, והאם הוא מתאים לגילך?',[['כן, ומתאים',4],['יודע, לא בטוח שמתאים',2],['לא יודע',0]]),
        Q(81,'האם משכת פעם כספי פיצויים או פנסיה לפני הזמן?',no4),
        Q(82,'כעצמאי, האם אתה מפקיד לפנסיה ולקרן השתלמות באופן קבוע?',[['כן, לשתיהן',4],['רק לאחת',2],['לא',0]],{when:a=>a.has('self')}),
        Q(83,'האם יש לך כיסוי לאובדן כושר עבודה?',[['כן',4],['לא יודע',1],['לא',0]]),
        Q(84,'האם יש לך ביטוח חיים מספיק למי שתלוי בך?',[['כן',4],['יש, לא בטוח שמספיק',2],['לא',0]],{when:a=>a.has('deps')||a.has('kids')}),
        Q(85,'האם בדקת אם יש לך כפל ביטוחים?',[['כן, בשנתיים האחרונות',4],['כן, מזמן',2],['לא',0]]),
        Q(86,'האם בדקת בשנים האחרונות אם מגיע לך החזר מס?',[['כן',4],['לא',0],['לא יודע איך',0]]),
        Q(87,'כעצמאי, האם אתה מפריש בצד כסף למיסים?',[['כן, בחשבון נפרד',4],['כן, באותו חשבון',2],['לא',0]],{when:a=>a.has('self')})
      ],1.2,'safe'),
      T('goals','מטרות ותכנון לעתיד','מטרות',[
        Q(88,'האם יש לך מטרות פיננסיות כתובות, עם סכום ותאריך?',[['כן, כתובות',4],['בראש, לא כתובות',2],['לא',0]]),
        Q(89,'האם חישבת כמה תצטרך לחסוך כדי להגיע אליהן?',[['כן',4],['בערך',2],['לא',0]]),
        Q(90,'האם אדם קרוב יידע לאתר את החשבונות והביטוחים שלך בחירום?',[['כן, הכול מתועד',4],['חלקית',2],['לא',0]]),
        Q(91,'האם יש לך צוואה, ומוטבים מעודכנים בפנסיה ובביטוחים?',[['גם וגם',4],['רק מוטבים',2],['לא',0]])
      ],1,'grow'),
      T('literacy','אוריינות פיננסית ובדיקת ידע','ידע',[
        Q(92,'האם אתה לומד או פועל באופן אקטיבי לפתח את האוריינות הפיננסית שלך?',[['כן, באופן קבוע',4],['מדי פעם',2],['לא',0]]),
        Q(93,'הריבית בחיסכון 2% והאינפלציה 3%. כוח הקנייה שלך...',[['גדל',0],['קטן',4,'ok'],['נשאר אותו דבר',0],['לא יודע',0]],{quiz:1}),
        Q(94,'מה ההבדל בין ריבית פשוטה לריבית דריבית?',[['אין הבדל',0],['בדריבית הריבית מחושבת גם על הריבית שנצברה',4,'ok'],['פשוטה תמיד גבוהה יותר',0],['לא יודע',0]],{quiz:1}),
        Q(95,'מה מסוכן יותר בדרך כלל?',[['מניה בודדת',4,'ok'],['קרן שעוקבת אחרי מדד רחב',0],['אותו סיכון',0],['לא יודע',0]],{quiz:1}),
        Q(96,'מה עדיף בדרך כלל: לסגור הלוואה בריבית 10% או להשקיע בתשואה צפויה של 7%?',[['לסגור את ההלוואה',4,'ok'],['להשקיע',0],['אין הבדל',0],['לא יודע',0]],{quiz:1})
      ],1,'mind')
    ];
    const ALL=TOPICS.flatMap(t=>t.qs.map(q=>({...q,topic:t.id})));
    const BY=Object.fromEntries(ALL.map(q=>[q.id,q]));
    // Four pillars, each a few topics: the picture the results open with.
    const PILLARS=[['control','שליטה ותזרים'],['safe','ביטחון וחוסן'],['grow','צמיחה ותכנון'],['mind','הרגלים וידע']];

    function clean(raw){
      const a={};if(!raw||typeof raw!=='object')return a;
      for(const [id,v] of Object.entries(raw)){
        const q=BY[id];if(!q)continue;
        if(q.multi){if(Array.isArray(v)){const l=[...new Set(v.filter(i=>Number.isInteger(i)&&i>=0&&i<q.opts.length))].sort((x,y)=>x-y);if(l.length)a[id]=l;}}
        else if(Number.isInteger(v)&&v>=0&&v<q.opts.length)a[id]=v;
      }
      return a;
    }
    // The keys chosen so far, for `when`.
    function keys(a){
      const k=new Set();
      for(const [id,v] of Object.entries(a)){const q=BY[id];if(!q)continue;for(const i of (q.multi?v:[v])){const key=q.opts[i]?.[2];if(key)k.add(key);}}
      return k;
    }
    const asked=(q,k)=>!q.when||q.when(k);
    function visible(a){const k=keys(a);return ALL.filter(q=>asked(q,k));}
    function scoreOf(q,v){
      if(v===undefined)return null;
      if(q.multi)return q.score?q.score(v):null;
      const s=q.opts[v]?.[1];return s==null?null:s;
    }
    function progress(raw){
      const a=clean(raw),vis=visible(a),done=vis.filter(q=>a[q.id]!==undefined).length;
      return {done,total:vis.length,pct:vis.length?Math.round(done/vis.length*100):0};
    }
    const BANDS=[[90,'מצוין','הרגלים חזקים בכל התחומים. הדבר החשוב עכשיו הוא לשמור עליהם.'],[75,'חזק','בסיס טוב, עם כמה מקומות שאפשר עוד לחזק.'],
      [60,'יציב','יש על מה לעמוד. כמה הרגלים יעשו הבדל גדול.'],[40,'בבנייה','חלק מהיסודות קיימים, וחלק עוד חסר. כדאי להתחיל מהחוסן.'],[0,'דורש תשומת לב','הכסף מנהל אותך יותר משאתה מנהל אותו. צעד קטן בכל פעם.']];
    const band=s=>BANDS.find(b=>s>=b[0]);
    // A short tip for a topic that came out low.
    const TIPS={
      couple:'שיחת כסף קבועה של רבע שעה בחודש, על מספרים ולא על אשמה.',
      income:'מקור הכנסה נוסף או קידום הם המנוף הגדול ביותר. הוצאות צריכות לגדול לאט יותר מההכנסה.',
      housing:'דיור מעל 30% מהנטו לוחץ על כל השאר. כדאי לבדוק מחזור משכנתא או דירה זולה יותר.',
      transport:'רכב הוא בדרך כלל ההוצאה השנייה בגודלה. חשבו את העלות המלאה, כולל ירידת ערך.',
      fixed:'פעם בשנה: מעבר על כל הוראות הקבע, ומיקוח על ביטוח, תקשורת ועמלות בנק.',
      tracking:'מעקב פשוט פעם בחודש (אפשר בניהול התקציב באתר) מגלה מהר לאן הכסף הולך.',
      credit:'כרטיס אחד או שניים, בלי אשראי מתגלגל, ותשלומים רק כשאין ריבית.',
      spending:'כלל 72 השעות: מחכים שלושה ימים לפני כל קנייה לא מתוכננת.',
      debt:'קודם סוגרים את החוב בריבית הגבוהה ביותר. אסור לקחת הלוואה כדי לסגור הלוואה.',
      safety:'יעד ראשון: שלושה חודשי מחיה בכסף נזיל ונפרד, ורק אחר כך השקעות.',
      saving:'חיסכון אוטומטי בתחילת החודש, בקרן מדד זולה ולטווח ארוך.',
      protect:'בדיקה שנתית של הפנסיה: מסלול, דמי ניהול, אובדן כושר עבודה ומוטבים.',
      goals:'לכתוב שתי מטרות עם סכום ותאריך, ולחשב כמה צריך לחסוך בחודש (במחשבון החיסכון).',
      literacy:'עשר דקות בשבוע של קריאה על ריבית, מדדים ודמי ניהול משתלמות לאורך שנים.'
    };
    // Answers that are worth a word of their own, whatever the score: [question, the option's index, the word].
    const FLAGS=[
      ['q42',1,'אשראי מתגלגל הוא מההלוואות היקרות שיש. כדאי לסגור אותו ראשון.'],
      ['q58',1,'הלוואה שסוגרת הלוואה מגדילה את החוב. כדאי לפנות לייעוץ חינמי (פעמונים, למשל).'],
      ['q36',1,'צ\'ק או חיוב שחזר פוגעים בדירוג האשראי. כדאי לבדוק את דוח האשראי.'],
      ['q64',0,'פחות מחודש של כרית ביטחון. זה הדבר הראשון לבנות.'],
      ['q51',3,'הימורים מעל 2% מההכנסה הם סימן אזהרה. אפשר לחסום אתרי הימורים בבנק.'],
      ['q81',1,'משיכה מוקדמת של פנסיה או פיצויים עולה במס ובחיסכון לעתיד.'],
      ['q11',2,'הסתרת כסף מבן זוג או ממשפחה שוחקת אמון. שיחה פתוחה עוזרת.'],
      ['q76',1,'השקעה בכסף לטווח קצר או בכסף מלווה חושפת לירידה ברגע הלא נכון.']
    ];
    function result(raw){
      const a=clean(raw),k=keys(a),vis=ALL.filter(q=>asked(q,k));
      const topics=TOPICS.map(t=>{
        const s=t.qs.filter(q=>asked(q,k)).map(q=>scoreOf(q,a[q.id])).filter(v=>v!=null);
        return {id:t.id,name:t.name,short:t.short,weight:t.weight,pillar:t.pillar,n:s.length,score:s.length?Math.round(s.reduce((x,y)=>x+y,0)/s.length/4*100):null};
      });
      const rated=topics.filter(t=>t.weight&&t.score!=null);
      const w=rated.reduce((x,t)=>x+t.weight,0);
      const score=w?Math.round(rated.reduce((x,t)=>x+t.score*t.weight,0)/w):null;
      const pillars=PILLARS.map(([id,name])=>{const l=rated.filter(t=>t.pillar===id),ww=l.reduce((x,t)=>x+t.weight,0);return {id,name,score:ww?Math.round(l.reduce((x,t)=>x+t.score*t.weight,0)/ww):null};});
      const sorted=[...rated].sort((x,y)=>y.score-x.score);
      const knowledge=ALL.filter(q=>q.quiz),right=knowledge.filter(q=>a[q.id]!==undefined&&q.opts[a[q.id]][2]==='ok').length;
      const flags=FLAGS.filter(([id,at])=>a[id]===at&&asked(BY[id],k)).map(f=>f[2]);
      const b=score==null?null:band(score);
      return {score,band:b?b[1]:null,summary:b?b[2]:null,topics,pillars,
        strengths:sorted.filter(t=>t.score>=70).slice(0,3),
        focus:sorted.slice().reverse().filter(t=>t.score<70).slice(0,3).map(t=>({...t,tip:TIPS[t.id]})),
        flags,knowledge:{right,total:knowledge.length,answered:knowledge.filter(q=>a[q.id]!==undefined).length},
        answered:vis.filter(q=>a[q.id]!==undefined).length,total:vis.length};
    }
    return {VERSION,TOPICS,ALL,PILLARS,clean,keys,visible,asked,progress,result,band};
  })();

  // v135: when the ANAV file (98-site-backup.js) was last saved from this device, and whether it is time for a new one.
  // Kept on this device only, in anav.backup.v1 {at, sig}: the time, and a fingerprint of the records that were in the file.
  // Only records count (investments, charges, boards, the savings plan). Moving a calculator's slider is not a reason to remind.
  // Pure apart from the storage it is given, so it is tested in Node.
  const BackupReminder=(()=>{
    const KEY='anav.backup.v1',DAYS=7,DAY=864e5;
    const RECORDS=['anav.portfolio.v1','anav.budget.v1','anav.dashboards.v1','anav.allocation.planner.v1'];
    const get=(s,k)=>{try{return s.getItem(k);}catch(_){return null;}};
    // Two 32-bit hashes over the stored text: equal text gives an equal mark, and no record is kept in it.
    function mark(storage){
      let a=0x811c9dc5,b=5381;
      for(const k of RECORDS){
        const t=k+'\u0000'+(get(storage,k)||'')+'\u0001';
        for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=(Math.imul(b,33)+c)|0;}
      }
      return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);
    }
    function read(storage){
      try{const r=JSON.parse(get(storage,KEY)||'null');return r&&typeof r.sig==='string'&&Number.isFinite(Date.parse(r.at))?{at:r.at,sig:r.sig}:null;}catch(_){return null;}
    }
    // at: when the file was made (a file opened here keeps its own time). sig: the mark taken with the data of the file.
    function saved(storage,at,sig){try{storage.setItem(KEY,JSON.stringify({at,sig:sig||mark(storage)}));return true;}catch(_){return false;}}
    // has: there are records worth keeping. A device that never saved a file is reminded at once; later, only a week after the
    // last file and only when something changed since.
    function state(storage,{has,now}){
      const last=read(storage);
      if(!has)return {last,days:null,due:false};
      if(!last)return {last,days:null,due:true};
      const days=Math.max(0,Math.floor((now-Date.parse(last.at))/DAY));
      return {last,days,due:days>=DAYS&&last.sig!==mark(storage)};
    }
    return {KEY,DAYS,mark,read,saved,state};
  })();

  // Top-level areas (calculators / investments / budget) share one frame (logo, header, footer).
  // The calculator DOM stays mounted while hidden, so its ids, state and storage are untouched by switching.
  // Each area's accent comes from CSS (!important beats the inline per-tab accent), so applyTabAccent can keep running.
  (function(){
    const switcher=q('areaSwitch');
    if(!switcher)return;
    const AREA_KEY='anav.shell.v1';
    // saved: the field of the stored state that holds the area's open view. attr/data: how its tabs name a view.
    // color: the background of the area (--ambient in 99-area-colors.css), swept out when leaving it.
    const CALC_COLOR='#8e2350';
    const AREAS={
      invest:{root:q('investApp'),tabs:q('investTabs'),attr:'[data-invest-view]',data:'investView',saved:'view',color:'#3c7d52',views:['log','holdings','performance','cash','analysis','boards']},
      budget:{root:q('budgetApp'),tabs:q('budgetTabs'),attr:'[data-budget-view]',data:'budgetView',saved:'budgetView',color:'#3a64a0',views:['month','charges','fixed','months','cards','insights','labels']},
      // Opened from the logo; it has no views of its own and nothing to remember.
      home:{root:q('homeApp'),tabs:null,btn:'homeBtn',color:'#8a5a2b',views:[]},
      // v146: the content hub (98-content.js), opened from its button in the header; no tabs either.
      content:{root:q('contentApp'),tabs:null,btn:'contentBtn',color:'#6b4a2b',views:[]}
    };
    for(const k of Object.keys(AREAS))if(!AREAS[k].root||(!AREAS[k].tabs&&!q(AREAS[k].btn)))delete AREAS[k];
    if(!AREAS.invest)return;
    const areas=['calc',...Object.keys(AREAS)];
    const soloBtn=k=>AREAS[k]&&!AREAS[k].tabs?q(AREAS[k].btn):null;   // the button of an area without tabs (home, content)
    const tabbed=()=>Object.entries(AREAS).filter(([,a])=>a.tabs);
    let area='calc';
    const open={};
    for(const [k,a] of tabbed())open[k]=a.views[0];
    try{
      const saved=JSON.parse(localStorage.getItem(AREA_KEY)||'null');
      if(saved&&typeof saved==='object'){
        if(areas.includes(saved.area))area=saved.area;
        for(const [k,a] of tabbed())if(a.views.includes(saved[a.saved]))open[k]=saved[a.saved];
      }
    }catch(_){}
    const persist=()=>{try{localStorage.setItem(AREA_KEY,JSON.stringify(Object.assign({area},...tabbed().map(([k,a])=>({[a.saved]:open[k]})))));}catch(_){}};
    const areaButtons=[...switcher.querySelectorAll('[data-area-target]')];
    for(const [,a] of tabbed())a.buttons=[...a.tabs.querySelectorAll(a.attr)];
    function selectTabs(buttons,attr,value){
      buttons.forEach(b=>{const on=b.dataset[attr]===value;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
    }
    function render(){
      app.dataset.area=area;
      // Hidden calculator controls leave the keyboard order too.
      for(const id of ['contentLayout','screenViews'])q(id).inert=area!=='calc';
      selectTabs(areaButtons,'areaTarget',area);
      for(const k of Object.keys(AREAS))soloBtn(k)?.setAttribute('aria-current',area===k?'page':'false');
      if(soloBtn(area))areaButtons[0].tabIndex=0;   // the switch stays reachable when none of its areas is open
      for(const [k,a] of Object.entries(AREAS)){
        a.root.hidden=area!==k;
        if(!a.tabs)continue;
        selectTabs(a.buttons,a.data,open[k]);
        a.root.querySelectorAll('.invest-view').forEach(panel=>{panel.hidden=panel.dataset.view!==open[k];});
      }
      // Views that draw charts measure themselves once visible.
      if(typeof CustomEvent==='function'){
        window.dispatchEvent(new CustomEvent('anav:invest-view',{detail:{area,view:open.invest}}));
        if(AREAS.home)window.dispatchEvent(new CustomEvent('anav:home-view',{detail:{area}}));
        if(AREAS.content)window.dispatchEvent(new CustomEvent('anav:content-view',{detail:{area}}));
        if(AREAS.budget)window.dispatchEvent(new CustomEvent('anav:budget-view',{detail:{area,view:open.budget}}));
      }
    }
    function enter(el){
      if(!motionAllowed()||!el)return;
      el.animate([{opacity:0,filter:'blur(6px)'},{opacity:1,filter:'blur(0)'}],{duration:280,easing:'cubic-bezier(.22,1,.36,1)'});   // v133: into focus
    }
    // v117: a tap fades the area on show out and the new one in (fadeSwap, 75-motion-helpers.js); a change made by another
    // module (anav:go) is made at once, since it may open a view right after.
    const areaRoot=a=>a==='calc'?q('contentLayout'):AREAS[a]?.root;
    function setArea(next,user){
      if(next===area||!areas.includes(next))return;
      if(user&&typeof fadeSwap==='function'){
        fadeSwap('area',()=>areaRoot(area),()=>changeArea(next,false),()=>areaRoot(next));
        return;
      }
      changeArea(next,true);
    }
    function changeArea(next,show){
      if(next===area||!areas.includes(next))return;
      const button=a=>soloBtn(a)||switcher.querySelector('[data-area-target="'+a+'"]'),from=button(area),to=button(next);
      const dir=Math.sign(to.getBoundingClientRect().left-from.getBoundingClientRect().left);
      // v111: the colour on screen (a colour chosen in the settings, 98-settings.js), else the area's own.
      let shown='';try{shown=getComputedStyle(app).getPropertyValue('--ambient').trim();}catch(e){}
      const prevColor=shown||(AREAS[area]?AREAS[area].color:CALC_COLOR);
      area=next;render();persist();
      playNavMotion(dir,prevColor);
      if(area==='calc'){
        // Charts rendered while hidden have no geometry; redo layout now that the calculators are visible again.
        applyViewportLayout();renderResults();if(show)enter(q('contentLayout'));
      }else if(show)enter(AREAS[area].root.querySelector(area==='home'?'.home-stage':area==='content'?'.content-stage':'.invest-stage'));
    }
    function setView(k,next,user){
      const a=AREAS[k];
      if(next===open[k]||!a.views.includes(next))return;
      const shownView=()=>a.root.querySelector('.invest-view:not([hidden])');
      if(user&&typeof fadeSwap==='function'&&!a.root.hidden){
        fadeSwap('view-'+k,shownView,()=>{if(open[k]!==next&&a.views.includes(next)){open[k]=next;render();persist();}},shownView);
        return;
      }
      open[k]=next;render();persist();
      enter(shownView());
    }
    // Arrow keys move between tabs (RTL: left is "next"), Home/End jump to the ends.
    function tabKeys(buttons,choose){
      return e=>{
        const i=buttons.indexOf(e.target.closest('[role="tab"]'));
        if(i<0)return;
        const step={ArrowLeft:1,ArrowRight:-1}[e.key];
        let n=null;
        if(step)n=(i+step+buttons.length)%buttons.length;
        else if(e.key==='Home')n=0;
        else if(e.key==='End')n=buttons.length-1;
        if(n===null)return;
        e.preventDefault();choose(buttons[n]);buttons[n].focus();
      };
    }
    switcher.addEventListener('click',e=>{const b=e.target.closest('[data-area-target]');if(b)setArea(b.dataset.areaTarget,true);});
    switcher.addEventListener('keydown',tabKeys(areaButtons,b=>setArea(b.dataset.areaTarget,true)));
    for(const k of Object.keys(AREAS))soloBtn(k)?.addEventListener('click',()=>setArea(k,true));
    for(const [k,a] of tabbed()){
      a.tabs.addEventListener('click',e=>{const b=e.target.closest(a.attr);if(b)setView(k,b.dataset[a.data],true);});
      a.tabs.addEventListener('keydown',tabKeys(a.buttons,b=>setView(k,b.dataset[a.data],true)));
    }
    // Another module opens a view of its own area (a month chosen in the months list).
    window.addEventListener('anav:open-view',e=>{const d=e.detail||{};if(AREAS[d.area])setView(d.area,d.view);});
    window.addEventListener('anav:go',e=>{const d=e.detail||{};setArea(d.area);if(AREAS[d.area]?.tabs&&d.view)setView(d.area,d.view);});
    // Ctrl+Z belongs to the open area: it must not undo hidden calculator edits while another area is open.
    // v078: in investments and budget it is sent to that area (anav:undo); inside a text field the browser's own undo stays.
    window.addEventListener('keydown',e=>{
      if(area==='calc'||!(e.ctrlKey||e.metaKey)||e.shiftKey||e.altKey||e.key.toLowerCase()!=='z')return;
      e.stopImmediatePropagation();
      if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
      e.preventDefault?.();if(typeof CustomEvent==='function')window.dispatchEvent(new CustomEvent('anav:undo',{detail:{area}}));
    },true);
    render();
  })();
  // One details card for every hover in the site: charts (.inv-tip-target with data-tip), field explanations (.field-help)
  // and every plain title attribute, so the browser's own black box never appears.
  // data-tip is HTML already escaped by the chart. [data-tip-mark] inside the target is what the card points at;
  // the hover area itself may be a much larger transparent column.
  const ChartTip=(()=>{
    const text=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    // Building blocks, so that every chart writes the same card.
    const card=(title,rows,hint)=>'<div class="inv-tip-title">'+title+'</div>'+
      '<dl>'+rows.filter(Boolean).map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>'+(hint?'<small>'+hint+'</small>':'');
    const attr=html=>' data-tip="'+text(html)+'"';
    // "title · name: value · name: value" (the calculators' one-line texts) as the same card.
    function cardOf(line){
      const head=[],rows=[],notes=[];
      for(const p of String(line).split(' · ').map(s=>s.trim()).filter(Boolean)){
        const m=/^(.{1,40}?):\s+(.+)$/.exec(p);
        if(m)rows.push([text(m[1]),'<bdi>'+text(m[2])+'</bdi>']);else (rows.length?notes:head).push(text(p));
      }
      return (head.length?'<div class="inv-tip-title">'+head.join(' · ')+'</div>':'')+
        (rows.length?'<dl>'+rows.map(([k,v])=>'<dt>'+k+'</dt><dd>'+v+'</dd>').join('')+'</dl>':'')+
        (notes.length?'<small>'+notes.join('<br>')+'</small>':'');
    }
    const tip=document.createElement('div');
    tip.className='inv-tip';tip.id='invTip';tip.setAttribute('role','tooltip');tip.hidden=true;
    document.body.appendChild(tip);
    let anchor=null,timer=null,kept=null;
    let pinned=null;   // v118: a field's "?" opened by a tap (below)
    const unpin=()=>{pinned?.classList.remove('is-open');pinned=null;};
    // A title is put aside while its card is open and returned afterwards, so it keeps serving screen readers.
    function giveBack(){if(kept){if(!kept.el.hasAttribute('title'))kept.el.setAttribute('title',kept.title);kept=null;}}
    function hide(){clearTimeout(timer);timer=null;anchor=null;giveBack();tip.hidden=true;tip.classList.remove('is-open');unpin();}
    function place(r){
      const w=tip.offsetWidth,h=tip.offsetHeight,pad=8,gap=11;
      const above=r.top-gap-h>=pad||r.top>innerHeight-r.bottom;
      const left=Math.min(Math.max(pad,r.left+r.width/2-w/2),Math.max(pad,innerWidth-w-pad));
      tip.style.left=Math.round(left)+'px';
      tip.style.top=Math.round(Math.min(Math.max(pad,above?r.top-gap-h:r.bottom+gap),Math.max(pad,innerHeight-h-pad)))+'px';
      tip.style.setProperty('--tip-x',Math.round(Math.min(Math.max(16,r.left+r.width/2-left),w-16))+'px');
      tip.dataset.side=above?'above':'below';
    }
    function open(html,rect,plain){
      const was=tip.hidden;
      tip.classList.toggle('is-plain',!!plain);
      tip.innerHTML=html;tip.hidden=false;place(rect);
      if(was){tip.classList.remove('is-open');void tip.offsetWidth;}
      tip.classList.add('is-open');
    }
    const boxOf=el=>(el.querySelector?.('[data-tip-mark]')||el).getBoundingClientRect();
    // Content of an element's card: chart details, a field explanation, or its title.
    function contentOf(el){
      if(el.matches('.inv-tip-target[data-tip]'))return {html:el.dataset.tip};
      if(el.matches('.field-help')){const p=el.querySelector('.help-pop');return p?{html:'<p>'+text(p.textContent.trim())+'</p>',plain:true}:null;}
      const t=(el.getAttribute('title')||'').trim();if(!t)return null;
      // A title that only repeats the visible text adds nothing, unless the text is cut.
      if(t===el.textContent.trim()&&el.scrollWidth<=el.clientWidth+1)return {silent:true,title:t};
      return {html:t.split('\n').map(x=>'<p>'+text(x)+'</p>').join(''),plain:true,title:t};
    }
    function show(el,now){
      if(anchor===el)return;
      const c=contentOf(el);hide();if(!c)return;
      anchor=el;
      const go=()=>{timer=null;if(anchor===el&&el.isConnected)open(c.html,boxOf(el),c.plain);};
      if(c.title!==undefined){kept={el,title:c.title};el.removeAttribute('title');}
      if(c.silent)return;
      if(c.title!==undefined&&!now)timer=setTimeout(go,280);else go();
    }
    // Text at a point (calculator line charts follow the pointer along the line).
    function showAt(rect,line){clearTimeout(timer);timer=null;anchor=null;giveBack();open(cardOf(line),rect,false);}
    const at=e=>e.target.closest?.('.inv-tip-target[data-tip],.field-help,[title]:not([title=""])');
    // v118 · On a touch screen a field's "?" opens its card with one tap and keeps it open; a tap anywhere else (or on the
    // same "?") closes it. Before, the card opened as the finger touched and closed as it lifted (pointerout).
    document.addEventListener('pointerover',e=>{
      const el=at(e);
      if(e.pointerType==='touch'&&(pinned||el?.matches('.field-help,.pos-head-state')))return;
      // Moving inside the element whose card is open: keep it, unless something inside it has its own.
      if(anchor&&anchor.contains(e.target)&&(!el||el.contains(anchor)))return;
      if(el&&!(e.pointerType==='touch'&&!el.matches('.inv-tip-target,.field-help')))show(el);else if(anchor)hide();
    });
    document.addEventListener('pointerout',e=>{if(anchor&&!pinned&&!e.relatedTarget)hide();});
    let lastPointer='mouse';
    document.addEventListener('pointerdown',e=>{lastPointer=e.pointerType||'mouse';},true);
    document.addEventListener('click',e=>{
      const btn=e.target.closest?.('.field-help,.pos-head-state[title]');   // v121: the state of the position explains itself too
      if(!btn||lastPointer==='mouse')return;
      if(pinned===btn){hide();return;}
      hide();show(btn,true);
      if(anchor===btn){pinned=btn;btn.classList.add('is-open');}
    });
    // A tap or click anywhere else closes the card; a tap on another "?" moves it there (the click above).
    document.addEventListener('pointerdown',e=>{if(anchor&&!e.target.closest?.(pinned?'.field-help,.pos-head-state':'.inv-tip-target,.field-help'))hide();});
    document.addEventListener('focusin',e=>{const el=at(e);if(el&&el===e.target&&el.matches(':focus-visible')&&!el.matches('input,select,textarea'))show(el,true);});
    document.addEventListener('focusout',e=>{if(anchor&&anchor===e.target)hide();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!tip.hidden)hide();});
    // A card pinned by a tap stays while the page settles; it follows its "?" if that moves.
    window.addEventListener('scroll',()=>{if(!anchor)return;if(pinned&&anchor.isConnected&&anchor.getClientRects().length)place(boxOf(anchor));else hide();},{capture:true,passive:true});
    window.addEventListener('resize',hide);
    window.addEventListener('blur',hide);
    return {hide,card,attr,showAt};
  })();

  // Investments workspace: the Excel workflow as screens. Every number on screen comes from PortfolioEngine.compute(),
  // so the log, holdings, cash, charts and the Excel export always agree.
  // Storage: anav.portfolio.v1 (user data), anav.market.v1 (prices typed by the user, later a price provider).
  // InvestAPI: a narrow read-only view for later modules (dashboards); set once the workspace is ready.
  let InvestAPI=null;
  // Formula cards for the investment figures; 98-formula-help.js calls it for keys that start with "inv:".
  let InvestFormula=null;
  (function(){
    const root=q('investApp');
    if(!root||typeof PortfolioEngine==='undefined')return;
    const E=PortfolioEngine;
    const PF_KEY='anav.portfolio.v1',MK_KEY='anav.market.v1',PREV_KEY='anav.portfolio.prev';
    const readJson=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(_){return null;}};
    // Reading window.localStorage itself can throw when the browser blocks storage.
    const browserStorage=(()=>{try{return localStorage;}catch(_){return {length:0,key:()=>null,getItem:()=>null,setItem(){throw Error('storage unavailable');}};}})();
    const store=PortfolioStore.create({storage:browserStorage,key:PF_KEY,normalize:E.normalize});
    let pf=store.load().state;
    // v078: undo history (UndoHistory) of the portfolio. Prices are not steps; only what the user changed.
    const undos=UndoHistory.create(40);undos.start(pf);
    let mk=normalizeMarket(readJson(MK_KEY));
    let calc=null;
    const ui={logMode:'trades',filter:'all',actFilter:'all',group:false,showLegs:false,shut:new Set(),search:'',sort:{key:'startDate',dir:-1},open:new Set(),range:'all',holdBy:'symbol',customDays:63,pattern:'',period:{link:true,key:'all',views:{}}};
    // Remember view choices (not data) between visits.
    const UI_KEY='anav.ui.v1',UI_KEEP=['logMode','filter','actFilter','group','showLegs','sort','range','holdBy','customDays','perfSource','pattern','period'];
    try{const s=JSON.parse(localStorage.getItem(UI_KEY)||'null');if(s)for(const k of UI_KEEP)if(s[k]!==undefined)ui[k]=s[k];}catch(_){}
    // Choices saved by older versions: "by stock" and "by parts" were separate lists.
    if(ui.logMode==='symbols'){ui.logMode='trades';ui.group=true;}else if(ui.logMode==='legs'){ui.logMode='trades';ui.showLegs=true;}
    if(!ui.period||typeof ui.period!=='object')ui.period={link:true,key:'all',views:{}};if(!ui.period.views||typeof ui.period.views!=='object')ui.period.views={};
    const saveUi=()=>{try{localStorage.setItem(UI_KEY,JSON.stringify(Object.fromEntries(UI_KEEP.map(k=>[k,ui[k]]))));}catch(_){}};
    function normalizeMarket(raw){
      const m={quotes:{},fx:{},status:{}};
      const meta=v=>({asOf:String(v.asOf||''),source:String(v.source||'manual'),...(v.fetchedAt?{fetchedAt:String(v.fetchedAt)}:{}),...(Number.isFinite(v.previousClose)?{previousClose:v.previousClose}:{})});
      for(const [s,v] of Object.entries(raw?.quotes||{}))if(Number.isFinite(v?.price)&&v.price>0)m.quotes[E.cleanSymbol(s)]={price:v.price,...meta(v)};
      if(Number.isFinite(raw?.fx?.USDILS?.rate)&&raw.fx.USDILS.rate>0)m.fx.USDILS={rate:raw.fx.USDILS.rate,...meta(raw.fx.USDILS)};
      for(const [s,v] of Object.entries(raw?.status||{}))if(v&&typeof v==='object')m.status[s]={error:String(v.error||''),at:String(v.at||'')};
      if(raw?.lastRefresh)m.lastRefresh=String(raw.lastRefresh);
      if(raw?.stockProvider&&typeof raw.stockProvider==='object')m.stockProvider={available:!!raw.stockProvider.available,provider:raw.stockProvider.provider||null};
      return m;
    }
    function persist(){
      const r=store.save(pf);
      if(r.ok)pf=r.state; // may include records another tab saved meanwhile
      undos.saved(pf);
      let marketOk=true;
      try{localStorage.setItem(MK_KEY,JSON.stringify(mk));}catch(_){marketOk=false;}
      if(!r.ok||!marketOk)saveFailed(r.reason);
      return r.ok&&marketOk;
    }
    // Shown after the caller's own message, so "saved" never hides a save that failed.
    function saveFailed(reason){
      setTimeout(()=>toast(reason==='blocked'?'לא נשמר: יש נתונים פגומים שאין מקום להעתיק. צריך להוריד אותם קודם.':'השמירה בדפדפן נכשלה. כדאי להוריד גיבוי.'),0);
    }
    const NOTICE_KEY='anav.portfolio.damaged-seen';
    function storeNotice(){
      const keys=store.copies(),blocked=store.isBlocked();
      if(!blocked&&(!keys.length||keys[keys.length-1]===store.read(NOTICE_KEY)))return '';
      return '<div class="inv-alert inv-store-notice" role="alert">'+(blocked
        ?'נתוני התיק השמורים פגומים, ואין בדפדפן מקום לשמור להם עותק. שום דבר לא יישמר עד שהם יורדו לקובץ.'
        :'חלק מנתוני התיק השמורים לא נקראו. העותק המקורי נשמר בדפדפן ולא נמחק. אפשר להוריד אותו, או לשחזר מגיבוי.')+
        ' <button type="button" class="invest-btn" data-act="damaged-download">הורדת הנתונים המקוריים</button>'+
        (blocked?'':' <button type="button" class="invest-btn" data-act="damaged-seen">הבנתי</button>')+'</div>';
    }
    function placeNotice(){
      const n=storeNotice();
      root.querySelectorAll('.inv-store-notice').forEach(x=>x.remove());
      if(n)root.querySelectorAll('.invest-view .invest-body').forEach(b=>b.insertAdjacentHTML('beforebegin',n)); // outside the body, which each view redraws
    }

    // ---------- formatting ----------
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NF={USD:new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}),ILS:new Intl.NumberFormat('en-US',{style:'currency',currency:'ILS'})};
    const DASH='<span class="inv-na" title="אין נתון">—</span>';
    const tone=v=>v>0?' inv-pos':v<0?' inv-neg':'';
    function money(c,cur,opt){
      if(c===null||c===undefined||!Number.isFinite(c))return DASH;
      const signed=opt?.signed,txt=NF[cur].format(Math.abs(c)/100);
      const sign=c<0?'−':signed&&c>0?'+':'';
      return '<bdi class="inv-num'+(signed?tone(c):'')+'">'+sign+txt+'</bdi>';
    }
    const viewIls=(c,signed=false)=>c===null||!Number.isFinite(c)?DASH:'<bdi class="inv-num'+(signed?tone(c):'')+'">'+(signed&&c>0?'+':'')+CurrencyView.money(c/100,2)+'</bdi><small class="currency-alt">'+CurrencyView.other(c/100)+'</small>';
    const viewHolding=(c,cur,signed=false)=>{
      const fx=CurrencyView.rate();
      if(c===null||!Number.isFinite(c)||!fx)return money(c,cur,{signed});
      return viewIls(cur==='USD'?c*fx:c,signed);
    };
    const compact=(c,cur)=>{const usd=cur==='USD'||CurrencyView.mode()==='USD'&&CurrencyView.rate(),v=Math.abs(cur==='ILS'&&usd?c/CurrencyView.rate():c)/100,s=(c<0?'−':'')+(usd?'$':'₪');return s+(v>=1e6?(v/1e6).toFixed(2).replace(/.?0+$/,'')+'M':v>=1e5?Math.round(v/1e3)+'K':v>=1e3?(v/1e3).toFixed(1).replace(/.0$/,'')+'K':Math.round(v));};
    const num=(v,d=8)=>v===null||v===undefined?DASH:'<bdi class="inv-num">'+Number(v).toLocaleString('en-US',{maximumFractionDigits:d})+'</bdi>';
    const pct=(v,opt)=>v===null||v===undefined||!Number.isFinite(v)?DASH:'<bdi class="inv-num'+(opt?.signed?tone(v):'')+'">'+(v<0?'−':opt?.signed&&v>0?'+':'')+Math.abs(v).toFixed(opt?.d??2)+'%</bdi>';
    const date=d=>d?'<bdi class="inv-num">'+d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(2,4)+'</bdi>':DASH;
    const sym=s=>'<bdi class="inv-sym" dir="ltr">'+esc(s)+'</bdi>';
    const TYPE_LABEL={buy:'קנייה',sell:'מכירה',deposit:'הפקדה',withdrawal:'משיכה',fx:'המרת מט״ח',dividend:'דיבידנד',fee:'עמלה'};
    const CUR_LABEL={USD:'$',ILS:'₪'};
    const parseNum=v=>{const s=String(v??'').replace(/[,\s₪$]/g,'');if(s==='')return undefined;const n=Number(s);return Number.isFinite(n)?n:NaN;};
    const help=key=>key?'<button type="button" class="formula-help inv-help" data-formula="inv:'+key+'" aria-label="איך זה מחושב" aria-expanded="false">?</button>':'';
    const kpi=(label,value,note,cls,fx)=>'<div class="invest-kpi'+(cls?' '+cls:'')+'"><span>'+label+help(fx)+'</span><strong>'+value+'</strong><small>'+(note||'&nbsp;')+'</small></div>';
    const empty=(icon,title,text,action)=>'<div class="invest-empty">'+icon+'<strong>'+title+'</strong><p>'+text+'</p>'+(action||'')+'</div>';
    const ICON={
      log:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><rect x="9" y="7" width="30" height="34" rx="5"/><path d="M16 17h16M16 24h16M16 31h9"/></svg>',
      pie:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="15"/><path d="M24 9v15l11 10"/></svg>',
      line:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 38h32"/><path d="M11 31l8-9 7 5 11-14"/></svg>',
      cash:'<svg class="invest-empty-icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 18h22l-6-6M34 30H12l6 6"/></svg>'
    };
    const PALETTE=['#2f6461','#c08a3e','#5b6fa8','#9a5b7a','#6b8f4e','#b4654a','#4f8a9a','#7d6b9e','#a08f4a','#5f7f6a'];

    // ---------- rendering ----------
    const refreshHooks=[];
    // ---------- reference period: one for all the tabs, or one per tab ----------
    const VIEWS=['log','holdings','performance','cash','analysis','boards'];
    const periodOf=view=>PeriodFilter.parse(ui.period.link?ui.period.key:ui.period.views[view]||'all',E.todayIso());
    let pastCache={};
    // The ledger as it stood at the end of a past period, at that day's closing prices. A period that includes today is simply "now".
    function asOf(p){
      if(p.current)return calc;
      return pastCache[p.to]||(pastCache[p.to]=E.compute(PeriodFilter.upTo(pf,p.to),PeriodFilter.marketAt(pf,hist,p.to,E),{today:p.to}));
    }
    let L=null; // what the log shows: the trades, legs, actions and figures of its period
    let periodEdit='';
    function renderPeriods(){
      const today=E.todayIso(),ys=PeriodFilter.years(pf,today);
      for(const view of VIEWS){
        const head=q('investView-'+view)?.querySelector('.invest-head');if(!head)continue;
        let box=head.querySelector('.inv-period');
        if(!box){box=document.createElement('div');box.className='inv-period';head.appendChild(box);}
        if(!pf.transactions.length&&!pf.snapshots.length){box.innerHTML='';continue;}
        const p=periodOf(view),editing=periodEdit===view||p.custom;
        const btn=(key,label,hint)=>'<button type="button" class="inv-chip" data-act="period" data-view="'+view+'" data-val="'+key+'" aria-pressed="'+(p.key===key)+'"'+(hint?' title="'+hint+'"':'')+'>'+label+'</button>';
        const rs=PeriodFilter.ranges(ys);
        const old=ys.length>5?'<select class="inv-period-more" data-act="period-year" data-view="'+view+'" aria-label="שנה קודמת"><option value="">שנים קודמות</option>'+ys.slice(5).map(y=>'<option value="y'+y+'"'+(p.key==='y'+y?' selected':'')+'>'+y+'</option>').join('')+'</select>':'';
        box.innerHTML='<span class="inv-period-label" id="invPeriod-'+view+'">תקופה</span><div class="inv-chips" role="group" aria-labelledby="invPeriod-'+view+'">'+
          btn('all','הכול')+['r30','r91','r365'].map(k=>btn(k,PeriodFilter.REL[k],'עד היום')).join('')+ys.slice(0,5).map(y=>btn('y'+y,y)).join('')+rs.map(k=>btn(k,'<bdi dir="ltr">'+PeriodFilter.parse(k,today).label+'</bdi>',k.slice(1,5)+' עד '+k.slice(6))).join('')+
          '<button type="button" class="inv-chip" data-act="period-edit" data-view="'+view+'" aria-pressed="'+!!p.custom+'" aria-expanded="'+editing+'">תאריכים</button></div>'+old+
          (editing?'<form class="inv-period-dates" data-form="period" data-view="'+view+'"><label><span>מ־</span><input type="date" name="from" required max="'+today+'" value="'+(p.all?'':p.from)+'"></label><label><span>עד</span><input type="date" name="to" required value="'+(p.all?today:p.to>today?today:p.to)+'"></label><button type="submit" class="invest-btn">הצגה</button></form>':'')+
          '<label class="inv-period-link" title="'+(ui.period.link?'הבחירה חלה על כל לשוניות ההשקעות':'הבחירה חלה רק על הלשונית הזו')+'"><input type="checkbox" data-act="period-link" data-view="'+view+'"'+(ui.period.link?' checked':'')+'><i aria-hidden="true"></i><span>לכל הלשוניות</span></label>';
      }
    }
    function setPeriod(view,key){
      if(ui.period.link)ui.period.key=key;else ui.period.views[view]=key;
      periodEdit='';saveUi();refresh();
    }
    function setPeriodLink(view,on){
      const key=periodOf(view).key;
      if(on)ui.period={link:true,key,views:{}};
      else ui.period={link:false,key,views:Object.fromEntries(VIEWS.map(v=>[v,key]))};
      saveUi();refresh();
    }
    function refresh(){
      calc=E.compute(pf,mk);pastCache={};
      renderPeriods();
      renderLog();renderHoldings();renderPerformance();renderCash();renderAnalysis();
      for(const f of refreshHooks)try{f();}catch(e){console.error(e);}
      placeNotice();
      const list=q('invSymbols');if(list)list.innerHTML=Object.keys(pf.instruments).sort().map(s=>'<option value="'+esc(s)+'">').join('');
    }
    window.addEventListener('anav:currency-display',refresh);
    // Two currencies in one card: the first at full size, the second smaller beside it (no separator that could hang at a line end).
    function curStack(map,signed=true){return ['USD','ILS'].filter(c=>map[c]).map(c=>money(map[c],c,{signed})).join('')||money(0,'USD');}
    function curTotals(map,signed=true){return ['USD','ILS'].filter(c=>map[c]).map(c=>money(map[c],c,{signed})).join(' · ')||money(0,'USD');}

    function renderLog(){
      const box=q('investBody-log'),p=periodOf('log');
      L=PeriodFilter.slice(calc,pf,p,E);const s=L.summary;
      if(!pf.transactions.length){box.innerHTML=empty(ICON.log,'עדיין אין פעולות','כל קנייה ומכירה שתרשום כאן הופכת אוטומטית לעסקה, לאחזקה ולתנועת מזומן. אין צורך בנוסחאות.','<div class="inv-quick"><button type="button" class="invest-btn invest-primary" data-act="add" data-type="buy">+ רישום קנייה ראשונה</button><button type="button" class="invest-btn" data-act="import">ייבוא מהאקסל שלי</button></div>');return;}
      const u=s.byCurrency.USD,i=s.byCurrency.ILS;
      const net={USD:u.net,ILS:i.net},fees={USD:u.fees,ILS:i.fees};
      let h='<div class="invest-kpis">'+
        kpi('רווח נטו בעסקאות סגורות',curStack(net),'אחרי כל העמלות','','net')+
        kpi('אחוז הצלחה',pct(s.winRate,{d:0}),s.closed?(u.wins+i.wins)+' מתוך '+s.closed+' עסקאות סגורות ברווח':'אין עדיין עסקאות סגורות','','winRate')+
        kpi('הצלחה לפי חלקים',pct(s.legWinRate,{d:0}),s.legs?s.legWins+' מתוך '+s.legs+' מכירות ברווח':'אין עדיין מכירות','','legWinRate')+
        kpi('עמלות ששולמו',curStack(fees,false),s.trades+' עסקאות · '+s.symbols+' ניירות','','fees')+
        kpi('ממוצע ימי החזקה',s.avgDaysClosed===null?DASH:'<bdi class="inv-num">'+s.avgDaysClosed.toFixed(1)+'</bdi>',s.open?s.open+' עסקאות פתוחות לא נכללות':'עסקאות סגורות','','avgDays')+
        '</div>';
      h+=tradeBars();
      // Two lists only: trades (how each investment ended) and actions (what was actually recorded).
      // Grouping by stock and showing each trade's parts are switches on the same trades table, not separate lists.
      h+='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="מה להציג">'+chip('logMode','trades','עסקאות')+chip('logMode','actions','פעולות')+'</div>'+
        (ui.logMode==='trades'
          ?'<div class="inv-chips inv-chips-soft" role="group" aria-label="סינון עסקאות">'+[['all','הכול'],['open','פתוחות'],['closed','סגורות'],['win','ברווח'],['loss','בהפסד'],['multi','בכמה חלקים']].map(([k,l])=>chip('filter',k,l)).join('')+'</div>'+
            toggle('group','קיבוץ לפי מניה','עסקאות באותה מניה מוצגות יחד, תחת שורת סיכום אחת')+toggle('showLegs','פירוט חלקים','כל מכירה בתוך העסקה (סווינג) מוצגת בשורה משלה, עם התוצאה שלה')
          :'<div class="inv-chips inv-chips-soft" role="group" aria-label="סינון פעולות">'+[['all','הכול'],['buy','קניות'],['sell','מכירות'],['money','תנועות כסף']].map(([k,l])=>chip('actFilter',k,l)).join('')+'</div>')+
        '<input type="search" class="inv-search" id="invSearch" placeholder="חיפוש סימול או הערה" value="'+esc(ui.search)+'" aria-label="חיפוש"></div>';
      h+=ui.logMode==='trades'?tradesTable():actionsTable(L.transactions.filter(t=>ui.actFilter==='all'||(ui.actFilter==='money'?t.type!=='buy'&&t.type!=='sell':t.type===ui.actFilter)));
      if(calc.issues.length)h='<div class="inv-alert" role="alert">'+calc.issues.map(x=>esc(x.message)).join('<br>')+' · הפעולה לא נכללה בחישוב. כדאי לתקן אותה.</div>'+h;
      box.innerHTML=h;
    }
    function chip(key,val,label){return '<button type="button" class="inv-chip" data-act="ui" data-key="'+key+'" data-val="'+val+'" aria-pressed="'+(ui[key]===val)+'">'+label+'</button>';}
    function toggle(key,label,hint){return '<label class="inv-period-link inv-switch" title="'+hint+'"><input type="checkbox" data-act="switch" data-key="'+key+'"'+(ui[key]?' checked':'')+'><i aria-hidden="true"></i><span>'+label+'</span></label>';}
    function matches(text){const s=ui.search.trim().toLowerCase();return !s||text.toLowerCase().includes(s);}
    function tradesTable(){
      const byId=Object.fromEntries(pf.transactions.map(t=>[t.id,t])),legIn=new Set(L.legs.map(l=>l.tradeId));
      // With parts shown, a trade that sold part of its holding in the period is listed even if it closed in another one.
      const base=ui.showLegs?calc.trades.filter(t=>L.trades.includes(t)||legIn.has(t.id)):L.trades;
      let rows=base.filter(t=>{
        if(ui.filter==='open'&&t.status!=='open')return false;
        if(ui.filter==='closed'&&t.status!=='closed')return false;
        if(ui.filter==='win'&&!(t.net>0))return false;
        if(ui.filter==='loss'&&!(t.net<0))return false;
        if(ui.filter==='multi'&&t.legs.length<2)return false;
        return matches(t.symbol+' '+t.txIds.map(id=>byId[id]?.note||'').join(' '));
      });
      const {key,dir}=ui.sort;
      rows=rows.slice().sort((a,b)=>{const x=a[key],y=b[key];if(x===y)return 0;if(x===null||x===undefined)return 1;if(y===null||y===undefined)return -1;return (x<y?-1:1)*dir;});
      if(!rows.length)return '<p class="inv-none">'+(base.length?'אין עסקאות שמתאימות לסינון.':'אין עסקאות בתקופה הזו.')+'</p>';
      const th=(k,l)=>'<th scope="col"><button type="button" data-act="sort" data-key="'+k+'" aria-sort="'+(key===k?(dir>0?'ascending':'descending'):'none')+'">'+l+(key===k?'<i class="inv-tri'+(dir>0?' is-up':'')+'" aria-hidden="true"></i>':'')+'</button></th>';
      let h='<div class="inv-table-wrap"><table class="inv-table inv-trades-table"><thead><tr>'+th('symbol','נייר')+th('status','מצב')+th('startDate','פתיחה')+th('endDate','סגירה')+th('days','ימים')+
        th('buyCost','השקעה')+th('sellProceeds','תמורה')+th('fees','עמלות')+th('net','נטו')+th('returnPct','תשואה')+th('legWins','חלקים')+'<th scope="col"><span class="inv-sr">פעולות</span></th></tr></thead><tbody>';
      if(ui.group){
        // A stock keeps the place of its first trade in the chosen order; one with a single trade needs no summary row.
        const bySym=new Map();for(const t of rows)bySym.has(t.symbol)?bySym.get(t.symbol).push(t):bySym.set(t.symbol,[t]);
        for(const [symbol,list] of bySym){
          if(list.length<2){h+=tradeRow(list[0],byId,false);continue;}
          const shut=ui.shut.has(symbol);h+=groupRow(symbol,list,shut);
          if(!shut)for(const t of list)h+=tradeRow(t,byId,true);
        }
      }else for(const t of rows)h+=tradeRow(t,byId,false);
      h+='</tbody></table></div>';
      if(ui.showLegs){const tot={};for(const l of L.legs)tot[l.currency]=(tot[l.currency]||0)+l.gain;
        h+='<p class="inv-foot">תוצאה של חלק = תמורת המכירה פחות העלות הממוצעת של מה שנמכר. '+L.legs.length+' מכירות'+(periodOf('log').all?'':' בתקופה')+', סך הכול '+curTotals(tot)+'.</p>';}
      return h;
    }
    function tradeRow(t,byId,inGroup){
      const isOpen=ui.open.has(t.id);
      let h='<tr class="inv-trade'+(isOpen?' is-open':'')+(inGroup?' is-grouped':'')+'" data-act="toggle" data-id="'+t.id+'" tabindex="0" aria-expanded="'+isOpen+'"><td><span class="inv-caret" aria-hidden="true"></span>'+sym(t.symbol)+' <small class="inv-tag">'+E.MARKETS[t.market].label+'</small>'+
        (t.symbolTrades>1?' <small class="inv-tag">עסקה '+t.symbolTrade+' מתוך '+t.symbolTrades+'</small>':'')+'</td>'+
        '<td><span class="inv-status inv-'+t.status+'">'+(t.status==='open'?'פתוחה':'סגורה')+'</span></td><td>'+date(t.startDate)+'</td><td>'+date(t.endDate)+'</td>'+
        '<td>'+num(t.days)+(t.status==='open'?' <small class="inv-muted">עד היום</small>':'')+'</td><td>'+money(t.buyCost,t.currency)+'</td><td>'+money(t.sells?t.sellProceeds:null,t.currency)+'</td>'+
        '<td>'+money(t.fees,t.currency)+'</td><td>'+(t.status==='closed'?money(t.net,t.currency,{signed:true}):'<small class="inv-muted" title="רווח ממומש עד עכשיו לפי עלות ממוצעת">ממומש '+money(t.realized,t.currency,{signed:true})+'</small>')+'</td><td>'+pct(t.returnPct,{signed:true})+'</td>'+
        '<td>'+legBadge(t)+'</td><td class="inv-row-tools">'+(t.status==='open'?'<button type="button" class="inv-close-btn" data-act="close-pos" data-symbol="'+esc(t.symbol)+'" title="מכירה של כל הכמות או חלק ממנה">סגירה</button>':'')+'</td></tr>';
      // A single sale that closes the trade is the trade itself; it needs no line of its own.
      if(ui.showLegs&&(t.legs.length>1||t.status==='open'))h+=t.legs.map(l=>legLine(l,t)).join('');
      if(isOpen)h+='<tr class="inv-sub"><td colspan="12"><div class="inv-sub-tools"><button type="button" class="invest-btn inv-sub-btn" data-act="analyze" data-id="'+t.id+'">ניתוח העסקה ותוכנית המסחר</button>'+
        (t.status==='open'?'<button type="button" class="invest-btn inv-sub-btn" data-act="close-pos" data-symbol="'+esc(t.symbol)+'">סגירת הפוזיציה</button>':'')+'</div>'+
        (t.legs.length>1&&!ui.showLegs?legsList(t):'')+actionsTable(t.txIds.map(id=>byId[id]).filter(Boolean),true)+'</td></tr>';
      return h;
    }
    // One part (sale) of a trade, in the columns of the trades table.
    function legLine(l,t){
      const out=!PeriodFilter.has(periodOf('log'),l.endDate);
      return '<tr class="inv-leg-line'+(out?' is-out':'')+'"'+(out?' title="מכירה מחוץ לתקופה שנבחרה"':'')+'><td><span class="inv-leg-mark" aria-hidden="true"></span>חלק '+l.n+' <small class="inv-muted">'+num(l.qty)+' יח׳</small></td>'+
        '<td><span class="inv-result '+(l.gain>0?'is-win':l.gain<0?'is-loss':'is-flat')+'">'+(l.gain>0?'רווח':l.gain<0?'הפסד':'מאוזן')+'</span></td><td>'+date(l.startDate)+'</td><td>'+date(l.endDate)+'</td><td>'+num(l.days)+'</td>'+
        '<td>'+money(l.cost,l.currency)+'</td><td>'+money(l.proceeds,l.currency)+'</td><td>'+money(l.fee,l.currency)+'</td><td>'+money(l.gain,l.currency,{signed:true})+'</td><td>'+pct(l.returnPct,{signed:true})+'</td>'+
        '<td>'+(l.closesTrade?'<small class="inv-muted">סוגר את העסקה</small>':'')+'</td><td></td></tr>';
    }
    // All listed trades in one stock, summed in the same columns.
    function groupRow(symbol,list,shut){
      const cur=list[0].currency,closed=list.filter(t=>t.status==='closed'),open=list.length-closed.length,sum=k=>closed.reduce((a,t)=>a+t[k],0);
      const net=sum('net'),cost=sum('buyCost'),wins=closed.filter(t=>t.net>0).length,first=list.reduce((a,t)=>t.startDate<a?t.startDate:a,list[0].startDate);
      const last=open?null:closed.reduce((a,t)=>t.endDate>a?t.endDate:a,'');
      return '<tr class="inv-trade inv-group'+(shut?'':' is-open')+'" data-act="group-toggle" data-symbol="'+esc(symbol)+'" tabindex="0" aria-expanded="'+!shut+'"><td><span class="inv-caret" aria-hidden="true"></span>'+sym(symbol)+' <small class="inv-tag">'+list.length+' עסקאות</small></td>'+
        '<td>'+(open?'<span class="inv-status inv-open">'+(open===1?'אחת פתוחה':open+' פתוחות')+'</span>':'<span class="inv-status inv-closed">סגורות</span>')+'</td><td>'+date(first)+'</td><td>'+date(last)+'</td><td></td>'+
        '<td>'+money(closed.length?cost:null,cur)+'</td><td>'+money(closed.length?sum('sellProceeds'):null,cur)+'</td><td>'+money(list.reduce((a,t)=>a+t.fees,0),cur)+'</td><td>'+(closed.length?money(net,cur,{signed:true}):DASH)+'</td><td>'+pct(cost?net/cost*100:null,{signed:true})+'</td>'+
        '<td><small class="inv-muted">'+(closed.length?wins+' מתוך '+closed.length+' ברווח':'')+'</small></td><td></td></tr>';
    }
    // A trade with partial exits (swings) is one trade and also several legs: one per sale, each with its own result.
    function legBadge(t){
      if(!t.legs.length)return '<small class="inv-muted">אין מכירות</small>';
      const flat=t.legs.length-t.legWins-t.legLosses;
      return '<span class="inv-legs" title="'+t.legs.length+' מכירות: '+t.legWins+' ברווח, '+t.legLosses+' בהפסד'+(flat?', '+flat+' באפס':'')+'">'+
        '<b>'+t.legs.length+'</b>'+t.legs.map(l=>'<i class="inv-leg-dot '+(l.gain>0?'is-win':l.gain<0?'is-loss':'is-flat')+'"></i>').join('')+'</span>';
    }
    function legRow(l){
      return '<tr><td><small class="inv-muted">חלק '+l.n+'</small></td><td>'+date(l.startDate)+'</td><td>'+date(l.endDate)+'</td><td>'+num(l.days)+'</td>'+
        '<td>'+num(l.qty)+'</td><td>'+money(l.avgCost===null?null:E.cents(l.avgCost),l.currency)+'</td><td>'+money(E.cents(l.price),l.currency)+'</td>'+
        '<td>'+money(l.gain,l.currency,{signed:true})+'</td><td>'+pct(l.returnPct,{signed:true})+'</td>'+
        '<td><span class="inv-result '+(l.gain>0?'is-win':l.gain<0?'is-loss':'is-flat')+'">'+(l.gain>0?'הצלחה':l.gain<0?'הפסד':'מאוזן')+'</span>'+(l.closesTrade?' <small class="inv-muted">סוגר את העסקה</small>':'')+'</td></tr>';
    }
    const LEG_HEAD='<thead><tr><th>חלק</th><th>מתחילת הסווינג</th><th>מכירה</th><th>ימים</th><th>כמות שנמכרה</th><th>עלות ממוצעת</th><th>מחיר מכירה</th><th>רווח / הפסד</th><th>תשואה</th><th>תוצאה</th></tr></thead>';
    function legsList(t){
      const sum=t.legs.reduce((s,l)=>s+l.gain,0);
      return '<div class="inv-legs-box"><div class="inv-legs-head"><b>חלקי העסקה</b><span>'+t.legs.length+' מכירות · '+t.legWins+' ברווח · '+t.legLosses+' בהפסד · ממומש '+money(sum,t.currency,{signed:true})+'</span>'+help('legs')+'</div>'+
        '<div class="inv-table-wrap"><table class="inv-table inv-legs-table">'+LEG_HEAD+'<tbody>'+t.legs.map(legRow).join('')+'</tbody></table></div></div>';
    }
    // v146: the actions of a row are icons in the bold look, with the word in their tip; the calm look keeps the words.
    const ICON_EDIT='<path d="M11 2.5l2.5 2.5L6 12.5H3.5V10z"/>',ICON_DUP='<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 3.5V3A1 1 0 009.5 2h-6A1 1 0 002.5 3v6.5a1 1 0 001 1H4"/>',ICON_DEL='<path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.7 9h5.6l.7-9"/>';
    const rowTool=(act,id,label,tip,icon)=>'<button type="button" data-act="'+act+'" data-id="'+id+'" aria-label="'+label+'" title="'+(tip||label)+'"><svg class="inv-act-ico" viewBox="0 0 16 16" aria-hidden="true">'+icon+'</svg><span class="inv-act-txt">'+label+'</span></button>';
    function actionsTable(list,nested){
      const rows=E.ordered(list).reverse().filter(t=>nested||matches((t.symbol||'')+' '+t.note+' '+TYPE_LABEL[t.type]));
      if(!rows.length)return '<p class="inv-none">אין פעולות שמתאימות לחיפוש או לתקופה.</p>';
      // v146: deposits, withdrawals and conversions alone (the cash tab) have no paper, quantity, price, fee or realized gain:
      // those columns are left out; a conversion keeps the price column for its rate.
      const anyTrade=rows.some(t=>t.type==='buy'||t.type==='sell'),anyFx=rows.some(t=>t.type==='fx');
      const col=(on,cell)=>on?cell:'';
      let h='<div class="inv-table-wrap"><table class="inv-table inv-actions'+(anyTrade?'':' is-cash-only')+'"><thead><tr><th>תאריך</th><th>פעולה</th>'+col(!nested&&anyTrade,'<th>נייר</th>')+col(anyTrade,'<th>כמות</th>')+col(anyTrade||anyFx,'<th>'+(anyTrade?'מחיר':'שער')+'</th>')+col(anyTrade,'<th>עמלה</th>')+'<th>השפעה על המזומן</th>'+col(anyTrade,'<th>רווח ממומש</th>')+'<th>הערה</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>';
      for(const t of rows){
        const info=calc.txInfo[t.id]||{},trade=t.type==='buy'||t.type==='sell',cur=trade?E.instrumentOf(pf,t.symbol).currency:null;
        const flows=(info.cash||[]).map(([c,v])=>money(v,c,{signed:true})).join(' ');
        h+='<tr'+(info.ignored?' class="inv-bad" title="לא נכלל בחישוב"':'')+'><td>'+date(t.date)+'</td><td><span class="inv-type inv-type-'+t.type+'">'+TYPE_LABEL[t.type]+'</span></td>'+col(!nested&&anyTrade,'<td>'+(t.symbol?sym(t.symbol):DASH)+'</td>')+
          col(anyTrade,'<td>'+(trade?num(t.qty):DASH)+'</td>')+col(anyTrade||anyFx,'<td>'+(trade?money(E.cents(t.price),cur):t.type==='fx'?(anyTrade?'<small>שער</small> ':'')+num(t.rate,4):DASH)+'</td>')+col(anyTrade,'<td>'+(trade?money(E.cents(t.fee),cur):DASH)+'</td>')+
          '<td>'+(flows||DASH)+'</td>'+col(anyTrade,'<td>'+(info.realized!==undefined?money(info.realized,cur,{signed:true})+(info.realizedIls!==undefined?'<small class="inv-muted"> · ₪ '+money(info.realizedIls,'ILS',{signed:true})+(info.fxEffect?' (מזה דולר '+money(info.fxEffect,'ILS',{signed:true})+')':'')+'</small>':''):DASH)+'</td>')+
          '<td class="inv-note">'+esc(t.note)+'</td><td class="inv-row-tools">'+rowTool('edit',t.id,'עריכה','',ICON_EDIT)+rowTool('dup',t.id,'שכפול','פעולה חדשה עם אותם פרטים, בתאריך היום',ICON_DUP)+rowTool('delete',t.id,'מחיקה','',ICON_DEL)+'</td></tr>';
      }
      return h+'</tbody></table></div>';
    }
    // Net result of each closed trade as a bar, oldest to newest (the Excel "שינוי נטו" column at a glance).
    function tradeBars(){
      const closed=L.trades.filter(t=>t.status==='closed'&&t.currency==='USD').sort((a,b)=>a.endDate<b.endDate?-1:1);
      if(closed.length<2)return '';
      const W=Math.max(320,(q('investBody-log').clientWidth||800)-2),H=120,pad=6,max=Math.max(...closed.map(t=>Math.abs(t.net)))||1;
      const bw=Math.min(28,(W-pad*2)/closed.length*0.7),gap=(W-pad*2)/closed.length,mid=H/2;
      // The bar keeps its true size; an invisible column over the full height of the chart frame is what reacts to the pointer.
      const bars=closed.map((t,i)=>{const hgt=Math.max(1.5,Math.abs(t.net)/max*(mid-10));const x=pad+gap*(i+.5)-bw/2;
        const tip=ChartTip.card(sym(t.symbol)+'<span class="inv-result '+(t.net>0?'is-win':t.net<0?'is-loss':'')+'">'+(t.net>0?'רווח':t.net<0?'הפסד':'ללא שינוי')+'</span>',[
          ['נטו',money(t.net,'USD',{signed:true})],['תשואה',pct(t.returnPct,{signed:true})],['פתיחה',date(t.startDate)],['סגירה',date(t.endDate)],['ימי החזקה',num(t.days)]],'לחיצה מציגה את העסקה בלוג');
        return '<g class="inv-bar-hit inv-tip-target" role="button" tabindex="'+(i?-1:0)+'" aria-label="'+esc(t.symbol)+' '+NF.USD.format(t.net/100)+', הצגה בלוג" data-act="reveal" data-id="'+t.id+'"'+ChartTip.attr(tip)+'>'+
          '<rect class="inv-hit" x="'+(i?pad+gap*i:-40).toFixed(2)+'" y="-80" width="'+(gap+(i?0:pad+40)+(i===closed.length-1?pad+40:0)).toFixed(2)+'" height="'+(H+120)+'"/>'+
          '<rect data-tip-mark x="'+x.toFixed(1)+'" y="'+(t.net>=0?mid-hgt:mid).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+hgt.toFixed(1)+'" rx="2" class="'+(t.net>=0?'inv-bar-pos':'inv-bar-neg')+'"/></g>';}).join('');
      return '<figure class="inv-chart inv-bars"><figcaption>רווח נטו לכל עסקה סגורה ($), מהישנה (משמאל) לחדשה</figcaption><svg viewBox="0 0 '+W+' '+H+'" role="group" aria-label="רווח נטו לפי עסקה" dir="ltr"><line x1="0" x2="'+W+'" y1="'+mid+'" y2="'+mid+'" class="inv-axis"/>'+bars+'</svg></figure>';
    }

    function renderHoldings(){
      const box=q('investBody-holdings'),per=periodOf('holdings'),past=!per.current,c=asOf(per);
      const market=past?PeriodFilter.marketAt(pf,hist,per.to,E):mk,rate=market.fx.USDILS;
      const unreal={USD:0,ILS:0};let unrealKnown=true;
      for(const h of c.holdings){if(h.unrealized===null)unrealKnown=false;else unreal[h.currency]+=h.unrealized;}
      let h='<div class="invest-kpis">'+
        kpi(past?'שווי תיק בסוף התקופה':'שווי תיק',viewIls(c.totalIls),c.totalIls===null?(c.missingPrices.length?'חסר מחיר: '+c.missingPrices.map(esc).join(', '):'חסר שער דולר'):past?'כולל מזומן · '+date(per.to):'כולל מזומן','','total')+
        kpi('מזומן',money(c.cash.ILS,'ILS')+money(c.cash.USD,'USD'),c.cash.USD<0?'<span class="inv-neg">מזומן דולרי שלילי: חסרה המרת מט״ח?</span>':'נגזר מכל הפעולות')+
        kpi('רווח שטרם מומש',unrealKnown?(CurrencyView.rate()?viewIls(unreal.ILS+unreal.USD*CurrencyView.rate(),true):curStack(unreal)):DASH,unrealKnown?past?'לפי מחירי הסגירה ב־'+date(per.to):'לפי המחירים האחרונים':'חסרים מחירים','','unrealized')+
        (past?kpi('שער דולר (USDILS)',rate?num(rate.rate,4):DASH,rate?'ECB · '+date(rate.asOf):'לא נטען שער לתאריך הזה'):'<div class="invest-kpi"><span>שער דולר (USDILS)</span><strong><input class="inv-inline" type="text" inputmode="decimal" data-act="fx" value="'+(rate?rate.rate:'')+'" placeholder="הזן שער" aria-label="שער דולר"></strong><small>'+(rate?srcLabel(rate,'fx'):'נדרש לשווי בשקלים')+'</small></div>')+
        '</div>';
      const bar=past?pastBar(per,c):priceBar();
      if(!c.holdings.length){box.innerHTML=h+bar+empty(ICON.pie,past?'לא היו אחזקות בסוף התקופה':'אין כרגע אחזקות','אחזקות מחושבות אוטומטית מהקניות והמכירות בלוג.');return;}
      h+=bar;
      if(!past)h+=openRiskHtml(c);   // v137
      const by=[['symbol','נייר'],['sector','סקטור'],['kind','סוג נכס'],['currency','מטבע'],['market','שוק']];
      h+='<div class="inv-toolbar"><span class="inv-muted">פילוח לפי</span><div class="inv-chips" role="group" aria-label="פילוח לפי">'+by.map(([k,l])=>'<button type="button" class="inv-chip" data-act="holdby" data-val="'+k+'" aria-pressed="'+(ui.holdBy===k)+'">'+l+'</button>').join('')+'</div></div>';
      h+='<div class="inv-split">'+donut(c)+'<div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>נייר</th><th>כמות</th><th>עלות ממוצעת</th><th>עלות</th><th>'+(past?'מחיר סגירה':'מחיר נוכחי')+'</th><th>שווי</th><th>רווח / הפסד</th><th>משקל</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>';
      for(const x of c.holdings){
        const ins=E.instrumentOf(pf,x.symbol);
        h+='<tr><td><button type="button" class="inv-link" data-act="instrument" data-symbol="'+esc(x.symbol)+'" title="פרטי הנייר: שם, סקטור, סוג">'+sym(x.symbol)+'</button> <small class="inv-tag">'+E.MARKETS[x.market].label+(ins.sector?' · '+esc(ins.sector):'')+'</small></td><td>'+num(x.qty)+'</td><td>'+money(x.avgCost===null?null:E.cents(x.avgCost),x.currency)+'</td><td>'+viewHolding(x.cost,x.currency)+'</td>'+
          (past?'<td>'+(x.price===null?DASH:money(E.cents(x.price),x.currency)+'<small class="inv-muted inv-src">'+date(x.priceAsOf)+'</small>')+'</td>':'<td><input class="inv-inline" type="text" inputmode="decimal" data-act="price" data-symbol="'+esc(x.symbol)+'" value="'+(x.price??'')+'" placeholder="מחיר" aria-label="מחיר נוכחי של '+esc(x.symbol)+'"><small class="inv-muted inv-src">'+(x.price===null?'חסר':srcLabel(mk.quotes[x.symbol],MarketData.kindOf(x.symbol,x.market)))+'</small></td>')+
          '<td>'+viewHolding(x.value,x.currency)+'</td><td>'+viewHolding(x.unrealized,x.currency,true)+' <small>'+pct(x.unrealizedPct,{signed:true})+'</small></td><td>'+pct(x.weight,{d:1})+'</td>'+
          '<td class="inv-row-tools">'+(past?'':'<button type="button" class="inv-close-btn" data-act="close-pos" data-symbol="'+esc(x.symbol)+'">סגירה</button>')+'</td></tr>';
      }
      h+='</tbody></table></div></div><p class="inv-foot">משקל = שווי הנייר בשקלים מתוך כלל התיק <b>כולל מזומן</b>. עלות כוללת עמלות קנייה (שיטת עלות ממוצעת). ליד כל מחיר מוצגים המקור וזמן המחיר. מחיר שהוקלד ידנית משמש עד שמתקבל מחיר מספק. קריפטו: מחיר ספוט חי מ־Coinbase. דולר: שער הייחוס היומי של הבנק המרכזי האירופי (ECB), שאינו השער היציג של בנק ישראל.</p>';
      box.innerHTML=h;
    }
    // v137: the open risk at the stops (97-open-risk.js): the total in ₪ and as a share of the portfolio, each position's
    // part, and apart, the positions with no stop, which are not counted. A name opens its trade, where the stop is set.
    function openRiskHtml(c){
      const r=OpenRisk.compute(c,pf.settings.fees);
      if(!r.count&&!r.noStop.length&&!r.unknown.length)return '';
      const M=v=>'<bdi class="inv-num">'+CurrencyView.money(v)+'</bdi>';
      const item=(x,inner,why)=>'<button type="button" class="inv-risk-item" data-act="analyze" data-id="'+esc(x.tradeId||'')+'" title="'+esc(why)+'">'+sym(x.symbol)+inner+'</button>';
      const rows=r.rows.map(x=>item(x,'<span>'+(x.below?'מתחת לסטופ':M(x.lossIls))+'</span><small>סטופ '+money(E.cents(x.stop),x.currency)+(x.basis==='cost'?' · לפי עלות':'')+'</small>',
        x.below?'המחיר כבר מתחת לסטופ, ולכן אין הפסד נוסף עד הסטופ. לחיצה פותחת את העסקה.':(x.basis==='cost'?'אין מחיר נוכחי, ולכן ההפסד מחושב ממחיר העלות. ':'')+'מ־'+x.qty+' יחידות עד הסטופ, כולל עמלת מכירה. לחיצה פותחת את העסקה.')).join('');
      const none=r.noStop.map(x=>item(x,x.valueIls!==null?'<small>'+M(x.valueIls)+'</small>':'','אין סטופ בתוכנית העסקה. לחיצה פותחת את העסקה, ושם אפשר להוסיף סטופ.')).join('');
      const unknown=r.unknown.map(x=>item(x,'<small>'+(x.why==='fx'?'חסר שער דולר':'חסר מחיר')+'</small>','יש סטופ, אבל אי אפשר לחשב את ההפסד.')).join('');
      return '<section class="inv-risk" aria-label="סיכון פתוח בסטופ">'+
        '<div class="inv-risk-head"><span>סיכון פתוח בסטופ</span><strong>'+M(r.totalIls)+'</strong><span class="inv-risk-pct">'+(r.pct===null?'אין שווי לתיק':pct(r.pct)+' מהתיק')+'</span><small class="currency-alt">'+CurrencyView.other(r.totalIls)+'</small>'+
        '<small>'+(r.count?(r.count===1?'פוזיציה אחת':r.count+' פוזיציות')+' עם סטופ ·מהמחיר הנוכחי עד הסטופ, כולל עמלת מכירה':'אף פוזיציה פתוחה אינה עם סטופ')+'</small></div>'+
        (rows?'<div class="inv-risk-list">'+rows+'</div>':'')+
        (none?'<div class="inv-risk-list inv-risk-none"><span>בלי סטופ · לא נספרות</span>'+none+'</div>':'')+
        (unknown?'<div class="inv-risk-list inv-risk-none"><span>לא חושבו</span>'+unknown+'</div>':'')+
        '</section>';
    }
    // A past period shows closing prices of its last day; what is missing can be loaded.
    function pastBar(p,c){
      const miss=c.missingPrices,noFx=c.usdIls===null&&(c.holdings.length>0||c.cash.USD!==0);
      return '<div class="inv-pricebar" role="status"><span>מצב התיק בסוף '+(p.custom?date(p.to):esc(p.to.slice(0,4)))+'</span><span class="inv-muted">כמויות ועלויות מהלוג, מחירי סגירה מההיסטוריה ושער ECB מאותו יום</span>'+
        (miss.length||noFx?'<span class="inv-neg">חסר: '+[...miss.map(esc),...(noFx?['שער דולר']:[])].join(', ')+'</span><button type="button" class="invest-btn" data-act="perf-load"'+(hs.running?' disabled':'')+'>'+(hs.running?'טוען…':'טעינת היסטוריה')+'</button>':'')+'</div>';
    }
    const KIND_LABEL={stock:'מניה',etf:'קרן סל (ETF)',crypto:'קריפטו',bond:'אג"ח',fund:'קרן',other:'אחר'};
    function groupKey(by){
      return h=>{const ins=E.instrumentOf(pf,h.symbol);
        if(by==='sector')return ins.sector||'לא מוגדר';
        if(by==='kind')return KIND_LABEL[ins.kind]||(h.market==='CRYPTO'?'קריפטו':'לא מוגדר');
        if(by==='currency')return h.currency==='USD'?'דולר':'שקל';
        if(by==='market')return E.MARKETS[h.market].label;
        return h.symbol;};
    }
    function donut(c){
      let parts,title;
      if(c.totalIls){
        const key=groupKey(ui.holdBy),g=new Map();
        for(const h of c.holdings){const k=key(h);g.set(k,(g.get(k)||0)+h.valueIls);}
        parts=[...g].map(([label,v])=>({label,v})).sort((a,b)=>b.v-a.v);
        const cashIls=c.cashIls;if(cashIls>0)parts.push({label:'מזומן',v:cashIls,cash:true});
        title='חלוקה לפי '+({symbol:'נייר',sector:'סקטור',kind:'סוג נכס',currency:'מטבע',market:'שוק'}[ui.holdBy]||'נייר')+' (שווי ב־'+(CurrencyView.mode()==='USD'?'$':'₪')+', כולל מזומן)';
      }else{
        const usd=c.holdings.filter(h=>h.currency==='USD');if(!usd.length)return '';
        parts=usd.map(h=>({label:h.symbol,v:h.cost}));title='חלוקה לפי עלות ($) · יוצג לפי שווי כשיוזנו מחירים ושער';
      }
      const total=parts.reduce((s,p)=>s+Math.max(0,p.v),0);if(!total)return '';
      let a=-Math.PI/2;const R=62,r=40,cx=70,cy=70;
      const arcs=parts.map((p,i)=>{
        const frac=Math.max(0,p.v)/total,a2=a+frac*Math.PI*2,large=frac>.5?1:0,col=p.cash?'#cfc6b8':PALETTE[i%PALETTE.length];
        const pt=(rad,ang)=>(cx+rad*Math.cos(ang)).toFixed(2)+' '+(cy+rad*Math.sin(ang)).toFixed(2);
        const d=frac>=.9999?'M'+pt(R,0)+' A'+R+' '+R+' 0 1 1 '+pt(R,Math.PI)+' A'+R+' '+R+' 0 1 1 '+pt(R,0)+' M'+pt(r,0)+' A'+r+' '+r+' 0 1 0 '+pt(r,Math.PI)+' A'+r+' '+r+' 0 1 0 '+pt(r,0)+'Z'
          :'M'+pt(R,a)+' A'+R+' '+R+' 0 '+large+' 1 '+pt(R,a2)+' L'+pt(r,a2)+' A'+r+' '+r+' 0 '+large+' 0 '+pt(r,a)+'Z';
        a=a2;return {d,col,label:p.label,frac};
      });
      return '<figure class="inv-chart inv-donut"><figcaption>'+title+'</figcaption><div class="inv-donut-row"><svg viewBox="0 0 140 140" role="img" aria-label="'+title+'">'+arcs.map(x=>'<path d="'+x.d+'" fill="'+x.col+'" fill-rule="evenodd" class="inv-tip-target"'+ChartTip.attr(ChartTip.card(esc(x.label),[['חלק',pct(x.frac*100,{d:1})]]))+'/>').join('')+'</svg>'+
        '<ul class="inv-legend">'+arcs.map(x=>'<li><i style="background:'+x.col+'"></i><bdi dir="ltr">'+esc(x.label)+'</bdi><b>'+(x.frac*100).toFixed(1)+'%</b></li>').join('')+'</ul></div></figure>';
    }

    function renderPerformance(){
      const box=q('investBody-performance'),per=periodOf('performance'),B=PeriodFilter.broker(calc.performance.rows,per),rows=calc.performance.rows;
      if(!ui.perfSource)ui.perfSource=rows.length>=2?'broker':'computed';
      const toggle='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="מקור הביצועים">'+chip('perfSource','broker','לפי רישומי הברוקר')+chip('perfSource','computed','מחושב מהיסטוריית מחירים')+'</div></div>';
      if(ui.perfSource==='computed'){renderComputed(box,toggle,per);return;}
      const last=B.last,twr=per.all?calc.performance.twr:B.twr;
      const form='<form class="inv-snap" data-form="snapshot"><label>שווי החשבון לפי הברוקר<input name="value" type="text" inputmode="decimal" placeholder="₪" required></label><label>תאריך<input name="date" type="date" value="'+E.todayIso()+'" max="'+E.todayIso()+'" required></label><button type="submit" class="invest-btn invest-primary">רישום שווי</button><span class="inv-form-msg" aria-live="polite"></span></form>';
      let h=toggle+'<div class="invest-kpis">'+
        kpi('שווי אחרון',last?viewIls(last.value):DASH,last?'לפי הברוקר · '+date(last.date):per.all?'עדיין לא נרשם':'אין רישום בתקופה')+
        kpi(per.all?'הפקדות נטו':'הפקדות נטו בתקופה',viewIls(per.all?calc.netDeposits.ILS:depositsIn(per,'ILS')),'הפקדות פחות משיכות','','deposits')+
        kpi(per.all?'רווח / הפסד כספי':'רווח / הפסד בתקופה',last?viewIls(B.profit,true):DASH,per.all?'שווי פחות הפקדות נטו':B.base?'מול הרישום מ־'+date(B.base.date)+', בניכוי הפקדות':'שווי פחות הפקדות נטו','','profit')+
        kpi(per.all?'תשואה מצטברת':'תשואה בתקופה',pct(twr,{signed:true}),last&&last.daily!==null?'מהרישום הקודם: '+pct(last.daily,{signed:true}):'שרשור התשואות בין הרישומים, בלי הפקדות','','twr')+
        '</div>'+form;
      if(rows.length<2){box.innerHTML=h+empty(ICON.line,'אין עדיין מספיק נקודות לגרף','רשום את שווי החשבון מהברוקר (כמו בגיליון סה״כ באקסל). מספיקות שתי נקודות כדי לראות קו. ימים שלא נרשמו לא ממולאים ולא מוצגים כאפס.');return;}
      // v102: one time control. The month, 3 months and year that were a second row of chips here are in the period picker.
      const view=B.rows;
      h+=view.length<2?'<p class="inv-none">אין מספיק רישומים '+(per.all?'בטווח הזה':'בתקופה <bdi dir="ltr">'+esc(per.label)+'</bdi>')+'.</p>':equityChart(view);
      h+='<details class="inv-details"><summary>'+(per.all?'כל הרישומים':'הרישומים בתקופה')+' ('+B.rows.length+')</summary><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>תאריך</th><th>שווי</th><th>הפקדה / משיכה</th><th>הפקדות נטו</th><th>רווח / הפסד</th><th>שינוי מהרישום הקודם</th><th></th></tr></thead><tbody>'+
        B.rows.slice().reverse().map(r=>'<tr><td>'+date(r.date)+'</td><td>'+money(r.value,'ILS')+'</td><td>'+(r.flow?money(r.flow,'ILS',{signed:true}):DASH)+'</td><td>'+money(r.netDeposits,'ILS')+'</td><td>'+money(r.profit,'ILS',{signed:true})+'</td><td>'+pct(r.daily,{signed:true})+'</td><td class="inv-row-tools"><button type="button" data-act="del-snap" data-id="'+r.id+'">מחיקה</button></td></tr>').join('')+
        '</tbody></table></div></details><p class="inv-foot">שינוי = (שווי − הפקדות ומשיכות מאז הרישום הקודם) ÷ שווי ברישום הקודם − 1, כמו "תנועה אחוזית" באקסל. ברישום יומי זה השינוי היומי. התשואה המצטברת משרשרת את השינויים, כך שהפקדות לא נספרות כרווח.</p>';
      box.innerHTML=h;
    }
    // Deposits minus withdrawals recorded in a period, per currency.
    const depositsIn=(p,cur)=>pf.transactions.filter(t=>(t.type==='deposit'||t.type==='withdrawal')&&t.currency===cur&&PeriodFilter.has(p,t.date)).reduce((s,t)=>s+(t.type==='deposit'?1:-1)*E.cents(Math.abs(t.amount)),0);
    // Account value vs net deposits (the Excel line chart), with daily % bars underneath.
    function equityChart(rows){
      const W=Math.max(320,(q('investBody-performance').clientWidth||800)-2),H=230,B=64,L=56,R=10,T=12;
      const vals=rows.flatMap(r=>[r.value,r.netDeposits]),min=Math.min(...vals),max=Math.max(...vals),span=max-min||1;
      const t0=Date.parse(rows[0].date),t1=Date.parse(rows[rows.length-1].date),ts=t1-t0||1;
      // Time runs left → right, the usual convention for financial charts (also on Hebrew sites).
      const X=d=>L+(Date.parse(d)-t0)/ts*(W-L-R),Y=v=>T+(1-(v-min)/span)*(H-T-22);
      const path=k=>rows.map((r,i)=>(i?'L':'M')+X(r.date).toFixed(1)+' '+Y(r[k]).toFixed(1)).join(' ');
      const ticks=[0,1,2,3].map(i=>min+span*i/3);
      const dates=[rows[0],rows[Math.floor(rows.length/2)],rows[rows.length-1]];
      const dmax=Math.max(.5,...rows.map(r=>Math.abs(r.daily||0)));
      const bw=Math.max(1,Math.min(10,(W-L-R)/rows.length*.7)),bmid=H+B/2;
      const bars=rows.filter(r=>r.daily!==null).map(r=>{const hh=Math.abs(r.daily)/dmax*(B/2-6);return '<rect x="'+(X(r.date)-bw/2).toFixed(1)+'" y="'+(r.daily>=0?bmid-hh:bmid).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(.8,hh).toFixed(1)+'" class="'+(r.daily>=0?'inv-bar-pos':'inv-bar-neg')+'"/>';}).join('');
      return '<figure class="inv-chart inv-equity"><figcaption><span><i class="inv-key inv-key-value"></i>שווי החשבון</span><span><i class="inv-key inv-key-dep"></i>הפקדות נטו</span><span><i class="inv-key inv-key-bar"></i>שינוי מהרישום הקודם %</span></figcaption>'+
        '<svg viewBox="0 0 '+W+' '+(H+B)+'" role="img" aria-label="שווי החשבון מול הפקדות נטו" dir="ltr">'+
        ticks.map(v=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" class="inv-grid"/><text x="'+(L-6)+'" y="'+(Y(v)+3).toFixed(1)+'" class="inv-tick" text-anchor="end">'+compact(v,'ILS')+'</text>').join('')+
        dates.map((r,i)=>'<text x="'+X(r.date).toFixed(1)+'" y="'+(H-6)+'" class="inv-tick" text-anchor="'+['start','middle','end'][i]+'">'+r.date.slice(8,10)+'/'+r.date.slice(5,7)+'/'+r.date.slice(2,4)+'</text>').join('')+
        '<path d="'+path('netDeposits')+'" class="inv-line-dep"/><path d="'+path('value')+'" class="inv-line-value"/>'+
        '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+bmid+'" y2="'+bmid+'" class="inv-axis"/>'+bars+
        dayHits(rows,X,Y,L,W-R,H+B,r=>[['שווי',viewIls(r.value)],['הפקדות נטו',viewIls(r.netDeposits)],r.daily===null?null:['שינוי מהרישום הקודם',pct(r.daily,{signed:true})]])+'</svg></figure>';
    }

    // One transparent column per day, reaching halfway to its neighbours, so a hair-thin bar is still easy to read.
    function dayHits(rows,X,Y,x0,x1,h,cells){
      return rows.map((r,i)=>{const x=X(r.date),a=i?(X(rows[i-1].date)+x)/2:x0,b=i<rows.length-1?(x+X(rows[i+1].date))/2:x1;
        const dot=Number.isFinite(r.value)?'<circle data-tip-mark class="inv-day-dot" cx="'+x.toFixed(1)+'" cy="'+Y(r.value).toFixed(1)+'" r="4"/>':'';
        return '<g class="inv-day inv-tip-target"'+ChartTip.attr(ChartTip.card(date(r.date),cells(r)))+'><rect class="inv-hit" x="'+a.toFixed(2)+'" y="0" width="'+Math.max(.5,b-a).toFixed(2)+'" height="'+h+'"/>'+
          '<line class="inv-day-line" x1="'+x.toFixed(1)+'" x2="'+x.toFixed(1)+'" y1="0" y2="'+h+'"/>'+dot+'</g>';}).join('');
    }

    // Negative dollar cash almost always means currency conversions were not recorded (the Excel has none).
    // Offer one conversion that brings it back to zero; the user checks the date, amount and rate before saving.
    function cashFix(){
      const c=calc;if(!(c.cash.USD<0))return '';
      const need=-c.cash.USD/100,rate=mk.fx.USDILS?.rate||null;
      const first=E.ordered(pf.transactions).find(t=>(t.type==='buy'||t.type==='sell')&&!t.opening&&E.instrumentOf(pf,t.symbol).currency==='USD');
      return '<div class="inv-alert inv-fix" role="note"><div><b>המזומן הדולרי שלילי ('+money(c.cash.USD,'USD')+').</b> כנראה לא נרשמו המרות משקלים לדולרים. אפשר להוסיף המרה אחת שתאזן אותו, ואפשר במקומה לרשום את ההמרות האמיתיות מהברוקר.</div>'+
        '<button type="button" class="invest-btn" data-act="fix-usd" data-usd="'+need.toFixed(2)+'" data-rate="'+(rate||'')+'" data-date="'+(first?.date||E.todayIso())+'">הוספת המרה מאזנת</button></div>';
    }
    // Rate on the date of the first dollar trade (ECB); today's rate only if that day is unavailable.
    async function fixUsd(el){
      const usd=Number(el.dataset.usd),d=el.dataset.date;let rate=Number(el.dataset.rate)||undefined,src='שער היום';
      try{const from=new Date(Date.parse(d+'T00:00:00Z')-7*864e5).toISOString().slice(0,10);
        const h=await MarketData.providers.fxHistory(from,d,fetch.bind(window));const days=Object.keys(h).sort();
        if(days.length){rate=h[days[days.length-1]];src='שער ECB ל־'+days[days.length-1].split('-').reverse().join('/');}}catch(_){}
      openTx('fx',null,{from:'ILS',date:d,rate,amount:rate?(Math.ceil(usd*rate*100)/100).toFixed(2):'',note:'המרה מאזנת: הדולרים שחסרו בתיעוד ('+src+')'});
    }
    function renderCash(){
      const box=q('investBody-cash'),per=periodOf('cash'),past=!per.current,c=asOf(per);
      const moves=pf.transactions.filter(t=>['deposit','withdrawal','fx','dividend','fee'].includes(t.type)&&PeriodFilter.has(per,t.date));
      let h='<div class="invest-kpis">'+
        kpi('מזומן בשקלים',money(c.cash.ILS,'ILS'),past?'בסוף התקופה · '+date(per.to):'אחרי כל הפעולות')+
        kpi('מזומן בדולרים',money(c.cash.USD,'USD'),c.cash.USD<0?'<span class="inv-neg">שלילי: נרשמו קניות בלי המרת מט״ח</span>':past?'בסוף התקופה · '+date(per.to):'אחרי קניות, מכירות והמרות')+
        kpi(per.all?'הפקדות נטו':'הפקדות נטו בתקופה',viewIls(per.all?c.netDeposits.ILS:depositsIn(per,'ILS')),'הפקדות פחות משיכות')+
        (c.openingCapital.ILS||c.openingCapital.USD?kpi('הון פתיחה',['USD','ILS'].filter(k=>c.openingCapital[k]).map(k=>money(c.openingCapital[k],k)).join(' · '),'עלות אחזקות מלפני תחילת התיעוד'+(c.openingIlsMissing?' · <span class="inv-neg">חסר שער דולר בחלק מהן</span>':'')):'')+
        '</div>'+(past?'':cashFix())+'<div class="inv-quick">'+
        '<button type="button" class="invest-btn" data-act="add" data-type="deposit">+ הפקדה</button><button type="button" class="invest-btn" data-act="add" data-type="withdrawal">+ משיכה</button><button type="button" class="invest-btn" data-act="add" data-type="fx">+ המרת מט״ח</button></div>';
      h+=moves.length?actionsTable(moves,false):!per.all?'<p class="inv-none">אין תנועות כספיות בתקופה <bdi dir="ltr">'+esc(per.label)+'</bdi>.</p>':empty(ICON.cash,'אין עדיין תנועות','רשום הפקדות ומשיכות מהבנק, והמרות משקלים לדולרים. קניות ומכירות כבר משנות את המזומן לבד, אין צורך לרשום אותן כאן.');
      box.innerHTML=h;
    }

    // ---------- transaction dialog ----------
    document.body.insertAdjacentHTML('beforeend',
      '<datalist id="invSymbols"></datalist>'+
      '<div class="tool-overlay inv-overlay" id="invTxOverlay" hidden><section class="tool-dialog inv-dialog" role="dialog" aria-modal="true" aria-labelledby="invTxTitle">'+
      '<header class="tool-head"><div><h2 id="invTxTitle">פעולה חדשה</h2><p>הסכום, העמלה וההשפעה על המזומן מחושבים אוטומטית.</p></div><button type="button" class="tool-close" data-inv-close aria-label="סגירה">×</button></header>'+
      '<form class="tool-content inv-form" id="invTxForm" novalidate><div class="inv-seg" role="radiogroup" aria-label="סוג פעולה">'+
      ['buy','sell','close','deposit','withdrawal','fx'].map(t=>'<button type="button" role="radio" data-type="'+t+'" aria-checked="false"'+(t==='close'?' class="inv-seg-close"':'')+'>'+(t==='close'?'סגירת פוזיציה':TYPE_LABEL[t])+'</button>').join('')+
      '</div><div class="inv-grid" id="invTxFields"></div><div class="inv-preview" id="invTxPreview" aria-live="polite"></div>'+
      '<div class="inv-form-actions"><button type="submit" class="tool-primary">שמירה</button><button type="submit" class="inv-ghost" data-again title="שומר ופותח טופס חדש עם אותו סוג, תאריך ושוק">שמירה והוספת עוד</button><button type="button" class="inv-ghost" data-inv-close>ביטול</button><button type="button" class="inv-danger" id="invTxDelete" hidden>מחיקה</button></div></form></section></div>'+
      '<div class="tool-overlay inv-overlay" id="invSetOverlay" hidden><section class="tool-dialog inv-dialog" role="dialog" aria-modal="true" aria-labelledby="invSetTitle">'+
      '<header class="tool-head"><div><h2 id="invSetTitle">עמלות ברירת מחדל</h2><p>ממולאות אוטומטית בכל פעולה חדשה, ואפשר לשנות בכל פעולה. שינוי כאן לא משנה פעולות קיימות.</p></div><button type="button" class="tool-close" data-inv-close aria-label="סגירה">×</button></header>'+
      '<form class="tool-content inv-form" id="invSetForm"><div class="inv-grid"></div><div class="inv-form-actions"><button type="submit" class="tool-primary">שמירה</button><button type="button" class="inv-ghost" data-inv-close>ביטול</button></div></form></section></div>'+
      '<div class="inv-toast" id="invToast" role="status" hidden><span></span><button type="button">ביטול</button></div>');
    const overlay=q('invTxOverlay'),form=q('invTxForm');
    let draft=null,editing=null,feeTouched=false,opener=null;
    const field=(name,label,input,hint)=>'<label class="inv-field'+(name==='note'?' inv-wide':'')+'" data-field="'+name+'"><span>'+label+'</span>'+input+'<em class="inv-err" data-err="'+name+'"></em>'+(hint?'<small>'+hint+'</small>':'')+'</label>';
    const inp=(name,val,attrs)=>'<input name="'+name+'" value="'+esc(val??'')+'" '+(attrs||'type="text" inputmode="decimal"')+'>';
    function marketFor(symbol){
      const s=E.cleanSymbol(symbol);
      if(pf.instruments[s])return pf.instruments[s].market;
      return /^(BTC|ETH|SOL|XRP|ADA|DOGE)(USD|USDT)?$/.test(s)?'CRYPTO':'US';
    }
    // Symbols already in the log, newest activity first, for the symbol dropdown.
    function knownSymbols(){
      const info=new Map();
      for(const t of E.ordered(pf.transactions)){if(!t.symbol)continue;const x=info.get(t.symbol)||{symbol:t.symbol,count:0,last:''};x.count++;x.last=t.date;info.set(t.symbol,x);}
      for(const s of Object.keys(pf.instruments))if(!info.has(s))info.set(s,{symbol:s,count:0,last:''});
      const held=Object.fromEntries((calc?.holdings||[]).map(h=>[h.symbol,h.qty]));
      return [...info.values()].map(x=>({...x,name:pf.instruments[x.symbol]?.name||'',held:held[x.symbol]||0})).sort((a,b)=>a.last<b.last?1:a.last>b.last?-1:a.symbol.localeCompare(b.symbol));
    }
    const ac={open:false,idx:0,items:[]};
    function acItems(){
      const term=E.cleanSymbol(draft.symbol||''),low=String(draft.symbol||'').trim().toLowerCase();
      let list=knownSymbols();
      if(draft.type==='sell')list=list.filter(x=>x.held>0||x.symbol===term);
      if(term){
        const starts=list.filter(x=>x.symbol.startsWith(term)),has=list.filter(x=>!x.symbol.startsWith(term)&&(x.symbol.includes(term)||(low&&x.name.toLowerCase().includes(low))));
        list=[...starts,...has];
        if(list.length===1&&list[0].symbol===term)return [];
      }
      return list.slice(0,8);
    }
    function renderAc(){
      const box=form.querySelector('.inv-ac'),input=form.querySelector('[name="symbol"]');if(!box||!input)return;
      ac.items=ac.open?acItems():[];
      if(ac.idx>=ac.items.length)ac.idx=0;
      input.setAttribute('aria-expanded',String(!!ac.items.length));
      if(!ac.items.length){box.hidden=true;box.innerHTML='';input.removeAttribute('aria-activedescendant');return;}
      box.hidden=false;
      box.innerHTML=ac.items.map((x,i)=>'<li role="option" id="invAc'+i+'" data-ac="'+esc(x.symbol)+'" aria-selected="'+(i===ac.idx)+'">'+sym(x.symbol)+
        '<span class="inv-ac-name">'+esc(x.name||E.MARKETS[E.instrumentOf(pf,x.symbol).market].label)+'</span>'+
        '<small>'+(x.held?'מוחזקות '+Number(x.held).toLocaleString('en-US',{maximumFractionDigits:8}):x.count?x.count+' פעולות':'')+(x.last?' · '+x.last.slice(8,10)+'/'+x.last.slice(5,7)+'/'+x.last.slice(2,4):'')+'</small></li>').join('');
      input.setAttribute('aria-activedescendant','invAc'+ac.idx);
    }
    function chooseSymbol(symbol){
      draft.symbol=symbol;const m=marketFor(symbol);draft.market=m;
      if(!feeTouched&&!editing)draft.fee=pf.settings.fees[m];
      if(draft.type==='close'||draft.type==='sell'){const held=E.heldOn(pf,E.cleanSymbol(symbol),draft.date||E.todayIso(),editing);if(draft.type==='close'&&held>0)draft.qty=held;
        const lq=mk.quotes[E.cleanSymbol(symbol)];if(draft.type==='close'&&lq&&!draft.price)draft.price=lq.price;}
      ac.open=false;renderFields();form.querySelector('[name="qty"]')?.focus();
    }
    // "Close position" tab: pick an open holding; it becomes a sale of all (or part) of it.
    function closePicker(){
      const list=calc?.holdings||[];
      if(!list.length)return '<div class="inv-wide inv-none">אין כרגע פוזיציות פתוחות לסגירה.</div>';
      const cur=E.cleanSymbol(draft.symbol||'');
      return '<div class="inv-wide inv-close-pick" role="radiogroup" aria-label="פוזיציה לסגירה">'+list.map(h=>
        '<button type="button" role="radio" class="inv-pos-card" data-pick="'+esc(h.symbol)+'" aria-checked="'+(h.symbol===cur)+'">'+sym(h.symbol)+
        '<span>'+num(h.qty)+' יח׳ · עלות '+money(h.avgCost===null?null:E.cents(h.avgCost),h.currency)+'</span>'+
        (h.unrealized!==null?'<span>'+money(h.unrealized,h.currency,{signed:true})+' '+pct(h.unrealizedPct,{signed:true,d:1})+'</span>':'<span class="inv-muted">אין מחיר עדכני</span>')+'</button>').join('')+'</div>';
    }
    function renderFields(){
      const t=draft.type,closing=t==='close',trade=t==='buy'||t==='sell'||closing;
      form.querySelectorAll('[data-type]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.type===t)));
      const yest=new Date(Date.now()-864e5),yIso=yest.getFullYear()+'-'+String(yest.getMonth()+1).padStart(2,'0')+'-'+String(yest.getDate()).padStart(2,'0');
      const dateField=field('date','תאריך',inp('date',draft.date,'type="date" max="'+E.todayIso()+'"'),'<button type="button" class="inv-mini" tabindex="-1" data-date-set="'+E.todayIso()+'">היום</button> <button type="button" class="inv-mini" tabindex="-1" data-date-set="'+yIso+'">אתמול</button>');
      let h='';
      if(trade){
        const market=draft.market||marketFor(draft.symbol),cur=E.MARKETS[market].currency,c=CUR_LABEL[cur];
        const held=draft.symbol?E.heldOn(pf,E.cleanSymbol(draft.symbol),draft.date||E.todayIso(),editing):null;
        if(closing)h+=closePicker();
        if(closing&&!draft.symbol){q('invTxFields').innerHTML=h;preview();return;}
        if(!closing)h+='<div class="inv-field inv-ac-field" data-field="symbol"><label for="invSym"><span>נייר</span></label>'+
          '<input id="invSym" name="symbol" value="'+esc(draft.symbol??'')+'" type="text" autocomplete="off" dir="ltr" placeholder="AAPL" autocapitalize="characters" role="combobox" aria-autocomplete="list" aria-controls="invAcList" aria-expanded="false">'+
          '<ul class="inv-ac" id="invAcList" role="listbox" aria-label="ניירות מהלוג" hidden></ul><em class="inv-err" data-err="symbol"></em>'+
          (t==='sell'&&draft.symbol?'<small>מוחזקות בתאריך: '+held+'</small>':'<small>הקלדה מציגה ניירות שכבר מופיעים בלוג</small>')+'</div>';
        const marketField=field('market','שוק','<select name="market"'+(t==='sell'||closing||pf.instruments[E.cleanSymbol(draft.symbol)]?' disabled':'')+'>'+Object.entries(E.MARKETS).map(([k,m])=>'<option value="'+k+'"'+(k===market?' selected':'')+'>'+m.label+' ('+CUR_LABEL[m.currency]+')</option>').join('')+'</select>');
        const lastQ=draft.symbol?mk.quotes[E.cleanSymbol(draft.symbol)]:null;
        h+=field('qty',closing?'כמות לסגירה':'כמות',inp('qty',draft.qty),(t==='sell'||closing)&&held>0?'<button type="button" class="inv-mini" tabindex="-1" data-fill-qty="'+held+'">כל הכמות ('+held+')</button>'+
          (closing?' <button type="button" class="inv-mini" tabindex="-1" data-fill-qty="'+(Math.round(held/2*1e8)/1e8)+'">חצי</button>':''):'');
        h+=field('price','מחיר ליחידה ('+c+')',inp('price',draft.price),lastQ?'<button type="button" class="inv-mini" tabindex="-1" data-fill-price="'+lastQ.price+'">מחיר אחרון: '+lastQ.price+'</button>':'');
        h+=field('fee','עמלה ('+c+')',inp('fee',draft.fee),'ברירת מחדל ל'+E.MARKETS[market].label+': '+pf.settings.fees[market]+' '+c);
        h+=dateField;   // after the numbers: symbol → quantity → price → fee, then the date (defaults to today)
        if(cur==='USD')h+=field('fxRate','שער דולר ביום העסקה'+(draft.fxSource==='ecb'?' (ECB)':''),inp('fxRate',draft.fxRate)+'<button type="button" class="inv-mini" data-fx-fill>שער ECB לתאריך</button>',draft.opening?'מומלץ באחזקת פתיחה בדולרים: כך העלות נכנסת להון הפתיחה בשקלים.':'לא חובה. מאפשר לחשב רווח בשקלים ולהפריד את השפעת הדולר.');
        // v104: a buy sent from the position calculator carries its stop and target; the engine keeps a plan on a trade's first buy.
        if(t==='buy'&&!editing&&draft.tradePlan){
          const pl=draft.tradePlan,sy=E.cleanSymbol(draft.symbol),open=sy&&E.heldOn(pf,sy,draft.date||E.todayIso(),null)>0;
          h+='<div class="inv-wide inv-plan-note"><span><b>תוכנית מהמחשבון:</b> סטופ <bdi dir="ltr">'+c+esc(String(pl.stop??DASH))+'</bdi> · יעד <bdi dir="ltr">'+c+esc(String(pl.target??DASH))+'</bdi>. '+
            (open?'יש כבר עסקה פתוחה ב־'+esc(sy)+', והתוכנית נשמרת רק בקנייה הראשונה של עסקה.':'נשמרת עם הקנייה ומופיעה בניתוח העסקה.')+'</span>'+
            '<button type="button" class="inv-mini" tabindex="-1" data-drop-plan>בלי תוכנית</button></div>';
        }
        if(t==='buy')h+='<label class="inv-check inv-wide"><input type="checkbox" name="opening"'+(draft.opening?' checked':'')+'><span><b>אחזקה מלפני תחילת התיעוד</b> · לא יורדת מהמזומן, והעלות שלה נספרת כהון שהבאת (לא כרווח)</span></label>';
        h+=marketField;
      }else if(t==='fx'){
        h+=dateField;
        h+=field('from','כיוון','<select name="from"><option value="ILS"'+(draft.from!=='USD'?' selected':'')+'>משקלים לדולרים</option><option value="USD"'+(draft.from==='USD'?' selected':'')+'>מדולרים לשקלים</option></select>');
        h+=field('amount','סכום ('+(draft.from==='USD'?'$':'₪')+')',inp('amount',draft.amount));
        h+=field('rate','שער (₪ לדולר)',inp('rate',draft.rate));
      }else{
        h+=dateField;
        h+=field('amount','סכום',inp('amount',draft.amount));
        h+=field('currency','מטבע','<select name="currency"><option value="ILS"'+(draft.currency!=='USD'?' selected':'')+'>₪ שקל</option><option value="USD"'+(draft.currency==='USD'?' selected':'')+'>$ דולר</option></select>');
      }
      h+=field('note',t==='buy'?'הערה / סיבת הכניסה':t==='sell'||closing?'הערה / סיבת היציאה':'הערה','<textarea name="note" rows="2" maxlength="2000">'+esc(draft.note)+'</textarea>');
      q('invTxFields').innerHTML=h;
      renderAc();
      preview();
    }
    function buildTx(){
      const t=draft.type==='close'?'sell':draft.type,tx={id:editing||E.uid(),type:t,date:draft.date,note:String(draft.note||'').trim()};
      if(t==='buy'||t==='sell'){
        tx.symbol=E.cleanSymbol(draft.symbol);tx.qty=parseNum(draft.qty);tx.price=parseNum(draft.price);tx.fee=parseNum(draft.fee)??0;
        const fx=parseNum(draft.fxRate);if(fx!==undefined){tx.fxRate=fx;if(draft.fxSource==='ecb')tx.fxSource='ecb';}
        const old=editing&&pf.transactions.find(x=>x.id===editing);if(old?.tradePlan)tx.tradePlan=old.tradePlan;
        else if(!editing&&t==='buy'&&draft.tradePlan){const plan=E.normalizePlan(draft.tradePlan);if(plan)tx.tradePlan=plan;} // v104: from the position calculator
        if(t==='buy'&&draft.opening)tx.opening=true;
      }else if(t==='fx'){tx.from=draft.from==='USD'?'USD':'ILS';tx.amount=parseNum(draft.amount);tx.rate=parseNum(draft.rate);}
      else{tx.currency=draft.currency==='USD'?'USD':'ILS';tx.amount=parseNum(draft.amount);}
      return tx;
    }
    function candidateState(tx){
      const instruments={...pf.instruments};
      if(tx.symbol&&!instruments[tx.symbol]){const m=draft.market||marketFor(tx.symbol);instruments[tx.symbol]={symbol:tx.symbol,market:m,currency:E.MARKETS[m].currency,name:'',sector:'',kind:''};}
      const list=editing?pf.transactions.map(x=>x.id===editing?tx:x):[...pf.transactions,tx];
      return {...pf,instruments,transactions:list};
    }
    function preview(){
      const tx=buildTx(),box=q('invTxPreview');
      const ok=(tx.type==='buy'||tx.type==='sell')?tx.qty>0&&tx.price>0&&tx.symbol:tx.amount>0&&(tx.type!=='fx'||tx.rate>0);
      if(!ok){box.innerHTML='';return;}
      const st=candidateState(tx),r=E.compute(st,mk),info=r.txInfo[tx.id]||{};
      const flows=(info.cash||[]).map(([c,v])=>money(v,c,{signed:true})).join(' ו־');
      let h='<span>השפעה על המזומן: '+(tx.opening?'אין (אחזקת פתיחה)':flows||DASH)+'</span>';
      if(tx.type==='sell'&&info.realized!==undefined)h+='<span>רווח ממומש (עלות ממוצעת): '+money(info.realized,E.instrumentOf(st,tx.symbol).currency,{signed:true})+'</span>';
      if(tx.type==='sell'){const tr=r.trades.find(x=>x.id===info.tradeId);if(tr&&tr.status==='closed'&&tr.endDate===tx.date)h+='<span>העסקה נסגרת: נטו '+money(tr.net,tr.currency,{signed:true})+' ב־'+tr.days+' ימים</span>';}
      box.innerHTML=h;
    }
    function openTx(type,id,prefill){
      opener=document.activeElement;editing=id||null;feeTouched=!!id;
      const t=id&&pf.transactions.find(x=>x.id===id);
      if(t){draft={...t,market:t.symbol?E.instrumentOf(pf,t.symbol).market:undefined,qty:t.qty,price:t.price,fee:t.fee,fxRate:t.fxRate,amount:t.amount,rate:t.rate};}
      else{draft={type:type||'buy',date:E.todayIso(),note:'',currency:'ILS',from:'ILS'};draft.market='US';draft.fee=pf.settings.fees.US;if(prefill){Object.assign(draft,prefill);if(prefill.market&&prefill.fee===undefined)draft.fee=pf.settings.fees[prefill.market]??draft.fee;if(prefill.fromCalc)feeTouched=true;}
        if(draft.type==='close'&&draft.symbol)fillClose(draft.symbol);}
      q('invTxTitle').textContent=t?'עריכת '+TYPE_LABEL[t.type]:'פעולה חדשה';
      q('invTxDelete').hidden=!t;
      form.querySelector('[data-again]').hidden=!!t;
      form.querySelectorAll('.inv-seg button').forEach(b=>b.disabled=!!t&&((t.type==='buy'||t.type==='sell')!==(b.dataset.type==='buy'||b.dataset.type==='sell')));
      renderFields();overlay.hidden=false;document.body.classList.add('schedule-open');
      // Focus at once: fast typists start typing as soon as the form appears.
      ac.open=false;
      form.querySelector(t?'[name="qty"],[name="amount"]':draft.type==='close'?(draft.symbol?'[name="price"]':'.inv-pos-card'):'[name="symbol"],[name="amount"]')?.focus();
    }
    function fillClose(symbol){
      const s=E.cleanSymbol(symbol),m=marketFor(s);draft.symbol=s;draft.market=m;
      if(!feeTouched)draft.fee=pf.settings.fees[m];
      draft.qty=E.heldOn(pf,s,draft.date||E.todayIso(),editing)||'';
      const lq=mk.quotes[s];draft.price=lq?lq.price:'';
    }
    function closeOverlays(){overlay.hidden=true;q('invSetOverlay').hidden=true;document.body.classList.remove('schedule-open');opener?.focus?.();}
    form.addEventListener('mousedown',e=>{if(e.target.closest('[data-ac]'))e.preventDefault();});
    form.addEventListener('click',async e=>{
      const opt=e.target.closest('[data-ac]');if(opt){chooseSymbol(opt.dataset.ac);return;}
      if(e.target.closest('[data-drop-plan]')){delete draft.tradePlan;renderFields();form.querySelector('[name="symbol"]')?.focus();return;}
      const pick=e.target.closest('[data-pick]');if(pick){fillClose(pick.dataset.pick);renderFields();form.querySelector('[name="price"]')?.focus();return;}
      const quick=e.target.closest('[data-date-set],[data-fill-qty],[data-fill-price]');
      if(quick){if(quick.dataset.dateSet)draft.date=quick.dataset.dateSet;if(quick.dataset.fillQty)draft.qty=quick.dataset.fillQty;if(quick.dataset.fillPrice)draft.price=quick.dataset.fillPrice;renderFields();
        form.querySelector(quick.dataset.fillQty?'[name="price"]':quick.dataset.fillPrice?'[name="fee"]':'[name="symbol"],[name="amount"]')?.focus();return;}
      if(e.target.closest('[data-fx-fill]')){const btn=e.target.closest('[data-fx-fill]');btn.disabled=true;
        try{const r=await ecbRates([draft.date]);if(r[draft.date]){draft.fxRate=r[draft.date];draft.fxSource='ecb';renderFields();}else{btn.textContent='אין שער לתאריך';}}catch(_){btn.textContent='הטעינה נכשלה';}return;}
      const b=e.target.closest('.inv-seg [data-type]');if(!b||b.disabled)return;
      const isTrade=x=>x==='buy'||x==='sell'||x==='close';
      const prevTrade=isTrade(draft.type);draft.type=b.dataset.type;
      if(!editing&&isTrade(draft.type)&&!prevTrade){draft.market=marketFor(draft.symbol);if(!feeTouched)draft.fee=pf.settings.fees[draft.market];}
      if(draft.type==='close'){const held=draft.symbol&&calc.holdings.some(h=>h.symbol===E.cleanSymbol(draft.symbol));if(held)fillClose(draft.symbol);else draft.symbol='';}
      renderFields();
      if(draft.type==='close')form.querySelector(draft.symbol?'[name="price"]':'.inv-pos-card')?.focus();
    });
    form.addEventListener('input',e=>{
      const n=e.target.name;if(!n)return;
      draft[n]=e.target.type==='checkbox'?e.target.checked:e.target.value;
      if(n==='fee')feeTouched=true;
      if(n==='fxRate')delete draft.fxSource;
      if(n==='opening'){renderFields();return;}
      if(n==='symbol'||n==='market'){
        if(n==='symbol'){draft.symbol=e.target.value.toUpperCase();ac.open=true;ac.idx=0;}
        // v104: a market chosen in the position calculator stays until the symbol is one the log already knows.
        const m=n==='market'?e.target.value:draft.fromCalc&&!pf.instruments[E.cleanSymbol(draft.symbol)]?draft.market:marketFor(draft.symbol);draft.market=m;
        if(!feeTouched&&!editing)draft.fee=pf.settings.fees[m];
        const pos=e.target.selectionStart;renderFields();const el=form.querySelector('[name="'+n+'"]');el?.focus();if(n==='symbol')try{el.setSelectionRange(pos,pos);}catch(_){}
        return;
      }
      if(n==='date'||n==='from'||n==='currency'){renderFields();form.querySelector('[name="'+n+'"]')?.focus();return;}
      form.querySelector('[data-err="'+n+'"]').textContent='';
      preview();
    });
    form.addEventListener('focusin',e=>{if(e.target.name==='symbol'&&!ac.open){ac.open=true;ac.idx=0;renderAc();}});
    form.addEventListener('focusout',e=>{if(e.target.name==='symbol')setTimeout(()=>{if(document.activeElement?.name!=='symbol'){ac.open=false;renderAc();}},120);});
    form.addEventListener('keydown',e=>{
      if(e.target.name!=='symbol'||!ac.items.length)return;
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();ac.idx=(ac.idx+(e.key==='ArrowDown'?1:-1)+ac.items.length)%ac.items.length;renderAc();}
      else if(e.key==='Enter'){e.preventDefault();chooseSymbol(ac.items[ac.idx].symbol);}
      else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();ac.open=false;renderAc();}
    },true);
    form.addEventListener('submit',e=>{
      e.preventDefault();
      if(draft.type==='close'&&!draft.symbol){q('invTxPreview').textContent='בחר פוזיציה לסגירה';return;}
      const tx=buildTx(),st=candidateState(tx);
      const errors=E.validate(st,tx,mk);
      if(!Object.keys(errors).length){
        const issue=E.compute(st,mk).issues.find(i=>!calc.issues.some(o=>o.txId===i.txId));
        if(issue)errors[(tx.type==='buy'||tx.type==='sell')?'qty':'date']='השינוי יוצר מכירה ללא אחזקה: '+issue.message;
      }
      form.querySelectorAll('[data-err]').forEach(x=>x.textContent=errors[x.dataset.err]||'');
      if(Object.keys(errors).length){form.querySelector('[data-field="'+Object.keys(errors)[0]+'"] input,[data-field="'+Object.keys(errors)[0]+'"] select')?.focus();return;}
      const again=!editing&&e.submitter&&e.submitter.hasAttribute('data-again');
      const keep={date:tx.date,market:draft.market,currency:draft.currency,from:draft.from},againType=draft.type==='close'?'close':tx.type;
      pf=E.normalize(st);persist();
      if(again){refresh();openTx(againType,null,againType==='close'?{date:keep.date}:keep);toast(TYPE_LABEL[tx.type]+(tx.symbol?' '+tx.symbol:'')+' נשמרה · אפשר להזין את הבאה');return;}
      closeOverlays();refresh();
      if(tx.type==='buy'||tx.type==='sell'){const tr=calc.txInfo[tx.id]?.tradeId;if(tr)ui.open.add(tr);renderLog();}
      toast(editing?'הפעולה עודכנה':'הפעולה נשמרה');
    });
    q('invTxDelete').addEventListener('click',()=>{const id=editing;closeOverlays();removeTx(id);});
    document.querySelectorAll('[data-inv-close]').forEach(b=>b.addEventListener('click',closeOverlays));
    ['invTxOverlay','invSetOverlay'].forEach(id=>q(id).addEventListener('pointerdown',e=>{if(e.target===q(id))closeOverlays();}));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!overlay.hidden||!q('invSetOverlay').hidden)){e.preventDefault();closeOverlays();}});

    // Deleting keeps a one-step undo; nothing is lost silently.
    function removeTx(id){
      const idx=pf.transactions.findIndex(t=>t.id===id);if(idx<0)return;
      const removed=pf.transactions[idx],next={...pf,transactions:pf.transactions.filter(t=>t.id!==id)};
      const broken=E.compute(next,mk).issues.filter(i=>!calc.issues.some(o=>o.txId===i.txId));
      if(broken.length&&!confirm('מחיקת הפעולה תשאיר מכירה בלי אחזקה ('+broken[0].message+'). למחוק בכל זאת?'))return;
      pf=next;persist();refresh();
      toast(TYPE_LABEL[removed.type]+(removed.symbol?' '+removed.symbol:'')+' נמחקה',()=>{pf={...pf,transactions:[...pf.transactions.slice(0,idx),removed,...pf.transactions.slice(idx)]};persist();refresh();toast('המחיקה בוטלה');});
    }
    let toastTimer=null;
    function toast(text,undo){
      // An "undo" in the message is the same step as the button, while it is still the last one.
      if(undo){const top=undos.peek(),own=undo;undo=()=>{if(top!==undefined&&undos.peek()===top)undoLast();else own();};}
      const t=q('invToast');t.querySelector('span').textContent=text;const b=t.querySelector('button');
      b.hidden=!undo;b.onclick=()=>{t.hidden=true;undo&&undo();};t.hidden=false;
      clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},undo?7000:2600);
    }

    function undoLast(){
      if(!undos.back(prev=>{pf=prev;persist();}))return;
      refresh();toast('הפעולה האחרונה בוטלה');
    }
    undos.onChange(n=>{const b=q('invUndo');if(b)b.disabled=!n;});
    window.addEventListener('anav:undo',e=>{if(e.detail?.area==='invest')undoLast();});

    // ---------- settings ----------
    function openSettings(){
      opener=document.activeElement;
      const f=q('invSetForm');
      f.querySelector('.inv-grid').innerHTML=Object.entries(E.MARKETS).map(([k,m])=>field(k,'עמלה לפעולה ב'+m.label+' ('+CUR_LABEL[m.currency]+')',inp(k,pf.settings.fees[k]))).join('');
      q('invSetOverlay').hidden=false;document.body.classList.add('schedule-open');f.querySelector('input')?.focus();
    }
    q('invSetForm').addEventListener('submit',e=>{
      e.preventDefault();const f=e.currentTarget,fees={...pf.settings.fees};let bad=false;
      for(const k of Object.keys(E.MARKETS)){const v=parseNum(f.querySelector('[name="'+k+'"]').value);const err=f.querySelector('[data-err="'+k+'"]');
        if(!(v>=0)){err.textContent='0 או יותר';bad=true;}else{err.textContent='';fees[k]=v;}}
      if(bad)return;
      pf={...pf,settings:{...pf.settings,fees}};persist();closeOverlays();refresh();toast('ברירות המחדל עודכנו. פעולות קיימות לא השתנו.');
    });

    // ---------- formula cards ("?") ----------
    InvestFormula=(key,{FX,fxEq,fxNum})=>{
      if(!calc)return null;
      const perL=periodOf('log'),S=PeriodFilter.slice(calc,pf,perL,E),s=S.summary,u=s.byCurrency.USD,i=s.byCurrency.ILS,X=FX.o('×'),M=FX.o('−'),P=FX.o('+'),PCT=X+FX.n('100%');
      const spec={title:'',lines:[],legend:[],note:''},L=(...r)=>spec.lines.push(...r),D=(t,v,h='')=>spec.legend.push([t,v,h]);
      const both=(a,b)=>[a?money(a,'USD',{signed:true}):'',b?money(b,'ILS',{signed:true}):''].filter(Boolean).join(' · ')||money(0,'USD');
      const closed=S.trades.filter(t=>t.status==='closed'),H=asOf(periodOf('holdings')),perP=periodOf('performance'),B=PeriodFilter.broker(calc.performance.rows,perP);
      const inLog=p=>{if(!p.all)D('תקופה',fxNum(esc(p.label)));};
      if(['net','winRate','legWinRate','legs','fees','avgDays'].includes(key))inLog(perL);else if(['deposits','profit','twr'].includes(key))inLog(perP);else inLog(periodOf('holdings'));
      if(key==='net'){
        spec.title='רווח נטו בעסקאות סגורות';
        L(fxEq('נטו לעסקה',FX.sum(FX.v('תמורת מכירות'),'כל המכירות')+M+FX.sum(FX.v('עלות קניות'),'כל הקניות')),
          fxEq('סה״כ',FX.sum(FX.v('נטו לעסקה'),'עסקאות סגורות')));
        D('עסקאות סגורות',fxNum(String(s.closed)));D('תמורת מכירות',both(u.sellVolume,i.sellVolume),'כולל פתוחות');D('סה״כ נטו',both(u.net,i.net));
        spec.note='תמורת מכירה = כמות × מחיר פחות עמלת המכירה. עלות קנייה = כמות × מחיר ועוד עמלת הקנייה. עסקאות פתוחות לא נכללות. כל מטבע מחושב בנפרד.';
      }else if(key==='winRate'){
        spec.title='אחוז הצלחה (עסקאות שלמות)';
        L(fxEq('אחוז הצלחה',FX.frac(FX.v('עסקאות סגורות ברווח'),FX.v('עסקאות סגורות'))+PCT));
        D('עסקאות סגורות ברווח',fxNum(String(u.wins+i.wins)));D('עסקאות סגורות',fxNum(String(s.closed)));
        spec.note='עסקה היא מהקנייה הראשונה ועד שהכמות חוזרת לאפס, גם אם היו בה כמה קניות ומכירות. היא "ברווח" כשהנטו שלה, אחרי עמלות, גדול מאפס.';
      }else if(key==='legWinRate'||key==='legs'){
        spec.title=key==='legs'?'תוצאה של כל חלק':'הצלחה לפי חלקים';
        L(fxEq('תוצאת חלק',FX.v('תמורת המכירה')+M+FX.v('כמות שנמכרה')+X+FX.v('עלות ממוצעת')));
        if(key==='legWinRate')L(fxEq('הצלחה לפי חלקים',FX.frac(FX.v('מכירות ברווח'),FX.v('כל המכירות'))+PCT));
        D('מכירות ברווח',fxNum(String(s.legWins)));D('מכירות בהפסד',fxNum(String(s.legLosses)));D('כל המכירות',fxNum(String(s.legs)));if(s.multiLegTrades)D('עסקאות בכמה חלקים',fxNum(String(s.multiLegTrades)));
        spec.note='כל מכירה היא חלק של העסקה (סווינג). העלות הממוצעת כוללת את עמלות הקנייה, והתמורה היא אחרי עמלת המכירה, כך שסכום החלקים שווה לרווח הממומש של העסקה.';
      }else if(key==='fees'){
        spec.title='עמלות ששולמו';
        L(fxEq('עמלות',FX.sum(FX.v('עמלה'),'כל הקניות והמכירות')));
        D('בדולרים',money(u.fees,'USD'));D('בשקלים',money(i.fees,'ILS'));
        spec.note='כולל עסקאות פתוחות. העמלות כבר מנוכות מהנטו של כל עסקה.';
      }else if(key==='avgDays'){
        spec.title='ממוצע ימי החזקה';
        L(fxEq('ממוצע',FX.frac(FX.sum(FX.v('ימים מפתיחה לסגירה'),'עסקאות סגורות'),FX.v('עסקאות סגורות'))));
        D('סכום הימים',fxNum(String(closed.reduce((a,t)=>a+t.days,0))));D('עסקאות סגורות',fxNum(String(s.closed)));
        spec.note='ימים קלנדריים, מהקנייה הראשונה ועד המכירה שסגרה את העסקה.';
      }else if(key==='total'){
        spec.title='שווי תיק (₪)';
        L(fxEq('שווי',FX.v('מזומן ₪')+P+FX.v('מזומן $')+X+FX.v('שער')+P+FX.sum(FX.v('כמות')+X+FX.v('מחיר')+X+FX.v('שער'),'כל האחזקות')));
        D('מזומן ₪',money(H.cash.ILS,'ILS'));D('מזומן $',money(H.cash.USD,'USD'));D('שער',fxNum(H.usdIls?String(H.usdIls):'—'),'USDILS');D('שווי',H.totalIls===null?DASH:money(H.totalIls,'ILS'));
        spec.note='לנייר שנסחר בשקלים השער הוא 1. אם חסר מחיר לנייר אחד, השווי לא מוצג, כדי לא להציג סכום חלקי.';
      }else if(key==='unrealized'){
        spec.title='רווח שטרם מומש';
        L(fxEq('לכל נייר',FX.v('כמות')+X+FX.v('מחיר נוכחי')+M+FX.v('עלות')),fxEq('סה״כ',FX.sum(FX.v('לכל נייר'),'האחזקות')));
        spec.note='העלות היא שיטת עלות ממוצעת וכוללת עמלות קנייה. הרווח הופך ל"ממומש" רק במכירה.';
      }else if(key==='deposits'){
        spec.title='הפקדות נטו';
        L(fxEq('הפקדות נטו',FX.sum(FX.v('הפקדה'),'כל ההפקדות')+M+FX.sum(FX.v('משיכה'),'כל המשיכות')));
        D('בשקלים',money(perP.all?calc.netDeposits.ILS:depositsIn(perP,'ILS'),'ILS'));
      }else if(key==='profit'){
        spec.title='רווח / הפסד כספי';
        const last=B.last,base=B.base;
        if(perP.all||!base)L(fxEq('רווח',FX.v('שווי אחרון לפי הברוקר')+M+FX.v('הפקדות נטו')));
        else L(fxEq('רווח',FX.v('שווי בסוף')+M+FX.v('שווי בהתחלה')+M+FX.v('הפקדות נטו בתקופה')));
        if(last){if(!perP.all&&base)D('שווי בהתחלה',money(base.value,'ILS'));D(perP.all||!base?'שווי אחרון':'שווי בסוף',money(last.value,'ILS'));D('הפקדות נטו',money(perP.all?last.netDeposits:B.netDeposits,'ILS'));}
      }else if(key==='twr'){
        spec.title='תשואה מצטברת';
        L(fxEq('שינוי',FX.frac(FX.v('שווי')+M+FX.v('הפקדות מאז הרישום הקודם'),FX.v('שווי קודם'))+M+FX.n('1')),
          fxEq('מצטברת',FX.par(FX.par(FX.n('1')+P+FX.v('שינוי<sub>1</sub>'))+X+FX.par(FX.n('1')+P+FX.v('שינוי<sub>2</sub>'))+X+FX.w('…'))+M+FX.n('1')));
        D('רישומים',fxNum(String(B.rows.length)));
        spec.note='שרשור השינויים בין הרישומים (Time-Weighted Return): הפקדה או משיכה לא נספרות כרווח או כהפסד.';
      }else return null;
      return spec;
    };

    // ---------- page events ----------
    root.addEventListener('click',e=>{
      const el=e.target.closest('[data-act]');if(!el)return;
      const act=el.dataset.act;
      if(act==='add')openTx(el.dataset.type);
      else if(act==='edit')openTx(null,el.dataset.id);
      else if(act==='dup'){const t=pf.transactions.find(x=>x.id===el.dataset.id);if(t){const {id,importKey,source,tradePlan,opening,...rest}=t;openTx(t.type,null,{...rest,date:E.todayIso(),note:'',market:t.symbol?E.instrumentOf(pf,t.symbol).market:undefined});}}
      else if(act==='delete')removeTx(el.dataset.id);
      else if(act==='toggle'){const id=el.dataset.id;ui.open.has(id)?ui.open.delete(id):ui.open.add(id);renderLog();}
      else if(act==='reveal')revealTrade(el.dataset.id);
      else if(act==='period')setPeriod(el.dataset.view,el.dataset.val);
      else if(act==='period-edit'){periodEdit=periodEdit===el.dataset.view?'':el.dataset.view;renderPeriods();q('investView-'+el.dataset.view).querySelector('.inv-period-dates input')?.focus();}
      else if(act==='ui'){ui[el.dataset.key]=el.dataset.val;refresh();}
      else if(act==='sort'){const k=el.dataset.key;ui.sort=ui.sort.key===k?{key:k,dir:-ui.sort.dir}:{key:k,dir:k==='symbol'?1:-1};renderLog();}
      else if(act==='del-snap'){const id=el.dataset.id,i=pf.snapshots.findIndex(s=>s.id===id),rem=pf.snapshots[i];if(i<0)return;pf={...pf,snapshots:pf.snapshots.filter(s=>s.id!==id)};persist();refresh();
        toast('רישום השווי נמחק',()=>{pf={...pf,snapshots:[...pf.snapshots,rem]};persist();refresh();});}
      else if(act==='undo')undoLast();
      else if(act==='import')q('invImportFile').click();
      else if(act==='export-xlsx')exportXlsx();
      else if(act==='backup')downloadBackup();
      else if(act==='damaged-download'){
        const keys=store.copies(),raw=store.isBlocked()?store.raw():store.read(keys[keys.length-1]);
        if(raw!==null){download('anav-portfolio-damaged-'+E.todayIso()+'.txt',new Blob([raw],{type:'text/plain'}));if(store.isBlocked()){store.unblock();refresh();}}
      }
      else if(act==='damaged-seen'){const keys=store.copies();try{localStorage.setItem(NOTICE_KEY,keys[keys.length-1]||'');}catch(_){}placeNotice();}
      else if(act==='restore')q('invRestoreFile').click();
      else if(act==='settings')openSettings();
      else if(act==='prices')refreshPrices(true);
      else if(act==='perf-load')loadPerformanceData();
      else if(act==='fill-fx')fillFx();
      else if(act==='fix-usd')fixUsd(el);
      else if(act==='holdby'){ui.holdBy=el.dataset.val;renderHoldings();}
      else if(act==='instrument')openInstrument(el.dataset.symbol);
      else if(act==='analyze')openTrade(el.dataset.id);
      else if(act==='group-toggle'){const k=el.dataset.symbol;ui.shut.has(k)?ui.shut.delete(k):ui.shut.add(k);renderLog();}
      else if(act==='close-pos'){e.stopPropagation();openTx('close',null,{symbol:el.dataset.symbol});}
      else if(act==='hist-load')loadHistory();
      else if(act==='pattern'){ui.pattern=el.dataset.val;renderAnalysis();}
      if(el.closest('#invMenu'))setMenu(false);
    });
    root.addEventListener('click',()=>saveUi());
    root.addEventListener('change',()=>saveUi());
    root.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-act="toggle"],tr[data-act="analyze"],tr[data-act="group-toggle"]')){e.preventDefault();e.target.click();}
      const bar=e.target.closest?.('.inv-bar-hit[data-act]');if(!bar)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();revealTrade(bar.dataset.id);saveUi();return;}
      const list=[...bar.parentNode.querySelectorAll('.inv-bar-hit')],k=list.indexOf(bar);
      const to={ArrowRight:list[k+1],ArrowLeft:list[k-1],Home:list[0],End:list[list.length-1]}[e.key];
      if(to){e.preventDefault();bar.setAttribute('tabindex','-1');to.setAttribute('tabindex','0');to.focus();}});
    root.addEventListener('input',e=>{if(e.target.id==='invSearch'){ui.search=e.target.value;const pos=e.target.selectionStart;renderLog();const s=q('invSearch');s.focus();s.setSelectionRange(pos,pos);}});
    root.addEventListener('change',e=>{
      const el=e.target;
      if(el.dataset.act==='switch'){ui[el.dataset.key]=el.checked;renderLog();root.querySelector('[data-act="switch"][data-key="'+el.dataset.key+'"]')?.focus();return;}
      if(el.dataset.act==='period-link'){setPeriodLink(el.dataset.view,el.checked);return;}
      if(el.dataset.act==='period-year'){if(el.value)setPeriod(el.dataset.view,el.value);return;}
      if(el.dataset.act==='price'||el.dataset.act==='fx'){
        const v=parseNum(el.value),now=E.todayIso();
        if(el.value.trim()===''){if(el.dataset.act==='price')delete mk.quotes[el.dataset.symbol];else delete mk.fx.USDILS;}
        else if(!(v>0)){el.setCustomValidity('ערך חיובי');el.reportValidity();return;}
        else if(el.dataset.act==='price')mk.quotes[el.dataset.symbol]={price:v,asOf:now,source:'manual'};
        else mk.fx.USDILS={rate:v,asOf:now,source:'manual'};
        persist();refresh();
      }
    });
    root.addEventListener('submit',e=>{
      const f=e.target;
      if(f.dataset.form==='period'){e.preventDefault();const a=f.elements.from.value,b=f.elements.to.value;if(E.isDate(a)&&E.isDate(b))setPeriod(f.dataset.view,'d'+(a<b?a+':'+b:b+':'+a));return;}
      if(f.dataset.form!=='snapshot')return;e.preventDefault();
      const value=parseNum(f.elements.value.value),d=f.elements.date.value,msg=f.querySelector('.inv-form-msg');
      if(!(value>=0)){msg.textContent='שווי לא תקין';return;}
      if(!E.isDate(d)||d>E.todayIso()){msg.textContent='תאריך לא תקין';return;}
      const existing=pf.snapshots.find(s=>s.date===d);
      if(existing&&!confirm('כבר נרשם שווי ל־'+d+'. להחליף אותו?'))return;
      pf={...pf,snapshots:[...pf.snapshots.filter(s=>s.date!==d),{id:E.uid('s'),date:d,value,currency:'ILS',note:''}]};
      persist();refresh();toast('השווי נרשם');
    });
    q('invAdd').addEventListener('click',()=>openTx('buy'));
    const menuBtn=q('invMenuBtn'),menu=q('invMenu');
    function setMenu(open){menu.hidden=!open;menuBtn.setAttribute('aria-expanded',String(open));}
    menuBtn.addEventListener('click',()=>setMenu(menu.hidden));
    document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!e.target.closest('.invest-menu'))setMenu(false);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){setMenu(false);menuBtn.focus();}});
    function activateView(v){q('investTab-'+v)?.click();}
    // Show a trade in the log: opened, scrolled to and marked. A filter or search that hides it is cleared first.
    function revealTrade(id){
      const row=()=>q('investBody-log').querySelector('tr.inv-trade[data-id="'+id+'"]');
      activateView('log');ChartTip.hide();
      ui.logMode='trades';ui.open.add(id);ui.shut.delete(calc.trades.find(t=>t.id===id)?.symbol);renderLog();
      if(!row()){ui.filter='all';ui.search='';renderLog();}
      if(!row()&&!periodOf('log').all){setPeriod('log','all');}
      const tr=row();if(!tr)return;
      tr.classList.add('is-found');
      tr.focus({preventScroll:true});
      tr.scrollIntoView({block:'start',inline:'nearest',behavior:motionAllowed()?'smooth':'auto'});
    }
    // Charts measure their container; redraw when a view becomes visible or the window size changes.
    window.addEventListener('anav:invest-view',e=>{if(calc)refresh();if(e.detail?.area==='invest')autoPrices();});

    // ---------- another tab saved ----------
    window.addEventListener('storage',e=>{
      if(e.key===MK_KEY&&e.newValue){mk=normalizeMarket(readJson(MK_KEY));if(calc)refresh();return;}
      if(e.key!==PF_KEY)return;
      const next=store.sync(pf);if(!next)return;
      pf=next;undos.reset(pf);q('invToast').hidden=true; // an open "undo" was made for the older state
      if(calc)refresh();
    });

    // ---------- market prices ----------
    const ago=iso=>{const t=Date.parse(iso);if(!Number.isFinite(t))return '';const m=Math.round((Date.now()-t)/6e4);
      return m<1?'עכשיו':m<60?'לפני '+m+' דק׳':m<24*60?'לפני '+Math.round(m/60)+' שע׳':date(new Date(t).toISOString().slice(0,10));};
    // "Coinbase · לפני 3 דק׳", "ECB · 24/11/26", "ידני · 20/11/26", with a stale mark when a provider price is too old.
    function srcLabel(qt,kind){
      if(!qt)return 'חסר';
      const s=MarketData.SOURCES[qt.source]||{label:qt.source};
      const when=qt.source==='ecb'||/^\d{4}-\d{2}-\d{2}$/.test(qt.asOf||'')?date(qt.asOf):qt.asOf?ago(qt.asOf):'תאריך לא ידוע';
      const stale=MarketData.isStale(qt,kind,Date.now());
      return '<span'+(stale?' class="inv-stale" title="המחיר ישן. כדאי לרענן או לבדוק את המקור."':' title="'+esc(s.note||'')+'"')+'>'+esc(s.label)+' · '+when+(stale?' · ישן':'')+'</span>';
    }
    let priceJob=null,priceMsg='',lastAuto=0;
    function priceBar(){
      const sp=mk.stockProvider,hasStocks=calc.holdings.some(h=>MarketData.kindOf(h.symbol,h.market)==='stock');
      const stockLine=!hasStocks?'':sp?.available?'מניות: '+esc((MarketData.SOURCES[sp.provider]||{label:sp.provider}).label):'מניות: עדיין אין ספק מחירים מחובר, ולכן המחירים ידניים';
      return '<div class="inv-pricebar" role="status"><span>'+(priceJob?'מעדכן מחירים…':mk.lastRefresh?'רענון אחרון '+ago(mk.lastRefresh):'המחירים עוד לא רועננו')+'</span>'+
        '<span class="inv-muted">קריפטו: Coinbase · דולר: ECB'+(stockLine?' · '+stockLine:'')+'</span>'+(priceMsg?'<span class="inv-neg">'+esc(priceMsg)+'</span>':'')+
        '<button type="button" class="invest-btn" data-act="prices"'+(priceJob?' disabled':'')+'>רענון מחירים</button></div>';
    }
    async function refreshPrices(force){
      if(priceJob)return priceJob;
      const symbols=calc.holdings.map(h=>h.symbol);
      priceMsg='';
      priceJob=(async()=>{
        renderHoldings();
        try{
          const r=await MarketData.refresh(pf,mk,{symbols,force});
          mk=normalizeMarket(r.market);persist();
          const f=r.report.failed;
          if(f.length)priceMsg='לא התקבל מחיר עבור: '+f.join(', ')+'. מוצג המחיר האחרון שנשמר.';
        }catch(e){priceMsg='עדכון המחירים נכשל. מוצגים המחירים האחרונים שנשמרו.';}
        finally{priceJob=null;refresh();}
      })();
      return priceJob;
    }
    // Automatic refresh when the investments area is open, at most once a minute; prices that are still fresh are skipped.
    function autoPrices(){
      if(root.hidden||Date.now()-lastAuto<6e4||!calc||(!calc.holdings.length&&mk.fx.USDILS))return;
      lastAuto=Date.now();refreshPrices(false);
    }
    let rz=null;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!root.hidden&&calc)refresh();},150);});

    // ---------- backup / restore ----------
    function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);}
    function downloadBackup(){
      const data={format:'anav-portfolio-backup',version:1,exportedAt:new Date().toISOString(),portfolio:pf,market:mk};
      download('anav-portfolio-'+E.todayIso()+'.json',new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
    }
    // v074: also takes the investments part of a whole-site backup. mode: 'ask' (default), 'check' (validate and count only), 'apply'.
    function restoreBackup(data,mode='ask'){
      if(data?.format==='anav-site-backup')data=data.portfolio;
      if(data?.format!=='anav-portfolio-backup')throw Error('זה לא קובץ גיבוי של תיק ההשקעות');
      const next=E.normalize(data.portfolio),count={transactions:next.transactions.length,snapshots:next.snapshots.length};
      if(mode==='check')return count;
      if(mode==='ask'&&!confirm('לשחזר '+count.transactions+' פעולות ו־'+count.snapshots+' רישומי שווי? הנתונים הנוכחיים יוחלפו (עותק שלהם נשמר בדפדפן).'))return null;
      try{localStorage.setItem(PREV_KEY,JSON.stringify({savedAt:new Date().toISOString(),portfolio:pf,market:mk}));}catch(_){}
      pf=next;mk=normalizeMarket(data.market);persist();refresh();
      return count;
    }
    q('invRestoreFile').addEventListener('change',async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      try{if(restoreBackup(JSON.parse(await file.text())))toast('הגיבוי שוחזר');}
      catch(err){toast('השחזור נכשל: '+(err.message||'קובץ לא תקין'));}
    });

    // ---------- performance computed from daily history (v053) ----------
    function fxRange(){const t=E.ordered(pf.transactions);if(!t.length)return null;return {from:TradeAnalysis.addDays(t[0].date,-10),to:E.todayIso()};}
    async function loadFx(){
      const w=fxRange();if(!w)return;const e=hist.USDILS;
      if(MarketData.covers(e,w.from,w.to,w.to,Date.now()))return;
      try{
        const h=await MarketData.providers.fxHistory(w.from,w.to,fetch.bind(window));
        hist.USDILS={from:w.from,to:w.to,fetchedAt:new Date().toISOString(),source:'ecb',error:null,bars:MarketData.mergeBars(e?.bars,Object.entries(h).map(([d,r])=>[d,r,r,r,r]))};
        saveHist();
      }catch(_){hs.msg='טעינת שערי הדולר ההיסטוריים נכשלה.';}
    }
    async function loadPerformanceData(){await loadFx();renderHistViews();renderPerformance();await loadHistory();renderHistViews();renderPerformance();}
    function renderComputed(box,toggle,per){
      const r=DailyPerformance.compute(pf,hist,{today:E.todayIso()});
      const want=needs(),syms=Object.keys(want),noHist=syms.filter(s=>!hasHist(s,want[s])),w=fxRange();
      const fxOk=w&&MarketData.covers(hist.USDILS,w.from,w.to,w.to,Date.now());
      const missingNames=Object.entries(r.missing).sort((a,b)=>b[1]-a[1]).map(([s,n])=>(s==='USDILS'?'שער דולר':s)+' ('+n+')');
      let h=toggle+'<div class="inv-pricebar" role="status"><span>ימים מחושבים: '+r.complete+' מתוך '+r.days+'</span>'+
        (hs.running?'<span>טוען היסטוריה '+hs.done+'/'+hs.total+'</span>':'')+
        (missingNames.length?'<span class="inv-muted" title="ימים שבהם חסר מחיר לנייר מוחזק או שער דולר">חסר: '+esc(missingNames.slice(0,6).join(', '))+(missingNames.length>6?'…':'')+'</span>':'')+
        (hs.msg?'<span class="inv-neg">'+esc(hs.msg)+'</span>':'')+
        '<button type="button" class="invest-btn" data-act="perf-load"'+(hs.running||(!noHist.length&&fxOk)?' disabled':'')+'>'+(!noHist.length&&fxOk?'הנתונים עדכניים':'טעינת מחירים ושערים')+'</button></div>';
      const from=per.all?'':per.from;   // v102: the range comes from the period picker only
      const view=r.rows.filter(x=>x.date>=from&&x.date<=per.to);
      const full=view.filter(x=>x.value!==null),last=full[full.length-1];
      const lastD=[...view].reverse().find(x=>x.daily!==null);
      let twr=null;for(const x of per.all?view.slice(1):view)if(x.daily!==null)twr=((twr===null?1:1+twr/100)*(1+x.daily/100)-1)*100;
      const prevOf=d=>{const i=r.rows.findIndex(x=>x.date===d);for(let j=i-1;j>=0;j--)if(r.rows[j].value!==null)return r.rows[j].date;return null;};
      h+='<div class="invest-kpis">'+
        kpi('שווי מחושב',last?viewIls(last.value):DASH,last?'לסגירת '+date(last.date):'אין עדיין נתונים')+
        kpi('שינוי יומי אחרון',lastD?pct(lastD.daily,{signed:true}):DASH,lastD?date(lastD.date)+' מול '+date(prevOf(lastD.date)):'')+
        kpi('תשואה לתקופה',pct(twr,{signed:true}),view.length>full.length?'<span class="inv-stale">רק מימים מלאים: '+full.length+' מתוך '+view.length+'</span>':'שרשור השינויים היומיים, בלי הפקדות')+
        kpi('ימים חסרים',num(view.length-full.length),'לא מחושבים ולא מוצגים כאפס')+'</div>';
      h+=full.length>=2?computedChart(view,calc.performance.rows.filter(x=>x.date>=from&&x.date<=per.to)):empty(ICON.line,r.days?'אין מספיק ימים מלאים בטווח':'אין עדיין היסטוריה','לחץ "טעינת מחירים ושערים". הערך היומי נבנה מהפעולות, ממחירי הסגירה ומשער הדולר היומי.');
      h+='<p class="inv-foot">שווי יומי = כמות × מחיר סגירה (× שער דולר לנכס דולרי) + מזומן בשקלים + מזומן בדולרים × שער. <b>שינוי יומי</b> = סגירת יום המסחר מול יום המסחר הקודם שיש לו ערך מלא, אחרי ניטרול הפקדות ומשיכות. מניות ארה״ב לפי סגירת המסחר בניו יורק, קריפטו לפי יום UTC, דולר לפי שער ECB היומי (עד '+DailyPerformance.FX_CARRY_DAYS+' ימים אחורה). מחיר חסר ממולא ממחיר קודם של עד '+DailyPerformance.CARRY_DAYS+' ימים; מעבר לזה היום לא מחושב. נקודות כתומות: רישומי השווי מהברוקר, להשוואה.</p>';
      box.innerHTML=h;
    }
    function computedChart(rows,snaps){
      const W=Math.max(320,(q('investBody-performance').clientWidth||800)-2),H=230,B=64,L=56,R=10,T=12;
      const full=rows.filter(r=>r.value!==null);
      const vals=[...full.map(r=>r.value),...snaps.map(s=>s.value)],min=Math.min(...vals),max=Math.max(...vals),span=max-min||1;
      const t0=Date.parse(rows[0].date),t1=Date.parse(rows[rows.length-1].date),ts=t1-t0||1;
      const X=d=>L+(Date.parse(d)-t0)/ts*(W-L-R),Y=v=>T+(1-(v-min)/span)*(H-T-22);
      let path='',pen=false;for(const r of rows){if(r.value===null){pen=false;continue;}path+=(pen?'L':'M')+X(r.date).toFixed(1)+' '+Y(r.value).toFixed(1)+' ';pen=true;}
      const ticks=[0,1,2,3].map(i=>min+span*i/3);
      const dates=[rows[0],rows[Math.floor(rows.length/2)],rows[rows.length-1]];
      const dmax=Math.max(.5,...rows.map(r=>Math.abs(r.daily||0)));
      const bw=Math.max(1,Math.min(8,(W-L-R)/rows.length*.7)),bmid=H+B/2;
      const bars=rows.filter(r=>r.daily!==null).map(r=>{const hh=Math.abs(r.daily)/dmax*(B/2-6);return '<rect x="'+(X(r.date)-bw/2).toFixed(1)+'" y="'+(r.daily>=0?bmid-hh:bmid).toFixed(1)+'" width="'+bw.toFixed(1)+'" height="'+Math.max(.8,hh).toFixed(1)+'" class="'+(r.daily>=0?'inv-bar-pos':'inv-bar-neg')+'"/>';}).join('');
      const dots=snaps.filter(s=>Date.parse(s.date)>=t0&&Date.parse(s.date)<=t1).map(s=>'<circle cx="'+X(s.date).toFixed(1)+'" cy="'+Y(s.value).toFixed(1)+'" r="2.6" class="inv-dot-broker"/>').join('');
      const broker=Object.fromEntries(snaps.map(s=>[s.date,s.value]));
      return '<figure class="inv-chart inv-equity"><figcaption><span><i class="inv-key inv-key-value"></i>שווי מחושב</span><span><i class="inv-key inv-key-broker"></i>רישום ברוקר</span><span><i class="inv-key inv-key-bar"></i>שינוי יומי %</span></figcaption>'+
        '<svg viewBox="0 0 '+W+' '+(H+B)+'" role="img" aria-label="שווי התיק המחושב לאורך זמן" dir="ltr">'+
        ticks.map(v=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" class="inv-grid"/><text x="'+(L-6)+'" y="'+(Y(v)+3).toFixed(1)+'" class="inv-tick" text-anchor="end">'+compact(v,'ILS')+'</text>').join('')+
        dates.map((r,i)=>'<text x="'+X(r.date).toFixed(1)+'" y="'+(H-6)+'" class="inv-tick" text-anchor="'+['start','middle','end'][i]+'">'+r.date.slice(8,10)+'/'+r.date.slice(5,7)+'/'+r.date.slice(2,4)+'</text>').join('')+
        '<path d="'+path+'" class="inv-line-value"/>'+dots+'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+bmid+'" y2="'+bmid+'" class="inv-axis"/>'+bars+
        dayHits(rows,X,Y,L,W-R,H+B,r=>[['שווי מחושב',viewIls(r.value)],broker[r.date]===undefined?null:['רישום ברוקר',viewIls(broker[r.date])],r.daily===null?null:['שינוי יומי',pct(r.daily,{signed:true})]])+'</svg></figure>';
    }
    // Dollar rate on each trade date (ECB), for shekel profit with the split between stock and dollar.
    async function ecbRates(dates){
      const ds=[...new Set(dates)].sort();if(!ds.length)return {};
      const h=await MarketData.providers.fxHistory(TradeAnalysis.addDays(ds[0],-7),ds[ds.length-1],fetch.bind(window));
      const days=Object.keys(h).sort(),out={};
      for(const d of ds){let best=null;for(const x of days){if(x<=d)best=x;else break;}if(best)out[d]=h[best];}
      return out;
    }
    async function fillFx(){
      const list=pf.transactions.filter(t=>(t.type==='buy'||t.type==='sell')&&!t.fxRate&&E.instrumentOf(pf,t.symbol).currency==='USD');
      if(!list.length){toast('לכל פעולות הדולר כבר יש שער');return;}
      let rates;try{rates=await ecbRates(list.map(t=>t.date));}catch(_){toast('טעינת השערים נכשלה');return;}
      const ok=list.filter(t=>rates[t.date]);
      if(!ok.length){toast('לא נמצאו שערים לתאריכים האלה');return;}
      if(!confirm('למלא שער דולר של ECB ב־'+ok.length+' פעולות דולריות שאין להן שער? הרווח בשקלים יחושב לפיו, ויסומן כשער ECB. אפשר לבטל מיד אחר כך.'))return;
      const before=pf,ids=new Map(ok.map(t=>[t.id,rates[t.date]]));
      pf={...pf,transactions:pf.transactions.map(t=>ids.has(t.id)?{...t,fxRate:ids.get(t.id),fxSource:'ecb'}:t)};
      persist();refresh();toast('מולאו שערים ל־'+ok.length+' פעולות',()=>{pf=before;persist();refresh();toast('המילוי בוטל');});
    }

    // ---------- instrument details: name, sector, asset type (used for breakdowns) ----------
    document.body.insertAdjacentHTML('beforeend','<datalist id="invSectors"></datalist><div class="tool-overlay inv-overlay" id="invInsOverlay" hidden><section class="tool-dialog inv-dialog" role="dialog" aria-modal="true" aria-labelledby="invInsTitle">'+
      '<header class="tool-head"><div><h2 id="invInsTitle">פרטי נייר</h2><p>משמשים לפילוח התיק. לא משנים חישובים.</p></div><button type="button" class="tool-close" data-ins-close aria-label="סגירה">×</button></header>'+
      '<form class="tool-content inv-form" id="invInsForm"><div class="inv-grid"></div><div class="inv-form-actions"><button type="submit" class="tool-primary">שמירה</button><button type="button" class="inv-ghost" data-ins-close>ביטול</button></div></form></section></div>');
    let insSymbol=null;
    function openInstrument(symbol){
      insSymbol=symbol;opener=document.activeElement;
      const i=E.instrumentOf(pf,symbol);
      q('invInsTitle').textContent='פרטי '+symbol;
      q('invSectors').innerHTML=[...new Set(Object.values(pf.instruments).map(x=>x.sector).filter(Boolean))].sort().map(x=>'<option value="'+esc(x)+'">').join('');
      q('invInsForm').querySelector('.inv-grid').innerHTML=field('name','שם',inp('name',i.name,'type="text" maxlength="80"'))+
        field('sector','סקטור',inp('sector',i.sector,'type="text" list="invSectors" maxlength="40" placeholder="טכנולוגיה"'))+
        field('kind','סוג נכס','<select name="kind"><option value="">לא מוגדר</option>'+Object.entries(KIND_LABEL).map(([k,l])=>'<option value="'+k+'"'+(i.kind===k?' selected':'')+'>'+l+'</option>').join('')+'</select>');
      q('invInsOverlay').hidden=false;document.body.classList.add('schedule-open');q('invInsForm').querySelector('input')?.focus();
    }
    function closeInstrument(){q('invInsOverlay').hidden=true;document.body.classList.remove('schedule-open');insSymbol=null;opener?.focus?.();}
    q('invInsOverlay').addEventListener('click',e=>{if(e.target.closest('[data-ins-close]'))closeInstrument();});
    q('invInsOverlay').addEventListener('pointerdown',e=>{if(e.target===q('invInsOverlay'))closeInstrument();});
    q('invInsForm').addEventListener('submit',e=>{
      e.preventDefault();if(!insSymbol)return;
      const f=e.currentTarget,cur=E.instrumentOf(pf,insSymbol);
      const next={...cur,symbol:insSymbol,name:f.elements.name.value.trim().slice(0,80),sector:f.elements.sector.value.trim().slice(0,40),kind:f.elements.kind.value};
      pf={...pf,instruments:{...pf.instruments,[insSymbol]:next}};persist();closeInstrument();refresh();toast('פרטי '+next.symbol+' נשמרו');
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!q('invInsOverlay').hidden){e.preventDefault();closeInstrument();}});

    // ---------- Excel import: preview first, then one confirmed write with undo ----------
    document.body.insertAdjacentHTML('beforeend','<div class="tool-overlay inv-overlay" id="invImpOverlay" hidden><section class="tool-dialog inv-dialog inv-import" role="dialog" aria-modal="true" aria-labelledby="invImpTitle">'+
      '<header class="tool-head"><div><h2 id="invImpTitle">ייבוא מאקסל</h2><p id="invImpSub"></p></div><button type="button" class="tool-close" data-imp-close aria-label="סגירה">×</button></header>'+
      '<div class="tool-content inv-imp-body" id="invImpBody"></div>'+
      '<footer class="inv-imp-foot"><span id="invImpSum" aria-live="polite"></span><button type="button" class="inv-ghost" data-imp-close>ביטול</button><button type="button" class="tool-primary" id="invImpGo">ייבוא</button></footer></section></div>');
    const STATUS={new:['חדש','inv-st-new'],dup:['קיים','inv-st-dup'],error:['שגיאה','inv-st-err'],conflict:['התנגשות','inv-st-warn'],skip:['דילוג','inv-st-dup']};
    let imp=null;
    q('invImportFile').addEventListener('change',async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      try{await openImport(file.name,await file.arrayBuffer());}
      catch(err){toast('לא הצלחתי לקרוא את הקובץ: '+(err.message||err));}
    });
    async function openImport(name,buffer){
      opener=document.activeElement;
      const wb=ExcelImport.readWorkbook(await ExcelImport.unzip(buffer));
      imp={file:name,plan:ExcelImport.plan(pf,wb,mk),active:0,filter:'all'};
      imp.active=Math.max(0,imp.plan.sheets.findIndex(s=>s.kind));
      renderImport();q('invImpOverlay').hidden=false;document.body.classList.add('schedule-open');q('invImpGo').focus();
    }
    function impCell(sh,r){
      const x=r.excel||{},rec=r.record||{};
      if(sh.kind==='trades')return [rec.date?date(rec.date):esc(x.date),esc(x.type),rec.symbol?sym(rec.symbol):esc(x.symbol),num(x.qty),num(x.price),rec.fee!==undefined?num(rec.fee):DASH];
      if(sh.kind==='cashflows')return [rec.date?date(rec.date):esc(x.date),esc(x.type),'',num(x.amount),'',''];
      if(sh.kind==='equity')return [rec.date?date(rec.date):esc(x.date),'','',num(x.value,2),'',''];
      return ['',rec.fx?'שער דולר':'מחיר',esc(x.symbol),num(x.price,4),'',''];
    }
    function renderImport(){
      const P=imp.plan,sheets=P.sheets;
      q('invImpSub').textContent=imp.file+' · שום דבר לא נשמר עד שלוחצים "ייבוא", ואפשר לבטל גם אחרי.';
      let h='<div class="inv-imp-sheets" role="list">';
      sheets.forEach((sh,i)=>{
        const c=ExcelImport.counts(sh),on=sh.include!==false;
        const chips=sh.kind?'<span class="inv-imp-counts">'+(c.new?'<i class="inv-st-new">'+c.new+' חדשות</i>':'')+(c.dup?'<i class="inv-st-dup">'+c.dup+' קיימות</i>':'')+(c.conflict?'<i class="inv-st-warn">'+c.conflict+' התנגשויות</i>':'')+(c.error?'<i class="inv-st-err">'+c.error+' שגיאות</i>':'')+(c.skip?'<i class="inv-st-dup">'+c.skip+' דילוג</i>':'')+'</span>':'';
        h+='<div class="inv-imp-sheet'+(i===imp.active?' is-active':'')+(sh.kind?'':' is-off')+(on?'':' is-excluded')+'" role="listitem">'+
          (sh.kind?'<label class="inv-imp-check" title="לכלול בייבוא"><input type="checkbox" data-imp-include="'+i+'"'+(on?' checked':'')+'><span class="inv-sr">לייבא את '+esc(sh.name)+'</span></label>':'')+
          '<button type="button" class="inv-imp-sheet-btn" data-imp-sheet="'+i+'"'+(sh.kind?'':' disabled')+'><strong>'+esc(sh.name)+'</strong><small>'+(sh.kind?sh.label:'לא זוהה, לא ייובא')+'</small>'+chips+'</button></div>';
      });
      h+='</div>';
      const sh=sheets[imp.active];
      if(sh&&sh.kind){
        if(sh.notes.length)h+='<ul class="inv-imp-notes">'+sh.notes.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>';
        const c=ExcelImport.counts(sh);
        h+='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="סינון שורות">'+
          [['all','הכול ('+sh.rows.length+')'],['new','חדשות ('+c.new+')'],['problem','לבדיקה ('+(c.error+c.conflict)+')'],['dup','קיימות ('+(c.dup+c.skip)+')']].map(([k,l])=>'<button type="button" class="inv-chip" data-imp-filter="'+k+'" aria-pressed="'+(imp.filter===k)+'">'+l+'</button>').join('')+'</div></div>';
        const rows=sh.rows.filter(r=>imp.filter==='all'||(imp.filter==='new'&&r.status==='new')||(imp.filter==='problem'&&(r.status==='error'||r.status==='conflict'))||(imp.filter==='dup'&&(r.status==='dup'||r.status==='skip')));
        const heads=sh.kind==='trades'?['תאריך','סוג','נייר','כמות','מחיר','עמלה']:sh.kind==='cashflows'?['תאריך','סוג','','סכום','','']:sh.kind==='equity'?['תאריך','','','שווי','','']:['','','נייר','מחיר','',''];
        h+=rows.length?'<div class="inv-table-wrap inv-imp-table"><table class="inv-table"><thead><tr><th>שורה</th>'+heads.map(x=>'<th>'+x+'</th>').join('')+'<th>מצב</th><th>הערה</th></tr></thead><tbody>'+
          rows.slice(0,400).map(r=>{const st=STATUS[r.status]||STATUS.skip;return '<tr><td>'+num(r.row)+'</td>'+impCell(sh,r).map(x=>'<td>'+(x||'')+'</td>').join('')+'<td><span class="inv-st '+st[1]+'">'+st[0]+'</span></td><td class="inv-note">'+esc([r.message,r.note].filter(Boolean).join(' · '))+'</td></tr>';}).join('')+
          '</tbody></table></div>'+(rows.length>400?'<p class="inv-none">מוצגות 400 השורות הראשונות מתוך '+rows.length+'.</p>':''):'<p class="inv-none">אין שורות בסינון הזה.</p>';
      }
      q('invImpBody').innerHTML=h;
      const c=ExcelImport.merge(pf,P).counts;
      const parts=[c.transactions&&c.transactions+' פעולות',c.snapshots&&c.snapshots+' רישומי שווי',c.prices&&c.prices+' מחירים'].filter(Boolean);
      q('invImpSum').textContent=parts.length?'ייובאו: '+parts.join(', '):'אין שורות חדשות לייבוא';
      q('invImpGo').disabled=!parts.length;
    }
    q('invImpOverlay').addEventListener('click',e=>{
      const s=e.target.closest('[data-imp-sheet]');if(s){imp.active=+s.dataset.impSheet;imp.filter='all';renderImport();return;}
      const f=e.target.closest('[data-imp-filter]');if(f){imp.filter=f.dataset.impFilter;renderImport();return;}
      if(e.target.closest('[data-imp-close]'))closeImport();
    });
    q('invImpOverlay').addEventListener('change',e=>{
      const i=e.target.dataset.impInclude;if(i===undefined)return;
      imp.plan.sheets[+i].include=e.target.checked;ExcelImport.revalidate(pf,imp.plan);renderImport();
    });
    q('invImpOverlay').addEventListener('pointerdown',e=>{if(e.target===q('invImpOverlay'))closeImport();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!q('invImpOverlay').hidden){e.preventDefault();closeImport();}});
    function closeImport(){q('invImpOverlay').hidden=true;document.body.classList.remove('schedule-open');imp=null;opener?.focus?.();}
    q('invImpGo').addEventListener('click',()=>{
      if(!imp)return;
      const m=ExcelImport.merge(pf,imp.plan),before={pf,mk:JSON.parse(JSON.stringify(mk))};
      try{localStorage.setItem(PREV_KEY,JSON.stringify({savedAt:new Date().toISOString(),reason:'import',portfolio:pf,market:mk}));}catch(_){}
      pf=E.normalize(m.state);
      // Prices from the sheet never replace a price already entered on the site.
      for(const [sy,price] of Object.entries(m.quotes))if(!mk.quotes[sy])mk.quotes[sy]={price,asOf:'',source:'excel'};
      if(m.fx&&!mk.fx.USDILS)mk.fx.USDILS={rate:m.fx,asOf:'',source:'excel'};
      persist();closeImport();refresh();
      const c=m.counts;
      toast('יובאו '+c.transactions+' פעולות ו־'+c.snapshots+' רישומי שווי',()=>{pf=before.pf;mk=before.mk;persist();refresh();toast('הייבוא בוטל');});
    });

    // ---------- trade analysis (v051): history, patterns, per-trade detail and trade plan ----------
    const HIST_KEY='anav.history.v1';
    let hist=(()=>{const h=readJson(HIST_KEY);return h&&typeof h==='object'?h:{};})();
    const hs={running:false,done:0,total:0,waitUntil:0,msg:''};
    const stockCalls=[];
    const sleep=ms=>new Promise(r=>setTimeout(r,ms));
    // Wait for the provider limit with a live countdown in the status bar.
    async function waitLimit(until){
      hs.waitUntil=until;renderAnalysis();
      const tick=setInterval(()=>{const el=q('invHistWait');if(el)el.textContent=Math.max(0,Math.ceil((hs.waitUntil-Date.now())/1000));},1000);
      try{await sleep(Math.max(0,until-Date.now()));}finally{clearInterval(tick);hs.waitUntil=0;}
    }
    function saveHist(){try{localStorage.setItem(HIST_KEY,JSON.stringify(hist));}catch(_){hs.msg='אין מקום בדפדפן לשמירת ההיסטוריה. חלק מהניתוח יחושב מחדש בכל טעינה.';}}
    // The free provider plan allows 8 requests a minute; stay under it and show the wait instead of failing.
    async function throttle(){
      for(;;){
        const now=Date.now();while(stockCalls.length&&now-stockCalls[0]>60000)stockCalls.shift();
        if(stockCalls.length<7){stockCalls.push(now);hs.waitUntil=0;return;}
        await waitLimit(stockCalls[0]+60500);
      }
    }
    // One request per symbol, covering every trade in that symbol.
    function needs(){
      const today=E.todayIso(),by={};
      for(const t of calc.trades){const w=TradeAnalysis.windowFor(t,today,ui.customDays);const x=by[t.symbol];by[t.symbol]=x?{from:x.from<w.from?x.from:w.from,to:x.to>w.to?x.to:w.to}:w;}
      return by;
    }
    const hasHist=(s,w)=>MarketData.covers(hist[s],w.from,w.to,E.todayIso(),Date.now());
    async function loadHistory(symbols){
      if(hs.running)return;
      const want=needs(),list=(symbols||Object.keys(want)).filter(s=>want[s]&&!hasHist(s,want[s]));
      hs.running=true;hs.done=0;hs.total=list.length;hs.msg='';renderHistViews();
      for(const s of list){
        const w=want[s],ins=E.instrumentOf(pf,s),e=hist[s];
        const from=e&&e.from&&e.from<w.from&&e.bars?.length?e.from:w.from,to=w.to;
        try{
          if(MarketData.kindOf(s,ins.market)==='stock')await throttle();
          let r;
          try{r=await MarketData.fetchHistory(s,ins.market,from,to,{});}
          catch(err){if(!err.rateLimit)throw err;stockCalls.length=0;for(let i=0;i<7;i++)stockCalls.push(Date.now());await waitLimit(Date.now()+61000);r=await MarketData.fetchHistory(s,ins.market,from,to,{});}
          hist[s]={from,to,fetchedAt:new Date().toISOString(),source:r.source,error:r.error||null,bars:MarketData.mergeBars(e?.bars,r.bars)};
        }catch(err){
          if(err.notConfigured){hs.msg='ספק מחירי המניות לא מחובר, ולכן אין היסטוריה למניות.';break;}
          // A network failure is temporary: keep what we had and try again next time.
          if(err instanceof TypeError||/fetch|network/i.test(String(err.message))){hs.msg='חלק מהבקשות נכשלו בגלל תקלת רשת. אפשר לנסות שוב.';hs.done++;continue;}
          hist[s]={...(e||{}),from:e?.from||from,to:e?.to||to,fetchedAt:new Date().toISOString(),error:String(err.message||err),bars:e?.bars||[]};
        }
        hs.done++;saveHist();renderHistViews();
      }
      hs.running=false;hs.waitUntil=0;saveHist();renderHistViews();
    }
    // Both screens that depend on history show the progress.
    function renderHistViews(){pastCache={};renderHoldings();renderAnalysis();if(ui.perfSource==='computed')renderPerformance();}
    function analyses(list){
      const byId=Object.fromEntries(pf.transactions.map(t=>[t.id,t])),today=E.todayIso();
      return (list||calc.trades).map(t=>TradeAnalysis.analyze(t,t.txIds.map(id=>byId[id]).filter(Boolean),hist[t.symbol]?.bars||[],{today,customDays:ui.customDays}));
    }
    const EXIT_LABEL={target:'יצאה ביעד',stop:'יצאה בסטופ','below-stop':'יצאה מתחת לסטופ','before-target':'יצאה לפני היעד','above-stop':'יצאה מעל הסטופ','no-levels':'בלי יעד וסטופ'};
    const HOLD_LABEL={shorter:'קצרה מהמתוכנן',longer:'ארוכה מהמתוכנן','as-planned':'לפי התכנון','over-plan':'פתוחה מעבר לתכנון','within-plan':'פתוחה, בתוך התכנון'};
    const P=TradeAnalysis.PATTERNS;
    function renderAnalysis(){
      const box=q('investBody-analysis');if(!box||!calc)return;
      if(!calc.trades.length){box.innerHTML=empty(ICON.line,'אין עדיין עסקאות לניתוח','הניתוח נבנה מהעסקאות בלוג ומנרות מחיר יומיים.');return;}
      const per=periodOf('analysis'),list=analyses(calc.trades.filter(t=>PeriodFilter.tradeIn(per,t))),sum=TradeAnalysis.summarize(list),want=needs();
      const syms=Object.keys(want),have=syms.filter(s=>hasHist(s,want[s])&&hist[s]?.bars?.length),errs=syms.filter(s=>hist[s]?.error);
      const wait=hs.waitUntil>Date.now()?Math.ceil((hs.waitUntil-Date.now())/1000):0;
      let h='<div class="inv-pricebar" role="status"><span>היסטוריה יומית: '+have.length+' מתוך '+syms.length+' ניירות</span>'+
        (hs.running?'<span>טוען '+hs.done+'/'+hs.total+(wait?' · ממתין <b id="invHistWait">'+wait+'</b> שנ׳ למגבלת הספק (8 בקשות לדקה בתוכנית החינמית)':'')+'</span>':'')+
        (errs.length?'<span class="inv-muted" title="'+esc(errs.map(s=>s+': '+hist[s].error).join('\n'))+'">ללא היסטוריה: '+errs.map(esc).join(', ')+'</span>':'')+
        (hs.msg?'<span class="inv-neg">'+esc(hs.msg)+'</span>':'')+
        '<button type="button" class="invest-btn" data-act="hist-load"'+(hs.running||have.length===syms.length?' disabled':'')+'>'+(have.length===syms.length?'ההיסטוריה עדכנית':'טעינת היסטוריה')+'</button></div>';
      const avgAfter=k=>sum.after[k]?pct(sum.after[k].pct,{signed:true}):DASH;
      h+='<div class="invest-kpis">'+
        kpi('עלייה מרבית בזמן ההחזקה',pct(sum.avgMfe,{signed:true,d:1}),'ממוצע לעסקאות סגורות, לפי הגבוה היומי')+
        kpi('ירידה מרבית בזמן ההחזקה',pct(sum.avgMae,{signed:true,d:1}),'ממוצע, לפי הנמוך היומי')+
        kpi('אחרי היציאה (ממוצע)','<i class="inv-multi">'+[['d1','יום'],['w1','שבוע'],['m1','חודש']].map(([k,l])=>'<b>'+avgAfter(k)+'<em>'+l+'</em></b>').join('')+'</i>')+
        kpi('עסקאות עם היסטוריה','<i class="inv-one">'+num(sum.withHistory)+' מתוך '+num(sum.closed)+'</i>','עסקאות סגורות')+'</div>';
      h+='<div class="inv-toolbar"><div class="inv-chips inv-patterns" role="group" aria-label="דפוסים">'+
        '<button type="button" class="inv-chip" data-act="pattern" data-val="" aria-pressed="'+(!ui.pattern)+'">הכול ('+list.length+')</button>'+
        Object.entries(P).map(([k,p])=>'<button type="button" class="inv-chip" data-act="pattern" data-val="'+k+'" aria-pressed="'+(ui.pattern===k)+'" title="'+esc(p.def)+'">'+p.label+' ('+sum.counts[k]+')</button>').join('')+'</div></div>';
      h+='<details class="inv-details inv-defs"><summary>איך זה מחושב</summary><ul>'+Object.values(P).map(p=>'<li><b>'+p.label+':</b> '+esc(p.def)+'</li>').join('')+
        '<li><b>עלייה/ירידה מרבית:</b> הגבוה/הנמוך היומי בתקופת ההחזקה ביחס למחיר הכניסה הממוצע. בימי הכניסה והיציאה הקיצון עשוי להיות לפני הקנייה או אחרי המכירה; אין נתונים תוך־יומיים.</li>'+
        '<li><b>אחרי היציאה:</b> מחיר הסגירה 1, 5 ו־21 ימי מסחר אחרי כל מכירה, ביחס למחיר המכירה. במכירות חלקיות: ממוצע משוקלל לפי הכמות שנמכרה.</li>'+
        '<li><b>השוואה להמשך החזקה:</b> היפותטית בלבד: הכמות שנמכרה הייתה נמכרת במחיר הסגירה באותו יום, בלי עמלות נוספות ובלי דיבידנדים.</li></ul></details>';
      const rows=list.filter(a=>!ui.pattern||a.patterns.includes(ui.pattern)).sort((a,b)=>(b.endDate||'9')>(a.endDate||'9')?1:-1);
      const af=(a,k)=>a.after[k]?pct(a.after[k].pct,{signed:true,d:1}):DASH;
      h+=rows.length?'<div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>נייר</th><th>תקופה</th><th>ימים</th><th>נטו</th><th>עלייה מרבית</th><th>ירידה מרבית</th><th>אחרי יום</th><th>אחרי שבוע</th><th>אחרי חודש</th><th>תוכנית</th><th></th></tr></thead><tbody>'+
        rows.map(a=>'<tr class="inv-trade" data-act="analyze" data-id="'+a.tradeId+'" tabindex="0"><td>'+sym(a.symbol)+(a.status==='open'?' <span class="inv-status inv-open">פתוחה</span>':'')+'</td><td>'+date(a.startDate)+' – '+(a.endDate?date(a.endDate):'היום')+'</td><td>'+num(a.days)+'</td>'+
          '<td>'+(a.status==='closed'?money(a.net,a.currency,{signed:true}):DASH)+'</td><td>'+(a.mfe?pct(a.mfe.pct,{signed:true,d:1}):a.coverage==='none'?'<small class="inv-muted">אין היסטוריה</small>':DASH)+'</td><td>'+(a.mae?pct(a.mae.pct,{signed:true,d:1}):DASH)+'</td>'+
          '<td>'+af(a,'d1')+'</td><td>'+af(a,'w1')+'</td><td>'+af(a,'m1')+'</td><td>'+(a.plan?'<span class="inv-type">'+(EXIT_LABEL[a.adherence.exit]||'נקבעה')+'</span>':'<small class="inv-muted">אין</small>')+'</td>'+
          '<td class="inv-row-tools"><button type="button" data-act="analyze" data-id="'+a.tradeId+'">פירוט</button></td></tr>').join('')+'</tbody></table></div>':'<p class="inv-none">'+(list.length?'אין עסקאות בדפוס הזה.':'אין עסקאות בתקופה <bdi dir="ltr">'+esc(per.label)+'</bdi>.')+'</p>';
      box.innerHTML=h;
      if(taOpen)renderTrade();
    }
    // ---------- one trade ----------
    document.body.insertAdjacentHTML('beforeend','<div class="tool-overlay inv-overlay" id="invTaOverlay" hidden><section class="tool-dialog inv-dialog inv-ta" role="dialog" aria-modal="true" aria-labelledby="invTaTitle">'+
      '<header class="tool-head"><div><h2 id="invTaTitle"></h2><p id="invTaSub"></p></div><button type="button" class="tool-close" data-ta-close aria-label="סגירה">×</button></header>'+
      '<div class="tool-content inv-ta-body" id="invTaBody"></div></section></div>');
    let taOpen=null;
    async function openTrade(id){
      taOpen=id;opener=document.activeElement;
      q('invTaOverlay').hidden=false;document.body.classList.add('schedule-open');renderTrade();
      const t=calc.trades.find(x=>x.id===id),w=t&&needs()[t.symbol];
      if(t&&w&&!hasHist(t.symbol,w)&&!hs.running)await loadHistory([t.symbol]);
    }
    function closeTrade(){q('invTaOverlay').hidden=true;document.body.classList.remove('schedule-open');taOpen=null;opener?.focus?.();}
    function renderTrade(){
      const t=calc.trades.find(x=>x.id===taOpen);if(!t){closeTrade();return;}
      const a=analyses().find(x=>x.tradeId===t.id),cur=t.currency,H=hist[t.symbol];
      q('invTaTitle').innerHTML=sym(t.symbol)+' · '+(t.status==='open'?'עסקה פתוחה':'עסקה סגורה');
      q('invTaSub').textContent=t.startDate.split('-').reverse().join('/')+' – '+(t.endDate?t.endDate.split('-').reverse().join('/'):'היום')+' · '+t.buys+' קניות · '+t.sells+' מכירות';
      const af=k=>a.after[k]?pct(a.after[k].pct,{signed:true})+(a.after[k].exits<a.after[k].of?' <small class="inv-muted">('+a.after[k].exits+'/'+a.after[k].of+' מכירות)</small>':''):(t.sells?'<small class="inv-muted">עוד לא עבר זמן / אין נתונים</small>':DASH);
      let h='<div class="invest-kpis">'+
        kpi('תוצאה בפועל',t.status==='closed'?money(t.net,cur,{signed:true}):'<small>ממומש </small>'+money(t.realized,cur,{signed:true}),t.status==='closed'?'אחרי עמלות · '+(t.returnPct===null?'':pct(t.returnPct,{signed:true})):'העסקה פתוחה')+
        kpi('משך ההחזקה',num(t.days)+' ימים',a.plan?.horizonDays?'מתוכנן: '+a.plan.horizonDays+' ימים':'')+
        kpi('עלייה מרבית',a.mfe?pct(a.mfe.pct,{signed:true}):DASH,a.mfe?'גבוה יומי '+date(a.mfe.date):'אין היסטוריה')+
        kpi('ירידה מרבית',a.mae?pct(a.mae.pct,{signed:true}):DASH,a.mae?'נמוך יומי '+date(a.mae.date):'')+'</div>';
      h+=taChart(t,a,H?.bars||[]);
      if(t.sells){
        h+='<div class="inv-ta-after"><h3>מה קרה אחרי היציאה</h3><div class="invest-kpis">'+kpi('יום מסחר',af('d1'))+kpi('שבוע',af('w1'))+kpi('חודש',af('m1'))+
          '<div class="invest-kpi"><span>אחרי <input class="inv-inline inv-days" type="number" min="1" max="365" value="'+ui.customDays+'" data-act="custom-days" aria-label="מספר ימים"> ימים</span><strong>'+af('custom')+'</strong><small>ימים קלנדריים</small></div></div>';
        h+='<div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>מכירה</th><th>כמות</th><th>מחיר</th><th>אחרי יום</th><th>אחרי שבוע</th><th>אחרי חודש</th><th>אחרי '+ui.customDays+' ימים</th></tr></thead><tbody>'+
          a.exits.map(e=>'<tr><td>'+date(e.date)+'</td><td>'+num(e.qty)+'</td><td>'+money(E.cents(e.price),cur)+'</td>'+['d1','w1','m1','custom'].map(k=>'<td>'+(e.after[k]?pct(e.after[k].pct,{signed:true,d:1})+' <small class="inv-muted">'+money(E.cents(e.after[k].close),cur)+'</small>':DASH)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
        const hy=k=>a.hypothetical[k]?money(a.hypothetical[k].diff,cur,{signed:true}):DASH;
        h+='<div class="inv-ta-hypo"><b>השוואה היפותטית:</b> אילו הכמות שנמכרה הייתה מוחזקת עוד יום: '+hy('d1')+' · שבוע: '+hy('w1')+' · חודש: '+hy('m1')+' · '+ui.customDays+' ימים: '+hy('custom')+
          '<br><small>הנחות: מכירה במחיר הסגירה של אותו יום, בלי עמלות נוספות, בלי דיבידנדים ובלי מס. עלייה אחרי המכירה לא מוכיחה לבדה שהמכירה הייתה טעות.</small></div></div>';
      }
      const p=a.plan||{};
      const chips=[];
      if(a.plan){
        if(a.adherence.exit)chips.push(EXIT_LABEL[a.adherence.exit]);
        if(a.adherence.targetReached)chips.push('היעד הושג ב־'+a.adherence.targetReached.date.split('-').reverse().join('/'));else if(a.adherence.targetReached===false)chips.push('היעד לא הושג בזמן ההחזקה');
        if(a.adherence.stopTouched)chips.push('הסטופ נגע ב־'+a.adherence.stopTouched.date.split('-').reverse().join('/'));
        if(a.adherence.holding)chips.push('החזקה '+HOLD_LABEL[a.adherence.holding]);
      }
      const c=CUR_LABEL[cur];
      h+='<form class="inv-ta-plan" data-form="plan"><h3>תוכנית המסחר</h3>'+(chips.length?'<div class="inv-ta-chips">'+chips.map(x=>'<span class="inv-type">'+esc(x)+'</span>').join('')+'</div><p class="inv-foot">עמידה בתוכנית נבדקת מול התוכנית עצמה, לא מול מה שקרה אחר כך.</p>':'')+
        '<div class="inv-grid">'+field('reason','סיבת הכניסה','<textarea name="reason" rows="2" maxlength="600">'+esc(p.reason||'')+'</textarea>')+
        field('tags','אסטרטגיה / תגיות',inp('tags',(p.tags||[]).join(', '),'type="text" placeholder="מומנטום, דוחות"'),'מופרדות בפסיק')+
        field('target','יעד רווח ('+c+')',inp('target',p.target??''))+field('stop','סטופ ('+c+')',inp('stop',p.stop??''))+
        field('horizonDays','תקופת החזקה מתוכננת (ימים)',inp('horizonDays',p.horizonDays??'','type="number" min="1" inputmode="numeric"'))+
        field('exitReason','סיבת היציאה','<textarea name="exitReason" rows="2" maxlength="600">'+esc(p.exitReason||'')+'</textarea>')+'</div>'+
        '<div class="inv-form-actions"><button type="submit" class="tool-primary">שמירת התוכנית</button><span class="inv-form-msg" aria-live="polite"></span></div></form>';
      h+='<p class="inv-foot">מקור המחירים: '+(H?.source?esc((MarketData.SOURCES[H.source]||{label:H.source}).label):'—')+' · נרות יומיים'+(H?.fetchedAt?' · נטען '+ago(H.fetchedAt):'')+(H?.error?' · <span class="inv-neg">'+esc(H.error)+'</span>':'')+'.'+(a.scale?.adjusted?' <b>התאמה לפיצול:</b> מחירי ההיסטוריה הוכפלו ב־'+(a.scale.factor>=1?a.scale.factor:'1/'+Math.round(1/a.scale.factor))+(a.scale.exact?'':' (יחס משוער)')+' כדי להתאים למחירי העסקאות, כי הספק מתקן את ההיסטוריה לפיצולים שקרו אחר כך.':' דיבידנדים לא נכללים.')+'</p>';
      const body=q('invTaBody'),scroll=body.scrollTop;body.innerHTML=h;body.scrollTop=scroll;
    }
    // Price line with entries, exits, target and stop. Time runs left to right; one step per trading day.
    function taChart(t,a,B){
      if(!B.length)return '<div class="invest-empty inv-ta-empty"><strong>'+(hs.running?'טוען נרות יומיים…':'אין נתוני מחיר לעסקה הזו')+'</strong><p>'+(hist[t.symbol]?.error?esc(hist[t.symbol].error):'הגרף והמדדים יופיעו אחרי טעינת ההיסטוריה.')+'</p></div>';
      const end=t.endDate||E.todayIso();
      let i0=B.findIndex(b=>b[0]>=t.startDate);if(i0<0)i0=B.length-1;
      let i1=B.findIndex(b=>b[0]>end);if(i1<0)i1=B.length;
      const s=Math.max(0,i0-10),e=Math.min(B.length,i1+30),V=B.slice(s,e);
      const byId=Object.fromEntries(pf.transactions.map(x=>[x.id,x])),txs=t.txIds.map(id=>byId[id]).filter(Boolean);
      const p=a.plan||{};
      const lv=[...V.flatMap(b=>[b[2],b[3]]),...txs.map(x=>x.price),p.target,p.stop].filter(x=>x>0);
      const lo=Math.min(...lv),hi=Math.max(...lv),span=hi-lo||1;
      const W=Math.max(320,(q('invTaBody').clientWidth||760)-30),HH=250,L=8,R=58,T=10,Bm=22;
      const X=i=>L+(V.length<2?0:i/(V.length-1))*(W-L-R),Y=v=>T+(1-(v-lo)/span)*(HH-T-Bm);
      const idx=d=>{let k=V.findIndex(b=>b[0]>=d);return k<0?V.length-1:k;};
      const line=V.map((b,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(b[4]).toFixed(1)).join(' ');
      const hs0=X(Math.max(0,i0-s)),hs1=X(Math.min(V.length-1,i1-1-s));
      const mk=(x,kind)=>{const cx=X(idx(x.date)),cy=Y(x.price),d=kind==='buy'?'M'+cx+' '+(cy-1)+' l-6 11 h12 z':'M'+cx+' '+(cy+1)+' l-6 -11 h12 z';
        return '<g class="inv-tip-target"'+ChartTip.attr(ChartTip.card('<span class="inv-type inv-type-'+kind+'">'+TYPE_LABEL[kind]+'</span>'+date(x.date),[['כמות',num(x.qty)],['מחיר',money(E.cents(x.price),t.currency)]]))+'>'+
          '<circle class="inv-hit" cx="'+cx+'" cy="'+(cy+(kind==='buy'?5:-5))+'" r="14"/><path data-tip-mark d="'+d+'" class="inv-mk-'+kind+'"/></g>';};
      const lvl=(v,cls,label)=>v>0?'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" class="'+cls+'"/><text x="'+(W-R+4)+'" y="'+(Y(v)+3).toFixed(1)+'" class="inv-tick">'+label+' '+v+'</text>':'';
      const ticks=[lo,lo+span/2,hi].map(v=>'<text x="'+(W-R+4)+'" y="'+(Y(v)+3).toFixed(1)+'" class="inv-tick">'+(+v.toFixed(v<10?2:1))+'</text>').join('');
      const dl=[0,Math.floor((V.length-1)/2),V.length-1].map((k,j)=>'<text x="'+X(k).toFixed(1)+'" y="'+(HH-6)+'" class="inv-tick" text-anchor="'+['start','middle','end'][j]+'">'+V[k][0].slice(8,10)+'/'+V[k][0].slice(5,7)+'/'+V[k][0].slice(2,4)+'</text>').join('');
      return '<figure class="inv-chart inv-ta-chart"><figcaption><span><i class="inv-key inv-key-value"></i>סגירה יומית</span><span><i class="inv-key inv-key-hold"></i>תקופת ההחזקה</span><span><i class="inv-tri is-up is-buy" aria-hidden="true"></i>קנייה <i class="inv-tri is-sell" aria-hidden="true"></i>מכירה</span>'+(p.target?'<span><i class="inv-key inv-key-target"></i>יעד</span>':'')+(p.stop?'<span><i class="inv-key inv-key-stop"></i>סטופ</span>':'')+'</figcaption>'+
        '<svg viewBox="0 0 '+W+' '+HH+'" role="img" aria-label="גרף מחיר עם כניסות ויציאות" dir="ltr"><rect x="'+hs0.toFixed(1)+'" y="'+T+'" width="'+Math.max(2,hs1-hs0).toFixed(1)+'" height="'+(HH-T-Bm)+'" class="inv-hold"/>'+
        ticks+dl+lvl(p.target,'inv-lv-target','יעד')+lvl(p.stop,'inv-lv-stop','סטופ')+'<path d="'+line+'" class="inv-line-value"/>'+txs.map(x=>mk(x,x.type)).join('')+'</svg></figure>';
    }
    q('invTaOverlay').addEventListener('click',e=>{if(e.target.closest('[data-ta-close]'))closeTrade();});
    q('invTaOverlay').addEventListener('pointerdown',e=>{if(e.target===q('invTaOverlay'))closeTrade();});
    q('invTaOverlay').addEventListener('change',e=>{if(e.target.dataset.act==='custom-days'){const v=Math.round(Number(e.target.value));if(v>=1&&v<=365){ui.customDays=v;renderTrade();renderAnalysis();const t=calc.trades.find(x=>x.id===taOpen);if(t&&!hasHist(t.symbol,needs()[t.symbol]))loadHistory([t.symbol]);}}});
    q('invTaOverlay').addEventListener('submit',e=>{
      const f=e.target;if(f.dataset.form!=='plan')return;e.preventDefault();
      const t=calc.trades.find(x=>x.id===taOpen);if(!t)return;
      const v=n=>f.elements[n].value;
      const raw={reason:v('reason'),tags:v('tags'),target:parseNum(v('target')),stop:parseNum(v('stop')),horizonDays:parseNum(v('horizonDays')),exitReason:v('exitReason')};
      const bad=['target','stop','horizonDays'].filter(k=>raw[k]!==undefined&&!(raw[k]>0));
      f.querySelectorAll('[data-err]').forEach(x=>x.textContent=bad.includes(x.dataset.err)?'מספר חיובי':'');
      if(bad.length)return;
      if(raw.target&&raw.stop&&raw.stop>=raw.target){f.querySelector('[data-err="stop"]').textContent='הסטופ צריך להיות מתחת ליעד';return;}
      const plan=E.normalizePlan(raw),firstBuy=t.txIds.find(id=>pf.transactions.find(x=>x.id===id)?.type==='buy');
      pf={...pf,transactions:pf.transactions.map(x=>x.id===firstBuy?(plan?{...x,tradePlan:plan}:(({tradePlan,...rest})=>rest)(x)):x)};
      persist();refresh();toast(plan?'התוכנית נשמרה':'התוכנית נמחקה');
    });
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!q('invTaOverlay').hidden){e.preventDefault();closeTrade();}});

    // ---------- Excel export: real numbers and dates, one sheet per table ----------
    function exportXlsx(){
      const c=calc,D=d=>d?{d}:'',M=v=>v===null||v===undefined?'':{n:v/100},N=v=>v===null||v===undefined?'':{n:v},P=v=>v===null||v===undefined||!Number.isFinite(v)?'':{p:v/100};
      const sheets=[];
      sheets.push({name:'פעולות',rows:[['תאריך','פעולה','נייר','שוק','מטבע','כמות','מחיר','עמלה','שער דולר','השפעה על מזומן ₪','השפעה על מזומן $','רווח ממומש','רווח ממומש ₪','מזהה עסקה','הערה'],
        ...E.ordered(pf.transactions).map(t=>{const i=c.txInfo[t.id]||{},tr=t.type==='buy'||t.type==='sell',ins=tr?E.instrumentOf(pf,t.symbol):null,f=Object.fromEntries(i.cash||[]);
          return [D(t.date),TYPE_LABEL[t.type],t.symbol||'',ins?E.MARKETS[ins.market].label:'',ins?ins.currency:t.type==='fx'?t.from:t.currency,tr?N(t.qty):'',tr?N(t.price):t.type==='fx'?N(t.rate):'',tr?N(t.fee):'',N(t.fxRate),M(f.ILS),M(f.USD),M(i.realized),M(i.realizedIls),i.tradeId||'',t.note];})]});
      sheets.push({name:'עסקאות',rows:[['נייר','מצב','פתיחה','סגירה','ימים','קניות','מכירות','כמות מרבית','השקעה','תמורה','עמלות','נטו','ברוטו','תשואה','מטבע'],
        ...c.trades.map(t=>[t.symbol,t.status==='open'?'פתוחה':'סגורה',D(t.startDate),D(t.endDate),N(t.days),N(t.buys),N(t.sells),N(t.maxQty),M(t.buyCost),M(t.sellProceeds),M(t.fees),M(t.net),M(t.gross),P(t.returnPct),t.currency])]});
      sheets.push({name:'אחזקות',rows:[['נייר','שוק','מטבע','כמות','עלות ממוצעת','עלות','מחיר','תאריך מחיר','שווי','רווח לא ממומש','רווח %','שווי ₪','משקל (כולל מזומן)'],
        ...c.holdings.map(h=>[h.symbol,E.MARKETS[h.market].label,h.currency,N(h.qty),N(h.avgCost),M(h.cost),N(h.price),D(h.priceAsOf),M(h.value),M(h.unrealized),P(h.unrealizedPct),M(h.valueIls),P(h.weight)]),
        [],['מזומן ₪',M(c.cash.ILS)],['מזומן $',M(c.cash.USD)],['שער דולר',N(c.usdIls)],['שווי תיק ₪',M(c.totalIls)]]});
      sheets.push({name:'שווי חשבון',rows:[['תאריך','שווי','הפקדה / משיכה','הפקדות נטו','רווח / הפסד','שינוי מהרישום הקודם'],
        ...c.performance.rows.map(r=>[D(r.date),M(r.value),M(r.flow||null),M(r.netDeposits),M(r.profit),P(r.daily)])]});
      const s=c.summary,u=s.byCurrency.USD,i=s.byCurrency.ILS;
      sheets.push({name:'סיכום',rows:[['מדד','ערך','הגדרה'],['עסקאות',N(s.trades),'מהקנייה הראשונה ועד שהכמות חוזרת לאפס'],['סגורות',N(s.closed),''],['פתוחות',N(s.open),''],['ניירות שונים',N(s.symbols),''],
        ['אחוז הצלחה',P(s.winRate),'עסקאות סגורות עם נטו חיובי ÷ כל הסגורות'],['ממוצע ימי החזקה',N(s.avgDaysClosed),'עסקאות סגורות בלבד'],
        ['נטו $',M(u.net),'תמורות פחות השקעות, אחרי כל העמלות'],['עמלות $',M(u.fees),''],['נפח קניות $',M(u.buyVolume),''],['נפח מכירות $',M(u.sellVolume),''],
        ['נטו ₪',M(i.net),''],['עמלות ₪',M(i.fees),''],['תשואה מצטברת (TWR)',P(c.performance.twr),'שרשור תשואות יומיות לפי רישומי השווי'],['הופק',D(E.todayIso()),'']]});
      download('anav-investments-'+E.todayIso()+'.xlsx',xlsx(sheets));
    }
    function xlsx(sheets){
      const x=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[ch]));
      const col=i=>{let s='';for(let n=i+1;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
      const serial=d=>(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))-Date.UTC(1899,11,30))/864e5;
      const cell=(v,r,c,head)=>{const a=col(c)+(r+1);if(v===''||v===null||v===undefined)return '';
        if(head)return '<c r="'+a+'" s="1" t="inlineStr"><is><t>'+x(v)+'</t></is></c>';
        if(typeof v==='object'&&'d' in v)return '<c r="'+a+'" s="2"><v>'+serial(v.d)+'</v></c>';
        if(typeof v==='object'&&'n' in v)return '<c r="'+a+'" s="3"><v>'+v.n+'</v></c>';
        if(typeof v==='object'&&'p' in v)return '<c r="'+a+'" s="4"><v>'+v.p+'</v></c>';
        return '<c r="'+a+'" t="inlineStr"><is><t xml:space="preserve">'+x(v)+'</t></is></c>';};
      const sheetXml=rows=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0" rightToLeft="1"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="20" width="15" customWidth="1"/></cols><sheetData>'+
        rows.map((row,r)=>'<row r="'+(r+1)+'">'+row.map((v,c)=>cell(v,r,c,r===0)).join('')+'</row>').join('')+'</sheetData></worksheet>';
      const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
      const files=[
        ['[Content_Types].xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
        ['_rels/.rels','<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ['xl/workbook.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="'+rel+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+x(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
        ['xl/_rels/workbook.xml.rels','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>'],
        ['xl/styles.xml','<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCEBE8"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="10" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>'],
        ...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(s.rows)])
      ];
      return new Blob([zip(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    }
    // Minimal STORE-method ZIP writer (no compression, no dependencies).
    function zip(files){
      const enc=new TextEncoder(),table=new Uint32Array(256);
      for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;table[n]=c>>>0;}
      const crc=b=>{let c=0xFFFFFFFF;for(const x of b)c=table[(c^x)&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
      const parts=[],central=[];let off=0;
      const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
      for(const [name,text] of files){
        const nb=enc.encode(name),data=enc.encode(text),c=crc(data);
        const head=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0),...u32(c),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0)]);
        parts.push(head,nb,data);
        central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0),...u32(c),...u32(data.length),...u32(data.length),...u16(nb.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(off)]),nb);
        off+=head.length+nb.length+data.length;
      }
      const size=central.reduce((s,p)=>s+p.length,0);
      return new Blob([...parts,...central,new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(size),...u32(off),...u16(0)])]);
    }

    InvestAPI={get pf(){return pf;},get calc(){return calc;},get hist(){return hist;},get mk(){return mk;},E,
      get perfSource(){return ui.perfSource||(calc.performance.rows.length>=2?'broker':'computed');},
      fmt:{money,pct,num,date,sym,esc,compact,kpi,empty,DASH,NF},ICON,PALETTE,toast,openTrade,openTx,onRefresh:f=>refreshHooks.push(f),periodOf,asOf,
      daily:()=>DailyPerformance.compute(pf,hist,{today:E.todayIso()}),xlsx,download,restoreBackup,
      damaged:()=>!!storeNotice()};   // v089: for the badge on the area button
    refresh();
    if(!root.hidden)setTimeout(autoPrices,600);
  })();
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

  // v130 · The position from its chart. A switch ("עריכה בגרף" above the chart, "עריכה" at the head of the ladder on the
  // phone) turns the price ladder into controls: the entry, the stop and the target are dragged up and down the rail, the
  // chosen risk and the cap along the exposure bar. Each drag writes the field that is on show for its group (a stop as a
  // % or as a price, a target as R, % or a price, …; positionModes), through changeValue, so the boxes, the sliders, undo
  // and the saved state follow as if it was typed. The keyboard reaches every handle (arrows, PageUp/PageDown).
  // The choice is kept apart from the calculators' data, in anav.position.edit.v1. No calculation changes.
  // v138: only the three prices are dragged. The risk and the cap had knobs on the exposure bar, and moving one changed the
  // whole plan with no name on it; they are set in the panel. When a drag ends the ladder takes its best fit again.
  function positionEditOn(set){
    if(typeof set==='boolean'){positionEditOn.on=set;try{localStorage.setItem('anav.position.edit.v1',set?'1':'0');}catch(_){}}
    if(positionEditOn.on===undefined){try{positionEditOn.on=localStorage.getItem('anav.position.edit.v1')==='1';}catch(_){positionEditOn.on=false;}}
    return positionEditOn.on;
  }
  // A round step for a span: 1, 2 or 5 times a power of ten.
  function positionNiceStep(x){
    if(!(x>0))return 0;
    const mag=Math.pow(10,Math.floor(Math.log10(x))),r=x/mag;
    return (r<=1?1:r<=2?2:r<=5?5:10)*mag;
  }
  const positionEditRound=(v,d)=>Math.round(v*10**d)/10**d;
  // Writes one field of the position, inside its range; false when nothing changed.
  function positionEditSet(id,value){
    const f=configs.position.fields.find(x=>x[0]===id);
    if(!f||!Number.isFinite(value))return false;
    const v=clamp(value,f[2],f[3]);
    if(Math.abs((Number(states.position[id])||0)-v)<1e-9)return false;
    changeValue(id,v,'chart-drag');
    return true;
  }
  // A price on the ladder for the entry, the stop or the target → the field that sets it now.
  function positionEditPrice(kind,price){
    const s=states.position,p=positionPlan(s);
    if(!(price>0)||!(p.entry>0))return false;
    if(kind==='entry'){
      // A stop or a target set as a price stays where it is, so the entry keeps between them.
      let lo=0,hi=Infinity;
      if(positionModeOf(s,'stop')==='price')lo=p.stop*1.001;
      if(positionModeOf(s,'target')==='price'&&p.target>p.entry)hi=p.target/1.001;
      return positionEditSet('entry',clamp(price,lo,hi));
    }
    if(kind==='stop'){
      const S=Math.min(price,p.entry*.999);
      return positionModeOf(s,'stop')==='price'?positionEditSet('stopPrice',S)
        :positionEditSet('stop',positionEditRound(100*(1-S/p.entry),2));
    }
    if(kind==='target'){
      const T=Math.max(price,p.entry*1.001),mode=positionModeOf(s,'target');
      if(mode==='price')return positionEditSet('tpPrice',T);
      if(mode==='pct')return positionEditSet('tpPct',positionEditRound(100*(T/p.entry-1),2));
      return p.perUnit>0?positionEditSet('rr',positionEditRound((T-p.entry)/p.perUnit,2)):false;
    }
    return false;
  }
  // A % of the account on the exposure bar for the risk or the cap → its field (a % or ₪).
  function positionEditShare(kind,pct){
    const s=states.position,p=positionPlan(s);
    if(!Number.isFinite(pct))return false;
    const x=Math.max(0,pct);
    if(kind==='risk')return positionModeOf(s,'risk')==='amt'?positionEditSet('riskAmt',Math.round(p.account*x/100/10)*10)
      :positionEditSet('risk',positionEditRound(x,x<1?2:1));
    if(kind==='cap')return positionModeOf(s,'cap')==='amt'?positionEditSet('maxPosAmt',Math.round(p.account*x/100/100)*100)
      :positionEditSet('maxPos',Math.round(x));
    return false;
  }
  // v131: a number typed on the ladder. "$1,234.50", "−5%" and "12" all read as numbers.
  function positionTypedNumber(text){
    const v=parseFloat(String(text).replace(/[−–]/g,'-').replace(/[^\d.\-]/g,''));
    return Number.isFinite(v)?v:NaN;
  }
  // A price typed for the entry, the stop or the target goes the way a drag does; a % beside the stop or the target is that
  // distance from the entry, written as a % when that is the way on show and as the price it stands for otherwise.
  function positionEditTyped(key,v){
    const s=states.position,p=positionPlan(s);
    if(!Number.isFinite(v)||!(p.entry>0))return false;
    if(key==='entry'||key==='stop'||key==='target')return v>0&&positionEditPrice(key,v);
    const x=Math.abs(v);
    if(key==='stop-pct')return x>0&&x<100&&(positionModeOf(s,'stop')==='pct'?positionEditSet('stop',x):positionEditPrice('stop',p.entry*(1-x/100)));
    if(key==='target-pct')return x>0&&(positionModeOf(s,'target')==='pct'?positionEditSet('tpPct',x):positionEditPrice('target',p.entry*(1+x/100)));
    return false;
  }
  {
    const chartEl=q('chart');
    let drag=null;
    const isRail=kind=>kind==='entry'||kind==='stop'||kind==='target';
    const editing=()=>active==='position'&&positionEditOn()&&!positionGuidesOn();
    function toggle(){
      if(active!=='position')return;
      const on=!(positionEditOn()&&!positionGuidesOn());
      positionEditOn(on);
      if(on&&positionGuidesOn())positionGuidesOn(false);   // the handles live on the ladder
      renderResults();
    }
    q('positionEditToggle').addEventListener('click',toggle);
    chartEl.addEventListener('click',event=>{
      if(!event.target.closest('[data-pos-edit-toggle]'))return;
      event.preventDefault();toggle();
      chartEl.querySelector('[data-pos-edit-toggle]')?.focus();
    });
    // The handle under the pointer, or the nearest one within reach of it (a thin line is hard to hit with a finger).
    function pick(event){
      if(event.target.closest('.pos-num,.pos-num-input'))return null;   // v131: a number on the chart is typed in, not dragged
      const own=event.target.closest('[data-pos-grip]');
      if(own)return own.dataset.posGrip;
      const ladder=event.target.closest('.pos-ladder[data-edit]');
      const grips=ladder?ladder.querySelectorAll('.pos-rail-grip'):[];
      let best=null,dist=24;
      for(const g of grips){
        const r=g.getBoundingClientRect(),d=Math.abs(event.clientY-(r.top+r.height/2));
        if(d<dist){dist=d;best=g.dataset.posGrip;}
      }
      return best;
    }
    function move(event){
      {
        const rail=chartEl.querySelector('.pos-ladder .pos-rail'),v=positionLadder.view;
        if(!rail||!v)return;
        const r=rail.getBoundingClientRect(),span=v.hi-v.lo;
        const at=clamp((event.clientY-r.top)/Math.max(1,r.height),0,1),step=positionNiceStep(span/Math.max(1,r.height));
        const price=v.hi-at*span;
        positionEditPrice(drag.kind,step?Number((Math.round(price/step)*step).toPrecision(12)):price);
      }
    }
    chartEl.addEventListener('pointerdown',event=>{
      if(drag||event.button!==0||!editing())return;
      const kind=pick(event);if(!kind)return;
      drag={kind,pointerId:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
      positionEditOn.hold=true;positionEditOn.drag=kind;
      chartEl.querySelector(`[data-pos-grip="${kind}"]`)?.classList.add('is-drag');
      try{chartEl.setPointerCapture(event.pointerId);}catch(_){}
      event.preventDefault();event.stopPropagation();
    });
    chartEl.addEventListener('pointermove',event=>{
      if(!drag||drag.pointerId!==event.pointerId)return;
      if(active!=='position'){finish(event);return;}
      if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<3)return;
      drag.moved=true;move(event);
      chartEl.querySelector(`[data-pos-grip="${drag.kind}"]`)?.classList.add('is-drag');
      if(typeof hideChartTip==='function')hideChartTip();
    });
    function finish(event){
      if(!drag||event.pointerId!==drag.pointerId)return;
      const kind=drag.kind;drag=null;
      positionEditOn.hold=false;positionEditOn.drag=null;
      try{chartEl.releasePointerCapture(event.pointerId);}catch(_){}
      if(active==='position'){positionLadder.view=null;renderResults();chartEl.querySelector(`[data-pos-grip="${kind}"]`)?.focus({preventScroll:true});}   // the scale may settle again; the parts glide to it
    }
    chartEl.addEventListener('pointerup',finish);
    chartEl.addEventListener('pointercancel',finish);
    chartEl.addEventListener('lostpointercapture',event=>{if(drag&&event.pointerId===drag.pointerId)finish(event);});
    // Keyboard: up / right (left on the bar from right to left) raise a price or a share; PageUp and PageDown take ten steps.
    chartEl.addEventListener('keydown',event=>{
      const g=event.target.closest('[data-pos-grip]');
      if(!g||!editing())return;
      const kind=g.dataset.posGrip;if(!isRail(kind))return;
      const up=['ArrowUp','PageUp','ArrowRight'],down=['ArrowDown','PageDown','ArrowLeft'];
      if(!up.includes(event.key)&&!down.includes(event.key))return;
      event.preventDefault();event.stopImmediatePropagation();
      const sign=up.includes(event.key)?1:-1,times=/^Page/.test(event.key)?10:1,p=positionPlan(states.position);
      const v=positionLadder.view,step=positionNiceStep((v?v.hi-v.lo:p.entry)/80)||.01;
      const now=kind==='entry'?p.entry:kind==='stop'?p.stop:p.target;
      positionEditPrice(kind,Number((Math.round(now/step)*step+sign*times*step).toPrecision(12)));
      chartEl.querySelector(`[data-pos-grip="${kind}"]`)?.focus({preventScroll:true});
    });
    // v131: the numbers on the ladder are typed in. A press on a price (or on the % beside the target or the stop) turns it
    // into a box; Enter or leaving the box sets it, Escape puts it back. A price goes through positionEditPrice, so it is
    // written in the way on show for its group; a % beside the stop or the target sets that distance from the entry.
    function openTyping(btn){
      const key=btn.dataset.posNum,text=btn.textContent.trim(),raw=String(Math.abs(positionTypedNumber(text))||'');
      const box=document.createElement('input');
      box.type='text';box.inputMode='decimal';box.dir='ltr';box.autocomplete='off';box.spellcheck=false;
      box.className=btn.className.replace(/\bpos-num\b/,'pos-num-input');box.value=raw;
      box.setAttribute('aria-label',btn.getAttribute('aria-label')?.replace(/, לחיצה להקלדה$/,'')||key);
      box.style.setProperty('--w',String(Math.max(4,raw.length+1)));
      let done=false;
      const close=commit=>{
        if(done)return;done=true;positionEditOn.typing=false;
        const changed=commit&&box.value.trim()!==raw&&positionEditTyped(key,positionTypedNumber(box.value));
        if(!changed)renderResults();   // nothing written: the label comes back as it was
        if(commit!=='blur')chartEl.querySelector(`[data-pos-num="${key}"]`)?.focus({preventScroll:true});
      };
      box.addEventListener('keydown',event=>{
        if(event.key==='Enter'){event.preventDefault();close(true);}
        else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(false);}
        event.stopPropagation();   // the arrows move the caret in the box, not a handle
      });
      box.addEventListener('input',()=>box.style.setProperty('--w',String(Math.max(4,box.value.length+1))));
      box.addEventListener('blur',()=>close('blur'));
      positionEditOn.typing=true;
      btn.replaceWith(box);box.focus({preventScroll:true});box.select();
    }
    chartEl.addEventListener('click',event=>{
      const btn=event.target.closest('.pos-num');
      if(!btn||!editing())return;
      event.preventDefault();openTyping(btn);
    });
  }
  // v136: the symbol of the position calculator (pure part: 97-position-quote.js). Optional: without a symbol the calculator
  // is as before. Picking one sets the market, the entry price and the dollar rate through MarketData and /api/market, and
  // shows the source and time of each next to its field. A number the user typed is never replaced by a refresh: the newer
  // price is offered on the same line instead. The account size follows the investments while it is the number they gave.
  // Kept in states.position: symbol, and auto = {entry, fx, account}, the last numbers the site filled (saved with the rest).
  const positionSymbol=(()=>{
    const s=()=>states.position;
    const pq={symbol:'',market:'',status:'idle',quote:null,fx:null,pending:{},seq:0,fetching:false};
    const ac={open:false,idx:0,items:[]};
    const field=id=>configs.position.fields.find(f=>f[0]===id);
    const START_ACCOUNT=field('account')[5];
    const isUsd=()=>positionMarkets[s().market]?.cur==='USD';
    const kind=()=>MarketData.kindOf(s().symbol,s().market);
    const auto=()=>{const st=s();if(!st.auto||typeof st.auto!=='object')st.auto={};return st.auto;};
    const roundPrice=v=>Number(v>=1?v.toFixed(4):v.toPrecision(6));
    function log(){
      const A=typeof InvestAPI!=='undefined'?InvestAPI:null;
      return {holdings:A?.calc?.holdings||[],instruments:A?.pf?.instruments||{},transactions:A?.pf?.transactions||[]};
    }
    // Writes a number the site found. Through changeValue when the calculator is on show, so every control follows.
    function put(id,v){
      const f=field(id);if(!f||!Number.isFinite(v))return;
      const val=clamp(v,f[2],f[3]);
      if(active==='position'&&q('number-'+id))changeValue(id,val,'quote');
      else s()[id]=val;
      auto()[id]=s()[id];
    }
    // A new instrument keeps the shape of the plan: a stop or a target set as a price keeps its distance from the entry.
    function putEntry(price,keepShape){
      if(!keepShape){put('entry',price);return;}
      const st=s(),p=positionPlan(st);
      const f=field('entry'),entry=clamp(price,f[2],f[3]);
      const next=positionPlan({...st,entry,stopBy:'pct',stop:p.stopPct,target:'rr',rr:p.rr});
      st.entry=entry;auto().entry=entry;
      if(positionModeOf(st,'stop')==='price'){const g=field('stopPrice');st.stopPrice=clamp(positionModeValue(next,'stopPrice'),g[2],g[3]);}
      if(positionModeOf(st,'target')==='price'){const g=field('tpPrice');st.tpPrice=clamp(positionModeValue(next,'tpPrice'),g[2],g[3]);}
      if(active==='position'){renderControls();renderResults();}
      saveState();
    }
    // ---------- the lines next to the fields ----------
    function lineFor(id){
      const st=s(),now=Date.now();
      if(id==='account'){
        const a=auto().account;
        if(!Number.isFinite(a)||!PositionQuote.mayReplace(st.account,a))return null;
        return {text:'מההשקעות',title:'שווי התיק מאזור ההשקעות. אחרי שינוי ידני הוא כבר לא מתעדכן לבד.'};
      }
      if(!st.symbol)return null;
      if(id==='fx'&&!isUsd())return null;
      const pend=pq.pending[id];
      if(Number.isFinite(pend)){
        const t=id==='fx'?positionPrice(pend,'₪'):positionPrice(pend,positionMarkets[st.market].sign);
        return {text:'עדכני ⁦'+t+'⁩ · להחליף',title:'הערך שבשדה הוקלד ידנית ולכן לא הוחלף. לחיצה מחליפה אותו במחיר העדכני.',act:'apply',cls:'is-offer'};
      }
      if(id==='entry'&&false){   // v139: the entry has the live-price button instead (liveFor)
        if(pq.status==='loading')return {text:PositionQuote.MESSAGES.loading(st.symbol),cls:'is-wait'};
        if(pq.status!=='ok')return pq.status==='idle'?null:{text:PositionQuote.MESSAGES[pq.status](st.symbol),cls:'is-miss',act:'retry',title:PositionQuote.MESSAGES[pq.status](st.symbol)+' · לחיצה מנסה שוב'};
        if(!PositionQuote.mayReplace(st.entry,auto().entry))return {text:'הוקלד ידנית',title:'מחיר הכניסה הוקלד ידנית ולכן לא מתעדכן. לחיצה מחזירה את המחיר מהשוק.',act:'retry',cls:'is-typed'};
        const d=PositionQuote.describe(pq.quote,kind(),now,MarketData.SOURCES,MarketData.isStale);
        return d&&{text:d.text,title:d.title+' · לחיצה מרעננת',act:'retry',cls:d.stale?'is-stale':''};
      }
      if(id==='fx'){
        if(!pq.fx||!PositionQuote.mayReplace(st.fx,auto().fx))return null;
        const d=PositionQuote.describe(pq.fx,'fx',now,MarketData.SOURCES,MarketData.isStale);
        return d&&{text:d.text,title:d.title,cls:d.stale?'is-stale':''};
      }
      return null;
    }
    // ---------- v139: the live price, a button of its own beside the entry ----------
    // Live is the default: with a symbol, the entry is the market's price and follows it (checked every minute while on
    // show). A price typed in the box takes it off live (the button turns to an outline); a press puts it back on the
    // market's price. A new symbol always takes its own price; if none comes, the button says so and the old number is
    // not passed off as live.
    const isLive=()=>{const st=s();return !!st.symbol&&PositionQuote.mayReplace(st.entry,auto().entry);};
    function liveFor(){
      const st=s(),now=Date.now(),sign=positionMarkets[st.market]?.sign||'';
      if(pq.bad)return {state:'miss',text:'סימול לא תקין',title:PositionQuote.MESSAGES.invalid(),act:'symbol'};
      if(!st.symbol)return {state:'off',text:'מחיר חי',title:'מחיר בזמן אמת: הזינו סימול, ומחיר הכניסה יהיה מחיר השוק ויתעדכן איתו',act:'symbol'};
      if(pq.status==='loading')return {state:'wait',text:'מחפש מחיר…',title:PositionQuote.MESSAGES.loading(st.symbol)};
      if(pq.status!=='ok'||!pq.quote)return {state:'miss',text:'אין מחיר חי · שוב',title:(PositionQuote.MESSAGES[pq.status]||PositionQuote.MESSAGES.none)(st.symbol)+' · לחיצה מנסה שוב',act:'retry'};
      const d=PositionQuote.describe(pq.quote,kind(),now,MarketData.SOURCES,MarketData.isStale)||{title:'',stale:false};
      if(!isLive()){
        const v=Number.isFinite(pq.pending.entry)?pq.pending.entry:pq.quote.price;
        return {state:'typed',text:'מחיר חי ⁦'+positionPrice(v,sign)+'⁩',title:'מחיר הכניסה הוקלד ידנית ולכן לא מתעדכן. לחיצה מחזירה אותו למחיר בזמן אמת. '+d.title,act:'live'};
      }
      const t=PositionQuote.when(pq.quote.asOf,now);
      return {state:d.stale?'stale':'on',text:'מחיר חי'+(t?' · '+t:''),title:'מחיר הכניסה הוא מחיר השוק ומתעדכן איתו. '+d.title+' · לחיצה מרעננת',act:'retry'};
    }
    function paintLive(heading){
      let el=heading.querySelector('.pos-live');const L=liveFor();
      heading.querySelector('.pos-quote')?.remove();
      if(!el){el=document.createElement('button');el.type='button';el.className='pos-live';el.innerHTML='<i class="pos-live-dot" aria-hidden="true"></i><span></span>';heading.querySelector('label')?.after(el);}
      el.dataset.state=L.state;el.dataset.act=L.act||'';el.title=L.title;el.lastChild.textContent=L.text;
      el.setAttribute('aria-pressed',String(L.state==='on'||L.state==='stale'));
      el.setAttribute('aria-label',L.text.replace(/[⁦⁩]/g,'')+'. '+L.title);
      el.setAttribute('aria-disabled',String(!L.act));
    }
    // ---------- v138: who the symbol is, at the head of the hero ----------
    // The name, the exchange and the logo come from /api/market?profile= once per symbol (kept for the session; a miss is
    // asked again after a minute). Until they come, the head is a blurred placeholder in the shape of what will be there.
    // The price is not repeated here (it is the entry, on the ladder); only the day's move, which is shown nowhere else.
    const prof={cache:new Map(),pending:new Set()};
    const profileKey=()=>s().symbol+'|'+kind();
    // A logo drawn in white for dark pages would vanish on the light tile. Its pixels are measured once: a logo with a clear
    // background whose drawn part is light gets a dark tile (a logo on its own opaque square keeps the light one).
    function logoIsLight(src){
      return new Promise(done=>{
        const img=new Image();
        img.onload=()=>{try{
          const n=32,c=document.createElement('canvas');c.width=c.height=n;
          const g=c.getContext('2d');g.drawImage(img,0,0,n,n);
          const d=g.getImageData(0,0,n,n).data;let sum=0,w=0,clear=0;
          for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;if(a<.2){clear++;continue;}sum+=a*(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]);w+=a;}
          done(clear>n*n*.15&&w>0&&sum/w>200);
        }catch(_){done(false);}};
        img.onerror=()=>done(false);img.src=src;
      });
    }
    async function fetchProfile(){
      const sym=s().symbol;if(!sym)return;
      const id=profileKey(),old=prof.cache.get(id);
      if(prof.pending.has(id)||old&&(!old.miss||Date.now()-old.at<60000))return;
      prof.pending.add(id);
      let body=null;
      try{const r=await fetch('/api/market?profile='+encodeURIComponent(sym)+(kind()==='crypto'?'&kind=crypto':''));if(r.ok)body=await r.json();}catch(_){}
      prof.pending.delete(id);
      const str=v=>typeof v==='string'?v.slice(0,120):'';
      const logo=str(body?.logo)&&/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(body.logo)?body.logo:'';
      const light=logo?await logoIsLight(logo):false;
      prof.cache.set(id,{name:str(body?.name),exchange:str(body?.exchange),logo,light,miss:!body||!body.name&&!logo,at:Date.now()});
      hero();
    }
    function hero(){
      const el=q('heroIdentity');if(!el)return;
      const st=s(),sym=active==='position'?st.symbol||'':'';
      if(!sym){if(!el.hidden){el.hidden=true;el.innerHTML='';el.dataset.key='';}return;}
      const pf=prof.cache.get(profileKey());
      if(!pf)fetchProfile();
      const quote=pq.symbol===sym?pq.quote:null;
      const loading=!pf||pq.status==='loading'&&!quote;
      const short=sym.replace(/:TASE$/,''),mono=short.replace(/[^A-Z0-9]/g,'').slice(0,short.length>3?2:3)||'?';
      const day=quote&&quote.price>0&&quote.previousClose>0?100*(quote.price/quote.previousClose-1):null;
      const name=pf?.name||'',where=pf?.exchange||(positionMarkets[st.market]?.label||'');
      const missing=!loading&&!name&&!quote;
      const sub=missing?(pq.status==='offline'?'אין חיבור · אין נתונים על הסימול':'לא נמצאו נתונים על הסימול'):[name,where].filter(Boolean).join(' · ');
      const key=[sym,loading,pf?.logo?pf.logo.length:0,sub,day===null?'':day.toFixed(2)].join('|');
      el.hidden=false;
      if(el.dataset.key===key)return;
      const was=el.dataset.state;
      el.dataset.key=key;el.dataset.state=loading?'loading':missing?'missing':'ready';
      const logo=pf?.logo?`<img src="${pf.logo}" alt="" decoding="async">`:`<span class="hero-id-mono" aria-hidden="true">${escapeHtml(mono)}</span>`;
      const move=day===null?'':`<span class="hero-id-day ${day>0.005?'is-up':day<-0.005?'is-down':''}" title="השינוי היום, מול סגירה קודמת"><bdi dir="ltr">${day>0?'+':day<0?'−':''}${escapeHtml(Math.abs(day).toFixed(2))}%</bdi> היום</span>`;
      el.innerHTML=`<span class="hero-id-logo${pf?.light?' is-light':''}">${logo}</span><span class="hero-id-text"><b dir="ltr">${escapeHtml(short)}</b>`+
        `<small>${loading?'<i class="hero-id-bar"></i>':escapeHtml(sub)}</small></span>${loading?'':move}`;
      el.setAttribute('aria-label',loading?'טוען נתונים על '+short:short+(sub?', '+sub:''));
      el.setAttribute('aria-busy',String(loading));
      if(was==='loading'&&!loading&&typeof motionAllowed==='function'&&motionAllowed())
        el.animate([{filter:'blur(6px)',opacity:.4},{filter:'blur(0)',opacity:1}],{duration:420,easing:'cubic-bezier(.22,1,.36,1)'});
    }
    function paint(){
      hero();
      if(active!=='position')return;
      const root=q('controlsBody');if(!root)return;
      for(const id of ['account','entry','fx']){
        const heading=root.querySelector('[data-field="'+id+'"] .field-heading');if(!heading)continue;
        if(id==='entry'){paintLive(heading);continue;}
        let el=heading.querySelector('.pos-quote');const L=lineFor(id);
        if(!L){el?.remove();continue;}
        if(!el){el=document.createElement('button');el.type='button';el.className='pos-quote';el.dataset.pq=id;heading.querySelector('label')?.after(el);}
        el.textContent=L.text;el.title=L.title||L.text;el.className='pos-quote'+(L.cls?' '+L.cls:'');
        el.dataset.act=L.act||'';el.tabIndex=L.act?0:-1;el.setAttribute('aria-disabled',String(!L.act));
      }
    }
    // ---------- prices ----------
    async function fetchQuote(opts={}){
      const st=s(),symbol=st.symbol,market=st.market;if(!symbol)return;
      const seq=++pq.seq;pq.symbol=symbol;pq.market=market;
      const k=MarketData.kindOf(symbol,market),now=Date.now(),A=typeof InvestAPI!=='undefined'?InvestAPI:null;
      // The portfolio's own quotes are used while they are fresh; nothing is written back to them.
      const held=A?.mk?.quotes?.[symbol],heldFx=A?.mk?.fx?.USDILS;
      const useHeld=!opts.force&&held&&!MarketData.needsRefresh(held,k,now)&&(A.pf?.instruments?.[symbol]?.market||market)===market;
      const useFx=!opts.force&&heldFx&&!MarketData.needsRefresh(heldFx,'fx',now);
      let quote=useHeld?held:null,fx=useFx?heldFx:null,status=useHeld?'ok':'loading';
      if(!useHeld||(!useFx&&isUsd())){
        if(!useHeld){pq.status='loading';pq.quote=null;paint();}
        try{
          const r=await MarketData.refresh({instruments:{[symbol]:{market}}},{quotes:{},fx:{}},{symbols:useHeld?[]:[symbol],fx:isUsd()&&!useFx,force:true});
          if(seq!==pq.seq)return;
          if(!useHeld){quote=r.market.quotes[symbol]||null;status=PositionQuote.outcome(r.report,symbol,r.market.stockProvider,typeof navigator!=='undefined'?navigator.onLine:true);}
          if(!fx)fx=r.market.fx.USDILS||null;
        }catch(e){if(seq!==pq.seq)return;if(!useHeld)status=typeof navigator!=='undefined'&&navigator.onLine===false?'offline':'none';}
      }
      if(seq!==pq.seq||s().symbol!==symbol||s().market!==market)return;
      pq.status=quote?'ok':status==='ok'?'none':status;pq.quote=quote;pq.fx=fx;pq.pending={};
      const pick=!!opts.pick;
      if(pick&&!(quote&&quote.price>0))delete auto().entry;   // v139: the old symbol's price is not this one's
      if(quote&&quote.price>0){
        const price=roundPrice(quote.price);
        if(pick||opts.retake||PositionQuote.mayReplace(s().entry,auto().entry))putEntry(price,pick);
        else if(Math.abs(price-s().entry)>1e-9)pq.pending.entry=price;
      }
      if(isUsd()&&fx&&fx.rate>0){
        const rate=Number(fx.rate.toFixed(4)),a=auto().fx;
        if(pick||!Number.isFinite(a)||PositionQuote.mayReplace(s().fx,a))put('fx',rate);
        else if(Math.abs(rate-s().fx)>1e-9)pq.pending.fx=rate;
      }
      saveState();paint();
    }
    // ---------- the account size ----------
    function fillAccount(){
      const A=typeof InvestAPI!=='undefined'?InvestAPI:null;if(!A?.calc)return;
      const v=PositionQuote.portfolioValue(A.calc,Date.now(),MarketData.isStale,(x,m)=>MarketData.kindOf(x,m));
      if(!v.fresh)return;
      const st=s(),f=field('account'),val=clamp(Math.round(v.ils/100),f[2],f[3]);
      if(!PositionQuote.mayFillAccount(st.account,auto().account,START_ACCOUNT))return;
      if(val!==st.account)put('account',val);else auto().account=val;
      saveState();paint();
    }
    // ---------- the field ----------
    function html(){
      const v=escapeHtml(s().symbol||'');
      return '<div class="pos-sym"><label for="positionSymbol">סימול</label><div class="pos-sym-box">'+
        '<input id="positionSymbol" type="text" value="'+v+'" dir="ltr" autocomplete="off" spellcheck="false" autocapitalize="characters" enterkeyhint="done" placeholder="לא חובה" '+
        'role="combobox" aria-autocomplete="list" aria-controls="positionSymbolList" aria-expanded="false" title="סימול הנייר. בחירה ממלאת את השוק, מחיר הכניסה ושער הדולר. אפשר להשאיר ריק.">'+
        '<ul class="pos-sym-ac" id="positionSymbolList" role="listbox" aria-label="ניירות מהתיק ומהלוג" hidden></ul></div></div>';
    }
    function renderList(){
      const input=q('positionSymbol'),box=q('positionSymbolList');if(!input||!box)return;
      ac.items=ac.open?PositionQuote.suggest(input.value,log(),6):[];
      if(ac.items.length===1&&ac.items[0].symbol===PositionQuote.clean(input.value)&&ac.items[0].symbol===s().symbol)ac.items=[];
      if(ac.idx>=ac.items.length)ac.idx=0;
      input.setAttribute('aria-expanded',String(!!ac.items.length));
      if(!ac.items.length){box.hidden=true;box.innerHTML='';input.removeAttribute('aria-activedescendant');return;}
      box.hidden=false;
      box.innerHTML=ac.items.map((x,i)=>'<li role="option" id="posSymOpt'+i+'" data-sym="'+escapeHtml(x.symbol)+'" aria-selected="'+(i===ac.idx)+'"><b dir="ltr">'+escapeHtml(x.symbol)+'</b>'+
        '<span>'+escapeHtml(x.name||positionMarkets[x.market]?.label||'')+'</span><small>'+(x.held>0?'בתיק · '+Number(x.held).toLocaleString('en-US',{maximumFractionDigits:6}):'בלוג')+'</small></li>').join('');
      input.setAttribute('aria-activedescendant','posSymOpt'+ac.idx);
    }
    function choose(raw){
      const st=s(),symbol=PositionQuote.clean(raw);
      ac.open=false;pq.bad=false;
      if(symbol===st.symbol){renderList();if(symbol&&pq.status!=='ok'&&pq.status!=='loading')fetchQuote({pick:true});return;}
      if(!symbol){st.symbol='';pq.status='idle';pq.quote=null;pq.pending={};pq.seq++;saveState();renderControls();renderResults();ac.quiet=true;q('positionSymbol')?.focus();ac.quiet=false;return;}
      if(!PositionQuote.valid(symbol)){pq.status='invalid';const input=q('positionSymbol');if(input)input.value=st.symbol||'';paintInvalid();return;}
      st.symbol=symbol;st.market=PositionQuote.marketOf(symbol,log().instruments,st.market);
      pq.status='loading';pq.pending={};
      saveState();renderControls();renderResults();
      ac.quiet=true;q('positionSymbol')?.focus();ac.quiet=false;   // back in the field, without opening the list again
      fetchQuote({pick:true});
    }
    function paintInvalid(){
      pq.status=s().symbol?pq.quote?'ok':'none':'idle';
      pq.bad=true;paint();
    }
    // Called by renderControls after the fields are drawn.
    function bind(){
      const input=q('positionSymbol');if(!input)return;
      input.addEventListener('input',()=>{ac.open=true;ac.idx=0;renderList();});
      input.addEventListener('focus',()=>{if(ac.quiet){ac.quiet=false;return;}ac.open=true;renderList();});
      // Leaving the field takes what was typed; leaving the window (another app, another tab) does not.
      // A field that was drawn again (a pick re-renders the panel) is gone: its blur must not pick its old text.
      input.addEventListener('blur',()=>setTimeout(()=>{if(!input.isConnected||document.activeElement===input||typeof document.hasFocus==='function'&&!document.hasFocus())return;const v=input.value;ac.open=false;renderList();if(PositionQuote.clean(v)!==s().symbol)choose(v);},120));
      input.addEventListener('keydown',e=>{
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(!ac.items.length){ac.open=true;renderList();}else ac.idx=(ac.idx+(e.key==='ArrowDown'?1:-1)+ac.items.length)%ac.items.length;renderList();e.preventDefault();return;}
        if(e.key==='Enter'){e.preventDefault();choose(ac.items.length?ac.items[ac.idx].symbol:input.value);return;}
        if(e.key==='Escape'){if(ac.items.length){e.preventDefault();e.stopPropagation();ac.open=false;renderList();}else{input.value=s().symbol||'';}}
      });
      q('positionSymbolList').addEventListener('pointerdown',e=>{const li=e.target.closest('[data-sym]');if(!li)return;e.preventDefault();choose(li.dataset.sym);});
      paint();
      const st=s();
      if(st.symbol&&(pq.symbol!==st.symbol||pq.market!==st.market||(pq.quote&&MarketData.needsRefresh(pq.quote,kind(),Date.now())))&&pq.status!=='loading')
        fetchQuote({pick:!!pq.symbol&&pq.symbol!==st.symbol});   // v139: another symbol than the last one takes its own price
      fillAccount();
    }
    // The lines are buttons: retry/refresh, or take the newer price into a field the user typed.
    document.addEventListener('click',e=>{
      const live=e.target.closest?.('#controlsBody .pos-live');
      if(live&&active==='position'){
        e.preventDefault();
        const act=live.dataset.act;
        if(act==='symbol'){const i=q('positionSymbol');i?.focus();i?.select?.();}
        else if(act==='live'){
          const v=Number.isFinite(pq.pending.entry)?pq.pending.entry:pq.quote?.price;
          pq.pending={};
          if(v>0)put('entry',roundPrice(v));
          saveState();paint();
          if(!pq.quote||MarketData.needsRefresh(pq.quote,kind(),Date.now()))fetchQuote({retake:true});
        }
        else if(act==='retry')fetchQuote({force:true,retake:isLive()||pq.status!=='ok'});
        return;
      }
      const b=e.target.closest?.('#controlsBody .pos-quote[data-act]');if(!b||!b.dataset.act||active!=='position')return;
      e.preventDefault();
      const id=b.dataset.pq;
      if(b.dataset.act==='apply'&&Number.isFinite(pq.pending[id])){const v=pq.pending[id];delete pq.pending[id];if(id==='entry')put('entry',v);else put(id,v);saveState();paint();return;}
      if(b.dataset.act==='retry')fetchQuote({force:true,retake:id==='entry'&&!PositionQuote.mayReplace(s().entry,auto().entry)});
    });
    // Every minute while the calculator is on show: a price older than its refresh time is asked for again.
    setInterval(()=>{
      if(active!=='position'||!s().symbol||pq.status==='loading'||typeof document!=='undefined'&&document.visibilityState==='hidden')return;
      const age=pq.quote?Date.now()-Date.parse(pq.quote.fetchedAt||pq.quote.asOf||0):Infinity;
      if(!pq.quote||MarketData.needsRefresh(pq.quote,kind(),Date.now()))fetchQuote({});
      else if(isLive()&&age>55000)fetchQuote({force:true});   // v139: the live price follows the market
    },60000);
    // The investments may get their prices after the calculator was drawn.
    if(typeof InvestAPI!=='undefined'&&InvestAPI)InvestAPI.onRefresh(()=>{if(active==='position')fillAccount();});
    return {html,bind,paint,hero,fetchQuote,fillAccount,state:pq};
  })();

  // v138: called by renderResults (65-calculator-results.js) for every calculator; the head shows only in position.
  function positionHeroIdentity(){try{positionSymbol.hero();}catch(_){}}

  // v137: the open risk at the stops of the portfolio, for the line under the ladder (65-calculator-results.js).
  function positionOpenRisk(){
    const A=typeof InvestAPI!=='undefined'?InvestAPI:null;if(!A?.calc)return null;
    return OpenRisk.compute(A.calc,A.pf?.settings?.fees);
  }

  // Dashboards and the chart builder. Every chart is a saved configuration over ChartData datasets, so it
  // updates when the data changes. Storage: anav.dashboards.v1. Colours are inline so exported SVG/PNG keep them.
  (function(){
    const box=q('investBody-boards');
    if(!box||!InvestAPI||typeof ChartData==='undefined')return;
    const A=InvestAPI,F=A.fmt,C=ChartData,KEY='anav.dashboards.v1';
    const COLORS=['#2f6461','#c08a3e','#5b6fa8','#9a5b7a','#6b8f4e','#b4654a','#4f8a9a','#7d6b9e','#a08f4a','#5f7f6a'];
    const POS='#2e7a4f',NEG='#b24a3c',INK='#4f463c',GRID='#ece4d8',AXIS='#cfc3b3';
    const uid=()=>'w'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    // ---------- default board ----------
    const W=(title,cfg,size)=>({id:uid(),size:size||'m',cfg:{title,...cfg}});
    function defaultBoard(){
      return {id:'b-default',name:'סקירה',range:'all',widgets:[
        W('שווי אחזקות',{dataset:'holdings',metrics:[{field:'valueIls',agg:'sum'}],type:'kpi'},'s'),
        W('נטו בעסקאות סגורות ($)',{dataset:'trades',metrics:[{field:'netUSD',agg:'sum'}],type:'kpi'},'s'),
        W('תשואה ממוצעת לעסקה',{dataset:'trades',metrics:[{field:'returnPct',agg:'avg'}],filters:[{field:'status',value:'סגורה'}],type:'kpi'},'s'),
        W('שווי התיק לאורך זמן',{dataset:'daily',x:'date',grain:'week',metrics:[{field:'value',agg:'last'}],type:'area'},'l'),
        W('רווח נטו לפי חודש ($)',{dataset:'trades',x:'endDate',grain:'month',metrics:[{field:'netUSD',agg:'sum'}],type:'bar'},'m'),
        W('חלוקת התיק לפי סקטור',{dataset:'holdings',x:'sector',metrics:[{field:'valueIls',agg:'sum'}],type:'donut'},'m'),
        W('הפקדות ומשיכות לפי חודש',{dataset:'actions',x:'date',grain:'month',metrics:[{field:'depositsILS',agg:'sum'}],type:'bar'},'m'),
        W('עמלות מצטברות ($)',{dataset:'actions',x:'date',grain:'month',metrics:[{field:'feeUSD',agg:'cum'}],type:'line'},'m'),
        W('ימי החזקה מול תשואה',{dataset:'trades',metrics:[{field:'days',agg:'avg'},{field:'returnPct',agg:'avg'}],filters:[{field:'status',value:'סגורה'}],type:'scatter'},'m'),
        W('תוצאות לפי נייר ($)',{dataset:'trades',x:'symbol',metrics:[{field:'netUSD',agg:'sum'}],type:'bar'},'m')]};
    }
    let store=(()=>{try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&Array.isArray(s.boards)&&s.boards.length)return s;}catch(_){}return {version:1,active:'b-default',boards:[defaultBoard()]};})();
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(store));}catch(_){A.toast('שמירת הלוחות נכשלה');}};
    const board=()=>store.boards.find(b=>b.id===store.active)||store.boards[0];
    let ds=null,dailyCache=null;
    function datasets(){if(!ds){dailyCache=A.daily();const p=A.periodOf('boards');ds=C.build({pf:A.pf,calc:p.current?A.calc:{...A.calc,holdings:A.asOf(p).holdings},daily:dailyCache,E:A.E});}return ds;}
    A.onRefresh(()=>{ds=null;if(!box.closest('[hidden]'))render();});
    window.addEventListener('anav:invest-view',e=>{if(e.detail?.view==='boards'&&e.detail?.area==='invest'){ds=null;render();}});
    // ---------- formatting by unit ----------
    const fmt=(v,unit)=>v===null||v===undefined||!Number.isFinite(v)?F.DASH:unit==='ILS'||unit==='USD'?F.money(Math.round(v),unit,{signed:false}):unit==='pct'?F.pct(v):unit==='days'?F.num(Math.round(v*10)/10):F.num(Math.round(v*100)/100);
    const plain=(v,unit)=>!Number.isFinite(v)?'—':unit==='ILS'||unit==='USD'?(v<0?'−':'')+(unit==='USD'?'$':'₪')+Math.abs(v/100).toLocaleString('en-US',{maximumFractionDigits:0}):unit==='pct'?v.toFixed(1)+'%':(Math.round(v*10)/10).toLocaleString('en-US');
    const short=(v,unit)=>unit==='ILS'||unit==='USD'?F.compact(v,unit):unit==='pct'?(v>=0?'':'−')+Math.abs(v).toFixed(Math.abs(v)<10?1:0)+'%':Math.abs(v)>=1e4?(v/1e3).toFixed(0)+'K':String(Math.round(v*10)/10);
    const xLabel=(x,grain)=>{if(!x)return '';if(grain==='month'&&/^\d{4}-\d{2}/.test(x))return x.slice(5,7)+'/'+x.slice(2,4);if(grain==='year'||grain==='quarter')return x;if(/^\d{4}-\d{2}-\d{2}$/.test(x))return x.slice(8,10)+'/'+x.slice(5,7)+'/'+x.slice(2,4);return x;};
    const ids=p=>p.ids&&p.ids.length?' data-ids="'+F.esc(p.ids.join(','))+'"':'';
    // Details card of a mark (ChartTip). The mark keeps its size; a transparent shape around it takes the pointer.
    const tipOf=(head,rows)=>ChartTip.attr(ChartTip.card(F.esc(head),rows.map(([k,v])=>[F.esc(k),'<bdi class="inv-num">'+F.esc(v)+'</bdi>'])));
    const tipG=(p,tip,hit,mark)=>'<g class="inv-ch-hit inv-tip-target"'+ids(p)+tip+'>'+hit+mark+'</g>';
    // ---------- renderers (SVG with inline colours) ----------
    function render1(cfg,w){
      const d=datasets(),r=C.compute(cfg,d,rangeOf());
      if(r.errors)return '<div class="inv-ch-err">'+r.errors.map(F.esc).join('<br>')+'</div>';
      const t=cfg.type;
      if(t==='kpi'){const s=r.series[0],v=s.points[0].y;return '<div class="inv-ch-kpi" data-ids="'+F.esc(s.points[0].ids.join(','))+'"><strong>'+fmt(v,s.unit)+'</strong><small>'+F.esc(s.name)+' · '+r.count+' רשומות</small></div>';}
      if(t==='table')return table(r);
      if(t==='donut')return donut(r,cfg);
      if(t==='scatter')return scatter(r,w);
      if(t==='heatmap')return heat(r);
      return axes(r,cfg,w);
    }
    function legend(r,cfg){if(cfg.legend===false||r.series.length<2)return '';return '<ul class="inv-ch-legend">'+r.series.map((s,i)=>'<li><i style="background:'+(COLORS[(i+(cfg.color||0))%COLORS.length])+'"></i>'+F.esc(s.name)+(s.axis===1?' (ציר ימני)':'')+'</li>').join('')+'</ul>';}
    function axes(r,cfg,w){
      const Wd=Math.max(280,w||520),H=220,L=58,R=r.units.length>1?58:12,T=10,B=26;
      const xs=r.xs,n=xs.length;if(!n)return '<p class="inv-none">אין נתונים בטווח.</p>';
      const stacked=cfg.type==='stacked',bar=cfg.type==='bar'||stacked;
      const range=ax=>{let lo=0,hi=0;
        if(stacked){xs.forEach((x,i)=>{let p=0,m=0;for(const s of r.series)if(s.axis===ax){const y=s.points[i].y||0;if(y>=0)p+=y;else m+=y;}hi=Math.max(hi,p);lo=Math.min(lo,m);});}
        else for(const s of r.series)if(s.axis===ax)for(const p of s.points)if(Number.isFinite(p.y)){hi=Math.max(hi,p.y);lo=Math.min(lo,p.y);}
        if(!bar&&r.series.some(s=>s.axis===ax&&s.points.some(p=>Number.isFinite(p.y)))){const ys=r.series.filter(s=>s.axis===ax).flatMap(s=>s.points.map(p=>p.y)).filter(Number.isFinite);lo=Math.min(...ys);hi=Math.max(...ys);const pad=(hi-lo)*0.06||Math.abs(hi)*0.05||1;lo-=pad;hi+=pad;}
        if(hi===lo)hi=lo+1;return [lo,hi];};
      const rg=[range(0),r.units.length>1?range(1):null];
      const Y=(v,ax)=>{const [lo,hi]=rg[ax||0];return T+(1-(v-lo)/(hi-lo))*(H-T-B);};
      const slot=(Wd-L-R)/n,X=i=>L+slot*(i+.5);
      let g='';
      for(let k=0;k<=3;k++){const v=rg[0][0]+(rg[0][1]-rg[0][0])*k/3,y=Y(v,0);g+='<line x1="'+L+'" x2="'+(Wd-R)+'" y1="'+y.toFixed(1)+'" y2="'+y.toFixed(1)+'" stroke="'+GRID+'"/><text x="'+(L-6)+'" y="'+(y+3).toFixed(1)+'" text-anchor="end" font-size="10" fill="#8b7f71">'+short(v,r.units[0])+'</text>';
        if(rg[1]){const v2=rg[1][0]+(rg[1][1]-rg[1][0])*k/3;g+='<text x="'+(Wd-R+6)+'" y="'+(y+3).toFixed(1)+'" font-size="10" fill="#8b7f71">'+short(v2,r.units[1])+'</text>';}}
      if(bar&&rg[0][0]<0&&rg[0][1]>0)g+='<line x1="'+L+'" x2="'+(Wd-R)+'" y1="'+Y(0,0).toFixed(1)+'" y2="'+Y(0,0).toFixed(1)+'" stroke="'+AXIS+'"/>';
      const every=Math.max(1,Math.ceil(n/Math.floor((Wd-L-R)/56)));
      xs.forEach((x,i)=>{const last=i===n-1,tail=n-1-i<every*.8;if(last||(i%every===0&&!tail))g+='<text x="'+(X(i)+26>Wd?Wd-1:X(i)).toFixed(1)+'" y="'+(H-8)+'" text-anchor="'+(X(i)+26>Wd?'end':'middle')+'" font-size="10" fill="#8b7f71">'+F.esc(xLabel(x,r.grain))+'</text>';});
      const single=r.series.length===1&&!r.series[0].group;
      if(bar){
        const bs=r.series.filter(s=>s.axis===0||!stacked);const per=stacked?1:bs.length,bw=Math.max(2,Math.min(34,slot*0.72/per));
        xs.forEach((x,i)=>{let p=0,m=0;bs.forEach((s,j)=>{const pt=s.points[i],y=pt.y;if(!Number.isFinite(y))return;
          const col=single?(y>=0?POS:NEG):COLORS[(j+(cfg.color||0))%COLORS.length];
          let y0,y1;if(stacked){if(y>=0){y0=Y(p,0);y1=Y(p+y,0);p+=y;}else{y0=Y(m,0);y1=Y(m+y,0);m+=y;}}else{y0=Y(Math.max(rg[s.axis][0],0),s.axis);y1=Y(y,s.axis);}
          const xx=stacked?X(i)-bw/2:X(i)-bw*per/2+bw*j;
          const hw=per===1?slot:bw,hx=per===1?X(i)-slot/2:xx;
          g+=tipG(pt,tipOf(xLabel(x,r.grain),[[s.name,plain(y,s.unit)]]),stacked?'':'<rect class="inv-hit" fill="none" x="'+hx.toFixed(2)+'" y="'+T+'" width="'+hw.toFixed(2)+'" height="'+(H-T-B)+'"/>',
            '<rect data-tip-mark="" x="'+xx.toFixed(1)+'" y="'+Math.min(y0,y1).toFixed(1)+'" width="'+(bw-1).toFixed(1)+'" height="'+Math.max(1,Math.abs(y1-y0)).toFixed(1)+'" rx="2" fill="'+col+'"/>');});});
      }else{
        r.series.forEach((s,j)=>{const col=COLORS[(j+(cfg.color||0))%COLORS.length];let path='',pen=false,area='';
          s.points.forEach((pt,i)=>{if(!Number.isFinite(pt.y)){pen=false;return;}path+=(pen?'L':'M')+X(i).toFixed(1)+' '+Y(pt.y,s.axis).toFixed(1)+' ';pen=true;});
          if(cfg.type==='area'){const first=s.points.findIndex(p=>Number.isFinite(p.y)),last=s.points.length-1-[...s.points].reverse().findIndex(p=>Number.isFinite(p.y));
            if(first>=0)area='<path d="'+path+'L'+X(last).toFixed(1)+' '+(H-B)+' L'+X(first).toFixed(1)+' '+(H-B)+' Z" fill="'+col+'" fill-opacity=".14"/>';}
          g+=area+'<path d="'+path+'" fill="none" stroke="'+col+'" stroke-width="2.2" stroke-linejoin="round"'+(s.axis===1?' stroke-dasharray="6 4"':'')+'/>';
          s.points.forEach((pt,i)=>{if(Number.isFinite(pt.y)&&(n<=60||cfg.labels)){const at='cx="'+X(i).toFixed(1)+'" cy="'+Y(pt.y,s.axis).toFixed(1)+'"';g+=tipG(pt,tipOf(xLabel(xs[i],r.grain),[[s.name,plain(pt.y,s.unit)]]),'<circle class="inv-hit" fill="none" '+at+' r="'+Math.max(4,Math.min(11,slot/2)).toFixed(1)+'"/>','<circle data-tip-mark="" '+at+' r="'+(n>60?1.5:3)+'" fill="'+col+'"/>');}});});
      }
      if(cfg.labels&&n<=24)r.series.forEach((s,j)=>s.points.forEach((pt,i)=>{if(Number.isFinite(pt.y))g+='<text x="'+X(i).toFixed(1)+'" y="'+(Y(pt.y,s.axis)-5).toFixed(1)+'" text-anchor="middle" font-size="9.5" fill="'+INK+'">'+short(pt.y,s.unit)+'</text>';}));
      return '<svg viewBox="0 0 '+Wd+' '+H+'" xmlns="http://www.w3.org/2000/svg" font-family="Heebo, Arial, sans-serif" role="img" dir="ltr">'+g+'</svg>'+legend(r,cfg)+unitNote(r);
    }
    const unitNote=r=>'<small class="inv-ch-units">יחידות: '+r.units.map(u=>C.UNIT[u]?.label||u).join(' · ')+(r.units.length>1?' (ימין: '+(C.UNIT[r.units[1]]?.label||'')+')':'')+'</small>';
    function donut(r,cfg){
      const s=r.series[0],pts=s.points.filter(p=>p.y>0),tot=pts.reduce((a,p)=>a+p.y,0);
      if(!tot)return '<p class="inv-none">אין ערכים חיוביים לחלוקה.</p>';
      let a=-Math.PI/2,g='';const R1=64,r1=40,c=72;const pt=(rad,ang)=>(c+rad*Math.cos(ang)).toFixed(2)+' '+(c+rad*Math.sin(ang)).toFixed(2);
      const items=pts.map((p,i)=>{const fr=p.y/tot,a2=a+fr*Math.PI*2,lg=fr>.5?1:0,col=COLORS[(i+(cfg.color||0))%COLORS.length];
        const d=fr>.9999?'M'+pt(R1,0)+'A'+R1+' '+R1+' 0 1 1 '+pt(R1,Math.PI)+'A'+R1+' '+R1+' 0 1 1 '+pt(R1,0)+'M'+pt(r1,0)+'A'+r1+' '+r1+' 0 1 0 '+pt(r1,Math.PI)+'A'+r1+' '+r1+' 0 1 0 '+pt(r1,0)+'Z':'M'+pt(R1,a)+'A'+R1+' '+R1+' 0 '+lg+' 1 '+pt(R1,a2)+'L'+pt(r1,a2)+'A'+r1+' '+r1+' 0 '+lg+' 0 '+pt(r1,a)+'Z';
        a=a2;g+='<path d="'+d+'" fill="'+col+'" fill-rule="evenodd" class="inv-ch-hit inv-tip-target"'+ids(p)+tipOf(p.x,[['ערך',plain(p.y,s.unit)],['חלק',(fr*100).toFixed(1)+'%']])+'/>';return {p,fr,col};});
      return '<div class="inv-donut-row"><svg viewBox="0 0 144 144" xmlns="http://www.w3.org/2000/svg" role="img" style="width:136px;flex:none">'+g+'</svg><ul class="inv-legend">'+items.map(x=>'<li class="inv-ch-hit"'+ids(x.p)+'><i style="background:'+x.col+'"></i><bdi>'+F.esc(x.p.x)+'</bdi><b>'+(x.fr*100).toFixed(1)+'%</b></li>').join('')+'</ul></div>'+unitNote({units:[s.unit]});
    }
    function scatter(r,w){
      const Wd=Math.max(280,w||520),H=230,L=56,R=12,T=10,B=30,P=r.points;if(!P.length)return '<p class="inv-none">אין נקודות.</p>';
      const xr=[Math.min(...P.map(p=>p.x)),Math.max(...P.map(p=>p.x))],yr=[Math.min(0,...P.map(p=>p.y)),Math.max(0,...P.map(p=>p.y))];
      if(xr[0]===xr[1])xr[1]++;if(yr[0]===yr[1])yr[1]++;
      const X=v=>L+(v-xr[0])/(xr[1]-xr[0])*(Wd-L-R),Y=v=>T+(1-(v-yr[0])/(yr[1]-yr[0]))*(H-T-B);
      let g='<line x1="'+L+'" x2="'+(Wd-R)+'" y1="'+Y(0).toFixed(1)+'" y2="'+Y(0).toFixed(1)+'" stroke="'+AXIS+'"/>';
      for(let k=0;k<=3;k++){const v=yr[0]+(yr[1]-yr[0])*k/3;g+='<text x="'+(L-6)+'" y="'+(Y(v)+3).toFixed(1)+'" text-anchor="end" font-size="10" fill="#8b7f71">'+short(v,r.yMetric.f.unit)+'</text>';const xv=xr[0]+(xr[1]-xr[0])*k/3;g+='<text x="'+X(xv).toFixed(1)+'" y="'+(H-12)+'" text-anchor="middle" font-size="10" fill="#8b7f71">'+short(xv,r.xMetric.f.unit)+'</text>';}
      for(const p of P){const at='cx="'+X(p.x).toFixed(1)+'" cy="'+Y(p.y).toFixed(1)+'"';g+=tipG(p,tipOf(p.label,[[r.xMetric.f.label,plain(p.x,r.xMetric.f.unit)],[r.yMetric.f.label,plain(p.y,r.yMetric.f.unit)]]),'<circle class="inv-hit" fill="none" '+at+' r="9"/>','<circle data-tip-mark="" '+at+' r="4" fill="'+(p.y>=0?POS:NEG)+'" fill-opacity=".75"/>');}
      return '<svg viewBox="0 0 '+Wd+' '+H+'" xmlns="http://www.w3.org/2000/svg" font-family="Heebo, Arial, sans-serif" role="img" dir="ltr">'+g+'<text x="'+(Wd-R)+'" y="'+(H-1)+'" text-anchor="end" font-size="10" fill="'+INK+'">'+F.esc(r.xMetric.f.label)+'</text></svg><small class="inv-ch-units">ציר אופקי: '+F.esc(r.xMetric.f.label)+' · ציר אנכי: '+F.esc(r.yMetric.f.label)+'</small>';
    }
    function heat(r){
      const s=r.series,vals=s.flatMap(x=>x.points.map(p=>p.y)).filter(Number.isFinite),mx=Math.max(1e-9,...vals.map(Math.abs));
      const cell=v=>{if(!Number.isFinite(v))return '#f4efe8';const a=Math.min(1,Math.abs(v)/mx);return v>=0?'rgba(46,122,79,'+(0.12+a*0.75).toFixed(2)+')':'rgba(178,74,60,'+(0.12+a*0.75).toFixed(2)+')';};
      return '<div class="inv-table-wrap"><table class="inv-table inv-heat"><thead><tr><th></th>'+r.xs.map(x=>'<th>'+F.esc(xLabel(x,r.grain))+'</th>').join('')+'</tr></thead><tbody>'+
        s.map(row=>'<tr><td>'+F.esc(row.group||row.name)+'</td>'+row.points.map(p=>'<td class="inv-ch-hit inv-tip-target" style="background:'+cell(p.y)+'"'+ids(p)+tipOf(row.group||row.name,[['ערך',plain(p.y,row.unit)]])+'>'+(Number.isFinite(p.y)?short(p.y,row.unit):'')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    }
    function table(r){
      if(r.kind==='single')return '<div class="inv-table-wrap"><table class="inv-table"><tbody>'+r.series.map(s=>'<tr><td>'+F.esc(s.name)+'</td><td>'+fmt(s.points[0].y,s.unit)+'</td></tr>').join('')+'</tbody></table></div>';
      if(r.kind==='scatter')return '<p class="inv-none">טבלה לא זמינה לפיזור.</p>';
      return '<div class="inv-table-wrap"><table class="inv-table"><thead><tr><th></th>'+r.series.map(s=>'<th>'+F.esc(s.name||'ערך')+'</th>').join('')+'</tr></thead><tbody>'+
        r.xs.map((x,i)=>'<tr><td>'+F.esc(xLabel(x,r.grain))+'</td>'+r.series.map(s=>'<td class="inv-ch-hit"'+ids(s.points[i])+'>'+fmt(s.points[i].y,s.unit)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    }
    // ---------- shared period filter ----------
    function rangeOf(){const p=A.periodOf('boards');if(!p.all)return {from:p.from,to:p.to};const b=board(),t=A.E.todayIso(),days={'1m':30,'3m':91,'6m':182,'1y':365}[b.range];return days?{from:new Date(Date.parse(t+'T00:00:00Z')-days*864e5).toISOString().slice(0,10),to:t}:{};}
    // ---------- board view ----------
    function render(){
      const b=board(),RANGES=[['1m','חודש'],['3m','3 חודשים'],['6m','חצי שנה'],['1y','שנה'],['all','הכול']];
      let h='<div class="inv-toolbar inv-boards-bar"><label class="inv-board-pick"><span class="inv-sr">לוח</span><select data-bd="pick">'+store.boards.map(x=>'<option value="'+x.id+'"'+(x.id===b.id?' selected':'')+'>'+F.esc(x.name)+'</option>').join('')+'</select></label>'+
        '<button type="button" class="invest-btn" data-bd="new">לוח חדש</button><button type="button" class="invest-btn" data-bd="rename">שינוי שם</button>'+(store.boards.length>1?'<button type="button" class="invest-btn" data-bd="delete-board">מחיקת לוח</button>':'')+
        (!A.periodOf('boards').all?'':'<div class="inv-chips" role="group" aria-label="תקופה לכל הלוח">'+RANGES.map(([k,l])=>'<button type="button" class="inv-chip" data-bd="range" data-val="'+k+'" aria-pressed="'+(b.range===k)+'">'+l+'</button>').join('')+'</div>')+
        '<button type="button" class="invest-btn invest-primary" data-bd="add">+ גרף</button></div>';
      if(!A.pf.transactions.length){box.innerHTML=h+F.empty(A.ICON.line,'אין עדיין נתונים לגרפים','הגרפים נבנים מהפעולות, מהאחזקות ומהביצועים. אחרי רישום או ייבוא הם יתמלאו לבד.');return;}
      h+='<div class="inv-board">'+b.widgets.map((w,i)=>widget(w,i,b.widgets.length)).join('')+'</div>';
      h+='<p class="inv-foot">כל גרף שמור מתעדכן כשהנתונים משתנים. לחיצה על עמודה, נקודה או פרוסה מציגה את הרשומות שמאחוריה. התקופה למעלה חלה על כל הגרפים שיש להם תאריך. ייצוא SVG/PNG שומר תמונת מצב עם תאריך.</p>';
      box.innerHTML=h;
      // Draw each chart at the real width of its card, so text keeps its size.
      for(const w of b.widgets){const el=box.querySelector('[data-w="'+w.id+'"] .inv-w-body');if(el)el.innerHTML=render1(w.cfg,Math.max(260,el.clientWidth-4));}
    }
    function widget(w,i,n){
      return '<section class="inv-widget inv-w-'+w.size+'" data-w="'+w.id+'"><header><h3>'+F.esc(w.cfg.title||'גרף')+'</h3><div class="inv-w-tools">'+
        '<button type="button" data-bd="move" data-dir="-1" title="הזזה אחורה"'+(i===0?' disabled':'')+'><i class="inv-tri is-start" aria-hidden="true"></i><span class="inv-sr">הזזה אחורה</span></button><button type="button" data-bd="move" data-dir="1" title="הזזה קדימה"'+(i===n-1?' disabled':'')+'><i class="inv-tri is-end" aria-hidden="true"></i><span class="inv-sr">הזזה קדימה</span></button>'+
        '<button type="button" data-bd="size" title="שינוי גודל">'+({s:'S',m:'M',l:'L'}[w.size])+'</button><button type="button" data-bd="edit">עריכה</button>'+
        '<button type="button" data-bd="svg" title="ייצוא SVG">SVG</button><button type="button" data-bd="png" title="ייצוא PNG">PNG</button><button type="button" data-bd="remove" title="הסרה מהלוח">×</button></div></header>'+
        '<div class="inv-w-body"></div></section>';
    }
    // ---------- drill-down ----------
    function drill(cfg,idList){
      const d=datasets()[cfg.dataset];if(!d)return;
      const set=new Set(idList),rows=d.rows.filter(r=>set.has(String(r.id)));
      const cols=Object.entries(d.fields).slice(0,8);
      const body='<div class="inv-table-wrap"><table class="inv-table"><thead><tr>'+cols.map(([,f])=>'<th>'+F.esc(f.label)+'</th>').join('')+'</tr></thead><tbody>'+
        rows.map(r=>'<tr'+(cfg.dataset==='trades'?' class="inv-trade" data-open-trade="'+r.id+'"':'')+'>'+cols.map(([k,f])=>'<td>'+(f.type==='num'?fmt(r[k],f.unit):f.type==='date'?F.date(r[k]):F.esc(r[k]??'—'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
        (cfg.dataset==='trades'?'<p class="inv-foot">לחיצה על עסקה פותחת את הניתוח שלה.</p>':'');
      openDialog('הרשומות שמאחורי הנקודה ('+rows.length+')',body,null);
    }
    // ---------- dialog (builder and drill-down share it) ----------
    document.body.insertAdjacentHTML('beforeend','<div class="tool-overlay inv-overlay" id="invChOverlay" hidden><section class="tool-dialog inv-dialog inv-builder" role="dialog" aria-modal="true" aria-labelledby="invChTitle">'+
      '<header class="tool-head"><div><h2 id="invChTitle"></h2></div><button type="button" class="tool-close" data-ch-close aria-label="סגירה">×</button></header><div class="tool-content" id="invChBody"></div></section></div>');
    const ov=q('invChOverlay');let opener=null,editing=null,draft=null;
    function openDialog(t,html,onOpen){opener=document.activeElement;q('invChTitle').textContent=t;q('invChBody').innerHTML=html;ov.hidden=false;document.body.classList.add('schedule-open');onOpen&&onOpen();}
    function closeDialog(){ov.hidden=true;document.body.classList.remove('schedule-open');editing=null;draft=null;opener?.focus?.();}
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-ch-close]')){closeDialog();return;}
      const tr=e.target.closest('[data-open-trade]');if(tr){const id=tr.dataset.openTrade;closeDialog();A.openTrade(id);return;}
      const ty=e.target.closest('[data-ch-type]');if(ty&&!ty.disabled){draft.type=ty.dataset.chType;builder();return;}
      if(e.target.closest('[data-ch-suggest]')){draft.type=C.suggest(draft,datasets());builder();return;}
      if(e.target.closest('[data-ch-save]'))saveDraft();
    });
    ov.addEventListener('pointerdown',e=>{if(e.target===ov)closeDialog();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ov.hidden){e.preventDefault();closeDialog();}});
    // ---------- builder ----------
    function openBuilder(w){
      editing=w?w.id:null;
      draft=w?JSON.parse(JSON.stringify({...w.cfg,size:w.size})):{title:'',dataset:'trades',x:'endDate',grain:'month',group:'',metrics:[{field:'netUSD',agg:'sum'}],type:'bar',filters:[],legend:true,labels:false,color:0,size:'m'};
      openDialog(w?'עריכת גרף':'גרף חדש','',()=>builder());
    }
    function opt(v,l,sel){return '<option value="'+F.esc(v)+'"'+(String(sel)===String(v)?' selected':'')+'>'+F.esc(l)+'</option>';}
    function builder(){
      const D=datasets(),d=D[draft.dataset],fl=Object.entries(d.fields);
      const nums=fl.filter(([,f])=>f.type==='num'),cats=fl.filter(([,f])=>f.type==='cat'),xsel=fl.filter(([,f])=>f.type!=='num');
      if(draft.x&&!d.fields[draft.x])draft.x='';if(draft.group&&!d.fields[draft.group])draft.group='';
      draft.metrics=draft.metrics.filter(m=>m.agg==='count'||d.fields[m.field]);if(!draft.metrics.length)draft.metrics=[{field:nums[0]?.[0]||'',agg:nums[0]?C.aggsFor(nums[0][1])[0]:'count'}];
      for(const m of draft.metrics)if(m.agg!=='count'&&!C.aggsFor(d.fields[m.field]).includes(m.agg))m.agg=C.aggsFor(d.fields[m.field])[0];
      const chk=C.check({...draft,type:null},D);
      if(!chk.types.includes(draft.type))draft.type=C.suggest(draft,D);
      const xf=draft.x?d.fields[draft.x]:null;
      const metricRow=(m,i)=>'<div class="inv-ch-metric"><select data-ch="mfield" data-i="'+i+'" aria-label="מדד '+(i+1)+'">'+opt('__count','ספירת רשומות',m.agg==='count'?'__count':m.field)+nums.map(([k,f])=>opt(k,f.label,m.agg==='count'?'':m.field)).join('')+'</select>'+
        (m.agg==='count'?'':'<select data-ch="magg" data-i="'+i+'" aria-label="עיבוד">'+C.aggsFor(d.fields[m.field]).map(a=>opt(a,C.AGGS[a],m.agg)).join('')+'</select>')+
        (i>0?'<button type="button" class="inv-mini" data-ch="mdel" data-i="'+i+'">הסרה</button>':'')+'</div>';
      const fvals=draft.filters[0]?.field?[...new Set(d.rows.map(r=>r[draft.filters[0].field]).filter(v=>v!==null&&v!==undefined))].sort():[];
      const preview=render1({...draft},Math.min(640,(q('invChBody').clientWidth||640)-40));
      let h='<div class="inv-ch-grid">'+
        '<label class="inv-field"><span>1 · מקור נתונים</span><select data-ch="dataset">'+Object.entries(D).map(([k,v])=>opt(k,v.label+' ('+v.rows.length+')',draft.dataset)).join('')+'</select></label>'+
        '<label class="inv-field"><span>2 · ציר X</span><select data-ch="x">'+opt('','ללא ציר (כרטיס מדד / פיזור)',draft.x)+xsel.map(([k,f])=>opt(k,f.label,draft.x)).join('')+'</select></label>'+
        (xf?.type==='date'?'<label class="inv-field"><span>רזולוציה</span><select data-ch="grain">'+Object.entries(C.GRAINS).map(([k,l])=>opt(k,l,draft.grain)).join('')+'</select></label>':'')+
        '<label class="inv-field"><span>3 · חלוקה לקבוצות</span><select data-ch="group">'+opt('','ללא',draft.group)+cats.filter(([k])=>k!==draft.x).map(([k,f])=>opt(k,f.label,draft.group)).join('')+'</select></label>'+
        '<div class="inv-field inv-wide"><span>4 · מדדים ועיבוד</span>'+draft.metrics.map(metricRow).join('')+(draft.metrics.length<2?'<button type="button" class="inv-mini" data-ch="madd">+ מדד שני</button>':'')+'</div>'+
        '<label class="inv-field"><span>5 · סינון</span><select data-ch="ffield">'+opt('','ללא',draft.filters[0]?.field||'')+cats.map(([k,f])=>opt(k,f.label,draft.filters[0]?.field||'')).join('')+'</select></label>'+
        (draft.filters[0]?.field?'<label class="inv-field"><span>ערך</span><select data-ch="fvalue">'+opt('','—',draft.filters[0].value||'')+fvals.map(v=>opt(v,v,draft.filters[0].value)).join('')+'</select></label>':'')+
        '<div class="inv-field inv-wide"><span>6 · סוג גרף</span><div class="inv-ch-types">'+Object.entries(C.TYPES).map(([k,l])=>'<button type="button" data-ch-type="'+k+'" aria-pressed="'+(draft.type===k)+'"'+(chk.types.includes(k)?'':' disabled title="'+F.esc(chk.why[k]||'')+'"')+'>'+l+'</button>').join('')+
        '<button type="button" class="inv-mini" data-ch-suggest>הצעה מתאימה</button></div></div>'+
        '<label class="inv-field inv-wide"><span>7 · כותרת</span><input type="text" data-ch="title" maxlength="60" value="'+F.esc(draft.title||'')+'" placeholder="לדוגמה: רווח נטו לפי חודש"></label>'+
        '<label class="inv-field"><span>צבע</span><select data-ch="color">'+COLORS.map((c,i)=>opt(i,['טורקיז','זהב','כחול','שזיף','ירוק','חמרה','ים','סגול','חרדל','זית'][i],draft.color)).join('')+'</select></label>'+
        '<label class="inv-field"><span>גודל בלוח</span><select data-ch="size">'+opt('s','קטן',draft.size)+opt('m','בינוני',draft.size)+opt('l','רוחב מלא',draft.size)+'</select></label>'+
        '<label class="inv-check"><input type="checkbox" data-ch="legend"'+(draft.legend!==false?' checked':'')+'><span>מקרא</span></label>'+
        '<label class="inv-check"><input type="checkbox" data-ch="labels"'+(draft.labels?' checked':'')+'><span>תוויות ערכים</span></label>'+
        '</div><div class="inv-ch-preview"><h3>תצוגה מקדימה</h3>'+preview+'</div>'+
        '<div class="inv-form-actions"><button type="button" class="tool-primary" data-ch-save>'+(editing?'עדכון הגרף':'הוספה ללוח')+'</button><button type="button" class="inv-ghost" data-ch-close>ביטול</button></div>';
      q('invChBody').innerHTML=h;
    }
    ov.addEventListener('change',e=>{
      const el=e.target,k=el.dataset.ch;if(!k||!draft)return;const i=+el.dataset.i;
      if(k==='dataset'){draft.dataset=el.value;const d=datasets()[el.value],f=Object.entries(d.fields);draft.x=(f.find(([,x])=>x.type==='date')||[''])[0];draft.group='';draft.filters=[];const nm=f.find(([,x])=>x.type==='num');draft.metrics=[nm?{field:nm[0],agg:C.aggsFor(nm[1])[0]}:{agg:'count'}];}
      else if(k==='x')draft.x=el.value;
      else if(k==='grain')draft.grain=el.value;
      else if(k==='group')draft.group=el.value;
      else if(k==='mfield'){draft.metrics[i]=el.value==='__count'?{agg:'count'}:{field:el.value,agg:C.aggsFor(datasets()[draft.dataset].fields[el.value])[0]};}
      else if(k==='magg')draft.metrics[i].agg=el.value;
      else if(k==='ffield')draft.filters=el.value?[{field:el.value,value:''}]:[];
      else if(k==='fvalue')draft.filters[0].value=el.value;
      else if(k==='color')draft.color=+el.value;
      else if(k==='size')draft.size=el.value;
      else if(k==='legend')draft.legend=el.checked;
      else if(k==='labels')draft.labels=el.checked;
      else if(k==='title'){draft.title=el.value;return;}
      builder();
    });
    ov.addEventListener('input',e=>{if(e.target.dataset.ch==='title'&&draft)draft.title=e.target.value;});
    ov.addEventListener('click',e=>{const b=e.target.closest('[data-ch="madd"],[data-ch="mdel"]');if(!b||!draft)return;
      if(b.dataset.ch==='madd'){const n=Object.entries(datasets()[draft.dataset].fields).filter(([,f])=>f.type==='num');const cur=draft.metrics[0];const pick=n.find(([k])=>k!==cur.field)||n[0];draft.metrics.push(pick?{field:pick[0],agg:C.aggsFor(pick[1])[0]}:{agg:'count'});}
      else draft.metrics.splice(+b.dataset.i,1);builder();});
    function saveDraft(){
      const D=datasets(),chk=C.check(draft,D);if(chk.errors.length){A.toast(chk.errors[0]);return;}
      const {size,...cfg}=draft;if(!cfg.title)cfg.title=autoTitle(cfg,D);
      const b=board();
      const ew=editing&&b.widgets.find(x=>x.id===editing);
      if(ew){ew.cfg=cfg;ew.size=size||ew.size;}
      else b.widgets.push({id:uid(),size:size||'m',cfg}); // a chart removed meanwhile in another tab comes back as a new one
      save();closeDialog();render();A.toast(editing?'הגרף עודכן':'הגרף נוסף ללוח');
    }
    function autoTitle(cfg,D){const d=D[cfg.dataset],m=cfg.metrics[0],ml=m.agg==='count'?'מספר '+d.label:C.AGGS[m.agg]+' '+d.fields[m.field].label;return ml+(cfg.x?' לפי '+d.fields[cfg.x].label:'');}
    // ---------- export ----------
    function exportWidget(w,kind){
      const el=box.querySelector('[data-w="'+w.id+'"] .inv-w-body svg');
      if(!el){A.toast('לגרף הזה אין תמונה לייצוא (כרטיס או טבלה)');return;}
      const vb=el.viewBox.baseVal,stamp=new Date().toISOString().slice(0,16).replace('T',' ');
      const clone=el.cloneNode(true);clone.setAttribute('width',vb.width);clone.setAttribute('height',vb.height+34);clone.setAttribute('viewBox','0 -34 '+vb.width+' '+(vb.height+34));
      clone.insertAdjacentHTML('afterbegin','<rect x="0" y="-34" width="'+vb.width+'" height="'+(vb.height+34)+'" fill="#fffdf9"/><text x="'+(vb.width-8)+'" y="-14" text-anchor="end" font-size="13" font-weight="700" fill="#2b2621" direction="rtl">'+F.esc(w.cfg.title||'')+'</text><text x="8" y="-14" font-size="10" fill="#8b7f71">A.NAV · '+stamp+'</text>');
      clone.querySelectorAll('title,.inv-hit').forEach(t=>t.remove());
      clone.querySelectorAll('[data-tip]').forEach(t=>t.removeAttribute('data-tip'));
      const svg=new XMLSerializer().serializeToString(clone),name=(w.cfg.title||'chart').replace(/[\\/:*?"<>|]+/g,'-')+' '+stamp.slice(0,10);
      const dl=(blob,ext)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name+'.'+ext;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);};
      if(kind==='svg'){dl(new Blob([svg],{type:'image/svg+xml'}),'svg');return;}
      const img=new Image(),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
      img.onload=()=>{const c=document.createElement('canvas');c.width=vb.width*2;c.height=(vb.height+34)*2;const x=c.getContext('2d');x.scale(2,2);x.drawImage(img,0,0);URL.revokeObjectURL(url);c.toBlob(b=>b&&dl(b,'png'),'image/png');};
      img.onerror=()=>{URL.revokeObjectURL(url);A.toast('ייצוא PNG נכשל; אפשר לייצא SVG');};img.src=url;
    }
    // ---------- board events ----------
    box.addEventListener('click',e=>{
      const hit=e.target.closest('.inv-ch-hit[data-ids],.inv-ch-kpi[data-ids]');
      if(hit){const w=board().widgets.find(x=>x.id===hit.closest('[data-w]')?.dataset.w);if(w)drill(w.cfg,hit.dataset.ids.split(','));return;}
      const el=e.target.closest('[data-bd]');if(!el)return;
      const b=board(),act=el.dataset.bd,wid=el.closest('[data-w]')?.dataset.w,idx=b.widgets.findIndex(x=>x.id===wid),w=b.widgets[idx];
      if(act==='add')openBuilder(null);
      else if(act==='edit'&&w)openBuilder(w);
      else if(act==='remove'&&w){b.widgets.splice(idx,1);save();render();A.toast('הגרף הוסר',()=>{b.widgets.splice(idx,0,w);save();render();});}
      else if(act==='move'&&w){const j=idx+Number(el.dataset.dir);if(j>=0&&j<b.widgets.length){b.widgets.splice(idx,1);b.widgets.splice(j,0,w);save();render();}}
      else if(act==='size'&&w){w.size={s:'m',m:'l',l:'s'}[w.size]||'m';save();render();}
      else if((act==='svg'||act==='png')&&w)exportWidget(w,act);
      else if(act==='range'){b.range=el.dataset.val;save();render();}
      else if(act==='new'){const name=prompt('שם הלוח החדש','לוח '+(store.boards.length+1));if(!name)return;const nb={id:'b'+uid(),name:name.slice(0,40),range:'all',widgets:[]};store.boards.push(nb);store.active=nb.id;save();render();}
      else if(act==='rename'){const name=prompt('שם הלוח',b.name);if(name){b.name=name.slice(0,40);save();render();}}
      else if(act==='delete-board'){if(!confirm('למחוק את הלוח "'+b.name+'"? הגרפים שבו יימחקו.'))return;const i=store.boards.indexOf(b),rm=b;store.boards.splice(i,1);store.active=store.boards[0].id;save();render();A.toast('הלוח נמחק',()=>{store.boards.splice(i,0,rm);store.active=rm.id;save();render();});}
    });
    box.addEventListener('change',e=>{if(e.target.dataset.bd==='pick'){store.active=e.target.value;save();render();}});
    box.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('.inv-ch-hit')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
    // v074: another tab saved the boards. Take its copy, so this tab never writes an older one over it.
    // This tab keeps showing its own board while that board still exists; an open "undo" was made for the older copy.
    window.addEventListener('storage',e=>{
      if(e.key!==KEY&&e.key!==null)return;
      let s=null;try{s=JSON.parse(localStorage.getItem(KEY)||'null');}catch(_){}
      if(!s||!Array.isArray(s.boards)||!s.boards.length)return;
      const mine=store.active;store=s;if(store.boards.some(b=>b.id===mine))store.active=mine;
      q('invToast').hidden=true;
      if(!box.closest('[hidden]'))render();
    });
    let rz=null;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!box.closest('[hidden]'))render();},200);});
    if(!box.closest('[hidden]'))render();
  })();

  // Budget "מסקנות" tab (v077): filters in one row, findings in words, tiles, and charts of every imported month.
  // Numbers come from BudgetInsights; 98-budget.js calls draw() with its state and helpers. Charts: one series = the accent;
  // splits use the validated categorical order of 072 (slots 1-3, grey for "not labelled"); every chart has a hover card
  // (ChartTip) and its numbers in a table. Time runs left to right, as in the other charts of the site.
  const BudgetInsightsView=(()=>{
    const I=BudgetInsights,NS='http://www.w3.org/2000/svg';
    const SPLIT={need:{label:'צורך ומותרות',order:['צורך','מותרות','אחר','ללא'],names:{ללא:'לא סווג'}},type:{label:'שוטף וחד״פ',order:['שוטף','חדפ','ללא'],names:{חדפ:'חד״פ',ללא:'לא סווג'}}};
    const COLORS=['#2a78d6','#eb6834','#1baf7a'],GREY='#9a8f82';
    const DAYS=['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
    const RANGES=[['3','3 חודשים'],['6','6 חודשים'],['12','12 חודשים'],['all','הכול'],['custom','טווח']];
    let ctx=null,last=null;

    function filterOf(c){
      const s=c.ins,keys=Object.keys(c.state.months).sort();
      let from='',to='';
      if(s.range==='custom'){from=s.from;to=s.to;if(from&&to&&from>to)[from,to]=[to,from];}
      else if(s.range!=='all'&&keys.length){
        // The last N months that exist, counted by calendar from the newest one.
        const end=keys[keys.length-1],[y,m]=end.split('-').map(Number),n=Number(s.range),d=new Date(Date.UTC(y,m-n,1));
        from=d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0');
      }
      // A classification or a value that was removed since the choice was saved is not a filter any more.
      const dims=c.state.dims||[],[td,tv]=(s.tag||'').split('|'),dim=dims.find(d=>d.id===td);
      const tag=dim&&(tv===I.NOCAT||dim.values.some(v=>v.id===tv))?s.tag:'';
      return {from,to,card:c.card,cat:s.cat,need:s.need,type:s.type,wholeOnly:s.whole,tag,by:dims.some(d=>d.id===s.by)?s.by:''};
    }

    // ---------- small builders ----------
    function chips(key,list,value){
      return '<div class="inv-chips" role="group">'+list.map(([v,t])=>'<button type="button" class="inv-chip" data-ins="'+key+'" data-val="'+v+'" aria-pressed="'+(value===v)+'">'+t+'</button>').join('')+'</div>';
    }
    // The sign stays inside the number's left-to-right span, so it is never moved to the other side in Hebrew text.
    const signed=(h,v)=>h.ils(Math.abs(v)).replace('<span class="inv-num">','<span class="inv-num">'+(v>0?'+':v<0?'−':''));
    const tri=up=>'<i class="inv-tri'+(up?' is-up':'')+'" aria-hidden="true"></i>';
    function filters(c,a){
      const h=c.h,s=c.ins,keys=Object.keys(c.state.months).sort();
      const monthOpts=v=>keys.map(k=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+h.esc(h.monthName(k))+'</option>').join('');
      const catOpts='<option value="">כל הקטגוריות</option>'+c.cats.map(x=>'<option value="'+h.esc(x.id)+'"'+(s.cat===x.id?' selected':'')+'>'+h.esc(x.name)+'</option>').join('')+'<option value="'+I.NOCAT+'"'+(s.cat===I.NOCAT?' selected':'')+'>ללא קטגוריה</option>';
      const any=s.cat||s.need||s.type||s.tag||s.range!=='12'||!s.whole,dims=c.state.dims||[];
      // v080: the user's own classifications, one list with a group for each.
      const tagOpts='<option value="">כל הסיווגים שלי</option>'+dims.map(d=>'<optgroup label="'+h.esc(d.name)+'">'+d.values.map(v=>{const k=d.id+'|'+v.id;return '<option value="'+h.esc(k)+'"'+(s.tag===k?' selected':'')+'>'+h.esc(v.name)+'</option>';}).join('')+'<option value="'+h.esc(d.id+'|'+I.NOCAT)+'"'+(s.tag===d.id+'|'+I.NOCAT?' selected':'')+'>בלי '+h.esc(d.name)+'</option></optgroup>').join('');
      return '<div class="ins-filters" role="group" aria-label="סינון">'+
        '<div class="ins-f">'+chips('range',RANGES,s.range)+(s.range==='custom'?'<label class="ins-sel">מ־<select data-ins="from" aria-label="מחודש">'+monthOpts(s.from||keys[0])+'</select></label><label class="ins-sel">עד <select data-ins="to" aria-label="עד חודש">'+monthOpts(s.to||keys[keys.length-1])+'</select></label>':'')+'</div>'+
        '<label class="ins-sel"><span class="inv-sr">קטגוריה</span><select data-ins="cat" aria-label="קטגוריה">'+catOpts+'</select></label>'+
        (dims.length?'<label class="ins-sel"><span class="inv-sr">סיווג שלי</span><select data-ins="tag" aria-label="סיווג שלי">'+tagOpts+'</select></label>':'')+
        chips('need',[['','הכול'],['צורך','צורך'],['מותרות','מותרות']],s.need)+
        chips('type',[['','הכול'],['שוטף','שוטף'],['חדפ','חד״פ']],s.type)+
        '<label class="bud-check ins-whole" title="חודש שהקובץ שלו עוד לא סופי מוצג בגרף, אבל לא נכנס לממוצעים ולמגמה"><input type="checkbox" data-ins="whole"'+(s.whole?' checked':'')+'> רק חודשים מלאים בממוצע</label>'+
        (any?'<button type="button" class="invest-btn" data-ins="reset">איפוס הסינון</button>':'')+
        (c.card?'<span class="ins-note">כרטיס: <bdi>'+h.esc(c.h.cardText(c.card))+'</bdi> (לפי הבחירה למעלה)</span>':'')+'</div>';
    }

    // ---------- findings in words ----------
    // v098: what the data shows, as a table of measures (measure, value, against what), not as sentences.
    function measures(c,a){
      const h=c.h,F=I.findings(a),out=[],pc=v=>h.pct(Math.abs(v)),sg=v=>signed(h,v),sp=v=>h.ltr((v>0?'+':v<0?'−':'')+Math.round(Math.abs(v))+'%');
      const name=g=>'<b>'+h.esc(g.name)+'</b>';
      for(const f of F){
        if(f.kind==='trend')out.push(['מגמה לחודש',sg(f.slope),pc(f.pct)+' מהממוצע · '+(f.up?'עולה':'יורדת')]);
        else if(f.kind==='flat')out.push(['מגמה לחודש','לא ברורה','עולה ויורדת סביב הממוצע']);
        else if(f.kind==='recent')out.push([f.last?'החודש המלא האחרון':'ממוצע 3 חודשים אחרונים',h.ils(f.now),'מול '+h.ils(f.before)+' · '+sp(f.diff>0?Math.abs(f.pct):-Math.abs(f.pct))]);
        else if(f.kind==='group-up')out.push(['עלתה הכי הרבה',name(f.group),sg(f.group.diff)+' לחודש · '+sp(Math.abs(f.group.pct))]);
        else if(f.kind==='group-down')out.push(['ירדה הכי הרבה',name(f.group),sg(f.group.diff)+' לחודש · '+sp(-Math.abs(f.group.pct))]);
        else if(f.kind==='biggest')out.push(['הגדולה ביותר',name(f.group),h.pct(f.group.share)+' מהסך · '+h.ils(f.group.avg)+' לחודש']);
        else if(f.kind==='lux')out.push(['מותרות מהסך',h.pct(f.pct),'']);
        else if(f.kind==='small')out.push(['חיובים עד ₪50',h.ltr(f.n),h.pct(f.share)+' מהחיובים · '+h.ils(f.total)]);
        else if(f.kind==='standing')out.push(['הוראות קבע',h.pct(f.pct)+' מהחיובים',h.ils(f.avg)+' לחודש']);
        else if(f.kind==='every-month')out.push(['חיוב בכל חודש',h.ltr(f.shops.length),f.shops.slice(0,3).map(x=>'<bdi>'+h.esc(x.name)+'</bdi>').join(', ')+(f.shops.length>3?'…':'')]);
        else if(f.kind==='peak')out.push(['החודש הגבוה',h.esc(h.monthName(f.month.key)),h.ils(f.month.total)+' · '+sp((f.month.total/a.avg-1)*100)+' מהממוצע']);
      }
      return out;
    }

    // ---------- the tiles ----------
    function tiles(c,a){
      const h=c.h,t=a.trend,k=(l,v,s,tip)=>'<div class="invest-kpi bud-kpi"'+(tip?' title="'+tip+'"':'')+'><span>'+l+'</span><strong>'+v+'</strong><small>'+s+'</small></div>';
      const n=a.used.length,m=a.series.length;
      // The money spent in the whole period: every month shown, also one whose file is not final yet.
      const all=k('סה״כ בתקופה',h.ils(a.total),m+' חודשים · '+h.ltr(a.n)+' חיובים'+(a.partial?' · כולל '+(a.partial>1?a.partial+' חודשים לא מלאים':'חודש לא מלא'):''),'כל הכסף שיצא בטווח ובסינון שנבחרו, כולל חודש שהקובץ שלו עוד לא סופי');
      return '<div class="bud-kpis ins-kpis">'+all.replace('bud-kpi"','bud-kpi ins-total"')+
        k('ממוצע לחודש',a.avg===null?h.DASH:h.ils(a.avg),n+(c.ins.whole?' חודשים מלאים':' חודשים'))+
        k('חציון',a.median===null?h.DASH:h.ils(a.median),'חצי מהחודשים מעליו','החודש האמצעי. פחות מושפע מחודש חריג אחד')+
        k('מגמה לחודש',t?(t.clear?tri(t.slope>0)+signed(h,t.slope):'לא ברורה'):h.DASH,t?(t.clear?h.pct(Math.abs(t.pct))+' מהממוצע':'עולה ויורדת'):'צריך 3 חודשים לפחות','קו ישר שמתאים לחודשים. "ברורה" כשהוא מסביר לפחות שליש מהשינויים')+
        k('החודש הגבוה',a.max?h.ils(a.max.total):h.DASH,a.max?h.esc(h.monthName(a.max.key)):'')+
        k('החודש הנמוך',a.min?h.ils(a.min.total):h.DASH,a.min?h.esc(h.monthName(a.min.key)):'')+
        k('ממוצע לחיוב',a.perCharge===null?h.DASH:h.ils(a.perCharge),a.charges+' חיובים')+'</div>';
    }

    // ---------- charts (SVG, measured to their box) ----------
    const el=(n,at)=>{const e=document.createElementNS(NS,n);for(const k in at)if(at[k]!==null&&at[k]!==undefined)e.setAttribute(k,at[k]);return e;};
    const short=v=>{const s=Math.abs(v)/100;return (v<0?'−':'')+'₪'+(s>=1000?(s/1000).toFixed(s>=10000?0:1)+'K':Math.round(s));};
    function ticks(max){const raw=max/4,p=10**Math.floor(Math.log10(raw||1)),step=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw)||p*10;return Array.from({length:5},(_,i)=>i*step).filter(v=>v<=max*1.0001||v===0);}
    function tipAttr(head,rows,foot){return ChartTip.card(head,rows,foot);}
    // Columns per month; stacks: [{name,color,values}] or one series. avg and trend lines on the same (one) axis.
    function columns(box,c,a,stacks,opts){
      const h=c.h,S=a.series,W=Math.max(300,box.clientWidth),H=opts.height||230,L=46,R=10,T=14,Bt=34,pw=W-L-R,ph=H-T-Bt;
      const tot=S.map((s,i)=>stacks.reduce((t,st)=>t+Math.max(0,st.values[i]),0));
      const max=Math.max(1,...tot,opts.avg||0,...(opts.trend?opts.trend.line.map(p=>p.value):[]))*1.08,y=v=>T+ph-v/max*ph;
      const band=pw/Math.max(1,S.length),bw=Math.min(38,band*.62);
      const svg=el('svg',{viewBox:'0 0 '+W+' '+H,width:W,height:H,class:'ins-svg',role:'img','aria-label':opts.label});
      for(const v of ticks(max/1.08)){svg.appendChild(el('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),class:'ins-grid'}));const t=el('text',{x:L-6,y:y(v)+3.5,class:'ins-ax','text-anchor':'end'});t.textContent=short(v);svg.appendChild(t);}
      const every=Math.ceil(S.length/Math.max(1,Math.floor(pw/66)));   // v146: room for a label of the bold look's wider face
      S.forEach((s,i)=>{
        const cx=L+band*i+band/2,g=el('g',{class:'inv-tip-target ins-col'+(s.whole?'':' is-part'),'data-month':s.key,tabindex:'0',role:'button','aria-label':h.monthName(s.key)});
        let base=T+ph;const segs=[];
        stacks.forEach(st=>{const v=Math.max(0,st.values[i]);if(!v)return;const hgt=v/max*ph;segs.push({y:base-hgt,h:hgt,color:st.color});base-=hgt;});
        segs.forEach((sg,j)=>{
          const top=j===segs.length-1,gap=j?2:0,hh=Math.max(0,sg.h-gap),x=cx-bw/2,y0=sg.y;
          // 4px rounded data end on top, square at the baseline and between segments.
          g.appendChild(el('path',{d:top&&hh>4?'M'+x+','+(y0+hh)+'V'+(y0+4)+'Q'+x+','+y0+' '+(x+4)+','+y0+'H'+(x+bw-4)+'Q'+(x+bw)+','+y0+' '+(x+bw)+','+(y0+4)+'V'+(y0+hh)+'Z':'M'+x+','+(y0+hh)+'V'+y0+'H'+(x+bw)+'V'+(y0+hh)+'Z',style:'fill:'+sg.color,'data-tip-mark':j===segs.length-1?'':null}));
        });
        if(!segs.length)g.appendChild(el('line',{x1:cx-bw/2,x2:cx+bw/2,y1:T+ph,y2:T+ph,class:'ins-zero','data-tip-mark':''}));
        g.appendChild(el('rect',{x:L+band*i,y:T,width:band,height:ph,class:'inv-hit'}));
        const rows=stacks.length>1?stacks.filter(st=>st.values[i]).map(st=>[h.esc(st.name),h.ils2(st.values[i])+' · '+h.pct(tot[i]>0?st.values[i]/tot[i]*100:0)]).concat([['סה״כ',h.ils2(s.total)]]):[['סה״כ',h.ils2(s.total)],['חיובים',h.ltr(s.n)]];
        if(opts.avg!==null&&stacks.length===1)rows.push(['מול הממוצע',signed(h,s.total-opts.avg)]);
        g.setAttribute('data-tip',tipAttr(h.esc(h.monthName(s.key))+(s.whole?'':' · לא מלא'),rows,'לחיצה פותחת את החודש'));
        svg.appendChild(g);
        if(i%every===0||i===S.length-1){const t=el('text',{x:cx,y:H-Bt+15,class:'ins-ax','text-anchor':'middle'});t.textContent=s.key.slice(5)+'/'+s.key.slice(2,4)+(s.whole?'':'*');svg.appendChild(t);}
      });
      if(opts.trend){const p=opts.trend.line,x=i=>L+band*i+band/2;svg.appendChild(el('path',{d:p.map((q,i)=>(i?'L':'M')+x(i)+','+y(Math.max(0,q.value))).join(''),class:'ins-trend'}));}
      if(opts.avg){const ya=y(opts.avg);svg.appendChild(el('line',{x1:L,x2:W-R,y1:ya,y2:ya,class:'ins-avg'}));const t=el('text',{x:L+4,y:ya-5,class:'ins-ax ins-avg-t','text-anchor':'end',direction:'rtl'});t.textContent='ממוצע '+short(opts.avg);svg.appendChild(t);}
      box.textContent='';box.appendChild(svg);
    }
    function spark(vals){
      if(vals.length<2)return '';
      const W=84,H=22,max=Math.max(1,...vals),min=Math.min(0,...vals),x=i=>2+i*(W-4)/(vals.length-1),y=v=>H-3-(v-min)/(max-min||1)*(H-6);
      return '<svg class="ins-spark" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" aria-hidden="true"><path d="'+vals.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+','+y(v).toFixed(1)).join('')+'"/><circle cx="'+x(vals.length-1).toFixed(1)+'" cy="'+y(vals[vals.length-1]).toFixed(1)+'" r="2.6"/></svg>';
    }
    // Horizontal bars, one series, numbers beside them (they are also the table).
    function hbars(rows,max,h){
      return '<div class="ins-hbars">'+rows.map(r=>'<div class="ins-hbar inv-tip-target"'+ChartTip.attr(tipAttr(h.esc(r.label),r.tip))+'><span>'+h.esc(r.label)+'</span><i data-tip-mark><b style="--w:'+(max>0?Math.max(r.value>0?1:0,r.value/max*100):0).toFixed(1)+'%"></b></i><em>'+r.text+'</em></div>').join('')+'</div>';
    }

    // ---------- draw ----------
    function draw(body,c){
      ctx=c;const h=c.h,s=c.ins;
      if(!Object.keys(c.state.months).length){body.innerHTML=c.EMPTY;return;}
      const a=I.analyze(c.state,filterOf(c));last=a;
      const any=s.cat||s.need||s.type||s.tag||c.card,dims=c.state.dims||[];
      if(!a.series.length){body.innerHTML=filters(c,a)+'<p class="inv-none">אין חודשים בטווח הזה'+(c.card?' בכרטיס הזה':'')+'.</p>';return;}
      const span=h.esc(h.monthName(a.series[0].key))+(a.series.length>1?' – '+h.esc(h.monthName(a.series[a.series.length-1].key)):'');
      const list=measures(c,a);
      const sp=SPLIT[s.split]||SPLIT.need,parts=s.split==='type'?a.type:a.need;
      const stacks=sp.order.map((n,i)=>{const p=parts.find(x=>x.name===n);return p&&p.values.some(v=>v)?{name:sp.names[n]||n,color:n==='ללא'?GREY:COLORS[i]||GREY,values:p.values}:null;}).filter(Boolean);
      const G=a.groups.slice(0,14);
      const grpLabel=a.group==='dim'?a.by.name:a.group==='sub'?'תת קטגוריה':'קטגוריה';
      // Group by category (the default) or by one of the user's own classifications.
      const byPick=dims.length?'<label class="ins-sel ins-by">לפי <select data-ins="by" aria-label="לפי מה לחלק"><option value="">קטגוריה</option>'+dims.map(d=>'<option value="'+h.esc(d.id)+'"'+(a.by&&a.by.id===d.id?' selected':'')+'>'+h.esc(d.name)+'</option>').join('')+'</select></label>':'';
      // v096: the rows lead to their charges in "כל החיובים", over the same months.
      const range=a.series.length?{from:a.series[0].key,to:a.series[a.series.length-1].key}:{};
      const chargesOf=g=>a.group==='cat'?{cat:g.id||I.NOCAT,...range}:a.group==='dim'&&g.id!==I.NOCAT?{tag:a.by.id+'|'+g.id,...range}:null;
      const gall=Math.max(1,...G.map(g=>g.all||0)),groupRows=G.map(g=>{
        const click=a.group==='cat'&&g.id!==I.NOCAT?' data-ins="cat" data-val="'+h.esc(g.id)+'" tabindex="0" role="button" title="הצגת הקטגוריה בלבד"':
          a.group==='dim'?' data-ins="tag" data-val="'+h.esc(a.by.id+'|'+g.id)+'" tabindex="0" role="button" title="הצגת הערך הזה בלבד"':'';
        return '<tr'+click+'><td><b>'+h.esc(g.name)+'</b></td><td class="ins-avgcell"><i style="--w:'+(Math.max(0,g.all)/gall*100).toFixed(1)+'%"></i>'+h.ils(g.all)+'</td><td>'+(g.avg===null?h.DASH:h.ils(g.avg))+'</td><td>'+(g.share===null?h.DASH:h.pct(g.share))+'</td>'+
          '<td>'+spark(g.values)+'</td><td>'+(g.diff===null?h.DASH:'<span class="ins-chg'+(g.diff>0?' up':g.diff<0?' down':'')+'">'+(g.diff?tri(g.diff>0):'')+signed(h,g.diff)+(g.pct!==null&&g.diff?' · '+h.pct(Math.abs(g.pct)):'')+'</span>')+'</td><td>'+(chargesOf(g)?'<button type="button" class="bud-all-n" data-charges="'+h.esc(JSON.stringify(chargesOf(g)))+'">החיובים</button>':'')+'</td></tr>';
      }).join('');
      const shops=a.shops.slice(0,10),smax=Math.max(1,...shops.map(x=>x.total));
      const wmax=Math.max(1,...a.weekdays.map(d=>d.total)),zmax=Math.max(1,...a.sizes.map(z=>z.n));
      // v097: month by month, with the change from the month before and the average of three months. When a category or a value
      // of the user's own classification is chosen, this is its trend: the table is open and leads to its charges.
      const st=I.steps(a.series),one=s.cat||s.tag,oneName=s.cat?(s.cat===I.NOCAT?'ללא קטגוריה':(c.cats.find(x=>x.id===s.cat)?.name||'')):s.tag?(()=>{const [di,vi]=s.tag.split('|'),d=dims.find(x=>x.id===di);return d?(vi===I.NOCAT?'בלי '+d.name:(d.values.find(v=>v.id===vi)?.name||'')):'';})():'';
      const chg=x=>x.diff===null?h.DASH:'<span class="ins-chg'+(x.diff>0?' up':x.diff<0?' down':'')+'">'+(x.diff?tri(x.diff>0):'')+signed(h,x.diff)+(x.pct!==null&&x.diff?' · '+h.pct(Math.abs(x.pct)):'')+'</span>';
      const trendLink=one&&c.charges?'<button type="button" class="bud-all-n" data-charges="'+h.esc(JSON.stringify({...(s.cat?{cat:s.cat}:{tag:s.tag}),from:a.series[0].key,to:a.series[a.series.length-1].key}))+'">החיובים</button>':'';
      const seriesTable='<details class="ins-table'+(one?' ins-cat-trend':'')+'"'+(one?' open':'')+'><summary>'+(one?h.esc(oneName)+' חודש אחר חודש':'הנתונים בטבלה')+'</summary>'+(trendLink?'<div class="ins-cat-go">'+trendLink+'</div>':'')+
        '<div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>חודש</th><th>סה״כ</th><th>חיובים</th><th>שינוי מהחודש הקודם</th><th>ממוצע 3 חודשים</th>'+stacks.map(x=>'<th>'+h.esc(x.name)+'</th>').join('')+(a.trend?'<th>קו המגמה</th>':'')+'</tr></thead><tbody>'+
        a.series.map((m,i)=>'<tr><td>'+h.esc(h.monthName(m.key))+(m.whole?'':' <span class="bud-how rev">לא מלא</span>')+'</td><td>'+h.ils(m.total)+'</td><td>'+h.ltr(m.n)+'</td><td>'+chg(st[i])+'</td><td>'+(st[i].ma3===null?h.DASH:h.ils(st[i].ma3))+'</td>'+stacks.map(x=>'<td>'+h.ils(x.values[i])+'</td>').join('')+(a.trend?'<td>'+h.ils(a.trend.line[i].value)+'</td>':'')+'</tr>').join('')+'</tbody></table></div></details>';
      body.innerHTML=filters(c,a)+
        '<p class="ins-span">'+span+' · '+a.series.length+' חודשים'+(a.gaps.length?' · חסרים: '+h.esc(a.gaps.map(h.monthName).join(', ')):'')+(any?' · לפי הסינון':'')+'</p>'+
        '<section class="bud-card ins-find"><h3>מה רואים בנתונים</h3>'+(list.length?'<div class="inv-table-wrap"><table class="inv-table ins-measures"><thead><tr><th>מדד</th><th>ערך</th><th>לעומת</th></tr></thead><tbody>'+list.map(r=>'<tr><td>'+r[0]+'</td><td><b>'+r[1]+'</b></td><td>'+(r[2]||h.DASH)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="inv-none">צריך לפחות חודש מלא אחד כדי להסיק משהו.</p>')+'</section>'+
        tiles(c,a)+
        '<section class="bud-card"><div class="ins-head"><h3>סה״כ בכל חודש</h3><div class="bud-legend"><span><i class="ins-key ins-key-bar"></i>חודש</span>'+(a.avg!==null?'<span><i class="ins-key ins-key-avg"></i>ממוצע</span>':'')+(a.trend?'<span><i class="ins-key ins-key-trend"></i>מגמה</span>':'')+'<span>* לא מלא</span></div></div>'+
          '<div class="ins-chart" data-chart="total"></div>'+seriesTable+'</section>'+
        '<div class="bud-two">'+
          '<section class="bud-card">'+byPick+'<h3>לפי '+grpLabel+' <small>סה״כ בתקופה, ממוצע לחודש ושינוי '+(a.used.length>=6?'בשלושת החודשים האחרונים מול השלושה שלפניהם':'בחודש האחרון מול הקודמים')+'</small></h3>'+
            '<div class="inv-table-wrap"><table class="inv-table ins-groups"><thead><tr><th>'+grpLabel+'</th><th>סה״כ בתקופה</th><th>ממוצע לחודש</th><th>מהסך</th><th>לאורך החודשים</th><th>שינוי</th><th><span class="inv-sr">החיובים</span></th></tr></thead><tbody>'+(groupRows||'<tr><td colspan="7" class="bud-none">אין נתונים</td></tr>')+'</tbody></table></div>'+
            (a.groups.length>G.length?'<p class="inv-foot">ועוד '+(a.groups.length-G.length)+' קטנות יותר.</p>':'')+'</section>'+
          '<section class="bud-card"><div class="ins-head"><h3>חלוקה בכל חודש</h3>'+chips('split',[['need','צורך ומותרות'],['type','שוטף וחד״פ']],s.split)+'</div>'+
            '<div class="bud-legend">'+stacks.map(st=>'<span><i class="bud-sw" style="--c:'+st.color+'"></i>'+h.esc(st.name)+'</span>').join('')+'</div><div class="ins-chart" data-chart="split"></div></section>'+
        '</div>'+
        '<div class="bud-two">'+
          '<section class="bud-card"><h3>בתי העסק שהכי הרבה כסף הלך אליהם</h3>'+(shops.length?'<div class="inv-table-wrap"><table class="inv-table ins-shops"><thead><tr><th>בית עסק</th><th>סה״כ</th><th>חיובים</th><th>חודשים</th><th>ממוצע לחיוב</th></tr></thead><tbody>'+
            shops.map(x=>'<tr><td class="bud-shop"><button type="button" class="bud-cell" data-charges="'+h.esc(JSON.stringify({shop:x.name,...range}))+'" title="החיובים"><b><bdi>'+h.esc(x.name)+'</bdi></b></button></td><td class="ins-avgcell"><i style="--w:'+(x.total/smax*100).toFixed(1)+'%"></i>'+h.ils(x.total)+'</td><td>'+h.ltr(x.n)+'</td><td>'+h.ltr(x.months)+' / '+h.ltr(a.used.length)+'</td><td>'+h.ils(x.avg)+'</td></tr>').join('')+'</tbody></table></div>':'<p class="inv-none">אין חיובים</p>')+'</section>'+
          '<section class="bud-card"><h3>לפי יום בשבוע <small>תאריך הקנייה</small></h3>'+hbars(a.weekdays.map(d=>({label:DAYS[d.day],value:d.total,text:h.ils(d.total),tip:[['סה״כ',h.ils2(d.total)],['חיובים',h.ltr(d.n)],['ממוצע לחיוב',d.n?h.ils(d.total/d.n):h.DASH]]})),wmax,h)+
            '<h3 class="ins-sub">לפי גודל החיוב</h3>'+hbars(a.sizes.map(z=>({label:z.label,value:z.n,text:h.ltr(z.n)+' · '+h.ils(z.total),tip:[['חיובים',h.ltr(z.n)+' · '+h.pct(a.charges?z.n/a.charges*100:0)],['סה״כ',h.ils2(z.total)+' · '+h.pct(a.chargesTotal?z.total/a.chargesTotal*100:0)]]})),zmax,h)+'</section>'+
        '</div>';
      paint(body);
    }
    function paint(body){
      if(!last||!ctx)return;
      const a=last,c=ctx,s=c.ins,sp=SPLIT[s.split]||SPLIT.need,parts=s.split==='type'?a.type:a.need;
      const t=body.querySelector('[data-chart="total"]');
      if(t)columns(t,c,a,[{name:'סה״כ',color:'var(--accent)',values:a.series.map(m=>m.total)}],{avg:a.avg,trend:a.trend,label:'סה״כ בכל חודש'});
      const p=body.querySelector('[data-chart="split"]');
      if(p)columns(p,c,a,sp.order.map((n,i)=>{const x=parts.find(q=>q.name===n);return x&&x.values.some(v=>v)?{name:sp.names[n]||n,color:n==='ללא'?GREY:COLORS[i]||GREY,values:x.values}:null;}).filter(Boolean),{avg:null,trend:null,height:200,label:'חלוקה בכל חודש'});
    }
    // ---------- events: the view keeps its own state and asks 98-budget to save and draw ----------
    function onClick(e){
      if(!ctx)return;
      const c=e.target.closest('[data-charges]');if(c&&ctx.charges){try{ctx.charges(JSON.parse(c.dataset.charges));}catch(_){}return;}
      const m=e.target.closest('[data-month]');if(m){ctx.openMonth(m.dataset.month);return;}
      const b=e.target.closest('[data-ins]');if(!b||b.tagName==='SELECT'||b.tagName==='INPUT')return;
      const s=ctx.ins,k=b.dataset.ins,v=b.dataset.val??'';
      if(k==='reset')Object.assign(s,{range:'12',from:'',to:'',cat:'',need:'',type:'',tag:'',whole:true});
      else if(k==='cat')s.cat=s.cat===v?'':v;
      else if(k in s)s[k]=k==='range'||k==='split'?v:(s[k]===v?'':v);
      if(k==='range'&&v==='custom'&&!s.from){const keys=Object.keys(ctx.state.months).sort();s.from=keys[0]||'';s.to=keys[keys.length-1]||'';}
      ctx.save();ctx.redraw();
    }
    function onChange(e){
      const t=e.target;if(!ctx||!t.dataset.ins)return;
      const s=ctx.ins,k=t.dataset.ins;
      if(k==='whole')s.whole=t.checked;else s[k]=t.value;
      ctx.save();ctx.redraw();
    }
    function onKey(e){if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-month],tr[data-ins]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}}
    function bind(body){
      if(body.dataset.insBound)return;body.dataset.insBound='1';
      body.addEventListener('click',onClick);body.addEventListener('change',onChange);body.addEventListener('keydown',onKey);
      let rz=null;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(body.offsetParent)paint(body);},180);});
    }
    const DEFAULT={range:'12',from:'',to:'',cat:'',need:'',type:'',tag:'',by:'',whole:true,split:'need'};
    // Saved choices are cleaned: anything unknown falls back to the default.
    function clean(raw){
      const s={...DEFAULT};if(!raw||typeof raw!=='object')return s;
      if(RANGES.some(r=>r[0]===raw.range))s.range=raw.range;
      for(const k of ['from','to'])if(/^\d{4}-\d{2}$/.test(raw[k]||''))s[k]=raw[k];
      if(typeof raw.cat==='string')s.cat=raw.cat.slice(0,80);
      if(typeof raw.tag==='string')s.tag=raw.tag.slice(0,130);if(typeof raw.by==='string')s.by=raw.by.slice(0,60);
      if(['','צורך','מותרות'].includes(raw.need))s.need=raw.need;
      if(['','שוטף','חדפ'].includes(raw.type))s.type=raw.type;
      s.whole=raw.whole!==false;if(SPLIT[raw.split])s.split=raw.split;
      return s;
    }
    return {draw:(body,c)=>{bind(body);draw(body,c);},clean,DEFAULT};
  })();

  // Budget area: import the card statement, see the month as in the Excel, label charges. Every figure comes from BudgetEngine.
  // Storage: anav.budget.v1 through PortfolioStore (two tabs, damaged text), anav.budget.prev (before a restore), anav.budget.ui.v1.
  // BudgetAPI: what the home page reads and opens.
  let BudgetAPI=null;
  (function(){
    const root=q('budgetApp');
    if(!root||typeof BudgetEngine==='undefined')return;
    const B=BudgetEngine,KEY='anav.budget.v1',PREV_KEY='anav.budget.prev',UI_KEY='anav.budget.ui.v1';
    const browserStorage=(()=>{try{return localStorage;}catch(_){return {length:0,key:()=>null,getItem:()=>null,setItem(){throw Error('storage unavailable');}};}})();
    const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
    const store=PortfolioStore.create({storage:browserStorage,key:KEY,normalize:B.normalize,kind:{
      merge:(b,m,t)=>B.merge(b,m,t,PortfolioStore),
      valid:d=>[d.months,d.shops,d.words,d.gone].every(v=>v===undefined||isObj(v))&&(d.tree===undefined||Array.isArray(d.tree))&&Object.values(d.months||{}).every(m=>isObj(m)&&Array.isArray(m.rows)),
      count:d=>B.countRows(d)+B.countCats(d),missingIds:()=>false}});
    const loaded=store.load();
    let bg=loaded.state;
    // v078: undo history (UndoHistory). Every save records the state before it; the "ביטול" button and Ctrl+Z step back.
    const undos=UndoHistory.create(40);undos.start(bg);
    const ui={month:'',card:'',filter:'all',cat:'',q:'',sort:['amt',-1],sel:new Set(),view:'month',lab:'cats',allStatus:'all',allFrom:'',allTo:'',allCat:'',allBy:null,allQ:'',allLimit:300,labQ:'',del:null,dense:false,cardBack:'',katOpen:new Set(),cmpA:'',cmpB:''};
    try{const s=JSON.parse(localStorage.getItem(UI_KEY)||'null');if(isObj(s)){if(B.isMonth(s.month))ui.month=s.month;ui.dense=s.dense===true;if(typeof s.card==='string')ui.card=s.card.slice(0,12);if(Array.isArray(s.sort)&&['date','name','amt','type','need','cat','sub'].includes(s.sort[0]))ui.sort=[s.sort[0],s.sort[1]>0?1:-1];}}catch(_){}
    ui.ins=BudgetInsightsView.clean((()=>{try{return JSON.parse(localStorage.getItem(UI_KEY)||'null')?.ins;}catch(_){return null;}})());
    // v082: cardBack = the card that was chosen before the home page showed every card. It stays the saved choice.
    const saveUi=()=>{try{localStorage.setItem(UI_KEY,JSON.stringify({month:ui.month,card:ui.card||ui.cardBack||'',sort:ui.sort,dense:ui.dense,ins:ui.ins}));}catch(_){}};

    // ---------- formatting ----------
    const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const NF0=new Intl.NumberFormat('en-US',{maximumFractionDigits:0}),NF2=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const ltr=s=>'<span class="inv-num">'+s+'</span>';
    const ils=c=>ltr(CurrencyView.money(c/100)),ils2=c=>ltr(CurrencyView.money(c/100,2)),pct=v=>ltr(Math.round(v)+'%');
    const DASH='<span class="inv-na">—</span>';
    const dm=d=>d?ltr(d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(2,4)):'';
    const NOCAT='ללא קטגוריה';
    const todayIso=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};

    // ---------- toast and dialog ----------
    document.body.insertAdjacentHTML('beforeend',
      '<div class="tool-overlay inv-overlay bud-overlay" id="budImpOverlay" hidden><section class="tool-dialog inv-dialog bud-import" role="dialog" aria-modal="true" aria-labelledby="budImpTitle">'+
      '<header class="tool-head"><div><h2 id="budImpTitle">ייבוא קבצים</h2><p>הקבצים נקראים בדפדפן ולא נשלחים לשום מקום.</p></div><button type="button" class="tool-close" data-bud-close aria-label="סגירה">×</button></header>'+
      '<div class="tool-content bud-imp-body"><div class="bud-drop" id="budDrop"><strong>גוררים לכאן את הקבצים, אפשר כמה חודשים יחד</strong><span>פירוט עסקאות מישראכרט, קובץ לכל חודש, או האקסל "פיננסים" כדי ללמוד ממנו את הסיווגים</span><button type="button" class="invest-btn" id="budPick">בחירת קבצים</button></div><div class="bud-files" id="budFiles" aria-live="polite"></div><div id="budHaveBox"></div></div>'+
      '<footer class="inv-imp-foot"><span>שום דבר לא נשמר לפני לחיצה על ייבוא.</span><button type="button" class="inv-ghost" data-bud-close>ביטול</button><button type="button" class="tool-primary" id="budGo" disabled>ייבוא</button></footer></section></div>'+
      '<div class="inv-toast" id="budToast" role="status" hidden><span></span><button type="button"></button></div>'+
      // v092: quick classification, one waiting charge at a time.
      '<div class="tool-overlay inv-overlay bud-overlay" id="budQuickOverlay" hidden><section class="tool-dialog inv-dialog bud-quick" role="dialog" aria-modal="true" aria-labelledby="budQuickTitle">'+
      '<header class="tool-head"><div><h2 id="budQuickTitle">סיווג מהיר</h2><p id="budQuickMeta"></p></div><button type="button" class="tool-close" data-quick="close" aria-label="סגירה">×</button></header>'+
      '<div class="tool-content bud-quick-body" id="budQuickBody" aria-live="polite"></div></section></div>');
    let toastTimer=null,opener=null;
    function toast(text,label,run){
      // An "undo" in the message is the same step as the button, while it is still the last one.
      if(label==='ביטול'&&run){const top=undos.peek(),own=run;run=()=>{if(top!==undefined&&undos.peek()===top)undo();else own();};}
      const t=q('budToast'),b=t.querySelector('button');t.querySelector('span').textContent=text;
      b.hidden=!run;b.textContent=label||'';b.onclick=()=>{t.hidden=true;run&&run();};t.hidden=false;
      clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},run?8000:3200);
    }
    function persist(){
      const r=store.save(bg);
      if(r.ok){bg=r.state;undos.saved(bg);file?.save();return true;}
      undos.saved(bg);
      setTimeout(()=>toast(r.reason==='blocked'?'לא נשמר: יש נתונים פגומים שאין מקום להעתיק. צריך להוריד אותם קודם.':'השמירה בדפדפן נכשלה. כדאי להוריד גיבוי.'),0);
      return false;
    }
    function undo(){
      if(!undos.back(prev=>{bg=prev;persist();}))return;
      ui.sel.clear();ui.del=null;render();toast('הפעולה האחרונה בוטלה');
    }
    undos.onChange(n=>{const b=q('budUndo');if(b)b.disabled=!n;});
    window.addEventListener('anav:undo',e=>{if(e.detail?.area==='budget')undo();});
    // One step: new state, saved, drawn, and the way back when asked for.
    function commit(next,text,undo){
      const before=bg;bg=next;persist();render();
      if(text)toast(text,undo?'ביטול':'',undo?()=>{bg=before;persist();render();}:null);
    }
    // ---------- the file in the user's folder ----------
    const canFile=typeof window.showDirectoryPicker==='function'&&typeof indexedDB!=='undefined';
    const FILE={off:['שמירה לקובץ',''],ok:['נשמר בקובץ',''],ask:['חיבור לקובץ','הדפדפן מבקש לאשר שוב גישה לתיקייה'],missing:['הקובץ לא מחובר','התיקייה לא נמצאה. ייתכן ש־Google Drive לא פועל. השינויים נשמרים בדפדפן ויירשמו בקובץ אחר כך.'],
      bad:['הקובץ פגום','הקובץ שבתיקייה לא נקרא, ולכן לא נכתב מעליו'],newer:['צריך לרענן','הקובץ נשמר בגרסה חדשה יותר של האתר'],error:['הקובץ לא נשמר','הכתיבה לקובץ נכשלה. השינויים נשמרים בדפדפן.']};
    const file=canFile?BudgetFile.create({db:BudgetFile.database(),
      B:{normalize:B.normalize,empty:()=>B.normalize(null),merge:(b,m,t)=>B.merge(b,m,t,PortfolioStore),count:B.countRows},
      get:()=>bg,
      // What came from the file. An open "undo" was made against what is no longer there.
      use:s=>{bg=s;const r=store.save(bg);if(r.ok)bg=r.state;undos.reset(bg);q('budToast').hidden=true;render();},
      status:fileStatus,exclusive:f=>navigator.locks?navigator.locks.request('anav-budget-file',f):f()}):null;
    let lastFile='off';
    function fileStatus(s){
      const b=q('budFileBtn');b.hidden=!file;
      const on=s.state!=='off',warn=on&&s.state!=='ok';
      b.textContent=on&&s.pending&&s.state==='ok'?'שומר…':FILE[s.state][0];b.classList.toggle('is-warn',warn);
      b.title=on?(FILE[s.state][1]||s.folder+' / '+BudgetFile.NAME):'בוחרים תיקייה פעם אחת, וכל שינוי נשמר שם';
      q('budFileOther').hidden=q('budFileStop').hidden=!on;
      if(lastFile!==s.state){lastFile=s.state;for(const f of hooks)f();}
    }
    async function pickFolder(){
      let h;try{h=await window.showDirectoryPicker({id:'anav-budget',mode:'readwrite'});}
      catch(e){if(e?.name!=='AbortError')toast('הדפדפן לא אפשר לבחור את התיקייה הזו. כדאי לבחור תיקייה בתוך Drive.');return;}
      const s=await file.choose(BudgetFile.folder(h));
      toast(s==='ok'?'מעכשיו הכול נשמר בקובץ '+BudgetFile.NAME+' בתיקייה '+h.name:FILE[s][1]||FILE[s][0]);
    }
    async function fileClick(){
      const s=file.status();
      if(s.state==='off')return pickFolder();
      if(s.state==='bad'){
        if(confirm(FILE.bad[1]+'. אם Drive עדיין מסנכרן, כדאי לחכות.\n\nלשמור את הקובץ הפגום בצד ולכתוב קובץ חדש ממה שנמצא כאן?'))await file.rewrite();
        else await file.sync();
      }else if(s.state==='ask')await file.allow();else await file.sync();
      const n=file.status();
      toast(n.state==='ok'?'נשמר בתיקייה '+n.folder+', '+new Date(n.savedAt).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}):FILE[n.state][1]);
    }
    const months=()=>Object.keys(bg.months).sort();
    const rows=()=>bg.months[ui.month]?.rows||[];
    // The user's category list. Charges hold ids; what is shown are the names.
    let cat0=null,catKey=[];
    const cats=()=>{if(catKey[0]!==bg.tree||catKey[1]!==bg.gone){cat0=B.catalog(bg);catKey=[bg.tree,bg.gone];}return cat0;};
    const catName=id=>id===NOCAT||id==='ללא'||!id?NOCAT:cats().name(id)||NOCAT;
    const subName=(c,s)=>s?cats().subName(c,s):'';
    // ---------- cards ----------
    // A colour per card by the order it first appeared (validated categorical palette, dataviz); a ninth card is grey.
    const CARD_COLORS=['#2a78d6','#eb6834','#1baf7a','#eda100','#e87ba4','#008300','#6250d6','#e34948'],CARD_OTHER='#9a8f82';
    let cardKey=null,cardInfo=[];
    const cardsAll=()=>{if(cardKey!==bg){cardKey=bg;cardInfo=B.cardList(bg);}return cardInfo;};
    const cardOf=c=>cardsAll().find(x=>x.card===c);
    const cardColor=c=>CARD_COLORS[cardOf(c)?.slot]||CARD_OTHER;
    const cardText=c=>{const x=cardOf(c);return x?.name||((x?.issuer?x.issuer+' ':'')+c);};
    const cardTag=c=>'<span class="bud-ctag" style="--c:'+cardColor(c)+'"><bdi>'+esc(cardText(c))+'</bdi></span>';
    // The month's charges, of the chosen card only. Edits always go through rows(), which holds every card.
    const vis=()=>ui.card?rows().filter(r=>r.card===ui.card):rows();
    const monthsShown=()=>B.onlyCard(bg.months,ui.card);
    const manyCards=()=>{const m=bg.months[ui.month];return !!m&&new Set([...Object.keys(m.cards),...m.rows.map(r=>r.card)]).size>1;};
    // v081: each picker of the bar is shown only on the screens it changes.
    // The month: the month, the fixed charges and card by card. The card: every screen that filters by it.
    const MONTH_VIEWS=['month','fixed','cards'],CARD_VIEWS=['month','charges','fixed','months','insights'];
    const monthMatters=()=>MONTH_VIEWS.includes(ui.view);
    const cardMatters=()=>CARD_VIEWS.includes(ui.view);
    function drawCardPick(){
      const list=cardsAll(),sel=q('budCard');
      if(ui.card&&(list.length<2||!list.some(x=>x.card===ui.card)))ui.card='';
      if(ui.cardBack&&(ui.card||list.length<2||!list.some(x=>x.card===ui.cardBack)))ui.cardBack='';
      sel.hidden=list.length<2||!cardMatters();
      sel.innerHTML='<option value="">כל הכרטיסים</option>'+list.map(x=>'<option value="'+esc(x.card)+'"'+(x.card===ui.card?' selected':'')+'>'+esc(cardText(x.card))+'</option>').join('');
    }
    // The category or sub-category behind a summary tile; null once it was removed.
    const TILES={eat:['אוכל בחוץ'],subs:['שירותים','מינויים'],fuel:['רכב','דלק']};
    function tile(k){
      const [c0,s0]=TILES[k],c=cats().get(c0),s=c&&s0?cats().sub(c,s0):null;
      return c&&(!s0||s)?{name:s?s.name:c.name,has:r=>r.cat===c.id&&(!s||r.sub===s.id)}:null;
    }

    // ---------- drawing ----------
    const hooks=[];
    function render(){
      for(const f of hooks)f();
      const keys=months();
      if(!keys.includes(ui.month))ui.month=keys[keys.length-1]||'';
      const sel=q('budMonth');
      sel.hidden=!keys.length||!monthMatters();
      sel.innerHTML=keys.slice().reverse().map(k=>'<option value="'+k+'"'+(k===ui.month?' selected':'')+'>'+esc(B.monthName(k))+'</option>').join('');
      drawCardPick();
      {const on=new Set((ui.view==='charges'?allShown():vis()).map(r=>r.id));for(const id of [...ui.sel])if(!on.has(id))ui.sel.delete(id);}
      if(root.hidden)return;
      const body=q('budgetBody-'+ui.view),act=document.activeElement;
      // The view is rebuilt on every change: keep the place in the table and the field that was in use.
      const stage=body.closest('.invest-stage'),place=ui.view+'|'+ui.lab,stay=stage&&ui.place===place?stage.scrollTop:null;ui.place=place;
      const wrap=body.querySelector('.bud-wrap'),top=wrap?.scrollTop||0,left=wrap?.scrollLeft||0;
      const at=body.contains(act)?{id:act.id,row:act.closest('tr[data-id]')?.dataset.id,key:act.dataset.k||act.dataset.act,f:act.dataset.f,cat:act.dataset.cat,focus:act.dataset.focus,caret:['budSearch','budLabSearch','budAllSearch'].includes(act.id)?act.selectionStart:null}:null;
      ({month:drawMonth,charges:drawCharges,fixed:drawFixed,months:drawMonths,cards:drawCards,insights:drawInsights,labels:drawLabels})[ui.view](body);
      notice();
      const w2=body.querySelector('.bud-wrap');if(w2){w2.scrollTop=top;w2.scrollLeft=left;}
      if(stay!==null)stage.scrollTop=stay;
      if(at){
        const all=s=>[...body.querySelectorAll(s)];
        const el=at.id?q(at.id):at.focus?all('[data-focus]').find(x=>x.dataset.focus===at.focus):at.row?all('tr[data-id]').find(t=>t.dataset.id===at.row)?.querySelector('[data-k="'+at.key+'"],[data-act="'+at.key+'"]'):at.f?all('[data-f]').find(x=>x.dataset.f===at.f):at.cat!==undefined?all('[data-cat]').find(x=>x.dataset.cat===at.cat):null;
        if(el&&body.contains(el)){el.focus({preventScroll:true});if(at.caret!==null&&el.setSelectionRange)try{el.setSelectionRange(at.caret,at.caret);}catch(_){}}
      }
    }
    function notice(){
      root.querySelectorAll('.inv-store-notice').forEach(x=>x.remove());
      const copies=store.copies(),seen=store.read(KEY+'.damaged-seen');
      if(!store.isBlocked()&&(!copies.length||copies[copies.length-1]===seen))return;
      q('budgetBody-'+ui.view).insertAdjacentHTML('beforebegin','<div class="inv-alert inv-store-notice" role="alert">'+(store.isBlocked()
        ?'נתוני התקציב השמורים פגומים, ואין בדפדפן מקום לשמור להם עותק. שום דבר לא יישמר עד שהם יורדו לקובץ.'
        :'חלק מנתוני התקציב השמורים לא נקראו. העותק המקורי נשמר בדפדפן ולא נמחק.')+
        ' <button type="button" class="invest-btn" data-act="damaged-download">הורדת הנתונים המקוריים</button>'+(store.isBlocked()?'':' <button type="button" class="invest-btn" data-act="damaged-seen">הבנתי</button>')+'</div>');
    }
    const EMPTY='<div class="invest-empty"><svg class="invest-empty-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/></svg><strong>עדיין אין חודשים</strong><p>מעלים את קובץ "פירוט עסקאות" שיורד מאתר ישראכרט. אפשר לבחור כמה חודשים יחד. האתר קורא את החיובים, מסווג את מה שהוא מכיר ומסכם כמו באקסל.</p><button type="button" class="invest-btn invest-primary" data-act="import">ייבוא קובץ</button></div>';
    const FILTERS={all:['הכול',()=>true],review:['לבדיקה',r=>!r.ok],need0:['צורך',r=>r.need==='צורך'],need1:['מותרות',r=>r.need==='מותרות'],type0:['שוטף',r=>r.type==='שוטף'],type1:['חד״פ',r=>r.type==='חדפ'],
      small:['הוצאות קטנות',r=>r.share!==0&&B.mine(r)>0&&B.mine(r)<bg.settings.small*100]};
    const filter=k=>{if(!TILES[k])return FILTERS[k]||FILTERS.all;const x=tile(k);return x?[x.name,x.has]:FILTERS.all;};
    function shown(){
      const f=filter(ui.filter)[1],s=ui.q.trim().toUpperCase();
      const key={date:r=>r.date,name:r=>r.name,amt:r=>r.share===0?r.cents:B.mine(r),type:r=>r.type,need:r=>r.need,cat:r=>r.cat?catName(r.cat):'',sub:r=>subName(r.cat,r.sub)}[ui.sort[0]];
      return vis().filter(r=>f(r)&&(!ui.cat||(r.cat||NOCAT)===ui.cat)&&(!s||(r.name+' '+(r.cat?catName(r.cat):'')+' '+subName(r.cat,r.sub)+' '+dims().map(d=>tagName(r,d)).join(' ')).toUpperCase().includes(s)))
        .sort((a,b)=>{const x=key(a),y=key(b);return (x<y?-1:x>y?1:a.id<b.id?-1:1)*ui.sort[1];});
    }
    // Excel's three-colour scale (smallest, median, largest) in the site's quieter tints.
    function scale(list){
      const v=list.map(B.mine).sort((a,b)=>a-b);if(!v.length)return ()=>'';
      const lo=v[0],mid=v[Math.floor((v.length-1)/2)],hi=v[v.length-1],G=[214,232,208],Y=[250,240,208],R=[240,200,190];
      const mix=(a,b,t)=>'rgb('+a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(',')+')';
      return c=>c<=mid?mix(G,Y,mid===lo?1:(c-lo)/(mid-lo)):mix(Y,R,hi===mid?1:(c-mid)/(hi-mid));
    }
    const opts=(list,v,empty)=>(empty!==null?'<option value="">'+empty+'</option>':'')+list.map(x=>'<option value="'+esc(x)+'"'+(x===v?' selected':'')+'>'+esc(x==='חדפ'?'חד״פ':x)+'</option>').join('');
    const EDIT='__edit';
    // v080: the user's own classifications. One column for each in the tables of charges, and a choice in the bulk bar.
    const NONE='__none',dims=()=>bg.dims||[];
    const tagName=(r,d)=>d.values.find(v=>v.id===r.tags?.[d.id])?.name||'';
    const tagHead=()=>dims().map(d=>'<th>'+esc(d.name)+'</th>').join('');
    const tagCells=r=>dims().map(d=>{const v=r.tags?.[d.id]||'';return '<td class="bud-tagcell" data-label="'+esc(d.name)+'"><select data-k="tag" data-dim="'+esc(d.id)+'" class="'+(v?'':'is-empty')+'" aria-label="'+esc(d.name)+'"><option value="">—</option>'+pairs(d.values,v)+'<option value="'+EDIT+'">עריכת הרשימה…</option></select></td>';}).join('');
    const tagBulk=()=>dims().map(d=>'<select data-k="bulk-tag" data-dim="'+esc(d.id)+'" aria-label="'+esc(d.name)+' לנבחרים"><option value="">'+esc(d.name)+'</option>'+pairs(d.values,null)+'<option value="'+NONE+'">בלי '+esc(d.name)+'</option></select>').join('');
    const pairs=(list,v)=>list.map(x=>'<option value="'+esc(x.id)+'"'+(x.id===v?' selected':'')+'>'+esc(x.name)+'</option>').join('');
    const catOpts=(v,empty,edit)=>(empty!==null?'<option value="">'+empty+'</option>':'')+pairs(cats().list,v)+(edit?'<option value="'+EDIT+'">עריכת הרשימה…</option>':'');
    const subOpts=(c,v,edit)=>'<option value="">—</option>'+pairs(cats().get(c)?.subs||[],v)+(edit?'<option value="'+EDIT+'">עריכת הרשימה…</option>':'');
    function detail(r){
      const a=[];
      if(r.inst)a.push('תשלום '+r.inst.n+' מתוך '+r.inst.of+(r.orig!==null?' · עסקה '+ils(B.cents(r.orig)):''));
      if(r.origCur&&r.origCur!=='₪'&&r.orig!==null)a.push(ltr(esc(r.origCur)+' '+NF2.format(r.orig)));
      if(r.standing)a.push('הוראת קבע');if(r.abroad)a.push('בחו״ל');if(r.credit)a.push('קרדיט');if(r.discount)a.push('הנחה '+ltr('₪'+esc(r.discount)));if(r.sec==='pending')a.push('טרם נקלט');
      return a.join(' · ');
    }
    const HOW={excel:['מהאקסל שלך','ok','החיוב הזה כבר סווג באקסל שלך'],learned:['נלמד','ok','לפי סיווג קודם שלך לאותו בית עסק'],word:['מילה שלי','ok','לפי מילה שהגדרת בלשונית סיווגים'],mine:['שלי','ok','סיווגת בעצמך'],rule:['לפי כלל','','לפי מילה מוכרת בשם בית העסק'],old:['אקסל ישן','rev','לפי גיליון ישן באקסל. כדאי לאשר'],none:['לסיווג','rev','בית עסק לא מוכר']};
    function badge(r){
      const h=HOW[r.how]||HOW.none;
      const [text,cls]=r.ok?(h[1]==='rev'?['אושר','ok']:h):(r.how==='none'||r.how==='old'?h:['לאישור','rev']);
      return '<span class="bud-how '+cls+'" title="'+h[2]+'">'+text+'</span>';
    }
    function kpi(label,value,sub,o={}){
      const tag=o.f?'button':'div';
      return '<'+tag+(o.f?' type="button" data-f="'+o.f+'" aria-pressed="'+(ui.filter===o.f)+'"':'')+' class="invest-kpi bud-kpi '+(o.c||'')+'"'+(o.t?' title="'+o.t+'"':'')+'><span>'+label+'</span><strong>'+value+'</strong>'+(Number.isFinite(o.raw)?'<small class="currency-alt">'+CurrencyView.other(o.raw/100)+'</small>':'')+'<small>'+sub+'</small></'+tag+'>';
    }
    const sumOf=(list,has)=>list.reduce((t,r)=>r.share!==0&&has(r)?t+B.mine(r):t,0);
    // v075: monthly targets. Always all the cards together (a target is for the month), so a card filter does not change it.
    // In the month that is still running, "ahead" = more than the part of the month that has passed.
    function goals(){
      if(!ui.month||!Object.keys(bg.targets).length)return '';
      const today=todayIso(),[y,m]=ui.month.split('-').map(Number),days=new Date(y,m,0).getDate();
      const pace=today.slice(0,7)===ui.month?Number(today.slice(8,10))/days:null;
      const list=B.targetReport(bg,B.summary(rows(),bg.settings),pace);
      const over=list.filter(g=>g.over).length;
      // v099: the forecast of each category to the end of the month (HomeData.budget, every card), next to its target.
      const keys=months(),fc=ui.month===keys[keys.length-1]&&!HomeData.whole(ui.month,bg.months[ui.month])?(()=>{try{return HomeData.budget(bg,today)?.catForecast||{};}catch(_){return {};}})():{};
      const risk=g=>!g.over&&fc[g.id]!==undefined&&fc[g.id]>g.target;
      return '<section class="bud-card bud-goals"><h3>יעדים לחודש'+(ui.card?' <small>כל הכרטיסים</small>':'')+'</h3>'+
        (over?'<p class="bud-goal-sum is-over">'+plural(over,'קטגוריה אחת עברה','קטגוריות עברו')+' את היעד</p>':'<p class="bud-goal-sum">'+(pace===null?'כל הקטגוריות בתוך היעד':'עד עכשיו בתוך היעד')+'</p>')+
        list.map(g=>'<button type="button" class="bud-cat bud-goal inv-tip-target'+(g.over?' is-over':g.ahead?' is-ahead':'')+'" data-cat="'+esc(g.id)+'" aria-pressed="'+(ui.cat===g.id)+'"'+
          ChartTip.attr(ChartTip.card(esc(g.name),[['הוצא',ils2(g.spent)],['יעד',ils2(g.target)],[g.over?'מעל היעד':'נשאר',ils2(Math.abs(g.left))],['מהיעד',pct(g.pct)]].concat(pace===null?[]:[['עבר מהחודש',pct(pace*100)]],fc[g.id]!==undefined?[['צפי לסוף החודש',ils2(fc[g.id])]]:[])))+'>'+
          '<span>'+esc(g.name)+'</span><b>'+ils(g.spent)+' <small>/ '+ils(g.target)+'</small></b><i data-tip-mark style="--w:'+Math.min(100,g.pct).toFixed(1)+'%"></i>'+
          '<small class="bud-goal-left">'+(g.over?'מעל היעד ב־'+ils(-g.left):'נשאר '+ils(g.left)+(g.ahead?' · מהר מהקצב של החודש':''))+(fc[g.id]!==undefined?'<span class="bud-goal-fc'+(risk(g)?' is-risk':'')+'"> · צפי '+ils(fc[g.id])+'</span>':'')+'</small></button>').join('')+
        '<button type="button" class="bud-goal-set" data-act="targets">עריכת היעדים</button></section>';
    }
    // v085: the end-of-month forecast of the home page (HomeData.budget), for the latest month while it is not whole.
    // With one card chosen, it is worked out from that card's rows only.
    // v098: the same report for "מה השתנה" in the side column. Both only for the latest month, as on the home page.
    function latestReport(){
      const keys=Object.keys(bg.months).sort();
      if(!ui.month||ui.month!==keys[keys.length-1])return null;
      const one=m=>({...m,rows:m.rows.filter(r=>r.card===ui.card),cards:Object.fromEntries(Object.entries(m.cards).filter(([c])=>c===ui.card))});
      const st=ui.card?{...bg,months:Object.fromEntries(keys.map(k=>[k,one(bg.months[k])]))}:bg;
      try{return HomeData.budget(st,todayIso());}catch(_){return null;}
    }
    function forecast(){
      if(!ui.month||HomeData.whole(ui.month,bg.months[ui.month]||{cards:{}}))return null;
      const x=latestReport();return x&&x.forecast!==null?x:null;
    }
    // v101: what stands out in the month shown (BudgetInsights.anomalies), as a table. Each row opens its charges.
    function oddSide(){
      if(!ui.month)return '';
      const a=BudgetInsights.anomalies(bg,ui.month,{card:ui.card}),O=BudgetInsights.ODD,rows=[];
      for(const x of a.charges.slice(0,5))rows.push(['חיוב גבוה',toCharges({shop:x.row.name,from:ui.month},'<b><bdi>'+esc(x.row.name)+'</bdi></b>'),ils2(x.row.cents),ils2(x.usual)+' <small>(×'+(Math.round(x.times*10)/10)+')</small>']);
      for(const x of a.cats.slice(0,4))rows.push(['קטגוריה גבוהה',toCharges({cat:x.id===BudgetInsights.NOCAT?NOCAT:x.id,from:ui.month},'<b>'+esc(x.id===BudgetInsights.NOCAT?NOCAT:catName(x.id))+'</b>'),ils(x.now),ils(x.avg)+' <small>ממוצע</small>']);
      for(const x of a.dups.slice(0,5))rows.push(['פעמיים באותו יום',toCharges({shop:x.row.name,from:ui.month},'<b><bdi>'+esc(x.row.name)+'</bdi></b>'),ils2(x.row.cents)+' ×'+x.n,dm(x.row.date)]);
      if(!rows.length)return '';
      return '<section class="bud-card bud-odd"><h3>חריגות בחודש</h3><div class="inv-table-wrap"><table class="inv-table bud-odd-t"><thead><tr><th>מה</th><th>סכום</th><th>בדרך כלל</th></tr></thead><tbody>'+
        rows.map(r=>'<tr><td>'+r[1]+'<small class="bud-odd-kind">'+r[0]+'</small></td><td>'+r[2]+'</td><td>'+r[3]+'</td></tr>').join('')+'</tbody></table></div>'+
        '<p class="inv-foot">חיוב גבוה: פי '+O.times+' לפחות מהרגיל בבית העסק. קטגוריה גבוהה: ₪'+NF0.format(O.catOver/100)+' לפחות מעל הממוצע, ומעל הפיזור הרגיל שלה.</p></section>';
    }
    function changesSide(){
      const b=latestReport();if(!b||!b.n||!b.changes.length)return '';
      const from=(b.months[0]||{key:b.key}).key,rows=b.changes.slice().sort((x,y)=>Math.abs(y.diff)-Math.abs(x.diff));
      const dv=v=>'<span class="bud-how '+(v>0?'up':'ok')+'">'+(v>0?'+':'−')+ils(Math.abs(v))+'</span>';
      return '<section class="bud-card bud-changes"><h3>מה השתנה <small>'+(b.whole?'מול הממוצע':'מול אותו יום בממוצע')+'</small></h3><div class="inv-table-wrap"><table class="inv-table bud-changes-t"><thead><tr><th>קטגוריה</th><th>החודש</th><th>ממוצע</th><th>הפרש</th></tr></thead><tbody>'+
        rows.map(c=>'<tr><td>'+toCharges({cat:c.id||NOCAT,from,to:b.key},'<b>'+esc(c.name)+'</b>')+'</td><td>'+ils(c.now)+'</td><td>'+ils(c.was)+'</td><td>'+dv(c.diff)+'</td></tr>').join('')+'</tbody></table></div></section>';
    }
    function drawMonth(body){
      const all=vis(),S=bg.settings,tags=!ui.card&&manyCards();
      q('budgetTitle-month').textContent=(ui.month?B.monthName(ui.month):'החודש')+(ui.month&&ui.card?' · '+cardText(ui.card):'');
      if(!ui.month){q('budgetMeta').textContent='מה חויב בכרטיס, לפי מה שסיווגת.';body.innerHTML=EMPTY;return;}
      const s=B.summary(all,S),list=shown(),col=scale(all.filter(r=>r.share!==0)),part=v=>pct(s.total>0?(v||0)/s.total*100:0)+' מהסך';
      const level={high:'מעל '+NF0.format(S.high),mid:'בין '+NF0.format(S.low)+' ל־'+NF0.format(S.high),low:'מתחת ל־'+NF0.format(S.low)}[s.level];
      const cards=Object.entries(bg.months[ui.month].cards).filter(([c])=>!ui.card||c===ui.card).map(([c,m])=>(m.issuer?esc(m.issuer)+' ':'')+ltr(esc(c))+(bg.cardNames[c]?' ('+esc(bg.cardNames[c])+')':'')+(m.chargeDate?', חיוב '+dm(m.chargeDate):'')+(m.final?'':' <span class="bud-how rev">לא סופי'+(m.asOf?', נכון ל־'+dm(m.asOf):'')+'</span>')).join(' · ');
      // One card: its share of the month instead of the month's thresholds, which are for all the cards together.
      const whole=ui.card?B.summary(rows(),S).total:0,fc=forecast();
      const tiles=(ui.card?kpi('סה״כ בכרטיס',ils(s.total),s.n+' חיובים · '+pct(whole>0?s.total/whole*100:0)+' מהחודש',{c:'bud-total bud-total-card',raw:s.total,t:'כל הכרטיסים יחד בחודש: '+NF0.format(whole/100)+' ₪'})
        :kpi('סה״כ חיובים',ils(s.total),s.n+' חיובים · '+level,{c:'bud-total is-'+s.level,raw:s.total}))+
        (fc?kpi('צפי לסוף החודש',ils(fc.forecast),'לפי '+(fc.n===1?'חודש אחד':fc.n+' חודשים'),{c:'bud-fc'+(!ui.card&&fc.forecast>S.high*100?' is-over':''),raw:fc.forecast,t:'הממוצע לחודש מלא ב־'+fc.n+' החודשים המלאים האחרונים, כפול היחס בין מה שחויב עד היום לממוצע עד אותו יום'+(ui.card?'':'. התקרה: '+NF0.format(S.high)+' ₪')}):'')+
        kpi('מותרות',ils(s.need['מותרות']||0),part(s.need['מותרות']),{f:'need1'})+Object.keys(TILES).map(k=>{const x=tile(k);if(!x)return '';const v=sumOf(all,x.has);return kpi(esc(x.name),ils(v),part(v),{f:k});}).join('')+
        kpi('חד״פ',ils(s.type['חדפ']||0),part(s.type['חדפ']),{f:'type1'})+kpi('שוטף',ils(s.type['שוטף']||0),part(s.type['שוטף']),{f:'type0'})+
        kpi('הוצאות קטנות',ils(s.small),s.smallN+(s.smallPct===null?'':' ('+pct(s.smallPct)+')')+' · '+part(s.small),{f:'small',t:'חיובים קטנים מ־'+NF0.format(S.small)+' ₪. האחוז בסוגריים הוא מתוך מספר החיובים'});
      const th=(k,t)=>'<th aria-sort="'+(ui.sort[0]===k?(ui.sort[1]>0?'ascending':'descending'):'none')+'"><button type="button" data-sort="'+k+'">'+t+(ui.sort[0]===k?' <i class="inv-tri'+(ui.sort[1]>0?' is-up':'')+'" aria-hidden="true"></i>':'')+'</button></th>';
      const line=r=>{
        const c=B.mine(r),d=detail(r),off=r.share===0,subs=cats().get(r.cat)?.subs||[];
        return '<tr data-id="'+esc(r.id)+'" class="'+(s.top.has(r.id)?'is-top ':'')+(off?'is-off':'')+'"><td><input type="checkbox" data-k="sel" aria-label="בחירת '+esc(r.name)+'"'+(ui.sel.has(r.id)?' checked':'')+'></td><td>'+dm(r.date)+'</td>'+
          '<td class="bud-shop"'+(d&&ui.dense?ChartTip.attr(ChartTip.card('<bdi>'+esc(r.name)+'</bdi>',[],d)):'')+'>'+shopBtn(r)+(tags?cardTag(r.card):'')+(d&&!ui.dense?'<small>'+d+'</small>':d?'<i class="bud-more" aria-hidden="true"></i>':'')+'</td>'+
          '<td class="bud-amt" style="'+(off?'':'background:'+col(c))+'">'+ils2(off?r.cents:c)+(r.share===.5?'<small>מתוך '+ils2(r.cents)+'</small>':'')+'</td>'+
          '<td><select data-k="type" aria-label="שוטף או חד״פ">'+opts(B.TYPES,r.type,null)+'</select></td>'+
          '<td><select data-k="need" class="'+(r.need==='מותרות'?'is-lux':r.need?'':'is-empty')+'" aria-label="מותרות או צורך">'+opts(B.NEEDS,r.need,'בחירה')+'</select></td>'+
          '<td><select data-k="cat" class="'+(r.cat?'':'is-empty')+'" aria-label="קטגוריה">'+catOpts(r.cat,'בחירה',true)+'</select></td>'+
          '<td>'+(subs.length?'<select data-k="sub" aria-label="תת קטגוריה">'+subOpts(r.cat,r.sub,true)+'</select>':DASH)+'</td>'+tagCells(r)+'<td>'+badge(r)+'</td>'+
          '<td class="bud-tools">'+(r.ok?'':'<button type="button" data-act="ok" title="אישור ההצעה" aria-label="אישור ההצעה"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></button>')+
          '<button type="button" data-act="half" aria-pressed="'+(r.share===.5)+'" title="רק חצי מהסכום שלי" aria-label="רק חצי מהסכום שלי">½</button>'+
          '<button type="button" data-act="off" aria-pressed="'+off+'" title="לא לכלול בסיכום" aria-label="לא לכלול בסיכום"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></td></tr>';};
      const byCat=Object.entries(s.cat).map(([k,v])=>[k==='ללא'?NOCAT:k,v]).sort((a,b)=>b[1]-a[1]),max=Math.max(1,...byCat.map(c=>c[1]));
      const subsOf=k=>{const o={};for(const r of all)if((r.cat||NOCAT)===k&&r.sub&&r.share!==0){const n=subName(r.cat,r.sub);o[n]=(o[n]||0)+B.mine(r);}return Object.entries(o).sort((a,b)=>b[1]-a[1]);};
      if(filter(ui.filter)===FILTERS.all)ui.filter='all';
      const chips=['all','review','need0','need1','type0','type1'],extra=chips.includes(ui.filter)?[]:[ui.filter];
      q('budgetMeta').innerHTML=cards;
      body.classList.toggle('bud-dense',ui.dense);
      body.innerHTML='<div class="bud-kpis'+(fc?' has-fc':'')+'">'+tiles+'</div>'+
        '<div class="bud-cols"><div class="bud-main"><div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="סינון">'+[...chips,...extra].map(k=>'<button type="button" class="inv-chip" data-f="'+k+'" aria-pressed="'+(ui.filter===k)+'">'+esc(filter(k)[0])+(k==='review'?' '+s.review:'')+'</button>').join('')+'</div>'+
        (ui.card?'<button type="button" class="invest-btn bud-card-off" data-card-off title="חזרה לכל הכרטיסים">'+cardTag(ui.card)+' ×</button>':'')+
        (!ui.card&&ui.cardBack?'<button type="button" class="invest-btn bud-card-back" data-card-back title="דף הבית מציג את כל הכרטיסים. הבחירה שלך נשמרה">חזרה ל־'+cardTag(ui.cardBack)+'</button>':'')+
        (ui.cat?'<button type="button" class="invest-btn" data-cat="'+esc(ui.cat)+'">'+esc(catName(ui.cat))+' ×</button>':'')+
        (s.review?'<button type="button" class="invest-btn invest-primary bud-quick-go" data-act="quick">סיווג מהיר · '+s.review+'</button>':'')+
        (list.some(r=>!r.ok&&r.cat)?'<button type="button" class="invest-btn" data-act="approve">אישור ההצעות שמוצגות</button>':'')+
        '<button type="button" class="invest-btn bud-dense-btn" data-act="dense" aria-pressed="'+ui.dense+'" title="'+(ui.dense?'חזרה לשורות רגילות':'שורות נמוכות וסיכום בשורה אחת, כדי לראות יותר חיובים')+'"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+(ui.dense?'M2.5 4h11M2.5 8h11M2.5 12h11':'M2.5 3h11M2.5 6h11M2.5 9h11M2.5 12h11')+'"/></svg>'+(ui.dense?'רגיל':'צפוף')+'</button>'+
        '<input class="inv-search" id="budSearch" type="search" placeholder="חיפוש בית עסק או קטגוריה" aria-label="חיפוש" value="'+esc(ui.q)+'"></div>'+
        (ui.sel.size?'<div class="bud-bulk"><b>נבחרו '+ui.sel.size+'</b><select data-k="bulk-cat" aria-label="קטגוריה לנבחרים">'+catOpts('','קטגוריה')+'</select><select data-k="bulk-type" aria-label="שוטף או חד״פ לנבחרים">'+opts(B.TYPES,'','שוטף / חד״פ')+'</select>'+tagBulk()+'<button type="button" class="invest-btn" data-act="bulk-half">½ החלק שלי</button><button type="button" class="invest-btn" data-act="bulk-off">לא לכלול</button><button type="button" class="invest-btn" data-act="bulk-clear">ביטול בחירה</button></div>':'')+
        '<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table"><thead><tr><th><input type="checkbox" id="budAll" aria-label="בחירת כל החיובים שמוצגים"'+(list.length&&list.every(r=>ui.sel.has(r.id))?' checked':'')+'></th>'+th('date','תאריך')+th('name','בית עסק')+th('amt','סכום')+th('type','שוטף / חד״פ')+th('need','מותרות או צורך')+th('cat','קטגוריה')+th('sub','תת קטגוריה')+tagHead()+'<th>סיווג</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
        (list.map(line).join('')||'<tr><td colspan="'+(10+dims().length)+'" class="bud-none">'+(ui.cat&&!all.some(r=>(r.cat||NOCAT)===ui.cat&&r.share!==0)?'אין חיובים ב"'+esc(catName(ui.cat))+'" ב'+esc(B.monthName(ui.month))+'.':'אין חיובים שמתאימים לסינון')+'</td></tr>')+'</tbody></table></div>'+
        '<p class="inv-foot"><i class="bud-dot" aria-hidden="true"></i> החיובים הגדולים שמרכיבים יחד עד '+S.top+'% מהחודש: '+s.top.size+', בסך '+ils(s.topSum)+'.</p></div>'+
        '<aside class="bud-side">'+changesSide()+oddSide()+goals()+'<section class="bud-card"><h3>לפי קטגוריה</h3>'+byCat.map(([k,v])=>'<button type="button" class="bud-cat inv-tip-target" data-cat="'+esc(k)+'" aria-pressed="'+(ui.cat===k)+'"'+ChartTip.attr(ChartTip.card(esc(catName(k)),[['סכום',ils2(v)],['חיובים',ltr(all.filter(r=>(r.cat||NOCAT)===k&&r.share!==0).length)],['מהחודש',pct(s.total>0?v/s.total*100:0)]]))+'><span>'+esc(catName(k))+'</span><b>'+ils(v)+'</b><i data-tip-mark style="--w:'+(v>0?Math.max(.8,v/max*100):0).toFixed(1)+'%"></i></button>'+
        (ui.cat===k?subsOf(k).map(([a,b])=>'<div class="bud-sub"><span>'+esc(a)+'</span><b>'+ils(b)+'</b></div>').join('')+catTrend(k):'')).join('')+
        (Object.keys(bg.targets).length?'':'<button type="button" class="bud-goal-set" data-act="targets">קביעת יעד חודשי לקטגוריות</button>')+'</section>'+
        '<details class="bud-card bud-limits"'+(ui.limits?' open':'')+'><summary>הספים שלי</summary>'+[['low','ירוק מתחת ל־'],['high','אדום מעל'],['small','הוצאה קטנה עד'],['top','החיובים הגדולים, %']].map(([k,t])=>'<label class="bud-set"><span>'+t+'</span><input type="number" min="0" inputmode="decimal" id="budSet-'+k+'" data-set="'+k+'" value="'+S[k]+'"></label>').join('')+'</details></aside></div>';
    }
    function drawFixed(body){
      if(!ui.month){body.innerHTML=EMPTY;return;}
      const ms=monthsShown(),keys=Object.keys(ms),list=B.recurring(ms,ui.month,cats()),inst=B.installments(vis()),name=esc(B.monthName(ui.month)),tags=!ui.card&&cardsAll().length>1;
      q('budgetTitle-fixed').textContent='קבועים ותשלומים'+(ui.card?' · '+cardText(ui.card):'');
      body.innerHTML='<div class="bud-two"><section class="bud-card"><h3>הוראות קבע ומינויים</h3><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>בית עסק</th><th>סכום אחרון</th><th>שינוי</th><th>הופיע</th></tr></thead><tbody>'+
        (list.map(f=>'<tr><td class="bud-shop"><b><bdi>'+esc(f.name)+'</bdi></b>'+(tags?cardTag(f.last.card):'')+(f.missing?'<small><span class="bud-how rev">לא הופיע ב'+name+'</span></small>':'')+'</td><td>'+ils2(f.last.cents)+'</td><td>'+(f.change?'<span class="bud-how '+(f.change>0?'up':'ok')+'">'+(f.change>0?'עלה ':'ירד ')+ils2(Math.abs(f.change))+'</span>':DASH)+'</td><td>'+f.months+' מתוך '+keys.length+'</td></tr>').join('')||'<tr><td colspan="4" class="bud-none">אין חיובים קבועים</td></tr>')+'</tbody></table></div></section>'+
        '<section class="bud-card"><h3>עסקאות בתשלומים, '+name+'</h3><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>בית עסק</th><th>החודש</th><th>נותרו</th><th>הערכה ליתרה</th></tr></thead><tbody>'+
        (inst.map(x=>'<tr><td class="bud-shop"><b><bdi>'+esc(x.row.name)+'</bdi></b>'+(tags?cardTag(x.row.card):'')+'<small>תשלום '+x.row.inst.n+' מתוך '+x.row.inst.of+'</small></td><td>'+ils2(x.row.cents)+'</td><td>'+x.left+'</td><td>'+ils(x.rest)+'</td></tr>').join('')||'<tr><td colspan="4" class="bud-none">אין תשלומים בחודש הזה</td></tr>')+'</tbody></table></div><p class="inv-foot">היתרה היא התשלום של החודש כפול מספר התשלומים שנותרו.</p></section></div>'+repeatsCard(ms,name,tags);
    }
    // v100: what comes back every month without a standing order in the file (B.repeats): often a subscription paid by card.
    function repeatsCard(ms,name,tags){
      const list=B.repeats(ms,ui.month);if(!list.length)return '';
      return '<section class="bud-card bud-repeats"><h3>חוזרים כל חודש, בלי הוראת קבע <small>אותו בית עסק פעם בחודש, בסכום דומה</small></h3><div class="inv-table-wrap"><table class="inv-table"><thead><tr><th>בית עסק</th><th>חיוב אחרון</th><th>ממוצע</th><th>שינוי</th><th>חודשים</th></tr></thead><tbody>'+
        list.map(f=>'<tr><td class="bud-shop">'+toCharges({shop:f.name},'<b><bdi>'+esc(f.name)+'</bdi></b>')+(tags?cardTag(f.last.card):'')+(f.missing?'<small><span class="bud-how rev">לא הופיע ב'+name+'</span></small>':'')+'</td><td>'+ils2(f.last.cents)+'</td><td>'+ils2(f.avg)+'</td><td>'+(f.change?'<span class="bud-how '+(f.change>0?'up':'ok')+'">'+(f.change>0?'עלה ':'ירד ')+ils2(Math.abs(f.change))+'</span>':DASH)+'</td><td>'+f.months+' מתוך '+f.of+'</td></tr>').join('')+
        '</tbody></table></div></section>';
    }
    function drawMonths(body){
      const ms=monthsShown(),keys=Object.keys(ms).sort();
      q('budgetTitle-months').textContent='חודשים'+(ui.card?' · '+cardText(ui.card):'');
      if(!keys.length){body.innerHTML=EMPTY;return;}
      const S=keys.map(k=>[k,B.summary(ms[k].rows,bg.settings)]),max=Math.max(1,bg.settings.high*100,...S.map(x=>x[1].total))*1.04,gap=B.gaps(ms);
      const sum=n=>S.reduce((t,x)=>t+(x[1].cat[n]||0),0),names=[...new Set(S.flatMap(x=>Object.keys(x[1].cat)))].sort((a,b)=>sum(b)-sum(a));
      const notFinal=k=>Object.values(ms[k].cards).some(c=>!c.final);
      body.innerHTML='<section class="bud-card bud-bars">'+S.map(([k,s])=>'<button type="button" class="bud-bar inv-tip-target'+(k===ui.month?' is-now':'')+'" data-open="'+k+'"'+ChartTip.attr(ChartTip.card(esc(B.monthName(k)),[['סה״כ',ils2(s.total)],['חיובים',ltr(s.n)],['מותרות',ils(s.need['מותרות']||0)],['שוטף',ils(s.type['שוטף']||0)]],'לחיצה פותחת את החודש'))+'><span>'+esc(B.monthName(k))+(notFinal(k)?'<small>לא סופי</small>':'')+'</span><i data-tip-mark style="--w:'+Math.max(0,s.total/max*100).toFixed(1)+'%"><u style="inset-inline-start:'+(bg.settings.high*100/max*100).toFixed(1)+'%"></u></i><b>'+ils(s.total)+'</b></button>').join('')+
        '<p class="inv-foot">הקו האנכי הוא הסף '+NF0.format(bg.settings.high)+'.'+(gap.length?' חסרים: '+esc(gap.map(B.monthName).join(', '))+'.':'')+'</p></section>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-months-table"><thead><tr><th>קטגוריה</th>'+S.map(x=>'<th'+(x[0]===ui.month?' class="is-now"':'')+'>'+esc(B.monthName(x[0]))+'</th>').join('')+'</tr></thead><tbody>'+names.map(n=>'<tr><td>'+toCharges({cat:catIdOf(n),from:keys[0],to:keys[keys.length-1]},'<b>'+esc(catName(n))+'</b>','כל החיובים בקטגוריה')+'</td>'+S.map(x=>'<td>'+(x[1].cat[n]?toCharges({cat:catIdOf(n),from:x[0]},ils(x[1].cat[n])):DASH)+'</td>').join('')+'</tr>').join('')+
        '<tr class="bud-sum"><td><b>סה״כ</b></td>'+S.map(x=>'<td>'+toCharges({from:x[0]},'<b>'+ils(x[1].total)+'</b>')+'</td>').join('')+'</tr></tbody></table></div>'+
        compareMonths(keys);
    }
    // v097: two months side by side, by category (BudgetInsights.compare). The first is the month of the bar, the second the
    // one before it, unless others were picked. Every number opens its charges.
    function compareMonths(keys){
      if(keys.length<2)return '';
      if(!keys.includes(ui.cmpA))ui.cmpA=keys.includes(ui.month)?ui.month:keys[keys.length-1];
      if(!keys.includes(ui.cmpB)||ui.cmpB===ui.cmpA){const i=keys.indexOf(ui.cmpA);ui.cmpB=keys[i>0?i-1:1];}
      const c=BudgetInsights.compare(bg,ui.cmpA,ui.cmpB,{card:ui.card}),A=ui.cmpA,Z=ui.cmpB;
      const pick=(id,v)=>'<select class="bud-month" id="'+id+'" aria-label="'+(id==='budCmpA'?'חודש ראשון':'חודש להשוואה')+'">'+keys.slice().reverse().map(k=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(B.monthName(k))+'</option>').join('')+'</select>';
      const chg=(d,p)=>d?'<span class="bud-how '+(d>0?'up':'ok')+'">'+(d>0?'+':'−')+ils(Math.abs(d))+'</span>'+(p===null?'':' <small>'+pct(Math.abs(p))+'</small>'):DASH;
      const name=id=>id===BudgetInsights.NOCAT?NOCAT:catName(id),cid=id=>id===BudgetInsights.NOCAT?NOCAT:id;
      const part=k=>HomeData.whole(k,bg.months[k])?'':' <span class="bud-how rev">לא מלא</span>';
      return '<section class="bud-card bud-cmp"><div class="bud-cmp-head"><h3>השוואת חודשים</h3><div class="bud-cmp-pick">'+pick('budCmpA',A)+'<span>מול</span>'+pick('budCmpB',Z)+'</div></div>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-cmp-table"><thead><tr><th>קטגוריה</th><th>'+esc(B.monthName(A))+part(A)+'</th><th>'+esc(B.monthName(Z))+part(Z)+'</th><th>הפרש</th></tr></thead><tbody>'+
        c.rows.map(r=>'<tr><td><b>'+esc(name(r.id))+'</b></td><td>'+(r.a?toCharges({cat:cid(r.id),from:A},ils(r.a)):DASH)+'</td><td>'+(r.b?toCharges({cat:cid(r.id),from:Z},ils(r.b)):DASH)+'</td><td>'+chg(r.diff,r.pct)+'</td></tr>').join('')+
        '<tr class="bud-sum"><td><b>סה״כ</b></td><td>'+toCharges({from:A},'<b>'+ils(c.total.a)+'</b>')+'</td><td>'+toCharges({from:Z},'<b>'+ils(c.total.b)+'</b>')+'</td><td>'+chg(c.total.diff,c.total.pct)+'</td></tr></tbody></table></div>'+
        '<p class="inv-foot">'+ltr(c.n.a)+' חיובים מול '+ltr(c.n.b)+'. הפרש חיובי פירושו שב'+esc(B.monthName(A))+' הלך יותר.</p></section>';
    }
    // Card by card: the shown month per card, every month split by card, and the month's categories per card.
    // Always all the cards: the card picker filters the other screens, here it only marks the chosen card.
    function drawCards(body){
      if(!ui.month){body.innerHTML=EMPTY;return;}
      const S=bg.settings,all=rows(),whole=B.summary(all,S),per=B.byCard(all,S),meta=bg.months[ui.month].cards||{},name=esc(B.monthName(ui.month));
      const list=cardsAll(),here=list.filter(x=>per[x.card]||meta[x.card]),many=list.length>1;
      const dd=(k,v)=>'<dt>'+k+'</dt><dd>'+v+'</dd>';
      const sw=c=>'<i class="bud-sw" style="--c:'+cardColor(c)+'" aria-hidden="true"></i>';
      const tiles=here.map(x=>{
        const c=x.card,s=per[c],m=meta[c]||{},share=whole.total>0&&s?Math.max(0,s.total/whole.total*100):0,ph=esc((x.issuer?x.issuer+' ':'')+c);
        return '<article class="bud-cc'+(ui.card===c?' is-on':'')+'" style="--c:'+cardColor(c)+'"><header>'+sw(c)+
          '<input class="bud-cc-name" data-k="card-name" data-card="'+esc(c)+'" data-focus="cn'+esc(c)+'" maxlength="30" value="'+esc(x.name)+'" placeholder="'+ph+'" title="שם לכרטיס, למשל של מי הוא" aria-label="שם לכרטיס '+esc(c)+'" autocomplete="off">'+
          '<small>'+(x.issuer?esc(x.issuer)+' ':'')+ltr('••'+esc(c))+'</small></header>'+
          '<strong>'+ils(s?s.total:0)+'</strong><span class="bud-cc-share">'+(many?pct(share)+' מ'+name:name)+(m.final===false?' <span class="bud-how rev">לא סופי'+(m.asOf?', נכון ל־'+dm(m.asOf):'')+'</span>':'')+'</span>'+
          (many?'<i class="bud-cc-bar" aria-hidden="true"><b style="--w:'+share.toFixed(1)+'%"></b></i>':'')+
          '<dl>'+(s?dd('חיובים',ltr(s.n)+(s.review?' · <span class="bud-how rev">'+s.review+' לבדיקה</span>':''))+dd('ממוצע לחיוב',ils(s.avg))+dd('מותרות',ils(s.need['מותרות']||0))+
            dd('הוראות קבע',s.standingN?ltr(s.standingN)+' · '+ils(s.standing):DASH)+dd('בחו״ל',s.abroad?ils(s.abroad):DASH)+dd('יתרת תשלומים',s.inst?ils(s.inst):DASH)+
            dd('החיוב הגדול',s.largest?'<bdi>'+esc(s.largest.name)+'</bdi> · '+ils(B.mine(s.largest)):DASH):dd('חיובים','0'))+(m.chargeDate?dd('מועד חיוב',dm(m.chargeDate)):'')+'</dl>'+
          (s?'<button type="button" class="invest-btn" data-show-card="'+esc(c)+'">החיובים של הכרטיס</button>':'')+'</article>';
      }).join('');
      if(!many){
        body.innerHTML='<div class="bud-ccs">'+tiles+'</div><p class="inv-none">עד עכשיו יובא פירוט של כרטיס אחד. אחרי ייבוא של כרטיס נוסף יופיעו כאן החלוקה בין הכרטיסים והשוואה בין החודשים.</p>';
        return;
      }
      // Every month, split by card. Colour by card, never by rank; the table under the bars holds the same numbers.
      const keys=months(),T=keys.map(k=>{const p=B.byCard(bg.months[k].rows,S);return [k,p,Object.values(p).reduce((t,s)=>t+s.total,0)];});
      const max=Math.max(1,...T.map(x=>x[2]))*1.04,legend='<div class="bud-legend">'+list.map(x=>'<span>'+sw(x.card)+'<bdi>'+esc(cardText(x.card))+'</bdi></span>').join('')+'</div>';
      const bars=T.map(([k,p,t])=>'<button type="button" class="bud-bar bud-sbar inv-tip-target" data-open="'+k+'"'+
        ChartTip.attr(ChartTip.card(esc(B.monthName(k)),[...list.filter(x=>p[x.card]).map(x=>['<bdi>'+esc(cardText(x.card))+'</bdi>',ils2(p[x.card].total)+' · '+pct(t>0?p[x.card].total/t*100:0)]),['סה״כ',ils2(t)]],'לחיצה פותחת את החודש'))+
        '><span>'+esc(B.monthName(k))+'</span><i data-tip-mark>'+list.filter(x=>p[x.card]?.total>0).map(x=>'<s style="--c:'+cardColor(x.card)+';width:'+(p[x.card].total/max*100).toFixed(2)+'%"></s>').join('')+'</i><b>'+ils(t)+'</b></button>').join('');
      const seen=c=>T.filter(x=>x[1][c]).length,tot=c=>T.reduce((a,x)=>a+(x[1][c]?.total||0),0);
      const head='<th>חודש</th>'+list.map(x=>'<th>'+sw(x.card)+'<bdi>'+esc(cardText(x.card))+'</bdi></th>').join('')+'<th>סה״כ</th>';
      const byMonth='<div class="inv-table-wrap"><table class="inv-table bud-cc-table"><thead><tr>'+head+'</tr></thead><tbody>'+
        T.map(([k,p,t])=>'<tr'+(k===ui.month?' class="is-now"':'')+'><td><b>'+esc(B.monthName(k))+'</b></td>'+list.map(x=>'<td>'+(p[x.card]?toCharges({from:k,card:x.card},ils(p[x.card].total)):DASH)+'</td>').join('')+'<td>'+toCharges({from:k,card:''},'<b>'+ils(t)+'</b>')+'</td></tr>').join('')+
        '<tr class="bud-sum"><td><b>ממוצע לחודש</b></td>'+list.map(x=>'<td>'+(seen(x.card)?ils(Math.round(tot(x.card)/seen(x.card))):DASH)+'</td>').join('')+'<td><b>'+ils(Math.round(T.reduce((a,x)=>a+x[2],0)/T.length))+'</b></td></tr></tbody></table></div>';
      // The shown month's categories, card beside card.
      const catKeys=Object.keys(whole.cat).sort((a,b)=>whole.cat[b]-whole.cat[a]),inMonth=list.filter(x=>per[x.card]);
      const byCat='<div class="inv-table-wrap"><table class="inv-table bud-cc-table"><thead><tr><th>קטגוריה</th>'+inMonth.map(x=>'<th>'+sw(x.card)+'<bdi>'+esc(cardText(x.card))+'</bdi></th>').join('')+'<th>סה״כ</th></tr></thead><tbody>'+
        catKeys.map(k=>'<tr><td><b>'+esc(catName(k))+'</b></td>'+inMonth.map(x=>'<td>'+(per[x.card].cat[k]?ils(per[x.card].cat[k]):DASH)+'</td>').join('')+'<td><b>'+ils(whole.cat[k])+'</b></td></tr>').join('')+
        '<tr class="bud-sum"><td><b>סה״כ</b></td>'+inMonth.map(x=>'<td><b>'+ils(per[x.card].total)+'</b></td>').join('')+'<td><b>'+ils(whole.total)+'</b></td></tr></tbody></table></div>';
      body.innerHTML='<div class="bud-ccs">'+tiles+'</div>'+
        '<div class="bud-two"><section class="bud-card"><h3>כל החודשים, לפי כרטיס</h3>'+legend+'<div class="bud-sbars">'+bars+'</div>'+byMonth+'</section>'+
        '<section class="bud-card"><h3>קטגוריות לפי כרטיס, '+name+'</h3>'+byCat+'</section></div>';
    }
    // v077: the conclusions tab. The card picker in the bar filters it like the other screens; its own filters live in ui.ins.
    function drawInsights(body){
      q('budgetTitle-insights').textContent='מסקנות'+(ui.card?' · '+cardText(ui.card):'');
      BudgetInsightsView.draw(body,{state:bg,card:ui.card,ins:ui.ins,cats:cats().list,EMPTY,save:saveUi,redraw:render,
        // v084: the month opens with the filters of "מסקנות": its category, and need or type (the month table holds one of them; need first).
        openMonth:k=>{if(!bg.months[k])return;ui.month=k;const f=ui.ins||{};
          Object.assign(ui,{filter:{צורך:'need0',מותרות:'need1'}[f.need]||{שוטף:'type0',חדפ:'type1'}[f.type]||'all',cat:f.cat||'',q:''});ui.sel.clear();saveUi();window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));render();},
        charges:o=>openCharges(o),
        h:{esc,ils,ils2,pct,ltr,DASH,monthName:B.monthName,cardText}});
    }
    // Three lists: the categories, the shops that were learned, and the user's words.
    function drawLabels(body){
      const shops=Object.keys(B.learnedOf(bg).shops).length,words=Object.keys(bg.words).length;
      const chip=(k,text,n)=>'<button type="button" class="inv-chip" data-lab="'+k+'" aria-pressed="'+(ui.lab===k)+'">'+text+' '+n+'</button>';
      body.innerHTML='<div class="inv-toolbar"><div class="inv-chips" role="group" aria-label="מה לערוך">'+chip('cats','קטגוריות',bg.tree.length)+chip('shops','בתי עסק',shops)+chip('words','מילים',words)+chip('dims','הסיווגים שלי',dims().length)+'</div>'+
        (ui.lab==='shops'?'<button type="button" class="invest-btn" data-act="import">לימוד מהאקסל שלי</button>'+(shops?'<input class="inv-search" id="budLabSearch" type="search" placeholder="חיפוש בית עסק או קטגוריה" aria-label="חיפוש" value="'+esc(ui.labQ)+'">':''):'')+'</div>'+
        (({cats:listCats,shops:listShops,words:listWords,dims:listDims})[ui.lab]||listCats)();
    }
    // v086: "כל החיובים" is a tab of its own (it was the first list of "סיווגים").
    function drawCharges(body){body.innerHTML=listAll();}
    // Opens "כל החיובים" with the filters given; what is not given is cleared.
    // v096: also {card} (the card of the bar; '' for every card) and {shop} (a shop by its name, as "מסקנות" shows it).
    function openCharges(o={}){
      const by=o.by||(o.shop?{kind:'shop',key:B.shop(o.shop)||o.shop,label:'בית עסק: '+o.shop}:o.tag?{kind:'tag',key:o.tag,label:tagLabel(o.tag)}:null);
      if(o.card!==undefined){ui.card=o.card;ui.cardBack='';saveUi();}
      if(o.cat==='__none')o={...o,cat:NOCAT};   // "מסקנות" names the charges without a category so (BudgetInsights NOCAT)
      Object.assign(ui,{allStatus:o.status||'all',allFrom:o.from||'',allTo:o.to||o.from||'',allCat:o.cat||'',allBy:by,allQ:o.q||'',allLimit:300});ui.sel.clear();
      window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'charges'}}));render();
    }
    // v087: the bank of classifications. What each category, sub-category, shop, word and value of the user's own
    // classifications took in the last 12 months (or fewer, if fewer were imported), and how many charges.
    // The same rule as everywhere: "not included" rows (share 0) are left out, and a half counts as half.
    function bankStats(){
      const keys=months().slice(-12),o={cat:{},sub:{},shop:{},word:{},tag:{}},W=Object.keys(bg.words),D=dims();
      const add=(t,k,v)=>{const x=t[k]||(t[k]={t:0,n:0});x.t+=v;x.n++;};
      for(const k of keys)for(const r of bg.months[k].rows){
        if(r.share===0)continue;const v=B.mine(r),sh=B.shop(r.name);
        add(o.cat,r.cat||NOCAT,v);if(r.cat&&r.sub)add(o.sub,r.cat+'|'+r.sub,v);add(o.shop,sh,v);
        if(r.how==='word')for(const w of W)if(sh.includes(w))add(o.word,w,v);
        for(const d of D){const t=r.tags?.[d.id];if(t)add(o.tag,d.id+'|'+t,v);}
      }
      return {...o,keys,from:keys[0]||'',span:keys.length};
    }
    const bankHead=st=>'<th>'+(st.span===12?'12 חודשים':st.span===1?'חודש אחד':st.span+' חודשים')+'</th><th>חיובים</th><th>ממוצע לחודש</th>';
    const bankCells=(x,st)=>x?'<td><b>'+ils(x.t)+'</b></td><td>'+ltr(x.n)+'</td><td>'+ils(x.t/Math.max(1,st.span))+'</td>':'<td>'+DASH+'</td><td>0</td><td>'+DASH+'</td>';
    // Links from the bank: the charges of that classification, or its analysis in "מסקנות".
    const goLinks=(attrs,ins)=>'<span class="bud-go"><button type="button" class="bud-all-n" data-go="charges" '+attrs+'>החיובים</button>'+(ins?'<button type="button" class="bud-all-n" data-go="ins" '+attrs+'>ניתוח</button>':'')+'</span>';
    function goBank(d){
      const st=bankStats();
      if(d.go==='charges'){
        const by=d.shop!==undefined?{kind:'shop',key:d.shop,label:'בית עסק: '+d.shop}:d.word!==undefined?{kind:'word',key:d.word,label:'מילה: '+d.word}:d.tag!==undefined?{kind:'tag',key:d.tag,label:tagLabel(d.tag)}:null;
        return openCharges({from:st.from,cat:d.cat||'',by});
      }
      Object.assign(ui.ins,{range:'12',from:'',to:'',cat:d.cat||'',need:'',type:'',tag:d.tag||''});saveUi();
      window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'insights'}}));render();
    }
    function tagLabel(key){const [di,vi]=key.split('|'),d=dims().find(x=>x.id===di);return (d?d.name:'')+': '+(d?.values.find(v=>v.id===vi)?.name||'');}
    const byHas=(by,r)=>!by||(by.kind==='shop'?B.shop(r.name)===by.key:by.kind==='word'?r.how==='word'&&B.shop(r.name).includes(by.key):by.kind==='tag'?(r.tags?.[by.key.split('|')[0]]||'')===by.key.split('|')[1]:true);
    // v079: every charge of every month in one list, and what still waits for a category or for an approval.
    // The card picker in the bar filters it too. Edits, approve, ½, "not included" and the bulk bar work as in the month.
    const STATUS={wait:['מחכים',r=>r.share!==0&&!r.ok],nocat:['בלי קטגוריה',r=>r.share!==0&&!r.cat],review:['לאישור',r=>r.share!==0&&!!r.cat&&!r.ok],
      done:['מסווגים ומאושרים',r=>r.share!==0&&r.ok],off:['לא נכללים',r=>r.share===0],all:['הכול',()=>true]};
    // v086: the months from–to, the category and the card of the bar make the scope; the status chips and the search narrow it.
    function allRows(){const out=[];for(const k of months())for(const r of bg.months[k].rows)out.push(r);return out;}
    const inRange=k=>(!ui.allFrom||k>=ui.allFrom)&&(!ui.allTo||k<=ui.allTo);
    const inCat=r=>!ui.allCat||(r.cat||NOCAT)===ui.allCat;
    function inScope(){const out=[];for(const k of months().reverse()){if(!inRange(k))continue;for(const r of bg.months[k].rows)if((!ui.card||r.card===ui.card)&&inCat(r)&&byHas(ui.allBy,r))out.push(r);}return out;}
    function allShown(){
      const st=(STATUS[ui.allStatus]||STATUS.wait)[1],s=ui.allQ.trim().toUpperCase();
      return inScope().filter(r=>st(r)&&(!s||(r.name+' '+(r.cat?catName(r.cat):'')+' '+subName(r.cat,r.sub)+' '+dims().map(d=>tagName(r,d)).join(' ')).toUpperCase().includes(s)))
        .sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:B.mine(b)-B.mine(a));
    }
    function listAll(){
      const keys=months();
      if(!keys.length)return EMPTY;
      if(ui.allFrom&&!keys.includes(ui.allFrom))ui.allFrom='';if(ui.allTo&&!keys.includes(ui.allTo))ui.allTo='';
      if(ui.allFrom&&ui.allTo&&ui.allFrom>ui.allTo)[ui.allFrom,ui.allTo]=[ui.allTo,ui.allFrom];
      if(ui.allCat&&ui.allCat!==NOCAT&&!cats().get(ui.allCat))ui.allCat='';
      const scope=inScope(),n=k=>scope.filter(STATUS[k][1]).length,list=allShown(),page=list.slice(0,ui.allLimit),tags=cardsAll().length>1&&!ui.card;
      const monthOf=new Map();for(const k of keys)for(const r of bg.months[k].rows)monthOf.set(r.id,k);
      const line=r=>{
        const c=B.mine(r),off=r.share===0,subs=cats().get(r.cat)?.subs||[],d=detail(r);
        return '<tr data-id="'+esc(r.id)+'" class="'+(off?'is-off':'')+'"><td><input type="checkbox" data-k="sel" aria-label="בחירת '+esc(r.name)+'"'+(ui.sel.has(r.id)?' checked':'')+'></td>'+
          '<td>'+dm(r.date)+'<small class="bud-all-month">'+esc(B.monthName(monthOf.get(r.id)||''))+'</small></td>'+
          '<td class="bud-shop">'+shopBtn(r)+(tags?cardTag(r.card):'')+(d?'<small>'+d+'</small>':'')+'</td>'+
          '<td class="bud-amt">'+ils2(off?r.cents:c)+(r.share===.5?'<small>מתוך '+ils2(r.cents)+'</small>':'')+'</td>'+
          '<td><select data-k="type" aria-label="שוטף או חד״פ">'+opts(B.TYPES,r.type,null)+'</select></td>'+
          '<td><select data-k="need" class="'+(r.need==='מותרות'?'is-lux':r.need?'':'is-empty')+'" aria-label="מותרות או צורך">'+opts(B.NEEDS,r.need,'בחירה')+'</select></td>'+
          '<td><select data-k="cat" class="'+(r.cat?'':'is-empty')+'" aria-label="קטגוריה">'+catOpts(r.cat,'בחירה',true)+'</select></td>'+
          '<td>'+(subs.length?'<select data-k="sub" aria-label="תת קטגוריה">'+subOpts(r.cat,r.sub,true)+'</select>':DASH)+'</td>'+tagCells(r)+'<td>'+badge(r)+'</td>'+
          '<td class="bud-tools">'+(r.ok||!r.cat?'':'<button type="button" data-act="ok" title="אישור ההצעה" aria-label="אישור ההצעה"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg></button>')+
          '<button type="button" data-act="half" aria-pressed="'+(r.share===.5)+'" title="רק חצי מהסכום שלי" aria-label="רק חצי מהסכום שלי">½</button>'+
          '<button type="button" data-act="off" aria-pressed="'+off+'" title="לא לכלול בסיכום" aria-label="לא לכלול בסיכום"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></td></tr>';
      };
      const chip=k=>'<button type="button" class="inv-chip'+(k==='nocat'||k==='review'?' bud-all-wait':'')+'" data-all-status="'+k+'" aria-pressed="'+(ui.allStatus===k)+'">'+STATUS[k][0]+' '+n(k)+'</button>';
      const sum=rs=>rs.reduce((a,r)=>a+(r.share===0?0:B.mine(r)),0);
      const per=keys.slice().reverse().map(k=>{const rs=bg.months[k].rows.filter(r=>(!ui.card||r.card===ui.card)&&inCat(r)&&byHas(ui.allBy,r));return [k,rs.length,sum(rs),rs.filter(STATUS.nocat[1]).length,rs.filter(STATUS.review[1]).length];});
      const cell=(k,v,st)=>'<td>'+(v?'<button type="button" class="bud-all-n'+(st!=='all'?' is-wait':'')+'" data-all-status="'+st+'" data-all-month="'+k+'" title="הצגת החיובים האלה">'+ltr(v)+'</button>':DASH)+'</td>';
      // The numbers of what is shown: in a table, not a sentence.
      const span=keys.filter(inRange).length,total=sum(list),one=ui.allFrom&&ui.allFrom===ui.allTo;
      const mopt=(v,first)=>'<option value="">'+first+'</option>'+keys.slice().reverse().map(k=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(B.monthName(k))+'</option>').join('');
      return '<div class="bud-cols"><div class="bud-main">'+
        '<div class="inv-toolbar bud-all-filters"><div class="inv-chips" role="group" aria-label="מצב הסיווג">'+['all','wait','nocat','review','done','off'].map(chip).join('')+'</div>'+
          '<label class="bud-all-pick"><span>מ־</span><select class="bud-month" id="budAllFrom" aria-label="מחודש">'+mopt(ui.allFrom,'הראשון')+'</select></label>'+
          '<label class="bud-all-pick"><span>עד</span><select class="bud-month" id="budAllTo" aria-label="עד חודש">'+mopt(ui.allTo,'האחרון')+'</select></label>'+
          '<select class="bud-month" id="budAllCat" aria-label="קטגוריה"><option value="">כל הקטגוריות</option>'+pairs(cats().list,ui.allCat)+'<option value="'+esc(NOCAT)+'"'+(ui.allCat===NOCAT?' selected':'')+'>'+esc(NOCAT)+'</option></select>'+
          (n('wait')?'<button type="button" class="invest-btn invest-primary bud-quick-go" data-act="quick">סיווג מהיר · '+n('wait')+'</button>':'')+
          (list.some(r=>!r.ok&&r.cat&&r.share!==0)?'<button type="button" class="invest-btn" data-act="approve">אישור ההצעות שמוצגות</button>':'')+
          '<input class="inv-search" id="budAllSearch" type="search" placeholder="חיפוש בית עסק או קטגוריה" aria-label="חיפוש" value="'+esc(ui.allQ)+'">'+
          (ui.allBy?'<button type="button" class="inv-chip bud-all-by" data-act="all-by-off" aria-pressed="true" title="הסרת הסינון הזה"><bdi>'+esc(ui.allBy.label)+'</bdi> ✕</button>':'')+
          (ui.allFrom||ui.allTo||ui.allCat||ui.allBy||ui.allQ||ui.allStatus!=='all'?'<button type="button" class="invest-btn" data-act="all-reset">ניקוי הסינון</button>':'')+'</div>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-all-total"><thead><tr><th>חיובים</th><th>סה״כ</th><th>חודשים</th><th>ממוצע לחודש</th><th>מחכים</th></tr></thead><tbody><tr>'+
          '<td>'+ltr(list.length)+'</td><td><b>'+ils(total)+'</b></td><td>'+ltr(span)+'</td><td>'+(span?ils(total/span):DASH)+'</td><td>'+(n('wait')?'<button type="button" class="bud-all-n is-wait" data-all-status="wait" title="הצגת מה שמחכה">'+ltr(n('wait'))+'</button>':'0')+'</td></tr></tbody></table></div>'+
        (ui.sel.size?'<div class="bud-bulk"><b>נבחרו '+ui.sel.size+'</b><select data-k="bulk-cat" aria-label="קטגוריה לנבחרים">'+catOpts('','קטגוריה')+'</select><select data-k="bulk-type" aria-label="שוטף או חד״פ לנבחרים">'+opts(B.TYPES,'','שוטף / חד״פ')+'</select>'+tagBulk()+'<button type="button" class="invest-btn" data-act="bulk-half">½ החלק שלי</button><button type="button" class="invest-btn" data-act="bulk-off">לא לכלול</button><button type="button" class="invest-btn" data-act="bulk-clear">ביטול בחירה</button></div>':'')+
        '<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table bud-all"><thead><tr><th><input type="checkbox" id="budAll" aria-label="בחירת כל החיובים שמוצגים"'+(page.length&&page.every(r=>ui.sel.has(r.id))?' checked':'')+'></th><th>תאריך</th><th>בית עסק</th><th>סכום</th><th>שוטף / חד״פ</th><th>מותרות או צורך</th><th>קטגוריה</th><th>תת קטגוריה</th>'+tagHead()+'<th>סיווג</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
          (page.map(line).join('')||'<tr><td colspan="'+(10+dims().length)+'" class="bud-none">'+(ui.allStatus==='wait'?'אין חיובים שמחכים לסיווג או לאישור.':'אין חיובים שמתאימים לסינון.')+'</td></tr>')+'</tbody></table></div>'+
        (list.length>page.length?'<p class="inv-foot">מוצגים '+page.length+' מתוך '+list.length+'. <button type="button" class="invest-btn" data-act="all-more">עוד 300</button></p>':'')+
        '<p class="inv-foot">סיווג של חיוב נלמד לפי בית העסק ומסווג גם את שאר החיובים שלו שעוד לא סווגו, בכל החודשים.</p></div>'+
        '<aside class="bud-side">'+shopCard(scope)+'<section class="bud-card bud-trend"><h3>לאורך החודשים'+(ui.allBy?' <small><bdi>'+esc(ui.allBy.label)+'</bdi></small>':ui.allCat?' <small>'+esc(ui.allCat===NOCAT?NOCAT:catName(ui.allCat))+'</small>':'')+'</h3>'+
          monthBars(per.slice().reverse().map(([k,t,v])=>[k,v,t]),k=>'data-all-status="'+ui.allStatus+'" data-all-month="'+k+'"',k=>inRange(k)&&!!(ui.allFrom||ui.allTo),'לחיצה מציגה את החיובים של החודש')+'</section>'+
          '<section class="bud-card"><h3>לפי חודש'+(ui.allCat?' <small>'+esc(ui.allCat===NOCAT?NOCAT:catName(ui.allCat))+'</small>':'')+'</h3><div class="inv-table-wrap"><table class="inv-table bud-all-months"><thead><tr><th>חודש</th><th>חיובים</th><th>סה״כ</th><th>בלי קטגוריה</th><th>לאישור</th></tr></thead><tbody>'+
          per.map(([k,t,v,a,b])=>'<tr'+(inRange(k)&&(ui.allFrom||ui.allTo)?' class="is-now"':'')+'><td><b>'+esc(B.monthName(k))+'</b></td>'+cell(k,t,'all')+'<td>'+(t?ils(v):DASH)+'</td>'+cell(k,a,'nocat')+cell(k,b,'review')+'</tr>').join('')+'</tbody></table></div>'+
          (one||ui.allFrom||ui.allTo?'<button type="button" class="bud-goal-set" data-all-status="'+ui.allStatus+'" data-all-month="">כל החודשים</button>':'')+'</section></aside></div>';
    }
    const plural=(n,one,many)=>n===1?one:n+' '+many;
    // v141: a shop's name opens every charge of that shop, in every month (the card of the bar stays).
    const shopBtn=r=>'<button type="button" class="bud-shop-go" data-charges="'+esc(JSON.stringify({shop:r.name}))+'" title="כל החיובים של בית העסק"><b><bdi>'+esc(r.name)+'</bdi></b></button>';
    // v141: a total per month as bars, oldest on the left like every chart of the site. list: [[month, cents, charges]].
    // attr(k) makes the bar's click, now(k) marks it. The dashed line is the average of the months shown.
    function monthBars(list,attr,now,hint){
      if(!list.length)return '';
      const vals=list.map(x=>Math.max(0,x[1])),max=Math.max(1,...vals),avg=vals.reduce((a,b)=>a+b,0)/vals.length,peak=list[vals.indexOf(Math.max(...vals))];
      const h=v=>(v>0?Math.max(1.5,v/max*100):0).toFixed(1)+'%';
      return '<div class="bud-mbars" dir="ltr" role="group" aria-label="סכום לכל חודש">'+list.map(([k,v,n],i)=>'<button type="button" class="bud-mbar inv-tip-target'+(now(k)?' is-now':'')+'" '+attr(k)+' aria-label="'+esc(B.monthName(k))+': '+NF0.format(v/100)+' ₪"'+
          ChartTip.attr(ChartTip.card(esc(B.monthName(k)),[['סה״כ',ils2(v)],['חיובים',ltr(n)],['מול הממוצע',ils(v-avg)]],hint))+'><i data-tip-mark style="--h:'+h(vals[i])+'"></i><span>'+k.slice(5)+'/'+k.slice(2,4)+'</span></button>').join('')+
        '<b class="bud-mavg" style="--a:'+(avg/max).toFixed(3)+'" aria-hidden="true"></b></div>'+
        '<p class="inv-foot bud-mbars-foot"><span>ממוצע לחודש '+ils(avg)+'</span><span>הכי הרבה: '+esc(B.monthName(peak[0]))+' '+ils(peak[1])+'</span></p>';
    }
    // v141: the chosen category of the month, month by month (the card of the bar), with its charges and its analysis.
    function catTrend(k){
      const ms=monthsShown(),keys=Object.keys(ms).sort();
      if(!keys.length)return '';
      const list=keys.map(m=>{let v=0,n=0;for(const r of ms[m].rows)if((r.cat||NOCAT)===k&&r.share!==0){v+=B.mine(r);n++;}return [m,v,n];});
      return '<div class="bud-cat-trend">'+monthBars(list,m=>'data-cat-month="'+m+'"',m=>m===ui.month,'לחיצה פותחת את החודש עם הקטגוריה')+
        '<span class="bud-go">'+toCharges({cat:k,from:keys[0],to:keys[keys.length-1]},'כל החיובים בקטגוריה','כל החיובים בקטגוריה, בכל החודשים')+
        '<button type="button" class="bud-all-n" data-go="ins" data-cat="'+esc(k===NOCAT?'__none':k)+'">ניתוח</button></span></div>';
    }
    // v141: when the charges are of one shop: what it took, how often, since when, and under which categories.
    function shopCard(scope){
      if(ui.allBy?.kind!=='shop')return '';
      const rs=scope.filter(r=>r.share!==0);if(!rs.length)return '';
      const total=rs.reduce((a,r)=>a+B.mine(r),0),dates=rs.map(r=>r.date).filter(Boolean).sort(),ms=new Set(dates.map(d=>d.slice(0,7)));
      const by={};for(const r of rs){const c=r.cat||NOCAT;by[c]=(by[c]||0)+B.mine(r);}
      return '<section class="bud-card bud-shop-card"><h3><bdi>'+esc(rs[0].name)+'</bdi></h3><dl>'+
        '<dt>סה״כ</dt><dd><b>'+ils(total)+'</b></dd><dt>חיובים</dt><dd>'+ltr(rs.length)+'</dd><dt>ממוצע לחיוב</dt><dd>'+ils(total/rs.length)+'</dd>'+
        '<dt>חודשים עם חיוב</dt><dd>'+ltr(ms.size)+'</dd>'+(dates.length?'<dt>ראשון</dt><dd>'+dm(dates[0])+'</dd><dt>אחרון</dt><dd>'+dm(dates[dates.length-1])+'</dd>':'')+
        '<dt>קטגוריה</dt><dd>'+Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([c])=>esc(catName(c))).join(', ')+'</dd></dl></section>';
    }
    // v141: what was imported, month by month and card by card, and what is still missing (BudgetEngine.coverage).
    function have(){
      const cov=B.coverage(bg,todayIso());
      if(!cov.months.length)return '<section class="bud-have" id="budHave" tabindex="-1"><h3>מה כבר נטען</h3><p class="inv-muted">עוד לא נטען אף קובץ.</p></section>';
      const part=cov.cards.flatMap(c=>cov.months.filter(k=>c.cells[k].state==='partial').map(k=>({card:c.card,month:k})));
      const say=l=>l.map(x=>esc(B.monthName(x.month))+(cov.cards.length>1?' ('+esc(cardText(x.card))+')':'')).join(', ');
      const day=d=>d.split('-').reverse().join('/');
      const cell=x=>x.state==='final'?'<td class="is-ok" title="'+x.n+' חיובים'+(x.chargeDate?', חיוב '+day(x.chargeDate):'')+'">✓ '+ils(x.total)+'</td>'
        :x.state==='partial'?'<td class="is-part" title="'+(x.asOf?'נכון ל־'+day(x.asOf)+'. ':'')+'כדאי לטעון שוב כשהחיוב סופי">חלקי · '+ils(x.total)+'</td>'
        :x.state==='missing'?'<td class="is-miss">חסר</td>':'<td class="inv-muted">—</td>';
      return '<section class="bud-have" id="budHave" tabindex="-1"><h3>מה כבר נטען</h3>'+
        '<p class="'+(cov.missing.length?'inv-neg':'inv-muted')+'">'+(cov.missing.length?'חסרים '+plural(cov.missing.length,'קובץ אחד','קבצים')+': '+say(cov.missing)+'.':'אין חודש חסר מ־'+esc(B.monthName(cov.months[0]))+' עד '+esc(B.monthName(cov.months[cov.months.length-1]))+'.')+
          (part.length?' לא סופי: '+say(part)+'.':'')+'</p>'+
        '<div class="inv-table-wrap"><table class="inv-table bud-have-t"><thead><tr><th>חודש הקניות</th>'+cov.cards.map(c=>'<th>'+cardTag(c.card)+'</th>').join('')+'</tr></thead><tbody>'+
        cov.months.slice().reverse().map(k=>'<tr><td><b>'+esc(B.monthName(k))+'</b></td>'+cov.cards.map(c=>cell(c.cells[k])).join('')+'</tr>').join('')+'</tbody></table></div>'+
        '<p class="inv-foot">החודש הוא חודש הקניות: החיוב של 10/11 הוא אוקטובר. מהחודש שעבר, חודש שאין לו קובץ מסומן חסר.</p></section>';
    }
    // v096: a number that has charges behind it opens them in "כל החיובים".
    const toCharges=(o,inner,title)=>'<button type="button" class="bud-cell" data-charges="'+esc(JSON.stringify(o))+'" title="'+(title||'החיובים')+'">'+inner+'</button>';
    const catIdOf=n=>n==='ללא'||!n?NOCAT:n;
    function used(u){const a=[];if(u?.rows)a.push(plural(u.rows,'חיוב אחד','חיובים'));if(u?.shops)a.push(plural(u.shops,'סיווג אחד שנלמד','סיווגים שנלמדו'));return a.join(' ו־');}
    const CROSS='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    const arrow=d=>'<svg viewBox="0 0 16 16" aria-hidden="true"><path d="'+(d<0?'M3.5 10L8 5.5l4.5 4.5':'M3.5 6L8 10.5 12.5 6')+'"/></svg>';
    function listCats(){
      const U=B.usage(bg),last=bg.tree.length-1,st=bankStats(),per=st.span===12?'ב־12 חודשים':'ב־'+st.span+' חודשים';
      return '<form class="bud-add" data-form="cat"><input id="budNewCat" maxlength="40" placeholder="שם קטגוריה חדשה" aria-label="שם קטגוריה חדשה" autocomplete="off"><button type="submit" class="invest-btn invest-primary">הוספת קטגוריה</button></form>'+
        '<div class="bud-kats">'+bg.tree.map((c,i)=>{
          const u=U[c.id],id=esc(c.id),n=esc(c.name),asks=ui.del&&ui.del.cat===c.id&&(!ui.del.sub||c.subs.some(s=>s.id===ui.del.sub));
          const btn=(act,title,icon,off)=>'<button type="button" data-act="'+act+'" data-focus="'+act+id+'" title="'+title+'" aria-label="'+title+': '+n+'"'+(off?' disabled':'')+'>'+icon+'</button>';
          // v094: on a phone a category opens for editing with "עריכה"; its numbers and links are always shown.
          return '<article class="bud-kat'+(ui.katOpen.has(c.id)||asks?' is-open':'')+'" data-kat="'+id+'"><button type="button" class="bud-kat-open" data-act="kat-open" data-focus="open'+id+'" aria-expanded="'+(ui.katOpen.has(c.id)||!!asks)+'">עריכה</button><div class="bud-kat-head"><input class="bud-name" data-k="cat-name" data-focus="name'+id+'" maxlength="40" value="'+n+'" aria-label="שם הקטגוריה" autocomplete="off">'+
            '<label class="bud-kat-need">ברירת מחדל <select data-k="cat-need" data-focus="need'+id+'" aria-label="צורך או מותרות: '+n+'">'+opts(B.NEEDS,c.need,null)+'</select></label>'+
            '<label class="bud-check" title="כמו טיול או קיזוז: הסיווג נשמר לחיוב הזה בלבד ולא נלמד לפי בית העסק"><input type="checkbox" data-k="cat-once" data-focus="once'+id+'"'+(c.once?' checked':'')+'> לחיוב בודד</label>'+
            '<label class="bud-kat-target" title="כמה מתכננים להוציא בקטגוריה הזו בחודש, בכל הכרטיסים יחד. ריק = בלי יעד">יעד לחודש <input type="number" min="0" step="1" inputmode="numeric" data-k="cat-target" data-focus="target'+id+'" value="'+(bg.targets[c.id]?bg.targets[c.id]/100:'')+'" placeholder="—" aria-label="יעד חודשי בשקלים: '+n+'"> ₪</label>'+
            '<small class="bud-kat-used">'+(used(u)||'לא בשימוש')+'</small>'+
            '<span class="bud-tools">'+btn('cat-up','הזזה למעלה',arrow(-1),i===0)+btn('cat-down','הזזה למטה',arrow(1),i===last)+btn('cat-del','מחיקה',CROSS,last===0)+'</span></div>'+
            (()=>{const x=st.cat[c.id];return '<div class="bud-kat-stat"><span><b>'+(x?ils(x.t):DASH)+'</b> '+per+'</span><span>'+(x?ltr(x.n):0)+' חיובים</span><span>'+(x?ils(x.t/Math.max(1,st.span)):DASH)+' לחודש</span>'+(x?goLinks('data-cat="'+id+'"',true):'')+'</div>';})()+
            '<div class="bud-kat-subs">'+c.subs.map(s=>'<span class="bud-subchip"'+(st.sub[c.id+'|'+s.id]?' title="'+esc(NF0.format(st.sub[c.id+'|'+s.id].t/100))+' ₪ · '+st.sub[c.id+'|'+s.id].n+' חיובים '+per+'"':'')+'><input data-k="sub-name" data-sub="'+esc(s.id)+'" data-focus="sub'+id+'|'+esc(s.id)+'" maxlength="40" size="'+Math.max(4,Math.min(24,s.name.length))+'" value="'+esc(s.name)+'" aria-label="תת קטגוריה של '+n+'" autocomplete="off"><button type="button" data-act="sub-del" data-sub="'+esc(s.id)+'" aria-label="מחיקת '+esc(s.name)+'" title="מחיקה">'+CROSS+'</button></span>').join('')+
            '<form class="bud-subadd" data-form="sub"><input data-focus="newsub'+id+'" maxlength="40" size="14" placeholder="+ תת קטגוריה" aria-label="תת קטגוריה חדשה ב'+n+'" autocomplete="off"></form></div>'+
            (asks?askDelete(c,u):'')+'</article>';}).join('')+'</div>'+
        '<p class="inv-foot">שינוי שם חל על כל החודשים. "ברירת מחדל" היא מה שייבחר לחיובים חדשים, ומשנה גם חיובים קיימים שהיו לפי ברירת המחדל הקודמת.</p>';
    }
    // Asked only when something uses it: where its charges go.
    function askDelete(c,u){
      const s=ui.del.sub?c.subs.find(x=>x.id===ui.del.sub):null,n=s?plural(u?.subs[s.id]||0,'סיווג אחד','חיובים וסיווגים'):used(u);
      const list=s?c.subs.filter(x=>x.id!==s.id):bg.tree.filter(x=>x.id!==c.id);
      return '<div class="bud-bulk" role="group" aria-label="מחיקה"><span><b>'+esc((s||c).name)+'</b>: '+n+'. להעביר אל</span><select id="budDelTo" aria-label="לאן להעביר"><option value="?">בחירה</option>'+pairs(list,null)+'<option value="">'+(s?'בלי תת קטגוריה':'ללא קטגוריה, לסיווג מחדש')+'</option></select><button type="button" class="invest-btn" data-act="del-go">מחיקה</button><button type="button" class="invest-btn" data-act="del-no">ביטול</button></div>';
    }
    // v080: classifications the user makes: a name and its values (who paid, a project, work or home...).
    function listDims(){
      const U=B.dimUsage(bg),L=dims(),st=bankStats();
      return '<form class="bud-add" data-form="dim"><input id="budNewDim" maxlength="40" placeholder="שם סיווג חדש, למשל: מי שילם, פרויקט, עבודה או בית" aria-label="שם סיווג חדש" autocomplete="off"><button type="submit" class="invest-btn invest-primary">הוספת סיווג</button></form>'+
        (L.length?'<div class="bud-kats">'+L.map(d=>{
          const u=U[d.id],id=esc(d.id),n=esc(d.name);
          return '<article class="bud-kat bud-dim" data-dim="'+id+'"><div class="bud-kat-head"><input class="bud-name" data-k="dim-name" data-focus="dname'+id+'" maxlength="40" value="'+n+'" aria-label="שם הסיווג" autocomplete="off">'+
            '<label class="bud-check" title="ערך שניתן לחיוב יינתן גם לשאר החיובים של אותו בית עסק שעוד אין להם ערך, וגם לחיובים שלו בקבצים הבאים"><input type="checkbox" data-k="dim-shop" data-focus="dshop'+id+'"'+(d.shop?' checked':'')+'> לפי בית העסק</label>'+
            '<small class="bud-kat-used">'+(u?plural(u.rows,'חיוב אחד','חיובים'):'לא בשימוש')+'</small>'+
            '<span class="bud-tools"><button type="button" data-act="dim-del" data-focus="ddel'+id+'" title="מחיקה" aria-label="מחיקה: '+n+'">'+CROSS+'</button></span></div>'+
            '<div class="bud-kat-subs">'+d.values.map(v=>'<span class="bud-subchip" title="'+plural(u?.values[v.id]||0,'חיוב אחד','חיובים')+'"><input data-k="val-name" data-val="'+esc(v.id)+'" data-focus="dval'+id+'|'+esc(v.id)+'" maxlength="40" size="'+Math.max(4,Math.min(24,v.name.length))+'" value="'+esc(v.name)+'" aria-label="ערך של '+n+'" autocomplete="off"><button type="button" data-act="val-del" data-val="'+esc(v.id)+'" aria-label="מחיקת '+esc(v.name)+'" title="מחיקה">'+CROSS+'</button></span>').join('')+
            '<form class="bud-subadd" data-form="dimval"><input data-focus="dnew'+id+'" maxlength="40" size="14" placeholder="+ ערך" aria-label="ערך חדש ב'+n+'" autocomplete="off"></form></div>'+
            (d.values.length?'<div class="inv-table-wrap"><table class="inv-table bud-bank"><thead><tr><th>ערך</th>'+bankHead(st)+'<th><span class="inv-sr">קישורים</span></th></tr></thead><tbody>'+
              d.values.map(v=>{const k=d.id+'|'+v.id,x=st.tag[k];return '<tr><td><b>'+esc(v.name)+'</b></td>'+bankCells(x,st)+'<td>'+(x?goLinks('data-tag="'+esc(k)+'"',true):'')+'</td></tr>';}).join('')+'</tbody></table></div>':'')+
            '</article>';}).join('')+'</div>'
        :'<p class="inv-none">כאן מוסיפים סיווג משלך, מעבר לקטגוריה, לצורך ולמותרות ולשוטף ולחד״פ. לכל סיווג יש ערכים, למשל "מי שילם": אני, בן או בת הזוג, משותף.</p>')+
        '<p class="inv-foot">כל סיווג מקבל עמודה בטבלת החודש וב"כל החיובים", בחירה בפס של החיובים המסומנים, סינון וחלוקה ב"מסקנות" ועמודה בייצוא לאקסל.</p>';
    }
    function labelCells(v,key){
      const subs=cats().get(v.cat)?.subs||[],sel=(k,label,inner)=>'<select data-k="'+k+'" data-focus="'+k+esc(key)+'" aria-label="'+label+': '+esc(key)+'">'+inner+'</select>';
      return '<td>'+sel('l-cat','קטגוריה',catOpts(v.cat,null))+'</td><td>'+(subs.length?sel('l-sub','תת קטגוריה',subOpts(v.cat,v.sub)):DASH)+'</td><td>'+sel('l-type','שוטף או חד״פ',opts(B.TYPES,v.type,null))+'</td><td>'+sel('l-need','מותרות או צורך',opts(B.NEEDS,v.need,null))+'</td>';
    }
    const LAB_HEAD='<th>קטגוריה</th><th>תת קטגוריה</th><th>שוטף / חד״פ</th><th>צורך</th>';
    function listShops(){
      const h=bg.history,L=B.learnedOf(bg).shops,s=ui.labQ.trim().toUpperCase(),all=Object.entries(L).sort((a,b)=>a[0]<b[0]?-1:1);
      if(!all.length)return '<p class="inv-none">עדיין לא נלמד דבר. סיווג של חיוב נזכר כאן לפי בית העסק, ואפשר גם להעלות את האקסל "פיננסים". בינתיים פועלים כללים כלליים: רשתות מזון, ביטוח, סלולר, מינויים נפוצים, דלק, מסעדות, וחיוב בחו״ל כטיול.</p>';
      const list=all.filter(([k,v])=>!s||(k+' '+catName(v.cat)+' '+subName(v.cat,v.sub)).toUpperCase().includes(s)),st=bankStats();
      return '<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table"><thead><tr><th>בית עסק</th>'+LAB_HEAD+bankHead(st)+'<th>מקור</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
        (list.map(([k,v])=>'<tr data-shop="'+esc(k)+'"><td class="bud-shop"><b><bdi>'+esc(k)+'</bdi></b>'+(st.shop[k]?goLinks('data-shop="'+esc(k)+'"',false):'')+'</td>'+labelCells(v,k)+bankCells(st.shop[k],st)+'<td>'+(Object.prototype.hasOwnProperty.call(bg.shops,k)?'שלי':v.firm?'מהאקסל':'גיליון ישן, יוצע לאישור')+'</td><td class="inv-row-tools"><button type="button" data-forget="'+esc(k)+'">מחיקה</button></td></tr>').join('')||'<tr><td colspan="7" class="bud-none">אין בית עסק כזה</td></tr>')+'</tbody></table></div>'+
        '<p class="inv-foot">שינוי כאן מעדכן גם את החיובים שסווגו לפיו.'+(h?' מהאקסל נקראו '+h.rows+' חיובים מסווגים ב־'+h.sheets+' גיליונות.':'')+'</p>';
    }
    function listWords(){
      const list=Object.entries(bg.words).sort((a,b)=>a[0]<b[0]?-1:1),st=bankStats();
      return '<form class="bud-add" data-form="word"><input id="budNewWord" maxlength="60" placeholder="מילה בשם בית העסק" aria-label="מילה בשם בית העסק" autocomplete="off"><select id="budNewWordCat" aria-label="קטגוריה למילה">'+catOpts('','קטגוריה')+'</select><button type="submit" class="invest-btn invest-primary">הוספת מילה</button></form>'+
        (list.length?'<div class="inv-table-wrap bud-wrap"><table class="inv-table bud-table"><thead><tr><th>מילה</th>'+LAB_HEAD+'<th>חיובים בכל החודשים</th><th>סה״כ '+(st.span===12?'ב־12 חודשים':'ב־'+st.span+' חודשים')+'</th><th><span class="inv-sr">פעולות</span></th></tr></thead><tbody>'+
        list.map(([k,v])=>'<tr data-word="'+esc(k)+'"><td class="bud-shop"><b><bdi>'+esc(k)+'</bdi></b>'+(st.word[k]?goLinks('data-word="'+esc(k)+'"',false):'')+'</td>'+labelCells(v,k)+'<td>'+B.wordHits(bg,k)+'</td><td>'+(st.word[k]?ils(st.word[k].t):DASH)+'</td><td class="inv-row-tools"><button type="button" data-act="word-del">מחיקה</button></td></tr>').join('')+'</tbody></table></div>'
        :'<p class="inv-none">כל בית עסק שהמילה מופיעה בשמו יקבל את הקטגוריה, גם אם לא ראית אותו קודם.</p>')+
        '<p class="inv-foot">סיווג של בית עסק מסוים וסיווג מהאקסל קודמים למילה. מילה קודמת לכללים הכלליים של האתר, וכך אפשר לשנות אותם.</p>';
    }

    // ---------- edits ----------
    const mapRows=f=>({...bg,months:{...bg.months,[ui.month]:{...bg.months[ui.month],rows:rows().map(f)}}});
    // v079: the rows with these ids, in whatever month they are (the list of all the charges acts on several months).
    const mapIds=(ids,f)=>{const m={};for(const [k,x] of Object.entries(bg.months))m[k]=x.rows.some(r=>ids.has(r.id))?{...x,rows:x.rows.map(r=>ids.has(r.id)?f(r):r)}:x;return {...bg,months:m};};
    function edit(id,patch){
      const before=bg,r=B.setLabel(bg,id,patch);if(!r.row)return;
      commit(r.state);
      if(!r.row.cat)return;
      if(!r.spread)toast('נשמר לחיוב הזה בלבד');
      else toast('נשמר ל"'+r.row.name+'"'+(r.changed?', עודכנו עוד '+r.changed+' חיובים':'')+'. כך יסווג גם בקבצים הבאים.','רק לחיוב הזה',()=>commit(B.setLabel(before,id,patch,true).state));
    }
    function tagEdit(id,dim,val){
      const before=bg,r=B.setTag(bg,[id],dim,val);if(r.error)return void toast(r.error);
      commit(r.state);
      if(r.spread&&val)toast('נשמר לבית העסק'+(r.changed?', עודכנו עוד '+plural(r.changed,'חיוב אחד','חיובים'):'')+'. כך יסווג גם בקבצים הבאים.','רק לחיוב הזה',()=>commit(B.setTag(before,[id],dim,val,true).state));
    }
    function rowAct(id,act){
      const r=allRows().find(x=>x.id===id);if(!r)return;const one=new Set([id]);
      if(act==='ok'){if(!r.cat){toast('צריך לבחור קטגוריה קודם');return;}commit(mapIds(one,x=>({...x,ok:true})));}
      else{const v=act==='half'?.5:0;commit(mapIds(one,x=>({...x,share:x.share===v?1:v})));}
    }
    function bulk(patch,text){
      const ids=new Set(ui.sel);ui.sel.clear();
      commit(mapIds(ids,x=>{const n={...x,...patch};if('cat' in patch){const c=cats().get(n.cat);n.need=c.need;n.sub=cats().sub(c,n.sub)?.id||'';}if('cat' in patch||'type' in patch){n.how='mine';n.ok=!!n.cat;}return n;}),text+' ל־'+ids.size+' חיובים',true);
    }
    // ---------- v092: quick classification ----------
    // The charges that wait, one at a time: large buttons for the categories (the most used first, 1–9 on the keyboard),
    // Enter approves a suggestion, ← skips, → goes back, Esc closes. A choice is learned for the shop as in the table, so
    // other charges of that shop that still waited are classified too and are passed over.
    const quick={ids:[],at:0,sub:null,done:0,spread:0};
    const waits=r=>!!r&&r.share!==0&&!r.ok;
    const rowOf=id=>{for(const m of Object.values(bg.months)){const r=m.rows.find(x=>x.id===id);if(r)return r;}return null;};
    function catOrder(){
      const n={};for(const m of Object.values(bg.months))for(const r of m.rows)if(r.cat)n[r.cat]=(n[r.cat]||0)+1;
      return cats().list.slice().sort((a,b)=>(n[b.id]||0)-(n[a.id]||0));
    }
    function openQuick(list){
      quick.ids=list.filter(waits).map(r=>r.id);Object.assign(quick,{at:0,sub:null,done:0,spread:0});
      if(!quick.ids.length)return void toast('אין חיובים שמחכים לסיווג');
      opener=document.activeElement;q('budQuickOverlay').hidden=false;document.body.classList.add('schedule-open');drawQuick();
    }
    function closeQuick(){
      q('budQuickOverlay').hidden=true;document.body.classList.remove('schedule-open');render();
      if(quick.done)toast('סווגו '+plural(quick.done,'חיוב אחד','חיובים')+(quick.spread?'. עודכנו גם '+quick.spread+' חיובים של אותם בתי עסק':''));
      if(opener?.isConnected)opener.focus();
    }
    // Forward: the next charge that still waits. Back: the one before, as it is now.
    function moveQuick(step){
      quick.sub=null;
      if(step<0){quick.at=Math.max(0,quick.at-1);return drawQuick();}
      do quick.at++;while(quick.at<quick.ids.length&&!waits(rowOf(quick.ids[quick.at])));
      drawQuick();
    }
    function quickSet(patch){
      const id=quick.ids[quick.at],r=B.setLabel(bg,id,patch);if(!r.row)return;
      const was=rowOf(id);commit(r.state);
      if('cat' in patch){if(waits(was))quick.done++;quick.spread+=r.changed||0;}
    }
    function drawQuick(){
      const box=q('budQuickBody'),total=quick.ids.length,left=quick.ids.slice(quick.at).filter(id=>waits(rowOf(id))).length;
      q('budQuickMeta').textContent=quick.at<total?(quick.at+1)+' מתוך '+total+' · נשארו '+left:'';
      if(quick.at>=total){
        box.innerHTML='<div class="bq-done"><strong>'+(quick.done?'סווגו '+plural(quick.done,'חיוב אחד','חיובים'):'אין עוד חיובים שמחכים')+'</strong>'+(quick.spread?'<p>עודכנו גם '+quick.spread+' חיובים אחרים של אותם בתי עסק.</p>':'')+
          '<button type="button" class="tool-primary" data-quick="close">סיום</button></div>';
        box.querySelector('[data-quick="close"]').focus();return;
      }
      const r=rowOf(quick.ids[quick.at]);if(!r){quick.at++;return drawQuick();}
      const d=detail(r),c=r.cat?cats().get(r.cat):null,monthKey=Object.keys(bg.months).find(k=>bg.months[k].rows.includes(r))||'';
      const head='<div class="bq-card'+(waits(r)?'':' is-done')+'"><div class="bq-top"><b class="bq-name"><bdi>'+esc(r.name)+'</bdi></b><span class="bq-amt">'+ils2(r.share===0?r.cents:B.mine(r))+'</span></div>'+
        '<div class="bq-meta">'+dm(r.date)+' · '+esc(B.monthName(monthKey))+(manyCards()?' · '+cardTag(r.card):'')+(d?' · '+d:'')+'</div>'+
        (waits(r)?'':'<div class="bq-state">'+(r.share===0?'לא נכלל':'מסווג: <b>'+esc(catName(r.cat))+(r.sub?' / '+esc(subName(r.cat,r.sub)):'')+'</b>')+'</div>')+'</div>';
      let pick='';
      if(quick.sub&&c&&c.subs.length){
        pick='<h3 class="bq-h">תת קטגוריה ב'+esc(c.name)+'</h3><div class="bq-grid">'+c.subs.map((x,i)=>'<button type="button" class="bq-cat'+(r.sub===x.id?' is-on':'')+'" data-quick-sub="'+esc(x.id)+'">'+(i<9?'<i>'+(i+1)+'</i>':'')+esc(x.name)+'</button>').join('')+
          '<button type="button" class="bq-cat bq-plain" data-quick="next">בלי תת קטגוריה</button></div>';
      }else{
        pick=(waits(r)&&r.cat?'<div class="bq-suggest"><span>הצעה: <b>'+esc(catName(r.cat))+(r.sub?' / '+esc(subName(r.cat,r.sub)):'')+'</b></span><button type="button" class="tool-primary" data-quick="ok">אישור <kbd>Enter</kbd></button></div><h3 class="bq-h">או קטגוריה אחרת</h3>':'<h3 class="bq-h">קטגוריה</h3>')+
          '<div class="bq-grid">'+catOrder().map((x,i)=>'<button type="button" class="bq-cat'+(r.cat===x.id&&!waits(r)?' is-on':'')+'" data-quick-cat="'+esc(x.id)+'">'+(i<9?'<i>'+(i+1)+'</i>':'')+esc(x.name)+'</button>').join('')+'</div>';
      }
      box.innerHTML=head+pick+'<div class="bq-foot"><button type="button" class="invest-btn" data-quick="back"'+(quick.at?'':' disabled')+'>הקודם</button>'+
        '<button type="button" class="invest-btn" data-quick="half" aria-pressed="'+(r.share===.5)+'">½ החלק שלי</button>'+
        '<button type="button" class="invest-btn" data-quick="off" aria-pressed="'+(r.share===0)+'">לא לכלול</button>'+
        '<button type="button" class="invest-btn" data-quick="next">דלג <kbd>←</kbd></button></div>';
      (box.querySelector('[data-quick="ok"]')||box.querySelector('.bq-cat'))?.focus({preventScroll:true});
    }
    {
      const over=q('budQuickOverlay');
      over.addEventListener('pointerdown',e=>{if(e.target===over)closeQuick();});
      over.addEventListener('click',e=>{
        const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,id=quick.ids[quick.at];
        if(d.quick==='close')closeQuick();
        else if(d.quick==='next')moveQuick(1);
        else if(d.quick==='back')moveQuick(-1);
        else if(d.quick==='ok'){const r=rowOf(id);if(r&&r.cat){commit(mapIds(new Set([id]),x=>({...x,ok:true})));quick.done++;}moveQuick(1);}
        else if(d.quick==='half'){commit(mapIds(new Set([id]),x=>({...x,share:x.share===.5?1:.5})));drawQuick();}
        else if(d.quick==='off'){const was=waits(rowOf(id));commit(mapIds(new Set([id]),x=>({...x,share:x.share===0?1:0})));if(was&&!waits(rowOf(id)))moveQuick(1);else drawQuick();}
        else if(d.quickCat!==undefined){quickSet({cat:d.quickCat});const c=cats().get(d.quickCat);if(c&&c.subs.length){quick.sub=d.quickCat;drawQuick();}else moveQuick(1);}
        else if(d.quickSub!==undefined){quickSet({sub:d.quickSub});moveQuick(1);}
      });
      over.addEventListener('keydown',e=>{
        if(e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
        const k=e.key;
        if(/^[1-9]$/.test(k)){const b=over.querySelectorAll('[data-quick-cat],[data-quick-sub]')[+k-1];if(b){e.preventDefault();b.click();}}
        else if(k==='Enter'&&!e.target.closest('button')){const b=over.querySelector('[data-quick="ok"]');if(b){e.preventDefault();b.click();}}
        else if(k==='ArrowLeft'){e.preventDefault();moveQuick(1);}
        else if(k==='ArrowRight'){e.preventDefault();moveQuick(-1);}
      });
    }
    function openLabels(lab){ui.lab=lab;ui.del=null;window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'labels'}}));}
    // Every edit of the lists: an error is said, anything else is saved and can be undone.
    function change(r,text){
      if(r.error){toast(r.error);return false;}
      ui.del=null;q('budToast').hidden=true;
      commit(r.state,text?text+(r.changed?', '+plural(r.changed,'עודכן חיוב אחד','חיובים עודכנו'):''):'',!!text);return true;
    }
    // A name typed in place: saved without redrawing, so the click that ended the typing still lands.
    function rename(t,r){
      if(r.error){t.value=t.defaultValue;toast(r.error);return;}
      const before=bg;bg=r.state;persist();t.value=t.defaultValue=B.clean(t.value);
      toast('השם עודכן','ביטול',()=>{bg=before;persist();render();});
    }
    const katOf=el=>el.closest('[data-kat]')?.dataset.kat,dimOf=el=>el.closest('[data-dim]')?.dataset.dim;
    function act(name,el){
      if(name==='cat-up'||name==='cat-down')return void change(B.moveCat(bg,katOf(el),name==='cat-up'?-1:1));
      if(name==='cat-del'||name==='sub-del'){
        const cat=katOf(el),sub=el.dataset.sub||'',u=B.usage(bg)[cat];
        if(sub?u?.subs[sub]:u){ui.del={cat,sub};render();q('budDelTo').focus();}
        else{const n=sub?subName(cat,sub):catName(cat);change(sub?B.removeSub(bg,cat,sub,''):B.removeCat(bg,cat,''),'"'+n+'" נמחקה');}
        return;
      }
      if(name==='del-no'){ui.del=null;render();return;}
      if(name==='del-go'){
        const to=q('budDelTo').value,{cat,sub}=ui.del;if(to==='?'){toast('צריך לבחור לאן להעביר');q('budDelTo').focus();return;}
        const n=sub?subName(cat,sub):catName(cat);change(sub?B.removeSub(bg,cat,sub,to):B.removeCat(bg,cat,to),'"'+n+'" נמחקה');return;
      }
      if(name==='dim-del'){const d=dims().find(x=>x.id===dimOf(el));if(d)change(B.removeDim(bg,d.id),'"'+d.name+'" נמחק');return;}
      if(name==='val-del'){const d=dims().find(x=>x.id===dimOf(el)),v=d?.values.find(x=>x.id===el.dataset.val);if(v)change(B.removeDimValue(bg,d.id,v.id,''),'"'+v.name+'" נמחק');return;}
      if(name==='word-del'){const w=el.closest('[data-word]').dataset.word;change(B.dropWord(bg,w),'המילה "'+w+'" נמחקה');return;}
      if(name==='dense'){ui.dense=!ui.dense;saveUi();render();return;}
      if(name==='file-other')pickFolder();
      else if(name==='file-stop'){file.stop().then(()=>toast('השמירה לקובץ הופסקה. הקובץ נשאר בתיקייה.'));}
      else if(name==='import')openImport();
      else if(name==='have')openImport('have');
      else if(['ok','half','off'].includes(name))rowAct(el.closest('tr[data-id]').dataset.id,name);
      else if(name==='approve'){const ids=new Set((ui.view==='charges'?allShown():shown()).filter(r=>!r.ok&&r.cat&&r.share!==0).map(r=>r.id));commit(mapIds(ids,x=>({...x,ok:true})),'אושרו '+ids.size+' הצעות',true);}
      else if(name==='all-more'){ui.allLimit+=300;render();}
      else if(name==='kat-open'){const k=el.closest('[data-kat]')?.dataset.kat;if(k!==undefined){ui.katOpen.has(k)?ui.katOpen.delete(k):ui.katOpen.add(k);render();}}
      else if(name==='quick')openQuick(ui.view==='charges'?inScope().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0):vis());
      else if(name==='all-reset'){Object.assign(ui,{allStatus:'all',allFrom:'',allTo:'',allCat:'',allBy:null,allQ:'',allLimit:300});ui.sel.clear();render();}
      else if(name==='all-by-off'){ui.allBy=null;ui.allLimit=300;ui.sel.clear();render();}
      else if(name==='bulk-half')bulk({share:.5},'נרשם חצי');
      else if(name==='bulk-off')bulk({share:0},'לא ייכלל');
      else if(name==='bulk-clear'){ui.sel.clear();render();}
      else if(name==='export-xlsx')exportXlsx();
      else if(name==='undo')undo();
      else if(name==='backup')backup();
      else if(name==='targets')openLabels('cats');
      else if(name==='restore')q('budRestoreFile').click();
      else if(name==='del-month'){if(!ui.month)return toast('אין חודש למחיקה');const m={...bg.months},n=B.monthName(ui.month);delete m[ui.month];ui.sel.clear();commit({...bg,months:m},n+' נמחק',true);}
      else if(name==='damaged-download')store.copies().length||store.isBlocked()?damaged():null;
      else if(name==='damaged-seen'){const c=store.copies();try{localStorage.setItem(KEY+'.damaged-seen',c[c.length-1]);}catch(_){}render();}
    }
    function damaged(){
      const c=store.copies(),text=store.isBlocked()?store.raw():store.read(c[c.length-1]);
      InvestAPI.download('anav-budget-damaged-'+todayIso()+'.txt',new Blob([text||''],{type:'text/plain'}));
      if(store.isBlocked()){store.unblock();render();}
    }
    function closeMenu(){q('budMenu').hidden=true;q('budMenuBtn').setAttribute('aria-expanded','false');}
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;const d=b.dataset;
      if(b.id==='budMenuBtn'){const open=q('budMenu').hidden;q('budMenu').hidden=!open;b.setAttribute('aria-expanded',String(open));if(open)q('budMenu').querySelector('button').focus();return;}
      if(b.id==='budFileBtn')fileClick();
      else if(b.id==='budImport')openImport();
      else if(d.act){closeMenu();act(d.act,b);}
      else if(d.go)goBank(d);
      else if(d.charges){try{openCharges(JSON.parse(d.charges));}catch(_){}}
      else if(d.cardBack!==undefined){ui.card=ui.cardBack;ui.cardBack='';ui.sel.clear();saveUi();render();}
      else if(d.showCard!==undefined){Object.assign(ui,{card:d.showCard,cardBack:'',filter:'all',cat:'',q:''});ui.sel.clear();saveUi();window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));render();}
      else if(d.cardOff!==undefined){ui.card='';ui.cardBack='';ui.sel.clear();saveUi();render();}
      else if(d.f){ui.filter=ui.filter===d.f&&d.f!=='all'?'all':d.f;render();}
      else if(d.cat!==undefined){ui.cat=ui.cat===d.cat?'':d.cat;render();}
      else if(d.sort){ui.sort=ui.sort[0]===d.sort?[d.sort,-ui.sort[1]]:[d.sort,d.sort==='amt'?-1:1];saveUi();render();}
      else if(d.lab){ui.lab=d.lab;ui.del=null;render();}
      else if(d.allStatus!==undefined){ui.allStatus=d.allStatus;if(d.allMonth!==undefined)ui.allFrom=ui.allTo=d.allMonth;ui.allLimit=300;ui.sel.clear();render();}
      else if(d.catMonth){ui.month=d.catMonth;ui.sel.clear();saveUi();render();}
      else if(d.open){ui.month=d.open;saveUi();Object.assign(ui,{filter:'all',cat:'',q:''});ui.sel.clear();window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));}
      else if(d.forget){const shops={...bg.shops};delete shops[d.forget];let history=bg.history;if(history&&history.shops[d.forget]){const s={...history.shops};delete s[d.forget];history={...history,shops:s};}commit(B.relabel({...bg,shops,history}),'"'+d.forget+'" נמחק מהסיווגים',true);}
    });
    root.addEventListener('change',e=>{
      const t=e.target,k=t.dataset.k,id=t.closest('tr[data-id]')?.dataset.id;
      // v083: the category, the chip and the search stay when the month or the card changes, so one category can be followed.
      if(t.id==='budMonth'){ui.month=t.value;ui.sel.clear();saveUi();render();}
      else if(t.id==='budCard'){ui.card=t.value;ui.cardBack='';ui.sel.clear();saveUi();render();}
      else if(k==='card-name'){
        // Saved without redrawing, like the category names, so the click that ended the typing still lands.
        const c=t.dataset.card,before=bg;bg=B.nameCard(bg,c,t.value).state;persist();t.value=t.defaultValue=bg.cardNames[c]||'';drawCardPick();
        toast(bg.cardNames[c]?'השם "'+bg.cardNames[c]+'" נשמר':'השם של הכרטיס נמחק','ביטול',()=>{bg=before;persist();render();});
      }
      else if(t.id==='budAll'){for(const r of (ui.view==='charges'?allShown().slice(0,ui.allLimit):shown()))t.checked?ui.sel.add(r.id):ui.sel.delete(r.id);render();}
      else if(t.id==='budFile'||t.id==='budRestoreFile')return;
      else if(t.id==='budAllFrom'||t.id==='budAllTo'){ui[t.id==='budAllFrom'?'allFrom':'allTo']=t.value;ui.allLimit=300;ui.sel.clear();render();}
      else if(t.id==='budCmpA'||t.id==='budCmpB'){ui[t.id==='budCmpA'?'cmpA':'cmpB']=t.value;render();}
      else if(t.id==='budAllCat'){ui.allCat=t.value;ui.allLimit=300;ui.sel.clear();render();}
      else if(t.dataset.set){const v=Number(t.value);if(t.value!==''&&Number.isFinite(v)&&v>=0&&v<=1e7)commit({...bg,settings:{...bg.settings,[t.dataset.set]:v}});else render();}
      else if(k==='sel'){t.checked?ui.sel.add(id):ui.sel.delete(id);render();}
      else if(k==='bulk-cat'&&t.value)bulk({cat:t.value},'נשמר '+catName(t.value));
      else if(k==='bulk-type'&&t.value)bulk({type:t.value},'נשמר '+(t.value==='חדפ'?'חד״פ':t.value));
      else if(id&&k==='tag'){if(t.value===EDIT){render();openLabels('dims');}else tagEdit(id,t.dataset.dim,t.value);}
      else if(k==='bulk-tag'&&t.value){const d=dims().find(x=>x.id===t.dataset.dim),ids=new Set(ui.sel),v=t.value===NONE?'':t.value;if(!d)return;ui.sel.clear();
        commit(B.setTag(bg,ids,d.id,v,true).state,(v?'נשמר "'+d.values.find(x=>x.id===v).name+'"':'נמחק '+d.name)+' ל־'+ids.size+' חיובים',true);}
      else if(id&&['type','need','cat','sub'].includes(k)){if(t.value===EDIT){render();openLabels('cats');}else edit(id,{[k]:t.value});}
      else if(k==='cat-name')rename(t,B.editCat(bg,katOf(t),{name:t.value}));
      else if(k==='dim-name')rename(t,B.editDim(bg,dimOf(t),{name:t.value}));
      else if(k==='val-name')rename(t,B.renameDimValue(bg,dimOf(t),t.dataset.val,t.value));
      else if(k==='dim-shop')change(B.editDim(bg,dimOf(t),{shop:t.checked}),t.checked?'מעכשיו לפי בית העסק':'מעכשיו לכל חיוב בנפרד');
      else if(k==='sub-name')rename(t,B.renameSub(bg,katOf(t),t.dataset.sub,t.value));
      else if(k==='cat-need')change(B.editCat(bg,katOf(t),{need:t.value}),'ברירת המחדל עודכנה');
      else if(k==='cat-once')change(B.editCat(bg,katOf(t),{once:t.checked}));
      else if(k==='cat-target'){
        const v=t.value.trim(),n=Number(v);
        if(v!==''&&!(Number.isFinite(n)&&n>=0&&n<=1e7)){toast('יעד לא תקין');render();return;}
        change(B.setTarget(bg,katOf(t),v===''?0:Math.round(n*100)),v===''||n===0?'היעד הוסר':'היעד נשמר');
      }
      else if(k?.startsWith('l-')){
        const tr=t.closest('tr'),patch={[k.slice(2)]:t.value};
        if(tr.dataset.shop)change(B.setShop(bg,tr.dataset.shop,patch),'"'+tr.dataset.shop+'" עודכן');
        else change(B.setWord(bg,tr.dataset.word,patch),'"'+tr.dataset.word+'" עודכן');
      }
    });
    root.addEventListener('toggle',e=>{if(e.target.matches('.bud-limits'))ui.limits=e.target.open;},true);
    root.addEventListener('input',e=>{if(e.target.id==='budSearch'){ui.q=e.target.value;render();}else if(e.target.id==='budLabSearch'){ui.labQ=e.target.value;render();}else if(e.target.id==='budAllSearch'){ui.allQ=e.target.value;ui.allLimit=300;render();}});
    root.addEventListener('submit',e=>{
      const kind=e.target.dataset.form;if(!kind)return;e.preventDefault();
      const i=e.target.querySelector('input'),v=B.clean(i.value);
      if(kind==='cat'){if(change(B.addCat(bg,v),v?'"'+v+'" נוספה':'')){root.querySelector('.bud-kats').lastElementChild.scrollIntoView({block:'nearest'});q('budNewCat').focus({preventScroll:true});}}
      else if(kind==='sub'){if(v)change(B.addSub(bg,katOf(i),v),'"'+v+'" נוספה');}
      else if(kind==='dim'){if(change(B.addDim(bg,v),v?'"'+v+'" נוסף. עכשיו מוסיפים לו ערכים':'')){const a=root.querySelector('.bud-kats')?.lastElementChild;a?.scrollIntoView({block:'nearest'});a?.querySelector('[data-form="dimval"] input')?.focus({preventScroll:true});}}
      else if(kind==='dimval'){const d=dimOf(i);if(v&&change(B.addDimValue(bg,d,v),'"'+v+'" נוסף'))root.querySelector('[data-dim="'+CSS.escape(d)+'"] [data-form="dimval"] input')?.focus();}
      else if(kind==='word'){
        const r=B.setWord(bg,v,{cat:q('budNewWordCat').value});
        if(r.error)toast(r.error);else{const n=B.wordHits(r.state,r.word);change(r,'"'+r.word+'" נוספה'+(n?', '+plural(n,'חיוב אחד סווג לפיה','חיובים סווגו לפיה'):''));q('budNewWord').focus();}
      }
    });
    // Enter ends the typing of a name.
    root.addEventListener('keydown',e=>{
      if(!['cat-name','sub-name','card-name','dim-name','val-name'].includes(e.target.dataset?.k))return;
      if(e.key==='Enter'){e.preventDefault();e.target.blur();}
      else if(e.key==='Escape'){e.target.value=e.target.defaultValue;e.target.blur();}
    });
    document.addEventListener('pointerdown',e=>{if(!q('budMenu').hidden&&!e.target.closest('#budMenu,#budMenuBtn'))closeMenu();});
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      if(!q('budImpOverlay').hidden){e.preventDefault();closeImport();}
      else if(!q('budQuickOverlay').hidden){e.preventDefault();closeQuick();}
      else if(!q('budMenu').hidden){closeMenu();q('budMenuBtn').focus();}
    });
    window.addEventListener('anav:budget-view',e=>{ui.view=e.detail.view;render();});
    window.addEventListener('anav:currency-display',render);
    window.addEventListener('storage',e=>{
      if(e.key!==KEY&&e.key!==null)return;
      const next=store.sync(bg);if(!next)return;
      bg=next;undos.reset(bg);q('budToast').hidden=true;file?.save();render(); // an open "undo" was made against what is no longer there
    });

    // ---------- import ----------
    let imp=null;
    function openImport(at){opener=document.activeElement;imp=null;drawImport();q('budImpOverlay').hidden=false;document.body.classList.add('schedule-open');
      if(at==='have'){const h=q('budHave');h.focus({preventScroll:true});h.scrollIntoView({block:'start'});}else q('budPick').focus();}
    function closeImport(){q('budImpOverlay').hidden=true;document.body.classList.remove('schedule-open');imp=null;if(opener?.isConnected)opener.focus();}
    async function read(list){
      q('budFiles').innerHTML='<p class="inv-muted">קורא…</p>';q('budGo').disabled=true;
      const files=[];
      for(const f of list){try{files.push({name:f.name,sheets:await BudgetImport.open(await f.arrayBuffer())});}catch(e){files.push({name:f.name,error:e.message||'לא ניתן לקרוא'});}}
      imp=BudgetImport.plan(files,bg);drawImport();
    }
    // The state as it will be if the preview is confirmed.
    function planned(){
      let s=imp.history?B.relabel({...bg,history:imp.history}):bg,kept=0,n=0,last='';
      for(const p of imp.statements)if(!p.skip){const r=B.addStatement(s,p.s,{pending:p.pending});s=r.state;kept+=r.kept;n+=r.rows.length;last=p.s.period;p.result=r;}
      return {state:s,kept,n,last};
    }
    function drawImport(){
      const go=q('budGo'),box=q('budFiles');q('budHaveBox').innerHTML=have();
      if(!imp){box.innerHTML='';go.disabled=true;go.textContent='ייבוא';return;}
      const todo=imp.statements.filter(p=>!p.skip);if(todo.length||imp.history)planned();
      box.innerHTML=(imp.history?'<article class="bud-file"><header><b>האקסל "פיננסים"</b><span class="bud-how ok">ילמד</span></header><p>'+imp.history.rows+' חיובים מסווגים ב־'+imp.history.sheets+' גיליונות. הסיווגים יחולו על הקבצים של חברת האשראי. הסכומים עצמם לא מיובאים משם.</p></article>':'')+
        imp.statements.map((p,i)=>{
          const s=p.s,n=s.sections,t=s.totals,cur=bg.months[s.period]?.cards?.[s.card],wait=p.result?p.result.rows.filter(r=>!r.ok).length:0;
          return '<article class="bud-file'+(s.matches===false?' is-bad':'')+'"><header><b>'+esc(B.monthName(s.period))+' · '+s.issuer+' '+ltr(esc(s.card))+'</b><span class="bud-how '+(p.skip?'rev">'+esc(p.skip):s.matches===false?'up">הסכום לא תואם לסך שבקובץ':s.matches===null?'rev">אין בקובץ סך להשוואה':'ok">הסכום תואם לסך שבקובץ')+'</span></header>'+
            '<p class="inv-muted"><bdi>'+esc(p.file)+'</bdi>'+(s.chargeDate?' · חיוב '+dm(s.chargeDate):'')+(s.final?'':' · החיוב לא סופי'+(s.asOf?', נכון ל־'+dm(s.asOf):''))+'</p>'+
            (p.skip?'':'<dl><dt>עסקאות למועד החיוב</dt><dd>'+n.regular.length+'</dd><dd>'+ils2(t.regular)+'</dd><dt>חויבו מחוץ למועד (חו״ל ומיידי)</dt><dd>'+n.immediate.length+'</dd><dd>'+ils2(t.immediate)+'</dd><dt class="inv-muted">טרם נקלטו</dt><dd class="inv-muted">'+n.pending.length+'</dd><dd class="inv-muted">'+ils2(t.pending)+'</dd><dt><b>סה״כ חיובים</b></dt><dd><b>'+(n.regular.length+n.immediate.length+(p.pending?n.pending.length:0))+'</b></dd><dd><b>'+ils2(t.regular+t.immediate+(p.pending?t.pending:0))+'</b></dd></dl>'+
            (n.pending.length?'<label class="bud-check"><input type="checkbox" data-pend="'+i+'"'+(p.pending?' checked':'')+'> לכלול גם עסקאות שטרם נקלטו</label>':'')+
            '<p>'+(cur?'החודש כבר קיים ויוחלף בגרסה הזו'+(p.result?.removed?' ('+p.result.removed+' חיובים שאינם בקובץ החדש יוסרו)':'')+'. הסיווגים שלך יישמרו. ':'')+(wait?wait+' חיובים ימתינו לבדיקה.':'כל החיובים סווגו.')+'</p>'+
            (s.problems.length?'<p class="inv-neg">'+s.problems.slice(0,6).map(esc).join('<br>')+(s.problems.length>6?'<br>ועוד '+(s.problems.length-6):'')+'</p>':''))+'</article>';}).join('')+
        imp.bad.map(b=>'<article class="bud-file is-bad"><header><b><bdi>'+esc(b.file)+'</bdi></b></header><p>'+esc(b.message)+'</p></article>').join('');
      go.disabled=!todo.length&&!imp.history;go.textContent=todo.length>1?'ייבוא '+todo.length+' חודשים':todo.length?'ייבוא':imp.history?'לימוד הסיווגים':'ייבוא';
    }
    function confirmImport(){
      if(!imp)return;
      const r=planned(),learned=!!imp.history;
      if(r.last)Object.assign(ui,{month:r.last,filter:'all',cat:'',q:''});
      ui.sel.clear();saveUi();closeImport();
      if(r.last)window.dispatchEvent(new CustomEvent('anav:open-view',{detail:{area:'budget',view:'month'}}));
      commit(r.state,(r.n?'נקלטו '+r.n+' חיובים':'')+(r.kept?', '+r.kept+' סיווגים שלך נשמרו':'')+(learned?(r.n?'. ':'')+'הסיווגים מהאקסל נלמדו':''),true);
    }
    const over=q('budImpOverlay');
    over.addEventListener('click',e=>{
      if(e.target.closest('[data-bud-close]'))closeImport();
      else if(e.target.closest('#budPick'))q('budFile').click();
      else if(e.target.closest('#budGo'))confirmImport();
    });
    over.addEventListener('pointerdown',e=>{if(e.target===over)closeImport();});
    over.addEventListener('change',e=>{const i=e.target.dataset.pend;if(i!==undefined){imp.statements[+i].pending=e.target.checked;drawImport();over.querySelector('[data-pend="'+i+'"]')?.focus();}});
    for(const ev of ['dragover','dragleave','drop'])q('budDrop').addEventListener(ev,e=>{e.preventDefault();q('budDrop').classList.toggle('is-over',ev==='dragover');if(ev==='drop'&&e.dataTransfer.files.length)read([...e.dataTransfer.files]);});
    q('budFile').addEventListener('change',e=>{const f=[...e.target.files];e.target.value='';if(f.length)read(f);});

    // ---------- export, backup, restore ----------
    function exportXlsx(){
      const keys=months();if(!keys.length)return toast('אין מה לייצא');
      const N=c=>({n:c/100}),sheets=keys.map(k=>({name:B.monthName(k),rows:[['תאריך','בית עסק','סכום בשקלים','שוטף\\חד"פ','מותרות או צורך','קטגוריה','תת קטגוריה','הערה','כרטיס',...dims().map(d=>d.name)],
        ...bg.months[k].rows.filter(r=>r.share!==0).sort((a,b)=>B.mine(b)-B.mine(a)).map(r=>[{d:r.date},r.name,N(B.mine(r)),r.type,r.need,r.cat?catName(r.cat):'',subName(r.cat,r.sub),[r.inst?'תשלום '+r.inst.n+' מתוך '+r.inst.of:'',r.origCur&&r.origCur!=='₪'&&r.orig!==null?r.orig+' '+r.origCur:'',r.share===.5?'חצי מתוך '+NF2.format(r.cents/100):''].filter(Boolean).join(', '),cardText(r.card),...dims().map(d=>tagName(r,d))])]}));
      const S=keys.map(k=>B.summary(bg.months[k].rows,bg.settings));
      const line=(t,f)=>[t,...S.map(f)];
      sheets.unshift({name:'סיכום',rows:[['מדד',...keys.map(B.monthName)],line('סהכ חיובים',s=>N(s.total)),line('מותרות',s=>N(s.need['מותרות']||0)),...Object.keys(TILES).filter(tile).map(k=>[tile(k).name,...keys.map(m=>N(sumOf(bg.months[m].rows,tile(k).has)))]),line('חדפ',s=>N(s.type['חדפ']||0)),line('שוטף',s=>N(s.type['שוטף']||0)),
        line('הוצאות קטנות, סכום',s=>N(s.small)),line('הוצאות קטנות, מתוך החיובים',s=>s.smallPct===null?'':{p:s.smallPct/100}),[],['קטגוריה'],...cats().list.map(c=>line(c.name,s=>s.cat[c.id]?N(s.cat[c.id]):'')),
        ...dims().flatMap(d=>{const by=keys.map(k=>{const o={};for(const r of bg.months[k].rows)if(r.share!==0){const v=r.tags?.[d.id]||NONE;o[v]=(o[v]||0)+B.mine(r);}return o;});
          return [[],[d.name],...[...d.values,{id:NONE,name:'בלי '+d.name}].map(v=>[v.name,...by.map(o=>o[v.id]?N(o[v.id]):'')])];}),
        ...(cardsAll().length>1?(P=>[[],['כרטיס'],...cardsAll().map(x=>[cardText(x.card),...P.map(p=>p[x.card]?N(p[x.card].total):'')])])(keys.map(k=>B.byCard(bg.months[k].rows,bg.settings))):[])]});
      InvestAPI.download('anav-budget-'+todayIso()+'.xlsx',InvestAPI.xlsx(sheets));
    }
    function backup(){InvestAPI.download('anav-budget-'+todayIso()+'.json',new Blob([JSON.stringify({format:'anav-budget-backup',version:1,exportedAt:new Date().toISOString(),budget:bg},null,1)],{type:'application/json'}));}
    // v074: also takes the budget part of a whole-site backup. mode: 'ask' (default), 'check' (validate and count only), 'apply'.
    function restoreBackup(d,mode='ask'){
      if(d?.format==='anav-site-backup')d=d.budget;
      if(d?.format!=='anav-budget-backup'||!isObj(d.budget))throw Error('זה לא קובץ גיבוי של ניהול התקציב');
      const next=B.normalize(d.budget),count={months:Object.keys(next.months).length,rows:B.countRows(next)};
      if(mode==='check')return count;
      if(mode==='ask'&&!confirm('לשחזר '+count.months+' חודשים ו־'+count.rows+' חיובים? הנתונים הנוכחיים יוחלפו (עותק שלהם נשמר בדפדפן).'))return null;
      try{localStorage.setItem(PREV_KEY,JSON.stringify({savedAt:new Date().toISOString(),budget:bg}));}catch(_){}
      ui.sel.clear();commit(next,'הגיבוי שוחזר',true);
      return count;
    }
    q('budRestoreFile').addEventListener('change',async e=>{
      const f=e.target.files[0];e.target.value='';if(!f)return;
      try{restoreBackup(JSON.parse(await f.text()));}
      catch(err){toast('השחזור נכשל: '+(err.message||'קובץ לא תקין'));}
    });
    ui.view=root.querySelector('.invest-view:not([hidden])')?.dataset.view||'month';
    // v089: the month shown and whether the saved data is damaged, for the badges on the tabs (98-tab-badges.js).
    BudgetAPI={get state(){return bg;},get month(){return ui.month;},damaged:()=>{if(store.isBlocked())return true;const c=store.copies();return c.length>0&&c[c.length-1]!==store.read(KEY+'.damaged-seen');},file:()=>file?file.status():null,onChange:f=>hooks.push(f),restoreBackup,toast,
      charges:o=>openCharges(o),
      show:({month,filter,act})=>{
        if(month&&bg.months[month]){ui.month=month;saveUi();}
        // The home page speaks of all the cards together. v082: the card chosen before is kept (cardBack), not erased.
        if(ui.card)ui.cardBack=ui.card;
        Object.assign(ui,{filter:filter||'all',cat:'',q:'',card:''});ui.sel.clear();saveUi();render();
        if(act==='import')openImport();
        else if(act==='quick')openQuick(allRows().sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0));
      }};
    render();
    if(file){
      fileStatus(file.status());
      file.start(loaded.status==='ok'||loaded.status==='empty').catch(()=>{});
      // Another computer may have written meanwhile.
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&['ok','missing','error'].includes(file.status().state))file.sync();});
      window.addEventListener('beforeunload',e=>{const s=file.status();if(s.state==='ok'&&s.pending){e.preventDefault();e.returnValue='';}});
    }else q('budFileBtn').hidden=true;
  })();

  // Home page, opened from the logo. Reads InvestAPI and BudgetAPI, draws HomeData, and sends the user to the screen that answers.
  // anav.home.v1 holds the chosen period and the index prices only.
  (function(){
    const root=q('homeApp'),box=q('homeBody');
    if(!root||!box||!InvestAPI||!BudgetAPI||typeof HomeData==='undefined')return;
    const A=InvestAPI,F=A.fmt,H=HomeData,B=BudgetEngine,KEY='anav.home.v1';
    const ui={period:'year',spy:null};
    try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&H.PERIODS[s.period])ui.period=s.period;if(Array.isArray(s?.spy?.bars))ui.spy=s.spy;}catch(_){}
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(ui));}catch(_){}};
    const esc=F.esc,DASH=F.DASH,NF=new Intl.NumberFormat('en-US',{maximumFractionDigits:0});
    const ltr=s=>'<span class="inv-num">'+s+'</span>',shown=c=>CurrencyView.mode()==='USD'&&CurrencyView.rate()?c/CurrencyView.rate():c;
    const ils=c=>ltr(CurrencyView.money(c/100)),other=c=>'<small class="currency-alt">'+CurrencyView.other(c/100)+'</small>';
    const pct=v=>ltr(Math.abs(v).toFixed(Math.abs(v)<10?1:0)+'%');
    const short=c=>{const v=Math.abs(shown(c))/100,sign=(c<0?'−':'')+(CurrencyView.mode()==='USD'&&CurrencyView.rate()?'$':'₪');return sign+(v>=1e6?(v/1e6).toFixed(1)+'M':v>=1e4?Math.round(v/1e3)+'K':v>=1e3?(v/1e3).toFixed(1)+'K':Math.round(v));};
    const chartNumber=c=>NF.format(Math.round(shown(c)/100));
    const localDay=iso=>{const d=new Date(iso);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
    const dm=d=>F.date(d),mon=k=>['ינו׳','פבר׳','מרץ','אפר׳','מאי','יוני','יולי','אוג׳','ספט׳','אוק׳','נוב׳','דצמ׳'][+k.slice(5)-1],signed=c=>ltr((c<0?'−':'+')+CurrencyView.money(Math.abs(c)/100));
    const UP='<i class="inv-tri is-up" aria-hidden="true"></i>',DOWN='<i class="inv-tri" aria-hidden="true"></i>';
    const card=(cls,title,go,side,body)=>'<section class="home-card '+cls+'"><h3>'+(go?'<button type="button" class="home-go" data-go="'+go+'">'+title+'<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7.5 2.5L4 6l3.5 3.5"/></svg></button>':'<span>'+title+'</span>')+(side||'')+'</h3>'+body+'</section>';
    const none=(text,go,label)=>'<div class="home-none"><p>'+text+'</p>'+(go?'<button type="button" class="invest-btn" data-go="'+go+'">'+label+'</button>':'')+'</div>';
    const key=list=>'<span class="home-key">'+list.map(([c,t])=>'<span><i style="background:'+c+'"></i>'+t+'</span>').join('')+'</span>';
    const C={value:'#2f6461',dep:'#b08a55',need:'#2f568c',lux:'#9dbbe0',other:'#b9ab9a',pos:'#2e7a4f',neg:'#b24a3c'};

    // ---------- data ----------
    function collect(){
      const today=A.E.todayIso(),pf=A.pf,calc=A.calc,has=pf.transactions.length>0||pf.snapshots.length>0,source=A.perfSource;
      const inv=has?H.invest({calc,daily:source==='broker'?{rows:[]}:A.daily(),source,key:ui.period,today}):null;
      const p=H.period(ui.period,today),before=has&&!p.all?A.asOf({current:false,to:H.dayBefore(p.from)}):null;
      return {today,has,inv,calc,
        mov:has?H.movers({calc,before,state:pf,key:ui.period,today,E:A.E}):null,
        bud:H.budget(BudgetAPI.state,today),
        backup:BackupReminder.state(localStorage,{has:has||Object.keys(BudgetAPI.state.months).length>0,now:Date.now()}),
        todo:H.todo({budget:BudgetAPI.state,calc:has?calc:null,mk:A.mk,file:BudgetAPI.file(),today,now:Date.now()})};
    }
    let spyTried=false;
    async function loadIndex(inv){
      const bars=A.hist.SPY?.bars,today=A.E.todayIso();
      if(spyTried||!inv||!inv.from||A.mk.stockProvider?.available===false)return;
      const first=[...A.calc.performance.rows.map(r=>r.date),...A.pf.transactions.map(t=>t.date)].sort()[0]||inv.from,from=H.dayBefore(first);
      if(MarketData.covers(ui.spy,from,today,today,Date.now())||(bars&&MarketData.covers(A.hist.SPY,from,today,today,Date.now())))return;
      spyTried=true;
      try{
        const r=await MarketData.fetchHistory('SPY','US',from,today,{});
        if(r.bars.length){ui.spy={bars:r.bars.map(b=>[b[0],0,0,0,b[4]]),from,to:today,fetchedAt:new Date().toISOString()};save();if(!root.hidden)draw();}
      }catch(_){} // the comparison is simply not shown
    }

    // ---------- cards ----------
    function investCard(d){
      const i=d.inv,chips='<span class="inv-chips" role="group" aria-label="תקופת התשואה">'+Object.entries(H.PERIODS).map(([k,t])=>'<button type="button" class="inv-chip" data-period="'+k+'" aria-pressed="'+(ui.period===k)+'">'+t+'</button>').join('')+'</span>';
      if(!i)return card('home-inv','תשואת ההשקעות','invest/log','',none('עדיין אין פעולות או רישומי שווי.','invest/log','להשקעות'));
      const idx=i.twr===null||!i.from||i.from===i.asOf?null:H.benchmark(A.hist.SPY?.bars||ui.spy?.bars,A.hist.USDILS?.bars,i.from,i.asOf);
      const body=i.twr===null
        ?'<div class="home-big"><b>—</b></div><p class="home-mut">'+(i.value===null?'אין עדיין שווי לחישוב. רושמים שווי חשבון או טוענים מחירים במסך הביצועים.':ui.period==='all'?'צריך לפחות שני ערכים כדי לחשב תשואה.':'אין בתקופה הזו מספיק ערכים לחישוב.')+'</p>'
        :'<div class="home-big"><b class="'+(i.twr<0?'is-neg':'')+'">'+ltr((i.twr<0?'−':'+')+Math.abs(i.twr).toFixed(1)+'%')+'</b>'+(i.profit===null?'':'<span class="home-pill'+(i.profit<0?' is-bad':'')+'">'+(i.profit<0?DOWN:UP)+ils(Math.abs(i.profit))+'</span>')+'</div>';
      return card('home-inv','תשואת ההשקעות','invest/performance',chips,body+'<div class="home-row">'+(i.value===null?'':'<span>שווי <b>'+ils(i.value)+'</b>'+other(i.value)+'</span>')+(i.deposits===null?'':'<span>הופקד <b>'+ils(i.deposits)+'</b></span>')+
        (idx?'<span title="שינוי במחיר SPY בין אותם תאריכים, בלי דיבידנד'+(idx.cur==='ILS'?', בשקלים':', בדולרים')+'">S&amp;P 500'+(idx.cur==='ILS'?' בש״ח':' ב־$')+' <b>'+ltr((idx.pct<0?'−':'+')+Math.abs(idx.pct).toFixed(1)+'%')+'</b></span>':'')+'</div>'+
        (i.asOf?'<p class="home-mut">'+(i.source==='broker'?'לפי רישומי הברוקר':'מחושב ממחירים')+', נכון ל־'+dm(i.asOf)+'</p>':''));
    }
    function budgetCard(d){
      const b=d.bud;
      if(!b)return card('home-bud','חיובים','budget/month','',none('עדיין לא יובא קובץ חיובים.','budget/month/import','ייבוא קובץ'));
      const good=b.change!==null&&b.change<0,facts=[];
      facts.push(b.left>=0?'<span>עד התקרה נשאר <b>'+ils(b.left)+'</b>'+(b.perDay?' · '+ils(b.perDay)+' ליום':'')+'</span>':'<span>מעל התקרה ב־<b>'+ils(-b.left)+'</b></span>');
      if(b.next)facts.push('<span>החיוב הבא '+dm(b.next.date)+' <b>'+ils(b.next.sum)+'</b>'+(b.next.final?'':' (לא סופי)')+'</span>');
      if(b.streak>1)facts.push('<span><b>'+b.streak+'</b> חודשים ברצף מתחת לתקרה</span>');
      return card('home-bud','חיובים, '+esc(B.monthName(b.key)),'budget/month/'+b.key,b.whole?'':'<small>חלקי, נכון ל־'+dm(b.asOf)+'</small>',
        '<div class="home-big"><b>'+ils(b.total)+'</b>'+other(b.total)+(b.change===null?'':'<span class="home-pill'+(good?'':' is-bad')+'">'+(good?DOWN:UP)+pct(b.change)+(good?' פחות':' יותר')+' מהממוצע</span>')+'</div>'+
        '<div class="home-row">'+(b.base===null?'<span>אין עדיין חודש מלא להשוואה</span>':'<span>'+(b.whole?'ממוצע':'ממוצע עד אותו יום')+' ('+(b.n===1?'חודש אחד':b.n+' חודשים')+') <b>'+ils(b.base)+'</b></span>')+(b.forecast?'<span title="הממוצע לחודש מלא, כפול היחס עד היום">צפי לסוף החודש <b>'+ils(b.forecast)+'</b></span>':'')+(b.luxPct===null?'':'<span>מותרות <b>'+pct(b.luxPct)+'</b></span>')+'</div>'+
        '<div class="home-row home-facts">'+facts.join('')+'</div>');
    }
    // v098: what needs handling, as a table: the topic, how many, and the way there. The same count as the badges.
    function todoCard(d){
      // v135: the whole-site file. It is a row of its own, not an item of H.todo: no tab holds it, so no badge counts it.
      // data-act is the menu's own action (98-site-backup.js), so a press saves the file right here.
      const b=d.backup,l=b.due?[...d.todo,{label:b.last?'גיבוי: עברו '+b.days+' ימים':'עוד לא נשמר גיבוי',n:null,action:'שמירת גיבוי',act:'site-backup',
        text:(b.last?'יש שינויים מאז הגיבוי האחרון, מ־'+dm(localDay(b.last.at))+'. ':'')+'הנתונים נשמרים רק בדפדפן הזה. הגיבוי הוא קובץ ANAV אחד של כל האתר.'}]:d.todo;
      const foot=b.last?'<p class="home-mut home-backup">גיבוי אחרון: '+ltr(dm(localDay(b.last.at)))+'</p>':'';
      return card('home-mix','דורש טיפול','',l.length?'<small>'+l.length+'</small>':'',l.length?'<div class="home-tablewrap"><table class="inv-table home-todo-t"><thead><tr><th>נושא</th><th>כמה</th><th><span class="inv-sr">פעולה</span></th></tr></thead><tbody>'+
        l.map((t,i)=>'<tr'+(t.bad?' class="is-bad"':'')+' title="'+esc(t.text)+'"><td>'+esc(t.label||t.text)+'</td><td>'+(t.n===null?'':'<b>'+ltr(t.n)+'</b>')+'</td><td><button type="button" class="invest-btn" '+(t.act?'data-act="'+t.act+'"':'data-todo="'+i+'"')+'>'+t.action+'</button></td></tr>').join('')+'</tbody></table></div>'+foot:none('אין כרגע מה לטפל בו.')+foot);
    }
    function valueCard(d){
      const s=d.inv?.series||[],dep=s.some(r=>r.dep!==null);
      const last=s.at(-1);
      return card('home-inv home-wide','שווי התיק'+(dep?' מול מה שהופקד':''),'invest/performance',s.length>1?key([[C.value,'שווי'],...(dep?[[C.dep,'הופקד']]:[])]):'',s.length>1?'<div class="home-chart-value">'+ils(last.value)+other(last.value)+'</div><div class="home-chart" data-chart="value"></div>':none(d.inv?'אין מספיק ערכים בתקופה "'+H.PERIODS[ui.period]+'".':'הגרף יופיע אחרי שיהיו שני ערכים של התיק.'));
    }
    // v098: what changed in the charges, as a table: each category this month against its average, and the total.
    // A row opens its charges over the months of the comparison.
    function changesCard(d){
      const b=d.bud;
      if(!b||!b.n||!b.changes.length)return card('home-bud home-mid','מה השתנה בחיובים','budget/months','',none(b?'ההשוואה תופיע כשיהיה חודש מלא נוסף.':'אין עדיין חיובים.'));
      const from=(b.months[0]||{key:b.key}).key,rows=b.changes.slice().sort((x,y)=>Math.abs(y.diff)-Math.abs(x.diff));
      const dv=v=>'<span class="'+(v<0?'is-pos':v>0?'is-neg':'')+'">'+(v?(v<0?DOWN:UP):'')+signed(v)+'</span>',sp=v=>ltr((v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(Math.abs(v)<10?1:0)+'%'),pv=(v,was)=>v===null||was<5000?DASH:sp(v);
      return card('home-bud home-mid','מה השתנה בחיובים','budget/months','<small>'+(b.whole?'מול הממוצע':'מול אותו יום בממוצע')+' של '+(b.n===1?'חודש אחד':b.n+' חודשים')+'</small>',
        '<div class="home-tablewrap"><table class="inv-table home-diff-t"><thead><tr><th>קטגוריה</th><th>החודש</th><th>ממוצע</th><th>הפרש</th><th>%</th></tr></thead><tbody>'+
        rows.map(c=>'<tr class="home-to" role="button" tabindex="0" data-charges="'+esc(JSON.stringify({cat:c.id||'ללא קטגוריה',from,to:b.key}))+'" title="החיובים"><td><b>'+esc(c.name)+'</b></td><td>'+ils(c.now)+'</td><td>'+ils(c.was)+'</td><td>'+dv(c.diff)+'</td><td>'+pv(c.pct,c.was)+'</td></tr>').join('')+
        (b.base===null?'':'<tr class="bud-sum"><td><b>סה״כ</b></td><td><b>'+ils(b.total)+'</b></td><td><b>'+ils(b.base)+'</b></td><td>'+dv(b.diff)+'</td><td>'+(b.change===null?DASH:sp(b.change))+'</td></tr>')+'</tbody></table></div>');
    }
    const monthsCard=d=>card('home-bud home-mid','חודש אחר חודש','budget/months',d.bud?key([[C.need,'צורך'],[C.lux,'מותרות'],...(d.bud.months.some(m=>m.other>0)?[[C.other,'אחר']]:[])]):'',d.bud?'<div class="home-chart" data-chart="months"></div>':none('אין עדיין חיובים.'));
    const dueCard=d=>card('home-bud home-small','תשלומים שכבר התחייבת','budget/fixed',d.bud?.due.total?'<small>'+ils(d.bud.due.total)+'</small>':'',d.bud?.due.months.length?'<div class="home-chart" data-chart="due"></div>':none(d.bud?'אין תשלומים פתוחים.':'אין עדיין חיובים.'));
    function moversCard(d){
      const m=d.mov;
      if(!m||!m.list.length)return card('home-inv home-third','מה הזיז את התיק','invest/holdings','',none(m&&m.unknown.length?'חסרים מחירים לחישוב.':'אין עדיין תנועה בתקופה "'+H.PERIODS[ui.period]+'".'));
      const max=Math.max(...m.list.map(x=>Math.abs(x.ils)));
      return card('home-inv home-third','מה הזיז את התיק','invest/holdings','<small>'+H.PERIODS[ui.period]+', ברוטו</small>','<div class="home-mov">'+m.list.map(x=>'<b>'+F.sym(x.symbol)+'</b><i class="'+(x.ils<0?'is-neg':'')+'"><u style="width:'+Math.max(1.5,Math.abs(x.ils)/max*100).toFixed(1)+'%"></u></i><b class="'+(x.ils<0?'is-neg':'is-pos')+'">'+signed(x.ils)+'</b>').join('')+'</div>'+
        (m.unknown.length?'<p class="home-mut">לא נכללו, כי חסר מחיר היום או בתחילת התקופה: <bdi dir="ltr">'+m.unknown.slice(0,4).map(esc).join(', ')+(m.unknown.length>4?'…':'')+'</bdi></p>':''));
    }

    // ---------- charts ----------
    const size=el=>[Math.max(220,Math.round(el.clientWidth)),Math.max(120,Math.round(el.clientHeight))];
    const svg=(w,h,label,inner)=>'<svg width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+label+'">'+inner+'</svg>';
    function drawValue(el,s){
      const [W,HH]=size(el),L=8,R=46,T=10,Bt=22,vals=s.flatMap(r=>r.dep===null?[r.value]:[r.value,r.dep]),lo0=Math.min(...vals),hi0=Math.max(...vals),pad=(hi0-lo0||Math.abs(hi0)||1)*.07,lo=lo0-pad,hi=hi0+pad;
      const t0=Date.parse(s[0].date),span=Date.parse(s[s.length-1].date)-t0||1,X=d=>L+(Date.parse(d)-t0)/span*(W-L-R),Y=v=>T+(1-(v-lo)/(hi-lo))*(HH-T-Bt);
      const path=k=>{let on=false;return s.map(r=>{if(r[k]===null){on=false;return '';}const p=(on?'L':'M')+X(r.date).toFixed(1)+' '+Y(r[k]).toFixed(1);on=true;return p;}).join('');};
      const ticks=[.12,.5,.88].map(f=>lo+(hi-lo)*f),last=s[s.length-1],step=Math.max(1,Math.ceil(s.length/90)),cols=s.filter((r,i)=>i%step===0||i===s.length-1);
      const marks=[0,.5,1].map(f=>s[Math.round(f*(s.length-1))]);
      el.innerHTML=svg(W,HH,'שווי התיק לאורך זמן',ticks.map(v=>'<line x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(v).toFixed(1)+'" y2="'+Y(v).toFixed(1)+'" class="home-grid"/><text x="'+(W-R+6)+'" y="'+(Y(v)+4).toFixed(1)+'">'+short(v)+'</text>').join('')+
        '<path d="'+path('value')+'L'+X(last.date).toFixed(1)+' '+(HH-Bt)+'L'+X(s[0].date).toFixed(1)+' '+(HH-Bt)+'Z" fill="'+C.value+'" opacity=".09"/><path d="'+path('dep')+'" class="home-line" stroke="'+C.dep+'"/><path d="'+path('value')+'" class="home-line" stroke="'+C.value+'"/>'+
        '<circle cx="'+X(last.date).toFixed(1)+'" cy="'+Y(last.value).toFixed(1)+'" r="4.5" fill="'+C.value+'" stroke="#fffdf9" stroke-width="2"/>'+
        marks.map((r,i)=>'<text x="'+X(r.date).toFixed(1)+'" y="'+(HH-5)+'" text-anchor="'+['start','middle','end'][i]+'">'+r.date.slice(8)+'/'+r.date.slice(5,7)+'/'+r.date.slice(2,4)+'</text>').join('')+
        cols.map((r,i)=>{const a=i?(X(cols[i-1].date)+X(r.date))/2:L,b=i<cols.length-1?(X(r.date)+X(cols[i+1].date))/2:W-R;return '<g class="inv-tip-target"'+ChartTip.attr(ChartTip.card(dm(r.date),[['שווי',ils(r.value)],r.dep===null?null:['הופקד',ils(r.dep)],r.dep===null?null:['רווח',signed(r.value-r.dep)]]))+'><rect x="'+a.toFixed(1)+'" y="0" width="'+Math.max(1,b-a).toFixed(1)+'" height="'+(HH-Bt)+'" fill="transparent"/><circle data-tip-mark class="home-dot" cx="'+X(r.date).toFixed(1)+'" cy="'+Y(r.value).toFixed(1)+'" r="4" fill="'+C.value+'"/></g>';}).join(''));
    }
    const roof=(x,y,w,h,r)=>{r=Math.min(r,h,w/2);return 'M'+x+' '+(y+h)+'V'+(y+r)+'q0 -'+r+' '+r+' -'+r+'h'+(w-2*r)+'q'+r+' 0 '+r+' '+r+'V'+(y+h)+'Z';};
    function drawMonths(el,b){
      const [W,HH]=size(el),T=20,Bt=20,base=HH-Bt,n=b.months.length,step=W/n,bw=Math.min(40,step*.5),max=Math.max(b.high,...b.months.map(m=>m.total))*1.08||1,y=v=>base-v/max*(base-T),roofY=y(b.high);
      el.innerHTML=svg(W,HH,'חיובים לפי חודש',b.months.map((m,i)=>{
        const x=step*i+(step-bw)/2,parts=[[C.need,m.need],[C.lux,m.lux],[C.other,m.other]].filter(p=>p[1]>0);let at=0;
        const bars=parts.map(([c,v],k)=>{const top=y(at+v),h=Math.max(1,y(at)-top-(k?2:0));at+=v;return k===parts.length-1?'<path d="'+roof(x,top,bw,h,4)+'" fill="'+c+'"/>':'<rect x="'+x+'" y="'+top.toFixed(1)+'" width="'+bw+'" height="'+h.toFixed(1)+'" fill="'+c+'"/>';}).join('');
        return '<g class="inv-tip-target home-hit" data-go="budget/month/'+m.key+'"'+ChartTip.attr(ChartTip.card(esc(B.monthName(m.key)),[['סה״כ',ils(m.total)],['צורך',ils(m.need)],['מותרות',ils(m.lux)],m.other?['אחר',ils(m.other)]:null],m.whole?'':'חודש חלקי'))+'><rect x="'+step*i+'" y="0" width="'+step+'" height="'+base+'" fill="transparent"/><g data-tip-mark'+(m.whole?'':' opacity=".55"')+'>'+bars+'</g><text x="'+(x+bw/2)+'" y="'+(y(Math.max(0,at))-6).toFixed(1)+'" text-anchor="middle" class="home-val">'+chartNumber(m.total)+'</text><text x="'+(x+bw/2)+'" y="'+(HH-5)+'" text-anchor="middle">'+mon(m.key)+'</text></g>';}).join('')+
        '<line x1="0" x2="'+W+'" y1="'+base+'" y2="'+base+'" stroke="#cfc2b2"/><line x1="0" x2="'+W+'" y1="'+roofY.toFixed(1)+'" y2="'+roofY.toFixed(1)+'" class="home-roof"/><text x="'+(W-2)+'" y="'+(roofY-5).toFixed(1)+'" text-anchor="end">'+'התקרה '+chartNumber(b.high)+'</text>');
    }
    function drawDue(el,due){
      const [W,HH]=size(el),T=20,Bt=20,base=HH-Bt,n=Math.max(4,due.months.length),step=W/n,bw=Math.min(34,step*.58),max=Math.max(...due.months.map(m=>m.sum))||1;
      el.innerHTML=svg(W,HH,'תשלומים לפי חודש',due.months.map((m,i)=>{const x=step*i+(step-bw)/2,h=Math.max(1,m.sum/max*(base-T));return '<g class="inv-tip-target"'+ChartTip.attr(ChartTip.card(esc(B.monthName(m.key)),[['תשלומים',ils(m.sum)]]))+'><rect x="'+step*i+'" y="0" width="'+step+'" height="'+base+'" fill="transparent"/><path data-tip-mark d="'+roof(x,base-h,bw,h,4)+'" fill="'+C.need+'"/><text x="'+(x+bw/2)+'" y="'+(base-h-6).toFixed(1)+'" text-anchor="middle" class="home-val">'+chartNumber(m.sum)+'</text><text x="'+(x+bw/2)+'" y="'+(HH-5)+'" text-anchor="middle">'+mon(m.key)+'</text></g>';}).join('')+'<line x1="0" x2="'+W+'" y1="'+base+'" y2="'+base+'" stroke="#cfc2b2"/>');
    }

    // ---------- drawing and going ----------
    let data=null;
    function draw(){
      if(root.hidden)return;
      data=collect();
      const focus=document.activeElement?.dataset?.period,top=box.scrollTop;
      box.innerHTML=investCard(data)+budgetCard(data)+todoCard(data)+valueCard(data)+changesCard(data)+monthsCard(data)+dueCard(data)+moversCard(data);
      charts();box.scrollTop=top;
      if(focus)box.querySelector('[data-period="'+focus+'"]')?.focus({preventScroll:true});
      loadIndex(data.inv);
    }
    function charts(){
      for(const el of box.querySelectorAll('[data-chart]')){
        el.innerHTML='';
        if(el.dataset.chart==='value')drawValue(el,data.inv.series);else if(el.dataset.chart==='months')drawMonths(el,data.bud);else drawDue(el,data.bud.due);
      }
    }
    function go(g){
      window.dispatchEvent(new CustomEvent('anav:go',{detail:{area:g.area,view:g.view}}));
      if(g.area==='budget')BudgetAPI.show(g);
    }
    root.addEventListener('click',e=>{
      const t=e.target.closest('[data-period],[data-todo],[data-go],[data-charges]');if(!t)return;const d=t.dataset;
      // v096: a row of "מה השתנה" opens its charges of that month.
      if(d.charges){window.dispatchEvent(new CustomEvent('anav:go',{detail:{area:'budget',view:'charges'}}));try{BudgetAPI.charges(JSON.parse(d.charges));}catch(_){}}
      else if(d.period){ui.period=d.period;save();draw();}
      else if(d.todo!==undefined)go(data.todo[+d.todo].go);
      else{const [area,view,x]=d.go.split('/');go({area,view,month:B.isMonth(x)?x:'',act:x==='import'?x:''});}
    });
    root.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-charges]')){e.preventDefault();e.target.click();}});
    window.addEventListener('anav:home-view',e=>{if(e.detail.area==='home')draw();});
    window.addEventListener('anav:currency-display',draw);
    A.onRefresh(()=>draw());BudgetAPI.onChange(()=>draw());
    window.addEventListener('anav:backup-saved',()=>draw());
    let rz=null;window.addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(!root.hidden&&data)charts();},150);});
    draw();
  })();
  // v146 · "תוכן": a fourth place in the site, opened from its button in the header (#contentBtn, beside the area switch;
  // 98-area-shell.js treats it as an area without tabs, like home). For now it holds one item, the questionnaire of the
  // financial mind (FinQuiz, 97-quiz-data.js); more items are meant to join the hub later (ITEMS).
  // Screens: the hub, the questions (one topic a page) and the results. The answers stay in this browser only, in
  // localStorage anav.quiz.v1 ({version, answers, pos, done, history:[{date,score}]}), and go with the ANAV file (98-site-backup.js).
  (function(){
    const root=q('contentApp'),box=q('contentBody');
    if(!root||!box||typeof FinQuiz==='undefined')return;
    const Z=FinQuiz,KEY='anav.quiz.v1',esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const TOPICS=Z.TOPICS;
    function load(){
      try{const v=JSON.parse(localStorage.getItem(KEY)||'null');
        if(v&&typeof v==='object')return {answers:Z.clean(v.answers),pos:Math.min(TOPICS.length-1,Math.max(0,Number(v.pos)||0)),done:typeof v.done==='string'?v.done:null,
          history:Array.isArray(v.history)?v.history.filter(h=>h&&typeof h.date==='string'&&Number.isFinite(h.score)).slice(-24):[]};}catch(_){}
      return {answers:{},pos:0,done:null,history:[]};
    }
    let st=load(),view='hub';
    const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({version:Z.VERSION,...st}));}catch(_){}};
    window.addEventListener('storage',e=>{if(e.key===KEY){st=load();if(!root.hidden)draw();}});

    // ---------- pictures ----------
    const tone=s=>s==null?'none':s>=75?'good':s>=55?'mid':'bad';
    function ring(score,size=168){
      const r=size/2-12,c=2*Math.PI*r,v=score==null?0:score/100;
      return '<svg class="cq-ring" viewBox="0 0 '+size+' '+size+'" width="'+size+'" height="'+size+'" aria-hidden="true">'
        +'<circle class="cq-ring-track" cx="'+size/2+'" cy="'+size/2+'" r="'+r+'"/>'
        +'<circle class="cq-ring-fill is-'+tone(score)+'" cx="'+size/2+'" cy="'+size/2+'" r="'+r+'" stroke-dasharray="'+(c*v).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 '+size/2+' '+size/2+')"/>'
        +'</svg>';
    }
    // A radar of the topics (0–100), with the rings at 25, 50, 75 and 100.
    function radar(list){
      const n=list.length,S=320,cx=S/2,cy=S/2,R=112,pt=(i,v)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+Math.cos(a)*R*v,cy+Math.sin(a)*R*v];};
      const poly=v=>list.map((_,i)=>pt(i,v).map(x=>x.toFixed(1)).join(',')).join(' ');
      let h='<svg class="cq-radar" viewBox="0 0 '+S+' '+S+'" role="img" aria-label="ציון לפי נושא">';
      for(const f of [.25,.5,.75,1])h+='<polygon class="cq-radar-grid" points="'+poly(f)+'"/>';
      list.forEach((_,i)=>{const [x,y]=pt(i,1);h+='<line class="cq-radar-axis" x1="'+cx+'" y1="'+cy+'" x2="'+x.toFixed(1)+'" y2="'+y.toFixed(1)+'"/>';});
      h+='<polygon class="cq-radar-area" points="'+list.map((t,i)=>pt(i,(t.score??0)/100).map(x=>x.toFixed(1)).join(',')).join(' ')+'"/>';
      list.forEach((t,i)=>{const [x,y]=pt(i,(t.score??0)/100);h+='<circle class="cq-radar-dot is-'+tone(t.score)+'" cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="4"/>';});
      list.forEach((t,i)=>{const [x,y]=pt(i,1.2),anchor=Math.abs(x-cx)<8?'middle':x>cx?'start':'end';
        h+='<text class="cq-radar-label" x="'+x.toFixed(1)+'" y="'+(y+4).toFixed(1)+'" text-anchor="'+anchor+'">'+esc(t.short)+'</text>';});
      return h+'</svg>';
    }
    const bar=(s)=>'<span class="cq-bar"><i class="is-'+tone(s)+'" style="inline-size:'+(s??0)+'%"></i></span>';

    // ---------- the hub ----------
    // Items of the hub. Only the questionnaire is real today; the others say what is coming.
    function hub(){
      const p=Z.progress(st.answers),r=st.done?Z.result(st.answers):null;
      const status=r&&r.score!=null?'<div class="ct-score">'+ring(r.score,92)+'<b>'+r.score+'</b></div>':'';
      const btn=r?'<button type="button" class="invest-btn invest-primary" data-cq="result">לתוצאות</button><button type="button" class="invest-btn" data-cq="quiz">עריכת התשובות</button>'
        :'<button type="button" class="invest-btn invest-primary" data-cq="quiz">'+(p.done?'המשך השאלון':'התחלת השאלון')+'</button>';
      return '<header class="invest-head ct-head"><h2>תוכן</h2><p>שאלונים, מדריכים וכלים ללמידה. הכול נשמר רק בדפדפן הזה.</p></header>'
        +'<div class="ct-grid">'
        +'<article class="ct-card ct-feature">'
          +'<div class="ct-card-copy"><span class="ct-kicker">שאלון</span><h3>הציון הפיננסי המנטלי</h3>'
          +'<p>96 שאלות ב־15 נושאים על הרגלים, חוסן, תכנון וידע. בסוף מקבלים ציון, תמונה לפי נושא ומה כדאי לחזק קודם.</p>'
          +'<div class="ct-meta"><span>כ־15 דקות</span><span>אפשר לעצור ולהמשיך</span><span>'+(p.done?p.done+' מתוך '+p.total+' נענו':'עוד לא התחלת')+'</span></div>'
          +'<div class="ct-progress" aria-hidden="true"><i style="inline-size:'+p.pct+'%"></i></div>'
          +'<div class="ct-actions">'+btn+'</div></div>'+status
        +'</article>'
        +'<article class="ct-card ct-soon"><span class="ct-kicker">בקרוב</span><h3>מדריכים קצרים</h3><p>ריבית דריבית, דמי ניהול, קרן חירום ועוד, בדקה קריאה כל אחד.</p></article>'
        +'<article class="ct-card ct-soon"><span class="ct-kicker">בקרוב</span><h3>מילון מונחים</h3><p>המונחים של הבנק, הפנסיה וההשקעות, במילים פשוטות.</p></article>'
        +'</div>';
    }

    // ---------- the questions ----------
    function questions(){
      const a=st.answers,k=Z.keys(a),t=TOPICS[st.pos],p=Z.progress(a);
      const qs=t.qs.filter(x=>Z.asked(x,k));
      const steps=TOPICS.map((tp,i)=>{
        const list=tp.qs.filter(x=>Z.asked(x,k)),n=list.filter(x=>a[x.id]!==undefined).length;
        const state=n===list.length?'done':n?'part':'';
        return '<button type="button" class="cq-step'+(state?' is-'+state:'')+'" data-cq-topic="'+i+'"'+(i===st.pos?' aria-current="step"':'')+' title="'+esc(tp.name)+'"><span class="cq-step-n">'+(i+1)+'</span><span class="cq-step-name">'+esc(tp.short)+'</span></button>';
      }).join('');
      const items=qs.map(x=>{
        const v=a[x.id],sel=i=>x.multi?(v||[]).includes(i):v===i;
        return '<li class="cq-q'+(v!==undefined?' is-answered':'')+'" data-q="'+x.id+'"><div class="cq-qtext"><span class="cq-num">'+x.n+'</span><span>'+esc(x.text)+'</span></div>'
          +'<div class="cq-opts" role="'+(x.multi?'group':'radiogroup')+'" aria-label="'+esc(x.text)+'">'
          +x.opts.map((o,i)=>'<button type="button" class="cq-opt" role="'+(x.multi?'checkbox':'radio')+'" aria-checked="'+sel(i)+'" data-i="'+i+'">'+esc(o[0])+'</button>').join('')
          +'</div></li>';
      }).join('');
      const last=st.pos===TOPICS.length-1;
      return '<div class="cq">'
        +'<header class="cq-head"><button type="button" class="invest-btn cq-back" data-cq="hub"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>תוכן</button>'
        +'<div class="cq-title"><h2>הציון הפיננסי המנטלי</h2><p>'+p.done+' מתוך '+p.total+' שאלות נענו</p></div>'
        +'<div class="cq-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p.pct+'" aria-label="התקדמות"><i style="inline-size:'+p.pct+'%"></i></div></header>'
        +'<nav class="cq-steps" aria-label="נושאים">'+steps+'</nav>'
        +'<section class="cq-topic" aria-labelledby="cqTopicTitle"><header><span class="cq-kicker">נושא '+(st.pos+1)+' מתוך '+TOPICS.length+'</span><h3 id="cqTopicTitle">'+esc(t.name)+'</h3>'
        +(t.weight?'':'<p>השאלות האלה רק מתאימות את המשך השאלון ואינן נכנסות לציון.</p>')+'</header>'
        +'<ol class="cq-list">'+items+'</ol></section>'
        +'<footer class="cq-foot">'
        +(st.pos?'<button type="button" class="invest-btn" data-cq="prev">הנושא הקודם</button>':'<span></span>')
        +(last?'<button type="button" class="invest-btn invest-primary" data-cq="finish">לתוצאות</button>':'<button type="button" class="invest-btn invest-primary" data-cq="next">הנושא הבא</button>')
        +'</footer></div>';
    }

    // ---------- the results ----------
    function results(){
      const r=Z.result(st.answers);
      if(r.score==null)return '<div class="cq"><div class="ct-card cq-empty"><h3>עוד אין מספיק תשובות</h3><p>עונים על כמה שאלות, ואז הציון מופיע כאן.</p><button type="button" class="invest-btn invest-primary" data-cq="quiz">לשאלון</button></div></div>';
      const topics=r.topics.filter(t=>t.weight);
      const rows=[...topics].filter(t=>t.score!=null).sort((x,y)=>y.score-x.score)
        .map(t=>'<li><span class="cq-row-name">'+esc(t.name)+'</span>'+bar(t.score)+'<b class="cq-figure">'+t.score+'</b></li>').join('');
      const hist=st.history.length>1?'<p class="cq-hist">ציונים קודמים: '+st.history.slice(-6).map(h=>'<span><b class="cq-figure">'+h.score+'</b> <small>'+esc(h.date.split('-').reverse().join('.'))+'</small></span>').join('')+'</p>':'';
      const list=(items,cls)=>items.length?'<ul class="cq-points '+cls+'">'+items.join('')+'</ul>':'';
      const quizQs=Z.ALL.filter(x=>x.quiz);
      const know=quizQs.map(x=>{const v=st.answers[x.id],ok=v!==undefined&&x.opts[v][2]==='ok',right=x.opts.find(o=>o[2]==='ok')[0];
        return '<li class="'+(v===undefined?'is-skip':ok?'is-ok':'is-miss')+'"><span>'+esc(x.text)+'</span><b>'+esc(right)+'</b></li>';}).join('');
      return '<div class="cq cq-results">'
        +'<header class="cq-head"><button type="button" class="invest-btn cq-back" data-cq="hub"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>תוכן</button>'
        +'<div class="cq-title"><h2>הציון הפיננסי המנטלי שלך</h2><p>לפי '+r.answered+' מתוך '+r.total+' שאלות. זו תמונת מצב להכוונה, לא ייעוץ פיננסי.</p></div>'
        +'<div class="cq-head-actions"><button type="button" class="invest-btn" data-cq="quiz">עריכת התשובות</button><button type="button" class="invest-btn" data-cq="restart">התחלה מחדש</button></div></header>'
        +'<div class="cq-board">'
        +'<section class="ct-card cq-hero is-'+tone(r.score)+'"><div class="cq-hero-ring">'+ring(r.score)+'<div class="cq-hero-num"><b class="cq-figure">'+r.score+'</b><small>מתוך 100</small></div></div>'
          +'<div class="cq-hero-copy"><span class="cq-badge">'+esc(r.band)+'</span><p>'+esc(r.summary)+'</p>'+hist+'</div></section>'
        +'<section class="cq-pillars">'+r.pillars.map(p=>'<div class="ct-card cq-pillar is-'+tone(p.score)+'"><span>'+esc(p.name)+'</span><b class="cq-figure">'+(p.score??'—')+'</b>'+bar(p.score)+'</div>').join('')+'</section>'
        +'<section class="ct-card cq-radar-card"><h3>לפי נושא</h3>'+radar(topics)+'</section>'
        +'<section class="ct-card cq-rows-card"><h3>כל הנושאים</h3><ol class="cq-rows">'+rows+'</ol></section>'
        +'<section class="ct-card cq-focus"><h3>מה כדאי לחזק קודם</h3>'
          +(r.focus.length?list(r.focus.map(t=>'<li><b>'+esc(t.name)+' <span class="cq-figure">('+t.score+')</span></b><span>'+esc(t.tip||'')+'</span></li>'),'is-focus'):'<p class="cq-none">אין נושא מתחת ל־70. יפה.</p>')
          +(r.flags.length?'<h4>שווה תשומת לב</h4>'+list(r.flags.map(f=>'<li><span>'+esc(f)+'</span></li>'),'is-flag'):'')
        +'</section>'
        +'<section class="ct-card cq-strong"><h3>החוזקות שלך</h3>'
          +(r.strengths.length?list(r.strengths.map(t=>'<li><b>'+esc(t.name)+' <span class="cq-figure">('+t.score+')</span></b></li>'),'is-strong'):'<p class="cq-none">עוד אין נושא מעל 70. כל צעד קטן מקרב.</p>')
          +'<h4>בדיקת ידע: <span class="cq-figure">'+r.knowledge.right+'/'+r.knowledge.total+'</span></h4><ul class="cq-know">'+know+'</ul>'
        +'</section>'
        +'</div></div>';
    }

    // ---------- drawing and events ----------
    function draw(keepScroll){
      const y=keepScroll?box.scrollTop:0;
      box.innerHTML=view==='quiz'?questions():view==='result'?results():hub();
      root.dataset.contentView=view;
      box.scrollTop=y;
      // the topic on show stays in view in the row of topics (a phone shows only a few at a time)
      const cur=box.querySelector('.cq-step[aria-current]');if(cur){const row=cur.parentNode;row.scrollLeft+=cur.getBoundingClientRect().left-row.getBoundingClientRect().left-(row.clientWidth-cur.offsetWidth)/2;}
    }
    function go(next){
      view=next;draw();
      if(typeof motionAllowed==='function'&&motionAllowed())box.firstElementChild?.animate([{opacity:.4,filter:'blur(8px)'},{opacity:1,filter:'blur(0)'}],{duration:250,easing:'ease-out'});
      (box.querySelector('h2,h3')||box).focus?.({preventScroll:true});
    }
    function finish(){
      const r=Z.result(st.answers);
      if(r.score!=null){const date=new Date().toISOString().slice(0,10);st.done=date;st.history=[...st.history.filter(h=>h.date!==date),{date,score:r.score}].slice(-24);}
      save();go('result');
    }
    box.addEventListener('click',e=>{
      const opt=e.target.closest('.cq-opt');
      if(opt){
        const id=opt.closest('[data-q]').dataset.q,x=Z.ALL.find(z=>z.id===id),i=Number(opt.dataset.i);
        if(x.multi){
          let l=[...(st.answers[id]||[])];
          const solo=x.opts[i][2]==='noinv';   // "not investing" stands alone
          l=l.includes(i)?l.filter(v=>v!==i):solo?[i]:[...l.filter(v=>x.opts[v][2]!=='noinv'),i];
          if(l.length)st.answers[id]=l.sort((p,q2)=>p-q2);else delete st.answers[id];
        }else if(st.answers[id]===i)delete st.answers[id];else st.answers[id]=i;
        st.answers=Z.clean(st.answers);save();draw(true);
        box.querySelector('[data-q="'+id+'"] [data-i="'+i+'"]')?.focus({preventScroll:true});
        return;
      }
      const step=e.target.closest('[data-cq-topic]');
      if(step){st.pos=Number(step.dataset.cqTopic);save();go('quiz');return;}
      const b=e.target.closest('[data-cq]');if(!b)return;
      const act=b.dataset.cq;
      if(act==='hub'||act==='quiz'||act==='result')go(act);
      else if(act==='next'){st.pos=Math.min(TOPICS.length-1,st.pos+1);save();go('quiz');}
      else if(act==='prev'){st.pos=Math.max(0,st.pos-1);save();go('quiz');}
      else if(act==='finish')finish();
      else if(act==='restart'){if(confirm('למחוק את כל התשובות ולהתחיל מחדש? הציונים הקודמים נשמרים.')){st={answers:{},pos:0,done:null,history:st.history};save();go('quiz');}}
    });
    // Arrow keys move inside a group of options, as in a radio group.
    box.addEventListener('keydown',e=>{
      const opt=e.target.closest('.cq-opt');if(!opt||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      const all=[...opt.parentNode.children],i=all.indexOf(opt),step=e.key==='ArrowLeft'||e.key==='ArrowDown'?1:-1;
      e.preventDefault();all[(i+step+all.length)%all.length].focus();
    });
    window.addEventListener('anav:content-view',e=>{if(e.detail?.area==='content'&&!box.innerHTML)draw();});
    draw();
  })();

  // Whole-site backup (v074): one JSON file with every area, each part in the format that area's own backup already uses,
  // so a part can also be restored from that area's own menu. Nothing is restored before every part has been checked,
  // and before restoring, a backup of what is here now is downloaded.
  const SiteBackup=(()=>{
    const FORMAT='anav-site-backup',BOARDS_KEY='anav.dashboards.v1';
    // v088: the ANAV file. The same format, version 1, with one more optional part, "extras": the savings plan of the
    // calculators and the screen preferences, so a file opened on the phone shows the same place. Older files open as before,
    // and older versions of the site ignore the extra part.
    const PLANNER_KEY='anav.allocation.planner.v1',PREFS=['anav.budget.ui.v1','anav.ui.v1','anav.shell.v1','anav.home.v1','anav.settings.v1','anav.quiz.v1'];
    const isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
    const today=()=>new Date().toISOString().slice(0,10);
    const readKey=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(_){return null;}};
    const validBoards=s=>!!s&&typeof s==='object'&&Array.isArray(s.boards)&&s.boards.length>0&&s.boards.every(b=>b&&typeof b.id==='string'&&Array.isArray(b.widgets));
    function collect(){
      const at=new Date().toISOString();
      return {format:FORMAT,version:1,exportedAt:at,
        calculators:{kind:'finance-calculators-backup',createdAt:at,data:snapshot()},
        portfolio:InvestAPI?{format:'anav-portfolio-backup',version:1,exportedAt:at,portfolio:InvestAPI.pf,market:InvestAPI.mk}:null,
        budget:BudgetAPI?{format:'anav-budget-backup',version:1,exportedAt:at,budget:BudgetAPI.state}:null,
        dashboards:readKey(BOARDS_KEY),extras:extras()};
    }
    function extras(){
      const prefs={};for(const k of PREFS){const v=readKey(k);if(isObj(v))prefs[k]=v;}
      const planner=readKey(PLANNER_KEY);
      return {planner:isObj(planner)?planner:null,prefs};
    }
    const blobOf=data=>new Blob([JSON.stringify(data,null,1)],{type:'application/json'});
    function save(data,name){
      const url=URL.createObjectURL(blobOf(data));
      const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();
      setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1000);
    }
    // On a phone the file goes to the share sheet (Files, Drive, WhatsApp to oneself...). Where that is not offered, it downloads.
    const touch=()=>typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
    async function backup(){
      const data=collect(),name='ANAV-'+today()+'.anav',sig=BackupReminder.mark(localStorage);
      // v135: the home page reminds a week after the last file. A share that was cancelled is not a file.
      const done=text=>{BackupReminder.saved(localStorage,data.exportedAt,sig);window.dispatchEvent(new CustomEvent('anav:backup-saved'));return text;};
      if(touch()&&typeof File==='function'&&navigator.canShare){
        const file=new File([blobOf(data)],name,{type:'application/json'});
        if(navigator.canShare({files:[file]})){
          try{await navigator.share({files:[file],title:name});return done('קובץ ANAV נשמר');}
          catch(err){if(err&&err.name==='AbortError')return 'השמירה בוטלה';}
        }
      }
      save(data,name);return done('קובץ ANAV ירד: '+name);
    }
    // Check every part first; a part that is missing is left as it is here.
    function check(d){
      if(d?.format!==FORMAT||d.version!==1)throw Error('זה לא קובץ ANAV');
      const out={};
      const c=d.calculators;
      if(c){if(c.kind!=='finance-calculators-backup'||c.data?.version!==1||!c.data.values)throw Error('חלק המחשבונים בקובץ לא תקין');out.calculators=true;}
      if(d.portfolio){if(!InvestAPI)throw Error('אזור ההשקעות לא נטען');out.portfolio=InvestAPI.restoreBackup(d.portfolio,'check');}
      if(d.budget){if(!BudgetAPI)throw Error('אזור התקציב לא נטען');out.budget=BudgetAPI.restoreBackup(d.budget,'check');}
      if(d.dashboards){if(!validBoards(d.dashboards))throw Error('חלק הלוחות בקובץ לא תקין');out.dashboards=d.dashboards.boards.length;}
      // The extras are only taken when they look right; a wrong one is skipped, not a reason to refuse the file.
      const x=d.extras;
      if(isObj(x)){if(isObj(x.planner)&&Array.isArray(x.planner.items))out.planner=true;if(isObj(x.prefs)&&PREFS.some(k=>isObj(x.prefs[k])))out.prefs=true;}
      if(!Object.keys(out).length)throw Error('אין בקובץ נתונים לשחזור');
      return out;
    }
    function describe(o){
      return [o.calculators?'המחשבונים':'',
        o.portfolio?'תיק ההשקעות ('+o.portfolio.transactions+' פעולות)':'',
        o.budget?'ניהול התקציב ('+o.budget.months+' חודשים, '+o.budget.rows+' חיובים)':'',
        o.dashboards?'לוחות הגרפים ('+o.dashboards+')':'',
        o.planner?'תכנון החיסכון':'',o.prefs?'העדפות התצוגה':''].filter(Boolean).join(', ');
    }
    function restore(d){
      const parts=check(d);
      const when=typeof d.exportedAt==='string'&&!isNaN(Date.parse(d.exportedAt))?new Date(d.exportedAt).toLocaleString('he-IL',{dateStyle:'short',timeStyle:'short'}):'';
      if(!confirm('לפתוח את הקובץ'+(when?' מ־'+when:'')+'?\nבקובץ: '+describe(parts)+'.\nהנתונים האלה באתר יוחלפו. לפני כן יירד קובץ של מה שיש עכשיו.'))return null;
      save(collect(),'ANAV-before-open-'+today()+'.anav');
      if(parts.calculators){
        undoGroup++;saveState();undoHistory.push(lastCommitted);if(undoHistory.length>maxUndo)undoHistory.shift();
        restoring=true;
        try{restoreSnapshot(d.calculators.data);lastCommitted=JSON.stringify(snapshot());refreshAllAfterRestore();}
        finally{restoring=false;}
        saveState();setUndoState();
      }
      if(parts.portfolio)InvestAPI.restoreBackup(d.portfolio,'apply');
      if(parts.budget)BudgetAPI.restoreBackup(d.budget,'apply');
      if(parts.dashboards){
        // The boards screen takes a copy written by "another tab" (v074), so the same path is used here.
        try{localStorage.setItem(BOARDS_KEY,JSON.stringify(d.dashboards));window.dispatchEvent(new StorageEvent('storage',{key:BOARDS_KEY}));}catch(_){}
      }
      // v135: what is here now is what the file holds, so the file counts as this device's backup, with the file's own time.
      // Only for a file with every record that is kept here; a part of one leaves the older data without a backup.
      const whole=parts.portfolio&&parts.budget&&when;
      const marked=()=>{if(whole)BackupReminder.saved(localStorage,d.exportedAt);window.dispatchEvent(new CustomEvent('anav:backup-saved'));};
      // The savings plan and the preferences are read when the page loads, so they are written last and the page loads again.
      if(parts.planner||parts.prefs){
        try{
          if(parts.planner)localStorage.setItem(PLANNER_KEY,JSON.stringify(d.extras.planner));
          if(parts.prefs)for(const k of PREFS)if(isObj(d.extras.prefs[k]))localStorage.setItem(k,JSON.stringify(d.extras.prefs[k]));
        }catch(_){}
        marked();
        setTimeout(()=>location.reload(),1500);
        return 'נפתח: '+describe(parts)+'. הדף נטען מחדש…';
      }
      marked();
      return 'נפתח: '+describe(parts);
    }
    // Menu items: data-act="site-backup" / "site-restore" in the three data menus. The areas ignore these acts.
    const input=document.createElement('input');
    // No "accept": on iPhone a file type it does not know (.anav) would be greyed out. The content is checked instead.
    Object.assign(input,{type:'file',hidden:true});input.id='siteRestoreFile';
    input.setAttribute('aria-label','בחירת קובץ ANAV');
    document.body.appendChild(input);
    let say=t=>alert(t);
    function speaker(el){
      if(el.closest('#invMenu'))return t=>InvestAPI.toast(t);
      if(el.closest('#budMenu'))return t=>BudgetAPI.toast(t);
      return t=>{q('saveStatus').textContent=t;};
    }
    document.addEventListener('click',e=>{
      const el=e.target.closest('[data-act="site-backup"],[data-act="site-restore"]');if(!el)return;
      say=speaker(el);
      if(el.dataset.act==='site-backup'){const s=say;backup().then(s,err=>s('השמירה נכשלה: '+(err.message||err)));}
      else input.click();
    });
    input.addEventListener('change',async()=>{
      const f=input.files[0];input.value='';if(!f)return;
      try{const msg=restore(JSON.parse(await f.text()));if(msg)say(msg);}
      catch(err){say('הפתיחה נכשלה: '+(err.message||'קובץ לא תקין'));}
    });
    return {collect,check,FORMAT};
  })();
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

  // v090 · Phones: the header folds away while a screen of the investments, the budget or home is scrolled down, and comes back
  // on the way up or at the top. The selected tab is kept in view in the row of tabs, which scrolls sideways there.
  (function(){
    const app=q('financeApp');if(!app||typeof matchMedia!=='function')return;
    const phone=matchMedia('(max-width:760px)'),chrome=app.querySelector('.frame-chrome');
    const last=new WeakMap();
    function measure(){if(chrome&&!app.classList.contains('is-compact'))app.style.setProperty('--chrome-h',(chrome.offsetHeight+4)+'px');}
    // Folding changes the height of the screen below, and so its scroll position (most of all at the end of a page, where the
    // position is clamped). Those moves are not the user's: for a moment after a fold they are only recorded, not acted on.
    let calmUntil=0;
    function set(on){
      if(app.classList.contains('is-compact')===on)return;
      if(on)measure();app.classList.toggle('is-compact',on);calmUntil=performance.now()+380;
    }
    function onScroll(e){
      const el=e.target;if(!phone.matches||!el.matches||!el.matches('.invest-stage,.home-stage,.content-stage'))return;
      const y=el.scrollTop,was=last.get(el)??0;last.set(el,y);
      if(performance.now()<calmUntil)return;
      if(y<24){set(false);return;}
      if(y>was+6&&y>70)set(true);
      else if(y<was-28)set(false);
    }
    document.addEventListener('scroll',onScroll,true);
    // Another area or view starts at its own top: the header shows again.
    const show=()=>{set(false);calmUntil=performance.now()+450;};   // the place a tab returns to is not a scroll by the user
    function keepTab(nav){
      if(!phone.matches||!nav)return;
      const on=nav.querySelector('[aria-selected="true"]');if(!on)return;
      const n=nav.getBoundingClientRect(),b=on.getBoundingClientRect();
      if(b.left<n.left+20||b.right>n.right-20)nav.scrollBy({left:(b.left+b.width/2)-(n.left+n.width/2),behavior:'smooth'});
    }
    for(const ev of ['anav:budget-view','anav:invest-view','anav:home-view'])window.addEventListener(ev,()=>{show();requestAnimationFrame(()=>{keepTab(q('budgetTabs'));keepTab(q('investTabs'));});});
    phone.addEventListener?.('change',()=>{show();measure();});
    // v103: on the narrowest phones the calculator tabs scroll too; the one chosen is brought into view.
    // v106: the whole slot, so its "⋯" (at the slot's end) is in view too; and also when the page opens on that tab.
    const keepCalcTab=()=>{
      const l=q('tabList'),on=l?.querySelector('.tab[aria-selected="true"]');
      if(on&&l.scrollWidth>l.clientWidth+1)(on.closest('.tab-slot')||on).scrollIntoView({inline:'nearest',block:'nearest',behavior:'instant'});
    };
    q('tabList')?.addEventListener('click',()=>setTimeout(keepCalcTab,200));   // v117: after the fade-out, when the tab is chosen
    requestAnimationFrame(keepCalcTab);
    measure();
  })();

  // v106 · The phone's own bars (status bar on top, navigation bar below) take the app's frame colour (--edge, which
  // follows the area and the calculator's colour) through <meta name="theme-color">. On phones the page behind the
  // app takes it too (--sys-bar, 99-mobile.css), so no beige strip sits between a bar and the app; browsers that draw
  // their bottom bar in the page's colour match as well.
  (()=>{
    const app=q('financeApp'),meta=document.querySelector('meta[name="theme-color"]');
    if(!app||!meta)return;
    const probe=document.createElement('i');probe.hidden=true;
    const hex=v=>Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0');
    // A computed colour is 'rgb(r, g, b)' or, from color-mix, 'color(srgb r g b)'.
    function toHex(css){
      let m=/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(css);
      if(m)return '#'+[m[1],m[2],m[3]].map(x=>hex(Number(x)/255)).join('');
      m=/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(css);
      return m?'#'+[m[1],m[2],m[3]].map(x=>hex(Number(x))).join(''):null;
    }
    let last='';
    function paint(){
      app.append(probe);probe.style.color='var(--edge, #e9e1d5)';
      const color=toHex(getComputedStyle(probe).color);probe.remove();
      if(!color||color===last)return;
      // v120: every theme-color tag, the one for a phone in dark mode too (index.html), takes the colour.
      last=color;for(const m of document.querySelectorAll('meta[name="theme-color"]'))m.setAttribute('content',color);
      document.documentElement.style.setProperty('--sys-bar',color);
    }
    new MutationObserver(()=>requestAnimationFrame(paint)).observe(app,{attributes:true,attributeFilter:['data-area','data-theme','style','class']});
    paint();
  })();

  // v095 · Moving between tabs. Each tab of the investments and the budget keeps its own place in the page: going back to a
  // list finds it where it was, and a tab opened for the first time starts at its top (before, it took the place of the tab
  // before it). The view that opens fades in briefly, unless the system asks for less motion.
  (function(){
    const AREAS={budget:{app:q('budgetApp'),ev:'anav:budget-view'},invest:{app:q('investApp'),ev:'anav:invest-view'}};
    const places={};
    for(const [name,a] of Object.entries(AREAS)){
      if(!a.app)continue;
      const stage=a.app.querySelector('.invest-stage');if(!stage)continue;
      const shown=()=>a.app.querySelector('.invest-view:not([hidden])')?.dataset.view||null;
      let view=shown(),moving=false;
      // While a view is being changed, the scroll that comes from the change itself is not a place to remember.
      stage.addEventListener('scroll',()=>{if(view&&!moving&&!a.app.hidden)places[name+'|'+view]=stage.scrollTop;},{passive:true});
      window.addEventListener(a.ev,e=>{
        if(e.detail?.area!==name||a.app.hidden)return;
        const next=shown();if(!next)return;
        const fresh=next!==view,y=places[name+'|'+next]||0;view=next;moving=true;
        // The view was drawn by now (its own listener came first); its place is set once the layout is done.
        requestAnimationFrame(()=>{
          if(fresh||Math.abs(stage.scrollTop-y)>2)stage.scrollTop=y;
          setTimeout(()=>{moving=false;},120);
          // v117: the fade of a view is made where the view is changed (98-area-shell.js: out, then in); a second one
          // here, from .35, was the flash.
        });
      });
    }
  })();
  // v143 · The bold look (neo-brutalism): thick frames, hard offset shadows, colour blocks, a spring in every press.
  // It is the default from v143. The calm look of v128–v142 stays one choice away (⚙ → סגנון → רגוע) and is what
  // s.look==='calm' gives: html.ui-brutal is simply not set, so 99-brutal.css does nothing and the page is exactly v142.
  // Everything the person picks is in anav.settings.v1 with the other preferences (and so in the whole-site backup):
  //   look:'calm' | absent (bold) · pal: palette id · fText / fNum: font ids · bw: frame px · off: shadow px · rad: corner px
  //   tilt: false | absent (v144: the sticker of the result and the counts on tabs lean; boxes are always straight) · pat: 'none'|'dots'|'grid'|'lines'|'diag' | absent (the palette's own) · colors: {bg,hero,pop,accent,shadow}
  // Applied on <html> as --b-* variables, .ui-brutal, .b-tilt and data-b-pattern (99-brutal.css reads them).
  // A colour the person picks gets its text colour worked out here (black or white, whichever reads better), so a light
  // hero gets dark words and a dark button white ones.
  const Look=(()=>{
    const PALETTES=[
      {id:'classic',name:'קלאסי',bg:'#ffe14d',card:'#ffffff',line:'#111111',hero:'#5b46e0',pop:'#ffe14d',accent:'#e8451e',tiles:['#ffffff','#b8f2d6','#ffc2dd','#c9e4ff'],pat:'none'},
      {id:'mint',name:'מנטה ופוקסיה',bg:'#b8f2d6',card:'#ffffff',line:'#111111',hero:'#ff5fa2',pop:'#ffe14d',accent:'#ff3d8b',tiles:['#ffe14d','#ffffff','#9dd8ff','#ffb13b'],pat:'dots'},
      {id:'mono',name:'שחור, לבן ואדום',bg:'#ededed',card:'#ffffff',line:'#111111',hero:'#111111',pop:'#e4002b',accent:'#e4002b',tiles:['#ffffff','#ffffff','#ffffff','#e4e4e4'],pat:'none'},
      {id:'electric',name:'כחול חשמלי',bg:'#2e5bff',card:'#ffffff',line:'#111111',hero:'#c6ff3d',pop:'#c6ff3d',accent:'#ff4d2e',tiles:['#ffffff','#c6ff3d','#ffffff','#ffb8e0'],pat:'none'},
      {id:'soft',name:'פסטל רך',bg:'#e4dbff',card:'#fffdf7',line:'#2a2340',hero:'#ffd6a5',pop:'#cdefd9',accent:'#7a5cfa',tiles:['#cdefd9','#ffe3ee','#d9ecff','#fff2b3'],pat:'none'},
      {id:'night',name:'לילה',bg:'#161616',card:'#fff8e7',line:'#111111',shadow:'#c6ff3d',hero:'#2b2b2b',pop:'#c6ff3d',accent:'#ff5fa2',tiles:['#c6ff3d','#5ce1e6','#ff8cc0','#ffb13b'],pat:'grid'},
      {id:'grid',name:'דף משבצות',bg:'#fbfbf6',card:'#ffffff',line:'#111111',hero:'#ff7a00',pop:'#fff06a',accent:'#2e5bff',tiles:['#fff06a','#9df0c4','#ffb4c8','#a9d1ff'],pat:'grid'},
      // v146: the house palette and the default. Its values are the design spec's: card #fff6e2, rows #fffdf8, ink #2b1d0e,
      // secondary text #6b5a43 (on cream) and #3f3122 (on brown); gold only to highlight.
      {id:'kraft',name:'קרטון',bg:'#c9a46b',card:'#fff6e2',row:'#fffdf8',line:'#2b1d0e',muted:'#6b5a43',hero:'#2b1d0e',pop:'#f3d28b',accent:'#c2261e',tiles:['#fff6e2','#fff6e2','#fff6e2','#fff6e2'],pat:'diag'}
    ];
    // v146: the kraft palette comes first in the dialog, being the default
    PALETTES.unshift(PALETTES.pop());
    // Hebrew families from Google Fonts (the CSP allows fonts.googleapis.com and fonts.gstatic.com). A display face has one
    // weight, so it is offered only for figures and titles. Heebo is already loaded by index.html.
    const FONTS=[
      {id:'rubik',name:'Rubik',family:'Rubik',q:'Rubik:wght@400;500;600;700;800',text:true},
      {id:'heebo',name:'Heebo',family:'Heebo',q:'',text:true},
      {id:'assistant',name:'Assistant',family:'Assistant',q:'Assistant:wght@400;500;600;700;800',text:true},
      {id:'varela',name:'Varela Round',family:'Varela Round',q:'Varela+Round',text:true},
      {id:'plex',name:'IBM Plex',family:'IBM Plex Sans Hebrew',q:'IBM+Plex+Sans+Hebrew:wght@400;500;600;700',text:true},
      {id:'secular',name:'Secular One',family:'Secular One',q:'Secular+One'},
      {id:'suez',name:'Suez One',family:'Suez One',q:'Suez+One'},
      {id:'karantina',name:'Karantina',family:'Karantina',q:'Karantina:wght@400;700'},
      {id:'bellefair',name:'Bellefair',family:'Bellefair',q:'Bellefair'},
      {id:'mono',name:'Plex Mono',family:'IBM Plex Mono',q:'IBM+Plex+Mono:wght@500;600;700'}
    ];
    const PATTERNS=[['none','חלק'],['dots','נקודות'],['grid','משבצות'],['lines','שורות'],['diag','פסים']];
    const KNOBS=[
      ['bw','מסגרת',[[2,'דקה'],[3,'רגילה'],[4,'עבה'],[5,'עבה מאוד']]],
      ['off','צל',[[0,'בלי'],[3,'קצר'],[5,'רגיל'],[8,'ארוך']]],
      ['rad','פינות',[[0,'ישרות'],[6,'קטנות'],[10,'בינוניות'],[20,'עגולות']]]
    ];
    const COLOR_KEYS=[['bg','רקע'],['hero','תוצאה ראשית'],['pop','הדגשה'],['accent','כפתור ראשי'],['shadow','צל']];
    const DEF={pal:'kraft',fText:'rubik',fNum:'rubik',bw:3,off:5,rad:20};
    const hex=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v.toLowerCase():null;
    const pick=(v,list,d)=>list.some(x=>x[0]===v)?v:d;
    const pal=s=>PALETTES.find(p=>p.id===s.pal)||PALETTES[0];
    const font=(id,d)=>FONTS.find(f=>f.id===id)||FONTS.find(f=>f.id===d);
    const stack=f=>"'"+f.family+"','Heebo','Noto Sans Hebrew','Segoe UI',Arial,sans-serif";
    // Relative luminance, and the text colour (near-black or white) with the higher contrast on it.
    function lum(h){const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2];}
    const onColor=h=>{const L=lum(h);return (L+.05)/.0549>=1.05/(L+.05)?'#111111':'#ffffff';};
    // The settings as they are used: every value checked, so a hand-edited or old file cannot break the page.
    function resolve(s){
      const p=pal(s),own=s.colors&&typeof s.colors==='object'?s.colors:{};
      const c={bg:hex(own.bg)||p.bg,hero:hex(own.hero)||p.hero,pop:hex(own.pop)||p.pop,accent:hex(own.accent)||p.accent,shadow:hex(own.shadow)||p.shadow||p.line};
      const num=(k,list)=>{const v=Number(s[k]);return list.some(x=>x[0]===v)?v:DEF[k];};
      return {on:s.look!=='calm',p,c,
        fText:font(s.fText,DEF.fText),fNum:font(s.fNum,DEF.fNum),
        bw:num('bw',KNOBS[0][2]),off:num('off',KNOBS[1][2]),rad:num('rad',KNOBS[2][2]),
        tilt:!!s.tilt,/* v144: stickers only; boxes stay straight. v146: straight unless chosen */pat:pick(s.pat,PATTERNS,p.pat),ownAccent:!!hex(own.accent)};
    }
    const loaded=new Set(['heebo']);
    function loadFonts(list){
      const need=list.filter(f=>f.q&&!loaded.has(f.id));if(!need.length)return;
      need.forEach(f=>loaded.add(f.id));
      const l=document.createElement('link');l.rel='stylesheet';
      l.href='https://fonts.googleapis.com/css2?'+need.map(f=>'family='+f.q).join('&')+'&display=swap';
      document.head.append(l);
    }
    function apply(root,s){
      const r=resolve(s);
      root.classList.toggle('ui-brutal',r.on);
      root.classList.toggle('b-tilt',r.on&&r.tilt);
      const names=['--b-bg','--b-card','--b-line','--b-ink','--b-hero','--b-hero-ink','--b-pop','--b-pop-ink','--b-accent','--b-on-accent','--b-shc','--b-bw','--b-off','--b-r','--b-font','--b-num-font','--b-on-bg','--b-row','--b-muted-own','--b-area-own','--b-on-area-own'];
      if(!r.on){names.concat([1,2,3,4].flatMap(i=>['--b-t'+i,'--b-t'+i+'-ink'])).forEach(n=>root.style.removeProperty(n));delete root.dataset.bPattern;return r;}
      const v={'--b-bg':r.c.bg,'--b-on-bg':onColor(r.c.bg),'--b-card':r.p.card,'--b-line':r.p.line,'--b-ink':r.p.line,'--b-hero':r.c.hero,'--b-hero-ink':onColor(r.c.hero),
        '--b-pop':r.c.pop,'--b-pop-ink':onColor(r.c.pop),'--b-accent':r.c.accent,'--b-on-accent':onColor(r.c.accent),'--b-shc':r.c.shadow,
        '--b-bw':r.bw+'px','--b-off':r.off+'px','--b-r':r.rad+'px','--b-font':stack(r.fText),'--b-num-font':stack(r.fNum)};
      r.p.tiles.forEach((t,i)=>{v['--b-t'+(i+1)]=t;v['--b-t'+(i+1)+'-ink']=onColor(t);});
      // v146: rows of tables, secondary text, and the primary button (the area's colour, unless the person chose one)
      if(r.p.row)v['--b-row']=r.p.row;
      if(r.p.muted)v['--b-muted-own']=r.p.muted;
      if(r.ownAccent){v['--b-area-own']=r.c.accent;v['--b-on-area-own']=onColor(r.c.accent);}
      for(const n of ['--b-row','--b-muted-own','--b-area-own','--b-on-area-own'])if(!(n in v))root.style.removeProperty(n);
      for(const [k,val] of Object.entries(v))root.style.setProperty(k,val);
      root.dataset.bPattern=r.pat;
      loadFonts([r.fText,r.fNum]);
      return r;
    }

    // The style parts of the settings dialog. Every control is a <button> (or a colour <input>) with data-look-*.
    // v146: the dialog is split into topics (98-settings.js); `part` is one of them: 'mode' (bold or calm), 'palette'
    // (the palette and one's own colours), 'type' (fonts) and 'shape' (frame, shadow, corners, stickers, texture).
    // Without a part, all of them in one (as until v145).
    function controls(s,esc,part){
      const r=resolve(s);
      const choice=(attrs,on,label)=>'<button type="button" class="set-choice'+(on?' is-on':'')+'" '+attrs+' aria-pressed="'+on+'">'+label+'</button>';
      const row=(label,inner,cls,note)=>'<div class="set-row'+(cls?' '+cls:'')+'"><div class="set-label">'+label+(note?'<small>'+note+'</small>':'')+'</div>'+inner+'</div>';
      if(!part)return ['mode','palette','type','shape'].map(p=>controls(s,esc,p)).join('');
      if(part==='mode'){
        const card=(mode,on,title,text)=>'<button type="button" class="look-mode look-mode-'+mode+(on?' is-on':'')+'" data-look-mode="'+mode+'" aria-pressed="'+on+'">'
          +'<span class="look-mode-art" aria-hidden="true"><i></i><i></i><i></i></span><b>'+title+'</b><span>'+text+'</span></button>';
        return '<section class="set-sec look-sec"><h3>מראה</h3><p class="set-note">אפשר לחזור בכל רגע למראה הרגוע, כמו שהיה עד גרסה 142. הנתונים לא משתנים.</p>'
          +'<div class="look-modes">'+card('bold',r.on,'מודגש','מסגרות חומות, צללים קשים וצבע לכל אזור')+card('calm',!r.on,'רגוע (הקודם)','משטחים שקטים, קווים דקים ובלי צללים')+'</div></section>';
      }
      if(!r.on)return '<section class="set-sec look-sec"><p class="set-note look-only">'+({palette:'ערכות הצבעים',type:'הגופנים',shape:'הצורה'}[part]||'')+' שייכים למראה המודגש.</p>'
        +'<button type="button" class="set-reset" data-look-mode="bold">מעבר למראה המודגש</button></section>';
      let h='<section class="set-sec look-sec">';
      if(part==='type'){
        loadFonts(FONTS);   // the font buttons show each family in itself
        const fontRow=(label,key,cur,list)=>'<div class="set-row"><div class="set-label">'+label+'</div><div class="look-fonts" role="group" aria-label="'+label+'">'
          +list.map(f=>'<button type="button" class="look-font'+(f.id===cur.id?' is-on':'')+'" data-look-font="'+key+'" data-v="'+f.id+'" aria-pressed="'+(f.id===cur.id)+'" style="font-family:'+esc(stack(f))+'"><b>אבג 123</b><span>'+esc(f.name)+'</span></button>').join('')+'</div></div>';
        return h+'<h3>גופנים</h3>'+fontRow('גופן לטקסט','fText',r.fText,FONTS.filter(f=>f.text))+fontRow('גופן למספרים ולכותרות','fNum',r.fNum,FONTS)+'</section>';
      }
      if(part==='shape'){
        h+='<h3>צורה</h3>';
        for(const [k,label,opts] of KNOBS)h+=row(label,'<div class="set-choices">'+opts.map(([v,t])=>choice('data-look-k="'+k+'" data-v="'+v+'"',r[k]===v,t)).join('')+'</div>','set-inline');
        h+=row('מדבקות','<div class="set-choices">'+choice('data-look-tilt="0"',!r.tilt,'ישרות')+choice('data-look-tilt="1"',r.tilt,'מוטות')+'</div>','set-inline',null);
        h+=row('מרקם הרקע','<div class="set-choices">'+PATTERNS.map(([v,t])=>choice('data-look-pat="'+v+'"',r.pat===v,t)).join('')+'</div>','set-inline');
        return h+'</section>';
      }
      h+='<h3>ערכת צבעים</h3><div class="set-row"><div class="look-pals" role="group" aria-label="ערכת צבעים">'
        +PALETTES.map(p=>{const on=p.id===r.p.id;
          return '<button type="button" class="look-pal'+(on?' is-on':'')+'" data-look-pal="'+p.id+'" aria-pressed="'+on+'" style="--lp-bg:'+p.bg+';--lp-card:'+p.card+';--lp-line:'+p.line+';--lp-hero:'+p.hero+';--lp-pop:'+p.pop+';--lp-accent:'+p.accent+';--lp-shadow:'+(p.shadow||p.line)+'">'
            +'<span class="look-pal-art" aria-hidden="true"><i class="lp-hero"></i><i class="lp-tile"></i><i class="lp-tile lp-pop"></i><i class="lp-btn"></i></span><span class="look-pal-name">'+esc(p.name)+'</span></button>';}).join('')+'</div></div>';
      h+='<div class="set-row"><div class="set-label">צבעים משלך<small>הכפתור הראשי בצבע משלך מחליף את צבע האזור</small></div><div class="look-colors">'
        +COLOR_KEYS.map(([k,l])=>'<label class="look-color"><input type="color" data-look-color="'+k+'" value="'+r.c[k]+'"><span>'+l+'</span></label>').join('')
        +'<button type="button" class="set-reset look-colors-reset" data-look-colors-reset'+(s.colors&&Object.keys(s.colors).length?'':' disabled')+'>חזרה לצבעי הערכה</button></div></div>';
      return h+'</section>';
    }
    // A press in the section: changes s and says what kind of change it was ('look' for the switch of looks), or null.
    function handle(b,s){
      const d=b.dataset;
      if(d.lookMode){if(d.lookMode==='calm')s.look='calm';else delete s.look;return 'look';}
      if(d.lookPal){s.pal=d.lookPal;delete s.colors;delete s.tilt;delete s.pat;return 'style';}
      if(d.lookFont&&FONTS.some(f=>f.id===d.v)){s[d.lookFont==='fNum'?'fNum':'fText']=d.v;return 'style';}
      if(d.lookK&&KNOBS.some(k=>k[0]===d.lookK)){s[d.lookK]=Number(d.v);return 'style';}
      if(d.lookTilt){s.tilt=d.lookTilt==='1';return 'style';}
      if(d.lookPat){s.pat=pick(d.lookPat,PATTERNS,'none');return 'style';}
      if('lookColorsReset' in d){delete s.colors;return 'style';}
      return null;
    }
    function input(el,s){
      const k=el.dataset.lookColor,v=hex(el.value);
      if(!COLOR_KEYS.some(c=>c[0]===k)||!v)return false;
      s.colors={...(s.colors&&typeof s.colors==='object'?s.colors:{}),[k]:v};return true;
    }
    return {PALETTES,FONTS,resolve,apply,controls,handle,input,onColor};
  })();

  // Keep fields compact, and give each press a short effect at its pointer position.
  (function(){
    const root=document.documentElement,app=q('financeApp');
    if(!app)return;
    const live=()=>root.classList.contains('ui-brutal')&&typeof motionAllowed==='function'&&motionAllowed();
    // v145: the fields share the height of the column (the page does not scroll). When they get short (many fields, a
    // low screen) the column is marked tight, and the bold sheet draws a thinner track, knob and value box (b-tight).
    const body=q('controlsBody');
    if(body&&typeof ResizeObserver==='function'){
      // in at under 60px, out only above 66px: the tight look's smaller gap makes the fields a little taller, and the
      // margin keeps the two from flipping each other
      const tight=()=>{if(root.classList.contains('phone-lite')||innerWidth<1051){body.classList.remove('b-tight');return;}const f=[...body.children].find(x=>x.classList.contains('field')&&x.offsetHeight);const h=f?f.offsetHeight:99,on=body.classList.contains('b-tight');
        if(!on&&h<60)body.classList.add('b-tight');else if(on&&h>66)body.classList.remove('b-tight');};
      const ro=new ResizeObserver(tight);
      const watch=()=>[...body.children].forEach(x=>ro.observe(x));
      watch();ro.observe(body);
      new MutationObserver(watch).observe(body,{childList:true});
    }

    const PRESS='button:not(:disabled),[role="tab"],a.invest-btn,.stat';
    document.addEventListener('pointerdown',e=>{
      if(e.button!==0||!live())return;
      const t=e.target.closest(PRESS);
      if(!t||!(t.closest('#financeApp')||t.closest('.tool-overlay,.inv-overlay,.schedule-overlay'))||t.closest('.range-control,.pos-ladder,svg'))return;
      const box=document.createElement('span');box.className='b-sparks';box.setAttribute('aria-hidden','true');
      box.style.left=e.clientX+'px';box.style.top=e.clientY+'px';
      for(let i=0;i<4;i++){const p=document.createElement('i');p.style.setProperty('--a',(i*90+12)+'deg');p.style.setProperty('--d','15px');box.append(p);}
      document.body.append(box);setTimeout(()=>box.remove(),380);
    },true);

  })();
  // v111 · Settings for the whole app (⚙ in the header, on every screen and size). In one place:
  //  · the colour of each area (calculators, investments, budget): the frame and, in investments and the budget, the
  //    accent too; "ברירת מחדל" returns the area's own colour;
  //  · the colour of each calculator: the same bank and rule as the palette (12-color-palette.js), and a colour that
  //    another calculator has is swapped with it;
  //  · the phone version (light or full, the key of 98-phone-lite.js), motion (normal or reduced) and the strip of
  //    indices in the header (desktop).
  // v143: the style (bold or calm), its palette, fonts, frame, shadow, corners, tilt and background: 98-look.js (Look), shown
  // first in this dialog. s.look==='calm' is the look of v142.
  // v129: the look, full or clean (html.ui-clean, 99-liquid-switch.css): the same tools, fewer things on show at once.
  // Chosen with the switch at the left end of the header or here; s.view==='clean'.
  // Stored in localStorage anav.settings.v1 ({areas:{calc,invest,budget}: tone id, motion:'calm', market:'hide', view:'clean'}); the
  // calculators' colours stay in the calculators' state (mirvach.finance.calculators.v1) as before. The whole-site
  // backup carries anav.settings.v1 with the other preferences (98-site-backup.js).
  (function(){
    const root=document.documentElement,KEY='anav.settings.v1',PHONE_KEY='anav.phone.full.v1';
    const AREA_LIST=[['calc','מחשבונים','#8e2350'],['invest','השקעות','#3c7d52'],['budget','ניהול תקציב','#3a64a0']];
    const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    function read(){try{const v=JSON.parse(localStorage.getItem(KEY)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(e){return {};}}
    function write(s){try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){}}
    const tone=id=>accentBank.find(t=>t.id===id)||null;

    // The chosen colours go on <html> as variables and classes; 99-settings.css gives them to #financeApp per area.
    function apply(){
      const s=read(),areas=s.areas&&typeof s.areas==='object'?s.areas:{};
      for(const [area] of AREA_LIST){
        const t=tone(areas[area]);
        root.classList.toggle('has-ambient-'+area,!!t);
        if(t){root.style.setProperty('--user-ambient-'+area,t.dark);root.style.setProperty('--user-soft-'+area,t.soft);}
        else{root.style.removeProperty('--user-ambient-'+area);root.style.removeProperty('--user-soft-'+area);}
      }
      root.classList.toggle('calm-motion',s.motion==='calm');
      root.classList.toggle('hide-market',s.market==='hide');
      root.classList.toggle('ui-clean',s.view==='clean');
      root.dataset.currency=s.currency==='USD'?'USD':'ILS';
      Look.apply(root,s);   // v143: the bold look and its palette, fonts and shape (98-look.js)
      for(const b of document.querySelectorAll('#viewMode [data-view]')){const on=(b.dataset.view==='clean')===(s.view==='clean');b.setAttribute('aria-checked',String(on));b.tabIndex=on?0:-1;}
      // The phone's bars follow the frame (98-mobile.js watches the app's attributes): a change of style tells it.
      const app=q('financeApp');if(app)app.style.setProperty('--settings-rev',String((Number(app.style.getPropertyValue('--settings-rev'))||0)+1));
    }
    apply();
    // v133 · A change of look is one cross-fade of the page through a soft blur (99-liquid-switch.css, html.look-vt). Both looks
    // have one geometry (v133), so nothing moves under the fade. Without View Transitions, or with reduced motion, it is a cut.
    let lookRun=null;
    function lookShift(change){
      if(typeof document.startViewTransition!=='function'||!motionAllowed()||document.documentElement.classList.contains('nav-vt')){change();return;}
      lookRun?.skipTransition?.();
      root.classList.add('look-vt');
      const run=lookRun=document.startViewTransition(change);
      run.finished.catch(()=>{}).then(()=>{if(lookRun===run){lookRun=null;root.classList.remove('look-vt');}});
    }

    const phoneFull=()=>{try{return localStorage.getItem(PHONE_KEY)==='1';}catch(e){return false;}};
    const order=()=>(typeof tabOrder!=='undefined'&&Array.isArray(tabOrder)?tabOrder:defaultOrder).filter(t=>defaultOrder.includes(t));
    const swatch=(t,on,attrs)=>'<button type="button" class="set-swatch'+(on?' is-on':'')+'" '+attrs+' aria-pressed="'+on+'" title="'+esc(t.name)+'" style="--sw:'+t.dark+';--sw-soft:'+t.soft+'"><i aria-hidden="true"></i><span>'+esc(t.name)+'</span></button>';

    // The dialog, in the frame of the other tool dialogs (.tool-overlay, .tool-dialog).
    const overlay=document.createElement('div');
    overlay.className='tool-overlay settings-overlay';overlay.id='settingsOverlay';overlay.hidden=true;
    overlay.innerHTML='<section class="tool-dialog settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">'
      +'<header class="tool-head"><div><h2 id="settingsTitle">הגדרות</h2><p>מראה, צבעים, גופנים, צורה ותצוגה. נשמר בדפדפן הזה ובקובץ ANAV.</p></div>'
      +'<button type="button" class="tool-close" data-settings-close aria-label="סגירה">×</button></header>'
      +'<div class="tool-content settings-body" id="settingsBody"></div></section>';
    document.body.append(overlay);
    const body=overlay.querySelector('#settingsBody');
    let opener=null;

    function render(){
      const s=read(),areas=s.areas||{};
      const areaRows=AREA_LIST.map(([area,label,def])=>{
        const cur=areas[area]||'';
        return '<div class="set-row"><div class="set-label">'+esc(label)+'</div><div class="set-swatches" role="group" aria-label="צבע '+esc(label)+'">'
          +'<button type="button" class="set-swatch set-default'+(cur?'':' is-on')+'" data-area="'+area+'" data-tone="" aria-pressed="'+!cur+'" style="--sw:'+def+'"><i aria-hidden="true"></i><span>ברירת מחדל</span></button>'
          +accentBank.map(t=>swatch(t,cur===t.id,'data-area="'+area+'" data-tone="'+t.id+'"')).join('')+'</div></div>';
      }).join('');
      const sheetRows=order().map(tab=>'<div class="set-row"><div class="set-label">'+esc(tabLabels[tab]||tab)+'</div><div class="set-swatches" role="group" aria-label="צבע '+esc(tabLabels[tab]||tab)+'">'
        +accentBank.map(t=>swatch(t,tabColors[tab]===t.id,'data-sheet="'+tab+'" data-tone="'+t.id+'"')).join('')+'</div></div>').join('');
      const choice=(name,val,on,label)=>'<button type="button" class="set-choice'+(on?' is-on':'')+'" data-'+name+'="'+val+'" aria-pressed="'+on+'">'+label+'</button>';
      const inline=(label,note,inner)=>'<div class="set-row set-inline"><div class="set-label">'+label+(note?'<small>'+note+'</small>':'')+'</div><div class="set-choices">'+inner+'</div></div>';
      // v146: one topic at a time, chosen in the list at the side (on a phone, a row at the top).
      const panel={
        look:Look.controls(s,esc,'mode'),
        colors:Look.controls(s,esc,'palette')
          +'<section class="set-sec"><h3>צבע לכל אזור</h3><p class="set-note">צבע המסגרת והסרגלים של הטלפון. בהשקעות ובתקציב גם צבע הכפתורים במראה הרגוע.</p>'+areaRows+'</section>'
          +'<section class="set-sec"><h3>צבע לכל מחשבון</h3><p class="set-note">צבע שכבר שייך למחשבון אחר עובר אליו בהחלפה.</p>'+sheetRows+'</section>',
        type:Look.controls(s,esc,'type'),
        shape:Look.controls(s,esc,'shape'),
        display:'<section class="set-sec"><h3>תצוגה</h3>'
          +inline('מטבע תצוגה','הסכומים המחושבים מוצגים במטבע הנבחר. שדות הזנה ועסקאות נשארים במטבע המקורי.',choice('currency','ILS',s.currency!=='USD','₪ שקלים')+choice('currency','USD',s.currency==='USD','$ דולרים'))
          +'<p class="set-note">שער התצוגה: דולר אחד = '+(CurrencyView.rate()?.toFixed(4)||'—')+' ₪, לפי שדה ״שער דולר״ במחשבון הפוזיציה. זו המרה לתצוגה בלבד.</p>'
          +inline('מראה במחשב','נקי: אותם כלים, פחות פרטים בבת אחת',choice('view','full',s.view!=='clean','מלא')+choice('view','clean',s.view==='clean','נקי'))
          +inline('גרסת הטלפון','רק במכשיר הזה',choice('phone','lite',!phoneFull(),'מקוצרת')+choice('phone','full',phoneFull(),'מלאה'))
          +inline('פס המדדים בכותרת','',choice('market','show',s.market!=='hide','מוצג')+choice('market','hide',s.market==='hide','מוסתר'))
          +'</section><section class="set-sec"><h3>תנועה</h3>'
          +inline('תנועה ואנימציות','מופחתת: בלי מעברים וקפיצות',choice('motion','on',s.motion!=='calm','רגילה')+choice('motion','calm',s.motion==='calm','מופחתת'))
          +'</section><section class="set-sec"><h3>איפוס</h3><p class="set-note">מחזיר את המראה, הצבעים והתצוגה לברירת המחדל. הנתונים עצמם לא נמחקים.</p>'
          +'<button type="button" class="set-reset" data-settings-reset>החזרת כל ההגדרות לברירת המחדל</button></section>'
      };
      body.innerHTML='<div class="set-layout"><nav class="set-nav" role="tablist" aria-label="נושאי ההגדרות" aria-orientation="vertical">'
        +TOPICS.map(([id,label,note,icon])=>'<button type="button" role="tab" id="setTab-'+id+'" aria-controls="setPanel" data-set-topic="'+id+'" aria-selected="'+(id===topic)+'" tabindex="'+(id===topic?0:-1)+'">'
          +'<svg viewBox="0 0 20 20" aria-hidden="true">'+icon+'</svg><span><b>'+label+'</b><small>'+note+'</small></span></button>').join('')
        +'</nav><div class="set-panel" id="setPanel" role="tabpanel" aria-labelledby="setTab-'+topic+'">'+panel[topic]+'</div></div>';
    }
    // v146 · The topics of the dialog: [id, name, what is in it, icon].
    const TOPICS=[
      ['look','מראה','מודגש או רגוע','<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14"/>'],
      ['colors','צבעים','ערכה, צבעים משלך, אזורים','<circle cx="10" cy="10" r="7"/><circle cx="7.5" cy="8" r="1.2"/><circle cx="12.5" cy="8" r="1.2"/><circle cx="8" cy="12.5" r="1.2"/>'],
      ['type','גופנים','טקסט ומספרים','<path d="M4 16L9 4h2l5 12M6.5 11h7"/>'],
      ['shape','צורה','מסגרת, צל, פינות ורקע','<rect x="3" y="3" width="11" height="11" rx="2"/><path d="M17 7v10H7"/>'],
      ['display','תצוגה ותנועה','מחשב, טלפון, אנימציות, איפוס','<rect x="2.5" y="4" width="15" height="10" rx="1.5"/><path d="M7 17h6M10 14v3"/>']
    ];
    let topic='look';
    function open(from){opener=from||document.activeElement;render();overlay.hidden=false;document.body.classList.add('schedule-open');overlay.querySelector('[data-settings-close]').focus();}
    function close(){overlay.hidden=true;document.body.classList.remove('schedule-open');opener?.focus?.();}

    function setSheet(tab,id){
      if(!defaultOrder.includes(tab)||!tone(id)||tabColors[tab]===id)return;
      const owner=defaultOrder.find(t=>t!==tab&&tabColors[t]===id);
      if(owner)tabColors[owner]=tabColors[tab];   // the two calculators trade colours, so each keeps one of its own
      tabColors[tab]=id;
      applyTabAccent();if(typeof renderPalette==='function'&&!q('paletteOverlay')?.hidden)renderPalette();
      renderResults();saveState();
    }
    body.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.dataset.setTopic){topic=b.dataset.setTopic;render();body.querySelector('#setTab-'+topic)?.focus();body.querySelector('.set-panel').scrollTop=0;return;}
      const s=read();
      const kind=Look.handle(b,s);
      if(kind){write(s);if(kind==='look')lookShift(apply);else apply();}
      else if(b.dataset.area){s.areas={...(s.areas||{})};if(b.dataset.tone)s.areas[b.dataset.area]=b.dataset.tone;else delete s.areas[b.dataset.area];write(s);apply();}
      else if(b.dataset.sheet)setSheet(b.dataset.sheet,b.dataset.tone);
      else if(b.dataset.motion){s.motion=b.dataset.motion==='calm'?'calm':undefined;write(s);apply();}
      else if(b.dataset.market){s.market=b.dataset.market==='hide'?'hide':undefined;write(s);apply();}
      else if(b.dataset.currency){s.currency=b.dataset.currency==='USD'?'USD':undefined;write(s);apply();renderResults();window.dispatchEvent(new Event('anav:currency-display'));}
      else if(b.dataset.view){setView(b.dataset.view);}
      else if(b.dataset.phone){
        try{localStorage.setItem(PHONE_KEY,b.dataset.phone==='full'?'1':'0');}catch(err){}
        window.dispatchEvent(new StorageEvent('storage',{key:PHONE_KEY}));   // 98-phone-lite.js applies it
      }
      else if('settingsReset' in b.dataset){
        write({});apply();window.dispatchEvent(new Event('anav:currency-display'));
        try{localStorage.removeItem(PHONE_KEY);}catch(err){}
        window.dispatchEvent(new StorageEvent('storage',{key:PHONE_KEY}));
        Object.assign(tabColors,defaultTabColors);applyTabAccent();renderResults();saveState();
      }
      else return;
      const pane=()=>body.querySelector('.set-panel'),y=pane()?.scrollTop||0;render();if(pane())pane().scrollTop=y;
    });
    // the list of topics: arrows move between them (up / down; on a phone's row, left / right)
    body.addEventListener('keydown',e=>{
      const t=e.target.closest('[data-set-topic]');if(!t)return;
      const ids=TOPICS.map(x=>x[0]),i=ids.indexOf(t.dataset.setTopic),step={ArrowDown:1,ArrowUp:-1,ArrowLeft:1,ArrowRight:-1}[e.key];
      if(!step)return;e.preventDefault();topic=ids[(i+step+ids.length)%ids.length];render();body.querySelector('#setTab-'+topic)?.focus();
    });
    // v143: a colour of one's own follows the picker live; the dialog is drawn again only when the picker closes.
    body.addEventListener('input',e=>{if(!e.target.matches('[data-look-color]'))return;const s=read();if(Look.input(e.target,s)){write(s);apply();}});
    body.addEventListener('change',e=>{if(!e.target.matches('[data-look-color]'))return;const pane=()=>body.querySelector('.set-panel'),y=pane()?.scrollTop||0;render();if(pane())pane().scrollTop=y;});
    overlay.querySelector('[data-settings-close]').addEventListener('click',close);
    overlay.addEventListener('pointerdown',e=>{if(e.target===overlay)close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden){e.preventDefault();close();}});
    window.addEventListener('storage',e=>{if(e.key===KEY){apply();renderResults();window.dispatchEvent(new Event('anav:currency-display'));}});
    let shownRate=CurrencyView.rate();
    window.addEventListener('anav:finance-state-changed',()=>{const rate=CurrencyView.rate();if(rate!==shownRate){shownRate=rate;window.dispatchEvent(new Event('anav:currency-display'));}});

    // v129 · The look: full or clean. One choice, two places (this dialog and the switch in the header).
    function setView(v){const s=read();s.view=v==='clean'?'clean':undefined;write(s);lookShift(apply);}
    const state=document.querySelector('#financeApp .frame-state');
    if(state&&!q('viewMode')){
      const sw=document.createElement('div');
      sw.className='view-mode';sw.id='viewMode';sw.setAttribute('role','radiogroup');sw.setAttribute('aria-label','מראה');
      sw.innerHTML='<button type="button" role="radio" data-view="full" title="כל הפרטים על המסך">מלא</button><button type="button" role="radio" data-view="clean" title="אותם כלים, פחות פרטים בבת אחת">נקי</button>';
      sw.addEventListener('click',e=>{const b=e.target.closest('[data-view]');if(b)setView(b.dataset.view);});
      sw.addEventListener('keydown',e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();const v=read().view==='clean'?'full':'clean';setView(v);sw.querySelector('[data-view="'+v+'"]').focus();
      });
      state.append(sw);apply();
    }

    // ⚙ in the header, at the end of the row of the logo and the area switch.
    const row=document.querySelector('#financeApp .frame-identity');
    if(row&&!q('settingsBtn')){
      const gear=document.createElement('button');
      gear.type='button';gear.id='settingsBtn';gear.className='settings-btn';
      gear.setAttribute('aria-label','הגדרות');gear.title='הגדרות: סגנון, צבעים, תצוגה ותנועה';gear.setAttribute('aria-haspopup','dialog');
      gear.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M18.93 9.39L22 9.97L22 14.03L18.93 14.61L18.74 15.05L20.5 17.64L17.64 20.5L15.05 18.74L14.61 18.93L14.03 22L9.97 22L9.39 18.93L8.95 18.74L6.36 20.5L3.5 17.64L5.26 15.05L5.07 14.61L2 14.03L2 9.97L5.07 9.39L5.26 8.95L3.5 6.36L6.36 3.5L8.95 5.26L9.39 5.07L9.97 2L14.03 2L14.61 5.07L15.05 5.26L17.64 3.5L20.5 6.36L18.74 8.95Z M12 8.6a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8Z"/></svg>';
      gear.addEventListener('click',()=>open(gear));
      row.append(gear);
    }
  })();
  // v109 · The phone version is for work on the go: on phones (≤760px) html.phone-lite keeps the everyday screens and hides
  // the deep ones. Calculators: data, results and chart (no notebook, scenarios, full reset or colour picker). Investments:
  // log, allocation and performance. Budget: this month, all charges and insights. Nothing is deleted or turned off: the
  // hidden screens keep their data, and "גרסה מלאה" in the menu of each area brings everything back on this device
  // (localStorage anav.phone.full.v1). The layout itself is in 99-phone-lite.css; the number of fields on a page in
  // applyViewportLayout (98-fixed-screen.js).
  (function(){
    const root=document.documentElement,app=q('financeApp');
    if(!app||typeof matchMedia!=='function')return;
    const phone=matchMedia('(max-width:760px)'),KEY='anav.phone.full.v1';
    const pocket=q('calcDock'),pocketHome=pocket?.parentNode,pocketNext=pocket?.nextSibling;
    const LITE_VIEWS={invest:['log','holdings','performance'],budget:['month','charges','insights']};
    const full=()=>{try{return localStorage.getItem(KEY)==='1';}catch(e){return false;}};
    const isLite=()=>phone.matches&&!full();
    // A screen that the light version hides is never the one on show: the first screen that it keeps opens instead.
    function keepToShown(){
      if(!isLite())return;
      // v111: the data are always on screen, under the results; the top shows the results or the chart.
      const panel=document.body.dataset.screenPanel;
      if(panel==='notes'||panel==='inputs')document.querySelector('#screenViews [data-screen-panel="summary"]')?.click();
      for(const [area,views] of Object.entries(LITE_VIEWS)){
        const tabs=[...document.querySelectorAll('[data-'+area+'-view]')];
        const on=tabs.find(b=>b.getAttribute('aria-selected')==='true');
        if(on&&!views.includes(on.dataset[area+'View']))tabs.find(b=>b.dataset[area+'View']===views[0])?.click();
      }
    }
    const labels=()=>{for(const b of document.querySelectorAll('.phone-full-toggle'))b.textContent=full()?'גרסה מקוצרת לטלפון':'גרסה מלאה';};
    function fitAreaLabels(){
      const narrow=isLite()&&innerWidth<=360;
      for(const [area,longName,shortName] of [['calc','מחשבונים','חישוב'],['invest','השקעות','תיק'],['budget','ניהול תקציב','תקציב']]){
        const button=document.querySelector('#areaSwitch [data-area-target="'+area+'"]');
        if(button)button.textContent=narrow?shortName:longName;
      }
    }
    function placePocket(on){
      if(!pocket||!pocketHome)return;
      if(on){if(pocket.parentNode!==app)app.append(pocket);}
      else{
        if(pocket.classList.contains('is-open'))openCalc(false);
        if(pocket.parentNode!==pocketHome)pocketHome.insertBefore(pocket,pocketNext);
      }
    }
    if(pocket)new MutationObserver(()=>{
      if(document.body.classList.contains('schedule-open')&&pocket.classList.contains('is-open'))openCalc(false);
    }).observe(document.body,{attributes:true,attributeFilter:['class']});
    function apply(){
      const on=isLite();
      placePocket(on);
      if(root.classList.contains('phone-lite')!==on){
        root.classList.toggle('phone-lite',on);
        if(typeof applyViewportLayout==='function')applyViewportLayout();
        if(typeof renderResults==='function')requestAnimationFrame(()=>renderResults());
      }
      labels();fitAreaLabels();keepToShown();
      if(typeof applyShown==='function')applyShown();
    }
    // The switch sits at the end of the menu of each area; it is shown on phones only (.menu-phone).
    function addToggle(list){
      if(!list||list.querySelector('.phone-full-toggle'))return;
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','menuitem');b.className='menu-phone phone-full-toggle';
      b.title='בטלפון: להציג את כל המסכים והכלים, או רק את מה שצריך בדרכים';
      b.addEventListener('click',e=>{
        e.stopPropagation();
        try{localStorage.setItem(KEY,full()?'0':'1');}catch(err){}
        list.hidden=true;
        list.closest('.data-menu,.invest-menu')?.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');
        apply();
      });
      const note=list.querySelector(':scope > .data-menu-note');
      note?list.insertBefore(b,note):list.append(b);
    }
    // v111 · The switch of the top of a calculator ("תוצאות | גרף"), above the results. It only presses the matching button
    // of #screenViews (hidden in the light version), so the view is kept and drawn by 98-fixed-screen.js as before.
    const work=document.querySelector('#contentLayout .workspace');
    if(work&&!work.querySelector(':scope > .lite-view-switch')){
      const sw=document.createElement('div');
      sw.className='lite-view-switch';sw.setAttribute('role','tablist');sw.setAttribute('aria-label','תצוגה עליונה');
      sw.innerHTML='<button type="button" role="tab" data-lite-view="summary">תוצאות</button><button type="button" role="tab" data-lite-view="chart">גרף</button>';
      work.prepend(sw);
      // v117: the top fades out, changes, and fades in while its height slides to the new one (the data below follow),
      // instead of a cut and a fade from nothing. The switch itself answers the tap at once.
      sw.addEventListener('click',e=>{
        const b=e.target.closest('[data-lite-view]');if(!b||b.getAttribute('aria-selected')==='true')return;
        for(const x of sw.children)x.setAttribute('aria-selected',String(x===b));
        const press=()=>document.querySelector('#screenViews [data-screen-panel="'+b.dataset.liteView+'"]')?.click();
        const top=()=>document.querySelector('#contentLayout .workspace>.results');
        if(typeof fadeSwap!=='function'){press();return;}
        fadeSwap('lite-view',top,()=>{const t=top(),h=t?t.getBoundingClientRect().height:0;foldOpen([t],press,new Map([[t,h]]));},top);
      });
      const sync=()=>{const p=document.body.dataset.screenPanel;for(const b of sw.children){const on=b.dataset.liteView===(p==='chart'?'chart':'summary');b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;}};
      new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['data-screen-panel']});
      sync();
    }
    addToggle(q('dataMenuList'));
    document.querySelectorAll('#investApp .invest-menu-list,#budgetApp .invest-menu-list').forEach(addToggle);
    // v120 · On the phone the user chooses what is on show: which calculators are in their row, and whether the investments and
    // the budget are in the row of areas (say, only the position calculator and the budget). Kept on this device only
    // (localStorage anav.phone.show.v1, the list of what is hidden), outside the saved data; the desktop and the full version
    // show everything. One thing at least stays. A hidden calculator or area that is on show gives way to the first one shown;
    // with no calculator left, the calculators' area goes from the row of areas too.
    const SHOW_KEY='anav.phone.show.v1';
    const hiddenSet=()=>{try{const v=JSON.parse(localStorage.getItem(SHOW_KEY)||'[]');return Array.isArray(v)?v.map(String):[];}catch(e){return [];}};
    const calcSlots=()=>[...document.querySelectorAll('#tabList>.tab-slot')];
    const areaBtn=k=>document.querySelector('#areaSwitch [data-area-target="'+k+'"]');
    function applyShown(){
      const off=isLite()?hiddenSet():[];
      const slots=calcSlots(),calcOn=slots.filter(s=>!off.includes(s.dataset.tab));
      for(const s of slots)s.classList.toggle('lite-off',off.includes(s.dataset.tab));
      const areaOff={calc:!calcOn.length,invest:off.includes('area:invest'),budget:off.includes('area:budget')};
      for(const [k,v] of Object.entries(areaOff))areaBtn(k)?.classList.toggle('lite-off',v);
      const on=document.querySelector('#tabList .tab[aria-selected="true"]');
      if(calcOn.length&&on&&off.includes(on.dataset.tab))calcOn[0].querySelector('.tab')?.click();
      const area=document.querySelector('#areaSwitch [aria-selected="true"]')?.dataset.areaTarget;
      if(area&&areaOff[area]){const next=['calc','invest','budget'].find(k=>!areaOff[k]);if(next)areaBtn(next)?.click();}
      fades();
    }
    function openShowSheet(){
      document.querySelector('.lite-show-sheet')?.remove();
      const off=hiddenSet(),items=[...calcSlots().map(s=>[s.dataset.tab,s.querySelector('.tab-label')?.textContent||s.dataset.tab]),['area:invest','השקעות'],['area:budget','ניהול תקציב']];
      const box=([k,label])=>`<label><input type="checkbox" value="${escapeHtml(k)}"${off.includes(k)?'':' checked'}><span>${escapeHtml(label)}</span></label>`;
      const sheet=document.createElement('div');
      sheet.className='lite-show-sheet';
      sheet.innerHTML='<div class="lite-show-card" role="dialog" aria-modal="true" aria-labelledby="liteShowTitle"><b id="liteShowTitle">מה יוצג בטלפון</b>'+
        '<small>רק במכשיר הזה. הנתונים של מה שמוסתר נשמרים.</small><p>מחשבונים</p><div class="lite-show-grid">'+items.slice(0,-2).map(box).join('')+
        '</div><p>אזורים</p><div class="lite-show-grid">'+items.slice(-2).map(box).join('')+'</div><button type="button" class="lite-show-done">סיום</button></div>';
      document.body.append(sheet);
      const boxes=[...sheet.querySelectorAll('input')];
      const guard=()=>{const n=boxes.filter(b=>b.checked).length;for(const b of boxes)b.disabled=b.checked&&n===1;};   // one stays
      sheet.addEventListener('change',()=>{
        try{localStorage.setItem(SHOW_KEY,JSON.stringify(boxes.filter(b=>!b.checked).map(b=>b.value)));}catch(e){}
        guard();applyShown();
      });
      guard();
      const close=()=>{if(!sheet.isConnected)return;const go=()=>sheet.remove();motionAllowed()?sheet.animate([{opacity:1},{opacity:0}],{duration:160}).finished.then(go,go):go();};
      sheet.addEventListener('click',e=>{if(e.target===sheet||e.target.closest('.lite-show-done'))close();});
      sheet.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
      if(motionAllowed()){sheet.animate([{opacity:0},{opacity:1}],{duration:180});sheet.firstChild.animate([{transform:'translateY(18px)'},{transform:'none'}],{duration:260,easing:'cubic-bezier(.22,1,.36,1)'});}
      sheet.querySelector('.lite-show-done').focus();
    }
    function addShowItem(list){
      if(!list||list.querySelector('.phone-show-pick'))return;
      const b=document.createElement('button');
      b.type='button';b.setAttribute('role','menuitem');b.className='menu-phone phone-show-pick';b.textContent='מה יוצג בטלפון';
      b.addEventListener('click',e=>{
        e.stopPropagation();list.hidden=true;
        list.closest('.data-menu,.invest-menu')?.querySelector('[aria-expanded]')?.setAttribute('aria-expanded','false');
        openShowSheet();
      });
      const t=list.querySelector('.phone-full-toggle');t?list.insertBefore(b,t):list.append(b);
    }
    addShowItem(q('dataMenuList'));
    document.querySelectorAll('#investApp .invest-menu-list,#budgetApp .invest-menu-list').forEach(addShowItem);
    for(const ev of ['anav:invest-view','anav:budget-view'])window.addEventListener(ev,()=>requestAnimationFrame(keepToShown));
    // The fields can be measured only while their panel is on show, so the page is laid out again when it comes back.
    q('screenViews')?.addEventListener('click',()=>requestAnimationFrame(()=>{keepToShown();if(isLite()&&typeof applyViewportLayout==='function')applyViewportLayout();}));
    // Back in the calculators, the chosen calculator is brought into view in its row.
    q('areaSwitch')?.addEventListener('click',()=>setTimeout(()=>{const on=q('tabList')?.querySelector('.tab[aria-selected="true"]');if(isLite()&&on)(on.closest('.tab-slot')||on).scrollIntoView({inline:'nearest',block:'nearest'});fades();},80));
    for(const ev of ['anav:invest-view','anav:budget-view'])window.addEventListener(ev,()=>setTimeout(fades,80));
    // v112: the row of calculators fades only on the side where tabs are hidden (99-phone-lite.css, data-fade).
    // v114: a field's slider opens under its row when the row is tapped (not its value, its "?" or its menu), one at a time;
    // the open one stays open when the calculator is drawn again.
    const body=q('controlsBody');let openKey='';
    const activeTab=()=>document.querySelector('#tabList .tab[aria-selected="true"]')?.dataset.tab||'';
    body?.addEventListener('click',e=>{
      if(!isLite())return;
      if(e.target.closest('input,select,textarea,.value-box,.range-control,.field-help,.field-mobile-menu,.pos-target-switch,.goal-options,.goal-lock-btn,[data-set-reset],[data-clear-reset],[data-rename-field]'))return;
      const f=e.target.closest('.field');if(!f||!f.querySelector('.range-control'))return;
      e.preventDefault();   // a tap on the name does not focus the hidden slider
      const open=!f.classList.contains('lite-open');
      // v117: the rows slide open and shut (their height), so the rows below move instead of jumping.
      const rows=[...new Set([...body.querySelectorAll('.field.lite-open'),f])];
      foldOpen(rows,()=>{
        for(const x of body.querySelectorAll('.field.lite-open'))x.classList.remove('lite-open');
        f.classList.toggle('lite-open',open);
      });
      openKey=open?activeTab()+'.'+f.dataset.field:'';
      if(open)reveal(f);else below();
    });
    // v119: no "עוד" any more: every field of a calculator is in one list that is scrolled with the finger (no scroll bar),
    // and the top keeps its own height. The fields that were behind "עוד" (.is-secondary) are always shown in the light
    // version (99-phone-lite.css). The list fades at its foot while there is more below it (data-below).
    const panelEl=body?.closest('.panel');
    function below(){if(!panelEl)return;const on=isLite()&&panelEl.scrollHeight-panelEl.clientHeight-panelEl.scrollTop>2;panelEl.toggleAttribute('data-below',on);}
    // Only the panel scrolls (scrollIntoView would also move its ancestors, which hide their overflow).
    function reveal(el){
      if(!panelEl||!el)return;
      // v117: rows slide open for 240ms; the place is measured once they are open.
      const wait=motionAllowed()?250:0;
      setTimeout(()=>requestAnimationFrame(()=>{
        const p=panelEl.getBoundingClientRect(),r=el.getBoundingClientRect(),pad=8;
        let d=0;if(r.bottom>p.bottom-pad)d=r.bottom-p.bottom+pad;if(r.top-d<p.top+pad)d=r.top-p.top-pad;
        if(Math.abs(d)>1)panelEl.scrollBy({top:d,behavior:motionAllowed()?'smooth':'auto'});
        setTimeout(below,350);below();
      }),wait);
    }
    panelEl?.addEventListener('scroll',below,{passive:true});
    window.addEventListener('resize',below);
    window.addEventListener('resize',fitAreaLabels);
    if(panelEl&&'ResizeObserver' in window)new ResizeObserver(()=>requestAnimationFrame(below)).observe(panelEl);
    // A calculator drawn again (another tab) starts at the top of its list.
    let listTab=activeTab();
    if(body)new MutationObserver(()=>{if(activeTab()!==listTab){listTab=activeTab();panelEl?.scrollTo({top:0});}requestAnimationFrame(below);}).observe(body,{childList:true});
    if(body)new MutationObserver(()=>{
      if(!openKey)return;
      const [tab,id]=openKey.split('.');
      if(tab!==activeTab()){openKey='';return;}
      const f=body.querySelector('.field[data-field="'+id+'"]');if(f&&!f.classList.contains('lite-open'))f.classList.add('lite-open');
    }).observe(body,{childList:true});
    // v113: the same for the views of investments and the budget.
    const rows=['tabList','investTabs','budgetTabs'].map(q).filter(Boolean);
    function fades(){
      for(const row of rows){
        if(!row.offsetWidth)continue;
        const x=Math.abs(row.scrollLeft),max=row.scrollWidth-row.clientWidth;   // RTL: 0 is the right end, the start
        const right=x>1,left=x<max-1;
        row.dataset.fade=right&&left?'both':right?'right':left?'left':'none';
      }
    }
    for(const row of rows){row.addEventListener('scroll',fades,{passive:true});row.addEventListener('click',()=>setTimeout(fades,120));}
    window.addEventListener('resize',fades);
    // v112: the results take their own height, so when they grow or shrink the fields are paged again to the room left.
    const top=document.querySelector('#contentLayout .workspace>.results');
    if(top&&'ResizeObserver' in window){
      let lastH=0,raf=0;
      // v117: while the top slides to a new height (a fold), the layout is redone once, when it stops.
      let settle=0;
      new ResizeObserver(()=>{
        if(!isLite())return;
        if(top.matches('[data-folding]')||top.querySelector('[data-folding]')){clearTimeout(settle);settle=setTimeout(()=>top.dispatchEvent(new Event('anav:settled')),260);return;}
        const h=Math.round(top.getBoundingClientRect().height);
        if(h===lastH)return;lastH=h;
        cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{if(typeof applyViewportLayout==='function')applyViewportLayout();fades();below();});
      }).observe(top);
      top.addEventListener('anav:settled',()=>{lastH=Math.round(top.getBoundingClientRect().height);if(typeof applyViewportLayout==='function')applyViewportLayout();fades();below();});
    }
    requestAnimationFrame(fades);
    phone.addEventListener?.('change',apply);
    window.addEventListener('storage',e=>{if(e.key===KEY)apply();});
    apply();
  })();
  // v133 · A switch of two choices answers a press anywhere on it. On the choice that is not on: that choice, as before. On the
  // one that is on, or on the switch between them: the other one, so there is no need to aim at the other half.
  // A switch is any element whose own children are exactly two choices (a button or a tab / radio with aria-selected,
  // aria-checked or aria-pressed) with exactly one of them on: the look (מלא | נקי), the two views on the phone, the ways of a
  // field (% | ₪, % | מחיר), the notes (משותף | לפי לשונית), the chips of the investments, the kind of a planned deposit and
  // the two-way rows of the settings. The press is caught on its way down (capture) and becomes a click on the other choice,
  // so every switch keeps its own handler. Only a press of the pointer: a click from the keyboard or from code (detail 0)
  // keeps its usual meaning.
  (function(){
    const CHOICE=':is(button,[role="tab"],[role="radio"]):is([aria-selected],[aria-checked],[aria-pressed])';
    const isOn=b=>['aria-selected','aria-checked','aria-pressed'].some(a=>b.getAttribute(a)==='true');
    function twoWay(group){
      if(!group||!group.children||group.children.length<2)return null;
      const items=[...group.children].filter(c=>c.matches(CHOICE));
      if(items.length!==2)return null;
      const on=items.filter(isOn);
      if(on.length!==1)return null;
      const other=items[items[0]===on[0]?1:0];
      if(other.disabled||other.hidden||other.getAttribute('aria-disabled')==='true')return null;
      return {on:on[0],other};
    }
    function pressOnSwitch(target){
      const choice=target.closest(CHOICE);
      if(choice)return {sw:twoWay(choice.parentElement),choice};
      for(let el=target,i=0;el&&i<2;el=el.parentElement,i++){const sw=twoWay(el);if(sw)return {sw,choice:null};}
      return {sw:null,choice:null};
    }
    document.addEventListener('click',event=>{
      if(event.button!==0||event.detail===0||event.defaultPrevented)return;
      const t=event.target instanceof Element?event.target:null;if(!t)return;
      const {sw,choice}=pressOnSwitch(t);
      if(!sw||(choice&&choice!==sw.on))return;
      event.preventDefault();event.stopPropagation();
      const hadFocus=sw.on===document.activeElement;
      sw.other.click();
      if(hadFocus&&sw.other.isConnected)sw.other.focus({preventScroll:true});
    },true);
  })();
  // Double click a slider, including its surrounding track, restores its factory default.
  controlList.addEventListener('dblclick',e=>{
    if(e.target.closest('.range-control')){const field=e.target.closest('.field');if(field){e.preventDefault();const id=field.dataset.field;changeValue(id,getResetPoint(active,id),'reset');}}
  });
  // Tap on help in mobile, focus/hover remains native on desktop.
  controlList.addEventListener('click',e=>{
    const btn=e.target.closest('.field-help');
    if(btn){e.preventDefault();controlList.querySelectorAll('.field-help').forEach(x=>{if(x!==btn)x.classList.remove('is-open')});btn.classList.toggle('is-open');}
  });
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.field-help'))controlList.querySelectorAll('.field-help.is-open').forEach(x=>x.classList.remove('is-open'));});

  // The mobile bottom summary appears only after the main result scrolls off screen.
  const mobileBar=document.querySelector('.mobile-summary');
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      mobileBar.classList.toggle('is-hidden',entries[0].isIntersecting);
    },{threshold:.15});
    observer.observe(document.querySelector('.hero-result'));
  }
  refreshTabLabels();
  applyTabOrder();
  setNotesCollapsed(notesCollapsed);
  if(!storageAvailable)q('notesSaveStatus').textContent='נשמר רק עד סגירת הדף';
  activate(active);
})();
