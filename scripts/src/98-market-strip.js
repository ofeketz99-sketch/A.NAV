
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
