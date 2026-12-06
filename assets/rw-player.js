/* RETRO WORLD — game screen controls: mute + fullscreen */
(()=>{
'use strict';
const player=document.getElementById('player'),frame=document.getElementById('gameframe'),bar=player&&player.querySelector('.playerbar');
if(!player||!frame||!bar)return;
const KEY='retroWorldMute';
const get=()=>{try{return localStorage.getItem(KEY)==='1'}catch(e){return false}};
let muted=get();
const IC={
  on:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  off:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  fs:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  pause:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
  play:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 5l11 7-11 7z"/></svg>',
  crt:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><rect x="3" y="5" width="18" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 9.5h12M6 12h12M6 14.5h12" stroke="currentColor" stroke-width="1.2" opacity=".8"/><path d="M9 21h6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  ex:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
const mk=(cls,label)=>{const b=document.createElement('button');b.type='button';b.className='pb-btn '+cls;b.setAttribute('aria-label',label);b.title=label;return b};
const pb=mk('pb-pause','Pause (P)'),cb=mk('pb-crt','Retro CRT effect'),mb=mk('pb-mute','Mute sound (M)'),fb=mk('pb-fs','Fullscreen (F)');
const report=bar.querySelector('#reportGameBtn')||bar.querySelector('#closeBtn');
[pb,cb,mb,fb].forEach(b=>bar.insertBefore(b,report));pb.hidden=true;

/* ----- pause (games that support it tell us they're ready) ----- */
let paused=false,readyHref='';
const curHref=()=>{try{return frame.contentWindow.location.href}catch(e){return ''}};
function paintPause(){pb.hidden=!(readyHref&&readyHref===curHref());pb.innerHTML=paused?IC.play:IC.pause;pb.title=pb.ariaLabel=paused?'Resume (P)':'Pause (P)';pb.classList.toggle('is-on',paused)}
addEventListener('message',e=>{const d=e.data;if(!d||d.source!=='retro-world-boost'||e.source!==frame.contentWindow)return;readyHref=d.href||curHref();paused=!!d.paused;paintPause()});
pb.addEventListener('click',()=>{try{frame.contentWindow.postMessage({source:'retro-world',type:'rw-cmd',cmd:'pause',value:!paused},'*')}catch(e){}setTimeout(()=>{try{frame.focus()}catch(e){}},60)});

/* ----- CRT overlay over the game window (works for every game) ----- */
const CK='retroWorldCRT';let crtOn=(()=>{try{return localStorage.getItem(CK)==='1'}catch(e){return false}})();
const ov=document.createElement('div');ov.className='pb-crt-ov';ov.setAttribute('aria-hidden','true');
function paintCrt(){cb.innerHTML=IC.crt;cb.classList.toggle('is-on',crtOn);cb.setAttribute('aria-pressed',crtOn?'true':'false');cb.title=cb.ariaLabel=crtOn?'Turn off CRT effect':'Retro CRT effect';ov.hidden=!crtOn}
cb.addEventListener('click',()=>{crtOn=!crtOn;try{localStorage.setItem(CK,crtOn?'1':'0')}catch(e){}paintCrt();align();try{frame.focus()}catch(e){}});

/* ----- keep the bar lined up with the game window ----- */
function align(){
  if(!player.classList.contains('open'))return;
  const fr=frame.getBoundingClientRect(),pr=player.getBoundingClientRect(),cs=getComputedStyle(player);
  if(fr.width<240){bar.style.removeProperty('margin-left');bar.style.removeProperty('width');}
  else{const left=fr.left-pr.left-parseFloat(cs.paddingLeft||0)-parseFloat(cs.borderLeftWidth||0);bar.style.setProperty('margin-left',Math.max(0,Math.round(left))+'px','important');bar.style.setProperty('width',Math.round(fr.width)+'px','important')}
  const host=frame.offsetParent||frame.parentNode;if(ov.parentNode!==host)host.appendChild(ov);
  ov.style.left=frame.offsetLeft+'px';ov.style.top=frame.offsetTop+'px';ov.style.width=frame.offsetWidth+'px';ov.style.height=frame.offsetHeight+'px';
}
addEventListener('resize',align);
new MutationObserver(()=>{if(player.classList.contains('open')){paused=false;paintPause();[0,120,400,1200].forEach(t=>setTimeout(align,t))}}).observe(player,{attributes:true,attributeFilter:['class']});
if(window.ResizeObserver)new ResizeObserver(align).observe(frame);

/* ----- mute: works for every game ----- */
function patch(w){
  if(w.__rwPM)return;w.__rwPM=1;w.__rwCtxs=new Set();w.__rwMedia=new Set();
  const B=w.BaseAudioContext||w.AudioContext||w.webkitAudioContext;
  if(B&&B.prototype)['createOscillator','createBufferSource','createGain','createMediaElementSource','createMediaStreamSource'].forEach(n=>{const o=B.prototype[n];if(typeof o!=='function')return;
    B.prototype[n]=function(){try{w.__rwCtxs.add(this);if(w.__rwMuted&&this.state==='running'){this.suspend();this.__rwSusp=true}}catch(e){}return o.apply(this,arguments)}});
  const M=w.HTMLMediaElement&&w.HTMLMediaElement.prototype;
  if(M){const p=M.play;M.play=function(){try{w.__rwMedia.add(this);if(w.__rwMuted&&!this.muted){this.dataset.rwMuted='1';this.muted=true}}catch(e){}return p.apply(this,arguments)}}
}
function apply(){
  let w;try{w=frame.contentWindow;if(!w||!w.document)return}catch(e){return}
  try{patch(w);w.__rwMuted=muted;
    new Set([...w.document.querySelectorAll('audio,video'),...w.__rwMedia]).forEach(m=>{if(muted){if(!m.muted){m.dataset.rwMuted='1';m.muted=true}}else if(m.dataset.rwMuted){m.muted=false;delete m.dataset.rwMuted}});
    w.__rwCtxs.forEach(c=>{try{if(muted){if(c.state==='running'){c.suspend();c.__rwSusp=true}}else if(c.__rwSusp){c.__rwSusp=false;if(c.state==='suspended')c.resume()}}catch(e){}});
    w.postMessage({source:'retro-world',type:'rw-mute',muted},'*');
  }catch(e){}
}
function paintMute(){mb.innerHTML=muted?IC.off:IC.on;mb.setAttribute('aria-pressed',muted?'true':'false');mb.title=mb.ariaLabel=muted?'Unmute sound (M)':'Mute sound (M)';mb.classList.toggle('is-on',muted)}
function setMute(v){muted=!!v;try{localStorage.setItem(KEY,muted?'1':'0')}catch(e){}paintMute();apply()}
mb.addEventListener('click',()=>{setMute(!muted);try{frame.focus()}catch(e){}});
frame.addEventListener('load',()=>{muted=get();paintMute();apply();setTimeout(apply,400);setTimeout(apply,1500);paused=false;paintPause();try{frame.contentWindow.postMessage({source:'retro-world',type:'rw-cmd',cmd:'hello'},'*')}catch(e){}align()});
setInterval(()=>{if(muted&&player.classList.contains('open'))apply()},1000);
addEventListener('storage',e=>{if(e.key===KEY){muted=e.newValue==='1';paintMute();apply()}});

/* ----- fullscreen ----- */
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
function paintFs(){setTimeout(align,80);if(TOUCH){fb.innerHTML=maxOn()?IC.ex:IC.fs;fb.title=fb.ariaLabel=maxOn()?'Exit fullscreen':'Fullscreen';return}const on=!!fsEl();fb.innerHTML=on?IC.ex:IC.fs;fb.title=fb.ariaLabel=on?'Exit fullscreen (Esc)':'Fullscreen (F)';player.classList.toggle('pb-full',on)}
const TOUCH=matchMedia('(pointer:coarse)').matches||('ontouchstart' in window);
const ex=document.createElement('button');ex.type='button';ex.className='pb-exit';ex.setAttribute('aria-label','Exit fullscreen');ex.innerHTML=IC.ex;player.appendChild(ex);
function maxOn(){return document.body.classList.contains('pb-max')}
function setMax(v){document.body.classList.toggle('pb-max',v);fb.innerHTML=v?IC.ex:IC.fs;
  if(v){const d=document.documentElement,r=d.requestFullscreen||d.webkitRequestFullscreen;try{if(r&&!fsEl()){const q=r.call(d,{navigationUI:'hide'});if(q&&q.catch)q.catch(()=>{})}}catch(e){}}
  else if(fsEl()){try{(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}}
  setTimeout(()=>{try{frame.focus();frame.contentWindow.dispatchEvent(new Event('resize'))}catch(e){}},250)}
ex.addEventListener('click',()=>setMax(false));
function toggleFs(){if(TOUCH){setMax(!maxOn());return}try{if(fsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else{const r=(frame.requestFullscreen||frame.webkitRequestFullscreen);if(r){const p=r.call(frame);if(p&&p.catch)p.catch(()=>{})}}}catch(e){}setTimeout(()=>{try{frame.focus()}catch(e){}},150)}
fb.addEventListener('click',toggleFs);
document.addEventListener('fullscreenchange',paintFs);document.addEventListener('webkitfullscreenchange',paintFs);
if(!TOUCH&&!(frame.requestFullscreen||frame.webkitRequestFullscreen))fb.hidden=true;
// leave fullscreen when the game closes
new MutationObserver(()=>{if(!player.classList.contains('open')&&maxOn())setMax(false);if(!player.classList.contains('open')&&fsEl())try{(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}}).observe(player,{attributes:true,attributeFilter:['class']});
// keyboard shortcuts on the bar (games keep their own keys)
addEventListener('keydown',e=>{if(!player.classList.contains('open')||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;if(t!==document.body&&!bar.contains(t))return;
  if(e.key==='p'||e.key==='P'){if(!pb.hidden){e.preventDefault();pb.click()}}
  else if(e.key==='m'||e.key==='M'){e.preventDefault();setMute(!muted)}else if(e.key==='f'||e.key==='F'){e.preventDefault();toggleFs()}});
paintMute();paintFs();paintCrt();paintPause();
})();

/* a game can ask to close itself (e.g. its own "← Retro World" back button) */
addEventListener('message',e=>{const d=e.data;if(!d||d.source!=='retro-world-game'||d.type!=='close')return;
  const f=document.getElementById('gameframe');if(!f||e.source!==f.contentWindow)return;
  const b=document.getElementById('closeBtn');if(b)b.click()});
