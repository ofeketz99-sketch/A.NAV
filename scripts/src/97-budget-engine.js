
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
    // A trip or an offset describes one charge, not the shop, so it is never remembered for the shop.
    const oneTime=cat=>/^(טיול|קיזוז)/.test(cat||'');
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
    // how: excel = this very charge was labelled in the workbook; learned = same shop; rule = a public word; old = an older
    // vocabulary; none. Only the first two are certain.
    function suggest(r,learned){
      const k=shop(r.name),L=learned?.shops?.[k];
      const done=(cat,sub,type,how,need)=>({cat,sub:TREE[cat]?.subs.includes(sub)?sub:'',type,need:need||TREE[cat]?.need||'',how});
      const x=learned?.exact?.[r.date+'|'+r.cents+'|'+k];
      if(x)return done(x.cat,x.sub,x.type,'excel',x.need);
      if(r.cents<0)return done('קיזוז','','חדפ','rule');
      if(L&&L.firm)return done(L.cat,L.sub,L.type,'learned',L.need);
      if(r.abroad)return done('טיול - לא מקוזז','','חדפ','rule');
      const n=clean(r.name);
      // A petrol station is fuel only when the sum is a tank, otherwise it is its shop.
      if(/דלק|^פז |סונול|דור אלון|^אלון|^תחנת /.test(n))return r.cents>=8000?done('רכב','דלק','שוטף','rule'):done(FOOD,'השלמות','שוטף','rule');
      for(const [re,cat,sub,type] of RULES)if(re.test(n)||re.test(k))return done(cat,sub,r.inst&&cat!=='שירותים'?'חדפ':type,'rule');
      if(L)return done(L.cat,L.sub,L.type,'old',L.need);
      return {cat:'',sub:'',need:'',type:r.standing?'שוטף':'חדפ',how:'none'};
    }
    // Ready without a look: certain labels, and rules that are not a trip or money passed between people.
    const ready=(r,s)=>s.how==='excel'||s.how==='learned'||(s.how==='rule'&&!/^טיול/.test(s.cat)&&!(s.cat==='קיזוז'&&r.cents>0));
    const label=(r,learned)=>{const s=suggest(r,learned);return {...r,...s,ok:ready(r,s)};};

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
        if(o.how==='mine'){kept++;return {...r,cat:o.cat,sub:o.sub,need:o.need,type:o.type,how:'mine',ok:!!o.cat,share:o.share};}
        return {...r,share:o.share,ok:r.ok||(o.ok&&o.cat===r.cat)};
      });
      return {rows:out,kept,added:rows.length-used.size,removed:(old||[]).filter(o=>!used.has(o.id)).length};
    }
    // Puts a statement into the state. Other cards of the same month are left alone.
    function addStatement(state,st,opts){
      const month=state.months[st.period]||{cards:{},rows:[]},mine=month.rows.filter(r=>r.card===st.card),rest=month.rows.filter(r=>r.card!==st.card);
      const m=mergeRows(mine,build(st,learnedOf(state),opts));
      const meta={issuer:st.issuer,final:st.final,asOf:st.asOf,chargeDate:st.chargeDate};
      return {...m,state:{...state,months:{...state.months,[st.period]:{cards:{...month.cards,[st.card]:meta},rows:[...rest,...m.rows]}}}};
    }
    const learnedOf=state=>({exact:state.history?.exact||{},shops:{...(state.history?.shops||{}),...state.shops}});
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
      const r={...row,...patch};
      if('cat' in patch){r.need=TREE[r.cat]?.need||'';if(!TREE[r.cat]?.subs.includes(r.sub))r.sub='';}
      r.how='mine';r.ok=!!r.cat;
      const k=shop(r.name),spread=!only&&r.cat&&!oneTime(r.cat);let changed=0;
      const same={cat:r.cat,sub:r.sub,type:r.type,need:r.need};
      const months={};
      for(const [key,m] of Object.entries(state.months))months[key]={...m,rows:m.rows.map(o=>{
        if(o.id===id)return r;
        if(!spread||o.how==='mine'||o.how==='excel'||o.cents<=0||shop(o.name)!==k)return o;
        changed++;return {...o,...same,how:'learned',ok:true};
      })};
      return {state:{...state,months,shops:spread?{...state.shops,[k]:{...same,firm:true}}:state.shops},row:r,changed,spread:!!spread};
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
    function recurring(months,now){
      const keys=Object.keys(months).sort(),g={};
      for(const k of keys)for(const r of months[k].rows)if(r.share!==0&&r.cents>0&&!r.inst&&r.sec!=='pending')(g[shop(r.name)]=g[shop(r.name)]||[]).push({...r,month:k});
      const out=[];
      for(const list of Object.values(g)){
        const at=new Set(list.map(r=>r.month));
        if(!list.some(r=>r.standing)||!(at.size>1||(list[0].month===now&&list[0].cat==='שירותים')))continue;
        list.sort((a,b)=>a.month<b.month?-1:a.month>b.month?1:a.date<b.date?-1:1);
        const last=list[list.length-1],prev=[...list].reverse().find(r=>r.month<last.month)||null;
        out.push({name:last.name,last,prev,months:at.size,change:prev?last.cents-prev.cents:0,missing:!at.has(now)&&last.month<now});
      }
      return out.sort((a,b)=>b.last.cents-a.last.cents);
    }
    const installments=rows=>rows.filter(r=>r.inst).map(r=>({row:r,left:r.inst.of-r.inst.n,rest:r.cents*(r.inst.of-r.inst.n)}));
    function gaps(months){
      const keys=Object.keys(months).sort(),out=[];
      for(let k=keys[0];k&&k<keys[keys.length-1];k=shift(k,1))if(!months[k])out.push(k);
      return out;
    }

    // ---------- stored state ----------
    const SETTINGS={small:100,low:3000,high:4000,top:40};
    const str=(v,n)=>String(v??'').slice(0,n);
    function normLabel(v){
      if(!v||typeof v!=='object'||!TREE[v.cat])return null;
      return {cat:v.cat,sub:TREE[v.cat].subs.includes(v.sub)?v.sub:'',type:TYPES.includes(v.type)?v.type:'שוטף',need:NEEDS.includes(v.need)?v.need:TREE[v.cat].need};
    }
    function normRow(r,month){
      if(!r||typeof r!=='object'||!isDate(r.date)||!Number.isInteger(r.cents)||!r.id)return null;
      const cat=TREE[r.cat]?r.cat:'',i=r.inst;
      return {id:str(r.id,200),date:r.date,name:str(r.name,160),cents:r.cents,orig:Number.isFinite(r.orig)?r.orig:null,origCur:str(r.origCur,6),voucher:str(r.voucher,40),
        inst:i&&Number.isInteger(i.n)&&Number.isInteger(i.of)&&i.n>0&&i.of>=i.n?{n:i.n,of:i.of}:null,
        credit:!!r.credit,standing:!!r.standing,abroad:!!r.abroad,online:!!r.online,discount:str(r.discount,20),chargedOn:isDate(r.chargedOn)?r.chargedOn:null,
        sec:['regular','immediate','pending'].includes(r.sec)?r.sec:'regular',card:str(r.card,12),share:[0,.5,1].includes(r.share)?r.share:1,
        cat,sub:cat&&TREE[cat].subs.includes(r.sub)?r.sub:'',need:NEEDS.includes(r.need)?r.need:'',type:TYPES.includes(r.type)?r.type:'חדפ',
        how:['excel','learned','mine','rule','old','none'].includes(r.how)?r.how:'none',ok:!!r.ok&&!!cat};
    }
    function normalize(raw){
      const s={schema:1,settings:{...SETTINGS},months:{},shops:{},history:null};
      if(!raw||typeof raw!=='object')return s;
      for(const k of Object.keys(SETTINGS)){const v=raw.settings?.[k];if(Number.isFinite(v)&&v>=0&&v<=1e7)s.settings[k]=v;}
      for(const [k,m] of Object.entries(raw.months||{})){
        if(!isMonth(k)||!m||!Array.isArray(m.rows))continue;
        const rows=[],ids=new Set();
        for(const r of m.rows){const n=normRow(r,k);if(n&&!ids.has(n.id)){ids.add(n.id);rows.push(n);}}
        const cards={};for(const [c,v] of Object.entries(m.cards||{}))if(v&&typeof v==='object')cards[str(c,12)]={issuer:str(v.issuer,40),final:v.final!==false,asOf:isDate(v.asOf)?v.asOf:'',chargeDate:isDate(v.chargeDate)?v.chargeDate:''};
        s.months[k]={cards,rows};
      }
      for(const [k,v] of Object.entries(raw.shops||{})){const l=normLabel(v);if(l)s.shops[str(k,160)]={...l,firm:true};}
      const h=raw.history;
      if(h&&typeof h==='object'){
        const exact={},shops={};
        for(const [k,v] of Object.entries(h.exact||{})){const l=normLabel(v);if(l)exact[str(k,200)]=l;}
        for(const [k,v] of Object.entries(h.shops||{})){const l=normLabel(v);if(l)shops[str(k,160)]={...l,firm:!!v.firm,d:isDate(v.d)?v.d:''};}
        s.history={exact,shops,rows:Number.isInteger(h.rows)?h.rows:0,sheets:Number.isInteger(h.sheets)?h.sheets:0};
      }
      return s;
    }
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
      return {schema:1,settings:tools.mergeMap(base.settings,here.settings,there.settings),months,shops:tools.mergeMap(base.shops,here.shops,there.shops),history:pick(base.history,here.history,there.history)};
    }
    return {MONTHS,TYPES,NEEDS,TREE,SETTINGS,FOOD,GROCERY,isMonth,isDate,monthName,shift,cents,clean,shop,oneTime,suggest,ready,build,mergeRows,addStatement,learnedOf,relabel,setLabel,mine,summary,recurring,installments,gaps,normalize,normLabel,countRows,merge};
  })();
