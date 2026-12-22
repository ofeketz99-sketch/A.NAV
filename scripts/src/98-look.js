  // v143 · The bold look (neo-brutalism): thick frames, hard offset shadows, colour blocks, a spring in every press.
  // It is the default from v143. The calm look of v128–v142 stays one choice away (⚙ → סגנון → רגוע) and is what
  // s.look==='calm' gives: html.ui-young is simply not set, so 99-brutal.css does nothing and the page is exactly v142.
  // Everything the person picks is in anav.settings.v1 with the other preferences (and so in the whole-site backup):
  //   look:'calm' | absent (bold) · pal: palette id · fText / fNum: font ids · bw: frame px · off: shadow px · rad: corner px
  //   tilt: false | absent (v144: the sticker of the result and the counts on tabs lean; boxes are always straight) · pat: 'none'|'dots'|'grid'|'lines'|'diag' | absent (the palette's own) · colors: {bg,hero,pop,accent,shadow}
  // Applied on <html> as --b-* variables, .ui-young, .b-tilt and data-b-pattern (99-brutal.css reads them).
  // A colour the person picks gets its text colour worked out here (black or white, whichever reads better), so a light
  // hero gets dark words and a dark button white ones.
  const Look=(()=>{
    // v167: six palettes from the table of the user (roles: background, card, ink = the darkest tone, accent = button,
    // pop = highlight, hero = the big result figure). Text colours are not set here: onColor picks ink or white for each fill.
    const PALETTES=[
      {id:'white',name:'שחור לבן',bg:'#ffffff',card:'#ffffff',line:'#000000',hero:'#000000',pop:'#1a7f3c',accent:'#e4002b',tiles:['#e4002b','#1a7f3c','#8b0000','#ffffff'],pat:'none'},
      {id:'chocolate',name:'שוקולד',bg:'#5c3a24',card:'#f3e6d0',line:'#111111',hero:'#111111',pop:'#ffffff',accent:'#e8862a',tiles:['#e8862a','#f3e6d0','#ffffff','#5c3a24'],pat:'none'},
      {id:'mint',name:'מנטה',bg:'#ffffff',card:'#ffffff',line:'#111111',hero:'#8fe3a8',pop:'#9ccbe8',accent:'#1e5b3a',tiles:['#1e5b3a','#111111','#9ccbe8','#ffffff'],pat:'none'},
      {id:'cool',name:'קריר',bg:'#ffffff',card:'#ffffff',line:'#111111',hero:'#1f4fa3',pop:'#2ab7b0',accent:'#7fd3f2',tiles:['#7fd3f2','#2ab7b0','#111111','#ffffff'],pat:'none'},
      {id:'pastel',name:'פסטל',bg:'#f2f7fb',card:'#ffffff',line:'#2a2340',hero:'#bfe8c8',pop:'#ffc89a',accent:'#a9cdf2',tiles:['#a9cdf2','#ffc89a','#cdb8ea','#f2f7fb'],pat:'none'},
      {id:'kraft',name:'קרטון',bg:'#c9a46b',card:'#fff6e2',row:'#fffdf8',line:'#4a3018',muted:'#6b5a43',hero:'#4a3018',pop:'#2e7d4f',accent:'#c2261e',tiles:['#fff6e2','#c2261e','#2e7d4f','#c9a46b'],pat:'diag'}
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
      ['off','צל',[[0,'בלי'],[4,'רגיל']]],   // v150: one hard shadow (99-young-tokens.css)
      ['rad','פינות',[[0,'ישרות'],[6,'קטנות'],[10,'בינוניות'],[20,'עגולות']]]
    ];
    // v180: every colour of the palette can be chosen, not only five. Each key is one CSS role (see apply).
    const COLOR_KEYS=[['bg','רקע'],['card','כרטיסים'],['row','שורות בטבלה'],['line','מסגרת וטקסט כהה'],['muted','טקסט משני'],['hero','תוצאה ראשית'],['pop','הדגשה'],['accent','כפתור ראשי'],['shadow','צל'],['t1','אריח 1'],['t2','אריח 2'],['t3','אריח 3'],['t4','אריח 4']];
    const DEF={pal:'kraft',fText:'rubik',fNum:'rubik',bw:2,off:4,rad:20};   // v150: a 2px frame and a 4px shadow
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
      // v180: the palette's own value for each role; a colour the person chose (s.colors) wins. row and muted exist only
      // in some palettes: without a value there, nothing is set and the page keeps its own rule.
      const base={bg:p.bg,card:p.card,row:p.row||null,line:p.line,muted:p.muted||null,hero:p.hero,pop:p.pop,accent:p.accent,shadow:p.shadow||p.line,t1:p.tiles[0],t2:p.tiles[1],t3:p.tiles[2],t4:p.tiles[3]};
      const c={};for(const [k] of COLOR_KEYS)c[k]=hex(own[k])||base[k];
      const num=(k,list)=>{const v=Number(s[k]);return list.some(x=>x[0]===v)?v:DEF[k];};
      // v177: s.theme==='modern' is the third look (Minimal Sharp, 99-modern.css). It is calm-based: html.ui-young stays off,
      // so every young rule is inert, and html.ui-modern switches on its own rules. Without s.theme nothing changes.
      const modern=s.theme==='modern';
      return {on:!modern&&s.look!=='calm',modern,p,c,   // v150: anything but 'calm' is the young look ('bold' of v143–v149 included)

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
      root.classList.toggle('ui-young',r.on);
      root.classList.toggle('ui-modern',!!r.modern);   // v177
      root.classList.toggle('b-tilt',r.on&&r.tilt);
      const names=['--b-bg','--b-card','--b-line','--b-ink','--b-hero','--b-hero-ink','--b-pop','--b-pop-ink','--b-accent','--b-on-accent','--b-shc','--b-bw','--b-off','--b-r','--b-font','--b-num-font','--b-on-bg','--b-row','--b-muted-own','--b-area-own','--b-on-area-own'];
      if(!r.on){names.concat([1,2,3,4].flatMap(i=>['--b-t'+i,'--b-t'+i+'-ink'])).forEach(n=>root.style.removeProperty(n));delete root.dataset.bPattern;return r;}
      const v={'--b-bg':r.c.bg,'--b-on-bg':onColor(r.c.bg),'--b-card':r.c.card,'--b-line':r.c.line,'--b-ink':r.c.line,'--b-hero':r.c.hero,'--b-hero-ink':onColor(r.c.hero),
        '--b-pop':r.c.pop,'--b-pop-ink':onColor(r.c.pop),'--b-accent':r.c.accent,'--b-on-accent':onColor(r.c.accent),'--b-shc':r.c.shadow,
        '--b-bw':r.bw+'px','--b-off':r.off+'px','--b-r':r.rad+'px','--b-font':stack(r.fText),'--b-num-font':stack(r.fNum)};
      for(let i=1;i<=4;i++){const t=r.c['t'+i];v['--b-t'+i]=t;v['--b-t'+i+'-ink']=onColor(t);}
      // v146: rows of tables, secondary text, and the primary button (the area's colour, unless the person chose one)
      if(r.c.row)v['--b-row']=r.c.row;
      if(r.c.muted)v['--b-muted-own']=r.c.muted;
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
          +'<div class="look-modes">'+card('young',r.on,'צעיר','מסגרות חומות, צללים קשים וצבע לכל אזור')+card('calm',!r.on&&!r.modern,'רגוע (הקודם)','משטחים שקטים, קווים דקים ובלי צללים')
          +card('modern',!!r.modern,'מודרני','משטח לבן נקי, קווים דקים, פינות חדות ושקיפות עדינה')+'</div></section>';
      }
      if(!r.on)return '<section class="set-sec look-sec"><p class="set-note look-only">'+({palette:'ערכות הצבעים',type:'הגופנים',shape:'הצורה'}[part]||'')+' שייכים למראה הצעיר.</p>'
        +'<button type="button" class="set-reset" data-look-mode="young">מעבר למראה הצעיר</button></section>';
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
      // v180: every colour of the palette, one picker each. Saved in this browser (anav.settings.v1) and in the ANAV file.
      const shown=k=>r.c[k]||(k==='row'?r.c.card:k==='muted'?r.c.line:'#000000');
      h+='<div class="set-row"><div class="set-label">צבעים משלך<small>כל צבע בערכה. הכפתור הראשי בצבע משלך מחליף את צבע האזור. נשמר בדפדפן הזה ובקובץ ANAV</small></div><div class="look-colors">'
        +COLOR_KEYS.map(([k,l])=>'<label class="look-color"><input type="color" data-look-color="'+k+'" value="'+shown(k)+'"><span>'+l+'</span></label>').join('')
        +'<button type="button" class="set-reset look-colors-reset" data-look-colors-reset'+(s.colors&&Object.keys(s.colors).length?'':' disabled')+'>חזרה לצבעי הערכה</button></div></div>';
      return h+'</section>';
    }
    // A press in the section: changes s and says what kind of change it was ('look' for the switch of looks), or null.
    function handle(b,s){
      const d=b.dataset;
      // v177: 'modern' sets theme; the other two clear it, so the stored look of v142–v176 is read as before.
      if(d.lookMode){delete s.theme;if(d.lookMode==='modern')s.theme='modern';else if(d.lookMode==='calm')s.look='calm';else delete s.look;return 'look';}   // 'young' (or the 'bold' of v143–v149): no key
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
    const live=()=>root.classList.contains('ui-young')&&typeof motionAllowed==='function'&&motionAllowed();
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
