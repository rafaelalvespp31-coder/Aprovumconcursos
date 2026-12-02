/* eslint-disable */
// @ts-nocheck
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { initFx } from "./cinematic-fx";

/** Landing cinematográfica (portada do artefato). Devolve a função que desmonta tudo. */
export function initCinematic(root, opts) {
  const ticks = [], unl = [];
  const TK = (fn) => { gsap.ticker.add(fn); ticks.push(fn); };
  const L = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); unl.push(() => t.removeEventListener(ev, fn, o)); };
  window.APROVUM_auth = opts.auth;
  if (opts.loggedIn) {
    const nb = document.getElementById("navgo"); nb.textContent = "Meu painel"; nb.setAttribute("href", "/painel");
    const go = document.querySelector(".lg-go"); if (go) go.hidden = false;
    const ns = document.getElementById("navsign"); if (ns) ns.remove();
    const sg = document.getElementById("s1sign"); sg.setAttribute("href", "/painel"); sg.firstChild.textContent = "Ir para o painel";
    const sgo = document.getElementById("s1go"); if (sgo) sgo.remove();
  }
  let lenis = null, fxOff = null;
  const ctx = gsap.context(() => {


gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ignoreMobileResize:true});
gsap.config({force3D:true});
/* rolagem suave (inércia) integrada ao ScrollTrigger — deixa o vídeo e os efeitos fluidos */
lenis=null;
try{
  if(true){
    lenis=new Lenis({lerp:.09,smoothWheel:true,wheelMultiplier:.9});
    lenis.on("scroll",ScrollTrigger.update);
    TK(t=>lenis.raf(t*1000));
  }
}catch(e){lenis=null}
gsap.ticker.lagSmoothing(0);
/* scrub de vídeo: no máximo 1 busca por quadro, só quando a anterior terminou */
function makeScrub(v,fps){
  /* Avançando: o vídeo TOCA (decodificação contínua, sem buscas) com velocidade proporcional à distância até o alvo do scroll.
     Recuando ou em saltos grandes: busca quadro a quadro (uma por vez), suavizada. */
  const st={t:0,last:-1,cur:0,fps:fps,modo:"busca"};
  v.pause(); v.muted=true;
  const parar=()=>{ if(!v.paused) v.pause(); };
  TK(()=>{
    if(v.readyState<2) return;
    const d=(v.duration||1)-.05, tgt=Math.min(Math.max(st.t,0),d);
    const diff=tgt-v.currentTime;
    if(!v.seeking && diff>.035 && diff<2.5){
      st.modo="toca";
      const rate=Math.min(6,Math.max(.12,diff*4.5));
      if(Math.abs(v.playbackRate-rate)>.04) v.playbackRate=rate;
      if(v.paused){ const pr=v.play(); if(pr&&pr.catch) pr.catch(()=>{}); }
      return;
    }
    if(Math.abs(diff)<=.035){ parar(); return; }
    parar();
    if(st.modo==="toca"){ st.cur=v.currentTime; st.modo="busca"; }
    if(v.seeking) return;
    st.cur+=(tgt-st.cur)*.32; if(Math.abs(tgt-st.cur)<.004) st.cur=tgt;
    const q=Math.round(st.cur*st.fps)/st.fps;
    if(q!==st.last){st.last=q; v.currentTime=q}
  });
  return st;
}
const tl=(id,len)=>gsap.timeline({defaults:{ease:"none"},scrollTrigger:{trigger:id,start:"top top",end:"+="+len,scrub:.5,pin:true,anticipatePin:1}});

gsap.to("#bar",{scaleX:1,ease:"none",scrollTrigger:{trigger:document.body,start:"top top",end:"bottom bottom",scrub:.3}});

/* centralizações via GSAP (não conflita com transform) */

/* 1 — vídeo do herói avança com o scroll (homem → caveira → olho → campo de batalha) */
const v1=document.getElementById("s1v"), p1={t:0}, D1=17.95, K=18.62/17.95;   /* corta a cauda preta do vídeo; K reescala os tempos já marcados em 18,62 s */
{const hs=(window.matchMedia("(max-width:700px)").matches?"/landing/hero-m.mp4?v=g3":"/landing/hero.mp4?v=g3");fetch(hs,{method:"HEAD"}).then(r=>{if(r.ok&&/video/.test(r.headers.get("content-type")||""))v1.src=hs}).catch(()=>{});}
const sc1=makeScrub(v1,48);
const seek1=()=>{sc1.t=p1.t;};
const unlock1=()=>{v1.play().then(()=>v1.pause()).catch(()=>{});};
L(window,"touchstart",unlock1,{once:true,passive:true});L(window,"pointerdown",unlock1,{once:true});
v1.pause();
const steps=gsap.utils.toArray("#steps .step");
const T=[[.14,.27],[.30,.44],[.47,.61],[.64,.775],[.80,.925]].map(r=>r.map(v=>+(v*K).toFixed(4)));   /* o último entra junto da explosão (~17,3 s de 18,6 s = .925) */   /* entrada → saída de cada card */
/* cada card entra por um lado/ângulo diferente */
const FROM=[{x:90,rotateY:-22},{x:-90,rotateY:22},{y:90,rotateX:24},{x:-80,y:50,rotateY:16},{x:80,y:-60,rotateY:-16}];
const OUT=[{x:-70,y:-20},{x:70,y:20},{y:-80},{x:70,y:-30},{y:-90}];
const t1=tl("#s1",5400)
  .fromTo(p1,{t:0},{t:D1,duration:1,onUpdate:seek1},0)
  .to("#s1k",{xPercent:-110,opacity:0,duration:.1},.03)
  .to("#s1cta",{xPercent:-60,opacity:0,duration:.08},.03)
  .to(".hint",{opacity:0,duration:.04},0)
  .fromTo("#scrim",{opacity:0},{opacity:1,duration:.06},.1)
  .fromTo("#vdim",{opacity:0},{opacity:.5,duration:.08,ease:"none"},.1);
steps.forEach((el,i)=>{
  const [a,b]=T[i], last=i===steps.length-1;
  t1.fromTo(el,{autoAlpha:0,scale:.92,...FROM[i]},{autoAlpha:1,scale:1,x:0,y:0,rotateX:0,rotateY:0,rotateZ:0,duration:.09,ease:"power3.out"},a);
  t1.fromTo(el.querySelectorAll(".fill"),{scaleX:0},{scaleX:1,stagger:.012,duration:.06,ease:"power2.out"},a+.04);
  if(!last) t1.to(el,{autoAlpha:0,scale:.95,...OUT[i],duration:.065,ease:"power2.inOut"},b-.065);
  else t1.fromTo(el,{autoAlpha:1,scale:1,rotateZ:0,x:0},{autoAlpha:0,scale:1.8,rotateZ:7,x:60,duration:.014,ease:"power3.in",immediateRender:false},.922*K);   /* o card do Mentor é varrido pela explosão */
});


/* explosão do foguete (~.925): clarão, onda de choque, tremor e brilho do vídeo — o último card entra junto */
gsap.set("#s1v",{scale:1.04});
t1.fromTo("#vdim",{opacity:.5},{opacity:0,duration:.008,ease:"none"},.917*K)
  .fromTo("#vdim",{opacity:0},{opacity:.5,duration:.04,ease:"none"},.935*K)
  .fromTo("#boom",{autoAlpha:0},{autoAlpha:1,duration:.002},.915*K)
  .to("#boom",{autoAlpha:0,duration:.002},1.04)
  .fromTo("#boom .flash",{opacity:0},{opacity:.95,duration:.008,ease:"none"},.922*K)
  .to("#boom .flash",{opacity:0,duration:.05,ease:"power2.out"},.93*K)
  .fromTo("#boom .ring",{scale:0,opacity:.95},{scale:4.2,opacity:0,duration:.06,ease:"power2.out"},.924*K);
let sx=0,sy=0;
[[-16,7],[13,-9],[-10,11],[8,-6],[-4,3],[0,0]].forEach(([x,y],k)=>{
  t1.fromTo("#s1v",{x:sx,y:sy},{x,y,duration:.004,ease:"none"},.924*K+k*.004); sx=x;sy=y;
});


/* design v3: borda de luz, brilho, ícone hexagonal e varredura de luz na entrada */
const ICONS=['<rect x="6" y="3" width="20" height="26" rx="2"/><path d="M11 10h10M11 15h10M11 20h6"/>',
 '<path d="M4 7c4-2 8-2 12 1 4-3 8-3 12-1v18c-4-2-8-2-12 1-4-3-8-3-12-1z"/><path d="M16 8v18"/>',
 '<path d="M5 26h6V18H5zM13 26h6V11h-6zM21 26h6V5h-6z"/>',
 '<circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="4"/><path d="M16 2v6M16 24v6M2 16h6M24 16h6"/>',
 '<rect x="12" y="3" width="8" height="15" rx="4"/><path d="M7 15a9 9 0 0018 0M16 24v5M11 29h10"/>'];
steps.forEach((el,i)=>{
  const card=el.querySelector(".card");
  card.insertAdjacentHTML("afterbegin",'<i class="edge"></i><i class="sheen"></i>');
  card.insertAdjacentHTML("beforeend",'<span class="badge"><svg viewBox="0 0 32 32">'+ICONS[i]+'</svg></span>');
  const tgb=card.querySelector(".tg b span"); tgb.insertAdjacentHTML("afterbegin",'<span class="live-dot"></span>');
  t1.fromTo(card.querySelector(".sheen"),{opacity:0},{opacity:1,duration:.02},T[i][0]+.02);
});

/* O OLHO abre do ponto da explosão, no mesmo instante do clarão, e revela a imagem 2 já alinhado */
t1.fromTo("#eye",{"--r":"0%"},{"--r":"200%",duration:.085,ease:"power2.inOut"},.924*K)
  .fromTo("#eyeimg",{scale:1.7},{scale:1,duration:.1,ease:"power2.out"},.924*K)
  .fromTo("#eyek",{autoAlpha:0,y:60},{autoAlpha:1,y:0,duration:.05,ease:"power2.out"},.924*K+.06)
  .to({},{duration:.12},1);   /* mantém a imagem 2 na tela um instante antes de soltar para a próxima */
/* DISPARO no fim da cena do olho: clarão na base, onda de choque e tremor — logo depois a tela se abre por baixo */
t1.fromTo("#shot .sf",{opacity:0},{opacity:1,duration:.008,ease:"none"},1.03)
  .to("#shot .sf",{opacity:0,duration:.05,ease:"power2.out"},1.04)
  .fromTo("#shot .sr",{scale:0,opacity:.95},{scale:6,opacity:0,duration:.07,ease:"power2.out"},1.03);
let ex=0,ey=0;
[[-14,8],[11,-9],[-8,6],[5,-3],[0,0]].forEach(([x,y],k)=>{
  t1.fromTo("#eye",{x:ex,y:ey},{x,y,duration:.005,ease:"none",immediateRender:false},1.03+k*.005); ex=x;ey=y;
});

t1.eventCallback("onUpdate",()=>{
  const pr=t1.time();
  steps.forEach((el,i)=>{const on=pr>=T[i][0]&&pr<=T[i][1]+.01; if(el._on!==on){el._on=on;el.classList.toggle("act",on)}});
});

/* detalhes expansíveis + tilt 3D */
steps.forEach(el=>{
  const card=el.querySelector(".card"), ul=el.querySelector("ul.x"), btn=el.querySelector(".more");
  btn.addEventListener("click",()=>{
    const open=btn.classList.toggle("open");
    gsap.to(ul,{height:open?"auto":0,duration:.4,ease:"power2.inOut"});
    if(open) gsap.fromTo(ul.children,{x:-12,opacity:0},{x:0,opacity:1,stagger:.08,duration:.3,delay:.1});
  });
  el.addEventListener("pointermove",e=>{
    const r=card.getBoundingClientRect(), x=(e.clientX-r.left)/r.width, y=(e.clientY-r.top)/r.height;
    gsap.to(card,{rotateY:(x-.5)*7,rotateX:(.5-y)*7,duration:.35,ease:"power2.out",overwrite:"auto"});
    card.style.setProperty("--mx",x*100+"%"); card.style.setProperty("--my",y*100+"%");
  });
  el.addEventListener("pointerleave",()=>gsap.to(card,{rotateX:0,rotateY:0,duration:.5,ease:"power3.out"}));
});

/* questão interativa */
const res=document.getElementById("res");
document.querySelectorAll("#opts button").forEach(b=>b.addEventListener("click",()=>{
  document.querySelectorAll("#opts button").forEach(x=>x.classList.remove("right","wrong"));
  const ok=!!b.dataset.ok; b.classList.add(ok?"right":"wrong");
  res.style.color=ok?"#3fd07a":"#ff8a8f";
  res.textContent=ok?"Correto! O homicídio simples está no art. 121 do CP.":"Quase. Tente de novo.";
  gsap.fromTo(b,{x:ok?0:-6},{x:0,duration:.4,ease:"elastic.out(1,.3)"});
  if(ok){const r=b.getBoundingClientRect();burst(r.left+r.width/2,r.top+r.height/2,14)}
}));

/* mentor: onda sonora animada */
const wave=document.getElementById("wave");
for(let i=0;i<34;i++){const e=document.createElement("i");e.style.animationDelay=(i*0.05%0.9)+"s";e.style.animationDuration=(0.6+((i*37)%50)/100)+"s";wave.appendChild(e)}
const mic=document.getElementById("mic"), mentor=document.getElementById("mentor");
mic.addEventListener("click",()=>{const on=mentor.classList.toggle("live");mic.firstChild.textContent=on?"■ Pausar":"● Ouvir o Mentor"});

/* 3 — close da caveira, palavras entram uma a uma */
const w=gsap.utils.toArray("#s3 .words span");
const t3=tl("#s3",2200).fromTo("#s3bg",{scale:1.35},{scale:1},0);
w.forEach((el,i)=>t3.fromTo(el,{xPercent:-30,opacity:0},{xPercent:0,opacity:1,duration:.18},.1+i*.22));

/* ================= MODO JOGO ================= */
function burst(x,y,n){
  n=n||14;
  for(let i=0;i<n;i++){
    const e=document.createElement("i"); e.className="spark";
    e.style.left=x+"px"; e.style.top=y+"px"; if(i%3===0) e.style.background="#ff3a3a";
    document.body.appendChild(e);
    const a=Math.random()*Math.PI*2, d=60+Math.random()*110;
    gsap.to(e,{x:Math.cos(a)*d,y:Math.sin(a)*d+30,rotation:Math.random()*360,opacity:0,scale:.2,duration:.7+Math.random()*.4,ease:"power2.out",onComplete:()=>e.remove()});
  }
}
const Q=[
 {art:"Código Penal · art. 121",t:"O homicídio simples é punido com pena de reclusão de seis a vinte anos.",a:1,e:"O art. 121, caput, prevê reclusão de 6 a 20 anos."},
 {art:"Código Penal · art. 155",t:"Subtrair coisa alheia móvel, para si ou para outrem, sem violência nem grave ameaça, configura o crime de roubo.",a:0,e:"Sem violência ou grave ameaça é furto (art. 155). Roubo é o art. 157."},
 {art:"Lei de Execução Penal · art. 11",t:"A assistência ao preso e ao internado abrange as modalidades material, à saúde, jurídica, educacional, social e religiosa.",a:1,e:"São as seis assistências previstas no art. 11 da LEP."},
 {art:"Constituição · art. 5º, XLVII",t:"A Constituição Federal veda, em qualquer hipótese, a pena de morte.",a:0,e:"Ela admite a pena de morte em caso de guerra declarada."},
 {art:"Constituição · art. 144",t:"As polícias penais integram os órgãos de segurança pública, cabendo a elas a segurança dos estabelecimentos penais.",a:1,e:"O art. 144 inclui as polícias penais e, no §5º-A, lhes atribui a segurança dos estabelecimentos penais."},
 {art:"Constituição · art. 5º, XXXIX",t:"Não há crime sem lei anterior que o defina, nem pena sem prévia cominação legal.",a:1,e:"É o princípio da legalidade (reserva legal e anterioridade)."}
];
const G={i:0,ok:0,st:0,locked:false,active:false,time:15,done:false};
const deck=document.getElementById("gdeck"), fb=document.getElementById("gfb"), bar=document.getElementById("gtime");
const $=id=>document.getElementById(id);
function stats(){ $("gs-ok").textContent=G.ok; $("gs-st").textContent=G.st; $("gs-n").textContent=Math.min(G.i+1,Q.length)+"/"+Q.length; }
function build(){
  deck.innerHTML="";
  Q.forEach((q,k)=>{
    const c=document.createElement("div"); c.className="gc"; c.dataset.k=k;
    c.innerHTML='<span class="gtag"><span>'+q.art+'</span></span><p class="gq">'+q.t+'</p><div class="ghint"><span>← Errado</span><span>Certo →</span></div><span class="stamp no">Errado</span><span class="stamp ok">Certo</span>';
    deck.appendChild(c);
  });
  [...deck.children].reverse().forEach(c=>deck.appendChild(c)); /* carta 0 por cima */
  stack(true);
}
function stack(imm){
  [...deck.children].forEach(c=>{
    if(c.classList.contains("sum")) return;
    const d=+c.dataset.k-G.i;
    if(d<0) return;
    const to=d===0?{scale:1,y:0,opacity:1,x:0,rotation:0}:d===1?{scale:.94,y:22,opacity:.85,x:0,rotation:0}:d===2?{scale:.88,y:44,opacity:.6,x:0,rotation:0}:{scale:.82,y:60,opacity:0,x:0,rotation:0};
    gsap.to(c,{...to,duration:imm?0:.45,ease:"power3.out",overwrite:true});
    c.style.zIndex=20-d; c.style.pointerEvents=d===0?"auto":"none";
  });
}
function top(){return deck.querySelector('.gc[data-k="'+G.i+'"]')}
function say(ok,msg,why){
  fb.className="gfb"+(ok?"":" no");
  fb.innerHTML="<b>"+msg+"</b>"+why;
  gsap.killTweensOf(fb); gsap.fromTo(fb,{opacity:0,y:14},{opacity:1,y:0,duration:.3});
}
function answer(v){
  if(G.locked||!G.active||G.done) return;
  const q=Q[G.i], c=top(); if(!c) return;
  G.locked=true;
  const ok=(v===q.a);
  if(ok){G.ok++;G.st++}else G.st=0;
  stats();
  const r=c.getBoundingClientRect();
  const dir=v===1?1:v===0?-1:(Math.random()<.5?-1:1);
  gsap.to(c,{x:dir*(innerWidth*.8),rotation:dir*24,opacity:0,duration:.5,ease:"power2.in"});
  if(ok){burst(r.left+r.width/2,r.top+r.height/2,18); if(navigator.vibrate) navigator.vibrate(18)}
  else{gsap.fromTo(deck,{x:-10},{x:0,duration:.5,ease:"elastic.out(1,.3)"}); if(navigator.vibrate) navigator.vibrate([30,40,30])}
  say(ok, v===null?"Tempo esgotado":ok?"Correto":"Era "+(q.a?"CERTO":"ERRADO"), q.e);
  setTimeout(()=>{
    G.i++; G.locked=false; G.time=15;
    if(G.i>=Q.length){ finish(); } else { stats(); stack(); }
  },1900);
}
function finish(){
  G.done=true; stats(); gsap.to(fb,{opacity:0,duration:.3});
  const n=G.ok, t=Q.length, tit=n>=5?"Aprovado!":n>=3?"Quase lá":"Bora treinar";
  const c=document.createElement("div"); c.className="gc sum";
  c.innerHTML='<span class="gtag"><span>Resultado</span></span><div class="big">'+n+'<i>/'+t+'</i></div><h4>'+tit+'</h4><p>'+(n>=5?"Mandou bem. É esse o nível que a aprovação pede.":n>=3?"Você está no caminho. Mais uma rodada e fecha.":"Errar aqui custa nada. Reveja os comentários e tente de novo.")+'</p><button type="button" id="gagain">Jogar de novo</button>';
  c.style.zIndex=30; deck.appendChild(c);
  gsap.fromTo(c,{scale:.85,opacity:0,y:30},{scale:1,opacity:1,y:0,duration:.5,ease:"back.out(1.6)"});
  if(n>=4) burst(innerWidth/2,innerHeight/2,26);
  c.querySelector("#gagain").addEventListener("click",()=>{Object.assign(G,{i:0,ok:0,st:0,locked:false,done:false,time:15});stats();build();gsap.to(fb,{opacity:0,duration:.2})});
}
/* arrastar */
let drag=null;
deck.addEventListener("pointerdown",e=>{
  const c=e.target.closest(".gc"); if(!c||c!==top()||G.locked||!G.active||G.done) return;
  drag={c,x0:e.clientX,id:e.pointerId}; c.setPointerCapture(e.pointerId);
});
deck.addEventListener("pointermove",e=>{
  if(!drag) return;
  const dx=e.clientX-drag.x0;
  gsap.set(drag.c,{x:dx,rotation:dx/16});
  drag.c.querySelector(".stamp.ok").style.opacity=Math.max(0,Math.min(1,dx/110));
  drag.c.querySelector(".stamp.no").style.opacity=Math.max(0,Math.min(1,-dx/110));
});
function release(e){
  if(!drag) return;
  const dx=e.clientX-drag.x0, c=drag.c; drag=null;
  if(dx>100) answer(1); else if(dx<-100) answer(0);
  else{ gsap.to(c,{x:0,rotation:0,duration:.6,ease:"elastic.out(1,.55)"}); c.querySelectorAll(".stamp").forEach(x=>x.style.opacity=0); }
}
deck.addEventListener("pointerup",release); deck.addEventListener("pointercancel",release);
document.querySelectorAll("#gbtns button").forEach(b=>b.addEventListener("click",()=>answer(+b.dataset.a)));
L(window,"keydown",e=>{ if(!G.active) return; if(e.key==="ArrowRight") answer(1); if(e.key==="ArrowLeft") answer(0); });
/* cronômetro (só corre com a cena ativa) */
TK(()=>{
  if(!G.active||G.locked||G.done) return;
  G.time-=gsap.ticker.deltaRatio()/60;
  gsap.set(bar,{scaleX:Math.max(0,G.time/15)});
  if(G.time<=0) answer(null);
});
build(); stats();

/* cena: pinada, cartas entram com o scroll; o jogo só vale com a cena em tela */
const tg=tl("#game",1500)
  .fromTo("#gbg",{scale:1.25},{scale:1.03,duration:1},0)
  .fromTo("#gdim",{opacity:.25},{opacity:.7,duration:.5},0)
  .fromTo("#gleft",{x:-90,opacity:0},{x:0,opacity:1,duration:.3,ease:"power2.out"},.05)
  .fromTo("#gdeck",{y:"85vh",rotate:9,opacity:0},{y:0,rotate:0,opacity:1,duration:.35,ease:"power2.out"},.1)
  .fromTo("#gbtns",{y:40,opacity:0},{y:0,opacity:1,duration:.2},.38)
  .to({},{duration:.3},.7);
tg.eventCallback("onUpdate",()=>{ const p=tg.progress(); const on=p>=.45&&p<.99; if(on!==G.active){G.active=on; if(!on) gsap.set(bar,{scaleX:G.locked?0:G.time/15});} });


/* 4 — soldado em tela cheia: empurra a câmera, título se preenche, texto e pilares entram em sequência */
tl("#s4",2600)
  .fromTo("#s4bg",{scale:1.34},{scale:1.03,duration:1},0)
  .fromTo("#s4t",{xPercent:25},{xPercent:-18,duration:1},0)
  .fromTo("#s4 .s4frame i",{opacity:0,scale:1.5},{opacity:1,scale:1,stagger:.025,duration:.14,ease:"power2.out"},.02)
  .fromTo("#s4c .tg",{opacity:0,y:20},{opacity:1,y:0,duration:.08,ease:"power2.out"},.12)
  .fromTo("#s4h .si",{yPercent:118},{yPercent:0,stagger:.022,duration:.1,ease:"power3.out"},.18)
  .fromTo("#s4 .s4p",{opacity:0,y:18},{opacity:1,y:0,duration:.09,ease:"power2.out"},.42)
  .fromTo("#s4 .s4pil li",{opacity:0,y:30},{opacity:1,y:0,stagger:.07,duration:.1,ease:"power3.out"},.52)
  .fromTo("#s4go",{opacity:0},{opacity:1,duration:.08},.82)
  .to({},{duration:.1},.9);

/* 5 — vídeo avança com o scroll e, no fim, abre a tela de login original do site */
const vid=document.getElementById("s5v"), prox={t:0};
const sc5=makeScrub(vid,48);
const seek=()=>{sc5.t=prox.t;};
const unlock=()=>{vid.play().then(()=>vid.pause()).catch(()=>{});window.removeEventListener("touchstart",unlock);window.removeEventListener("pointerdown",unlock)};
L(window,"touchstart",unlock,{once:true,passive:true});L(window,"pointerdown",unlock,{once:true});
vid.pause();

tl("#s5",3200)
  .fromTo(prox,{t:0},{t:6.04,duration:.3,onUpdate:seek},0)
  .fromTo("#lg",{autoAlpha:0},{autoAlpha:1,duration:.06,ease:"none"},.3)
  .fromTo(".nav",{autoAlpha:1},{autoAlpha:0,duration:.04,ease:"none"},.32)
  .fromTo("#lghead",{y:-34,opacity:0},{y:0,opacity:1,duration:.08,ease:"power2.out"},.34)
  .fromTo("#lgcena",{opacity:0,x:-90},{opacity:1,x:0,duration:.16,ease:"power2.out"},.33)
  .fromTo("#lg .login-arte",{opacity:0,y:-30},{opacity:1,y:0,duration:.12,ease:"power2.out"},.33)
  .fromTo("#lgpanel",{y:60,opacity:0,clipPath:"inset(0px 0px 760px 0px)"},{y:0,opacity:1,clipPath:"inset(-60px -60px -60px -60px)",duration:.16,ease:"power2.out"},.4)
  .fromTo("#lg .login-barras-titulo, #lg .login-titulo",{y:22,opacity:0},{y:0,opacity:1,stagger:.02,duration:.07,ease:"power2.out"},.46)
  .fromTo("#lgform > *:not([hidden])",{x:28,opacity:0},{x:0,opacity:1,stagger:.014,duration:.06,ease:"power2.out"},.5)
  .fromTo("#lg .login-pilares li",{y:26,opacity:0},{y:0,opacity:1,stagger:.02,duration:.07,ease:"power2.out"},.56)
  .fromTo("#lg .login-rodape",{opacity:0},{opacity:1,duration:.06},.62)
  .to({},{duration:.01},.71);

/* tela de login: brilho que segue o ponteiro, olho da senha, validação e envio */
(function(){
  const panel=document.getElementById("lgpanel"), miolo=panel.querySelector(".login-painel-miolo");
  panel.addEventListener("pointermove",e=>{const r=miolo.getBoundingClientRect();miolo.style.setProperty("--mx",((e.clientX-r.left)/r.width*100)+"%");miolo.style.setProperty("--my",((e.clientY-r.top)/r.height*100)+"%")});
  const form=document.getElementById("lgform"), em=document.getElementById("login-email"), pw=document.getElementById("login-senha");
  const eyeBtn=document.getElementById("lgeye"), on=document.getElementById("eye-on"), off=document.getElementById("eye-off");
  eyeBtn.addEventListener("click",()=>{const show=pw.type==="password";pw.type=show?"text":"password";on.style.display=show?"none":"";off.style.display=show?"":"none";eyeBtn.setAttribute("aria-pressed",String(show));eyeBtn.setAttribute("aria-label",show?"Ocultar senha":"Mostrar senha")});
  const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const err=(k,msg)=>{const c=document.getElementById("c-"+k),e=document.getElementById("e-"+k);c.classList.toggle("login-campo-erro",!!msg);e.hidden=!msg;e.textContent=msg||""};
  em.addEventListener("input",()=>err("email",""));pw.addEventListener("input",()=>err("senha",""));
  const aviso=document.getElementById("lgaviso");
  const note=(html,bad)=>{aviso.hidden=false;aviso.className="login-aviso"+(bad?" login-aviso-erro":"");aviso.innerHTML="<span>"+html+"</span>";gsap.fromTo(aviso,{opacity:0,y:-6},{opacity:1,y:0,duration:.3})};
  form.addEventListener("submit",async e=>{
    e.preventDefault(); aviso.hidden=true;
    const email=em.value.trim(), pass=pw.value;
    const m1=!email?"Informe seu e-mail.":!EMAIL.test(email)?"Informe um e-mail válido.":"", m2=!pass?"Informe a senha.":"";
    err("email",m1); err("senha",m2);
    if(m1||m2){gsap.fromTo(panel,{x:-8},{x:0,duration:.5,ease:"elastic.out(1,.3)"});(m1?em:pw).focus();return}
    const btn=document.getElementById("lgsubmit"), txt=document.getElementById("lgsubtxt");
    btn.disabled=true; btn.classList.add("loading"); txt.textContent="Entrando…";
    try{
      /* Para ligar ao login real: window.APROVUM_auth = async ({email,senha,lembrar}) => {...} */
      if(typeof window.APROVUM_auth==="function"){
        await window.APROVUM_auth({email,senha:pass,lembrar:document.getElementById("lgremember").checked});
        note("Acesso confirmado.",false);
      }else{
        await new Promise(r=>setTimeout(r,650));
        note('Esta é a página de apresentação. O login real fica em <a class="login-link" href="https://aprovumconcursos.com.br/entrar" target="_blank" rel="noopener">aprovumconcursos.com.br/entrar</a>.',false);
      }
    }catch(x){note(x&&x.message?x.message:"Não foi possível entrar.",true)}
    btn.disabled=false; btn.classList.remove("loading"); txt.textContent="Entrar na operação";
  });
})();

/* botão do menu leva ao card de login */
if(!opts.loggedIn) ["navgo","s1go"].forEach(id=>document.getElementById(id).addEventListener("click",e=>{e.preventDefault();(lenis?lenis.scrollTo(document.documentElement.scrollHeight,{duration:2.2}):window.scrollTo({top:document.documentElement.scrollHeight,behavior:"smooth"}))}));


/* ================= CAMADA CINEMATOGRÁFICA ================= */
{
const q=id=>document.getElementById(id);
const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine=window.matchMedia("(pointer:fine)").matches;
const small=window.matchMedia("(max-width:700px)").matches;
let locked=true, ready=false;
try{history.scrollRestoration="manual"}catch(e){}
window.scrollTo(0,0);
L(window,"scroll",()=>{if(locked&&window.scrollY>0)window.scrollTo(0,0)},{passive:true});
if(lenis) lenis.stop();

/* títulos: palavra por palavra */
function splitWords(el){
  const out=[];
  (function walk(n){
    Array.from(n.childNodes).forEach(c=>{
      if(c.nodeType===3){
        const f=document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(tok=>{
          if(!tok) return;
          if(/^\s+$/.test(tok)){f.appendChild(document.createTextNode(" "));return}
          const w=document.createElement("span"); w.className="sw";
          const i=document.createElement("span"); i.className="si"; i.textContent=tok;
          w.appendChild(i); f.appendChild(w); out.push(i);
        });
        n.replaceChild(f,c);
      }else if(c.nodeType===1&&c.tagName!=="BR") walk(c);
    });
  })(el);
  return out;
}
const words=splitWords(q("s1k")), eb=q("s1e").firstElementChild;
gsap.set(words,{yPercent:118});
gsap.set(eb,{clipPath:"inset(0 100% 0 0)"});
gsap.set([".nav .logo","#navsign","#navgo"],{y:-26,opacity:0});
gsap.set("#s1cta .cta",{y:26,opacity:0});

/* barra de progresso real: fontes + imagens + buffer do vídeo */
const pn=q("pre-n"), pb=q("pre-bar"), t0=performance.now();
let shown=0, fontsOK=!document.fonts, loadOK=document.readyState==="complete", done=false;
if(document.fonts) document.fonts.ready.then(()=>{fontsOK=true});
L(window,"load",()=>{loadOK=true});
const vr=()=>{try{const b=v1.buffered;if(!b.length||!isFinite(v1.duration)||!v1.duration)return 0;return Math.min(1,b.end(b.length-1)/(v1.duration*.3))}catch(e){return 0}};
function finish(){
  const tI=gsap.timeline({onComplete(){
    locked=false; ready=true; if(lenis) lenis.start();
    q("pre").style.display="none"; q("rail").classList.remove("off");
    ScrollTrigger.refresh();
  }});
  tI.to("#pre .pre-in",{scale:.94,opacity:0,duration:.5,ease:"power2.in"},0)
    .to("#pre",{clipPath:"inset(0 0 100% 0)",duration:1.2,ease:"expo.inOut"},.3)
    .fromTo("#s1v",{scale:1.18},{scale:1.04,duration:3.4,ease:"power3.out"},.3)
    .to(eb,{clipPath:"inset(0 0% 0 0)",duration:1.2,ease:"power3.out"},.85)
    .to(words,{yPercent:0,duration:1.35,stagger:.09,ease:"expo.out"},.95)
    .to([".nav .logo","#navsign","#navgo"],{y:0,opacity:1,duration:1,stagger:.1,ease:"expo.out"},1.1)
    .to("#s1cta .cta",{y:0,opacity:1,duration:1,stagger:.12,ease:"expo.out"},1.9);
  if(reduce) tI.timeScale(6);
}
const tick=()=>{
  if(done) return;
  const el=(performance.now()-t0)/1000;
  let v=vr(); if(v===0&&el>2.5) v=1;                 /* iOS não pré-carrega vídeo: não espera por ele */
  const target=el>7?1:(fontsOK?.15:0)+(loadOK?.25:0)+.6*v;
  shown+=(target-shown)*.09;
  const n=Math.min(100,Math.round(shown*100));
  pn.textContent=n+"%"; pb.style.transform="scaleX("+(shown).toFixed(3)+")";
  if(shown>.985&&el>(reduce?.2:1.5)){done=true;pn.textContent="100%";pb.style.transform="scaleX(1)";gsap.ticker.remove(tick);finish()}
};
TK(tick);

/* cena ativa + trilho lateral */
const ids=["s1","s3","game","s4","s5"];
let pinCache=null;
const pins=()=>{if(pinCache)return pinCache;const a=ids.map(id=>ScrollTrigger.getAll().find(s=>s.pin&&s.trigger&&s.trigger.id===id));if(a.every(Boolean))pinCache=a;return a};
ScrollTrigger.addEventListener("refresh",()=>{pinCache=null});
const rail=q("rail"), rb=Array.from(rail.querySelectorAll("button"));
let act=-1;
rb.forEach((b,i)=>b.addEventListener("click",()=>{
  const st=pins()[i]; if(!st) return;
  const y=st.start+(i===0?0:2);
  lenis?lenis.scrollTo(y,{duration:2,easing:t=>1-Math.pow(1-t,4)}):window.scrollTo({top:y,behavior:"smooth"});
}));
function updRail(){
  const P=pins(), y=window.scrollY, h=window.innerHeight; let a=0;
  P.forEach((st,i)=>{if(st&&y>=st.start-h*.55) a=i});
  if(a!==act){act=a;rb.forEach((b,i)=>{b.classList.toggle("on",i===a);if(i===a)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current")})}
  const s5=P[4]; const login=s5&&y>s5.start+(s5.end-s5.start)*.34;
  rail.classList.toggle("off",!ready||login);
}

/* só ao rolar (antes rodava em todo quadro do ticker, varrendo os gatilhos) */
let railRaf=0;
L(window,"scroll",()=>{if(railRaf)return;railRaf=requestAnimationFrame(()=>{railRaf=0;updRail()})},{passive:true});
ScrollTrigger.addEventListener("refresh",updRail);

/* cursor em anel + botão de entrar magnético (só com mouse) */
if(fine&&!reduce){
  const c=q("cur"); let shownC=false;
  const qx=gsap.quickTo(c,"x",{duration:.45,ease:"power3"}), qy=gsap.quickTo(c,"y",{duration:.45,ease:"power3"});
  const nb=q("navgo"); let mx=null,my=null;
  L(window,"pointermove",e=>{
    if(e.pointerType==="touch") return;
    if(!shownC){shownC=true;gsap.set(c,{x:e.clientX,y:e.clientY,opacity:1})}
    qx(e.clientX); qy(e.clientY);
    const t=e.target&&e.target.closest?e.target:null;
    const inp=t&&t.closest("input,textarea"), hot=t&&t.closest("a,button,.card,label,[role=button]");
    c.classList.toggle("txt",!!inp); c.classList.toggle("hot",!!hot&&!inp);
    if(ready){
      if(!mx){mx=gsap.quickTo(nb,"x",{duration:.5,ease:"power3"});my=gsap.quickTo(nb,"y",{duration:.5,ease:"power3"})}
      const r=nb.getBoundingClientRect(), dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2), d=Math.hypot(dx,dy);
      if(d<110){mx(dx*.28);my(dy*.28)}else{mx(0);my(0)}
    }
  },{passive:true});
  L(document.documentElement,"mouseleave",()=>gsap.to(c,{opacity:0,duration:.2}));
  L(document.documentElement,"mouseenter",()=>gsap.to(c,{opacity:1,duration:.2}));
}

/* o eyebrow sai junto do título quando a rolagem começa */
t1.to("#s1e",{xPercent:-110,opacity:0,duration:.1},.03);

/* ===== transições profissionais entre cenas (4 estilos) ===== */
{
const pinsB=()=>["s1","s3","game","s4","s5"].map(id=>ScrollTrigger.getAll().find(x=>x.pin&&x.trigger&&x.trigger.id===id));
const seam=document.getElementById("seam");
const bridge=(i,build)=>{
  const t=gsap.timeline({defaults:{ease:"none"},scrollTrigger:{start:()=>{const a=pinsB()[i];return a?a.end:0},end:()=>{const b=pinsB()[i+1];return b?b.start:1},scrub:.5,invalidateOnRefresh:true}});
  t.to({},{duration:1},0);                                   /* a linha do tempo dura exatamente 1 = troca de imagem completa */
  /* luz de junção: acompanha, ao pixel, a borda entre a imagem que sai e a que entra */
  t.fromTo(seam,{y:"100vh"},{y:"0vh",duration:1},0)
   .fromTo(seam,{opacity:0},{opacity:1,duration:.16,ease:"power1.out"},0)
   .to(seam,{opacity:0,duration:.16,ease:"power1.in"},.84);
  build(t);
};
const flare=document.querySelector("#trans .flare");
const stages=["s1","s3","game","s4","s5"].map(id=>document.getElementById(id).querySelector(":scope>.stage"));
/* a cena que chega é PUXADA de baixo para cima por cima da que sai: a antiga recua (parallax, escala, escurece) e a nova sobe ancorada na junção */
const PULL=[
  {f:.55,sc:.95,op:.45,g:.32,gs:1.10},
  {f:.50,sc:.94,op:.40,g:.40,gs:1.14},
  {f:.60,sc:.96,op:.45,g:.30,gs:1.08},
  {f:.50,sc:.94,op:.35,g:.38,gs:1.12}
];
PULL.forEach((c,i)=>bridge(i,t=>{
  t.fromTo(stages[i],{y:0,scale:1,opacity:1},{y:(c.f*100)+"vh",scale:c.sc,opacity:c.op,duration:1,ease:"none"},0)
   .fromTo(stages[i+1],{y:(-c.g*100)+"vh",scale:c.gs},{y:0,scale:1,duration:1,ease:"none"},0);
  if(i===0){
    /* o tiro abre uma fresta de luz no centro da base, que se alarga e rasga a tela para cima */
    t.fromTo(flare,{y:"100vh"},{y:"0vh",duration:1},0)
     .fromTo(flare,{scaleX:0,scaleY:1,opacity:0},{scaleX:1,opacity:1,duration:.3,ease:"power3.out"},0)
     .to(flare,{scaleY:24,opacity:0,duration:.4,ease:"power3.in"},.45);
  }
}));

/* título "APROVUM" se preenche de vermelho com a rolagem */
gsap.fromTo("#s4t",{"--f":"0%"},{"--f":"100%",ease:"none",scrollTrigger:{start:()=>{const a=pinsB()[3];return a?a.start:0},end:()=>{const a=pinsB()[3];return a?a.end:1},scrub:.6,invalidateOnRefresh:true}});

/* cena do soldado: o fundo e a luz acompanham o mouse */
{
  const s4=document.getElementById("s4"), bg=document.getElementById("s4bg"), sp=document.getElementById("s4spot");
  if(s4&&bg&&!reduce&&fine){
    const qx=gsap.quickTo(bg,"x",{duration:.8,ease:"power3"}), qy=gsap.quickTo(bg,"y",{duration:.8,ease:"power3"});
    s4.addEventListener("pointermove",e=>{const r=s4.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;qx((.5-x)*26);qy((.5-y)*18);sp.style.setProperty("--sx",x*100+"%");sp.style.setProperty("--sy",y*100+"%")});
    s4.addEventListener("pointerleave",()=>{qx(0);qy(0)});
  }
}

/* ===== cards de apresentação v5 ===== */
const stepsEl=Array.from(document.querySelectorAll("#steps .step"));
stepsEl.forEach((el,i)=>{
  const card=el.querySelector(".card");
  ["a","b","c","d"].forEach(k=>el.insertAdjacentHTML("beforeend",'<i class="br '+k+'"></i>'));
  card.insertAdjacentHTML("beforeend",'<i class="scan"></i>');
  card.insertAdjacentHTML("beforeend",'<div class="trail" role="group" aria-label="Etapas">'+stepsEl.map((_,k)=>'<button type="button" aria-label="Ir para a etapa '+(k+1)+'"></button>').join("")+'<span class="cnt" aria-hidden="true">0'+(i+1)+'<i>/0'+stepsEl.length+'</i></span></div>');
  const tb=card.querySelectorAll(".trail button");
  tb.forEach((b,k)=>{b.classList.toggle("done",k<i);b.classList.toggle("on",k===i);
    b.addEventListener("click",()=>{
      const st=ScrollTrigger.getAll().find(x=>x.pin&&x.trigger&&x.trigger.id==="s1"); if(!st) return;
      const y=st.start+((T[k][0]+.05)/t1.duration())*(st.end-st.start);
      lenis?lenis.scrollTo(y,{duration:1.6,easing:t=>1-Math.pow(1-t,4)}):window.scrollTo({top:y,behavior:"smooth"});
    });
  });
  /* profundidade: camadas se movem em ritmos diferentes com o mouse */
  el.addEventListener("pointermove",e=>{const r=card.getBoundingClientRect();card.style.setProperty("--px",(((e.clientX-r.left)/r.width-.5)*2).toFixed(3));card.style.setProperty("--py",(((e.clientY-r.top)/r.height-.5)*2).toFixed(3))});
  el.addEventListener("pointerleave",()=>{card.style.setProperty("--px",0);card.style.setProperty("--py",0)});
  /* conteúdo entra em sequência quando o card fica ativo */
  const h3=card.querySelector("h3"), hw=splitWords(h3);
  const parts=[".tg","p.d",".vis",".more",".trail"].map(q2=>card.querySelector(q2)).filter(Boolean);
  const reveal=gsap.timeline({paused:true})
    .fromTo(parts,{opacity:0,y:16},{opacity:1,y:0,duration:.6,stagger:.09,ease:"power3.out"},.12)
    .fromTo(hw,{yPercent:115},{yPercent:0,duration:.8,stagger:.06,ease:"expo.out"},0);
  if(reduce){reveal.progress(1)}
  else{gsap.set(parts,{opacity:0,y:16});gsap.set(hw,{yPercent:115});}
  let dc=null;
  new MutationObserver(()=>{
    if(reduce) return;
    const on=el.classList.contains("act");
    if(dc){dc.kill();dc=null}
    if(on) reveal.restart();
    else dc=gsap.delayedCall(.45,()=>{reveal.pause(0)});
  }).observe(el,{attributes:true,attributeFilter:["class"]});
});
}

}


    try { fxOff = initFx(root, { TK, L, getVelocity: () => (lenis ? lenis.velocity : 0) }); } catch (e) { fxOff = null; }
  }, root);
  return () => {
    try { fxOff && fxOff(); } catch (e) {}
    try { ScrollTrigger.getAll().forEach((s) => s.kill()); } catch (e) {}
    ticks.forEach((f) => gsap.ticker.remove(f));
    unl.forEach((f) => f());
    try { ctx.revert(); } catch (e) {}
    try { lenis && lenis.destroy(); } catch (e) {}
    delete window.APROVUM_auth;
  };
}
