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
