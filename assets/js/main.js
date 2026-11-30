// connieqinyang.com interactions: theme toggle, lite YouTube embed, media filter, background data field.
/* light / dark toggle (initial theme is set by the inline script in <head>) */
(()=>{
  const root=document.documentElement,btn=document.getElementById('themeToggle'),meta=document.querySelector('meta[name="theme-color"]');
  const apply=t=>{root.setAttribute('data-theme',t);btn.setAttribute('aria-label',t==='light'?'Switch to dark mode':'Switch to light mode');
    meta.setAttribute('content',t==='light'?'#F4F5F7':'#0C0E12');document.dispatchEvent(new Event('themechange'))};
  apply(root.getAttribute('data-theme')||'dark');
  btn.addEventListener('click',()=>{const t=root.getAttribute('data-theme')==='light'?'dark':'light';apply(t);try{localStorage.setItem('theme',t)}catch(e){}});
  matchMedia('(prefers-color-scheme: light)').addEventListener('change',e=>{let saved=null;try{saved=localStorage.getItem('theme')}catch(_){}if(!saved)apply(e.matches?'light':'dark')});
})();
/* hero: Schrödinger wave field (assets/js/wave-field.js), themed with the page */
(()=>{const c=document.getElementById('heroWave');if(!c||!window.WaveField)return;
  const wf=WaveField.mount(c,{theme:document.documentElement.getAttribute('data-theme')==='light'?'light':'dark',observe:document.getElementById('top')});
  document.addEventListener('themechange',()=>wf.setTheme(document.documentElement.getAttribute('data-theme')==='light'?'light':'dark'));
  addEventListener('pagehide',e=>{if(!e.persisted)wf.destroy()});
  /* the equation is a signature: it lights up only while the pointer is over the waves (right of the copy, near the band) */
  const hero=document.getElementById('top'),copy=hero.querySelector('.hero-copy'),eq=hero.querySelector('.hero-eq');
  const over=(x,y)=>{const h=hero.getBoundingClientRect(),c=copy.getBoundingClientRect();if(y<h.top||y>h.bottom)return false;
    return innerWidth<760?y<h.top+Math.min(300,h.height*.4):x>c.right+24&&y>h.top+h.height*.22&&y<h.top+h.height*.92};
  const lite=on=>eq&&eq.classList.toggle('lit',on);
  hero.addEventListener('pointermove',e=>lite(over(e.clientX,e.clientY)),{passive:true});
  hero.addEventListener('pointerdown',e=>lite(over(e.clientX,e.clientY)),{passive:true});
  hero.addEventListener('pointerleave',()=>lite(false));
})();
/* lite YouTube embed: load the player only on click */
document.getElementById('vid').addEventListener('click',function(){
  this.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/c6j6rxxjkP4?autoplay=1&rel=0" title="Putting AI Agents to Work | Nth AI Executive Fireside at Microsoft Ignite 2026" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>';
  this.style.cursor='default';
},{once:true});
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
  window.lightGroup=on;
  /* touch screens have no hover: draw the braces in, then step through the five areas on their own until the visitor taps a tag */
  const touch=matchMedia('(hover: none)').matches,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!('IntersectionObserver' in window)){set.classList.add('in');return}
  const G=['ctx','agents','llm','evals','gtm'];let k=0,cyc=null,taken=false;
  const stop=()=>{clearInterval(cyc);cyc=null};
  tags.forEach(t=>t.addEventListener('click',()=>{taken=true;stop()}));
  new IntersectionObserver(es=>{const vis=es[0].isIntersecting;if(vis)set.classList.add('in');
    if(!touch||still||taken)return;
    if(vis&&!cyc){on(G[k]);cyc=setInterval(()=>{k=(k+1)%G.length;on(G[k])},2600)}
    else if(!vis&&cyc){stop();off()}},{threshold:.35}).observe(set);
})();
/* research deck: a stack of cards; the front card shuffles to the back on a timer, via the arrows, the index, a swipe, or a click on a card behind */
(()=>{const deck=document.getElementById('deck');if(!deck)return;
  const cards=[...deck.querySelectorAll('.card')],ix=[...deck.querySelectorAll('.deck-ix button')],n=cards.length,
    num=document.getElementById('deckNum'),bar=document.getElementById('deckBar'),ctl=deck.querySelector('.deck-ctl'),
    still=matchMedia('(prefers-reduced-motion: reduce)').matches,T=5000;
  let cur=0,timer=null,visible=false,paused=false;
  const layout=()=>{cards.forEach((c,i)=>{const d=(i-cur+n)%n;c.style.setProperty('--d',d);c.classList.toggle('front',d===0);
      c.setAttribute('aria-hidden',d!==0);c.tabIndex=d===0?0:-1});
    ix.forEach((b,i)=>b.setAttribute('aria-current',i===cur));num.textContent=cur+1;ctl.dataset.g=cards[cur].dataset.g};
  const anim=(el,cls)=>{el.classList.remove('out','in');void el.offsetWidth;el.classList.add(cls)};
  cards.forEach(c=>c.addEventListener('animationend',()=>c.classList.remove('out','in')));
  const go=i=>{i=(i+n)%n;if(i===cur)return;const old=cards[cur],back=i===(cur-1+n)%n;cur=i;layout();
    if(!still)back?anim(cards[cur],'in'):anim(old,'out');arm()};
  const arm=()=>{clearTimeout(timer);bar.classList.remove('run');if(still||!visible||paused||document.hidden)return;
    void bar.offsetWidth;bar.style.setProperty('--t',T+'ms');bar.classList.add('run');timer=setTimeout(()=>go(cur+1),T)};
  document.getElementById('deckNext').addEventListener('click',()=>go(cur+1));
  document.getElementById('deckPrev').addEventListener('click',()=>go(cur-1));
  ix.forEach((b,i)=>b.addEventListener('click',()=>go(i)));
  /* a click on a card peeking out behind brings it forward instead of following its link */
  let swiped=false;
  cards.forEach((c,i)=>c.addEventListener('click',e=>{if(swiped||!c.classList.contains('front')){e.preventDefault();if(!swiped)go(i)}swiped=false}));
  const stack=document.getElementById('deckStack');let x0=null;
  stack.addEventListener('pointerdown',e=>{x0=e.clientX;swiped=false});
  stack.addEventListener('pointerup',e=>{if(x0===null)return;const dx=e.clientX-x0;x0=null;if(Math.abs(dx)>40){swiped=true;go(cur+(dx<0?1:-1))}});
  stack.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){go(cur+1);cards[cur].focus()}else if(e.key==='ArrowLeft'){go(cur-1);cards[cur].focus()}});
  deck.addEventListener('mouseenter',()=>{paused=true;arm()});deck.addEventListener('mouseleave',()=>{paused=false;arm()});
  deck.addEventListener('focusin',()=>{paused=true;arm()});deck.addEventListener('focusout',e=>{if(!deck.contains(e.relatedTarget)){paused=false;arm()}});
  document.addEventListener('visibilitychange',arm);
  layout();
  if('IntersectionObserver' in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;arm()},{threshold:.4}).observe(stack);
})();
/* hero: "I build ..." typewriter, cycling through phrases in their group colors */
(()=>{const rot=document.getElementById('rot');if(!rot)return;
  const P=[...rot.querySelectorAll('.rot-item')].map(e=>({t:e.textContent,g:e.dataset.g}));if(!P.length)return;
  const out=document.createElement('span');out.className='rot-type';const caret=document.createElement('span');caret.className='rot-caret';
  rot.append(out,caret);
  const setG=g=>{out.dataset.g=g;rot.dataset.g=g;rot.style.setProperty('--g','var(--g-'+g+')')};
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){setG(P[0].g);out.textContent=P[0].t;return}
  const wait=ms=>new Promise(r=>setTimeout(r,ms));let i=0;
  (async function loop(){for(;;){const p=P[i];setG(p.g);rot.classList.add('typing');
    for(let k=1;k<=p.t.length;k++){out.textContent=p.t.slice(0,k);await wait(32)}
    rot.classList.remove('typing');await wait(1300);rot.classList.add('typing');
    for(let k=p.t.length;k>=0;k--){out.textContent=p.t.slice(0,k);await wait(14)}
    await wait(180);i=(i+1)%P.length}})();
})();
/* hero stats: odometer digits roll up to their values on load */
(()=>{const odos=[...document.querySelectorAll('.odo')];if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  odos.forEach(o=>{const v=o.dataset.n;o.textContent='';
    [...v].forEach(ch=>{const d=+ch,col=document.createElement('span');col.className='dg';
      for(let k=0;k<=d+10;k++){const s=document.createElement('span');s.textContent=k%10;col.appendChild(s)}
      col.dataset.d=d+10;o.appendChild(col)})});
  requestAnimationFrame(()=>setTimeout(()=>odos.forEach((o,oi)=>o.querySelectorAll('.dg').forEach((c,ci)=>{
    c.style.transitionDelay=(oi*.15+ci*.08)+'s';c.style.transform='translateY(calc('+(-c.dataset.d)+' * 1.1em))'})),250));
})();
/* hero orbit: clicking a symbol jumps to "What I build" with that group lit */
document.querySelectorAll('.sat').forEach(s=>s.addEventListener('click',()=>{
  document.getElementById('expertise').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  setTimeout(()=>window.lightGroup&&window.lightGroup(s.dataset.g),matchMedia('(prefers-reduced-motion: reduce)').matches?0:650)}));
/* Nth AI demo: type a question, show three disagreeing systems, then one governed answer */
(()=>{const ask=document.getElementById('ask');if(!ask)return;
  const S=[
    {q:'What was Q3 revenue?',src:[['ERP','$48.2M'],['CRM','$51.0M'],['Board deck','$46.7M']],a:'$47.9M',rule:'net revenue = bookings − refunds − credits issued before close'},
    {q:'How many active customers do we have?',src:[['CRM','1,284'],['Billing','1,197'],['Product analytics','1,402']],a:'1,231',rule:'active = paid in the last 90 days and not churned'},
    {q:'How many shipments are late this week?',src:[['ERP','37'],['Warehouse system','52'],['Supplier portal','29']],a:'41',rule:'late = past the committed date, excluding partial deliveries'}];
  const qEl=document.getElementById('askQ'),rows=[...ask.querySelectorAll('.ask-rows .r')],aEl=document.getElementById('askA'),rEl=document.getElementById('askRule'),
    chips=[...ask.querySelectorAll('.ask-chips .tag')],still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cur=0,run=0,timer=null,visible=false,hover=false;
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const fill=s=>{rows.forEach((r,k)=>{r.querySelector('dt').textContent=s.src[k][0];r.querySelector('dd').textContent=s.src[k][1]});aEl.textContent=s.a;rEl.textContent=s.rule};
  async function play(i,auto){const id=++run;clearTimeout(timer);cur=i;const s=S[i];
    chips.forEach((c,k)=>c.setAttribute('aria-pressed',k===i));
    if(still){qEl.textContent=s.q;fill(s);rows.forEach(r=>r.classList.add('in'));ask.classList.add('resolved');return}
    ask.classList.remove('resolved');rows.forEach(r=>r.classList.remove('in'));qEl.textContent='';await wait(250);
    for(const ch of s.q){if(id!==run)return;qEl.textContent+=ch;await wait(28)}
    fill(s);for(const r of rows){if(id!==run)return;await wait(220);r.classList.add('in')}
    await wait(650);if(id!==run)return;ask.classList.add('resolved');
    if(auto)timer=setTimeout(next,5200)}
  function next(){if(visible&&!hover&&!document.hidden)play((cur+1)%S.length,true);else timer=setTimeout(next,1500)}
  chips.forEach((c,k)=>c.addEventListener('click',()=>play(k,false)));
  ask.addEventListener('mouseenter',()=>hover=true);ask.addEventListener('mouseleave',()=>hover=false);
  ask.classList.add('resolved');
  if(!still&&'IntersectionObserver' in window){let started=false;
    new IntersectionObserver(es=>{visible=es[0].isIntersecting;if(visible&&!started){started=true;play(0,true)}},{threshold:.5}).observe(ask)}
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
