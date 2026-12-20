
  // Whole-site backup (v074): one JSON file with every area, each part in the format that area's own backup already uses,
  // so a part can also be restored from that area's own menu. Nothing is restored before every part has been checked,
  // and before restoring, a backup of what is here now is downloaded.
  const SiteBackup=(()=>{
    const FORMAT='anav-site-backup',BOARDS_KEY='anav.dashboards.v1';
    // v088: the ANAV file. The same format, version 1, with one more optional part, "extras": the savings plan of the
    // calculators and the screen preferences, so a file opened on the phone shows the same place. Older files open as before,
    // and older versions of the site ignore the extra part.
    const PLANNER_KEY='anav.allocation.planner.v1',PREFS=['anav.budget.ui.v1','anav.ui.v1','anav.shell.v1','anav.home.v1','anav.settings.v1','anav.quiz.v1','anav.growth.v1'];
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
