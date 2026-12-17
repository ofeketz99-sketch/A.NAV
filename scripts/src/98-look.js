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
      ['rad','פינות',[[0,'ישרות'],[6,'קטנות'],[10,'רגילות'],[20,'עגולות']]]
    ];
    const COLOR_KEYS=[['bg','רקע'],['hero','תוצאה ראשית'],['pop','הדגשה'],['accent','כפתור ראשי'],['shadow','צל']];
    const DEF={pal:'kraft',fText:'rubik',fNum:'rubik',bw:3,off:5,rad:10};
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

  // v143 · Motion of the bold look. Only with html.ui-brutal and when motion is allowed (motionAllowed: the system's
  // reduced motion and ⚙ → תנועה מופחתת turn all of it off).
  //  · (v145: no entrance of its own on a screen switch: the page already slides between screens, and the two together made a switch feel stuck.)
  //  · A figure that changes jumps a little (.b-bump), so the eye finds what moved.
  //  · A press throws a few small squares from the pointer (.b-sparks).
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

    const FIG='.hero-number,.hero-secondary-number,.stat-number,.invest-kpi strong,.inv-ch-kpi strong';
    const seen=new Map(),last=new WeakMap();
    let queued=false;
    function bumpCheck(){
      queued=false;
      const on=live()&&!root.classList.contains('nav-vt');
      const now=new Map();
      app.querySelectorAll(FIG).forEach((el,i)=>{
        if(!el.offsetParent)return;
        const key=(el.closest('[id]')?.id||'')+'|'+el.className+'|'+i,text=el.textContent.trim();
        now.set(key,text);
        if(on&&seen.has(key)&&seen.get(key)!==text&&performance.now()-(last.get(el)||0)>80){
          last.set(el,performance.now());el.classList.remove('b-bump');void el.offsetWidth;el.classList.add('b-bump');
        }
      });
      seen.clear();now.forEach((v,k)=>seen.set(k,v));
    }
    new MutationObserver(list=>{if(queued)return;if(list.some(m=>(m.type==='characterData'?m.target.parentElement:m.target)?.closest?.(FIG))){queued=true;requestAnimationFrame(bumpCheck);}}).observe(app,{subtree:true,childList:true,characterData:true});
    app.addEventListener('animationend',e=>{if(e.animationName==='b-bump')e.target.classList.remove('b-bump');});

    const PRESS='button:not(:disabled),[role="tab"],a.invest-btn,.stat';
    document.addEventListener('pointerdown',e=>{
      if(e.button!==0||!live())return;
      const t=e.target.closest(PRESS);
      if(!t||!(t.closest('#financeApp')||t.closest('.tool-overlay,.inv-overlay,.schedule-overlay'))||t.closest('.range-control,.pos-ladder,svg'))return;
      const box=document.createElement('span');
      box.className='b-sparks';box.setAttribute('aria-hidden','true');
      box.style.left=e.clientX+'px';box.style.top=e.clientY+'px';
      for(let i=0;i<7;i++){const p=document.createElement('i');p.style.setProperty('--a',(i*51+Math.random()*24)+'deg');p.style.setProperty('--d',(22+Math.random()*16)+'px');box.append(p);}
      document.body.append(box);
      setTimeout(()=>box.remove(),650);
    },true);
  })();
