  let storageAvailable=false;
  try {
    const checkKey=STORAGE_KEY+'.check';
    localStorage.setItem(checkKey,'1');
    localStorage.removeItem(checkKey);
    storageAvailable=true;
    let saved=null;
    try{saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');}catch(parseError){/* Keep storage usable even when an older snapshot is invalid. */}
    if(saved?.version===1 && saved.values)restoreSnapshot(saved);
  } catch(err) {
    // Disabled storage or malformed saved data should never break the calculators.
    storageAvailable=false;
  }
  if(!storageAvailable){
    q('saveStatus').textContent='הנתונים נשמרים במעבר בין לשוניות בלבד';
    q('saveDot').style.background='#bd9569';
  }
  function snapshot(){return {version:1,active,values:states,tabOrder,tabLabels,fieldLabels,fieldOrder,resetPoints,notes:notesText,notesMode,notesByTab,notesCollapsed,contributions,advanced,scenarios,compareIds,chartModes,budgetFlowMode,riskSettings,goalPlans,goalManuals,goalPinned,tabColors};}
  const undoHistory=[];
  let undoGroup=0,lastRecordedGroup=-1,lastCommitted=JSON.stringify(snapshot()),restoring=false,fromOtherTab=false;
  const maxUndo=45;
  function setUndoState(){const btn=q('undoBtn');if(btn)btn.disabled=!undoHistory.length;}
  document.addEventListener('pointerdown',e=>{
    if(e.target.closest('button,input,textarea,select,.field-handle,.tab-grip,.range-touch-layer'))undoGroup++;
  },true);
  let lastKeyAt=0;
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key.toLowerCase()==='z'&&!e.target.closest('input,textarea,[contenteditable=true]')){
      e.preventDefault();undo();return;
    }
    if(e.key==='Tab'||e.key==='Escape'||e.key==='Shift'||e.key==='Control')return;
    if(Date.now()-lastKeyAt>750)undoGroup++;
    lastKeyAt=Date.now();
  },true);
  function saveState(){
    const data=JSON.stringify(snapshot());
    if(data!==lastCommitted){
      if(!restoring&&lastCommitted && lastRecordedGroup!==undoGroup){
        undoHistory.push(lastCommitted);if(undoHistory.length>maxUndo)undoHistory.shift();
        lastRecordedGroup=undoGroup;
      }
      lastCommitted=data;setUndoState();
    }
    // Notify linked tools after any state change, even if browser storage is unavailable.
    document.dispatchEvent(new Event('anav:finance-state-changed'));
    if(!storageAvailable||fromOtherTab)return; // values just taken from another tab are already stored
    try{localStorage.setItem(STORAGE_KEY,data);}
    catch(err){storageAvailable=false;q('saveStatus').textContent='שמירה מקומית אינה זמינה';q('saveDot').style.background='#bd9569';}
  }
  function refreshAllAfterRestore(){
    app.dataset.theme=active;applyTabAccent();refreshTabLabels();applyTabOrder();setNotesCollapsed(notesCollapsed);
    activate(active);renderNotes();
    if(typeof renderScenarioList==='function' && !q('scenarioOverlay').hidden)renderScenarioList();
    if(typeof renderAdvanced==='function' && !q('advancedOverlay').hidden)renderAdvanced();
  }
  function undo(){
    if(!undoHistory.length)return;
    const prior=undoHistory.pop();restoring=true;
    try{restoreSnapshot(JSON.parse(prior));undoGroup++;lastRecordedGroup=-1;lastCommitted=JSON.stringify(snapshot());refreshAllAfterRestore();}
    finally{restoring=false;setUndoState();saveState();}
    q('saveStatus').textContent='הפעולה האחרונה בוטלה';
  }
  q('undoBtn').addEventListener('click',undo);
  // v074: another tab saved the calculators. Take its values, so this tab never writes an older copy over them.
  // This tab stays on its own calculator. Undo steps were recorded against the older values, so they are dropped.
  window.addEventListener('storage',e=>{
    if(!storageAvailable||(e.key!==STORAGE_KEY&&e.key!==null))return;
    const raw=localStorage.getItem(STORAGE_KEY);
    if(!raw)return;
    let saved=null;try{saved=JSON.parse(raw);}catch(_){return;}
    if(saved?.version!==1||!saved.values)return;
    const mine=active;
    if(JSON.stringify({...saved,active:mine})===lastCommitted)return; // only the other tab's open calculator differs
    restoring=true;fromOtherTab=true;
    try{restoreSnapshot(saved);if(defaultOrder.includes(mine))active=mine;lastCommitted=JSON.stringify(snapshot());undoHistory.length=0;lastRecordedGroup=-1;refreshAllAfterRestore();}
    catch(_){/* a copy this version cannot read is left alone */}
    finally{restoring=false;fromOtherTab=false;setUndoState();}
    document.dispatchEvent(new Event('anav:finance-state-changed'));
  });
