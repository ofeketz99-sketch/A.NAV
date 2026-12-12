
  // Whole-site backup (v074): one JSON file with every area, each part in the format that area's own backup already uses,
  // so a part can also be restored from that area's own menu. Nothing is restored before every part has been checked,
  // and before restoring, a backup of what is here now is downloaded.
  const SiteBackup=(()=>{
    const FORMAT='anav-site-backup',BOARDS_KEY='anav.dashboards.v1';
    const today=()=>new Date().toISOString().slice(0,10);
    const readKey=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(_){return null;}};
    const validBoards=s=>!!s&&typeof s==='object'&&Array.isArray(s.boards)&&s.boards.length>0&&s.boards.every(b=>b&&typeof b.id==='string'&&Array.isArray(b.widgets));
    function collect(){
      const at=new Date().toISOString();
      return {format:FORMAT,version:1,exportedAt:at,
        calculators:{kind:'finance-calculators-backup',createdAt:at,data:snapshot()},
        portfolio:InvestAPI?{format:'anav-portfolio-backup',version:1,exportedAt:at,portfolio:InvestAPI.pf,market:InvestAPI.mk}:null,
        budget:BudgetAPI?{format:'anav-budget-backup',version:1,exportedAt:at,budget:BudgetAPI.state}:null,
        dashboards:readKey(BOARDS_KEY)};
    }
    function save(data,name){
      const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,1)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();
      setTimeout(()=>{URL.revokeObjectURL(url);a.remove();},1000);
    }
    function backup(){save(collect(),'anav-site-'+today()+'.json');return 'גיבוי של כל האתר ירד לקובץ';}
    // Check every part first; a part that is missing is left as it is here.
    function check(d){
      if(d?.format!==FORMAT||d.version!==1)throw Error('זה לא קובץ גיבוי של כל האתר');
      const out={};
      const c=d.calculators;
      if(c){if(c.kind!=='finance-calculators-backup'||c.data?.version!==1||!c.data.values)throw Error('חלק המחשבונים בקובץ לא תקין');out.calculators=true;}
      if(d.portfolio){if(!InvestAPI)throw Error('אזור ההשקעות לא נטען');out.portfolio=InvestAPI.restoreBackup(d.portfolio,'check');}
      if(d.budget){if(!BudgetAPI)throw Error('אזור התקציב לא נטען');out.budget=BudgetAPI.restoreBackup(d.budget,'check');}
      if(d.dashboards){if(!validBoards(d.dashboards))throw Error('חלק הלוחות בקובץ לא תקין');out.dashboards=d.dashboards.boards.length;}
      if(!Object.keys(out).length)throw Error('אין בקובץ נתונים לשחזור');
      return out;
    }
    function describe(o){
      return [o.calculators?'המחשבונים':'',
        o.portfolio?'תיק ההשקעות ('+o.portfolio.transactions+' פעולות)':'',
        o.budget?'ניהול התקציב ('+o.budget.months+' חודשים, '+o.budget.rows+' חיובים)':'',
        o.dashboards?'לוחות הגרפים ('+o.dashboards+')':''].filter(Boolean).join(', ');
    }
    function restore(d){
      const parts=check(d);
      if(!confirm('לשחזר מהקובץ: '+describe(parts)+'?\nהנתונים האלה באתר יוחלפו. לפני כן יירד קובץ גיבוי של מה שיש עכשיו.'))return null;
      save(collect(),'anav-site-before-restore-'+today()+'.json');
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
      return 'שוחזר: '+describe(parts);
    }
    // Menu items: data-act="site-backup" / "site-restore" in the three data menus. The areas ignore these acts.
    const input=document.createElement('input');
    Object.assign(input,{type:'file',accept:'application/json,.json',hidden:true});input.id='siteRestoreFile';
    input.setAttribute('aria-label','בחירת קובץ גיבוי של כל האתר');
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
      if(el.dataset.act==='site-backup'){try{say(backup());}catch(err){say('הגיבוי נכשל: '+(err.message||err));}}
      else input.click();
    });
    input.addEventListener('change',async()=>{
      const f=input.files[0];input.value='';if(!f)return;
      try{const msg=restore(JSON.parse(await f.text()));if(msg)say(msg);}
      catch(err){say('השחזור נכשל: '+(err.message||'קובץ לא תקין'));}
    });
    return {collect,check,FORMAT};
  })();
