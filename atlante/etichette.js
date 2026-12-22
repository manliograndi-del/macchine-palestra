// Nomi dei muscoli sopra il modello 3D: ogni muscolo disegnato ha il suo, ai lati della figura, con una lineetta che lo indica.
// Per sapere dove sta davvero ogni muscolo visto da qui, ogni tanto si disegna di nascosto un'immagine piccola in cui ogni muscolo
// ha un colore suo (ossa e macchina in nero): i punti di quel colore dicono se si vede e dove.
import * as THREE from 'three';

const LARGA=340, ALTA=192, ENTRA=9, ESCE=4;                                // punti che bastano per far comparire un nome, e sotto i quali sparisce

/* muscoli: [{key, mesh, twin}] (twin: la copia specchiata, se c'e')   nomi: {key: 'nome'}   colori: {key: '#...'} (pallino accanto al nome)   ostacoli: () => mesh che possono coprire
   strato: il div sopra la tela   barra: i pulsanti in alto, da non coprire   nascosti: il div che elenca chi da qui non si vede */
export function creaEtichette({renderer,camera,canvas,strato,barra,nascosti,muscoli,nomi,colori={},ostacoli,riga=()=>23}){
  let LW=LARGA, H=23;                                                         // altezza di una riga di nomi; riga(larghezza) la cambia, per chi ha molti nomi sul telefono
  const scena=new THREE.Scene(); scena.matrixWorldAutoUpdate=false;
  const rt=new THREE.WebGLRenderTarget(LW,150,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});
  let buf=null, copie=[], quando=0, tenuti=null, ultimoCam=new THREE.Matrix4(), forza=true;
  const nero=new THREE.MeshBasicMaterial({color:0x000000,side:THREE.DoubleSide,toneMapped:false});
  const copia=(src,mat,id)=>{ const m=new THREE.Mesh(src.geometry,mat); m.matrixAutoUpdate=false; m.matrixWorldAutoUpdate=false; m.frustumCulled=false; scena.add(m); copie.push({m,src,id}); };
  const chi=[];                                                     // id -> {key, lato}
  for(const x of muscoli) for(const [src,lato] of [[x.mesh,1],[x.twin,-1]]) if(src){
    const id=chi.length+1; chi.push({key:x.key,lato});
    const mat=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,toneMapped:false}); mat.color.setRGB(id*4/255,0,0,THREE.LinearSRGBColorSpace);
    copia(src,mat,id);
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'); svg.setAttribute('class','fili'); strato.appendChild(svg);
  const voci=muscoli.map(x=>{
    const el=document.createElement('div'); el.className='tag'; el.textContent=nomi[x.key]||x.key; if(colori[x.key]){ const i=document.createElement('i'); i.style.background=colori[x.key]; el.prepend(i); } strato.appendChild(el);
    const filo=document.createElementNS('http://www.w3.org/2000/svg','path'), punto=document.createElementNS('http://www.w3.org/2000/svg','circle'); punto.setAttribute('r','2.6'); svg.append(filo,punto);
    return {key:x.key,el,filo,punto,lato:0,col:0,w:0,on:false,nuovo:true,x:0,y:0,ax:0,ay:0,tx:0,ty:0,bx:0,by:0};
  });
  let preparato=false;
  const visibile=o=>{ for(let p=o;p;p=p.parent) if(!p.visible) return false; return true; };

  function guarda(){                                                 // immagine nascosta: dove si vede ogni muscolo
    const w=canvas.clientWidth, h=canvas.clientHeight; LW=Math.min(680,Math.max(LARGA,Math.round(ALTA*w/h)));   // su schermi larghi si allarga anche l'immagine, se no la figura diventa minuscola
    const lh=Math.max(40,Math.round(LW*h/w));
    if(rt.height!==lh||rt.width!==LW||!buf){ rt.setSize(LW,lh); buf=new Uint8Array(LW*lh*4); }
    if(!preparato){ preparato=true; for(const o of ostacoli()) copia(o,nero,0); }
    for(const c of copie){
      const s=c.src; c.m.visible=visibile(s) && (c.id>0 || !(s.material.transparent && s.material.opacity<.6));
      if(c.m.visible) c.m.matrixWorld.copy(s.matrixWorld);
    }
    const col=renderer.getClearColor(new THREE.Color()), al=renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000,0); renderer.clear(); renderer.render(scena,camera);
    renderer.readRenderTargetPixels(rt,0,0,LW,lh,buf); renderer.setRenderTarget(null); renderer.setClearColor(col,al);
    const S=chi.map(()=>({n:0,x:0,y:0})); let x0=LW, x1=0, y0=lh, y1=0;
    for(let j=0,k=0;j<lh;j++) for(let i=0;i<LW;i++,k+=4){ const id=Math.round(buf[k]/4); if(id>0&&id<=S.length){ const s=S[id-1]; s.n++; s.x+=i; s.y+=j; if(i<x0)x0=i; if(i>x1)x1=i; if(j<y0)y0=j; if(j>y1)y1=j; } }
    // punto da indicare: il punto del muscolo piu' vicino al suo centro
    const best=S.map(()=>1e9); for(const s of S) if(s.n){ s.cx=s.x/s.n; s.cy=s.y/s.n; }
    for(let j=0,k=0;j<lh;j++) for(let i=0;i<LW;i++,k+=4){ const id=Math.round(buf[k]/4); if(id>0&&id<=S.length){ const s=S[id-1], d=(i-s.cx)**2+(j-s.cy)**2; if(d<best[id-1]){best[id-1]=d; s.px=i; s.py=j;} } }
    const sx=w/LW, sy=h/lh;
    for(const s of S) if(s.n){ s.X=(s.px+.5)*sx; s.Y=h-(s.py+.5)*sy; }
    return {S,x0:x0*sx,x1:(x1+1)*sx,y0:h-(y1+1)*sy,y1:h-y0*sy,w,h};
  }

  // schermo stretto (telefono): ai lati non c'e' posto, i nomi vanno in file sopra e sotto i muscoli
  let fascia=null;
  function file(vive,G,su,giu,cambia){
    const w=G.w, SP=6, M=5;
    for(const v of vive){ const c=v.c.find(c=>c.lato===v.lato)||v.c[0]; if(cambia||!v.c.some(c=>c.lato===v.lato)) v.lato=v.c.reduce((a,b)=>b.n>a.n?b:a).lato; const d=v.c.find(c=>c.lato===v.lato)||c; v.bx=d.X; v.by=d.Y; }
    if(cambia||!fascia){
      const righe=L=>{ const R=[]; for(const v of L.slice().sort((a,b)=>b.w-a.w)){ let r=R.find(r=>r.w+SP+v.w<=w-2*M); if(!r){ r={w:-SP,v:[]}; R.push(r); } r.v.push(v); r.w+=SP+v.w; } return R; };
      const L=vive.slice().sort((a,b)=>a.by-b.by), posto=Math.max(0,Math.floor((G.y0-10-su)/H));
      let k=Math.floor(L.length/2), sopra=righe(L.slice(0,k)); while(k>0&&sopra.length>posto) sopra=righe(L.slice(0,--k));
      fascia={y0:G.y0,y1:G.y1,sopra,sotto:righe(L.slice(k))};
      for(const [B,sg] of [[fascia.sopra,-1],[fascia.sotto,1]]) B.forEach((r,i)=>{
        r.v.sort((a,b)=>a.bx-b.bx); const cx=r.v.reduce((a,v)=>a+v.bx,0)/r.v.length;
        let x=Math.max(M,Math.min(w-M-r.w,cx-r.w/2)); for(const v of r.v){ v.tx=x+v.w/2; x+=v.w+SP; v.col=2; v.riga=i; v.verso=sg; }
      });
    }
    fascia.y0=Math.min(fascia.y0,G.y0); fascia.y1=Math.max(fascia.y1,G.y1);      // larga quanto tutto il movimento, cosi' i nomi stanno fermi
    const a=Math.max(su+(fascia.sopra.length-1)*H,fascia.y0-10-H/2), b=Math.min(giu-(fascia.sotto.length-1)*H,fascia.y1+10+H/2);
    for(const v of vive){ v.ty=v.verso<0?a-v.riga*H:b+v.riga*H; if(cambia){ v.x=v.tx; v.y=v.ty; } }
  }

  function disponi(){
    const G=guarda(), {S,w,h}=G; H=riga(w);
    const di=(key,min)=>{ const r=[]; chi.forEach((c,i)=>{ if(c.key===key&&S[i].n>=min) r.push({...S[i],lato:c.lato}); }); return r; };
    const mosso=!ultimoCam.equals(camera.matrixWorld); ultimoCam.copy(camera.matrixWorld);
    const vive=[], ciechi=[];
    for(const v of voci){
      if(!v.w){ v.el.style.display=''; v.w=v.el.offsetWidth; v.h=v.el.offsetHeight; if(!v.on) v.el.style.display='none'; }
      v.c=di(v.key,v.on?ESCE:ENTRA); const src=muscoli.find(m=>m.key===v.key).mesh;
      if(v.c.length) vive.push(v); else { if(visibile(src)) ciechi.push(nomi[v.key]||v.key); }
    }
    const firma=vive.map(v=>v.key).join(), ora=performance.now();
    const LWm=Math.max(0,...vive.map(v=>v.w)), gap=Math.min(34,w*.04);
    const su=(barra?barra.offsetTop+barra.offsetHeight:0)+16, giu=h-14-(nascosti&&nascosti.textContent?nascosti.offsetHeight+10:0);
    const stretto=w<2*LWm+240, cambia=forza||mosso||tenuti!==firma;
    if(stretto) file(vive,G,su,giu,cambia); else {
    const xL=Math.max(LWm+6,G.x0-gap), xR=Math.min(w-LWm-6,G.x1+gap);
    if(forza||mosso||tenuti!==firma||vive.some(v=>!v.c.some(c=>c.lato===v.lato))){
      // a ogni nome una colonna (sinistra o destra) e una delle due copie del muscolo: vicino, ben visibile, colonne pari
      const n=[0,0]; tenuti=firma; forza=false;
      const cap=Math.ceil(vive.length/2)+1;
      for(const v of vive.slice().sort((a,b)=>Math.max(...b.c.map(c=>c.n))-Math.max(...a.c.map(c=>c.n)))){
        const top=Math.max(...v.c.map(c=>c.n)); let m=1e9;
        for(const c of v.c) for(const col of [0,1]){
          const cost=Math.abs(c.X-(col?xR:xL))+(1-c.n/top)*w*.5+(n[col]>=cap?1e4:n[col]*14)-(v.on&&v.lato===c.lato&&v.col===col?w*.08:0);
          if(cost<m){ m=cost; v._l=c.lato; v._c=col; }
        }
        v.lato=v._l; v.col=v._c; n[v.col]++;
      }
    }
    for(const col of [0,1]){
      const L=vive.filter(v=>v.col===col); for(const v of L){ const c=v.c.find(c=>c.lato===v.lato)||v.c[0]; v.bx=c.X; v.by=c.Y; }
      L.sort((a,b)=>a.by-b.by);
      for(let i=1;i<L.length;i++) for(let j=i;j>0;j--){ const a=L[j-1], b=L[j]; if(a.on&&b.on&&a.ty>b.ty+1&&b.by-a.by<16){ L[j-1]=b; L[j]=a; } else break; }   // non scambiarli per pochi punti
      const y=L.map(v=>v.by);
      for(let it=0;it<60;it++){
        for(let i=1;i<y.length;i++){ const d=H-(y[i]-y[i-1]); if(d>0){ y[i]+=d/2; y[i-1]-=d/2; } }
        if(y.length){ if(y[0]<su) y[0]=su; if(y[y.length-1]>giu) y[y.length-1]=giu; }
      }
      for(let i=1;i<y.length;i++) if(y[i]-y[i-1]<H) y[i]=y[i-1]+H;
      L.forEach((v,i)=>{ v.ty=y[i]; v.tx=col?xR+v.w/2:xL-v.w/2; });
    }
    }
    if(stretto){ tenuti=firma; forza=false; }
    for(const v of voci){ const on=vive.includes(v); if(on&&!v.on){ v.x=v.tx; v.y=v.ty; v.ax=v.bx; v.ay=v.by; } v.on=on; const d=on?'':'none'; v.el.style.display=d; v.filo.style.display=d; v.punto.style.display=d; }
    if(nascosti) nascosti.textContent=ciechi.length?'Da qui non si vedono: '+ciechi.join(', ')+'. Gira la figura.':'';
    quando=ora;
  }

  let conta=0;
  return {
    voci,
    aggiorna(mostra){                                                // da chiamare a ogni fotogramma, dopo il disegno
      strato.style.display=mostra?'':'none'; if(nascosti) nascosti.style.display=mostra&&nascosti.textContent?'':'none';
      if(!mostra){ forza=true; conta=0; return; }
      if(conta++%6===0||forza) disponi();
      for(const v of voci) if(v.on){ v.x+=(v.tx-v.x)*.25; v.y+=(v.ty-v.y)*.25; v.ax+=(v.bx-v.ax)*.35; v.ay+=(v.by-v.ay)*.35; }
      for(const col of [0,1]){                                       // nemmeno mentre si spostano devono coprirsi
        const L=voci.filter(v=>v.on&&v.col===col).sort((a,b)=>a.ty-b.ty);
        for(let i=1;i<L.length;i++) if(L[i].y<L[i-1].y+H-1) L[i].y=L[i-1].y+H-1;
      }
      for(const v of voci) if(v.on){
        v.el.style.left=v.x.toFixed(1)+'px'; v.el.style.top=v.y.toFixed(1)+'px';
        let ex=v.col?v.x-v.w/2:v.x+v.w/2, ey=v.y;
        if(v.col===2){ ex=Math.max(v.x-v.w/2+9,Math.min(v.x+v.w/2-9,v.ax)); ey=v.y-v.verso*v.h/2; }
        v.filo.setAttribute('d',`M${ex.toFixed(1)} ${ey.toFixed(1)}L${v.ax.toFixed(1)} ${v.ay.toFixed(1)}`);
        v.punto.setAttribute('cx',v.ax.toFixed(1)); v.punto.setAttribute('cy',v.ay.toFixed(1));
      }
    },
    rifai(){ forza=true; }                                           // dopo un cambio di vista o di strato
  };
}
