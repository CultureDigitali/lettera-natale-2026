(() => {
  const progress=document.getElementById('reading-progress'), button=document.getElementById('share-button'), status=document.getElementById('share-status');
  let scheduled=false;
  function refresh(){scheduled=false;const h=document.documentElement;const max=h.scrollHeight-h.clientHeight;progress.style.transform='scaleX('+ Math.min(1,Math.max(0,max>0?h.scrollTop/max:0))+')'}
  function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(refresh)}}
  addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});refresh();
  if (navigator.share || navigator.clipboard?.writeText) {
    button.hidden=false;
    button.addEventListener('click',async ()=>{
      try {
        if(navigator.share){await navigator.share({title:document.title,url:location.href});status.textContent='Link condiviso.'}
        else {await navigator.clipboard.writeText(location.href);status.textContent='Link copiato.'}
      } catch(e) {if(e?.name!=='AbortError') status.textContent='Copia il link dalla barra degli indirizzi.'}
    });
  }
})();
