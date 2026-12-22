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
    // v180 · The automatic backup block: its text follows the state of SiteAutosave; the buttons say what the next press does.
    function autosaveBlock(){
      const a=SiteAutosave.status(),ok=SiteAutosave.supported(),folder=esc(a.folder||'');
      const when=a.savedAt?' נשמר לאחרונה ב־'+new Date(a.savedAt).toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'})+'.':'';
      const text={off:'כבוי. בוחרים תיקייה פעם אחת, והקובץ ANAV-auto.anav נכתב בה אחרי כל שינוי.',
        ok:'פעיל בתיקייה "'+folder+'".'+when,ask:'הדפדפן מבקש אישור לכתיבה בתיקייה "'+folder+'". לחצו על אישור גישה.',
        error:'השמירה האוטומטית נכשלה. בדקו שהתיקייה זמינה, ונסו שוב.',
        unsupported:'הדפדפן הזה לא תומך בבחירת תיקייה. אפשר להשתמש ב־Chrome או Edge במחשב.'}[a.state]||'';
      let btns='';
      if(ok&&(a.state==='off'||a.state==='error'))btns='<button type="button" class="set-reset" data-autosave="pick">בחירת תיקייה</button>';
      else if(ok&&a.state==='ask')btns='<button type="button" class="set-reset" data-autosave="allow">אישור גישה</button> <button type="button" class="set-reset" data-autosave="pick">תיקייה אחרת</button>';
      else if(ok)btns='<button type="button" class="set-reset" data-autosave="pick">תיקייה אחרת</button> <button type="button" class="set-reset" data-autosave="off">כיבוי</button>';
      return '<p class="set-note">'+esc(text)+'</p><div class="set-autosave">'+btns+'</div>';
    }
    window.addEventListener('anav:autosave-status',()=>{if(!overlay.hidden&&topic==='display'){const pane=body.querySelector('.set-panel'),y=pane?.scrollTop||0;render();const p2=body.querySelector('.set-panel');if(p2)p2.scrollTop=y;}});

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
          +'<details class="set-more"><summary><span>צבע לכל מחשבון</span><small>מתקדם · צבע שכבר שייך למחשבון אחר עובר אליו בהחלפה</small></summary><div class="set-more-body">'+sheetRows+'</div></details>',
        type:Look.controls(s,esc,'type'),
        shape:Look.controls(s,esc,'shape'),
        display:'<section class="set-sec"><h3>תצוגה</h3>'
          +'<p class="set-note">מטבע התצוגה נבחר בכל מחשבון ובהשקעות בנפרד, במתג ₪ / $ שבסרגל שלהם. התקציב תמיד בשקלים. שער הדולר: '+(CurrencyView.rate()?.toFixed(4)||'—')+' ₪, לפי שדה ״שער דולר״ במחשבון הפוזיציה.</p>'
          +inline('מראה במחשב','נקי: אותם כלים, פחות פרטים בבת אחת',choice('view','full',s.view!=='clean','מלא')+choice('view','clean',s.view==='clean','נקי'))
          +inline('גרסת הטלפון','רק במכשיר הזה',choice('phone','lite',!phoneFull(),'מקוצרת')+choice('phone','full',phoneFull(),'מלאה'))
          +inline('פס המדדים בכותרת','',choice('market','show',s.market!=='hide','מוצג')+choice('market','hide',s.market==='hide','מוסתר'))
          +'</section><section class="set-sec"><h3>גיבוי אוטומטי לקובץ ANAV</h3>'+autosaveBlock()+'</section>'
          +'<section class="set-sec"><h3>תנועה</h3>'
          +inline('תנועה ואנימציות','מופחתת: בלי הופעה והיעלמות של חלונות, מעבר בין גליונות, תנועת בוררים וסליידרים, הופעת נתונים וקפיצות גלילה',choice('motion','on',s.motion!=='calm','רגילה')+choice('motion','calm',s.motion==='calm','מופחתת'))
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
      ['look','מראה','צעיר או רגוע','<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14"/>'],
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
      else if(b.dataset.autosave){   // v180: the automatic backup to a folder (98-site-autosave.js)
        if(b.dataset.autosave==='pick')SiteAutosave.choose();else if(b.dataset.autosave==='allow')SiteAutosave.allow();else SiteAutosave.stop();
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
