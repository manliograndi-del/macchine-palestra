// Il respiro, uguale per tutte le macchine: torace e pancia che si allargano, polmoni che si riempiono, diaframma che scende.
// Pelle, costole e muscoli del busto seguono la stessa formula, punto per punto, cosi' si muovono insieme e non si attraversano.
// La posa di partenza (0) e' la fine dell'espirazione; 1 e' il torace pieno. I modelli non cambiano: lo spostamento lo fa la scheda grafica.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const SPALLA=[.159286,1.016298,-.016501];                           // dove sta la spalla nel modello di respiro.glb: la differenza dice di quanto spostarlo
const ease=u=>{u=Math.max(0,Math.min(1,u)); return u*u*(3-2*u);};

// quanta aria c'e' nei polmoni all'istante t: si riempie nel ritorno e nella partenza, si svuota nello sforzo, resta vuoto nella pausa
export function fiato(t,[parte,sforzo,pausa,ritorno]){
  const dentro=ritorno+parte;
  if(t<parte) return {aria:ease((ritorno+t)/dentro),verso:1};
  t-=parte; if(t<sforzo) return {aria:1-ease(t/sforzo),verso:-1};
  t-=sforzo; if(t<pausa) return {aria:0,verso:0};
  return {aria:ease((t-pausa)/dentro),verso:1};
}

/* gruppo: dove stanno i pezzi del corpo   spalla: la spalla di questo modello (per sapere di quanto e' spostato)
   ampiezza, in metri: petto (in avanti), fianchi (per lato), pancia (in avanti), su (le costole salgono)
   organi: false per la sola figura, senza polmoni (corpi di un altro atlante)
   addome: true per aggiungere retto dell'addome e obliquo esterno, a riposo (addome.glb), dove il modello della pagina non li ha gia'
   polmoni: true per farli vedere gia' all'apertura; il tasto li nasconde o li rimette in ogni caso */
export function creaRespiro({gruppo,spalla,ampiezza={},organi=true,addome=false,polmoni=false,file='respiro.glb',tasto,riquadro}){
  const A={petto:.013,fianchi:.010,pancia:.016,su:.005,...ampiezza}, off=new THREE.Vector3(...spalla).sub(new THREE.Vector3(...SPALLA));
  const U={uAria:{value:0},uOff:{value:off},uAmp:{value:new THREE.Vector4(A.petto,A.fianchi,A.pancia,A.su)}};
  const GLSL=`
uniform float uAria; uniform vec3 uOff; uniform vec4 uAmp; uniform float uGiu;
vec3 respira(vec3 p){
  vec3 q=p-uOff; float x=abs(q.x);
  float petto=smoothstep(.70,.84,q.y)*(1.-smoothstep(.97,1.07,q.y));
  float pancia=smoothstep(.50,.63,q.y)*(1.-smoothstep(.76,.88,q.y));
  float lati=smoothstep(.60,.78,q.y)*(1.-smoothstep(.90,1.01,q.y))*smoothstep(.02,.12,x)*(1.-smoothstep(.168,.20,x));
  float avanti=smoothstep(-.05,.09,q.z)*(1.-smoothstep(.20,.26,q.z))*(1.-smoothstep(.10,.18,x));
  vec3 d=vec3(sign(q.x)*uAmp.y*lati, uAmp.w*petto*max(avanti,lati), (uAmp.x*petto+uAmp.z*pancia)*avanti);
  float cupola=smoothstep(.70,.905,q.y)*(1.-smoothstep(.905,1.09,q.y));   // il diaframma scende e si porta dietro la base dei polmoni
  d.y-=uGiu*cupola;
  return p+uAria*d;
}`;
  function segui(mat,giu=0){                                         // da chiamare su ogni materiale di pelle, ossa e muscoli del busto
    if(mat.userData.respira) return mat; mat.userData.respira=true;
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,U,{uGiu:{value:giu}});
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>'+GLSL).replace('#include <project_vertex>','transformed=respira(transformed);\n#include <project_vertex>');
    };
    mat.customProgramCacheKey=()=>'respiro'; mat.needsUpdate=true; return mat;
  }

  // indicatore accanto alla scritta inspira / espira
  let barra=null, scritta=null;
  if(riquadro){
    const st=document.createElement('style'); st.textContent='.fiato{min-width:118px}.fiato .breath{white-space:nowrap;min-height:1.45em}.fiato .tubo{height:8px;border-radius:99px;background:#dfe7ec;overflow:hidden;margin-top:5px}.fiato .tubo i{display:block;height:100%;width:0;border-radius:99px;background:#3f9fc4}.fiato small{display:block;text-align:right;color:var(--muted);font-size:.78rem;margin-top:3px;white-space:nowrap}@media (max-width:760px){.fiato{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center}.fiato .tubo,.fiato small{margin-top:0}}';
    document.head.appendChild(st);
    const d=document.createElement('div'); d.className='fiato'; riquadro.replaceWith(d); d.appendChild(riquadro);
    const tubo=document.createElement('div'); tubo.className='tubo'; barra=document.createElement('i'); tubo.appendChild(barra); scritta=document.createElement('small'); d.append(tubo,scritta);
  }

  const R={gruppo:new THREE.Group(),voci:[],nomi:{polm:'polmoni',diaf:'diaframma',trac:'trachea e bronchi'},colori:{polm:'#e79a9c',diaf:'#b5483a',trac:'#cfe0e6'},pronto:!organi,segui};
  const ROSA=new THREE.Color(0xf0a5a6), SCURO=new THREE.Color(0xb87377), FERMO=new THREE.Color(0xc98f80), LAVORA=new THREE.Color(0xb8321f);
  let vista=false, voluti=polmoni, sopra=true, pance=[], mP, mD;   // all'apertura: nascosti in affondo e Flexability, in vista nelle sei macchine da seduti
  const applica=()=>{ for(const v of R.voci) for(const m of [v.mesh,v.twin]) if(m) m.visible=vista&&(pance.includes(v)?sopra:voluti); };
  if(organi){
    mP=new THREE.MeshStandardMaterial({color:SCURO,roughness:.6}); mD=new THREE.MeshStandardMaterial({color:FERMO,roughness:.55,side:THREE.DoubleSide});
    const mT=new THREE.MeshStandardMaterial({color:0xcfe0e6,roughness:.6});
    const mA=[0,1].map(()=>new THREE.MeshStandardMaterial({color:0xd9b1a6,roughness:.55,side:THREE.DoubleSide}));   // retto e obliquo: stesso colore dei muscoli a riposo
    for(const m of [mP,mD,mT]) segui(m,.030); for(const m of mA) segui(m);
    R.gruppo.position.copy(off); gruppo.add(R.gruppo);
    // i pezzi stanno gia' nelle coordinate di respiro.glb: per loro lo spostamento e' zero
    for(const m of [mP,mD,mT,...mA]){ const f=m.onBeforeCompile; m.onBeforeCompile=s=>{ f(s); s.uniforms.uOff={value:new THREE.Vector3()}; }; m.customProgramCacheKey=()=>'respiro-organi'; }
    let mancano=addome?2:1; const arrivato=()=>{ if(--mancano) return; R.voci.push(...pance); R.pronto=true; applica(); if(R.quandoPronto) R.quandoPronto(); };
    if(addome) new GLTFLoader().load('addome.glb',g=>{
      const P={}; g.scene.traverse(o=>{ if(o.isMesh) P[o.name]=o; });
      pance=['ra','eo'].map((key,i)=>{ const mesh=P['m_'+key]; mesh.material=mA[i]; mesh.castShadow=false; mesh.frustumCulled=false;
        const twin=new THREE.Mesh(mesh.geometry,mA[i]); twin.scale.x=-1; twin.frustumCulled=false; mesh.parent.add(twin); return {key,mesh,twin}; });   // il destro è lo specchio
      Object.assign(R.nomi,{ra:'retto dell’addome',eo:'obliquo esterno'}); Object.assign(R.colori,{ra:'#e6c9bf',eo:'#e6c9bf'});
      R.gruppo.add(g.scene); arrivato();
    },undefined,arrivato);
    new GLTFLoader().load(file,g=>{
      const P={}; g.scene.traverse(o=>{ if(o.isMesh) P[o.name]=o; });
      for(const n in P){ const o=P[n]; o.material=n==='diaframma'?mD:n==='trachea'?mT:mP; o.castShadow=false; o.frustumCulled=false; }
      R.voci=[{key:'polm',mesh:P.polmoneL,twin:P.polmoneR},{key:'diaf',mesh:P.diaframma},{key:'trac',mesh:P.trachea}];
      R.gruppo.add(g.scene); arrivato();
    },undefined,()=>{ if(tasto) tasto.hidden=true; arrivato(); });   // senza polmoni la pagina funziona lo stesso
  }
  R.mostra=(v,profondi=false)=>{ vista=v; sopra=!profondi; applica(); if(tasto) tasto.disabled=!v; };     // nelle viste coi muscoli si', sul corpo intero no; gli addominali solo coi muscoli in superficie
  R.vuoi=v=>{ voluti=v; applica(); if(tasto) tasto.textContent=v?'Nascondi i polmoni':'Mostra i polmoni'; if(R.cambiato) R.cambiato(); };
  R.aggiorna=({aria,verso})=>{
    U.uAria.value=aria;
    if(organi){ mP.color.copy(SCURO).lerp(ROSA,aria); mD.color.copy(FERMO).lerp(LAVORA,verso>0?.35+.65*Math.sin(Math.PI*Math.min(1,.15+aria*.7)):.0+.25*aria); }
    if(barra){ barra.style.width=(aria*100).toFixed(1)+'%'; scritta.textContent=verso>0?'i polmoni si riempiono':verso<0?'l’aria esce':'l’aria è uscita'; }
  };
  R.valore=()=>U.uAria.value;
  if(tasto){ tasto.onclick=()=>R.vuoi(!voluti); if(voluti) tasto.textContent='Nascondi i polmoni'; }
  return R;
}
