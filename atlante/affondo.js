// Affondo camminato con due kettlebell: scena, corpo che cammina, muscoli delle due gambe in momenti diversi, tempo, viste, comandi.
// Il corpo e' modellato in Blender (build_affondo.py): venti pose della gamba sinistra lungo due passi; la destra e' il suo specchio mezzo ciclo dopo.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creaEtichette} from './etichette.js';
import {creaRespiro} from './respiro.js';

const $=id=>document.getElementById(id), V=(x,y,z)=>new THREE.Vector3(x,y,z);
const lerp=(a,b,t)=>a+(b-a)*t, clamp=u=>Math.max(0,Math.min(1,u)), ease=u=>{u=clamp(u); return u*u*(3-2*u);}, uno=c=>((c%1)+1)%1;

/* ---------- scena ---------- */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(30,1,.1,30), controls=new OrbitControls(camera,canvas);
controls.enableDamping=true; controls.minDistance=.9; controls.maxDistance=8; controls.maxPolarAngle=Math.PI*.7;
scene.add(new THREE.HemisphereLight(0xffffff,0xb9b2a0,1.6));
const sun=new THREE.DirectionalLight(0xffffff,2.1); sun.position.set(1.8,4.2,2.2); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-2,right:2,top:2.6,bottom:-1,near:.5,far:9}); scene.add(sun);
const fill=new THREE.DirectionalLight(0xffffff,.8); fill.position.set(-2,.6,-2.5); scene.add(fill);
const ombra=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.ShadowMaterial({opacity:.18})); ombra.rotation.x=-Math.PI/2; ombra.position.y=.002; ombra.receiveShadow=true; scene.add(ombra);

/* ---------- pavimento che scorre: una corsia con una riga a ogni passo ---------- */
const PISTA=2.7, pista=new THREE.Group(); scene.add(pista); let righe=[];
function faiPista(passo){
  const m=(c,o)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,side:THREE.DoubleSide,depthWrite:false});
  const lama=(w,d,mat)=>{ const q=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat); q.rotation.x=-Math.PI/2; pista.add(q); return q; };
  lama(1.05,PISTA*2,m(0xcfc8b8,.35));
  for(const s of [-1,1]) lama(.012,PISTA*2,m(0x9b9484,.8)).position.set(s*.525,.001,0);
  const n=Math.ceil(PISTA*2/passo)+1;
  for(let i=0;i<n*4;i++){ const lunga=i%4===0, q=lama(lunga?1.05:.10,lunga?.014:.008,m(0x9b9484,.8)); q.userData={i,lunga}; righe.push(q); }
  righe.passo=passo; righe.n=n*4;
}
function scorri(z){                                                  // z: quanto la figura e' andata avanti
  const p=righe.passo/4, giro=righe.n*p;
  for(const q of righe){ let y=(q.userData.i*p-z)%giro; if(y<0) y+=giro; y-=giro/2; q.position.set(q.userData.lunga?0:.475,.001,y); q.material.opacity=.8*clamp((PISTA-Math.abs(y))/.5); }
}

/* ---------- materiali ---------- */
function pelleEStoffa(){                                             // la pelle porta scritto punto per punto quanto e' dentro o fuori dai pantaloncini
  const n=256, d=new Uint8Array(n*4), a=[0xc9,0xd0,0xd8], b=[0x4a,0x5f,0x7d];
  for(let i=0;i<n;i++) d.set([...(i<n/2?a:b),255],i*4);
  const t=new THREE.DataTexture(d,n,1); t.colorSpace=THREE.SRGBColorSpace; t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; return t;
}
const M={
  skin:new THREE.MeshStandardMaterial({color:0xffffff,map:pelleEStoffa(),roughness:.75,transparent:true}),
  bone:new THREE.MeshStandardMaterial({color:0xf0ead8,roughness:.8,side:THREE.DoubleSide}),
  ghisa:new THREE.MeshStandardMaterial({color:0x2f353d,metalness:.35,roughness:.55}),
  fascia:new THREE.MeshStandardMaterial({color:0xf2c200,roughness:.5})
};

/* ---------- corpo ---------- */
// corpo: si sposta e sale e scende col bacino; dentro, busto fermo e gambe che girano. x: verso la sinistra della persona, y: in alto, z: davanti
const corpo=new THREE.Group(), inclina=new THREE.Group(), dentro=new THREE.Group(); scene.add(corpo); corpo.add(inclina); inclina.add(dentro);
let mode='musc', showTags=true, t=0, RIG=null, C=null, tags=null, resp=null, ZM=0;
const parts={}, muscles=[], pesi=[]; let pelle=null;
const PALE=new THREE.Color(0xd9b1a6), OSSA={thigh:'femore_',pat:'rotula_',shin:'tibia_',foot:'piede_',dita:'dita_'};

function kettlebell(){                                               // manico al centro del gruppo: la mano sta li', la palla pende sotto
  const g=new THREE.Group(), r=.092, y=-.155, agg=m=>{ m.castShadow=true; g.add(m); return m; };
  const palla=agg(new THREE.Mesh(new THREE.SphereGeometry(r,40,28),M.ghisa)); palla.position.y=y;
  const base=agg(new THREE.Mesh(new THREE.CylinderGeometry(.062,.058,.02,36),M.ghisa)); base.position.y=y-r+.006;
  const c=new THREE.CatmullRomCurve3([V(0,-.105,-.062),V(0,-.06,-.080),V(0,-.022,-.074),V(0,-.002,-.050),V(0,0,-.02),V(0,0,.02),V(0,-.002,.050),V(0,-.022,.074),V(0,-.06,.080),V(0,-.105,.062)]);
  agg(new THREE.Mesh(new THREE.TubeGeometry(c,64,.0158,16,false),M.ghisa));
  const f=agg(new THREE.Mesh(new THREE.CylinderGeometry(r+.0008,r+.0008,.022,48,1,true),M.fascia)); f.position.y=y;
  return g;
}

function carica(){
  fetch('affondo-rig.json').then(r=>r.json()).then(rig=>{
    RIG=rig; inclina.rotation.x=-rig.tilt; dentro.position.set(-rig.hp[0],-rig.hp[1],-rig.hp[2]); faiPista(rig.passo);
    const n=rig.keys.length; rig.keys.forEach((c,i)=>{ ZM+=(rig.root[i][2]-2*rig.passo*c)/n; });
    for(const s of [1,-1]){ const k=kettlebell(); k.userData.s=s; scene.add(k); pesi.push(k); }
    resp=creaRespiro({gruppo:dentro,spalla:rig.S,ampiezza:C.respiro,tasto:$('aria'),riquadro:$('breath')}); resp.segui(M.skin); resp.segui(M.bone); resp.cambiato=()=>tags&&tags.rifai();
    new GLTFLoader().load('affondo.glb',g=>{
      const list=[]; g.scene.traverse(o=>{if(o.isMesh) list.push(o);});
      for(const o of list){
        const nome=o.name, geo=o.geometry; parts[nome]=o; o.castShadow=true; o.frustumCulled=false;
        if(/^[mf]_/.test(nome)||nome==='pelle'){
          const key=nome==='pelle'?nome:nome.split('_')[1], dict=o.morphTargetDictionary||{}, MP=geo.morphAttributes.position||[];
          const keys=nome[0]==='f'?[]:rig.keys.slice(1).map((k,i)=>{ const j=dict['k'+String(i+1).padStart(2,'0')]; return j===undefined?null:Float32Array.from(MP[j].array); });
          geo.morphAttributes={}; o.updateMorphTargets(); if(!geo.attributes.normal) geo.computeVertexNormals();
          const base={key,keys,rest:Float32Array.from(geo.attributes.position.array)};
          if(key==='pelle'){ o.material=M.skin; o.renderOrder=2; pelle={...base,mesh:o,geo,fase:0}; continue; }
          const d=C.muscoli[key]; if(!d){ o.visible=false; continue; }
          const uv=geo.attributes.uv; base.amp=new Float32Array(uv.count); for(let i=0;i<uv.count;i++) base.amp[i]=uv.getX(i)/100;     // quanto si gonfia ogni punto
          // ogni lato ha la sua forma e il suo colore: le due gambe non fanno la stessa cosa nello stesso momento
          const geo2=geo.clone(), nuovo=()=>{ const m=new THREE.MeshStandardMaterial({color:0xd9b1a6,roughness:.55,emissive:d.colore||0x000000,emissiveIntensity:0}); resp.segui(m); return m; };
          o.material=nuovo(); o.castShadow=false;
          const twin=new THREE.Mesh(geo2,nuovo()); twin.scale.x=-1; twin.frustumCulled=false; o.parent.add(twin);
          muscles.push({key,mesh:o,twin,strati:d.strati,lati:[{...base,mesh:o,geo,fase:0},{...base,mesh:twin,geo:geo2,fase:.5}],lavoro:d.lavoro});
        } else { if(!geo.attributes.normal) geo.computeVertexNormals(); o.material=M.bone; o.matrixAutoUpdate=false; }
      }
      dentro.add(g.scene);
      const nomi={}, colori={}; for(const k in C.muscoli){ const m=C.muscoli[k]; nomi[k]=m.nome; colori[k]=m.colore?'#'+m.colore.toString(16).padStart(6,'0'):'#e6c9bf'; }
      const etichetta=()=>{ const propri=new Set([pelle.mesh,...[...muscles,...resp.voci].flatMap(m=>[m.mesh,m.twin])]);
        tags=creaEtichette({renderer,camera,canvas,strato:$('tagLayer'),barra:document.querySelector('.bar.top'),nascosti:$('nasc'),muscoli:[...muscles,...resp.voci],nomi:{...nomi,...resp.nomi},colori:{...colori,...resp.colori}, riga:w=>w<560?19:23,
          ostacoli:()=>{ const r=[]; for(const p of [corpo,...pesi]) p.traverse(o=>{ if(o.isMesh&&!propri.has(o)) r.push(o); }); return r; }}); };
      if(resp.pronto) etichetta(); else resp.quandoPronto=etichetta;
      applyMode();
    });
  });
}

/* ---------- pose ---------- */
// quanto pesa ogni posa nel punto c del ciclo: una curva morbida che passa per tutte e si richiude su se stessa
function pesiPose(c){
  const K=RIG.keys, n=K.length, w=new Array(n).fill(0), at=i=>K[((i%n)+n)%n]+Math.floor(i/n); c=uno(c);
  let i=n-1; while(i>0&&K[i]>c) i--;
  const h0=at(i)-at(i-1), h=at(i+1)-at(i), h1=at(i+2)-at(i+1), s=(c-at(i))/h, giri=new Array(4).fill(0), e=[0,0,0,0];
  e[1]+=2*s*s*s-3*s*s+1; e[2]+=-2*s*s*s+3*s*s;
  const m=(k,a,b,q)=>{ const x=a/(b*(a+b)), y=b/(a*(a+b)); e[k+1]+=q*x; e[k]-=q*x; e[k]+=q*y; e[k-1]-=q*y; };   // pendenza: media pesata dei due tratti vicini
  m(1,h0,h,h*(s*s*s-2*s*s+s)); m(2,h,h1,h*(s*s*s-s*s));
  for(let j=0;j<4;j++){ const k=i-1+j; w[((k%n)+n)%n]+=e[j]; giri[j]=Math.floor(k/n); }
  w.i=i; w.e=e; w.giri=giri; return w;
}
function bacino(w){                                                  // posizione del bacino; in avanti continua a crescere, un ciclo dopo l'altro
  const p=[0,0,0], n=RIG.keys.length;
  for(let j=0;j<4;j++){ const r=RIG.root[(w.i-1+j+n)%n]; p[0]+=w.e[j]*r[0]; p[1]+=w.e[j]*r[1]; p[2]+=w.e[j]*(r[2]+w.giri[j]*2*RIG.passo); }
  return p;
}
function fastNormals(geo){
  const p=geo.attributes.position.array, N=geo.attributes.normal.array, I=geo.index.array; N.fill(0);
  for(let k=0;k<I.length;k+=3){
    const a=3*I[k], b=3*I[k+1], c=3*I[k+2], ux=p[b]-p[a], uy=p[b+1]-p[a+1], uz=p[b+2]-p[a+2], vx=p[c]-p[a], vy=p[c+1]-p[a+1], vz=p[c+2]-p[a+2];
    const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
    N[a]+=x; N[a+1]+=y; N[a+2]+=z; N[b]+=x; N[b+1]+=y; N[b+2]+=z; N[c]+=x; N[c+1]+=y; N[c+2]+=z;
  }
  for(let i=0;i<N.length;i+=3){ const l=Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1; N[i]/=l; N[i+1]/=l; N[i+2]/=l; }
  geo.attributes.normal.needsUpdate=true;
}
function forma(m,w,act,c){
  if(m.lastC===c&&m.lastA===act) return; m.lastC=c; m.lastA=act;
  const pos=m.geo.attributes.position.array, n=pos.length; pos.set(m.rest);
  for(let k=0;k<m.keys.length;k++){ const a=w[k+1], d=m.keys[k]; if(d&&a!==0) for(let i=0;i<n;i++) pos[i]+=a*d[i]; }
  m.geo.attributes.position.needsUpdate=true; fastNormals(m.geo);
  if(m.amp){
    const N=m.geo.attributes.normal.array; for(let i=0,j=0;i<n;i+=3,j++){ const a=act*m.amp[j]; pos[i]+=a*N[i]; pos[i+1]+=a*N[i+1]; pos[i+2]+=a*N[i+2]; }
    m.mesh.material.color.copy(PALE).lerp(m.mesh.material.emissive,clamp(act)*.75); m.mesh.material.emissiveIntensity=clamp(act)*.45;
  }
}
const _q=new THREE.Quaternion(), _t=V(), _m=new THREE.Matrix4(), _1=V(1,1,1), FX=new THREE.Matrix4().makeScale(-1,1,1), _L=new THREE.Matrix4();
function posaOssa(w,lato){
  for(const g in OSSA){
    const B=RIG.bones[g], q=[0,0,0,0], p=[0,0,0], o=parts[OSSA[g]+lato]; if(!o) continue;
    let q0=null; B.k.forEach((r,j)=>{ if(w[j]===0) return; q0=q0||r; const s=r[0]*q0[0]+r[1]*q0[1]+r[2]*q0[2]+r[3]*q0[3]<0?-1:1; for(let i=0;i<4;i++) q[i]+=s*w[j]*r[i]; for(let i=0;i<3;i++) p[i]+=w[j]*r[4+i]; });
    _L.compose(_t.set(...p),_q.set(...q).normalize(),_1).multiply(_m.makeTranslation(-B.c[0],-B.c[1],-B.c[2]));
    if(lato==='L') o.matrix.copy(_L); else o.matrix.copy(FX).multiply(_L).multiply(FX);
  }
}
// quanto lavora un muscolo lungo il ciclo della sua gamba: punti [momento, valore], uniti in modo morbido
function livello(P,c){
  c=uno(c); let i=P.length-1; while(i>=0&&P[i][0]>c) i--;
  const a=i<0?[P[P.length-1][0]-1,P[P.length-1][1]]:P[i], b=i+1<P.length?P[i+1]:[P[0][0]+1,P[0][1]];
  return lerp(a[1],b[1],ease((c-a[0])/(b[0]-a[0])));
}

/* ---------- tempo: t in secondi, un ciclo sono due passi ---------- */
const PASSO=3, TT=PASSO*2, SERIE=12, SALI=.36, ARRIVO=.66, BASSO=.94;
function aria(x){                                                    // fuori mentre si sale, dentro mentre si porta avanti la gamba e si scende
  if(x<.03) return {aria:1,verso:0}; if(x<.42) return {aria:1-ease((x-.03)/.39),verso:-1}; if(x<.48) return {aria:0,verso:0};
  return {aria:ease((x-.48)/.52),verso:1};
}
const _p=V();
function pose(t){
  const c=t/TT, x=(t/PASSO)%1;
  if(RIG){
    const wL=pesiPose(c), wR=pesiPose(c+.5), b=bacino(wL), av=2*RIG.passo*c+ZM;
    corpo.position.set(b[0],b[1],b[2]-av); corpo.updateMatrixWorld(true); scorri(av);
    posaOssa(wL,'L'); posaOssa(wR,'R');
    for(const m of muscles) if(m.mesh.visible) for(const l of m.lati) forma(l,l.fase?wR:wL,livello(m.lavoro,c+l.fase),uno(c+l.fase));
    if(pelle) forma(pelle,wL,0,c);
    for(const k of pesi){ dentro.localToWorld(_p.set(k.userData.s*RIG.pugno[0],RIG.pugno[1],RIG.pugno[2])); k.position.copy(_p); k.rotation.x=.045*Math.sin(2*Math.PI*(x-.12)); }   // un'oscillazione appena accennata
  }
  if(resp) resp.aggiorna(aria(x));
  const f=x<SALI?0:x<ARRIVO?1:x<BASSO?2:3, T=C.testi[f], davanti=t<PASSO?['sinistra','destra']:['destra','sinistra'];
  $('phase').textContent=T[0]; $('phase').style.background=['var(--pull)','var(--hold)','var(--ret)','var(--rest)'][f];
  $('cueText').textContent=T[1].replace('{davanti}',davanti[0]).replace('{dietro}',davanti[1]); $('breath').textContent='Respiro: '+T[2];
  $('mark').style.left='calc('+(x*100)+'% - 1px)';
}
function applyMode(){
  const musc=mode!=='body', st=mode==='deep'?'deep':'sup';
  M.skin.opacity=musc?.24:1; M.skin.depthWrite=!musc; M.skin.needsUpdate=true;
  for(const m of muscles) m.twin.visible=m.mesh.visible=musc&&m.strati.includes(st);
  for(const n in parts) if(/^(ossa|femore|rotula|tibia|piede|dita)/.test(n)) parts[n].visible=musc;
  for(const b of $('modes').children) b.setAttribute('aria-pressed',b.dataset.m===mode);
  $('tags').disabled=!musc; if(resp) resp.mostra(musc); if(tags) tags.rifai();
}
function setTags(v){ showTags=v; $('tags').textContent=v?'Nascondi i nomi':'Mostra i nomi'; }

/* ---------- viste ---------- */
let camGoal=null;
function setView(k){
  camGoal=V(...C.viste[k]); if(canvas.clientWidth<560) camGoal.sub(controls.target).multiplyScalar(C.lontano||1.25).add(controls.target);
  for(const b of $('views').children) b.setAttribute('aria-pressed',b.dataset.v===k);
}
function resize(){
  const w=canvas.clientWidth, h=canvas.clientHeight, r=renderer.getPixelRatio();
  if(canvas.width!==Math.floor(w*r)||canvas.height!==Math.floor(h*r)){ renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); if(tags) tags.rifai(); }
}
let passo=1, playing=true, speed=1, last=null;
function frame(now){
  if(last!==null&&playing){
    const prima=Math.floor(t/PASSO); t+=Math.min(.1,(now-last)/1000)*speed; if(Math.floor(t/PASSO)!==prima) passo=passo%SERIE+1; if(t>=TT) t-=TT;
    $('scrub').value=Math.round(t/TT*1000); $('count').textContent='Passo '+passo+' di '+SERIE;
  }
  last=now; pose(t);
  if(camGoal){ camera.position.lerp(camGoal,.12); if(camera.position.distanceTo(camGoal)<.01) camGoal=null; }
  resize(); controls.update(); renderer.render(scene,camera);
  if(tags) tags.aggiorna(showTags&&mode!=='body');
  requestAnimationFrame(frame);
}
function setPlaying(v){ playing=v; $('play').textContent=v?'Pausa':'Riprendi'; }

export function avvia(conf){
  C=conf; controls.target.set(...C.centro);
  $('modes').onclick=e=>{ if(e.target.dataset.m){ mode=e.target.dataset.m; applyMode(); } };
  $('tags').onclick=()=>setTags(!showTags);
  $('views').onclick=e=>{ if(e.target.dataset.v) setView(e.target.dataset.v); };
  controls.addEventListener('start',()=>{ camGoal=null; for(const b of $('views').children) b.setAttribute('aria-pressed',false); });
  $('play').onclick=()=>setPlaying(!playing);
  $('slow').onclick=e=>{ speed=speed===1?.35:1; e.currentTarget.setAttribute('aria-pressed',speed!==1); };
  $('scrub').oninput=e=>{ setPlaying(false); t=e.target.value/1000*TT*.9999; };
  setView($('views').querySelector('[aria-pressed="true"]').dataset.v); camera.position.copy(camGoal);
  carica(); applyMode(); requestAnimationFrame(frame);
  window.__cp={resp:()=>resp,THREE,renderer,camera,controls,muscles,parts,scene,corpo,dentro,pesi,setView,TT,tags:()=>tags,rig:()=>RIG,pelle:()=>pelle,pose,pesiPose,
    setT:v=>{ setPlaying(false); t=v*TT*.9999; },setMode:m=>{ mode=m; applyMode(); },frames:n=>new Promise(r=>{ const f=()=>n--?requestAnimationFrame(f):r(); f(); })};
}
