  // v165 · The number tiles (.stat) show a light that follows the pointer while a mouse is over them. The tile itself does
  // not turn or move sideways (v160–v164 turned it, and the sideways movement read as the page sliding). The light is a
  // gradient on .stat::after, placed by two values (--mx, --my); the look is in 99-polish-160.css. Touch and reduced motion get nothing.
  (function(){
    const fine=window.matchMedia('(hover:hover) and (pointer:fine)'),calm=window.matchMedia('(prefers-reduced-motion: reduce)');
    document.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||!fine.matches||calm.matches)return;
      const t=e.target.closest?.('.stat');if(!t)return;
      const r=t.getBoundingClientRect();if(!r.width||!r.height)return;
      t.style.setProperty('--mx',((e.clientX-r.left)/r.width*100).toFixed(1)+'%');
      t.style.setProperty('--my',((e.clientY-r.top)/r.height*100).toFixed(1)+'%');
    },{passive:true});
  })();
