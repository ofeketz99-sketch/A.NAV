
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
