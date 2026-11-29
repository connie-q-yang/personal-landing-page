// connieqinyang.com interactions: theme toggle, lite YouTube embed, media filter, background data field.
/* light / dark toggle (initial theme is set by the inline script in <head>) */
(()=>{
  const root=document.documentElement,btn=document.getElementById('themeToggle'),meta=document.querySelector('meta[name="theme-color"]');
  const apply=t=>{root.setAttribute('data-theme',t);btn.setAttribute('aria-label',t==='light'?'Switch to dark mode':'Switch to light mode');
    meta.setAttribute('content',t==='light'?'#f5f6fa':'#090b14');document.dispatchEvent(new Event('themechange'))};
  apply(root.getAttribute('data-theme')||'dark');
  btn.addEventListener('click',()=>{const t=root.getAttribute('data-theme')==='light'?'dark':'light';apply(t);try{localStorage.setItem('theme',t)}catch(e){}});
  matchMedia('(prefers-color-scheme: light)').addEventListener('change',e=>{let saved=null;try{saved=localStorage.getItem('theme')}catch(_){}if(!saved)apply(e.matches?'light':'dark')});
})();
/* lite YouTube embed: load the player only on click */
document.getElementById('vid').addEventListener('click',function(){
  this.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/c6j6rxxjkP4?autoplay=1&rel=0" title="Putting AI Agents to Work | Nth AI Executive Fireside at Microsoft Ignite 2026" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
  this.style.cursor='default';
},{once:true});
/* Nth AI example: conflicting numbers resolve into one governed answer, once, when scrolled into view */
(()=>{const r=document.getElementById('recon');if(!r||matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
  r.classList.add('pending');
  const io=new IntersectionObserver(es=>{if(es[0].isIntersecting){setTimeout(()=>{r.classList.remove('pending');r.classList.add('resolved')},500);io.disconnect()}},{threshold:.6});io.observe(r);
})();
/* "What I build" index: accessible tabs, switch on click, arrow keys, or hover */
(()=>{const tabs=[...document.querySelectorAll('.ix-tab')];if(!tabs.length)return;
  const select=t=>{tabs.forEach(x=>{const on=x===t;x.setAttribute('aria-selected',on);x.tabIndex=on?0:-1;document.getElementById(x.getAttribute('aria-controls')).hidden=!on})};
  const hover=matchMedia('(hover: hover)').matches;
  tabs.forEach((t,i)=>{
    t.addEventListener('click',()=>select(t));
    if(hover)t.addEventListener('mouseenter',()=>{if(t.getAttribute('aria-selected')!=='true')select(t)});
    t.addEventListener('keydown',e=>{const k={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[e.key];
      if(k){e.preventDefault();const n=tabs[(i+k+tabs.length)%tabs.length];select(n);n.focus()}
      if(e.key==='Home'){e.preventDefault();select(tabs[0]);tabs[0].focus()}
      if(e.key==='End'){e.preventDefault();const l=tabs[tabs.length-1];select(l);l.focus()}});
  });
})();
/* media filter */
document.querySelectorAll('.filters button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.filters button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  const f=b.dataset.f;document.querySelectorAll('#rail .m').forEach(m=>m.hidden=!(f==='all'||m.dataset.k===f));
  document.getElementById('rail').scrollTo({left:0,behavior:'smooth'});
}));

/* quiet data field: drifting points, lines between near neighbors */
(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const c=document.getElementById('field'),x=c.getContext('2d');let w,h,pts,dpr=Math.min(devicePixelRatio||1,2);
  const init=()=>{w=c.width=innerWidth*dpr;h=c.height=innerHeight*dpr;c.style.width=innerWidth+'px';c.style.height=innerHeight+'px';
    const n=Math.round(innerWidth*innerHeight/26000);pts=Array.from({length:n},()=>({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.12*dpr,vy:(Math.random()-.5)*.12*dpr}))};
  const D=130*dpr;let line,dot;
  const readColors=()=>{const cs=getComputedStyle(document.documentElement);line=cs.getPropertyValue('--field-line').trim();dot=cs.getPropertyValue('--field-dot').trim()};
  readColors();document.addEventListener('themechange',readColors);
  const tick=()=>{x.clearRect(0,0,w,h);
    for(const p of pts){p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>w)p.vx*=-1;if(p.y<0||p.y>h)p.vy*=-1}
    for(let i=0;i<pts.length;i++){const a=pts[i];
      for(let j=i+1;j<pts.length;j++){const b=pts[j],dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy);
        if(d<D){x.strokeStyle=`rgba(${line},${(1-d/D)*.22})`;x.lineWidth=dpr*.7;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke()}}
      x.fillStyle=dot;x.beginPath();x.arc(a.x,a.y,1.1*dpr,0,7);x.fill()}
    requestAnimationFrame(tick)};
  init();addEventListener('resize',init);tick();
})();
