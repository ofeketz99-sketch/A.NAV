  // v177 · Minimal Sharp (the third look, s.theme==='modern', styles/src/99-modern.css). Only the main KPI boxes
  // (the stat cards and the hero result) get the magnetic hover: the pointer's place inside the card (-1…1) turns the
  // card a little in 3D and moves a soft light (--mx, --my) that follows it. Charts, menus, tables and forms do not.
  // Only html.ui-modern; reduced motion keeps the cards still. Transforms do not change layout, so nothing shifts.
  (function(){
    const root=document.documentElement;
    const SEL='.stat-grid>.stat,#financeApp .hero-result';
    // Only with a mouse or pen that hovers: a finger scrolling over a card does not tilt it.
    const live=()=>root.classList.contains('ui-modern')&&!!(window.matchMedia&&matchMedia('(hover: hover) and (pointer: fine)').matches)
      &&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const kpiOf=t=>t&&t.closest?t.closest(SEL):null;
    function reset(el){
      el.classList.remove('is-magnet');
      el.style.removeProperty('transform');
      el.style.removeProperty('--mx');el.style.removeProperty('--my');
    }
    document.addEventListener('pointermove',e=>{
      const el=kpiOf(e.target);
      if(!el||!live()){return;}
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height)return;
      const nx=Math.max(-1,Math.min(1,((e.clientX-r.left)/r.width)*2-1));
      const ny=Math.max(-1,Math.min(1,((e.clientY-r.top)/r.height)*2-1));
      el.classList.add('is-magnet');
      el.style.setProperty('--mx',((nx+1)*50).toFixed(1)+'%');
      el.style.setProperty('--my',((ny+1)*50).toFixed(1)+'%');
      el.style.transform='perspective(900px) translate3d('+(nx*3).toFixed(2)+'px,'+(ny*3).toFixed(2)+'px,0) rotateX('+(-ny*2.2).toFixed(2)+'deg) rotateY('+(nx*2.6).toFixed(2)+'deg)';
    },{passive:true});
    // Leaving a card (to anything outside it) eases back to rest: the CSS transition runs the way back.
    document.addEventListener('pointerout',e=>{
      const el=kpiOf(e.target);
      if(!el)return;
      if(e.relatedTarget&&el.contains(e.relatedTarget))return;
      reset(el);
    },{passive:true});
  })();

