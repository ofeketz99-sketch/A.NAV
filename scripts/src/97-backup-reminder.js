
  // v135: when the ANAV file (98-site-backup.js) was last saved from this device, and whether it is time for a new one.
  // Kept on this device only, in anav.backup.v1 {at, sig}: the time, and a fingerprint of the records that were in the file.
  // Only records count (investments, charges, boards, the savings plan). Moving a calculator's slider is not a reason to remind.
  // Pure apart from the storage it is given, so it is tested in Node.
  const BackupReminder=(()=>{
    const KEY='anav.backup.v1',DAYS=7,DAY=864e5;
    const RECORDS=['anav.portfolio.v1','anav.budget.v1','anav.dashboards.v1','anav.allocation.planner.v1'];
    const get=(s,k)=>{try{return s.getItem(k);}catch(_){return null;}};
    // Two 32-bit hashes over the stored text: equal text gives an equal mark, and no record is kept in it.
    function mark(storage){
      let a=0x811c9dc5,b=5381;
      for(const k of RECORDS){
        const t=k+'\u0000'+(get(storage,k)||'')+'\u0001';
        for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a^c,0x01000193);b=(Math.imul(b,33)+c)|0;}
      }
      return (a>>>0).toString(36)+'-'+(b>>>0).toString(36);
    }
    function read(storage){
      try{const r=JSON.parse(get(storage,KEY)||'null');return r&&typeof r.sig==='string'&&Number.isFinite(Date.parse(r.at))?{at:r.at,sig:r.sig}:null;}catch(_){return null;}
    }
    // at: when the file was made (a file opened here keeps its own time). sig: the mark taken with the data of the file.
    function saved(storage,at,sig){try{storage.setItem(KEY,JSON.stringify({at,sig:sig||mark(storage)}));return true;}catch(_){return false;}}
    // has: there are records worth keeping. A device that never saved a file is reminded at once; later, only a week after the
    // last file and only when something changed since.
    function state(storage,{has,now}){
      const last=read(storage);
      if(!has)return {last,days:null,due:false};
      if(!last)return {last,days:null,due:true};
      const days=Math.max(0,Math.floor((now-Date.parse(last.at))/DAY));
      return {last,days,due:days>=DAYS&&last.sig!==mark(storage)};
    }
    return {KEY,DAYS,mark,read,saved,state};
  })();
