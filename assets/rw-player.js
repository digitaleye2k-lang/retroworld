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
  ex:'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'};
const mk=(cls,label)=>{const b=document.createElement('button');b.type='button';b.className='pb-btn '+cls;b.setAttribute('aria-label',label);b.title=label;return b};
const mb=mk('pb-mute','Mute sound (M)'),fb=mk('pb-fs','Fullscreen (F)');
const report=bar.querySelector('#reportGameBtn')||bar.querySelector('#closeBtn');
bar.insertBefore(mb,report);bar.insertBefore(fb,report);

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
frame.addEventListener('load',()=>{muted=get();paintMute();apply();setTimeout(apply,400);setTimeout(apply,1500)});
setInterval(()=>{if(muted&&player.classList.contains('open'))apply()},1000);
addEventListener('storage',e=>{if(e.key===KEY){muted=e.newValue==='1';paintMute();apply()}});

/* ----- fullscreen ----- */
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
function paintFs(){const on=!!fsEl();fb.innerHTML=on?IC.ex:IC.fs;fb.title=fb.ariaLabel=on?'Exit fullscreen (F)':'Fullscreen (F)';player.classList.toggle('pb-full',on)}
function toggleFs(){try{if(fsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else{const r=(player.requestFullscreen||player.webkitRequestFullscreen);if(r){const p=r.call(player);if(p&&p.catch)p.catch(()=>{})}}}catch(e){}setTimeout(()=>{try{frame.focus()}catch(e){}},150)}
fb.addEventListener('click',toggleFs);
document.addEventListener('fullscreenchange',paintFs);document.addEventListener('webkitfullscreenchange',paintFs);
if(!(player.requestFullscreen||player.webkitRequestFullscreen))fb.hidden=true;
// leave fullscreen when the game closes
new MutationObserver(()=>{if(!player.classList.contains('open')&&fsEl())try{(document.exitFullscreen||document.webkitExitFullscreen).call(document)}catch(e){}}).observe(player,{attributes:true,attributeFilter:['class']});
// keyboard shortcuts on the bar (games keep their own keys)
addEventListener('keydown',e=>{if(!player.classList.contains('open')||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;if(t!==document.body&&!bar.contains(t))return;
  if(e.key==='m'||e.key==='M'){e.preventDefault();setMute(!muted)}else if(e.key==='f'||e.key==='F'){e.preventDefault();toggleFs()}});
paintMute();paintFs();
})();
