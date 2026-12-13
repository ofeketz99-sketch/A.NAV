
  // Export / backup / restore / print live in one menu; the original button ids are unchanged.
  (function(){
    const menu=q('dataMenu'),btn=q('dataMenuBtn'),list=q('dataMenuList');
    if(!menu||!btn||!list)return;
    // v106: on a phone the menu opened past the screen's edge. It opens toward the side with room.
    const fit=()=>{
      delete list.dataset.flip;
      const r=list.getBoundingClientRect();
      if(r.right>innerWidth-6||r.left<6)list.dataset.flip='';
      const f=list.getBoundingClientRect();
      if(f.right>innerWidth-6||f.left<6)delete list.dataset.flip; // no better on the other side either
    };
    const setOpen=open=>{list.hidden=!open;btn.setAttribute('aria-expanded',String(open));if(open)fit();};
    const close=()=>{if(!list.hidden)setOpen(false);};
    btn.addEventListener('click',e=>{e.stopPropagation();setOpen(list.hidden);});
    list.addEventListener('click',e=>{if(e.target.closest('button'))setOpen(false);});
    document.addEventListener('click',e=>{if(!list.hidden&&!menu.contains(e.target))setOpen(false);});
    // v106: a phone does not send 'click' for a tap on a plain area, so the menu stayed open. Any touch outside it
    // closes it (in the capture phase, as some controls stop the event), and so do scrolling, resizing and moving
    // to another area, screen or calculator tab: the menu is part of the calculators' toolbar.
    document.addEventListener('pointerdown',e=>{if(!list.hidden&&!menu.contains(e.target))setOpen(false);},true);
    document.addEventListener('scroll',e=>{if(!list.hidden&&!list.contains(e.target))close();},true);
    window.addEventListener('resize',close);
    document.addEventListener('visibilitychange',close);
    for(const ev of ['anav:budget-view','anav:invest-view','anav:home-view'])window.addEventListener(ev,close);
    {const mo=new MutationObserver(close);mo.observe(document.body,{attributes:true,attributeFilter:['data-screen-panel']});
     const app=document.getElementById('financeApp');if(app)mo.observe(app,{attributes:true,attributeFilter:['data-area','data-theme']});}
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!list.hidden){setOpen(false);btn.focus();}});
    q('printBtn').addEventListener('click',()=>{setTimeout(()=>window.print(),50);});
  })();
