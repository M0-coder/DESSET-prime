(() => {
  const v=document.querySelector('#desset-editorial-video');
  const copy=document.querySelector('#hero-messages');
  if(!v||!copy)return;
  // Exact cut points from the approved 10-second edit, not an independent timer.
  const cues=Array.from(copy.querySelectorAll('[data-at]'));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=typeof IntersectionObserver!=='function',active=-1,starting=false,paintReady=false,queued=false;
  function show(time){
    let index=0;
    for(let i=1;i<cues.length;i++)if(time>=Number(cues[i].dataset.at))index=i;
    if(index===active)return;
    active=index;
    cues.forEach((cue,i)=>cue.setAttribute('aria-hidden',String(i!==index)));
  }
  function fallback(){v.removeAttribute('data-ready');v.dataset.error='true';show(0);}
  function allowed(){return paintReady&&!reduced.matches&&!document.hidden&&visible;}
  // Give the approved first-paint poster priority before initiating media decoding.
  // Start after the actual poster decodes, not after unrelated images finish loading.
  function prepare(){
    if(queued)return;
    queued=true;
    const ready=()=>{paintReady=true;void play();};
    if(typeof requestIdleCallback==='function')requestIdleCallback(ready,{timeout:1000});
    else ready();
  }
  async function play(){
    if(!allowed()||starting||(!v.paused&&v.dataset.ready==='true'))return;
    starting=true;
    if(!v.getAttribute('src'))v.src=v.dataset.src;
    try{
      await v.play();
      if(!allowed()){v.pause();return;}
      delete v.dataset.error;v.dataset.ready='true';show(v.currentTime);
    }catch{if(allowed())fallback();}
    finally{starting=false;}
  }
  function update(){if(v.dataset.ready==='true'&&!reduced.matches)show(v.currentTime);}
  v.addEventListener('timeupdate',update);
  v.addEventListener('seeked',update);
  v.addEventListener('error',fallback);
  reduced.addEventListener('change',()=>{
    if(reduced.matches){v.pause();fallback();}
    else void play();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)v.pause();else void play();});
  if(typeof IntersectionObserver==='function'){
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting&&entry.intersectionRatio>=.1;if(visible)void play();else v.pause();},{threshold:.1});
    observer.observe(v.parentElement);
  }
  const poster=v.parentElement?.querySelector?.('img');
  if(poster&&typeof poster.decode==='function')poster.decode().then(prepare,prepare);
  else if(document.readyState==='complete'||typeof window==='undefined')prepare();
  else window.addEventListener('load',prepare,{once:true});
})();
