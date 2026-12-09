/* eslint-disable */
// @ts-nocheck
/* Motor 3D da página Concursos (Three.js). Montado e desmontado pelo componente React. */
export default function mount(host: any, opts: any): () => void {
const {items:IT,assets:A,today,THREE,RoomEnvironment,favorites=[] as string[],onSave,onStudy,onRaio,semCat,links,travado,onAssinar,preco}=opts;

const TODAY=new Date(today+'T12:00:00');
const offs=[],wadd=(t,f,o)=>{window.addEventListener(t,f,o);offs.push(()=>window.removeEventListener(t,f,o))};let raf=0,dead=false;
const N=IT.length, BH=630/1000, HS=1;
const $=(s,r=host)=>r.querySelector(s), $$=(s,r=host)=>[...r.querySelectorAll(s)];
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)), lerp=(a,b,t)=>a+(b-a)*t, mod=(a,n)=>((a%n)+n)%n;
const smooth=t=>t*t*(3-2*t);
function bez(x1,y1,x2,y2){return t=>{if(t<=0)return 0;if(t>=1)return 1;let lo=0,hi=1,s=t;for(let i=0;i<28;i++){const x=3*(1-s)*(1-s)*s*x1+3*(1-s)*s*s*x2+s*s*s;if(Math.abs(x-t)<1e-5)break;if(x<t)lo=s;else hi=s;s=(lo+hi)/2}return 3*(1-s)*(1-s)*s*y1+3*(1-s)*s*s*y2+s*s*s}}
const glide=bez(.25,.75,.2,1), land=bez(.16,1,.3,1);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine=matchMedia('(hover:hover) and (pointer:fine)').matches;
let hx=0,hw=innerWidth;
const phone=()=>hw<820;
const root=host;
for(const k in A.card) root.style.setProperty('--card-'+k,`url("${A.card[k]}")`);
for(const k in A.logo) root.style.setProperty('--logo-'+k,`url("${A.logo[k]}")`);
const ORGS=[...new Set(IT.map(i=>i.org))];
root.style.setProperty('--card-generic','linear-gradient(135deg,#2b3140,#0d1016)');{const cn=$('#chipN');if(cn)cn.textContent=IT.length+(IT.length===1?' EDITAL':' EDITAIS')}
const dias=d=>Math.round((new Date(d+'T12:00:00')-TODAY)/864e5);
const stLbl=i=>i.st==='abertas'?'Inscrições abertas':(/^previst/i.test(i.etapa)?'Previsto':'Previsto · '+i.etapa);
const subOf=i=>`${i.sigla} · ${i.uf}<span class="st ${i.st==='abertas'?'':'pre'}">${stLbl(i)}</span><span class="hint">${i.cargos.length>1?'+'+(i.cargos.length-1)+' cargo'+(i.cargos.length>2?'s':'')+' · ':''}Toque no cartão para ver o edital</span>`;

/* ---------- three ---------- */
const canvas=$('#gl');
const renderer=new THREE.WebGLRenderer({canvas,antialias:!(matchMedia('(max-width:819px)').matches&&devicePixelRatio>=2),alpha:true,powerPreference:'high-performance',stencil:false});
renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.NoToneMapping;
const scene=new THREE.Scene();
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),0.04).texture;
scene.add(new THREE.AmbientLight(0xffffff,.12));
const key=new THREE.DirectionalLight(0xffffff,.62); key.position.set(-.6,.9,1.4); scene.add(key);
let camera, vw=innerWidth, vh=innerHeight, D=1500;
function sizeGL(){
 vw=innerWidth; vh=innerHeight;
 renderer.setPixelRatio(Math.min(devicePixelRatio,phone()?1.5:2));
 renderer.setSize(vw,vh,false); canvas.style.height=vh+'px';
 D=clamp(1500*Math.min(vw/1440,vh/900),1000,2200);
 camera=new THREE.PerspectiveCamera(2*Math.atan((vh/2)/D)*180/Math.PI,vw/vh,10,4*D); camera.position.set(0,0,D);
}
sizeGL();

// card: flat slab, front + back planes, corners cut by the texture alpha
function makeGeo(back,sx=1,sy=1){
 const g=new THREE.PlaneGeometry(1,BH,sx,sy), p=g.attributes.position, uv=g.attributes.uv;
 for(let i=0;i<p.count;i++){p.setZ(i,back?-.006:.006);if(back)uv.setX(i,1-uv.getX(i))}
 if(back){const ix=g.index;for(let i=0;i<ix.count;i+=3){const b=ix.getX(i+1),c=ix.getX(i+2);ix.setX(i+1,c);ix.setX(i+2,b)}}
 g.computeVertexNormals();return g;
}
const geoF=makeGeo(false), geoB=makeGeo(true);
const imgs={};
const loadImg=src=>new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.src=src});
function rrect(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
function mix(hex,to,t){const a=parseInt(hex.slice(1),16),b=parseInt(to.slice(1),16);const f=s=>Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t);return `rgb(${f(16)},${f(8)},${f(0)})`}
function tex(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function pill(x,px,py,txt,o){
 x.font=o.font;x.letterSpacing='2px';const w=x.measureText(txt).width+(o.dot?78:48),h=58;const X=px<0?-px-w:px;
 rrect(x,X,py,w,h,h/2);x.fillStyle=o.bg;x.fill();if(o.stroke){x.strokeStyle=o.stroke;x.lineWidth=2;x.stroke()}
 let tx=X+24;if(o.dot){x.beginPath();x.arc(X+30,py+h/2,7,0,7);x.fillStyle=o.dotc;x.fill();tx=X+50}
 x.fillStyle=o.fg;x.textBaseline='middle';x.textAlign='left';x.fillText(txt,tx,py+h/2+1);x.letterSpacing='0px';x.textBaseline='alphabetic';
}
function frontTex(it){
 const W=1000,H=630,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d'),R=W*.05;
 rrect(x,0,0,W,H,R);x.save();x.clip();if(imgs[it.org])x.drawImage(imgs[it.org],0,0,W,H);else{const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#2b3140');g.addColorStop(1,'#0d1016');x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='rgba(255,255,255,.9)';x.font='800 150px "Sora Variable"';x.textAlign='center';x.fillText(it.sigla.slice(0,6),W/2,H/2+50);x.textAlign='left'}
  const g=x.createLinearGradient(0,0,W*.8,H);g.addColorStop(0,'rgba(255,255,255,.10)');g.addColorStop(.32,'rgba(255,255,255,0)');g.addColorStop(.55,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.14)');x.fillStyle=g;x.fillRect(0,0,W,H);
 const s=x.createLinearGradient(W*.55,0,W*.95,H);s.addColorStop(0,'rgba(255,255,255,0)');s.addColorStop(.5,'rgba(255,255,255,.09)');s.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=s;x.fillRect(0,0,W,H);
 const tp=x.createLinearGradient(0,0,0,H*.22);tp.addColorStop(0,'rgba(0,0,0,.28)');tp.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=tp;x.fillRect(0,0,W,H*.22);
 pill(x,40,40,`${it.sigla} · ${it.uf}`,{font:'700 25px "Geist Variable"',bg:'rgba(12,14,18,.55)',stroke:'rgba(255,255,255,.28)',fg:'#fff'});
 const open=it.st==='abertas';
 pill(x,-(W-40),40,open?'ABERTO':'PREVISTO',{font:'700 25px "Geist Variable"',bg:open?'#e11d1d':'rgba(255,255,255,.92)',fg:open?'#fff':'#12151c',dot:open,dotc:'#fff'});
 x.restore();
 const e=x.createLinearGradient(0,0,0,H);e.addColorStop(0,'rgba(255,255,255,.55)');e.addColorStop(.5,'rgba(255,255,255,.12)');e.addColorStop(1,'rgba(255,255,255,.3)');
 x.strokeStyle=e;x.lineWidth=4;rrect(x,2,2,W-4,H-4,R);x.stroke();
 return tex(c);
}
function backTex(it){
 const W=1000,H=630,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
 rrect(x,0,0,W,H,W*.05);x.fillStyle=mix(it.col,'#12151c',.6);x.fill();return tex(c);
}
const shTex=(()=>{const c=document.createElement('canvas');c.width=128;c.height=256;const x=c.getContext('2d');x.setTransform(1,0,0,2,0,0);const g=x.createRadialGradient(64,88,4,64,88,40);g.addColorStop(0,'rgba(30,18,40,.55)');g.addColorStop(1,'rgba(30,18,40,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)})();
const shGeo=new THREE.PlaneGeometry(1.25,1.04*BH);
const TX=[],GLT=[], D2R=Math.PI/180, gwGeo=new THREE.PlaneGeometry(1,1);
function glowTex(col){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),g=x.createRadialGradient(128,128,4,128,128,126),n=parseInt(col.slice(1),16),rgb=`${(n>>16)*.9|0},${((n>>8)&255)*.9|0},${(n&255)*.9|0}`;g.addColorStop(0,`rgba(${rgb},.62)`);g.addColorStop(.5,`rgba(${rgb},.2)`);g.addColorStop(1,`rgba(${rgb},0)`);x.fillStyle=g;x.fillRect(0,0,256,256);return new THREE.CanvasTexture(c)}
const sst=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
/* amassado da parte de baixo do cartão (só no cartão que viaja): vértices deslocados + sombreamento nas dobras */
function mkCrumple(g){
 const pa=g.attributes.position,n=pa.count,base=new Float32Array(pa.array),col=new Float32Array(n*3).fill(1);
 g.setAttribute('color',new THREE.BufferAttribute(col,3));
 let last=0;
 return(c,gx)=>{
  if(c<.002&&last<.002)return;last=c;
  for(let i=0;i<n;i++){
   const x0=base[i*3],y0=base[i*3+1],z0=base[i*3+2],v=(y0+BH/2)/BH;
   const lw=Math.pow(sst(0,1,clamp((.78-v)/.78)),1.15),dx=(x0-gx)/.5,wx=.45+.55*Math.exp(-dx*dx);
   const w=c*lw*wx;
   const a1=14*x0+9*y0/BH+.4,a2=23*x0-11*y0/BH+1.7,a3=37*x0+6*y0/BH+4.1;
   const bx=(x0-gx)/.19,by=(y0+BH/2-.14*BH)/(.24*BH),bump=c*.1*Math.exp(-(bx*bx+by*by));
   const dz=w*(.05*Math.sin(a1)+.034*Math.sin(a2)+.02*Math.sin(a3))+bump;
   pa.setXYZ(i,x0+(gx-x0)*w*.2,y0+c*.07*BH*lw*(.55+.45*wx),z0+dz+w*.03);
   const sh=1+w*(.5*Math.cos(a1)*.9+.34*Math.cos(a2)+.2*Math.cos(a3))*.85-w*.12;
   col[i*3]=col[i*3+1]=col[i*3+2]=sh<.55?.55:sh>1.3?1.3:sh;
  }
  pa.needsUpdate=true;g.attributes.color.needsUpdate=true;g.computeVertexNormals();
 };
}
function mkPack(sub){
 const mat=()=>new THREE.MeshStandardMaterial({transparent:true,alphaTest:.5,roughness:.55,metalness:0,envMapIntensity:.08,vertexColors:!!sub});
 const gF=sub?makeGeo(false,28,18):geoF,gB=sub?makeGeo(true,28,18):geoB;
 const dfF=sub?mkCrumple(gF):null,dfB=sub?mkCrumple(gB):null;
 const group=new THREE.Group(), f=new THREE.Mesh(gF,mat()), b=new THREE.Mesh(gB,mat());
 if(sub){f.frustumCulled=b.frustumCulled=false}
 group.add(f,b); group.rotation.order='ZYX';
 const sh=new THREE.Mesh(shGeo,new THREE.MeshBasicMaterial({map:shTex,transparent:true,depthWrite:false}));sh.renderOrder=-1;
 const gw=new THREE.Mesh(gwGeo,new THREE.MeshBasicMaterial({transparent:true,depthWrite:false}));gw.renderOrder=-2;gw.visible=false;gw.material.opacity=0;scene.add(gw,sh,group);
 const p={group,f,b,sh,gw,rec:-1,
  setRec(r){if(p.rec===r)return;p.rec=r;f.material.map=TX[r].f;b.material.map=TX[r].b;gw.material.map=GLT[r];f.material.needsUpdate=b.material.needsUpdate=gw.material.needsUpdate=true},
  place(s){
   const op=s.op??1, vis=op>.01&&s.h>1; group.visible=sh.visible=gw.visible=vis; if(!vis)return;
   if(sub){const c=s.crumple||0;dfF(c,-.22);dfB(c,-.22)}
   const k=s.h/BH, sx=s.sx??1, sy=s.sy??1;
   group.position.set(s.x-vw/2,vh/2-s.y,s.z||0); group.scale.set(k*sx,k*sy,k);
   group.rotation.set((s.rx||0)*D2R,(s.ry||0)*D2R,-(s.rz||0)*D2R);
   f.material.opacity=b.material.opacity=op;
   const cr=Math.max(.3,Math.abs(Math.cos((s.ry||0)*D2R)));
   sh.position.set(s.x-vw/2,vh/2-s.y-.30*s.h,(s.z||0)-.32*s.h); sh.rotation.z=-(s.rz||0)*D2R;
   sh.scale.set(k*cr*sx,s.h*sy/BH,1);gw.position.set(s.x-vw/2,vh/2-s.y,(s.z||0)-.5*s.h);gw.scale.set(k*2.1,s.h*2.5,1);gw.material.opacity=0; sh.material.opacity=Math.min(.7,.5*op*(s.shadow??1));
  }};
 return p;
}

/* ---------- state ---------- */
let entered=false, pos=-2.6, target=1, posTw=null, lastInt=performance.now(), autoOn=false, dragging=false;
const THEMES={pmmg:['#c4c8cf','#eceef1',0],prf:['#0b2147','#050c1c',1],pmerj:['#0f4d49','#06201f',1],pcdf:['#e6dcc0','#f5f0e2',0],pcmg:['#26211a','#060605',1],pmdf:['#0d2b6b','#050f2a',1],pcto:['#143fa6','#07123f',1],pmesp:['#40424a','#121316',1]};
let artI=0;
function setArt(org){const host=document.querySelector('.pastel > div.fixed.inset-0');if(!host)return;let L=host.querySelectorAll('.c3d-art');if(!L.length){for(let i=0;i<2;i++){const d=document.createElement('div');d.className='c3d-art';d.setAttribute('aria-hidden','true');host.appendChild(d)}L=host.querySelectorAll('.c3d-art')}
 const has=!!THEMES[org];artI^=1;const on=L[artI],off=L[artI^1];if(has){on.style.backgroundImage=`url(/orgs/${org}-3d.webp)`;on.classList.add('on')}else on.classList.remove('on');off.classList.remove('on')}
function setTheme(org){setArt(org);const th=THEMES[org]||['#fafafa','#f1f2f5',0],s=document.documentElement.style;s.setProperty('--bg1',th[0]);s.setProperty('--bg2',th[1]);s.setProperty('--tt1',th[2]?'#ffffff':'#0b0d12');s.setProperty('--tt2',th[2]?'#ffd3d7':'#7a0a14');s.setProperty('--cs',th[2]?'rgba(255,255,255,.55)':'rgba(18,21,28,.22)')}
let curRec=1, revealS=null, pending=null, vel=0, press=0, pressT=0, tPrev=0, edY=0, edFrame=0;
const dmp=(a,b,l,dt)=>a+(b-a)*(1-Math.exp(-l*dt));
const smoother=t=>t*t*t*(t*(t*6-15)+10);
const arcEl=$('#arc'), hero=$('#flavors'), titleEl=$('#title'), countEl=$('#count'), subEl=$('#sub');
let heroH=0,u=1,cx=0,cy=0,spread=1,heroTop=0;
const SL=[[0,0,310,0,0],[430,18,250,2,24],[780,36,220,4,34],[1060,54,200,6,42],[1290,72,185,8,48]];
function arcState(k){
 const a=Math.min(Math.abs(k),4), i=Math.floor(a), t=a-i, s0=SL[i], s1=SL[Math.min(i+1,4)], sg=k<0?-1:1;
 const f=j=>lerp(s0[j],s1[j],t);
 const op=a<=2.7?1:clamp(1-(a-2.7)/.8);
 return {x:cx+sg*f(0)*u*spread,y:heroTop+cy+f(1)*u,h:f(2)*u*HS,rz:sg*f(3),ry:sg*f(4),z:-a*40*u,op,rx:0,shadow:1,glow:Math.max(0,1-a)*.95};
}
function layout(){
 if(layout.dirty!==false||--layout.n<=0){heroH=hero.offsetHeight;layout.hOff=hero.getBoundingClientRect().top+scrollY;{const hr=host.getBoundingClientRect();hx=hr.left;hw=Math.max(280,hr.width)}layout.dirty=false;layout.n=40}
 heroTop=layout.hOff-scrollY;
 const ph=phone(); u=ph?Math.min(hw/560,heroH/980):Math.min(hw/1440,vh/900);
 root.style.setProperty('--u',u+'px');
 cx=hx+hw/2; cy=ph?heroH*.4:heroH/2-55*u; spread=1; if(layout.gy!==cy){layout.gy=cy;$('#glow').style.top=cy+'px'}
}
function measureW(t){const c=measureW.c||(measureW.c=document.createElement('canvas').getContext('2d'));c.font='800 100px Oxanium';return c.measureText(t).width+[...t].length*4.5}
function fitTitle(){
 const t=IT[curRec].titulo; let s;
 if(phone()){const wmax=Math.max(...t.split(' ').map(measureW));s=Math.min(clamp(hw*.084,26,36),(hw-36)*100/wmax,Math.max(22,(hw-48)*150/measureW(t)))}
 else s=Math.min(88*u,Math.min(820*u,hw-80)*100/measureW(t));
 titleEl.style.fontSize=s+'px';root.style.setProperty('--ts',s+'px');
}
function buildLayer(text){
 const lay=document.createElement('span');lay.className='lay';const ws=text.split(' ');
 ws.forEach((w,wi)=>{const s=document.createElement('span');s.className='w';[...w].forEach(ch=>{const l=document.createElement('span');l.className='l';l.textContent=ch;s.appendChild(l)});lay.appendChild(s);if(wi<ws.length-1)lay.appendChild(document.createTextNode(' '))});
 return lay;
}
function setTitle(text,dir,anim){
 const old=$$('.lay',titleEl), nl=buildLayer(text); titleEl.appendChild(nl);
 if(!anim||reduced){old.forEach(o=>o.remove());return}
 old.forEach(o=>{$$('.l',o).forEach((l,i)=>l.animate([{transform:'translateY(0)',opacity:1},{transform:`translateY(${-110*dir}%)`,opacity:0}],{duration:300,delay:11*i,easing:'cubic-bezier(.45,0,.75,.3)',fill:'forwards'}));setTimeout(()=>o.remove(),300+11*24+60)});
 $$('.l',nl).forEach((l,i)=>l.animate([{transform:`translateY(${110*dir}%)`,opacity:0},{transform:'translateY(0)',opacity:1}],{duration:620,delay:120+22*i,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'}));
}
function softSwap(el,html,delay=0,{o=240,i=460,sw=40}={}){
 if(reduced){el.innerHTML=html;return}
 setTimeout(()=>{
  el.animate([{transform:'translateY(0)',opacity:1},{transform:'translateY(-10px)',opacity:0}],{duration:o,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'});
  setTimeout(()=>{el.innerHTML=html;el.animate([{transform:'translateY(14px)',opacity:0},{transform:'translateY(0)',opacity:1}],{duration:i,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'})},o+sw);
 },delay);
}
function counterSwap(text){
 if(reduced){countEl.textContent=text;return}
 countEl.animate([{translate:'0 0',opacity:1},{translate:'0 -10px',opacity:0}],{duration:220,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'});
 setTimeout(()=>{countEl.textContent=text;countEl.animate([{translate:'0 14px',opacity:0},{translate:'0 0',opacity:1}],{duration:380,easing:'cubic-bezier(.22,1,.36,1)',fill:'both'})},280);
}
const glowEl=$('#glow');
const hexA=(h,a)=>{const n=parseInt(h.slice(1),16);return `rgba(${n>>16},${(n>>8)&255},${n&255},${a})`};
function startReveal(col){
 glowEl.style.setProperty('--gc',hexA(col,.3));
}
function stepReveal(){}
function applyRecipe(r,dir,now){
 if(r===curRec)return; curRec=r; const it=IT[r]; setTheme(it.org);
 startReveal(it.col); fitTitle(); setTitle(it.titulo,dir,true);
 softSwap(subEl,subOf(it),0,{o:200,i:380}); counterSwap('0'+(r+1)); renderDetail();
}
function goTo(n,instant){
 const now=performance.now(); lastInt=now;
 if(n===target&&!posTw)return;
 const dir=n>target?1:-1; target=n;
 const dur=instant||reduced?0:650;
 posTw=null;
 pending={at:now+(dur?.12*dur:0),r:mod(Math.round(n),N),dir};
 if(!dur){pos=n;vel=0}
}

/* ---------- packs ---------- */
const pool=Array.from({length:11},()=>mkPack()), trav=mkPack(true);
const raycaster=new THREE.Raycaster(), ndc=new THREE.Vector2(), poolJ=new Map();
function hitPack(cx_,cy_){
 ndc.set(cx_/vw*2-1,-(cy_/vh)*2+1); raycaster.setFromCamera(ndc,camera);
 const ms=[trav.f];pool.forEach(p=>{if(p.group.visible)ms.push(p.f)});
 const h=raycaster.intersectObjects(ms,false); if(!h.length)return null;
 return trav.f===h[0].object?trav:pool.find(p=>p.f===h[0].object);
}

/* ---------- dotted APROVUM (tile) ---------- */
function makeDots(){
 const TW=1240,P=11,R=2.7,F=190,rowH=330,c=document.createElement('canvas'),x=c.getContext('2d');
 x.font=`800 ${F}px "Sora Variable"`;const tw=x.measureText('APROVUM').width,s=(TW*.9)/tw,f=F*s,H=rowH*2;
 c.width=TW;c.height=H;x.font=`800 ${f}px "Sora Variable"`;x.fillStyle='#000';
 const w=x.measureText('APROVUM').width,pre=x.measureText('APRO').width,vv=x.measureText('V').width;
 const draw=(ox,oy)=>{x.fillText('APROVUM',ox,oy)};
 const x1=(TW-w)/2,y1=rowH*.62,x2=x1+TW/2,y2=rowH*1.62;
 draw(x1,y1);draw(x2,y2);draw(x2-TW,y2);
 const d=x.getImageData(0,0,TW,H).data,o=document.createElement('canvas');o.width=TW;o.height=H;const q=o.getContext('2d');
 const inV=(xx,y)=>{const a=y<rowH?x1:x2,b=a+pre;return xx>=b&&xx<b+vv&&((y<rowH)===(y<rowH))};
 for(let y=P/2;y<H;y+=P)for(let xx=P/2;xx<TW;xx+=P){if(d[((y|0)*TW+(xx|0))*4+3]>140){
  const a=y<rowH*1.2&&y<rowH?x1:x2,v=(xx>=x1+pre&&xx<x1+pre+vv&&y<rowH)||(xx>=x2+pre&&xx<x2+pre+vv&&y>=rowH)||(xx>=x2-TW+pre&&xx<x2-TW+pre+vv&&y>=rowH);
  q.beginPath();q.arc(xx,y,R,0,7);q.fillStyle=v?'rgba(225,29,29,.34)':'rgba(18,21,28,.17)';q.fill()}}
 root.style.setProperty('--tile',`url(${o.toDataURL('image/png')})`);
}
/* ---------- bits ---------- */
const BITS=[[.12,.20,120,-18,0],[.86,.18,96,22,2],[.07,.74,84,12,3],[.655,.15,78,-10,4],[.205,.885,70,30,1]];
const bitsEl=$('#bits');
BITS.forEach(b=>{const d=document.createElement('div');d.className='bt';d.style.backgroundImage=`var(--logo-${IT[b[4]%N].org})`;bitsEl.appendChild(d)});
function layoutBits(){const m=phone()?1.3:1;$$('.bt',bitsEl).forEach((d,i)=>{const b=BITS[i],s=b[2]*u*m;d.style.width=d.style.height=s+'px';d.style.left=(b[0]*100)+'%';d.style.top=(b[1]*100)+'%';d.style.marginLeft=d.style.marginTop=-s/2+'px';d.style.rotate=b[3]+'deg'})}
function startBits(){
 $$('.bt',bitsEl).forEach((d,i)=>{
  if(reduced){d.style.opacity=.55;return}
  d.animate([{opacity:0},{opacity:.6}],{duration:900,delay:300+90*i,fill:'forwards'}).finished.then(()=>{
   const dx=(i%2?-1:1)*(12+i%3),r=(i%2?-1:1)*(10+i%3);
   d.animate([{translate:'0 0',rotate:`${BITS[i][3]}deg`},{translate:`${dx}px ${-(22+3*i)}px`,rotate:`${BITS[i][3]+r}deg`}],{duration:7000+900*i,direction:'alternate',iterations:Infinity,easing:'ease-in-out',composite:'add'});
  });
 });
}

/* ---------- detail (edital) ---------- */
const ic=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
const I={cash:'<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/>',users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 5.2a3.2 3.2 0 010 5.6M18 14.4c1.8.9 3 2.7 3 5.6"/>',cal:'<rect x="4" y="5" width="16" height="15" rx="2.5"/><path d="M4 10h16M9 3v4M15 3v4"/>',ar:'<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',bm:'<path d="M6 3h12v18l-6-4-6 4z"/>',ck:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',bk:'<path d="M19 12H5"/><path d="M11 18l-6-6 6-6"/>',ex:'<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>'};
const MATS=['Língua Portuguesa','Raciocínio Lógico','Direito Constitucional','Direito Penal','Direito Administrativo','Conhecimentos Gerais'];
const STEPS=['Leia o <span class="hl">edital oficial</span> completo e confira os <strong>requisitos do cargo</strong>.','Reúna os <strong>documentos</strong> pedidos e a <strong>taxa de inscrição</strong>, se houver.','Inscreva-se pelo site indicado no edital, <span class="hl">dentro do prazo</span>.','Acompanhe a <strong>confirmação</strong>, os locais e as <strong>datas de prova</strong>.'];
const PI={file:'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',list:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>',book:'<path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2z"/><path d="M4 21V5"/>',flag:'<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>'};
$$('.pi').forEach(e=>e.innerHTML=ic(PI[e.dataset.i]));
let detailOpen=false, saved=new Set(IT.map((it,i)=>favorites.includes(it.id)?i:-1).filter(i=>i>=0)), cart=saved.size;
let bnIn=false;
function renderDetail(){
 const it=IT[curRec], d=it.fim?dias(it.fim):null, open=it.st==='abertas', urgent=open&&d!=null&&d<=5;
 $('#dKick').textContent=`${it.orgNome} · ${it.uf}`;$('#dLogo').style.backgroundImage=`var(--logo-${it.org})`;{const ed=$('#edital');ed.style.setProperty('--oc',it.col);ed.style.setProperty('--od',mix(it.col,'#0b0d12',.62))}
 $('#dH').textContent=it.titulo;
 {const bn=$('#dBanner');bn.classList.toggle('aberto',open);bn.style.setProperty('--art',`url(/orgs/${it.org}-3d.webp)`);bn.classList.remove('go');void bn.offsetWidth;if(bnIn)bn.classList.add('go')}
 {const off=!!(semCat&&semCat(it.id));$('#dTags').classList.toggle('off',off);$('#dTags').innerHTML=off?`<button type="button" class="tg2 pre" data-a="study" disabled aria-disabled="true">Estudar agora</button><button type="button" class="tg2" data-a="raio" disabled aria-disabled="true">Raio-X</button><p class="tgn">Este concurso ainda não está catalogado. Estudo e Raio-X chegam em breve.</p>`:(travado&&travado(it.id)?`<button type="button" class="tg2 pre" data-a="assinar">Assinar agora</button><button type="button" class="tg2" data-a="raio">Raio-X</button><p class="tgn">${preco||''}</p>`:`<button type="button" class="tg2 pre" data-a="study">Estudar agora</button><button type="button" class="tg2" data-a="raio">Raio-X</button>`)}
 const est=it.cert==='Expectativa'?'Estimativa':it.cert;
 const stat=(k,v,n,hot,i,dk)=>`<div class="stat${hot?' hot':''}${dk?' dk':''}"><span class="si">${ic(I[i])}</span><small>${k}</small><b>${v}</b><em>${n}</em></div>`;
 $('#dStats').innerHTML=stat(open?'Remuneração':'Remuneração estimada',it.sal,est,false,'cash',true)+stat(open?'Vagas':'Vagas previstas',it.vagas,est,false,'users')+(open&&d!=null?stat('Prazo final',it.fimBR,d<=0?'Encerrado':`${d} dia${d>1?'s':''} restantes`,urgent,'cal'):stat('Prazo final','A definir','Sem edital publicado',false,'cal'));
 const KI={'Órgão':'M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18','Cargos':'M3 8h18v12H3zM9 8V5a1 1 0 011-1h4a1 1 0 011 1v3M3 14h18','UF':'M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11zM12 7.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z','Escolaridade':'M2 9l10-5 10 5-10 5-10-5zM6 11.5V16c0 1 3 3 6 3s6-2 6-3v-4.5','Banca':'M7 3h8l4 4v14H7zM14 3v5h5M10 13h6M10 17h6','Inscrições':'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4','Situação':'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8v5M12 16v.5'};
 const kv=(k,v)=>`<div><i class="ki"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${KI[k]}"/></svg></i><dt>${k}</dt><dd>${k==='Situação'?`<span class="sp">${v}</span>`:v}</dd><s class="kc"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></s></div>`;
 $('#dKv').innerHTML=kv('Órgão',it.sigla)+(it.cargos.length>1?kv('Cargos',it.cargos.join(' · ')):'')+kv('UF',it.uf)+kv('Escolaridade',it.edu)+kv('Banca',it.banca)+kv('Inscrições',it.insc)+kv('Situação',open?'Abertas':it.etapa);
 {const of=$('#dOfficial');of.disabled=!it.url;of.title=it.url?'Abrir o edital oficial':'Edital oficial indisponível';of.onclick=it.url?()=>window.open(it.url,'_blank','noopener,noreferrer'):null}
 $('#fk').style.backgroundImage=`var(--card-${it.org})`;
 $$('#sw button').forEach((b,i)=>b.classList.toggle('on',i===curRec));
 const sv=$('#dSave');sv.classList.toggle('saved',saved.has(curRec));sv.innerHTML=`<span class="bi">${ic(saved.has(curRec)?I.ck:I.bm)}</span>${saved.has(curRec)?'Edital salvo':'Salvar edital'}`;
 collectRev();updateRev();
}
{const bn=$('#dBanner');if(bn&&'IntersectionObserver' in window){new IntersectionObserver(es=>{es.forEach(e=>{bnIn=e.isIntersecting;bn.classList.toggle('go',bnIn)})},{threshold:0,rootMargin:'-12% 0px -30% 0px'}).observe(bn.parentElement)}else{bnIn=true;bn.classList.add('go')}}
IT.forEach((it,i)=>{const b=document.createElement('button');b.innerHTML=`<i style="background-image:var(--logo-${it.org})"></i><u></u><b>${it.sigla}</b>`;b.addEventListener('click',()=>{if(selDrag)return;const j=Math.round(target),k=mod(i-mod(j,N)+2,N)-2;goTo(j+k,true)});$('#sw').appendChild(b)});

/* Seletor horizontal: trilho prateado, cápsula elevada no centro e itens que deslizam por baixo dela, ligados à posição real do carrossel */
let selDrag=false,selPos=NaN,selIdx=NaN;
function placeSel(force){
 if(!force&&selPos===pos)return;selPos=pos;
 const bs=$$('#sw button'),h=N/2;
 {const r=mod(Math.round(pos),N),se=$('#sel');if(se&&r!==selIdx){const d=selIdx===selIdx?(((r-selIdx+N+h)%N)-h>=0?1:-1):0;selIdx=r;if(d){se.style.setProperty('--d',d);se.classList.remove('go');void se.offsetWidth;se.classList.add('go')}}}
 for(let i=0;i<bs.length;i++){let o=((i-pos)%N+N)%N;if(o>=h)o-=N;const a=Math.min(1.6,Math.abs(o)),b=bs[i];b.style.setProperty('--o',o.toFixed(3));b.style.setProperty('--a',a.toFixed(3));b.style.visibility=a>1.62?'hidden':''}
}
{const L=$('#selL'),R=$('#selR'),V=$('#selV');
 if(L&&R&&V){
  L.addEventListener('click',()=>goTo(Math.round(target)-1,true));R.addEventListener('click',()=>goTo(Math.round(target)+1,true));
  let x0=null,y0=0,moved=false;
  V.addEventListener('pointerdown',e=>{x0=e.clientX;y0=e.clientY;moved=false;selDrag=false});
  V.addEventListener('pointermove',e=>{if(x0===null)return;const dx=e.clientX-x0;if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(e.clientY-y0))moved=true});
  const end=e=>{if(x0===null)return;const dx=e.clientX-x0;if(moved&&Math.abs(dx)>28){selDrag=true;setTimeout(()=>{selDrag=false},60);goTo(Math.round(target)+(dx<0?1:-1),true)}x0=null};
  V.addEventListener('pointerup',end);V.addEventListener('pointercancel',()=>{x0=null});
 }
}
function setCart(n){cart=n;const b=$('#badge');b.textContent=n;b.classList.toggle('has',n>0);b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')}
function fly(src,done){
 const bk=$('#basket'),br=bk.getBoundingClientRect(),tx=br.left+br.width/2,ty=br.top+br.height/2;
 if(reduced){done&&done();return}
 const r=src.getBoundingClientRect(),cs=getComputedStyle(src),f=document.createElement('div');f.className='fly';
 Object.assign(f.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px',backgroundImage:cs.backgroundImage,borderRadius:cs.borderRadius});host.appendChild(f);
 const dx=tx-(r.left+r.width/2),dy=ty-(r.top+r.height/2),k=Math.min(.2,30/r.height),lift=Math.min(160,.35*Math.abs(dy)+60);
 f.animate([{transform:'translate(0,0) scale(1) rotate(0)',opacity:1},{offset:.45,transform:`translate(${dx*.4}px,${dy*.4-lift}px) scale(${.45+k}) rotate(-10deg)`,opacity:1},{transform:`translate(${dx}px,${dy}px) scale(${k}) rotate(-18deg)`,opacity:.15}],{duration:900,easing:'cubic-bezier(.5,0,.2,1)',fill:'both'}).finished.then(()=>{f.remove();bk.classList.remove('bump');void bk.offsetWidth;bk.classList.add('bump');done&&done()});
}
$('#dTags').addEventListener('click',async e=>{const b=e.target.closest('button[data-a]');if(!b||b.disabled)return;const it=IT[curRec];if(b.dataset.a==='assinar'){onAssinar&&onAssinar(it.id);return}if(b.dataset.a==='raio'){onRaio&&onRaio(it.id);return}const old=b.textContent;b.disabled=true;b.textContent='Abrindo…';const err=onStudy?await onStudy(it.id):null;if(err){b.textContent=err.length>34?'Indisponível agora':err;setTimeout(()=>{b.textContent=old;b.disabled=false},2600)}else{setTimeout(()=>{b.textContent=old;b.disabled=false},4000)}});
$('#dSave').addEventListener('click',()=>{const r=curRec;if(saved.has(r)){saved.delete(r);cart=saved.size;setCart(cart);onSave&&onSave(IT[r].id,false);renderDetail();return}fly($('#fk'),()=>{saved.add(r);setCart(saved.size);onSave&&onSave(IT[r].id,true);renderDetail()})});


/* cartões inferiores do edital: aparecem conforme a tela desce (progresso ligado à posição na tela, reversível) */
let revEls=[];
function collectRev(){
 revEls=[...$$('#dStats .stat'),$('.panel.dados'),...$$('#dKv > div'),$('.note')].filter(Boolean);
 revEls.forEach((e,i)=>{e.classList.add('rv');e._i=i});
 revEls.forEach(e=>{e._rv=undefined});
}
function updateRev(){
 if(!revEls.length)return;
 const rs=revEls.map(e=>e.getBoundingClientRect().top);
 const g={st:0,kv:0};
 revEls.forEach((e,i)=>{
  let v=1;
  if(!reduced){
   const isStat=e.classList.contains('stat'),isRow=e.parentElement&&e.parentElement.id==='dKv';
   const k=isStat?g.st++:isRow?g.kv++:0,d=isStat?k*.12:isRow?(k%2)*.1+Math.min(k,6)*.03:.08;
   const p=clamp((vh*.97-rs[i])/(vh*.3)-d);v=smoother(p);
  }
  const q=Math.round(v*500)/500;if(e._rv!==q){e._rv=q;e.style.setProperty('--rv',q)}
 });
}
/* open / close: time-based, not scroll-scrubbed */
let oT=0, oTw=null, selTilt={x:0,y:0}, tiltS={x:0,y:0};
function editalY(){return Math.max(0,$('#edital').getBoundingClientRect().top+scrollY)}
function openDetail(){
 if(!entered||detailOpen&&!oTw&&oT>=1)return;
 detailOpen=true;renderDetail();lastInt=performance.now();
 const y0=scrollY,y1=editalY();
 oTw={t0:performance.now(),dur:reduced?1:2600,from:oT,to:1,y0,y1};document.body.classList.add('c3d-locked');
}

/* Homem que puxa o cartão: sequência de quadros já recortados (sem vídeo e sem recorte em tempo real), conduzida pelo progresso
   da abertura (oT). Cartão, amassado e mão saem do mesmo relógio, então ficam sempre sincronizados e sem engasgo. */
const P0=.6,P1=2.6,FN=48,FW=450,FH=800,PK_T=[.6,.9,1.2,1.5,1.8,2.1,2.4,2.7],PK_X=[200,212,215,212,230,178,190,190],PK_Y=[115,108,128,222,408,545,573,578];
let pF=[],pRdy=false,pOn=false,pA=0,pG=null,pD=0,pC=0,pE=0,pv=P0,pKey=-1;
const pk=(arr,v)=>{if(v<=PK_T[0])return arr[0];for(let i=1;i<PK_T.length;i++)if(v<=PK_T[i])return lerp(arr[i-1],arr[i],(v-PK_T[i-1])/(PK_T[i]-PK_T[i-1]));return arr[arr.length-1]};
// tempo do vídeo (s) em função do progresso da abertura: agarra ~.3, puxa até ~.52, solta e sai
const vOf=o=>o<=.02?P0:o<=.52?P0+(o-.02)*3:Math.min(P1,2.1+(o-.52)*2.273);
function initPuxa(){
 return; // homem que puxava o cartão (e o amassado) removidos
 if(!$('#puxa')||reduced)return;
 let dead2=false;
 const t=setTimeout(()=>{ // carrega depois que a página assentou
  const all=[];
  for(let i=0;i<FN;i++){const im=new Image();im.decoding='async';im.src='/concursos/puxa/f'+String(i).padStart(2,'0')+'.webp';pF.push(im);all.push(im.decode?im.decode().catch(()=>{}):new Promise(r=>{im.onload=im.onerror=r}))}
  Promise.all(all).then(()=>{if(!dead2)pRdy=pF.every(im=>im.complete&&im.naturalWidth>0)});
 },900);
 offs.push(()=>{dead2=true;clearTimeout(t);pF=[];pRdy=false});
}
const PW=()=>detailOpen&&!!oTw&&oTw.to===1&&oT<.9&&pRdy;
/* chamado depois de calcular o estado do cartão: o cartão acompanha os punhos, é amassado pela mão e, ao fim da puxada, desce por cima da mão */
function puxaDisp(a,u){
 if(PW()){
  if(!pOn){ // primeiro quadro da abertura: escolhe escala e posição do homem pelo cartão levantado (como ficará na pegada)
   pOn=true;pKey=-1;
   const vh=innerHeight,ch=a.h*1.08,cw=ch*1.587,cx=a.x,cy=a.y-26*u;
   const gy=cy+ch/2-ch*.14,gx=cx-cw/2+cw*.28; // punhos bem dentro da área do cartão: ficam sempre escondidos atrás dele
   const sc=clamp((vh-gy)/(640-PK_Y[2]),.42,1.25);
   pG={s:sc,L:gx-PK_X[2]*sc,T:gy-PK_Y[2]*sc,ch};
  }
  pv=vOf(oT);
  pD=(clamp(pk(PK_Y,pv),PK_Y[2],PK_Y[5])-PK_Y[2])*pG.s;
  pE=sst(.5,.63,oT)*pG.ch*.36; // no fim da puxada o cartão passa por cima da mão e a tampa
  pC=sst(.75,1.22,pv)*(1-sst(1.32,2.0,pv));
 }else if(pOn&&oT>=.9){pOn=false;pD=pE=pC=0}
 else if(!detailOpen){pOn=false;pD=pE=pC=0}
 a.y+=pD+pE;
}
function stepPuxa(cv,dt){
 if(!pG||!pF.length){return}
 const p=smoother(clamp(oT/.1)),q=smoother(clamp((oT-.64)/.2));
 pA=dmp(pA,pOn?p*(1-q):0,16,dt);
 const on=pA>.01;if(on!==cv._on){cv._on=on;cv.classList.toggle('on',on)}
 if(!on)return;
 const s=pG.s,sl=-(1-pA)*360*s;
 // quadro atual com mistura entre vizinhos (24 q/s vira movimento contínuo a 60 q/s)
 const fk=clamp((pv-P0)*24,0,FN-1.001),k0=Math.floor(fk),f=fk-k0,key=k0*20+Math.round(f*19);
 if(key!==pKey){
  pKey=key;const x=cv._x||(cv._x=cv.getContext('2d'));
  x.globalCompositeOperation='source-over';x.clearRect(0,0,FW,FH);x.globalAlpha=1-f;x.drawImage(pF[k0],0,0);
  x.globalCompositeOperation='lighter';x.globalAlpha=f;x.drawImage(pF[k0+1],0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';
 }
 cv.style.width=(360*s).toFixed(1)+'px';cv.style.height=(640*s).toFixed(1)+'px';
 cv.style.opacity=clamp(pA*1.5).toFixed(3);
 cv.style.transform='translate3d('+(pG.L+sl).toFixed(1)+'px,'+pG.T.toFixed(1)+'px,0)';
}
function closeDetail(scroll=true){
 if(!detailOpen)return;detailOpen=false;lastInt=performance.now();
 oTw={t0:performance.now(),dur:reduced?1:1200,from:oT,to:0,y0:scrollY,y1:scroll?0:null};document.body.classList.add('c3d-locked');
}
$('#cta').addEventListener('click',()=>detailOpen?closeDetail():openDetail());
$('#dBack').addEventListener('click',()=>closeDetail());
$('#lnkH').addEventListener('click',e=>{e.preventDefault();detailOpen?closeDetail():scrollTo({top:0,behavior:'smooth'})});
$('#lnkE').addEventListener('click',e=>{e.preventDefault();openDetail()});
wadd('pointermove',e=>{
 if(!detailOpen)return;const r=$('#dCard').getBoundingClientRect();
 const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
 selTilt=(Math.abs(x)<.9&&Math.abs(y)<.9)?{x:clamp(x,-.5,.5),y:clamp(y,-.5,.5)}:{x:0,y:0};
});

initPuxa();
/* ---------- interactions ---------- */
let drag=null;
arcEl.addEventListener('pointerdown',e=>{if(e.button!==0||!entered||oTw)return;pressT=(hitPack(e.clientX,e.clientY)===trav&&!detailOpen)?1:0;drag={x0:e.clientX,pos0:pos,moved:false,v:0,lx:e.clientX,lt:performance.now()};lastInt=performance.now()});
arcEl.addEventListener('pointermove',e=>{
 if(!drag){if(e.pointerType==='mouse'&&entered)arcEl.style.cursor=hitPack(e.clientX,e.clientY)?'pointer':'grab';return}
 const dx=e.clientX-drag.x0;
 if(!drag.moved&&Math.abs(dx)>6){drag.moved=true;posTw=null;vel=0;pending=null;arcEl.setPointerCapture(e.pointerId);host.classList.add('dragging');dragging=true}
 if(drag.moved){pressT=0;const now=performance.now(),dt=Math.max(1,now-drag.lt);drag.v=lerp(drag.v,-(e.clientX-drag.lx)/(245*u*spread)/dt,.4);drag.lx=e.clientX;drag.lt=now;pos=drag.pos0-dx/(245*u*spread);lastInt=now}
});
function endDrag(e,cancel){
 pressT=0;if(!drag)return;const d=drag;drag=null;host.classList.remove('dragging');dragging=false;
 if(!d.moved){
  if(cancel)return;const p=hitPack(e.clientX,e.clientY);
  if(p===trav)openDetail();
  else if(p){const jj=poolJ.get(p);if(jj!=null&&jj!==Math.round(target))goTo(jj)}
  return;
 }
 if(cancel&&Math.abs(pos-Math.round(pos))<.02)return;
 const to=Math.round(pos+clamp(d.v*240,-2,2)),now=performance.now();
 target=to;posTw=null;vel=reduced?0:clamp(d.v*1000,-7,7);
 pending={at:now+80,r:mod(to,N),dir:to>=Math.round(d.pos0)?1:-1};if(reduced){pos=to;vel=0}
 lastInt=now;
}
arcEl.addEventListener('pointerup',e=>endDrag(e,false));
arcEl.addEventListener('pointercancel',e=>endDrag(e,true));
$('#play').addEventListener('click',()=>goTo(Math.round(target)+1));
$('#prev').addEventListener('click',()=>goTo(Math.round(target)-1));
$('#open').addEventListener('click',()=>openDetail());
const visFrac=()=>{const top=heroTop,bot=heroTop+heroH;return clamp((Math.min(bot,vh)-Math.max(top,0))/Math.max(1,heroH))};
wadd('keydown',e=>{
 if(!entered||oTw)return;
 if(detailOpen){if(e.key==='Escape')closeDetail();return}
 if(visFrac()<.5)return;
 if(e.key==='ArrowRight')goTo(Math.round(target)+1);
 if(e.key==='ArrowLeft')goTo(Math.round(target)-1);
 if(e.key==='Enter')openDetail();
});
$('#auto').addEventListener('click',e=>{autoOn=!autoOn;e.currentTarget.setAttribute('aria-pressed',autoOn);lastInt=performance.now()});

/* ---------- nav ---------- */
const pillA=$$('#pill a'),hl=$('#hl');let navOn=-1;
function updateNav(){
 if(--edFrame<=0){edFrame=20;edY=Math.max(0,$('#edital').getBoundingClientRect().top+scrollY)}
 const on=(edY-scrollY)<=vh*.35?1:0;
 if(on!==navOn||hl.dataset.w!==String(innerWidth)){navOn=on;hl.dataset.w=innerWidth;pillA.forEach((a,i)=>a.classList.toggle('on',i===on));const a=pillA[on];hl.style.left=a.offsetLeft+'px';hl.style.width=a.offsetWidth+'px'}
 $('#nav').classList.toggle('solid',scrollY>vh*.5);
 const cl=detailOpen?'Voltar':'Abrir edital';if(updateNav.cl!==cl){updateNav.cl=cl;$('#cta').innerHTML=`${cl}<span class="ar">${ic(detailOpen?I.bk:I.ar)}</span>`}
}

/* ---------- frame ---------- */
const mixS=(a,b,t)=>{const o={};for(const k of ['x','y','h','rz','ry','rx','z','op','shadow','glow'])o[k]=lerp(a[k]??0,b[k]??0,t);return o};
const lightT={x:.5,y:.4};wadd('pointermove',e=>{lightT.x=e.clientX/vw;lightT.y=e.clientY/vh},{passive:true});
let last=performance.now();const uiEls=$$('#title,#sub,#ctrl,#count,#auto');let uiHidden=false;
function tick(now){
 if(dead)return;raf=requestAnimationFrame(tick);
 const dt=Math.min(.05,Math.max(.001,(now-(tPrev||now-16))/1000));tPrev=now;
 layout();
 if(pending&&now>=pending.at){const pd=pending;pending=null;applyRecipe(pd.r,pd.dir,now)}
 if(posTw){const t=posTw.dur?clamp((now-posTw.t0)/posTw.dur):1;pos=lerp(posTw.from,posTw.to,posTw.ease(t));if(t>=1){pos=posTw.to;posTw=null}}
 if(!posTw&&!dragging&&entered){
  const w=8.2,n=2,h=dt/n;
  for(let i=0;i<n;i++){const acc=w*w*(target-pos)-2*w*vel;vel+=acc*h;pos+=vel*h}
  if(Math.abs(target-pos)<.0006&&Math.abs(vel)<.004){pos=target;vel=0}
 }
 press=dmp(press,pressT,pressT?22:12,dt);
 stepReveal(now);
 placeSel();
 updateRev();
 // open / close tween
 if(oTw){
  const t=clamp((now-oTw.t0)/oTw.dur);oT=lerp(oTw.from,oTw.to,t);
  if(oTw.y1!=null){const fl=smoother(clamp((oT-(detailOpen?.6:.16))/(detailOpen?.4:.84)));scrollTo(0,oTw.to===1?lerp(oTw.y0,oTw.y1,fl):lerp(oTw.y1,oTw.y0,fl))}
  if(t>=1){oT=oTw.to;oTw=null;document.body.classList.remove('c3d-locked')}
 }
 // auto-close if the visitor scrolls back up to the hero by hand
 if(detailOpen&&!oTw&&visFrac()>.6)closeDetail(false);
 if(entered&&autoOn&&!dragging&&!posTw&&!oTw&&!detailOpen&&!document.hidden&&visFrac()>=.6&&now-lastInt>3200)goTo(Math.round(target)+1);
 {const hide=oT>.02;if(hide!==uiHidden){uiHidden=hide;uiEls.forEach(e=>e.classList.toggle('uihide',hide))}}
 tiltS.x=dmp(tiltS.x,selTilt.x,8,dt);tiltS.y=dmp(tiltS.y,selTilt.y,8,dt);
 if(entered){
  const jT=Math.round(target),fl=n=>{const b=Math.sin(now/4600*Math.PI*2+1.37*n);return{dy:-(.5*b+.5)*9*u,drz:.4*b}};
  const lf=smoother(clamp(oT/.3)),fo=smoother(clamp((oT-(detailOpen?.6:.16))/(detailOpen?.4:.84)));
  poolJ.clear();const j0=Math.floor(pos);
  for(let j=j0-5;j<=j0+5;j++){
   const pk=pool[mod(j,11)];poolJ.set(pk,j);
   if(j===jT){pk.group.visible=pk.sh.visible=pk.gw.visible=false;continue}
   pk.setRec(mod(j,N));
   const s=arcState(j-pos),f=reduced?{dy:0,drz:0}:fl(j);s.y+=f.dy;s.rz+=f.drz;s.op*=1-clamp(2*oT);
   if(heroTop+heroH<0)s.op=0;pk.place(s);
  }
  trav.setRec(mod(jT,N));
  const a=arcState(jT-pos),f=reduced?{dy:0,drz:0}:fl(jT);a.y+=f.dy;a.rz+=f.drz;
  // click => the card floats up toward the viewer
  a.y-=26*u*lf;a.h*=1+.08*lf;a.z+=70*lf;a.ry*=1-lf;a.rz*=1-lf;a.shadow=1+.5*lf;
  puxaDisp(a,u);
  let st=a;
  if(oT>0){
   const r=$('#dCard').getBoundingClientRect(),bob=reduced?0:Math.sin(now/2600*Math.PI*2)*8,drz=reduced?0:Math.sin(now/3400*Math.PI*2)*1.4;
   const C={x:r.left+r.width/2,y:r.top+r.height/2+bob,h:r.height,rz:drz,ry:tiltS.x*18,rx:-tiltS.y*18,z:50,op:1,shadow:.8,glow:.85};
   st=mixS(a,C,fo);
  }
  st.crumple=pC;trav.place(st);
  {const cv=$('#puxa');if(cv)stepPuxa(cv,dt)}
 }else{pool.forEach(p=>{p.group.visible=p.sh.visible=p.gw.visible=false});trav.group.visible=trav.sh.visible=trav.gw.visible=false}
 renderer.render(scene,camera);
 updateNav();
}

/* ---------- boot ---------- */
async function boot(){
 await Promise.all([document.fonts.load('800 40px "Sora Variable"'),document.fonts.load('700 40px "Sora Variable"'),document.fonts.load('600 20px "Geist Variable"'),document.fonts.load('700 20px "Geist Variable"'),document.fonts.load('500 20px "Geist Variable"')]);
 await Promise.all(ORGS.filter(o=>A.card[o]).map(async o=>{try{imgs[o]=await loadImg(A.card[o])}catch(e){}}));
 if(dead)return;
 IT.forEach((it,i)=>{TX[i]={f:frontTex(it),b:backTex(it)};GLT[i]=glowTex(it.col)});
 makeDots();layout();layoutBits();fitTitle();renderDetail();try{document.fonts&&document.fonts.load('800 100px Oxanium').then(()=>fitTitle())}catch(e){}
 titleEl.appendChild(buildLayer(IT[curRec].titulo));subEl.innerHTML=subOf(IT[curRec]);startReveal(IT[curRec].col);countEl.textContent='0'+(curRec+1);
 raf=requestAnimationFrame(tick);enter(false);
}
wadd('resize',()=>{layout.dirty=true;edFrame=0;sizeGL();layout();layoutBits();fitTitle();hl.dataset.w=''});
function enter(instant){
 entered=true;$('#nav').classList.add('in');
 $('#rings').animate([{opacity:0,transform:'translate(-50%,-50%) scale(.85)'},{opacity:1,transform:'translate(-50%,-50%) scale(1)'}],{duration:instant?1:1100,easing:'ease-out',fill:'forwards'});
 [['#ctrl',500],['#count',620],['#auto',740]].forEach(([s,d])=>$(s).animate([{opacity:0},{opacity:1}],{duration:instant?1:600,delay:instant?0:d,fill:'forwards'}));
 startBits();lastInt=performance.now();
 if(instant)pos=1;else{pos=-2.6;posTw={t0:performance.now(),dur:1700,from:-2.6,to:1,ease:land}}
 sizeGL();layout();
}
boot();
host.__dbg={get pos(){return pos},get target(){return target},get entered(){return entered},get cart(){return cart},get open(){return detailOpen},get oT(){return oT},goTo,openDetail,closeDetail};
setTheme(IT[curRec].org);
return ()=>{dead=true;cancelAnimationFrame(raf);['--bg1','--bg2','--tt1','--tt2','--cs'].forEach(k=>document.documentElement.style.removeProperty(k));document.querySelectorAll('.c3d-art').forEach(e=>e.remove());offs.forEach(f=>f());document.body.classList.remove('c3d-locked');try{renderer.dispose();renderer.forceContextLoss()}catch(e){}}

}
