
  // Broker import (v058): reads trade logs the site has never seen, from any broker, in Hebrew or English.
  // Files: .xlsx (read by ExcelImport), CSV/TSV in any delimiter and in UTF-8, UTF-16 or Windows-1255,
  // an HTML table saved as .xls, Excel 2003 XML, and Interactive Brokers statements with sections.
  // Everything runs in the browser and nothing is sent anywhere. Columns are recognised by header words, and the
  // guess is checked against the values themselves: dates parse, buy/sell words, quantity × price ≈ amount.
  // Every guess is shown to the user, who can change any column before anything is saved.
  const BrokerImport=(()=>{
    const E=PortfolioEngine;
    // ---------- text and value helpers ----------
    const txt=v=>v===null||v===undefined?'':String(v).replace(/[‎‏‪-‮﻿]/g,'').replace(/ /g,' ').trim();
    const low=v=>txt(v).toLowerCase().replace(/["'״׳`’]/g,'').replace(/[_\-.:/\\()[\]#*,;]/g,' ').replace(/\s+/g,' ').trim();
    const HEB=/[֐-׿]/;
    const r2=v=>Math.round(v*100)/100;
    function num(v){
      if(typeof v==='number')return Number.isFinite(v)?v:null;
      let s=txt(v);if(!s||s.length>30)return null;
      let neg=false;
      if(/^\(.*\)$/.test(s)){neg=true;s=s.slice(1,-1);}
      s=s.replace(/[₪$€£]|\b(usd|ils|nis|eur|gbp)\b|ש"?ח/gi,'').replace(/\s+/g,'');
      if(/^[+-]/.test(s)){if(s[0]==='-')neg=!neg;s=s.slice(1);}
      if(/-$/.test(s)){neg=!neg;s=s.slice(0,-1);}          // "123.45-" as some bank exports write it
      if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s))s=s.replace(/\./g,'').replace(',','.');   // 1.234,56
      else if(/^\d+,\d{1,2}$/.test(s))s=s.replace(',','.');                              // 12,5
      else s=s.replace(/,/g,'');
      if(!/^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s))return null;
      const n=Number(s);return Number.isFinite(n)?(neg?-n:n):null;
    }
    const MONTHS={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12};
    function iso(y,m,d){
      if(y<100)y+=2000;
      if(!(m>=1&&m<=12&&d>=1&&d<=31&&y>=1970&&y<=2100))return null;
      const s=y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
      return E.isDate(s)&&new Date(s+'T00:00:00Z').getUTCDate()===d?s:null;
    }
    // order: 'dmy' | 'mdy' | 'ymd' decides only the ambiguous a/b/yyyy form; the rest is unambiguous.
    function date(v,order){
      if(typeof v==='number'){
        if(v>20000&&v<80000)return new Date(Date.UTC(1899,11,30)+Math.floor(v)*864e5).toISOString().slice(0,10);
        if(Number.isInteger(v)&&v>=19700101&&v<=21001231)return iso(Math.floor(v/1e4),Math.floor(v/100)%100,v%100);
        return null;
      }
      const s=txt(v);if(!s)return null;
      let m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?=$|[\sT,;])/);if(m)return iso(+m[1],+m[2],+m[3]);
      m=s.match(/^(\d{4})(\d{2})(\d{2})(?=$|[\sT,;])/);if(m)return iso(+m[1],+m[2],+m[3]);
      m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?=$|[\sT,;])/);
      if(m)return order==='mdy'?iso(+m[3],+m[1],+m[2]):iso(+m[3],+m[2],+m[1]);
      m=s.match(/^(\d{1,2})[\s-]([a-z]{3})[a-z]*\.?[\s,-]+(\d{4}|\d{2})\b/i);if(m&&MONTHS[m[2].toLowerCase()])return iso(+m[3],MONTHS[m[2].toLowerCase()],+m[1]);
      m=s.match(/^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})\b/i);if(m&&MONTHS[m[1].toLowerCase()])return iso(+m[3],MONTHS[m[1].toLowerCase()],+m[2]);
      return null;
    }
    // What a row is, from its action text. Specific words are checked before generic ones ("dividend tax" is a tax).
    const CASH=new Set(['deposit','withdrawal','cash','dividend','tax','fee']);
    function sideOf(v){
      const s=low(v);if(!s)return null;
      if(/העברת ני|הפקדת ני|משיכת ני|קבלת ני|העברת ניירות|transfer of (shares|securities|positions)|position transfer|acats|journal(ed)? (shares|position)/.test(s))return 'transfer';
      if(/withholding|ניכוי מס|מס במקור|מס רווח|מס על|\btax\b|^מס( |$)/.test(s))return 'tax';
      if(/דיבידנד|dividend|\bdiv\b|חלוקת/.test(s))return 'dividend';
      if(/ריבית|interest/.test(s))return 'interest';
      if(/עמלה|עמלת|דמי משמרת|דמי ניהול|דמי טיפול|\bfees?\b|commission|custody/.test(s))return 'fee';
      if(/split|פיצול|ספליט|bonus|מניות הטבה|rights|זכויות|merger|מיזוג|spin ?off/.test(s))return 'corporate';
      if(/המרה|המרת|conversion|forex|currency exchange|fx trade/.test(s))return 'fx';
      if(/הפקדה|הפקדת|deposit|wire in|incoming|funding|cash in/.test(s))return 'deposit';
      if(/משיכה|משיכת|withdraw|wire out|outgoing|cash out/.test(s))return 'withdrawal';
      if(/\btransfer\b|moneylink|\bwire\b|\bach\b|^העברה( |$)|העברה בנקאית|העברה מהבנק|העברה לבנק/.test(s))return 'cash';
      if(/קני|^קנ$|^ק$|רכיש|\bbuy\b|bought|\bbot\b|purchase|^b$|open position|פתיחת פוזיציה|^long$/.test(s))return 'buy';
      if(/מכיר|^מכ$|^מ$|\bsell\b|\bsold\b|\bsld\b|^s$|\bsale\b|close position|position closed|סגירת פוזיציה/.test(s))return 'sell';
      return null;
    }
    function currencyOf(v){
      const s=low(v);if(!s||s.length>20)return null;
      if(/^(ila|אגורות|אג)$/.test(s))return 'ILA';
      if(/^(ils|nis|שח|ש ח|שקל|שקלים|₪|שקל חדש)$/.test(s)||/₪|שקל/.test(s))return 'ILS';
      if(/^(usd|us\$|\$|דולר|דולר ארהב|דולר ארה ב|דולר אמריקאי)$/.test(s)||/\$|דולר/.test(s))return 'USD';
      if(/יורו|euro|€/.test(s))return 'EUR';
      if(/לישט|£|pound/.test(s))return 'GBP';
      if(/^[a-z]{3}$/.test(s)&&/^(eur|gbp|cad|chf|jpy|aud|hkd|sek|nok|dkk|cny|sgd|nzd|mxn|zar|pln|try|inr|krw)$/.test(s))return s.toUpperCase();
      return null;
    }
    const ASSET=/^(stocks?|equit(y|ies)|etfs?|shares?|options?|equity and index options|futures?|forex|fx|crypto(currency)?|bonds?|cfds?|funds?|mutual funds?|warrants?|מני(ה|ות)|אג ח|אגח|קרן|קרנות|קרן נאמנות|תעודת סל|תעודות סל|אופצי(ה|ות)|כתבי אופציה|קריפטו|מק מ|מקמ|ני ע|מט ח)$/;
    const EXCH=/^(nasdaq|nyse|arca|amex|bats|iex|smart|island|tase|ta|lse|otc|pink|nasdaq gs|nasdaq gm|nasdaq cm|nyse arca|nyse american|תל אביב|בורסת תא|תא|ת א|ארהב|ארה ב|חול|חו ל|us)$/;
    const TICK=/^[A-Z][A-Z0-9]{0,5}([.\-/ ][A-Z0-9]{1,4})?$/;
    const isTicker=t=>TICK.test(t)&&!currencyOf(t)&&!sideOf(t)&&!ASSET.test(low(t))&&!EXCH.test(low(t))&&!/^(TOTAL|SUBTOTAL|N\/A|NA)$/.test(t);
    const looksLikeOption=s=>/\d{6}[CP]\d{5,8}$|\s\d{1,2}[A-Z]{3}\d{2}\s+\d+(\.\d+)?\s+[CP]$/.test(txt(s).toUpperCase());

    // ---------- what each column can be ----------
    // exact: whole header equals one of these. has: header contains it (a whole word, or any 4+ letter part).
    // no: header contains it, so it is not this role however the rest reads ("close price" is not the trade price).
    const ROLES={
      date:{label:'תאריך',exact:['date','trade date','tradedate','transaction date','execution date','exec date','date time','datetime','trade date time','time','activity date','run date','order date','תאריך','תאריך עסקה','תאריך ביצוע','תאריך פעולה','תאריך מסחר','תאריך תנועה','תאריך ושעה','מועד ביצוע','מועד'],has:['date','תאריך','מועד'],no:['settle','settlement','ערך','value date','expiry','expiration','פקיעה','report','דוח','update','עדכון','close date','סגירה','birth','לידה']},
      settle:{label:'תאריך ערך',exact:['settle date','settledate','settlement date','value date','תאריך ערך','יום ערך'],has:['settle','תאריך ערך','value date']},
      side:{label:'סוג פעולה',exact:['side','action','type','buy sell','buysell','b s','transaction type','trans type','operation','activity','activity type','trade type','סוג פעולה','פעולה','סוג','סוג תנועה','סוג עסקה','קניה מכירה','קנייה מכירה','ק מ','תיאור פעולה','תיאור תנועה','סוג הפעולה'],has:['action','side','פעולה','תנועה'],no:['order type','סוג פקודה','asset','נייר','נכס','מטבע','currency','instrument','security type','product','account','חשבון']},
      symbol:{label:'סימול',exact:['symbol','ticker','סימול','סימבול','טיקר','instrument symbol','stock symbol','ticker symbol'],has:['symbol','ticker','סימול','סימבול','טיקר'],no:['currency','מטבע','underlying']},
      name:{label:'שם נייר',exact:['name','security','security name','security description','description','instrument','instrument name','asset','asset name','stock','stock name','product','details','שם נייר','שם הנייר','נייר','נייר ערך','ניירות ערך','שם נייר ערך','שם ני ע','שם המניה','מניה','תיאור','תיאור נייר','שם','פירוט'],has:['name','security','description','instrument','נייר','שם','תיאור'],no:['account','חשבון','type','סוג','class','category','קטגוריה','מספר','number','id','isin','currency','מטבע','broker','exchange','בורסה','symbol','ticker','סימול']},
      secid:{label:'מספר נייר',exact:['isin','cusip','sedol','conid','security id','securityid','מספר נייר','מס נייר','מספר ני ע','מס ני ע','מספר ניירע','מספר נייר ערך','מס נייר ערך','קוד נייר','מספר בורסה'],has:['isin','cusip','מספר נייר','מס נייר','conid']},
      qty:{label:'כמות',exact:['quantity','qty','shares','units','no of shares','number of shares','filled','filled qty','כמות','כמות ניירות','כמות ני ע','יחידות','מספר יחידות','ע נ','ערך נקוב','נקוב','כמות מבוצעת','כמות שבוצעה'],has:['quantity','qty','shares','units','כמות'],no:['price','מחיר','שער','remaining','open','פתוחה','ordered','הוזמנה']},
      price:{label:'מחיר',exact:['price','t price','trade price','tradeprice','execution price','exec price','fill price','avg price','average price','price per share','unit price','rate','open rate','שער','שער ביצוע','מחיר','מחיר ביצוע','שער עסקה','שער קניה','שער קנייה','שער מכירה','שער הביצוע','מחיר ליחידה'],has:['price','שער','מחיר'],no:['c price','close','סגירה','market','שוק','current','נוכחי','limit','stop','last','אחרון','usd rate','fx','exchange rate','המרה','דולר','יציג','mtm','cost','עלות','basis','target','יעד']},
      fee:{label:'עמלה',exact:['fee','fees','commission','commissions','comm fee','comm','ib commission','ibcommission','commission fee','fees & comm','fees comm','brokerage','transaction fee','transaction fees','עמלה','עמלות','עמלת פעולה','עמלת ביצוע','עמלת קניה','עמלת קנייה','עמלת מכירה','עמלת ברוקר','דמי טיפול'],has:['fee','fees','commission','עמלה','עמלת','עמלות','comm'],no:['currency','מטבע','rate','%','אחוז']},
      amount:{label:'סכום',exact:['amount','proceeds','net amount','netamount','net cash','total','total amount','value','net','net proceeds','cash amount','amount usd','amount ils','תמורה','תמורה במטח','תמורה בשח','תמורה נטו','תמורה ברוטו','סכום','סכום פעולה','סכום כולל','סכום עסקה','סכום תנועה','סכום בשח','סכום במטח','סהכ','סה כ','סהכ לתשלום','שווי','שווי עסקה','חיוב זיכוי','סכום חיוב זיכוי'],has:['amount','proceeds','total','תמורה','סכום','סהכ'],no:['p l','pnl','profit','loss','רווח','הפסד','realized','basis','balance','יתרה','mtm','tax','מס','commission','fee','עמלה','units','percent','%','שווי שוק','market value','cost','עלות']},
      currency:{label:'מטבע',exact:['currency','ccy','curr','currencyprimary','currency primary','trade currency','מטבע','מטבע עסקה','מטבע נייר','מטבע פעולה','מטבע המסחר'],has:['currency','מטבע'],no:['commission','fee','עמלה','base','בסיס']},
      asset:{label:'סוג נייר',exact:['asset category','asset class','assetclass','asset type','instrument type','security type','type of security','product type','סוג נייר','סוג ני ע','סוג נכס','סוג מכשיר','אפיק','אפיק השקעה','class','category'],has:['asset','סוג נייר','סוג נכס','security type','instrument type']},
      exchange:{label:'בורסה',exact:['exchange','market','listing exchange','listingexchange','venue','בורסה','זירה','זירת מסחר','שוק'],has:['exchange','בורסה']},
      marker:{label:'סוג שורה',exact:['datadiscriminator','data discriminator','level of detail','levelofdetail'],has:[]}
    };
    const ROLE_ORDER=['date','side','symbol','name','secid','qty','price','fee','amount','currency','asset','exchange','settle','marker'];
    const NUMERIC=new Set(['qty','price','fee','amount']);
    const wordIn=(h,w)=>(' '+h+' ').includes(' '+w+' ')||(w.length>=4&&h.includes(w));
    function headerScore(role,h){
      if(!h||h.length>48)return 0;const d=ROLES[role];
      if(d.no&&d.no.some(w=>wordIn(h,w)))return -20;
      if(d.exact.includes(h))return 10;
      return d.has.some(w=>wordIn(h,w))?6:0;
    }

    // ---------- reading the values of one column ----------
    function profile(rows,ci){
      const p={n:0,num:0,neg:0,int:0,dates:0,side:0,cash:0,tick:0,cur:0,heb:0,text:0,sec:0,asset:0,exch:0,len:0,dm:0,md:0,distinct:new Set(),samples:[]};
      for(const r of rows){
        const v=r.cells[ci]?.v,t=txt(v);if(!t)continue;
        p.n++;if(p.samples.length<3&&!p.samples.includes(t))p.samples.push(t.length>28?t.slice(0,27)+'…':t);
        if(p.distinct.size<300)p.distinct.add(t);
        const d=date(v,'dmy')||date(v,'mdy'),x=num(v);
        if(d)p.dates++;
        if(typeof v==='string'){const m=t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.]\d{2,4}/);if(m){if(+m[1]>12&&+m[2]<=12)p.dm++;if(+m[2]>12&&+m[1]<=12)p.md++;}}
        if(x!==null&&!(typeof v==='string'&&d)){p.num++;if(x<0)p.neg++;if(Number.isInteger(x))p.int++;}
        const s=sideOf(t);if(s){p.side++;if(CASH.has(s))p.cash++;}
        if(isTicker(t))p.tick++;
        if(currencyOf(t)&&t.length<=12)p.cur++;
        if(HEB.test(t))p.heb++;
        if(x===null&&!d){p.text++;p.len+=t.length;}
        if(/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(t)||/^\d{5,9}$/.test(t))p.sec++;
        if(ASSET.test(low(t)))p.asset++;
        if(EXCH.test(low(t)))p.exch++;
      }
      return p;
    }
    function contentScore(role,p){
      if(!p.n)return -99;
      const r=k=>p[k]/p.n;
      switch(role){
        case 'date':case 'settle':return r('dates')>=.7?r('dates')*(p.num===p.n?6:10):-99;
        case 'side':return r('side')>=.5?r('side')*10:-99;
        case 'symbol':return r('tick')>=.6?r('tick')*8:r('text')>=.8?0:-99;
        case 'name':return r('text')>=.6&&r('side')<.5&&r('cur')<.5?(p.heb/p.n>.3?5:3)+(p.len/Math.max(1,p.text)>6?1:0):-99;
        case 'secid':return r('sec')>=.6?6:-99;
        case 'qty':return r('num')>=.6?3+(p.int/Math.max(1,p.num)>.8?2:0):-99;
        case 'price':return r('num')>=.6?3+(p.int/Math.max(1,p.num)<.7?1:0)-(p.neg?2:0):-99;
        case 'amount':return r('num')>=.6?3+(p.neg/Math.max(1,p.num)>.1?1:0):-99;
        case 'fee':return r('num')>=.6?2:-99;
        case 'currency':return r('cur')>=.7?9:-99;
        case 'asset':return r('asset')>=.6?8:-99;
        case 'exchange':return r('exch')>=.6?7:-99;
        case 'marker':return r('text')>=.8?0:-99;
      }
      return -99;
    }

    // ---------- finding the header row and the columns ----------
    function headerRoles(row){
      const roles=new Set();let strong=0,text=0;
      for(const c of row.cells){const h=low(c?.v);if(!h)continue;if(num(c.v)===null&&!date(c.v,'dmy'))text++;
        for(const role in ROLES){const s=headerScore(role,h);if(s>=6){roles.add(role);if(s>=10)strong++;}}}
      return {size:roles.size,score:roles.size+strong*.5,text};
    }
    function findHeader(sheet){
      let best=null;
      for(const r of sheet.rows.slice(0,80)){
        const x=headerRoles(r);
        if(x.size>=2&&x.text>=2&&(!best||x.score>best.score))best={n:r.n,score:x.score};
      }
      if(best)return best.n;
      // Header words the site does not know: the text row right above the first row that looks like data
      // (a date and at least two numbers) still names the columns.
      const rows=sheet.rows.slice(0,80);
      for(let i=1;i<rows.length;i++){
        const cells=rows[i].cells.map(c=>c?.v).filter(v=>txt(v));
        if(!cells.some(v=>date(v,'dmy')||date(v,'mdy'))||cells.filter(v=>num(v)!==null).length<2)continue;
        const prev=rows.slice(0,i).reverse().find(r=>r.cells.some(c=>txt(c?.v)));
        const pv=prev?prev.cells.map(c=>c?.v).filter(v=>txt(v)):[];
        if(prev&&pv.length>=Math.min(3,cells.length)&&pv.every(v=>num(v)===null&&!date(v,'dmy')&&!date(v,'mdy')))return prev.n;
        return null;
      }
      return null;
    }
    // Every ordered triple of numeric columns: in how many rows does |amount| ≈ quantity × price
    // (exactly, within a fee, or with the price in agorot)? The best triple outweighs header words.
    function tripleCheck(body,cols,roles){
      const skip=new Set([roles.date,roles.settle].filter(x=>x!==undefined));
      const nc=cols.filter(c=>c.p.n>=2&&c.p.num/c.p.n>=.6&&c.p.dates/c.p.n<.5&&!skip.has(c.index)).slice(0,20);
      if(nc.length<3)return null;
      const sample=body.slice(0,400).map(r=>nc.map(c=>num(r.cells[c.index]?.v)));
      let best=null;
      for(let a=0;a<nc.length;a++)for(let q=0;q<nc.length;q++)for(let p=0;p<nc.length;p++){
        if(a===q||a===p||q===p)continue;
        let tot=0,score=0;
        for(const v of sample){
          const Q=v[q],P=v[p],A=v[a];if(!Q||!P||!A)continue;tot++;
          const g=Math.abs(Q*P),M=Math.abs(A);
          const near=x=>Math.abs(M-x)<=Math.max(.05,M*.002)?1:Math.abs(M-x)<=Math.max(15,M*.03)?.8:0;
          score+=Math.max(near(g),near(g/100));
        }
        if(tot<2||score/tot<.7)continue;
        const qc=nc[q],pc=nc[p],ac=nc[a];
        let s=score/tot+.1*(qc.p.int/Math.max(1,qc.p.num))-.1*(pc.p.int/Math.max(1,pc.p.num))+(roles.qty===qc.index?.3:0)+(roles.price===pc.index?.3:0)+(roles.amount===ac.index?.3:0)-(pc.p.neg?.3:0);
        if(!best||s>best.s)best={s,qty:qc.index,price:pc.index,amount:ac.index};
      }
      return best;
    }
    function assign(cols){
      const pairs=[];
      for(const c of cols)for(const role of ROLE_ORDER){
        const hs=headerScore(role,c.h),cs=contentScore(role,c.p);
        if(cs<=-50||hs<0)continue;
        if(NUMERIC.has(role)&&hs===0)continue;          // numbers without a header word are placed by the triple check
        if(role==='marker'&&hs===0)continue;
        const s=hs+cs;if(s<5)continue;
        pairs.push({ci:c.index,role,s,hs});
      }
      pairs.sort((a,b)=>b.s-a.s||a.ci-b.ci);
      const roles={},used=new Set();
      for(const x of pairs){
        if(used.has(x.ci))continue;
        if(x.role==='fee'){if(roles.fee&&x.hs<10)continue;(roles.fee||(roles.fee=[])).push(x.ci);used.add(x.ci);continue;}
        if(roles[x.role]!==undefined)continue;
        roles[x.role]=x.ci;used.add(x.ci);
      }
      return roles;
    }
    function dropColumn(roles,ci){
      for(const k of Object.keys(roles)){
        if(Array.isArray(roles[k])){roles[k]=roles[k].filter(x=>x!==ci);if(!roles[k].length)delete roles[k];}
        else if(roles[k]===ci)delete roles[k];
      }
    }
    const roleOf=(roles,ci)=>{for(const [k,v] of Object.entries(roles||{}))if(Array.isArray(v)?v.includes(ci):v===ci)return k;return '';};
    function kindOf(roles){
      if(roles.date===undefined&&roles.settle===undefined)return null;
      if((roles.symbol!==undefined||roles.name!==undefined||roles.secid!==undefined)&&roles.qty!==undefined&&(roles.price!==undefined||roles.amount!==undefined))return 'trades';
      if(roles.amount!==undefined&&(roles.side!==undefined||roles.name!==undefined))return 'cash';
      return null;
    }

    // ---------- analysis of one sheet: header row, column roles, date order ----------
    // override: {headerRow?, roles?, dateOrder?, agorot?} chosen by the user (or saved from an earlier import).
    function analyze(sheet,override){
      const headerRow=override&&override.headerRow!==undefined?override.headerRow:findHeader(sheet);
      const head=headerRow?sheet.rows.find(r=>r.n===headerRow):null;
      let body=sheet.rows.filter(r=>r.n>(headerRow||0));
      // A second table further down (another header row) ends this one.
      const stop=body.findIndex((r,i)=>i>0&&headerRoles(r).size>=3&&headerRoles(r).text>=3);
      if(stop>0)body=body.slice(0,stop);
      body=body.filter(r=>r.cells.some(c=>txt(c?.v)));
      if(!body.length)return null;
      const width=Math.max(head?head.cells.length:0,...body.slice(0,300).map(r=>r.cells.length));
      const sample=body.slice(0,1500),cols=[];
      for(let i=0;i<width;i++){
        const header=head?txt(head.cells[i]?.v):'',p=profile(sample,i);
        if(!p.n&&!header)continue;
        cols.push({index:i,header,h:low(header),p});
      }
      const hebrew=cols.some(c=>HEB.test(c.header))||cols.filter(c=>c.p.heb>c.p.n/2).length>0;
      let roles,proof=null;
      if(override&&override.roles){roles=JSON.parse(JSON.stringify(override.roles));}
      else{
        roles=assign(cols);
        proof=tripleCheck(sample,cols,roles);
        if(proof){
          const own=roles.qty!==undefined&&roles.price!==undefined&&roles.amount!==undefined&&tripleCheck(sample,cols.filter(c=>[roles.qty,roles.price,roles.amount].includes(c.index)),roles);
          if(!own){for(const k of ['qty','price','amount']){dropColumn(roles,proof[k]);roles[k]=proof[k];}}
        }
      }
      const dc=cols.find(c=>c.index===(roles.date??roles.settle));
      let dateOrder=override?.dateOrder,ambiguous=false;
      if(!dateOrder){
        if(dc&&dc.p.dm&&!dc.p.md)dateOrder='dmy';
        else if(dc&&dc.p.md&&!dc.p.dm)dateOrder='mdy';
        else if(dc&&dc.p.md&&dc.p.dm)dateOrder=dc.p.dm>=dc.p.md?'dmy':'mdy';
        else{dateOrder=hebrew?'dmy':'mdy';ambiguous=!!dc&&[...dc.p.distinct].some(t=>/^\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}/.test(t));}
      }
      const kind=kindOf(roles);
      // Cash-only sheets are taken on their own only when the rows really read as deposits, dividends, fees…
      const cashy=kind==='cash'&&[roles.side,roles.name].some(ci=>{const c=cols.find(x=>x.index===ci);return c&&c.p.cash/c.p.n>=.5;});
      const sig=cols.map(c=>c.h).join('|')+'#'+width;
      return {mapping:{headerRow,roles,dateOrder,agorot:override?.agorot||'auto'},columns:cols.map(c=>({index:c.index,header:c.header,samples:c.p.samples})),
        body,hebrew,kind,ok:kind==='trades'||cashy,ambiguous,proof:!!proof,signature:sig};
    }

    // ---------- symbol and market of a row ----------
    function tickerFromName(name){
      const s=txt(name).toUpperCase();if(!s)return '';
      let m=s.match(/\(([A-Z][A-Z0-9.]{0,6})(?:\s+[A-Z]{2})?\)?\s*$/);if(m&&isTicker(m[1]))return m[1];
      m=s.match(/^([A-Z][A-Z0-9.]{0,6})\s*\(/);if(m&&isTicker(m[1]))return m[1];
      m=s.match(/^([A-Z][A-Z0-9.]{0,6})\s+(US|UN|UQ|UW)$/);if(m)return m[1];
      return isTicker(s)?s:'';
    }
    function resolveSymbol(symText,nameText,secText){
      let hint=null,name=nameText;
      const s=txt(symText);
      if(s){
        let u=s.toUpperCase();
        if(/\.TA$|:TASE$|\s(IT|TA)$/.test(u)){hint='TASE';u=u.replace(/\.TA$|:TASE$|\s(IT|TA)$/,'');}
        u=u.replace(/\/(USD|USDT|ILS|EUR)$/,'').replace(/\s+(US|UN|UQ|UW|UA|UR|UP)(\s+EQUITY)?$/,'').replace(/\.US$/,'').trim().replace(/\s+/g,'.');
        if(/^\d{4,9}$/.test(u))return {symbol:u,hint:'TASE'};
        if(/^[A-Z][A-Z0-9.\-]{0,11}$/.test(u))return {symbol:E.cleanSymbol(u),hint};
        if(!name)name=s;
      }
      const t=tickerFromName(name);if(t)return {symbol:t,hint};
      const sc=txt(secText).toUpperCase();
      if(/^\d{4,9}$/.test(sc))return {symbol:sc,hint:'TASE'};
      if(/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(sc))return {symbol:sc,hint:sc.startsWith('IL')?'TASE':sc.startsWith('US')?'US':null};
      const n=txt(name);
      if(n)return {symbol:E.cleanSymbol(n.replace(/\s+/g,'-').slice(0,32)),hint:HEB.test(n)?'TASE':hint};
      return {symbol:'',hint};
    }
    const CRYPTO=/^(BTC|ETH|SOL|XRP|ADA|DOGE|LTC|DOT|AVAX|MATIC|LINK|BCH|XLM|USDT|USDC)(USD|USDT)?$/;
    function marketOf(o){
      if(/crypto|קריפטו/.test(o.asset)||CRYPTO.test(o.symbol))return 'CRYPTO';
      if(/^(tase|ta|תל אביב|בורסת תא|תא|ת א)$/.test(o.exchange))return 'TASE';
      if(o.exchange&&EXCH.test(o.exchange))return 'US';
      if(o.cur==='ILS')return 'TASE';
      if(o.cur==='USD')return 'US';
      if(o.hint)return o.hint;
      return HEB.test(o.name)?'TASE':'US';
    }
    const TOTAL=/^(total|totals|subtotal|grand total|sum|סהכ|סה כ|סיכום|יתרה|יתרת פתיחה|יתרת סגירה|balance|summary|summery)\b/;
    const isTotal=r=>r.cells.slice(0,5).some(c=>TOTAL.test(low(c?.v)));

    // ---------- turning rows into site records ----------
    // ctx: {fees, instruments}. Rows come back with status new / error / skip and a reason; ExcelImport adds
    // duplicate checks and import keys.
    function convert(a,ctx){
      const {roles,dateOrder,agorot}=a.mapping,rows=[];
      const st={agorot:0,feeFromAmount:0,feeDefault:0,curAssumed:0,priceFromAmount:0,mismatch:0};
      const cell=(r,ci)=>ci===undefined||ci===null?null:r.cells[ci]?.v??null;
      for(const r of a.body){
        const get=k=>cell(r,roles[k]);
        if(/closed ?lot|subtotal|^total$|^summary$/.test(low(get('marker'))))continue;
        const dateRaw=roles.date!==undefined?get('date'):get('settle');
        let d=date(dateRaw,dateOrder);if(!d&&roles.date!==undefined&&roles.settle!==undefined)d=date(get('settle'),dateOrder);
        const qty0=num(get('qty')),price0=num(get('price')),amount0=num(get('amount'));
        const fee0=Array.isArray(roles.fee)?roles.fee.reduce((s,ci)=>{const x=num(cell(r,ci));return x===null?s:(s||0)+Math.abs(x);},null):null;
        const sideText=txt(get('side')),nameText=txt(get('name')),symText=txt(get('symbol')),secText=txt(get('secid'));
        if(!d&&qty0===null&&price0===null&&amount0===null)continue;                 // empty or title line
        if(!d&&(isTotal(r)||(typeof dateRaw==='string'&&txt(dateRaw)&&!/\d{1,4}[/.-]\d{1,2}/.test(dateRaw))))continue;   // totals, labels
        if(!d&&!txt(dateRaw)&&!sideText&&!symText&&!nameText)continue;               // a lone number under the table
        let kind=sideOf(sideText);
        if(!kind){const k2=sideOf(nameText);if(k2&&(CASH.has(k2)||k2==='interest'||k2==='transfer'))kind=k2;}
        // In a sheet of money movements only, a row with an unknown description is a deposit or a withdrawal by its sign.
        if(!kind&&a.kind==='cash'&&amount0)kind='cash';
        const row={row:r.n,status:'new',message:'',excel:{date:txt(dateRaw),iso:d,type:sideText,symbol:symText||nameText||secText,qty:qty0,price:price0,amount:amount0,fee:fee0}};
        rows.push(row);
        const fail=(msg,status)=>{row.status=status||'error';row.message=msg;};
        if(!d){fail('תאריך לא מזוהה');continue;}
        const asset=low(get('asset'));
        if(/option|אופצי|future|חוזה|warrant/.test(asset)||looksLikeOption(symText)){fail('אופציות וחוזים לא נתמכים באתר','skip');continue;}
        if(/^(forex|fx|cash|מט ח|מטח)$/.test(asset)||kind==='fx'){fail('המרת מט״ח מהקובץ לא מיובאת. אפשר לרשום אותה בתנועות','skip');continue;}
        if(kind==='transfer'){fail('העברת ניירות בין חשבונות לא מיובאת. אפשר לרשום אותה כאחזקת פתיחה','skip');continue;}
        if(kind==='corporate'){fail('פעולה תאגידית (פיצול, הטבה, מיזוג) לא מיובאת','skip');continue;}
        if(kind==='interest'){fail('ריבית לא מיובאת','skip');continue;}
        const trade=kind==='buy'||kind==='sell'||(!kind&&qty0&&(price0!==null||amount0!==null)&&(symText||nameText||secText));
        let cur=currencyOf(get('currency')),inAgorot=cur==='ILA';if(inAgorot)cur='ILS';
        if(trade){
          let side=kind;
          if(!side){if(qty0<0)side='sell';else if(amount0)side=amount0<0?'buy':'sell';else{fail('סוג פעולה לא מזוהה'+(sideText?': '+sideText:''));continue;}}
          const sy=resolveSymbol(symText,nameText,secText);
          if(!sy.symbol){fail('חסר שם או סימול של נייר');continue;}
          if(cur&&cur!=='ILS'&&cur!=='USD'){fail('מטבע לא נתמך באתר: '+cur);continue;}
          const known=ctx.instruments?.[sy.symbol];
          const market=known?known.market:marketOf({cur,exchange:low(get('exchange')),asset,symbol:sy.symbol,hint:sy.hint,name:nameText||symText});
          const qty=Math.abs(qty0||0);
          if(!(qty>0)){fail('כמות חסרה');continue;}
          const A=amount0===null?null:Math.abs(amount0);
          let price=price0===null?null:Math.abs(price0);
          // Tel Aviv prices are often in agorot (and bonds per 100 nominal): the row's own amount decides.
          if(market==='TASE'&&price){
            const k=agorot==='yes'||inAgorot?.01:agorot==='no'?1:A!==null&&Math.abs(A-qty*price/100)<Math.abs(A-qty*price)?.01:1;
            if(k!==1){price=price*k;st.agorot++;}
          }
          let fee,feeNote='';
          if(fee0!==null)fee=fee0;
          else if(A!==null&&price){
            const g=qty*price,dd=side==='buy'?A-g:g-A;
            if(dd>=-.005&&dd<=Math.max(1,g*.03)){fee=Math.max(0,r2(dd));if(fee>0){st.feeFromAmount++;feeNote='העמלה חושבה מהסכום';}}
            else{fee=ctx.fees?.[market]??0;st.feeDefault++;feeNote='עמלה לא רשומה, נלקחה ברירת המחדל';}
          }else{fee=ctx.fees?.[market]??0;st.feeDefault++;feeNote='עמלה לא רשומה, נלקחה ברירת המחדל';}
          if(!price){
            if(A){price=r2((side==='buy'?A-fee:A+fee)/qty*1e4)/1e4;st.priceFromAmount++;row.note='המחיר חושב מהסכום';}
            else{fail('מחיר חסר');continue;}
            if(!(price>0)){fail('מחיר חסר');continue;}
          }
          if(A!==null&&fee0!==null){
            const g=qty*price,site=side==='buy'?g+fee:g-fee,tol=Math.max(.05,A*.002);
            if(Math.abs(A-site)>tol&&Math.abs(A-g)>tol){st.mismatch++;row.note='בקובץ: '+r2(A)+' · באתר: '+r2(site);}
          }
          row.message=feeNote;
          row.record={id:E.uid(),type:side,date:d,symbol:sy.symbol,qty:Math.round(qty*1e8)/1e8,price,fee:r2(fee),note:'',source:'broker'};
          row.market=market;
          row.instrument={symbol:sy.symbol,market,currency:E.MARKETS[market].currency,name:nameText&&E.cleanSymbol(nameText)!==sy.symbol?nameText:'',sector:'',kind:''};
          if(known&&cur&&E.MARKETS[known.market].currency!==cur)row.note=[row.note,'המטבע בקובץ ('+cur+') שונה מהמטבע של הנייר באתר'].filter(Boolean).join(' · ');
          continue;
        }
        if(kind&&CASH.has(kind)){
          let A=amount0??(qty0!==null&&price0===null?qty0:null);
          if(A===null||A===0){fail('סכום חסר');continue;}
          if(!cur){cur=a.hebrew?'ILS':'USD';st.curAssumed++;}
          if(inAgorot)A=A/100;
          if(cur!=='ILS'&&cur!=='USD'){fail('מטבע לא נתמך באתר: '+cur);continue;}
          let type=kind,note='';
          if(kind==='cash')type=A>0?'deposit':'withdrawal';
          else if(kind==='tax'){type=A>0?'dividend':'fee';note=A>0?'החזר מס':'מס';}
          else if(kind==='dividend'&&A<0){type='fee';note='ביטול דיבידנד';}
          else if(kind==='fee'&&A>0&&amount0!==null&&/החזר|refund|rebate/.test(low(sideText+' '+nameText))){type='dividend';note='החזר עמלה';}
          const tx={id:E.uid(),type,date:d,currency:cur,amount:r2(Math.abs(A)),note,source:'broker'};
          if(type==='dividend'||type==='fee'){const t=(symText&&resolveSymbol(symText,'','').symbol)||tickerFromName(nameText)||tickerFromName(sideText)||resolveSymbol('','',secText).symbol;if(t&&!HEB.test(t))tx.symbol=t;}
          row.record=tx;
          continue;
        }
        fail(sideText?'סוג פעולה לא מזוהה: '+sideText:'סוג פעולה לא מזוהה');
      }
      const notes=[];
      if(st.agorot)notes.push('ב־'+st.agorot+' שורות השער היה באגורות (או לפי 100 ע״נ) והומר לשקלים, לפי הסכום שבשורה.');
      if(st.feeFromAmount)notes.push('ב־'+st.feeFromAmount+' שורות לא הייתה עמודת עמלה, והעמלה חושבה מההפרש בין הסכום לכמות × מחיר.');
      if(st.feeDefault)notes.push('ב־'+st.feeDefault+' שורות לא נמצאה עמלה, ונלקחה ברירת המחדל מההגדרות.');
      if(st.curAssumed)notes.push('ב־'+st.curAssumed+' תנועות כספיות לא צוין מטבע, והונח '+(a.hebrew?'₪':'$')+'.');
      if(st.priceFromAmount)notes.push('ב־'+st.priceFromAmount+' שורות לא היה מחיר, והוא חושב מהסכום והכמות.');
      if(st.mismatch)notes.push('ב־'+st.mismatch+' שורות הסכום בקובץ שונה מהחישוב באתר. האתר מחשב תמיד כמות × מחיר ± עמלה.');
      if(a.ambiguous)notes.push('כל התאריכים בקובץ אפשר לקרוא גם כיום/חודש וגם כחודש/יום. נבחר '+(dateOrder==='dmy'?'יום/חודש':'חודש/יום')+'. אם זה לא נכון, שנו זאת בהתאמת העמודות.');
      return {rows,notes};
    }

    // ---------- files that are text: CSV, HTML tables, Excel 2003 XML ----------
    function decodeText(u8){
      if(u8[0]===0xEF&&u8[1]===0xBB&&u8[2]===0xBF)return new TextDecoder('utf-8').decode(u8.subarray(3));
      if(u8[0]===0xFF&&u8[1]===0xFE)return new TextDecoder('utf-16le').decode(u8.subarray(2));
      if(u8[0]===0xFE&&u8[1]===0xFF)return new TextDecoder('utf-16be').decode(u8.subarray(2));
      let zeros=0;for(let i=1;i<Math.min(u8.length,400);i+=2)if(u8[i]===0)zeros++;
      if(u8.length>8&&zeros>Math.min(u8.length,400)/5)return new TextDecoder('utf-16le').decode(u8);
      try{return new TextDecoder('utf-8',{fatal:true}).decode(u8);}catch(_){}
      try{return new TextDecoder('windows-1255').decode(u8);}catch(_){}
      return new TextDecoder('utf-8').decode(u8);
    }
    function countOutside(line,d){let q=false,n=0;for(const ch of line){if(ch==='"')q=!q;else if(ch===d&&!q)n++;}return n;}
    function parseCsv(text){
      const lines=text.split(/\r\n|\n|\r/).filter(l=>l.trim()).slice(0,40);
      let delim=',',best=-1;
      for(const d of [',',';','\t','|']){
        const counts=lines.map(l=>countOutside(l,d)).filter(c=>c>0);if(!counts.length)continue;
        const freq={};for(const c of counts)freq[c]=(freq[c]||0)+1;
        const score=Math.max(...Object.values(freq))*100+counts.length;
        if(score>best){best=score;delim=d;}
      }
      const rows=[];let row=[],cell='',q=false,quoted=false;
      for(let i=0;i<text.length;i++){
        const ch=text[i];
        if(q){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=ch;continue;}
        if(ch==='"'&&!cell.trim()){q=true;quoted=true;cell='';}
        else if(ch===delim){row.push(cell);cell='';quoted=false;}
        else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';quoted=false;}
        else cell+=ch;
      }
      if(cell!==''||row.length){row.push(cell);rows.push(row);}
      return rows.map(r=>r.map(c=>c.replace(/^="(.*)"$/,'$1')));
    }
    // Interactive Brokers activity statements: "Section,Header,…" / "Section,Data,…" lines, one table per header.
    function ibkrSections(arrays){
      const flagged=arrays.filter(a=>a.length>2&&/^(Header|Data|SubTotal|Total|Notes|MetaInfo)$/.test(txt(a[1])));
      const filled=arrays.filter(a=>a.some(x=>txt(x))).length;
      if(flagged.length<3||flagged.length<filled*.6)return null;
      const out=[],seen={};let cur=null;
      for(const a of arrays){
        const sec=txt(a[0]),kind=txt(a[1]);
        if(kind==='Header'){seen[sec]=(seen[sec]||0)+1;cur={section:sec,name:sec+(seen[sec]>1?' '+seen[sec]:''),rows:[a.slice(2)]};out.push(cur);}
        else if(kind==='Data'&&cur&&sec===cur.section)cur.rows.push(a.slice(2));
      }
      return out;
    }
    const htmlText=s=>String(s).replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,'').replace(/&nbsp;/gi,' ').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&#(\d+);/g,(m,n)=>String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi,(m,n)=>String.fromCharCode(parseInt(n,16))).replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
    function htmlTables(text){
      const out=[];
      for(const t of text.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)){
        const rows=[];
        for(const tr of t[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
          const cells=[];
          for(const c of tr[1].matchAll(/<t([dh])\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)){
            cells.push(htmlText(c[3]));
            const span=+((c[2].match(/colspan\s*=\s*["']?(\d+)/i)||[])[1]||1);for(let i=1;i<Math.min(span,50);i++)cells.push('');
          }
          rows.push(cells);
        }
        if(rows.some(r=>r.some(Boolean)))out.push({rows});
      }
      return out;
    }
    function xml2003(text){
      const out=[];
      for(const ws of text.matchAll(/<(?:ss:)?Worksheet\b([^>]*)>([\s\S]*?)<\/(?:ss:)?Worksheet>/gi)){
        const name=htmlText((ws[1].match(/(?:ss:)?Name="([^"]*)"/i)||[])[1]||'');
        const rows=[];
        for(const r of ws[2].matchAll(/<(?:ss:)?Row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:ss:)?Row>)/gi)){
          const cells=[];
          for(const c of (r[1]||'').matchAll(/<(?:ss:)?Cell\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:ss:)?Cell>)/gi)){
            const idx=+((c[1].match(/(?:ss:)?Index="(\d+)"/i)||[])[1]||0);if(idx)while(cells.length<idx-1)cells.push('');
            const d=(c[2]||'').match(/<(?:ss:)?Data\b([^>]*)>([\s\S]*?)<\/(?:ss:)?Data>/i);
            let v=d?htmlText(d[2]):'';
            if(d&&/Type="Number"/i.test(d[1])&&v!==''&&Number.isFinite(Number(v)))v=Number(v);
            else if(d&&/Type="DateTime"/i.test(d[1]))v=v.slice(0,10);
            cells.push(v);
          }
          rows.push(cells);
        }
        out.push({name,rows});
      }
      return out;
    }
    const toSheet=(name,arrays)=>({name,rows:arrays.map((a,i)=>({n:i+1,cells:a.map(v=>({v:typeof v==='number'?v:txt(v)===''?null:txt(v)}))}))});
    function readText(fileName,u8){
      const text=decodeText(u8),base=String(fileName||'קובץ').replace(/^.*[\\/]/,'').replace(/\.[^.]+$/,'')||'קובץ';
      const head=text.slice(0,4000);
      let tables;
      if(/urn:schemas-microsoft-com:office:spreadsheet/i.test(head)&&/<(ss:)?Workbook\b/i.test(head))tables=xml2003(text).map((t,i)=>({name:t.name||base+' '+(i+1),rows:t.rows}));
      else if(/<table\b/i.test(text)){const t=htmlTables(text);tables=t.map((x,i)=>({name:t.length>1?base+' · טבלה '+(i+1):base,rows:x.rows}));}
      else{const arr=parseCsv(text);tables=ibkrSections(arr)||[{name:base,rows:arr}];}
      if(!tables.length||!tables.some(t=>t.rows.length))throw Error('לא נמצאה טבלה בקובץ');
      return {sheets:tables.map(t=>toSheet(t.name,t.rows))};
    }
    return {ROLES,ROLE_ORDER,num,date,sideOf,currencyOf,resolveSymbol,analyze,convert,roleOf,kindOf,readText,parseCsv,decodeText};
  })();
