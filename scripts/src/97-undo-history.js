
  // Undo history for the investments and budget areas (v078). No DOM. The area tells it after every save; the state that was
  // there before goes on the list. Going back saves the older state again, and that save is not recorded as a new step.
  // reset(): after a change that came from elsewhere (another tab, the file), the older steps would undo it too, so they go.
  const UndoHistory=(()=>{
    function create(limit=40){
      const list=[];let saved=null,busy=false,hook=null;
      const changed=()=>{if(hook)hook(list.length);};
      return {
        start(state){saved=state;changed();},
        saved(state){
          if(!busy&&saved!==null&&state!==saved){list.push(saved);if(list.length>limit)list.shift();}
          saved=state;changed();
        },
        reset(state){list.length=0;saved=state;changed();},
        // apply(prev) puts prev back and saves it.
        back(apply){
          if(!list.length)return false;
          const prev=list.pop();busy=true;
          try{apply(prev);}finally{busy=false;}
          changed();return true;
        },
        peek:()=>list[list.length-1],
        size:()=>list.length,
        onChange(f){hook=f;changed();}
      };
    }
    return {create};
  })();
