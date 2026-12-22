// Parti comuni alle pagine: filmati delle carte, scelta della zona, striscia "Altri esercizi" e fondo pagina degli esercizi.
if(self!==top) document.documentElement.classList.add('cornice');              // dentro la pagina di confronto: solo l'animazione

const ESERCIZI=[
  ['chest-press','Petto','Chest <b>Press</b>'],
  ['low-row','Schiena','Low <b>Row</b>'],
  ['vertical-traction','Schiena','Vertical <b>Traction</b>'],
  ['leg-curl','Dietro della coscia','Leg <b>Curl</b>'],
  ['adductor','Interno coscia','<b>Adductor</b>'],
  ['abductor','Glutei','<b>Abductor</b>'],
  ['affondo','Cosce e glutei','Affondo <b>camminato</b>'],
  ['flexability-anterior','Allungamento','Flexability <b>Anterior</b>'],
  ['flexability-posterior','Allungamento','Flexability <b>Posterior</b>']
];

document.addEventListener('DOMContentLoaded',()=>{
  const fermo=matchMedia('(prefers-reduced-motion: reduce)').matches||(navigator.connection&&navigator.connection.saveData);
  const parti=v=>{ v.play().then(()=>v.classList.add('va')).catch(()=>{}); }, smetti=v=>{ v.pause(); v.classList.remove('va'); };

  /* striscia degli altri esercizi e fondo pagina */
  const qui=document.body.dataset.esercizio;
  if(qui&&!document.documentElement.classList.contains('cornice')){
    const giro=ESERCIZI.findIndex(e=>e[0]===qui), lista=[...ESERCIZI.slice(giro+1),...ESERCIZI.slice(0,giro)], R=document.body.dataset.radice??'../';
    document.querySelector('main').insertAdjacentHTML('beforeend',`<section class="altri"><h2>Altri <b>esercizi</b></h2><div class="striscia">${lista.map(([id,zona,nome])=>
      `<a class="carta" href="${R}atlante/${id}-3d.html"><img src="${R}immagini/${id}.webp" alt="" width="600" height="800" loading="lazy"><video src="${R}immagini/${id}.mp4" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1"></video><span><small>${zona}</small><strong>${nome}</strong></span></a>`).join('')}</div></section>`);
    document.body.insertAdjacentHTML('beforeend',`<footer class="pie"><p>Indicazioni generali, non sostituiscono un istruttore. Pagina personale, non collegata a Technogym né ad altre aziende. <a href="${R}index.html#sapere">Fonti e licenze</a></p></footer>`);
  }

  /* carte: col mouse o con la tastiera si muove quella scelta, sul telefono quella in mezzo allo schermo */
  const film=[...document.querySelectorAll('.carta video')];
  if(!fermo){
    if(matchMedia('(hover: hover)').matches) for(const v of film){
      const c=v.closest('.carta'); for(const e of ['pointerenter','focus']) c.addEventListener(e,()=>parti(v)); for(const e of ['pointerleave','blur']) c.addEventListener(e,()=>smetti(v));
    } else {
      const o=new IntersectionObserver(L=>{ for(const e of L) e.isIntersecting?parti(e.target):smetti(e.target); },{rootMargin:'-38% 0px -38% 0px'}); film.forEach(v=>o.observe(v));
    }
    const o=new IntersectionObserver(L=>{ for(const e of L) e.isIntersecting?parti(e.target):smetti(e.target); },{threshold:.4}); document.querySelectorAll('.foto video').forEach(v=>o.observe(v));
  }

  /* apertura: il filmato parte da solo, il pulsante lo ferma */
  const A=document.querySelector('.film video'), P=document.querySelector('.ferma');
  if(A&&P){
    const stretto=matchMedia('(max-width:760px),(max-aspect-ratio:1/1)'), scegli=()=>{ const s=A.dataset[stretto.matches?'alto':'largo']; if(A.getAttribute('src')!==s) A.src=s; };
    const segna=va=>{ P.innerHTML=va?'<svg viewBox="0 0 16 16"><path d="M3 2h4v12H3zM9 2h4v12H9z"/></svg>':'<svg viewBox="0 0 16 16"><path d="M3 1l11 7-11 7z"/></svg>'; P.setAttribute('aria-label',va?'Ferma il filmato':'Fai partire il filmato'); };
    let va=!fermo; const fai=()=>{ segna(va); if(va){ scegli(); parti(A); } else A.pause(); };
    P.onclick=()=>{ va=!va; fai(); }; stretto.addEventListener('change',()=>{ if(va){ A.classList.remove('va'); fai(); } }); fai();
    new IntersectionObserver(([e])=>{ if(va) e.isIntersecting?parti(A):A.pause(); }).observe(A);       // fuori dallo schermo non consuma
  }

  /* scelta della zona da allenare */
  const Z=document.querySelector('.zone');
  if(Z) Z.onclick=e=>{
    const z=e.target.dataset.zona; if(z===undefined) return; let n=0;
    for(const b of Z.children) b.setAttribute('aria-pressed',b===e.target);
    for(const c of document.querySelectorAll('.griglia .carta')){ c.hidden=!!z&&!c.dataset.zone.split(' ').includes(z); if(!c.hidden) n++; }
    document.getElementById('quanti').textContent=n===1?'1 esercizio':n+' esercizi';
    document.getElementById('esercizi').scrollIntoView();
  };
});
