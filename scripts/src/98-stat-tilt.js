  // v160 · The number tiles (.stat) lean a little toward the pointer while a mouse is over them. This sets two values
  // on the tile (--tilt-x, --tilt-y); the look is in 99-polish-160.css. Touch and reduced motion get nothing.
  (function(){
    const fine=window.matchMedia('(hover:hover) and (pointer:fine)'),calm=window.matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||!fine.matches||calm.matches)return;
      const t=e.target.closest?.('.stat');if(!t)return;
      const r=t.getBoundingClientRect();if(!r.width||!r.height)return;
      const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
      t.style.setProperty('--tilt-x',(-y*8).toFixed(2)+'deg');
      t.style.setProperty('--tilt-y',(x*10).toFixed(2)+'deg');
    },{passive:true});
    document.addEventListener('pointerout',e=>{
      const t=e.target.closest?.('.stat');
      if(t&&!t.contains(e.relatedTarget)){t.style.removeProperty('--tilt-x');t.style.removeProperty('--tilt-y');}
    },{passive:true});
  })();
