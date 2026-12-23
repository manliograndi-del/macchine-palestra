// Parte comune alle pagine Adductor, Abductor e Leg Curl: scena, corpo, muscoli, tempo, viste, comandi.
// Ogni pagina chiama avvia({...}) con i suoi testi, i suoi muscoli e la sua macchina.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creaEtichette} from './etichette.js';
import {creaRespiro,fiato} from './respiro.js';

const $ = id => document.getElementById(id);
const lerp = (a,b,t) => a+(b-a)*t;
const clamp = u => Math.max(0,Math.min(1,u));
const ease = u => {u=clamp(u); return u*u*(3-2*u);};
const V = (x,y,z) => new THREE.Vector3(x,y,z);

/* ---------- scena ---------- */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(30,1,.1,30);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true; controls.minDistance=.9; controls.maxDistance=7; controls.maxPolarAngle=Math.PI*.7;
scene.add(new THREE.HemisphereLight(0xffffff,0xb9b2a0,1.6));
const sun=new THREE.DirectionalLight(0xffffff,2.1);
sun.position.set(-1.8,4.2,2.2); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-2,right:2,top:2.6,bottom:-1,near:.5,far:9});
scene.add(sun);
const fill=new THREE.DirectionalLight(0xffffff,.8); fill.position.set(2,.6,-2.5); scene.add(fill);
const floor=new THREE.Mesh(new THREE.CircleGeometry(2.6,64),new THREE.ShadowMaterial({opacity:.18}));
floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; scene.add(floor);
const ring=new THREE.Mesh(new THREE.RingGeometry(1.55,1.56,96),new THREE.MeshBasicMaterial({color:0xbdb6a6,side:THREE.DoubleSide}));
ring.rotation.x=-Math.PI/2; ring.position.y=.001; scene.add(ring);

/* ---------- materiali ---------- */
// la pelle porta scritto punto per punto quanto e' dentro o fuori dai pantaloncini: qui diventa colore
function pelleEStoffa(){
  const n=256, d=new Uint8Array(n*4), a=[0xc9,0xd0,0xd8], b=[0x4a,0x5f,0x7d];
  for(let i=0;i<n;i++){ const c=i<n/2?a:b; d.set([...c,255],i*4); }
  const t=new THREE.DataTexture(d,n,1); t.colorSpace=THREE.SRGBColorSpace; t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; return t;
}
const M={
  frame:new THREE.MeshStandardMaterial({color:0xe6e4df,metalness:.25,roughness:.45}),
  dark:new THREE.MeshStandardMaterial({color:0x3a3f47,metalness:.3,roughness:.6}),
  pad:new THREE.MeshStandardMaterial({color:0x2b3444,roughness:.8}),
  plate:new THREE.MeshStandardMaterial({color:0x2c3138,metalness:.5,roughness:.5}),
  yellow:new THREE.MeshStandardMaterial({color:0xf2c200,roughness:.5}),
  cover:new THREE.MeshStandardMaterial({color:0x6d737b,transparent:true,opacity:.3,roughness:.3,depthWrite:false}),
  skin:new THREE.MeshStandardMaterial({color:0xffffff,map:pelleEStoffa(),roughness:.75,transparent:true}),
  bone:new THREE.MeshStandardMaterial({color:0xf0ead8,roughness:.8,side:THREE.DoubleSide})
};
const UP=V(0,1,0);
function mesh(geo,mat,parent=scene,shadow=true){const m=new THREE.Mesh(geo,mat); m.castShadow=shadow; parent.add(m); return m;}
function box(w,h,d,mat,x,y,z,parent){const m=mesh(new THREE.BoxGeometry(w,h,d),mat,parent); m.position.set(x,y,z); return m;}
function rbox(w,h,d,r,mat,parent){ // cuscino con gli spigoli arrotondati
  const s=new THREE.Shape(), x=w/2-r, y=h/2-r;
  s.moveTo(-x,-h/2); s.lineTo(x,-h/2); s.quadraticCurveTo(w/2,-h/2,w/2,-y); s.lineTo(w/2,y); s.quadraticCurveTo(w/2,h/2,x,h/2);
  s.lineTo(-x,h/2); s.quadraticCurveTo(-w/2,h/2,-w/2,y); s.lineTo(-w/2,-y); s.quadraticCurveTo(-w/2,-h/2,-x,-h/2);
  const g=new THREE.ExtrudeGeometry(s,{depth:d-.024,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:4});
  g.translate(0,0,-(d-.024)/2); return mesh(g,mat,parent);
}
function rod(a,b,r,mat,parent){ // cilindro fisso tra due punti
  const d=b.clone().sub(a), m=mesh(new THREE.CylinderGeometry(r,r,d.length(),18),mat,parent);
  m.position.copy(a).addScaledVector(d,.5); m.quaternion.setFromUnitVectors(UP,d.normalize()); return m;
}
function tube(pts,r,mat,parent){return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),48,r,14,false),mat,parent);}
function rshape(pts,r){ // contorno con gli angoli arrotondati
  const s=new THREE.Shape(), n=pts.length;
  for(let i=0;i<n;i++){
    const a=pts[(i+n-1)%n], b=pts[i], c=pts[(i+1)%n], A=new THREE.Vector2(a[0]-b[0],a[1]-b[1]).setLength(r), C=new THREE.Vector2(c[0]-b[0],c[1]-b[1]).setLength(r);
    if(i===0) s.moveTo(b[0]+A.x,b[1]+A.y); else s.lineTo(b[0]+A.x,b[1]+A.y);
    s.quadraticCurveTo(b[0],b[1],b[0]+C.x,b[1]+C.y);
  }
  s.closePath(); return s;
}
function pad(pts,r,thick,mat,parent){
  const g=new THREE.ExtrudeGeometry(rshape(pts,r),{depth:thick-.024,bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:4});
  g.translate(0,0,-(thick-.024)/2); return mesh(g,mat,parent);
}
// cuscino visto di lato: contorno [davanti-dietro, altezza], tirato in larghezza
function profilo(pts,w,mat,parent){
  const s=new THREE.Shape(); pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1])); s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w-.03,bevelEnabled:true,bevelSize:.012,bevelThickness:.015,bevelSegments:4});
  g.translate(0,0,-(w-.03)/2); g.rotateY(-Math.PI/2); return mesh(g,mat,parent);
}

/* ---------- mondo: la macchina in coordinate del mondo, il corpo inclinato sullo schienale ---------- */
// x: verso la sinistra della persona, y: in alto, z: davanti a lei
const world=new THREE.Group(); scene.add(world);
const body=new THREE.Group(), bodyIn=new THREE.Group(); world.add(body); body.add(bodyIn);
const machine=new THREE.Group(); world.add(machine);

let mode='musc', showTags=true, t=0, RIG=null, C=null, tags=null, resp=null;
// i pezzi che coprono i muscoli diventano trasparenti: sedile sempre, schienale visto da dietro, torre vista da davanti
const ghosts=[], livello={sedile:1,dietro:1,davanti:1,cuscino:1};
function ghost(m,tipo){ m.material=m.material.clone(); ghosts.push([m,tipo]); return m; }
function fadeGhosts(){
  const p=camera.position, musc=mode!=='body';
  const goal={sedile:musc?.13:1, cuscino:musc?.4:1, dietro:musc&&p.z<.4?.08:1, davanti:p.z>.8&&Math.abs(p.x)<p.z*.62?(musc?.05:.3):1};
  for(const k in goal) livello[k]=Math.abs(goal[k]-livello[k])<.01?goal[k]:lerp(livello[k],goal[k],.15);
  for(const [m,k] of ghosts){ const g=m.material, a=(g.userData.op??=g.opacity)*livello[k], tr=a<1; if(g.transparent!==tr){g.transparent=tr; g.needsUpdate=true;} g.opacity=a; g.depthWrite=!tr; m.castShadow=!tr; }
}

/* ---------- pezzi uguali nelle tre macchine ---------- */
// torre dei pesi: x,z il centro, h l'altezza, giri: 0 larga di fronte, 1 larga di fianco
let stackLift=null;
function torre(R,{x,z,h,w=.42,d=.26,gira=0,tipo=null}){
  const F=R.floor, g=new THREE.Group(); g.position.set(x,F,z); g.rotation.y=gira; machine.add(g);
  const G=m=>tipo?ghost(m,tipo):m;
  for(const sx of [-1,1]){ G(rod(V(sx*(w/2-.03),.03,0),V(sx*(w/2-.03),h-.04,0),.028,M.frame,g)); }
  { const m=rbox(w,.06,d,.02,M.frame,g); m.position.set(0,h-.03,0); G(m); }
  { const m=rbox(w,.06,d,.02,M.frame,g); m.position.set(0,.03,0); G(m); }
  { const m=box(w-.1,h-.14,.012,M.cover,0,h/2,d/2-.01,g); m.castShadow=false; G(m); } { const m=box(w-.1,h-.14,.012,M.cover,0,h/2,-d/2+.01,g); m.castShadow=false; G(m); }
  for(const sx of [-.07,.07]) G(rod(V(sx,.06,0),V(sx,h-.06,0),.008,M.frame,g));
  const NPL=14, SEL=4, lift=new THREE.Group(); g.add(lift);
  for(let i=0;i<NPL;i++) G(box(.24,.027,.13,M.plate,0,.1+i*.031,0,i>=NPL-SEL?lift:g));
  G(box(.05,.014,.035,M.yellow,0,.1+(NPL-SEL)*.031,d/2-.05,lift));
  G(rod(V(0,.1+NPL*.031,0),V(0,.1+NPL*.031+.1,0),.005,M.dark,lift)); G(rod(V(0,.1+NPL*.031+.1,0),V(0,h-.06,0),.005,M.dark,g));
  stackLift=lift; return g;
}
// schienale alto e cuscino per la testa: seguono l'inclinazione del corpo
function schienale(R,{y0=.575,y1=1.06,w=.34}={}){
  const z0=Math.min(...R.back.map(b=>b[1]))-.001, h=y1-y0;
  const p=pad([[-w/2+.03,-h/2],[w/2-.03,-h/2],[w/2,h*.1],[w/2-.03,h/2],[-w/2+.03,h/2],[-w/2,h*.1]],.05,.07,M.pad,bodyIn); p.position.set(0,(y0+y1)/2,z0-.035); ghost(p,'dietro');
  const q=pad([[-.11,-.075],[.11,-.075],[.11,.075],[-.11,.075]],.045,.06,M.pad,bodyIn); q.position.set(0,R.headY,R.headBack-.031); ghost(q,'dietro');
  ghost(rod(V(0,y0-.05,z0-.09),V(0,R.headY,z0-.09),.024,M.frame,bodyIn),'dietro');
  ghost(rod(V(0,R.headY,z0-.09),V(0,R.headY,R.headBack-.06),.016,M.frame,bodyIn),'dietro');
  return z0;
}
// sedile: segue il profilo di sotto delle cosce, fino a zf
function sedile(R,{zb=-.15,zf=.26,w=.38,sp=.075,sottile=false}={}){                 // sottile: anche sotto segue le cosce (nella Leg Curl ci passa il rullo)
  const S=R.seat, at=z=>{ for(let i=1;i<S.length;i++) if(z<=S[i][0]) return lerp(S[i-1][1],S[i][1],clamp((z-S[i-1][0])/(S[i][0]-S[i-1][0]))); return S[S.length-1][1]; };
  const base=Math.min(...S.map(s=>s[1])), up=[], n=14;
  for(let i=0;i<=n;i++){ const z=lerp(zb+.012,zf-.012,i/n); up.push([z,(z<.05?base:at(z))-.015]); }
  const giu=sottile?up.map(([z,y])=>[z,y+.015-sp+.012]).reverse():[[zf-.02,base-sp+.012],[zb+.02,base-sp+.012]];
  const m=profilo([...up,...giu],w,M.pad,machine); ghost(m,'sedile'); return base;
}
function maniglie(R,{x0=.15,y=-.05}={}){
  for(const s of [1,-1]){ const [mx,my,mz]=R.maniglia, x=s*mx;
    rod(V(x,my,mz-.075),V(x,my,mz+.085),.0145,M.dark,machine);
    tube([V(x,my,mz-.07),V(x,my-.012,mz-.12),V(s*(x0+.03),my+y,mz-.12),V(s*(x0-.05),my+y,mz-.10)],.014,M.frame,machine);
    const c=mesh(new THREE.SphereGeometry(.018,16,12),M.dark,machine); c.position.set(x,my,mz+.085);
  }
}

/* ---------- macchina di Adductor e Abductor: due leve che girano su perni verticali sotto le anche ---------- */
const leve=[];
function macchinaAnca(R,dentro){
  const F=R.floor, Y=h=>F+h, base=sedile(R), [hx,hy]=R.hipw, sotto=base-.075;
  schienale(R); maniglie(R);
  // trave a terra dal sedile alla torre, piedini, montante del sedile e dello schienale
  rbox(.11,.06,1.2,.02,M.frame,machine).position.set(0,Y(.04),.36);
  rbox(.62,.05,.09,.02,M.frame,machine).position.set(0,Y(.03),-.2);
  rod(V(0,Y(.05),-.12),V(0,sotto,-.04),.045,M.frame,machine);
  rod(V(0,Y(.05),-.2),V(0,sotto+.04,-.24),.032,M.frame,machine);
  ghost(rod(V(0,sotto+.04,-.24),V(0,hy+.13,-.27),.03,M.frame,machine),'dietro');
  rbox(.3,.05,.2,.02,M.dark,machine).position.set(0,sotto-.03,0);
  torre(R,{x:0,z:.98,h:1.195,tipo:'davanti'});
  // disco coi fori numerati e leva gialla che libera le leve, alla destra di chi siede
  for(const s of [1,-1]){ const d=mesh(new THREE.CylinderGeometry(.085,.085,.012,40),M.plate,machine); d.position.set(s*hx,sotto-.066,0); }
  rod(V(-.1,sotto-.05,.1),V(-.235,sotto-.02,.1),.011,M.dark,machine); rod(V(-.235,sotto-.02,.1),V(-.25,sotto+.075,.12),.011,M.dark,machine);
  rod(V(-.25,sotto+.07,.12),V(-.253,sotto+.125,.13),.016,M.yellow,machine);
  // le due leve: cuscino di lato al ginocchio, in basso i pioli per il piede
  const cu=R.cuscino, sole=Math.max(...R.pianta.map(p=>p[1])), yl=sotto-.095-hy, z0=.29, L=.2, sp=.06, yp=-.012;
  const xc=dentro?cu.dentro-.002-sp/2:cu.fuori+.002+sp/2, v=dentro?-1:1, xb=xc+v*(sp/2+.018);
  for(const s of [1,-1]){
    const side=new THREE.Group(); side.scale.x=s; machine.add(side);
    const g=new THREE.Group(); g.position.set(hx,hy,0); side.add(g);
    const p=pad([[-L/2,-.115],[L/2,-.115],[L/2,.115],[-L/2,.115]],.045,sp,M.pad,g); p.rotation.y=Math.PI/2; p.position.set(xc,yp,z0+L/2); ghost(p,'cuscino');
    rod(V(0,yl-.03,0),V(0,yl+.04,0),.03,M.dark,g);
    const xs=dentro?xb:xb+.02, zs=z0+L/2+.02;
    tube([V(0,yl,0),V(xs*.5,yl,zs*.45),V(xs,yl,zs*.8),V(xs,yl+.05,zs),V(xs,yp-.05,zs),V(xs,yp,zs)],.017,M.frame,g);
    rod(V(xs,yp,zs),V(xc+v*sp*.4,yp,zs),.02,M.dark,g);
    const pz=.535, py=sole-.016, [f0,f1]=R.piede_x;                    // pioli sotto la pianta del piede
    tube([V(xs,yl,zs*.8),V(xs,yl-.06,zs*.93),V(xs,py+.05,pz+.01),V(xs,py,pz)],.015,M.frame,g);
    const a=xs, b=dentro?f1+.02:f0-.02;
    for(const dz of [-.045,.045]) rod(V(a,py,pz+dz),V(b,py,pz+dz),.0135,M.dark,g);
    rod(V(a,py,pz-.05),V(a,py,pz+.05),.015,M.frame,g);
    leve.push({g,s});
  }
  return u=>{ const a=lerp(R.apre[0],R.apre[1],u); for(const l of leve) l.g.rotation.y=a; };
}

/* ---------- corpo e muscoli: modellati in Blender (build_gambe.py) ---------- */
const parts={}, muscles=[]; let skinM=null, muovi=null;
const PALE=new THREE.Color(0xd9b1a6), OSSA={thigh:'femore_',pat:'rotula_',shin:'tibia_',foot:'piede_'};
const isBone=n=>/^(ossa|femore|rotula|tibia|piede)/.test(n);
function carica(){
  fetch(C.modello+'-rig.json').then(r=>r.json()).then(rig=>{
    RIG=rig; world.position.y=-rig.floor;                              // piedi a terra
    body.position.set(...rig.hp); body.rotation.x=-rig.tilt; bodyIn.position.set(-rig.hp[0],-rig.hp[1],-rig.hp[2]);
    muovi=C.macchina(rig);
    resp=creaRespiro({gruppo:bodyIn,spalla:rig.S,ampiezza:C.respiro,addome:true,polmoni:true,tasto:$('aria'),riquadro:$('breath')}); resp.segui(M.skin); resp.segui(M.bone); resp.cambiato=()=>tags&&tags.rifai();
    new GLTFLoader().load(C.modello+'.glb',g=>{
      const list=[]; g.scene.traverse(o=>{if(o.isMesh) list.push(o);});
      for(const o of list){
        const name=o.name; parts[name]=o; o.castShadow=true; o.frustumCulled=false;
        if(name.startsWith('m_')||name==='pelle'){
          const skin=name==='pelle', key=skin?'pelle':name.split('_')[1], geo=o.geometry;
          const dict=o.morphTargetDictionary||{}, MP=geo.morphAttributes.position||[], take=n=>dict[n]!==undefined?Float32Array.from(MP[dict[n]].array):null;
          const keys=rig.keys.slice(1).map(k=>take('u'+Math.round(k*100)));
          geo.morphAttributes={}; o.updateMorphTargets(); if(!geo.attributes.normal) geo.computeVertexNormals();
          const mm={mesh:o,key,geo,keys,rest:Float32Array.from(geo.attributes.position.array)};
          if(skin){ o.material=M.skin; o.renderOrder=2; skinM=mm; continue; }
          const d=C.muscoli[key]; if(!d){ o.visible=false; continue; }
          const uv=geo.attributes.uv; mm.amp=new Float32Array(uv.count); for(let i=0;i<uv.count;i++) mm.amp[i]=uv.getX(i)/100;   // quanto si gonfia ogni punto
          o.material=new THREE.MeshStandardMaterial({color:0xd9b1a6,roughness:.55,emissive:d.colore||0x000000,emissiveIntensity:0}); o.castShadow=false; resp.segui(o.material);
          const twin=new THREE.Mesh(geo,o.material); twin.scale.x=-1; twin.frustumCulled=false; o.parent.add(twin);                 // il destro è lo specchio
          Object.assign(mm,{twin,strati:d.strati,att:d.att}); muscles.push(mm);
        } else { if(!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); o.material=M.bone; o.matrixAutoUpdate=false; }
      }
      bodyIn.add(g.scene);
      const nomi={}, colori={}; for(const k in C.muscoli){ const m=C.muscoli[k]; nomi[k]=m.nome; colori[k]=m.colore?'#'+m.colore.toString(16).padStart(6,'0'):'#e6c9bf'; }
      const etichetta=()=>{ const propri=new Set([skinM.mesh,...[...muscles,...resp.voci].flatMap(m=>[m.mesh,m.twin])]);
      tags=creaEtichette({renderer,camera,canvas,strato:$('tagLayer'),barra:document.querySelector('.bar.top'),nascosti:$('nasc'),muscoli:[...muscles,...resp.voci],nomi:{...nomi,...resp.nomi},colori:{...colori,...resp.colori},
        ostacoli:()=>{ const r=[]; world.traverse(o=>{ if(o.isMesh&&!propri.has(o)&&o.material!==M.cover) r.push(o); }); return r; }}); };
      if(resp.pronto) etichetta(); else resp.quandoPronto=etichetta;                  // i nomi quando ci sono anche i polmoni
      applyMode();
    });
  });
}
function tint(m,act){ m.mesh.material.color.copy(PALE).lerp(m.mesh.material.emissive,clamp(act)*.75); m.mesh.material.emissiveIntensity=clamp(act)*.45; }
// quanto pesa ogni posa preparata in Blender all'istante u: una curva morbida che passa per tutte
// (in linea retta, fra una posa e l'altra il braccio si accorcerebbe di 2 centimetri)
function keyWeights(u){
  const n=RIG.keys.length-1, i=Math.min(n-1,Math.floor(u*n)), t=u*n-i, w=new Array(n+1).fill(0);
  w[i]+=2*t*t*t-3*t*t+1; w[i+1]+=-2*t*t*t+3*t*t;
  for(const [k,h] of [[i,t*t*t-2*t*t+t],[i+1,t*t*t-t*t]]){
    const T=k===0?[[0,-1.5],[1,2],[2,-.5]]:k===n?[[n,1.5],[n-1,-2],[n-2,.5]]:[[k-1,-.5],[k+1,.5]];
    for(const [j,c] of T) w[j]+=h*c;
  }
  return w;
}
// come computeVertexNormals di three.js, ma direttamente sui numeri: molto più svelto
function fastNormals(geo){
  const p=geo.attributes.position.array, N=geo.attributes.normal.array, I=geo.index.array; N.fill(0);
  for(let k=0;k<I.length;k+=3){
    const a=3*I[k], b=3*I[k+1], c=3*I[k+2];
    const ux=p[b]-p[a], uy=p[b+1]-p[a+1], uz=p[b+2]-p[a+2], vx=p[c]-p[a], vy=p[c+1]-p[a+1], vz=p[c+2]-p[a+2];
    const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
    N[a]+=x; N[a+1]+=y; N[a+2]+=z; N[b]+=x; N[b+1]+=y; N[b+2]+=z; N[c]+=x; N[c+1]+=y; N[c+2]+=z;
  }
  for(let i=0;i<N.length;i+=3){ const l=Math.sqrt(N[i]*N[i]+N[i+1]*N[i+1]+N[i+2]*N[i+2])||1; N[i]/=l; N[i+1]/=l; N[i+2]/=l; }
  geo.attributes.normal.needsUpdate=true;
}
function blendKeys(m,w,act,u){
  if(m.lastU===u && m.lastA===act) return;
  m.lastU=u; m.lastA=act;
  const pos=m.geo.attributes.position.array, n=pos.length; pos.set(m.rest);
  for(let k=0;k<m.keys.length;k++){const a=w[k+1], d=m.keys[k]; if(d && a!==0) for(let i=0;i<n;i++) pos[i]+=a*d[i];}
  m.geo.attributes.position.needsUpdate=true; fastNormals(m.geo);
  if(m.amp){ if(act>0){ const N=m.geo.attributes.normal.array; for(let i=0,j=0;i<n;i+=3,j++){ const a=act*m.amp[j]; pos[i]+=a*N[i]; pos[i+1]+=a*N[i+1]; pos[i+2]+=a*N[i+2]; } } tint(m,act); }
}
// ossa: per ogni posa Blender ha scritto rotazione e posizione del perno; stessa curva della pelle
const _q0=new THREE.Quaternion(), _t0=V(), _m1=new THREE.Matrix4(), _one=V(1,1,1), FX=new THREE.Matrix4().makeScale(-1,1,1), _L=new THREE.Matrix4();
function posaOssa(w){
  for(const g in OSSA){
    const B=RIG.bones[g], q=[0,0,0,0], p=[0,0,0];
    B.k.forEach((r,j)=>{for(let i=0;i<4;i++) q[i]+=w[j]*r[i]; for(let i=0;i<3;i++) p[i]+=w[j]*r[4+i];});
    _q0.set(...q).normalize(); _t0.set(...p); _L.compose(_t0,_q0,_one).multiply(_m1.makeTranslation(-B.c[0],-B.c[1],-B.c[2]));
    const l=parts[OSSA[g]+'L'], r=parts[OSSA[g]+'R']; if(l) l.matrix.copy(_L); if(r) r.matrix.copy(FX).multiply(_L).multiply(FX);
  }
}

/* ---------- tempo ---------- */
const D={rest:.6,push:2,hold:.6,ret:3}, TT=D.rest+D.push+D.hold+D.ret, REPS=10;
function state(t){
  if(t<D.rest) return {phase:'rest',u:0,k:0};
  t-=D.rest; if(t<D.push){const u=t/D.push; return {phase:'push',u,k:u};}
  t-=D.push; if(t<D.hold) return {phase:'hold',u:1,k:1};
  t-=D.hold; const u=t/D.ret; return {phase:'ret',u,k:1-u};
}
function pose(t){
  const st=state(t), p=ease(st.k), prim=st.phase==='rest'?.1:st.phase==='push'?.5+.5*p:st.phase==='hold'?1:.4+.35*p;
  if(RIG){
    const u=lerp(C.da,C.a,p), w=keyWeights(u);
    if(muovi) muovi(u,p);
    if(stackLift) stackLift.position.y=.012+.16*p;                     // mai appoggiato: alla partenza il carico è già appena sollevato
    posaOssa(w);
    for(const m of muscles) if(m.mesh.visible) blendKeys(m,w,prim*m.att,u);
    if(skinM) blendKeys(skinM,w,0,u);
  }
  if(resp) resp.aggiorna(fiato(t,[D.rest,D.push,D.hold,D.ret]));
  let key=st.phase; if(key==='push') key=st.u<.45?'push1':'push2';
  const c=C.testi[key];
  $('phase').textContent=c[0]; $('phase').style.background={rest:'var(--rest)',push:'var(--pull)',hold:'var(--hold)',ret:'var(--ret)'}[st.phase];
  $('cueText').textContent=c[1]; $('breath').textContent=c[2]?'Respiro: '+c[2]:'';
  $('mark').style.left='calc('+(t/TT*100)+'% - 1px)';
}
function applyMode(){
  const musc=mode!=='body', st=mode==='deep'?'deep':'sup';
  M.skin.opacity=musc?.24:1; M.skin.depthWrite=!musc; M.skin.needsUpdate=true;
  for(const m of muscles) m.twin.visible=m.mesh.visible=musc && m.strati.includes(st);
  for(const n in parts) if(isBone(n)) parts[n].visible=musc;
  for(const b of $('modes').children) b.setAttribute('aria-pressed',b.dataset.m===mode);
  $('tags').disabled=!musc;                                          // sul corpo intero non ci sono nomi
  if(resp) resp.mostra(musc,st==='deep');
  if(tags) tags.rifai();
}
function setTags(v){showTags=v; $('tags').textContent=v?'Nascondi i nomi':'Mostra i nomi';}

/* ---------- viste ---------- */
let camGoal=null;
function setView(k){
  camGoal=V(...C.viste[k]);
  if(canvas.clientWidth<560) camGoal.sub(controls.target).multiplyScalar(1.25).add(controls.target);
  for(const b of $('views').children) b.setAttribute('aria-pressed',b.dataset.v===k);
}
function resize(){
  const w=canvas.clientWidth, h=canvas.clientHeight, r=renderer.getPixelRatio();
  if(canvas.width!==Math.floor(w*r)||canvas.height!==Math.floor(h*r)){ renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); if(tags) tags.rifai(); }
}

/* ---------- ciclo ---------- */
let rep=1, playing=true, speed=1, last=null;
function frame(now){
  if(last!==null && playing){
    t+=Math.min(.1,(now-last)/1000)*speed;
    if(t>=TT){t-=TT; rep=rep%REPS+1;}
    $('scrub').value=Math.round(t/TT*1000); $('count').textContent='Ripetizione '+rep+' di '+REPS;
  }
  last=now; pose(t);
  if(camGoal){camera.position.lerp(camGoal,.12); if(camera.position.distanceTo(camGoal)<.01) camGoal=null;}
  resize(); controls.update(); fadeGhosts(); renderer.render(scene,camera);
  if(tags) tags.aggiorna(showTags && mode!=='body');
  requestAnimationFrame(frame);
}
function setPlaying(v){playing=v; $('play').textContent=v?'Pausa':'Riprendi';}

export const kit={THREE,V,lerp,clamp,M,machine,bodyIn,mesh,box,rbox,rod,tube,pad,ghost,torre,schienale,sedile,maniglie,macchinaAnca};
export function avvia(conf){
  C=conf; controls.target.set(...C.centro);
  $('modes').onclick=e=>{if(e.target.dataset.m){mode=e.target.dataset.m; applyMode();}};
  $('tags').onclick=()=>setTags(!showTags);
  $('views').onclick=e=>{if(e.target.dataset.v) setView(e.target.dataset.v);};
  controls.addEventListener('start',()=>{camGoal=null; for(const b of $('views').children) b.setAttribute('aria-pressed',false);});
  $('play').onclick=()=>setPlaying(!playing);
  $('slow').onclick=e=>{speed=speed===1?.35:1; e.currentTarget.setAttribute('aria-pressed',speed!==1);};
  $('scrub').oninput=e=>{setPlaying(false); t=e.target.value/1000*TT*.9999;};
  const v0=$('views').querySelector('[aria-pressed="true"]').dataset.v; setView(v0); camera.position.copy(camGoal);
  carica(); applyMode(); requestAnimationFrame(frame);
  window.__cp={resp:()=>resp,THREE,camera,controls,muscles,parts,scene,machine,setView,state,TT,tags:()=>tags,rig:()=>RIG,ghosts,
    setT:v=>{setPlaying(false); t=v*TT*.9999;},setMode:m=>{mode=m; applyMode();},frames:n=>new Promise(r=>{const f=()=>n--?requestAnimationFrame(f):r(); f();})};
}
