  // v133 · A switch of two choices answers a press anywhere on it. On the choice that is not on: that choice, as before. On the
  // one that is on, or on the switch between them: the other one, so there is no need to aim at the other half.
  // A switch is any element whose own children are exactly two choices (a button or a tab / radio with aria-selected,
  // aria-checked or aria-pressed) with exactly one of them on: the look (מלא | נקי), the two views on the phone, the ways of a
  // field (% | ₪, % | מחיר), the notes (משותף | לפי לשונית), the chips of the investments, the kind of a planned deposit and
  // the two-way rows of the settings. The press is caught on its way down (capture) and becomes a click on the other choice,
  // so every switch keeps its own handler. Only a press of the pointer: a click from the keyboard or from code (detail 0)
  // keeps its usual meaning.
  (function(){
    const CHOICE=':is(button,[role="tab"],[role="radio"]):is([aria-selected],[aria-checked],[aria-pressed])';
    const isOn=b=>['aria-selected','aria-checked','aria-pressed'].some(a=>b.getAttribute(a)==='true');
    function twoWay(group){
      if(!group||!group.children||group.children.length<2)return null;
      const items=[...group.children].filter(c=>c.matches(CHOICE));
      if(items.length!==2)return null;
      const on=items.filter(isOn);
      if(on.length!==1)return null;
      const other=items[items[0]===on[0]?1:0];
      if(other.disabled||other.hidden||other.getAttribute('aria-disabled')==='true')return null;
      return {on:on[0],other};
    }
    function pressOnSwitch(target){
      const choice=target.closest(CHOICE);
      if(choice)return {sw:twoWay(choice.parentElement),choice};
      for(let el=target,i=0;el&&i<2;el=el.parentElement,i++){const sw=twoWay(el);if(sw)return {sw,choice:null};}
      return {sw:null,choice:null};
    }
    document.addEventListener('click',event=>{
      if(event.button!==0||event.detail===0||event.defaultPrevented)return;
      const t=event.target instanceof Element?event.target:null;if(!t)return;
      const {sw,choice}=pressOnSwitch(t);
      if(!sw||(choice&&choice!==sw.on))return;
      event.preventDefault();event.stopPropagation();
      const hadFocus=sw.on===document.activeElement;
      sw.other.click();
      if(hadFocus&&sw.other.isConnected)sw.other.focus({preventScroll:true});
    },true);
  })();
