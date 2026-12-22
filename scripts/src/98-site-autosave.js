
  // v180 · Automatic backup of the ANAV file to a folder the person chose once (on this computer, for example inside the
  // Drive folder). The file is the ordinary ANAV file (98-site-backup.js, format anav-site-backup version 1), so it opens
  // with "פתיחת קובץ ANAV". Written about 2 seconds after a change, checked every 4 seconds. The previous copy is kept as
  // ANAV-auto-prev.anav. Browsers without the folder picker (File System Access) get a message, not a broken button.
  // Only the folder handle is kept (IndexedDB anav-site-file); nothing of the data is kept outside the file and localStorage.
  const SiteAutosave=(()=>{
    const NAME='ANAV-auto.anav',PREV='ANAV-auto-prev.anav',DB='anav-site-file',DELAY=2000,EVERY=4000;
    let dir=null,timer=null,lastText=null,status={state:'off',folder:'',savedAt:null};
    const supported=()=>typeof window.showDirectoryPicker==='function';
    const tell=p=>{Object.assign(status,p);window.dispatchEvent(new CustomEvent('anav:autosave-status',{detail:{...status}}));};
    // The part that matters for "did anything change": the times differ on every read, so they are left out.
    const plain=(k,v)=>k==='exportedAt'||k==='createdAt'?undefined:v;
    const content=()=>JSON.stringify(SiteBackup.collect(),plain);
    const strip=text=>JSON.stringify(JSON.parse(text),plain);
    function db(){
      let p=null;
      const open=()=>p||(p=new Promise((ok,no)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;no(r.error);};}));
      const run=async(mode,f)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction('kv',mode),r=f(t.objectStore('kv'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);});};
      return {get:k=>run('readonly',s=>s.get(k)),set:(k,v)=>run('readwrite',s=>s.put(v,k)),del:k=>run('readwrite',s=>s.delete(k))};
    }
    const store=db();
    async function allowed(ask){
      try{const o={mode:'readwrite'};let p=await dir.queryPermission(o);if(p!=='granted'&&ask)p=await dir.requestPermission(o);return p==='granted';}catch(_){return false;}
    }
    async function put(name,text){
      const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();
      try{await w.write(text);await w.close();}catch(e){try{await w.abort();}catch(_){}throw e;}
    }
    async function write(){
      if(!dir)return;
      if(!await allowed(false)){tell({state:'ask'});return;}
      const now=content(),text=JSON.stringify(SiteBackup.collect(),null,1);
      try{
        const old=await (await dir.getFileHandle(NAME)).getFile();
        if(old.size>0){
          const prev=await old.text();
          if(strip(prev)===now){lastText=now;tell({state:'ok',savedAt:new Date().toISOString()});return;}   // same data: nothing to write
          await put(PREV,prev);
        }
      }catch(_){}   // no file yet: the first write
      await put(NAME,text);
      lastText=now;tell({state:'ok',savedAt:new Date().toISOString()});
    }
    function soon(){if(!dir)return;clearTimeout(timer);timer=setTimeout(()=>{timer=null;write().catch(()=>tell({state:'error'}));},DELAY);}
    // Every few seconds: a change of any setting, the calculators, the investments or the budget is caught here.
    setInterval(()=>{if(!dir||timer)return;const now=content();if(now!==lastText&&status.state!=='ask')soon();},EVERY);
    // A folder chosen before stays: its permission is asked for again with a press (browsers need one).
    async function start(){
      if(!supported())return tell({state:'unsupported'});
      try{const h=await store.get('folder');if(!h)return;dir=h;tell({state:'ask',folder:h.name});}catch(_){}
    }
    async function choose(){
      if(!supported())return tell({state:'unsupported'});
      try{const h=await window.showDirectoryPicker({mode:'readwrite'});dir=h;lastText=null;await store.set('folder',h);tell({state:'ok',folder:h.name});await write();}
      catch(e){if(e&&e.name==='AbortError')return;tell({state:'error'});}
    }
    async function allow(){if(dir&&await allowed(true)){tell({state:'ok'});await write();}}
    async function stop(){if(timer){clearTimeout(timer);timer=null;}dir=null;lastText=null;try{await store.del('folder');}catch(_){}tell({state:'off',folder:'',savedAt:null});}
    start();
    return {choose,allow,stop,status:()=>({...status}),supported};
  })();
