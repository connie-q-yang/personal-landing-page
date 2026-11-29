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
/* "What I build" set: hovering, focusing or tapping a tag lights up its group and explains it below */
(()=>{const set=document.getElementById('set');if(!set)return;
  const tags=[...set.querySelectorAll('.tag')],cap=document.getElementById('setCapText'),idle=cap.textContent;let active=null;
  const on=g=>{active=g;const m=set.querySelector('.tag-main[data-g="'+g+'"]');set.classList.add('dim');
    tags.forEach(t=>{const lit=t.dataset.g===g;t.classList.toggle('lit',lit);t.setAttribute('aria-pressed',lit)});
    const name=[...m.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();
    cap.innerHTML='<b>'+name+'.</b> '+m.dataset.desc};
  const off=()=>{active=null;set.classList.remove('dim');tags.forEach(t=>{t.classList.remove('lit');t.setAttribute('aria-pressed','false')});cap.textContent=idle};
  tags.forEach(t=>{t.setAttribute('aria-pressed','false');
    t.addEventListener('mouseenter',()=>on(t.dataset.g));t.addEventListener('focus',()=>on(t.dataset.g));
    t.addEventListener('click',()=>{active===t.dataset.g&&matchMedia('(hover: none)').matches?off():on(t.dataset.g)})});
  set.addEventListener('mouseleave',off);
})();
/* research tally: each column's digit rolls like an odometer and lands on its count, once, as it scrolls into view */
(()=>{const cols=[...document.querySelectorAll('.tally-col')];if(!cols.length)return;
  const land=c=>{const n=c.querySelector('.tally-n');n.querySelector('.roll').style.setProperty('--d',+n.dataset.n+10);c.classList.add('go')};
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window)){
    cols.forEach(c=>{c.querySelector('.roll').style.transition='none';land(c)});return}
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){land(e.target);io.unobserve(e.target)}}),{threshold:.5});
  cols.forEach(c=>io.observe(c));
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
