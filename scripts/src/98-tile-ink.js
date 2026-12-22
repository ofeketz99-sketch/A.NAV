
  // Text on a coloured tile is black or white, whichever reads better on the colour the tile really has.
  // The fill comes from many rules (palette, area, state), so the colour is read from the page, not guessed:
  // each tile gets data-tile-ink="dark" or "light", and the stylesheet sets the caption colour from that.
  // Only data attributes are written, so the observer below never reacts to its own work.
  (()=>{
    const TILE='.stat,.invest-kpi,.inv-ch-kpi,.inv-snap,.inv-cash,.inv-pos-card,.home-card,.bud-card,.inv-widget>header,.stat-detail';
    const parse=s=>{const m=s&&s.match(/rgba?\(([^)]+)\)/);if(!m)return null;const p=m[1].split(/[ ,\/]+/).filter(Boolean).map(Number);return p.length>=3&&p.slice(0,3).every(x=>Number.isFinite(x))?p:null;};
    const lum=c=>{const v=c.slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4;});return .2126*v[0]+.7152*v[1]+.0722*v[2];};
    // Same rule as onColor in 98-look.js: the ink with the higher contrast.
    const tone=c=>{const L=lum(c);return (L+.05)/.0549>=1.05/(L+.05)?'dark':'light';};
    // The colour behind an element: its own background if it is visible, else the first visible one above it.
    const under=el=>{for(let n=el;n&&n.nodeType===1;n=n.parentElement){const cs=getComputedStyle(n);const c=parse(cs.backgroundColor);if(c&&(c.length<4||c[3]>.5))return c;}return [255,255,255];};
    let queued=false;
    const tag=()=>{queued=false;document.querySelectorAll(TILE).forEach(el=>{const t=tone(under(el));if(el.dataset.tileInk!==t)el.dataset.tileInk=t;});};
    const later=()=>{if(!queued){queued=true;requestAnimationFrame(tag);}};
    const start=()=>{later();new MutationObserver(later).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-area','data-theme','data-look']});};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
    window.addEventListener('load',later);
    // v173: a change of width (phone, tablet, rotation) can move a tile to another palette rule without any DOM change.
    window.addEventListener('resize',later);
    document.addEventListener('anav:finance-state-changed',later);
  })();
