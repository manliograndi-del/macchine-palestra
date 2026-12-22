// Flexability Anterior e Posterior: scena, macchina, corpo che entra nell'allungamento, lo tiene, ne esce e poi cambia gamba.
// Il corpo e' modellato in Blender (build_flex.py): la gamba sinistra in due ruoli, quattro pose ciascuno, da "sistemato" (u = 0)
// ad "allungamento pieno" (u = 1); la destra e' lo specchio dell'altro ruolo. Per cambiare gamba la pagina specchia tutto il corpo.
// Qui i muscoli non si gonfiano: si allungano e si assottigliano (lo fa gia' il modello), e il colore dice quanto sono tirati.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {creaEtichette} from './etichette.js';
import {creaRespiro} from './respiro.js';

const $=id=>document.getElementById(id), V=(x,y,z)=>new THREE.Vector3(x,y,z);
const lerp=(a,b,t)=>a+(b-a)*t, clamp=u=>Math.max(0,Math.min(1,u)), ease=u=>{u=clamp(u); return u*u*(3-2*u);};

/* ---------- scena ---------- */
const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(30,1,.1,30), controls=new OrbitControls(camera,canvas);
controls.enableDamping=true; controls.minDistance=.9; controls.maxDistance=8; controls.maxPolarAngle=Math.PI*.7;
scene.add(new THREE.HemisphereLight(0xffffff,0xb9b2a0,1.6));
const sun=new THREE.DirectionalLight(0xffffff,2.1); sun.position.set(1.8,4.2,2.2); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-2.2,right:2.2,top:2.6,bottom:-1.6,near:.5,far:9}); scene.add(sun);
const fill=new THREE.DirectionalLight(0xffffff,.8); fill.position.set(-2,.6,-2.5); scene.add(fill);
const ombra=new THREE.Mesh(new THREE.CircleGeometry(2.6,64),new THREE.ShadowMaterial({opacity:.18})); ombra.rotation.x=-Math.PI/2; ombra.position.y=.001; ombra.receiveShadow=true; scene.add(ombra);
const anello=new THREE.Mesh(new THREE.RingGeometry(1.75,1.76,96),new THREE.MeshBasicMaterial({color:0xbdb6a6,side:THREE.DoubleSide})); anello.rotation.x=-Math.PI/2; anello.position.y=.002; scene.add(anello);

/* ---------- materiali ---------- */
function pelleEStoffa(){                                             // la pelle porta scritto punto per punto quanto e' dentro o fuori dai pantaloncini
  const n=256, d=new Uint8Array(n*4), a=[0xc9,0xd0,0xd8], b=[0x4a,0x5f,0x7d];
  for(let i=0;i<n;i++) d.set([...(i<n/2?a:b),255],i*4);
  const t=new THREE.DataTexture(d,n,1); t.colorSpace=THREE.SRGBColorSpace; t.magFilter=t.minFilter=THREE.LinearFilter; t.needsUpdate=true; return t;
}
const M={
  skin:new THREE.MeshStandardMaterial({color:0xffffff,map:pelleEStoffa(),roughness:.75,transparent:true}),
  bone:new THREE.MeshStandardMaterial({color:0xf0ead8,roughness:.8,side:THREE.DoubleSide}),
  frame:new THREE.MeshStandardMaterial({color:0xe6e4df,metalness:.25,roughness:.45}),
  alu:new THREE.MeshStandardMaterial({color:0xcfd2d6,metalness:.2,roughness:.4}),
  dark:new THREE.MeshStandardMaterial({color:0x3a3f47,metalness:.3,roughness:.6}),
  nero:new THREE.MeshStandardMaterial({color:0x24272c,metalness:.2,roughness:.7}),
  pad:new THREE.MeshStandardMaterial({color:0x2b3444,roughness:.8}),
  yellow:new THREE.MeshStandardMaterial({color:0xf2c200,roughness:.5})
};
const UP=V(0,1,0);
const machine=new THREE.Group(); scene.add(machine);
function mesh(geo,mat,parent=machine,shadow=true){ const m=new THREE.Mesh(geo,mat); m.castShadow=shadow; m.receiveShadow=true; parent.add(m); return m; }
function rbox(w,h,d,r,mat,parent){                                   // scatola con gli spigoli arrotondati, centrata
  const s=new THREE.Shape(), x=w/2-r, y=h/2-r;
  s.moveTo(-x,-h/2); s.lineTo(x,-h/2); s.quadraticCurveTo(w/2,-h/2,w/2,-y); s.lineTo(w/2,y); s.quadraticCurveTo(w/2,h/2,x,h/2);
  s.lineTo(-x,h/2); s.quadraticCurveTo(-w/2,h/2,-w/2,y); s.lineTo(-w/2,-y); s.quadraticCurveTo(-w/2,-h/2,-x,-h/2);
  const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.001,d-.024),bevelEnabled:true,bevelSize:.012,bevelThickness:.012,bevelSegments:4});
  g.translate(0,0,-(d-.024)/2); return mesh(g,mat,parent);
}
function rod(a,b,r,mat,parent){ const d=b.clone().sub(a), m=mesh(new THREE.CylinderGeometry(r,r,d.length(),20),mat,parent); m.position.copy(a).addScaledVector(d,.5); m.quaternion.setFromUnitVectors(UP,d.normalize()); return m; }
function tube(pts,r,mat,parent){ return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),64,r,16,false),mat,parent); }
// cuscino visto di lato: contorno [z, y], tirato in larghezza w lungo x
function profilo(pts,w,mat,parent){
  const s=new THREE.Shape(); pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1])); s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w-.03,bevelEnabled:true,bevelSize:.012,bevelThickness:.015,bevelSegments:4});
  g.translate(0,0,-(w-.03)/2); g.rotateY(-Math.PI/2); return mesh(g,mat,parent);
}
// i cuscini che coprono i muscoli diventano trasparenti nelle viste coi muscoli
const ghosts=[]; let velo=1;
function ghost(m){ m.material=m.material.clone(); ghosts.push(m); return m; }
function fadeGhosts(){
  const goal=mode!=='body'?.35:1; velo=Math.abs(goal-velo)<.01?goal:lerp(velo,goal,.15);
  for(const m of ghosts){ const g=m.material, tr=velo<1; if(g.transparent!==tr){ g.transparent=tr; g.needsUpdate=true; } g.opacity=velo; g.depthWrite=!tr; m.castShadow=!tr; }
}

/* ---------- le due macchine: si disegnano coi numeri scritti da Blender, che ha messo il corpo al suo posto ---------- */
// x: verso la sinistra della persona, y: in alto, z: davanti a lei. Il pavimento e' a y = 0.
function anterior(R,tocca){
  const mc=R.macchina, zf=mc.zf, [mx,my,mz]=mc.mano, K0=mc.ginocchio[0], inc=mc.incl;
  const n=[Math.cos(inc),Math.sin(inc)], dir=[Math.sin(inc),-Math.cos(inc)];                    // [y,z]: perpendicolare al cuscino, lungo il cuscino
  // dove la pelle tocca: la pianta del piede davanti fa l'altezza della pedana, lo stinco dietro la superficie del cuscino
  const P=tocca((x,y,z)=>x>.03&&z>zf-.2&&y<.2,(x,y,z)=>y), cm=V(-K0[0],K0[1],K0[2]), N3=V(0,n[0],n[1]), D3=V(0,dir[0],dir[1]), _p=V();
  const off=-tocca((x,y,z)=>{ _p.set(x,y,z).sub(cm); const a=_p.dot(D3); return x<-.03&&Math.abs(x-cm.x)<.07&&a>.03&&a<.33; },(x,y,z)=>_p.set(x,y,z).sub(cm).dot(N3));
  // pedana per il piede davanti, con le righe antiscivolo
  const z0=zf-.17, z1=zf+.36;
  rbox(.54,P-.012,z1-z0,.02,M.frame).position.set(0,(P-.012)/2,(z0+z1)/2);
  rbox(.48,.014,z1-z0-.05,.006,M.nero).position.set(0,P-.007,(z0+z1)/2);
  for(let z=z0+.06;z<z1-.08;z+=.035){ const r=mesh(new THREE.BoxGeometry(.40,.003,.010),M.dark); r.position.set(0,P+.0015,z); }
  // montante davanti e manubrio a U con le impugnature quasi verticali (la cima un po' piu' avanti), leva gialla del freno, indicatore
  const sl=.25, zg=y=>mz+sl*(y-my), yb=my-.12, yt=my+.10, zb=zg(yb)+.10;
  rod(V(0,P,z1-.05),V(0,yb,zb),.03,M.frame); rbox(.16,.04,.12,.015,M.frame).position.set(0,P+.02,z1-.05);
  tube([V(mx,yt,zg(yt)),V(mx,yb+.05,zg(yb+.05)),V(mx*.92,yb+.005,zg(yb)+.03),V(mx*.55,yb,zb-.01),V(0,yb,zb),V(-mx*.55,yb,zb-.01),V(-mx*.92,yb+.005,zg(yb)+.03),V(-mx,yb+.05,zg(yb+.05)),V(-mx,yt,zg(yt))],.017,M.frame);
  for(const s of [1,-1]){ rod(V(s*mx,my-.075,zg(my-.075)),V(s*mx,my+.075,zg(my+.075)),.020,M.dark); const t=mesh(new THREE.SphereGeometry(.019,16,10),M.frame); t.position.set(s*mx,yt,zg(yt)); }
  rod(V(-mx-.01,my+.09,zg(my+.09)+.01),V(-mx-.06,my+.02,zg(my+.02)+.03),.009,M.yellow);    // leva del freno, alla destra
  const pan=rbox(.19,.13,.035,.012,M.nero); pan.position.set(0,yb+.12,zb+.03); pan.rotation.x=-.45;
  rod(V(0,yb,zb),V(0,yb+.07,zb+.02),.018,M.frame);
  const nastro=mesh(new THREE.BoxGeometry(.12,.014,.004),M.yellow,machine,false); nastro.position.set(0,yb+.15,zb+.04); nastro.rotation.x=-.45;
  // rotaia a terra dietro la pedana, piede di appoggio in fondo
  const zr0=z0-.02, zr1=-1.28;
  rbox(.17,.11,zr0-zr1,.02,M.alu).position.set(0,.075,(zr0+zr1)/2);
  rbox(.19,.02,zr0-zr1,.008,M.dark).position.set(0,.13,(zr0+zr1)/2);
  tube([V(0,.07,zr1+.04),V(0,.07,zr1-.06),V(0,.02,zr1-.10)],.045,M.nero);
  rbox(.36,.03,.08,.012,M.nero).position.set(0,.015,zr1-.10);
  rbox(.36,.03,.08,.012,M.nero).position.set(0,.015,z0+.02);
  // carrello col cuscino del ginocchio, inclinato di 20 gradi: scorre sulla rotaia
  const car=new THREE.Group(); machine.add(car);
  const s0=[K0[1]-n[0]*off,K0[2]-n[1]*off];                                                                      // superficie del cuscino sotto il ginocchio
  const at=(a,h)=>[s0[1]+dir[1]*a-n[1]*h, s0[0]+dir[0]*a-n[0]*h];                                                 // [z,y] a distanza a lungo il cuscino, h sotto
  const L0=-.09, L1=.36, sp=.085;
  ghost(profilo([at(L0+.02,0),at(L0,.02),at(L0,sp-.02),at(L0+.03,sp),at(L1-.03,sp),at(L1,sp-.02),at(L1,.02),at(L1-.02,0)],.30,M.pad,car));
  const [zp,yp]=at(.08,sp), [zq,yq]=at(.36,sp);
  rbox(.2,.035,.5,.012,M.frame,car).position.set(0,.165,(zp+zq)/2);
  rod(V(0,.17,zp),V(0,yp,zp),.028,M.frame,car); rod(V(0,.17,zq),V(0,yq,zq),.022,M.frame,car);
  rod(V(-.06,.17,zq+.02),V(-.06,yq-.01,zq+.03),.012,M.frame,car);
  rod(V(.11,.17,zq-.03),V(.135,.215,zq-.06),.01,M.yellow,car);        // leva gialla dell'inclinazione
  for(const z of [zp,zq]) for(const s of [1,-1]){ const r=mesh(new THREE.CylinderGeometry(.03,.03,.03,20),M.nero,car); r.rotation.z=Math.PI/2; r.position.set(s*.1,.12,z); }
  return (w)=>{ let d=0; w.forEach((a,j)=>{ d+=a*mc.carrello[j]; }); car.position.z=-d; };
}
// trave dritta da a a b (sezione w x h), "su" e' la direzione del lato h
function trave(a,b,w,h,mat,parent=machine,su=V(0,1,0)){
  const d=b.clone().sub(a), L=d.length(), m=rbox(w,h,L,Math.min(w,h)*.18,mat,parent), z=d.clone().normalize(), x=su.clone().cross(z).normalize(), y=z.clone().cross(x);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)); m.position.copy(a).addScaledVector(d,.5); return m;
}
function posterior(R,tocca){
  const mc=R.macchina, hp=R.hp, an=mc.anca, [mx,my,mz]=mc.mano, f0=mc.phi[0];
  // sul carrello (coordinate del corpo, si muove con lui): schienale, poggiatesta, manubrio ad arco, leva della gamba
  const carro=new THREE.Group(); carro.position.set(-hp[0],-hp[1],-hp[2]); inclina.add(carro);
  const zs=tocca((x,y,z)=>Math.abs(x)<.14&&y>hp[1]-.15&&y<hp[1]+.55,(x,y,z)=>z,true);           // schiena e glutei sullo schienale
  const zt=tocca((x,y,z)=>Math.abs(x)<.06&&y>hp[1]+.66&&y<hp[1]+.82,(x,y,z)=>z,true);           // nuca sul poggiatesta
  const ys0=hp[1]-.24, ys1=hp[1]+.60, sp=.075;
  ghost(rbox(.42,ys1-ys0,sp,.03,M.pad,carro)).position.set(0,(ys0+ys1)/2,zs-sp/2);
  ghost(rbox(.26,.20,sp,.03,M.pad,carro)).position.set(0,hp[1]+.74,zt-sp/2);
  rbox(.16,.12,.05,.01,M.frame,carro).position.set(0,hp[1]+.66,zs-.05);
  rbox(.12,ys1-ys0+.10,.06,.015,M.frame,carro).position.set(0,(ys0+ys1)/2,zs-sp-.04);
  rbox(.05,.06,.30,.012,M.frame,carro).position.set(0,hp[1]+.72,zs-.07+.0);
  for(const y of [ys0+.06,ys1-.04]) for(const s of [1,-1]){ const r=mesh(new THREE.CylinderGeometry(.035,.035,.03,20),M.nero,carro); r.rotation.z=Math.PI/2; r.position.set(s*.075,y,zs-sp-.11); }
  // manubrio ad arco: due montanti ai lati dello schienale, l'arco sopra il petto, impugnature dritte lungo il busto
  const bz=(s,t)=>V(s*mx,my+t,mz+.3*t), lato=s=>[V(s*.205,my-.19,zs-.03),V(s*(mx+.01),my-.17,mz-.16),bz(s,-.11),bz(s,.09)];
  tube([...lato(1),V(mx*.8,my+.17,mz+.10),V(0,my+.19,mz+.12),V(-mx*.8,my+.17,mz+.10),...lato(-1).reverse()],.017,M.frame,carro);
  for(const s of [1,-1]) rod(bz(s,-.075),bz(s,.075),.021,M.dark,carro);
  rod(V(-.03,my+.19,mz+.13),V(-.03,my+.13,mz+.20),.009,M.yellow,carro);                   // leva gialla del freno
  const pan=rbox(.17,.10,.03,.01,M.nero,carro); pan.position.set(0,my+.25,mz+.14); pan.rotation.x=.5;
  // leva della gamba: gira intorno all'asse dell'anca; disegnata con la gamba ferma in giu' (dietro della gamba verso -z)
  const leva=new THREE.Group(); leva.position.set(0,an[1],an[2]); carro.add(leva);
  const _p=V(), su=(x,y,z)=>_p.set(x,y-an[1],z-an[2]).applyAxisAngle(V(1,0,0),f0);           // dalla gamba alzata alla gamba in giu'
  const zc=tocca((x,y,z)=>{ su(x,y,z); return x>.02&&x<.15&&_p.y<-.42&&_p.y>-.66; },()=>_p.z,true);       // dietro del polpaccio
  const ta=Math.tan(-mc.piede_su), ya=mc.caviglia[1]-an[1], za=mc.caviglia[2]-an[2];
  const yp=tocca((x,y,z)=>{ su(x,y,z); return x>.01&&x<.16&&_p.y<ya-.02; },()=>_p.y-ta*(_p.z-za),true);  // pianta del piede
  const xl=an[0]+.17, ap=-.55;
  const tamb=mesh(new THREE.CylinderGeometry(.065,.065,.07,28),M.dark,leva); tamb.rotation.z=Math.PI/2; tamb.position.set(xl+.01,0,0);
  rbox(.03,.08,.06,.01,M.frame,carro).position.set(xl+.01,an[1]-.06,an[2]-.06);
  trave(V(xl,0,-.02),V(xl,ap,zc-.06),.04,.05,M.frame,leva,V(0,0,1));
  ghost(rbox(.17,.28,.06,.025,M.pad,leva)).position.set(an[0],ap,zc-.03);
  trave(V(xl,ap,zc-.06),V(an[0]+.10,ap,zc-.06),.035,.035,M.frame,leva,V(0,0,1));
  trave(V(xl,ap,zc-.06),V(xl,yp-.03,za-.06),.035,.04,M.frame,leva,V(0,0,1));
  const pl=rbox(.17,.025,.24,.01,M.dark,leva); pl.position.set(an[0]+.01,yp-.0125+ta*.06,za+.06); pl.rotation.x=Math.atan(ta);
  trave(V(xl,yp-.03,za-.06),V(an[0]+.08,yp-.03,za-.03),.03,.03,M.frame,leva,V(0,0,1));
  // a terra: rotaia inclinata sotto il carrello, base, pedana per il piede che resta a terra
  const W0=new THREE.Matrix4().makeTranslation(...R.root[0]).multiply(new THREE.Matrix4().makeRotationX(-R.tilt)).multiply(new THREE.Matrix4().makeTranslation(-hp[0],-hp[1],-hp[2]));
  const mondo=(x,y,z)=>V(x,y,z).applyMatrix4(W0), zr=zs-sp-.19;
  const A=mondo(0,hp[1]-.42,zr), B=mondo(0,hp[1]+1.02,zr), dirR=B.clone().sub(A).normalize(), suR=V(0,1,0).sub(dirR.clone().multiplyScalar(dirR.y)).normalize();
  trave(A,B,.13,.08,M.alu,machine,suR);
  trave(A.clone().addScaledVector(suR,.045),B.clone().addScaledVector(suR,.045),.15,.012,M.dark,machine,suR);
  const piedeA=V(0,0,A.z+.02), piedeB=V(0,0,B.z+.05);
  trave(piedeA,piedeB,.12,.05,M.frame,machine).position.y=.025;
  rod(V(0,.05,B.z+.05),B.clone().addScaledVector(suR,-.04),.04,M.frame);
  rod(V(0,.05,A.z+.08),A.clone().addScaledVector(suR,-.04).addScaledVector(dirR,.1),.035,M.frame);
  rbox(.56,.03,.10,.012,M.nero).position.set(0,.015,piedeB.z); rbox(.50,.03,.10,.012,M.nero).position.set(0,.015,piedeA.z);
  const yP=Math.max(.008,tocca((x,y,z)=>x<-.05&&z>.25&&y<.15,(x,y,z)=>y));                      // pianta del piede a terra
  for(const s of [1,-1]){ const ped=rbox(.16,yP,.32,.01,M.dark); ped.position.set(s*mc.piede[0],yP/2,mc.piede[2]+.04); }
  return (w)=>{ let f=0; w.forEach((a,j)=>{ f+=a*mc.phi[j]; }); leva.rotation.x=-f; };
}
const MACCHINE={anterior,posterior};

/* ---------- corpo ---------- */
// specchio: per cambiare gamba; corpo: dove sta il bacino; inclina e dentro: il busto come lo ha messo Blender
const specchio=new THREE.Group(), corpo=new THREE.Group(), inclina=new THREE.Group(), dentro=new THREE.Group();
scene.add(specchio); specchio.add(corpo); corpo.add(inclina); inclina.add(dentro);
let mode='musc', showTags=true, t=0, RIG=null, C=null, tags=null, resp=null, muovi=null;
const parts={}, muscles=[]; let pelle=null;
const PALE=new THREE.Color(0xd9b1a6), OSSA={thigh:'femore_',pat:'rotula_',shin:'tibia_',foot:'piede_',dita:'dita_',upper:'omero_',fore:'ulna_',rad:'radio_',hand:'mano_'};
const isBone=n=>/^(ossa|femore|rotula|tibia|piede|dita|omero|ulna|radio|mano)/.test(n);

function carica(){
  fetch(C.modello+'-rig.json').then(r=>r.json()).then(rig=>{
    RIG=rig; inclina.rotation.x=-rig.tilt; dentro.position.set(-rig.hp[0],-rig.hp[1],-rig.hp[2]);
    resp=creaRespiro({gruppo:dentro,spalla:rig.S,ampiezza:C.respiro,tasto:$('aria'),riquadro:$('breath')}); resp.segui(M.skin); resp.segui(M.bone); resp.cambiato=()=>tags&&tags.rifai();
    new GLTFLoader().load(C.modello+'.glb',g=>{
      const list=[]; g.scene.traverse(o=>{if(o.isMesh) list.push(o);});
      for(const o of list){
        const nome=o.name, geo=o.geometry; parts[nome]=o; o.castShadow=true; o.frustumCulled=false;
        if(/^[mf]_/.test(nome)||nome==='pelle'){
          const key=nome==='pelle'?nome:nome.split('_')[1], dict=o.morphTargetDictionary||{}, MP=geo.morphAttributes.position||[];
          const keys=nome[0]==='f'?[]:rig.keys.slice(1).map((k,i)=>{ const j=dict['k'+String(i+1).padStart(2,'0')]; return j===undefined?null:Float32Array.from(MP[j].array); });
          geo.morphAttributes={}; o.updateMorphTargets(); if(!geo.attributes.normal) geo.computeVertexNormals();
          const base={key,keys,rest:Float32Array.from(geo.attributes.position.array)};
          if(key==='pelle'){ o.material=M.skin; o.renderOrder=2; pelle={...base,mesh:o,geo}; continue; }
          const d=C.muscoli[key]; if(!d){ o.visible=false; continue; }
          // ogni lato ha la sua forma e il suo colore: le due gambe non fanno la stessa cosa
          const geo2=geo.clone(), nuovo=()=>{ const m=new THREE.MeshStandardMaterial({color:0xd9b1a6,roughness:.55,emissive:0x000000,emissiveIntensity:0}); resp.segui(m); return m; };
          o.material=nuovo(); o.castShadow=false;
          const twin=new THREE.Mesh(geo2,nuovo()); twin.scale.x=-1; twin.frustumCulled=false; o.parent.add(twin);
          muscles.push({key,mesh:o,twin,strati:d.strati,lati:[{...base,mesh:o,geo,ruolo:0},{...base,mesh:twin,geo:geo2,ruolo:1}],d});
        } else { if(!geo.attributes.normal) geo.computeVertexNormals(); o.material=M.bone; o.matrixAutoUpdate=false; }
      }
      dentro.add(g.scene);
      // la macchina si disegna adesso: misura dove la pelle (posa di partenza) tocca pedana e cuscini
      corpo.position.set(...rig.root[0]); specchio.scale.x=1; scene.updateMatrixWorld(true);
      const pp=pelle.geo.attributes.position, mw=pelle.mesh.matrixWorld, _v=V();
      const tocca=(dove,quanto,corpo)=>{ let m=1e9; for(let i=0;i<pp.count;i++){ _v.fromBufferAttribute(pp,i); if(!corpo) _v.applyMatrix4(mw); if(dove(_v.x,_v.y,_v.z)) m=Math.min(m,quanto(_v.x,_v.y,_v.z)); } return m; };
      muovi=MACCHINE[rig.macchina.tipo](rig,tocca);
      const nomi={}, colori={}; for(const k in C.muscoli){ const m=C.muscoli[k]; nomi[k]=m.nome; colori[k]='#'+(m.colore||0xe6c9bf).toString(16).padStart(6,'0'); }
      const etichetta=()=>{ const propri=new Set([pelle.mesh,...[...muscles,...resp.voci].flatMap(m=>[m.mesh,m.twin])]);
        tags=creaEtichette({renderer,camera,canvas,strato:$('tagLayer'),barra:document.querySelector('.bar.top'),nascosti:$('nasc'),muscoli:[...muscles,...resp.voci],nomi:{...nomi,...resp.nomi},colori:{...colori,...resp.colori},riga:w=>w<560?19:23,
          ostacoli:()=>{ const r=[]; for(const p of [specchio,machine]) p.traverse(o=>{ if(o.isMesh&&!propri.has(o)&&!ghosts.includes(o)) r.push(o); }); return r; }}); };
      if(resp.pronto) etichetta(); else resp.quandoPronto=etichetta;
      applyMode();
    });
  });
}

/* ---------- pose ---------- */
// pesi delle quattro pose di un ruolo all'avanzamento u: curva morbida (Catmull-Rom) che passa per tutte
function pesiPose(u,ruolo){
  const n=RIG.mezze.length, K=RIG.keys.length, w=new Array(K).fill(0), x=clamp(u)*(n-1), i=Math.min(n-2,Math.floor(x)), s=x-i;
  const c=[(-s+2*s*s-s*s*s)/2,(2-5*s*s+3*s*s*s)/2,(s+4*s*s-3*s*s*s)/2,(-s*s+s*s*s)/2];
  for(let j=0;j<4;j++){ const k=Math.max(0,Math.min(n-1,i-1+j)); w[ruolo*n+k]+=c[j]; }
  return w;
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
function forma(m,w,firma){
  if(m.firma===firma) return; m.firma=firma;
  if(!m.keys.length) return;
  const pos=m.geo.attributes.position.array, n=pos.length; pos.set(m.rest);
  for(let k=0;k<m.keys.length;k++){ const a=w[k+1], d=m.keys[k]; if(d&&a!==0) for(let i=0;i<n;i++) pos[i]+=a*d[i]; }
  m.geo.attributes.position.needsUpdate=true; fastNormals(m.geo);
}
function tinta(mat,colore,liv){ mat.emissive.setHex(colore||0); mat.color.copy(PALE).lerp(mat.emissive,clamp(liv)*.78); mat.emissiveIntensity=clamp(liv)*.45; }
const _q=new THREE.Quaternion(), _t=V(), _m=new THREE.Matrix4(), _1=V(1,1,1), FX=new THREE.Matrix4().makeScale(-1,1,1), _L=new THREE.Matrix4();
function posaOssa(w,lato){
  for(const g in OSSA){
    const B=RIG.bones[g], q=[0,0,0,0], p=[0,0,0], o=parts[OSSA[g]+lato]; if(!o||!B) continue;
    let q0=null; B.k.forEach((r,j)=>{ if(w[j]===0) return; q0=q0||r; const s=r[0]*q0[0]+r[1]*q0[1]+r[2]*q0[2]+r[3]*q0[3]<0?-1:1; for(let i=0;i<4;i++) q[i]+=s*w[j]*r[i]; for(let i=0;i<3;i++) p[i]+=w[j]*r[4+i]; });
    _L.compose(_t.set(...p),_q.set(...q).normalize(),_1).multiply(_m.makeTranslation(-B.c[0],-B.c[1],-B.c[2]));
    if(lato==='L') o.matrix.copy(_L); else o.matrix.copy(FX).multiply(_L).multiply(FX);
  }
}

/* ---------- tempo: per ogni gamba ti sistemi, entri, tieni, esci, cambi ---------- */
let F=null, TT=0;
function fasi(){                                                     // durate in secondi, dalla pagina
  const d=C.durate; F=[]; let a=0;
  for(const lato of [0,1]) for(const k of ['sist','entra','tieni','esci','cambia']){ F.push({k,lato,a,b:a+d[k]}); a+=d[k]; }
  TT=a;
}
function stato(t){
  const f=F.find(f=>t<f.b)||F[F.length-1], x=clamp((t-f.a)/(f.b-f.a));
  const u=f.k==='entra'?ease(x):f.k==='tieni'?1:f.k==='esci'?1-ease(x):0;
  return {...f,x,u,resta:f.b-t};
}
// il respiro: si espira entrando, poi respiri lenti mentre si tiene, si inspira uscendo
function aria(s){
  const d=C.durate, giro=C.giroRespiro||6;
  if(s.k==='sist') return {aria:ease(s.x),verso:1};
  if(s.k==='entra') return {aria:1-ease(s.x),verso:-1};
  if(s.k==='tieni'){ const q=(s.x*d.tieni/giro)%1; return q<.5?{aria:ease(q*2),verso:1}:{aria:1-ease(q*2-1),verso:-1}; }
  if(s.k==='esci') return {aria:ease(s.x),verso:1};
  return {aria:1-ease(s.x),verso:-1};
}
function pose(t){
  const s=stato(t);
  // cambio di gamba: il corpo si specchia, passando per lo spessore zero
  let sx=s.lato?-1:1; if(s.k==='cambia'){ const k=ease((s.x-.35)/.4); sx=lerp(s.lato?-1:1,s.lato?1:-1,k); if(Math.abs(sx)<.02) sx=.02*Math.sign(sx||1); }
  specchio.scale.x=sx;
  if(RIG){
    const w0=pesiPose(s.u,0), w1=pesiPose(s.u,1), b=[0,0,0];
    w0.forEach((a,j)=>{ if(a) for(let i=0;i<3;i++) b[i]+=a*RIG.root[j][i]; });
    corpo.position.set(...b);
    posaOssa(w0,'L'); posaOssa(w1,'R');
    const firma=s.u.toFixed(4);
    for(const m of muscles){
      const vis=m.mesh.visible;
      for(const l of m.lati){
        const r=m.d.ruoli[l.ruolo]; if(vis) forma(l,l.ruolo?w1:w0,firma);
        const liv=r?(r[2]??0)+(r[1]-(r[2]??0))*s.u:0; tinta(l.mesh.material,r?r[0]:0,liv);
      }
    }
    if(pelle) forma(pelle,w0,firma);
    if(muovi) muovi(w0,s);
  }
  if(resp) resp.aggiorna(aria(s));
  const T=C.testi[s.k], gamba=C.gambe[s.lato];
  $('phase').textContent=T[0]; $('phase').style.background={sist:'var(--rest)',entra:'var(--pull)',tieni:'var(--hold)',esci:'var(--ret)',cambia:'var(--rest)'}[s.k];
  $('cueText').textContent=T[1].replace('{gamba}',gamba).replace('{altra}',C.gambe[1-s.lato]); $('breath').textContent='Respiro: '+T[2];
  $('count').textContent=s.k==='tieni'?'Tieni ancora '+Math.max(1,Math.ceil(s.resta*C.durate.vero/C.durate.tieni))+' s':'Allunghi la gamba '+gamba;
  $('mark').style.left='calc('+(t/TT*100)+'% - 1px)';
}
function applyMode(){
  const musc=mode!=='body', st=mode==='deep'?'deep':'sup';
  M.skin.opacity=musc?.24:1; M.skin.depthWrite=!musc; M.skin.needsUpdate=true;
  for(const m of muscles) m.twin.visible=m.mesh.visible=musc&&m.strati.includes(st);
  for(const n in parts) if(isBone(n)) parts[n].visible=musc;
  for(const m of muscles) for(const l of m.lati) l.firma=null;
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
let giro=1, playing=true, speed=1, last=null;
function frame(now){
  if(last!==null&&playing){
    t+=Math.min(.1,(now-last)/1000)*speed; if(t>=TT){ t-=TT; giro=giro%2+1; }
    $('scrub').value=Math.round(t/TT*1000);
  }
  last=now; pose(t);
  if(camGoal){ camera.position.lerp(camGoal,.12); if(camera.position.distanceTo(camGoal)<.01) camGoal=null; }
  resize(); controls.update(); fadeGhosts(); renderer.render(scene,camera);
  if(tags) tags.aggiorna(showTags&&mode!=='body');
  requestAnimationFrame(frame);
}
function setPlaying(v){ playing=v; $('play').textContent=v?'Pausa':'Riprendi'; }

export function avvia(conf){
  C=conf; fasi(); controls.target.set(...C.centro);
  // la striscia del tempo: le fasi delle due gambe
  const nomiFasi={sist:'',entra:'entra',tieni:'tieni',esci:'esci',cambia:''}, colFasi={sist:'var(--rest)',entra:'var(--pull)',tieni:'var(--hold)',esci:'var(--ret)',cambia:'var(--rest)'};
  $('tempo').insertAdjacentHTML('afterbegin',F.map(f=>`<div style="flex:${(f.b-f.a).toFixed(2)};background:${colFasi[f.k]}">${f.k==='tieni'?C.gambe[f.lato]+': tieni':nomiFasi[f.k]}</div>`).join(''));
  $('modes').onclick=e=>{ if(e.target.dataset.m){ mode=e.target.dataset.m; applyMode(); } };
  $('tags').onclick=()=>setTags(!showTags);
  $('views').onclick=e=>{ if(e.target.dataset.v) setView(e.target.dataset.v); };
  controls.addEventListener('start',()=>{ camGoal=null; for(const b of $('views').children) b.setAttribute('aria-pressed',false); });
  $('play').onclick=()=>setPlaying(!playing);
  $('slow').onclick=e=>{ speed=speed===1?.35:1; e.currentTarget.setAttribute('aria-pressed',speed!==1); };
  $('scrub').oninput=e=>{ setPlaying(false); t=e.target.value/1000*TT*.9999; };
  setView($('views').querySelector('[aria-pressed="true"]').dataset.v); camera.position.copy(camGoal);
  carica(); applyMode(); requestAnimationFrame(frame);
  window.__cp={resp:()=>resp,THREE,renderer,camera,controls,muscles,parts,scene,corpo,specchio,dentro,machine,setView,TT:()=>TT,tags:()=>tags,rig:()=>RIG,pelle:()=>pelle,pose,stato,F:()=>F,
    setT:v=>{ setPlaying(false); t=v*TT*.9999; },setMode:m=>{ mode=m; applyMode(); },frames:n=>new Promise(r=>{ const f=()=>n--?requestAnimationFrame(f):r(); f(); })};
}
