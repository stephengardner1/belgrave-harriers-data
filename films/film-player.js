/* Belgrave film player (13 Dec 2026). Plays a film made of still scans and a soundtrack, drawn by the page itself
   so it fits any screen: upright on phones, landscape on wider screens. Put this where the film should appear:
     <div class="bh-film" data-film="carl-lawton" data-title="Carl Lawton in memoriam"></div>
   then load this file once. Each film is a folder next to this file holding film.json, its pictures and audio.mp3. */
(function(){
  var BASE=(document.currentScript&&document.currentScript.src||'https://stephengardner1.github.io/belgrave-harriers-data/films/film-player.js').replace(/[^\/]*$/,'');
  if(!document.getElementById('bh-film-css')){
    var st=document.createElement('style');st.id='bh-film-css';
    st.textContent='.bh-film{position:relative;width:100%;max-width:960px;margin:0 auto;aspect-ratio:16/9;background:#efe9de;border-radius:4px;overflow:hidden;font-family:"Public Sans",system-ui,sans-serif;-webkit-tap-highlight-color:transparent}'+
      '@media (max-width:700px){.bh-film{aspect-ratio:9/16;max-height:86vh;max-height:86svh;max-width:calc(86svh*9/16)}}'+
      '.bh-film:fullscreen{max-width:none;max-height:none;width:100vw;height:100vh;aspect-ratio:auto;border-radius:0}'+
      '.bh-film canvas{position:absolute;inset:0;width:100%;height:100%;display:block}'+
      '.bh-film-big{position:absolute;inset:0;margin:auto;width:76px;height:76px;border-radius:50%;border:0;background:rgba(30,26,26,.82);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0}'+
      '.bh-film-big svg{width:30px;height:30px;fill:#fff;margin-left:4px}'+
      '.bh-film-bar{position:absolute;left:0;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:26px 12px 10px;background:linear-gradient(transparent,rgba(30,26,26,.62));opacity:0;transition:opacity .25s;pointer-events:none}'+
      '.bh-film.is-ui .bh-film-bar,.bh-film.is-paused.is-started .bh-film-bar,.bh-film-bar:focus-within{opacity:1;pointer-events:auto}'+
      '.bh-film-bar button{flex:none;width:36px;height:36px;border:0;border-radius:4px;background:none;cursor:pointer;padding:6px}'+
      '.bh-film-bar button:focus-visible,.bh-film-big:focus-visible{outline:2px solid #fff;outline-offset:2px}'+
      '.bh-film-bar svg{width:24px;height:24px;fill:#fff;display:block}'+
      '.bh-film-bar input{flex:1 1 auto;min-width:0;height:24px;margin:0;accent-color:#fff;cursor:pointer}'+
      '.bh-film-time{flex:none;font:500 12px/16px "IBM Plex Mono",ui-monospace,monospace;color:#fff;min-width:74px;text-align:right}';
    document.head.appendChild(st);
  }
  var IC={play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z"/></svg>',pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    snd:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9zM15 8.5v7a4 4 0 000-7zM15 4.6v2.1a5.5 5.5 0 010 10.6v2.1a7.6 7.6 0 000-14.8z"/></svg>',
    mute:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9zM21 9.4L19.6 8 17.5 10.1 15.4 8 14 9.4l2.1 2.1L14 13.6l1.4 1.4 2.1-2.1 2.1 2.1 1.4-1.4-2.1-2.1z"/></svg>',
    full:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h6v2H6v4H4zM14 4h6v6h-2V6h-4zM4 14h2v4h4v2H4zM18 14h2v6h-6v-2h4z"/></svg>'};
  function mmss(s){s=Math.max(0,Math.floor(s));return Math.floor(s/60)+':'+('0'+s%60).slice(-2)}
  function setup(box){
    if(box.dataset.bhReady)return;box.dataset.bhReady='1';
    var dir=BASE+box.dataset.film+'/',title=box.dataset.title||'Film';
    box.classList.add('is-paused');box.setAttribute('role','group');box.setAttribute('aria-label',title);
    var cv=document.createElement('canvas');cv.setAttribute('role','img');cv.setAttribute('aria-label',box.dataset.alt||title);box.appendChild(cv);
    var big=document.createElement('button');big.type='button';big.className='bh-film-big';big.setAttribute('aria-label','Play: '+title);big.innerHTML=IC.play;box.appendChild(big);
    var bar=document.createElement('div');bar.className='bh-film-bar';
    bar.innerHTML='<button type="button" class="bh-pp" aria-label="Play">'+IC.play+'</button><input type="range" min="0" max="1000" value="0" step="1" aria-label="Position in the film"><span class="bh-film-time" aria-hidden="true"></span><button type="button" class="bh-snd" aria-label="Sound off">'+IC.snd+'</button><button type="button" class="bh-fs" aria-label="Full screen">'+IC.full+'</button>';
    box.appendChild(bar);
    var pp=bar.querySelector('.bh-pp'),rng=bar.querySelector('input'),tm=bar.querySelector('.bh-film-time'),snd=bar.querySelector('.bh-snd'),fs=bar.querySelector('.bh-fs');
    if(!box.requestFullscreen&&!box.webkitRequestFullscreen)fs.style.display='none';
    var ctx=cv.getContext('2d'),F=null,pics=[],au=null,playing=false,t=0,clock0=0,raf=0,uiT=0,posterT=0,still=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
    function pic(i){ // loads a picture the first time it is asked for
      if(i<0)return null;var p=pics[i];
      if(!p){p=pics[i]=new Image();p.crossOrigin='anonymous';p.onload=function(){p.ok=1;if(!playing)draw()};p.src=dir+F.imgs[i]}
      return p.ok?p:null;
    }
    function size(){var r=box.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2.5),w=Math.round(r.width*d),h=Math.round(r.height*d);if(w&&h&&(cv.width!==w||cv.height!==h)){cv.width=w;cv.height=h}}
    var off=document.createElement('canvas'),octx=off.getContext('2d');
    function layer(e,s,a,z){ // one still, with its background colour filling the rest of the frame
      var W=cv.width,H=cv.height,main=ctx;
      if(a<1){off.width=W;off.height=H;ctx=octx}
      ctx.globalAlpha=1;ctx.fillStyle=e.bg;ctx.fillRect(0,0,W,H);
      var p=pic(e.i);
      if(p)paint(p,s,z,W,H);
      if(a<1){ctx=main;ctx.globalAlpha=a;ctx.drawImage(off,0,0)}
    }
    function paint(p,s,z,W,H){
      var k0=Math.min(W/F.w,H/s.h),w=F.w*k0*z,h=s.h*k0*z,ya=(H-s.h*k0)/2+s.cy*s.h*k0; // the slow move-in is centred on the scene's own middle
      ctx.drawImage(p,(W-w)/2,ya-s.cy*h,w,h);
    }
    function draw(){
      if(!F)return;size();var E=F.entries,S=F.scenes,si=0,k=0,i;
      for(i=0;i<S.length;i++)if(S[i].t0<=t)si=i;
      for(i=0;i<E.length;i++)if(E[i].t<=t)k=i;
      var s=S[si],e=E[k],prev=k&&E[k-1].t>=s.t0?E[k-1]:null,z=still?1:1+s.zoom*Math.min(1,(t-s.t0)/(s.t1-s.t0));
      var a=e.xf?Math.min(1,(t-e.t)/e.xf):1;
      ctx.globalAlpha=1;ctx.fillStyle=F.paper;ctx.fillRect(0,0,cv.width,cv.height);
      if(prev&&a<1)layer(prev,s,1,z);
      else if(!prev&&a<1&&k)layer(E[k-1],S[Math.max(0,si-1)],1,1);
      layer(e,s,a,z);
      var f=Math.min(1,s.fadeIn?(t-s.t0)/s.fadeIn:1,s.fadeOut?(s.t1-t)/s.fadeOut:1);
      if(f<1){ctx.globalAlpha=1-Math.max(0,f);ctx.fillStyle=F.paper;ctx.fillRect(0,0,cv.width,cv.height)}
      ctx.globalAlpha=1;
      for(i=k+1;i<Math.min(E.length,k+6);i++)pic(E[i].i); // the next few pictures, ready in time
      if(document.activeElement!==rng)rng.value=Math.round(t/F.total*1000);
      var shown=box.classList.contains('is-started')?t:0;if(!shown&&document.activeElement!==rng)rng.value=0;
      tm.textContent=mmss(shown)+' / '+mmss(F.total);
    }
    var lastFix=0;
    function now(){ // the sound keeps the time; if the sound stalls or cannot jump, the pictures carry on by the clock
      var c=(performance.now()-clock0)/1000;
      if(au&&!au.paused&&au.readyState>2){
        var a=au.currentTime;
        if(Math.abs(a-c)<.4){clock0=performance.now()-a*1000;return a}
        if(performance.now()-lastFix>1500){lastFix=performance.now();try{au.currentTime=c}catch(x){}}
      }
      return c;
    }
    function tick(){if(!playing)return;t=now();if(t>=F.total){t=F.total-.01;stop();draw();return}draw();raf=requestAnimationFrame(tick)}
    function ui(){box.classList.add('is-ui');clearTimeout(uiT);uiT=setTimeout(function(){box.classList.remove('is-ui')},2600)}
    function label(){pp.innerHTML=playing?IC.pause:IC.play;pp.setAttribute('aria-label',playing?'Pause':'Play');big.style.display=playing||box.classList.contains('is-started')&&t>.05&&t<F.total-.1?'none':'flex';box.classList.toggle('is-paused',!playing)}
    function start(){
      if(!F||playing)return;if(t>=F.total-.1||!box.classList.contains('is-started'))t=0;
      box.classList.add('is-started');playing=true;clock0=performance.now()-t*1000;
      if(au){try{au.currentTime=t}catch(x){}var p=au.play();if(p&&p.catch)p.catch(function(){})}
      label();ui();raf=requestAnimationFrame(tick);
    }
    function stop(){playing=false;cancelAnimationFrame(raf);if(au)au.pause();label()}
    function toggle(){playing?stop():start()}
    function seek(v){t=Math.max(0,Math.min(F.total-.05,v));clock0=performance.now()-t*1000;if(au){try{au.currentTime=t}catch(x){}}draw()}
    big.addEventListener('click',start);pp.addEventListener('click',toggle);
    cv.addEventListener('click',function(){if(box.classList.contains('is-started'))toggle();else start()});
    box.addEventListener('mousemove',ui);box.addEventListener('touchstart',ui,{passive:true});
    rng.addEventListener('input',function(){box.classList.add('is-started');label();seek(rng.value/1000*F.total);ui()});
    snd.addEventListener('click',function(){if(!au)return;au.muted=!au.muted;snd.innerHTML=au.muted?IC.mute:IC.snd;snd.setAttribute('aria-label',au.muted?'Sound on':'Sound off')});
    fs.addEventListener('click',function(){var d=document;if(d.fullscreenElement||d.webkitFullscreenElement)(d.exitFullscreen||d.webkitExitFullscreen).call(d);else(box.requestFullscreen||box.webkitRequestFullscreen).call(box)});
    box.addEventListener('keydown',function(e){if(e.target===rng||e.target.tagName==='BUTTON')return;if(e.key===' '||e.key==='k'){e.preventDefault();toggle()}});
    if('ResizeObserver' in window)new ResizeObserver(function(){if(!playing)draw()}).observe(box);else window.addEventListener('resize',function(){if(!playing)draw()});
    if('IntersectionObserver' in window)new IntersectionObserver(function(es){if(playing&&es[0].intersectionRatio<.2)stop()},{threshold:[0,.2]}).observe(box);
    fetch(dir+'film.json').then(function(r){return r.json()}).then(function(j){
      F=j;au=new Audio();au.preload='none';au.src=dir+'audio.mp3';
      posterT=+box.dataset.poster||0;t=posterT;draw();label();
    }).catch(function(){box.style.display='none'});
  }
  function init(){[].forEach.call(document.querySelectorAll('.bh-film[data-film]'),setup)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  window.addEventListener('mercury:load',init);
})();
