/* RETRO WORLD — home spotlight (console-style featured game + category rail) */
(()=>{
'use strict';
const root=document.getElementById('rwSpot');if(!root)return;
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const FRONT=['supersonic-strikers.html','classic-solitaire.html','mono-rally.html','mono-siege.html','mono-maze.html','classic-freecell.html','classic-tripeaks.html','resonance.html','viper-3d.html','golden-word.html','golden-tiles.html','golden-sudoku.html','golden-pairs.html','golden-chime.html','pocket-snap.html','zerotorque.html','pocket-drop.html','pocket-slide.html','pocket-link.html','pocket-flip.html','royal-rally.html','blade-dojo.html','skycrest.html','viper-3d.html','royal-siege.html','resonance.html','iron-veil.html','neon-runner.html','imperial-pinball.html','grandmaster-chess.html','naval-battleships.html','imperial-snooker.html','royal-spider.html','crownstone.html','quetzal.html','opal-lagoon.html','astra-bounce.html','jade-dynasty.html','ricochet-nova.html','royal-ludo.html','beat-up-mafia.html','gun-fu.html','kitty-climb.html','rail-rush.html','dead-ground.html','stick-ops.html','shadow-protocol.html','neon-rift.html','apex-rally.html','breakout-45.html','ghostblade.html','stick-fury.html','jungle-gunship.html','hellbyte-93.html','sandblade-1990.html','block-rig-3d.html','lonely-universe.html','raptor-run.html'];
const ITCH={'classic-solitaire.html':'https://digitaleye2k.itch.io/solitaire-five','classic-mahjong.html':'https://digitaleye2k.itch.io/solitaire-five','classic-freecell.html':'https://digitaleye2k.itch.io/solitaire-five','classic-tripeaks.html':'https://digitaleye2k.itch.io/solitaire-five','classic-spider.html':'https://digitaleye2k.itch.io/solitaire-five','mono-rally.html':'https://digitaleye2k.itch.io/mono-five','mono-stacks.html':'https://digitaleye2k.itch.io/mono-five','mono-snake.html':'https://digitaleye2k.itch.io/mono-five','mono-siege.html':'https://digitaleye2k.itch.io/mono-five','mono-maze.html':'https://digitaleye2k.itch.io/mono-five','pocket-snap.html':'https://digitaleye2k.itch.io/pocket-five','pocket-slide.html':'https://digitaleye2k.itch.io/pocket-five','pocket-drop.html':'https://digitaleye2k.itch.io/pocket-five','pocket-link.html':'https://digitaleye2k.itch.io/pocket-five','pocket-flip.html':'https://digitaleye2k.itch.io/pocket-five','crownstone.html':'https://digitaleye2k.itch.io/retroworld-plus','quetzal.html':'https://digitaleye2k.itch.io/retroworld-plus','opal-lagoon.html':'https://digitaleye2k.itch.io/retroworld-plus','jade-dynasty.html':'https://digitaleye2k.itch.io/retroworld-plus','royal-ludo.html':'https://digitaleye2k.itch.io/retroworld-plus','pufflings.html':'https://digitaleye2k.itch.io/retroworld-plus','tomekeeper.html':'https://digitaleye2k.itch.io/retroworld-plus','ricochet-nova.html':'https://digitaleye2k.itch.io/retroworld-plus','gilded-sigil.html':'https://digitaleye2k.itch.io/retroworld-plus','sparkwright.html':'https://digitaleye2k.itch.io/retroworld-plus','grand-vault.html':'https://digitaleye2k.itch.io/retroworld-plus','nebula-magnet.html':'https://digitaleye2k.itch.io/retroworld-plus','astra-bounce.html':'https://digitaleye2k.itch.io/retroworld-plus','stick-ops.html':'https://digitaleye2k.itch.io/stick-ops-blackout','shadow-protocol.html':'https://digitaleye2k.itch.io/shadow-protocol','zerotorque.html':'https://digitaleye2k.itch.io/zerotorque-beta','iron-veil.html':'https://digitaleye2k.itch.io/iron-veil','gun-fu.html':'https://digitaleye2k.itch.io/beat-up-mafia-10','beat-up-mafia.html':'https://digitaleye2k.itch.io/beat-up-mafia','block-rig.html':'https://digitaleye2k.itch.io/block-rig-2d-3d','block-rig-3d.html':'https://digitaleye2k.itch.io/block-rig-2d-3d','neon-rift.html':'https://digitaleye2k.itch.io/neon-rift'};
const TABS=[['new',"What's new"],['itch','On itch.io'],['epic3d','Epic & 3D'],['stick','Stick Mania'],['arcade','Arcade'],['shooter','Shooters'],['puzzle','Puzzle'],['driving','Racing'],['sports','Sports'],['platform','Platform'],['board','Board & cards'],['space','Space'],['all','All games']];
const kids=()=>document.documentElement.classList.contains('kids-mode');
const thumb=(id,big)=>'assets/thumbs-'+(big?'h':'w')+'/'+id.replace(/\.html$/,'')+'.webp';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let games=[],tab=0,list=[],cur=0,timer=null,touched=false;

function read(){
  const seen=new Set();
  games=$$('article.card').map((c,i)=>{const b=c.querySelector('[data-game]');if(!b)return null;const id=b.dataset.game;if(seen.has(id))return null;seen.add(id);
    if(kids()&&c.hasAttribute('data-violent'))return null;
    const cats=(c.dataset.categories||'').split(/\s+/);
    return{id,card:c,btn:b,i,title:(($('h3',c)||{}).textContent||id).trim(),genre:(($('.tags',c)||{}).textContent||'').trim(),
      desc:(($('p',c)||{}).textContent||'').trim(),cats,isNew:c.dataset.new==='1'||FRONT.includes(id),
      locked:c.classList.contains('premium-locked'),epic:c.classList.contains('epic-game')||cats.includes('epic3d'),stick:cats.includes('stick')}}).filter(Boolean);
  const r=id=>{const k=FRONT.indexOf(id);return k<0?999:k};
  games.sort((a,b)=>r(a.id)-r(b.id)||a.i-b.i);
}
function items(k){k=k||TABS[tab][0];
  if(k==='new')return games.filter(g=>g.isNew).slice(0,24);
  if(k==='all')return games;
  if(k==='itch')return games.filter(g=>ITCH[g.id]);
  if(k==='epic3d')return games.filter(g=>g.epic);
  if(k==='stick')return games.filter(g=>g.stick);
  if(k==='board')return games.filter(g=>g.cats.includes('board')||g.cats.includes('cards'));
  return games.filter(g=>g.cats.includes(k));}

function renderTabs(){const t=$('.rws-tabs',root);
  t.innerHTML=TABS.map(([k,l],i)=>{const n=items(k).length;return n?'<button type="button" role="tab" data-tab="'+i+'">'+esc(l)+'<small>'+n+'</small></button>':''}).join('');
  $$('[data-tab]',t).forEach(b=>b.setAttribute('aria-selected',+b.dataset.tab===tab?'true':'false'))}
function renderRail(){list=items();if(cur>=list.length)cur=0;
  $('.rws-track',root).innerHTML=list.map((g,i)=>'<button type="button" class="rws-tile" data-i="'+i+'" aria-label="'+esc(g.title)+'"><img loading="lazy" decoding="async" alt="" src="'+thumb(g.id)+'" onerror="this.style.visibility=\'hidden\'">'+(ITCH[g.id]?'<em class="it">itch.io</em>':'')+(g.locked?'<em class="lk">🔒 PREMIUM</em>':g.epic?'<em>EPIC</em>':g.isNew?'<em class="nw">NEW</em>':'')+'<b>'+esc(g.title)+'</b></button>').join('');
  feature(cur,true)}
function feature(i,quiet){const g=list[i];if(!g)return;cur=i;
  $$('.rws-tile',root).forEach(t=>t.classList.toggle('on',+t.dataset.i===i));
  const info=$('.rws-info',root);info.classList.remove('in');void info.offsetWidth;info.classList.add('in');
  $('.rws-chips',root).innerHTML=(g.isNew?'<span class="hot">NEW</span>':'')+(g.epic?'<span>EPIC &amp; 3D</span>':'')+(g.locked?'<span class="gold">🔒 PREMIUM</span>':'<span>FREE</span>')+(ITCH[g.id]?'<span class="itc">ALSO ON ITCH.IO</span>':'');
  const ib=$('.rws-itch',root);if(ITCH[g.id]){ib.href=ITCH[g.id];ib.hidden=false}else ib.hidden=true;
  $('.rws-title',root).textContent=g.title;
  $('.rws-genre',root).textContent=g.genre.replace(/\s*•\s*FREE\s*$/i,'');
  $('.rws-desc',root).textContent=g.desc.length>240?g.desc.slice(0,237).replace(/\s+\S*$/,'')+'…':g.desc;
  $('.rws-play',root).innerHTML=g.locked?'🔒 Unlock info':'▶&nbsp; Play now';
  const src=thumb(g.id,1),img=$('.rws-shot img',root),bg=$('.rws-bg',root);
  if(img.getAttribute('src')!==src){img.classList.add('swap');const n=new Image();n.onload=n.onerror=()=>{img.src=src;img.alt=g.title+' gameplay';img.classList.remove('swap')};n.src=src}
  bg.style.backgroundImage='url("'+src+'")';
  if(!quiet){const t=$('.rws-tile.on',root);if(t){const tr=$('.rws-track',root);tr.scrollTo({left:t.offsetLeft-tr.clientWidth/2+t.clientWidth/2,behavior:'smooth'})}}
}
function play(g){g=g||list[cur];if(g)g.btn.click()}
function stop(){touched=true;clearInterval(timer)}
function auto(){clearInterval(timer);if(touched||matchMedia('(prefers-reduced-motion:reduce)').matches)return;timer=setInterval(()=>{if(document.hidden||document.body.classList.contains('game-active'))return;const r=root.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;feature((cur+1)%list.length)},7000)}

function build(){
  root.innerHTML='<div class="rws-bg" aria-hidden="true"></div><div class="rws-in">'
  +'<div class="rws-head"><h1>Retro World <span>· '+((document.querySelector('.rw-game-count')||{}).textContent||games.length)+' free browser games · no download</span></h1></div>'
  +'<div class="rws-tabs" role="tablist" aria-label="Game categories"></div>'
  +'<div class="rws-main"><div class="rws-info"><div class="rws-chips"></div><h2 class="rws-title"></h2><div class="rws-genre"></div><p class="rws-desc"></p>'
  +'<div class="rws-btns"><button type="button" class="rws-play"></button><a class="rws-itch" target="_blank" rel="noopener" hidden>Get it on itch.io ↗</a><button type="button" class="rws-rand">🎲 Random game</button><a class="rws-all" href="#games">Browse all ↓</a></div></div>'
  +'<button type="button" class="rws-shot" aria-label="Play featured game"><img alt="" src=""><span class="rws-live">● NOW SHOWING</span></button></div>'
  +'<div class="rws-rail"><button type="button" class="rws-arr l" aria-label="Scroll left">‹</button><div class="rws-track"></div><button type="button" class="rws-arr r" aria-label="Scroll right">›</button></div>'
  +'</div>';
  root.addEventListener('click',e=>{
    const tb=e.target.closest('[data-tab]');if(tb){stop();$('.rws-tabs',root).dataset.cur=tb.dataset.tab;tab=+tb.dataset.tab;cur=0;$$('[data-tab]',root).forEach(b=>b.setAttribute('aria-selected',b===tb?'true':'false'));renderRail();$('.rws-track',root).scrollTo({left:0});return}
    const t=e.target.closest('.rws-tile');if(t){stop();const i=+t.dataset.i;if(i===cur&&e.detail!==0)play();else feature(i);return}
    if(e.target.closest('.rws-play,.rws-shot')){play();return}
    if(e.target.closest('.rws-rand')){const p=games.filter(g=>!g.locked);play(p[Math.floor(Math.random()*p.length)]);return}
    const a=e.target.closest('.rws-arr');if(a){stop();const tr=$('.rws-track',root);tr.scrollBy({left:(a.classList.contains('l')?-1:1)*tr.clientWidth*.8,behavior:'smooth'})}
  });
  root.addEventListener('keydown',e=>{const t=e.target.closest('.rws-tile');if(!t)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stop();const n=Math.max(0,Math.min(list.length-1,cur+(e.key==='ArrowRight'?1:-1)));feature(n);const nt=$('.rws-tile[data-i="'+n+'"]',root);if(nt)nt.focus({preventScroll:true})}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();stop();if(+t.dataset.i===cur)play();else feature(+t.dataset.i)}});
  root.addEventListener('focusin',e=>{if(e.target.closest('.rws-tile'))stop()});
  root.addEventListener('pointerdown',stop,{once:true});
}
function init(){read();build();renderTabs();renderRail();auto()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
addEventListener('rw-kids-change',()=>{read();renderTabs();renderRail()});
// nav link "EPIC & 3D" → open that tab
const HT={'#epic':'epic3d','#new':'new','#itch':'itch'};function hashTab(){const key=HT[location.hash];if(key==null)return;const k=TABS.findIndex(t=>t[0]===key);const b=$('[data-tab="'+k+'"]',root);if(b)b.click();root.scrollIntoView({behavior:'smooth',block:'start'})}
addEventListener('hashchange',hashTab);if(HT[location.hash]!=null)addEventListener('load',()=>setTimeout(hashTab,50));
})();

/* ---------- ⚙ settings: background colour + effect ---------- */
(()=>{
try{if(localStorage.getItem('rw_crt')==='1')document.documentElement.classList.add('rw-crt')}catch(e){}
const LBL={cyan:'#00e5ff',matrix:'#3dff7a',amber:'#ffb43d',purple:'#b06bff',red:'#ff4b64',ice:'#bfe9ff'};
function mount(){
  const panel=document.getElementById('rwA11y'),th=document.getElementById('themeSelect'),bg=document.getElementById('bgSelect');
  if(!panel||!th||!bg)return false;if(document.getElementById('rwBgSet'))return true;
  const sec=document.createElement('div');sec.id='rwBgSet';sec.className='rw-bgset';
  sec.innerHTML='<div class="rw-a11y-l">Background colour</div><div class="rw-swatches" role="radiogroup" aria-label="Background colour"></div><div class="rw-a11y-l">Background effect</div><div class="rw-fx" role="radiogroup" aria-label="Background effect"></div><label class="rw-sw"><input type="checkbox" data-crt><span><b>📺 Retro CRT effect</b><small>Old-TV scanlines over the site</small></span></label><label class="rw-sw"><input type="checkbox" data-ads><span><b>💛 Show ads</b><small data-ads-note>Ads keep Retro World free for everyone</small></span></label>';
  const h=panel.querySelector('.rw-a11y-h');(h?h.nextSibling:panel.firstChild)?panel.insertBefore(sec,h?h.nextSibling:panel.firstChild):panel.appendChild(sec);
  const sw=sec.querySelector('.rw-swatches'),fx=sec.querySelector('.rw-fx');
  function paint(){
    sw.innerHTML=[...th.options].map(o=>'<button type="button" role="radio" data-th="'+o.value+'" aria-checked="'+(o.value===th.value)+'" title="'+o.textContent.trim()+'" aria-label="'+o.textContent.trim()+'"><i style="background:'+(LBL[o.value]||'#888')+'"></i></button>').join('');
    fx.innerHTML=[...bg.options].filter(o=>!o.disabled&&!o.hidden).map(o=>'<button type="button" role="radio" data-bg="'+o.value+'" aria-checked="'+(o.value===bg.value)+'">'+o.textContent.trim().toLowerCase().replace(/(^|\s)\S/g,c=>c.toUpperCase())+'</button>').join('');
  }
  sec.addEventListener('click',e=>{const a=e.target.closest('[data-th]'),b=e.target.closest('[data-bg]');
    if(a){th.value=a.dataset.th;th.dispatchEvent(new Event('change',{bubbles:true}))}
    if(b){bg.value=b.dataset.bg;bg.dispatchEvent(new Event('change',{bubbles:true}))}
    if(a||b)setTimeout(paint,30)});
  const crt=sec.querySelector('[data-crt]');crt.checked=document.documentElement.classList.contains('rw-crt');
  crt.addEventListener('change',()=>{document.documentElement.classList.toggle('rw-crt',crt.checked);try{localStorage.setItem('rw_crt',crt.checked?'1':'0')}catch(e){}});
  const ads=sec.querySelector('[data-ads]'),adsNote=sec.querySelector('[data-ads-note]');
  if(/RetroWorldApp/.test(navigator.userAgent)){ads.closest('label').hidden=true}
  const left=()=>{const t=Math.max(1,Math.ceil(((window.RW_ADS_OFF_UNTIL||0)-Date.now())/60000)),h=Math.floor(t/60),m=t%60;return h?h+'h'+(m?' '+m+'m':''):m+' min'};
  const paintAds=()=>{ads.checked=!window.RW_ADS_OFF;adsNote.textContent=window.RW_ADS_OFF?'Ad-free for '+left()+' · ads come back on by themselves':'Ads keep Retro World free for everyone'};
  paintAds();
  ads.addEventListener('change',()=>{
    if(!ads.checked){ads.checked=true;askAdsOff(()=>{setAds(false);paintAds()});return}
    setAds(true);adsNote.textContent=document.querySelector('script[src*="adsbygoogle"]')?'Thank you for supporting Retro World! 💛':'Thank you! 💛 Ads return the next time the page loads'});
  window.addEventListener('rw-ads-change',paintAds);
  setInterval(()=>{if(window.RW_ADS_OFF&&!panel.hidden)paintAds()},30000);
  new MutationObserver(()=>{if(!panel.hidden)paint()}).observe(panel,{attributes:true,attributeFilter:['hidden']});
  paint();return true}
if(!mount()){let n=0;const t=setInterval(()=>{if(mount()||++n>40)clearInterval(t)},250)}
})();

/* ---------- Ads preference: asks nicely before switching ads off ---------- */
function setAds(on){
  const until=on?0:Date.now()+(window.RW_ADS_OFF_MS||18e6);
  window.RW_ADS_OFF=!on;window.RW_ADS_OFF_UNTIL=until;
  try{on?localStorage.removeItem('rw_ads_off_until'):localStorage.setItem('rw_ads_off_until',String(until))}catch(e){}
  document.documentElement.classList.toggle('rw-ads-off',!on);
  if(!on){window.RW_NO_ADS=true;document.documentElement.style.setProperty('--rw-ad-top','0px');document.documentElement.style.setProperty('--rw-ad-bot','0px')}
  scheduleAdsBack();
  try{window.dispatchEvent(new Event('rw-ads-change'))}catch(e){}
}
/* The 5-hour ad-free break ends by itself, even if the page stays open */
let adsBackTimer=0;
function scheduleAdsBack(){
  clearTimeout(adsBackTimer);
  if(!window.RW_ADS_OFF)return;
  const ms=(window.RW_ADS_OFF_UNTIL||0)-Date.now();
  adsBackTimer=setTimeout(()=>{
    setAds(true);
    window.RW_NO_ADS=/RetroWorldApp/.test(navigator.userAgent);
    if(!window.RW_NO_ADS&&!window.RETROWORLD_TV_DEVICE&&!document.querySelector('script[src*="adsbygoogle"]')){const a=document.createElement('script');a.async=true;a.crossOrigin='anonymous';a.src='https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';document.head.appendChild(a)}
  },Math.max(1000,Math.min(ms,2147483000)));
}
scheduleAdsBack();
function askAdsOff(onConfirm){
  if(document.getElementById('rwAdsAsk'))return;
  const m=document.createElement('div');m.id='rwAdsAsk';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','rwAdsAskT');
  m.innerHTML='<div class="rw-adsask-card"><div class="rw-adsask-ico">💛</div><h3 id="rwAdsAskT">Please consider leaving ads on</h3><p>We run Retro World with ads to keep it <b>free for you</b>. They pay for hosting and help us make new games, so please consider leaving them on.</p><p class="rw-adsask-small">Need a break? You can go ad-free for <b>5 hours</b>. After that, ads come back on by themselves.</p><div class="rw-adsask-btns"><button type="button" class="rw-adsask-keep">Keep ads on 💛</button><button type="button" class="rw-adsask-off">Go ad-free for 5 hours</button></div></div>';
  document.body.appendChild(m);
  // keep the ⚙ menu open behind the dialog (it closes on outside clicks)
  ['pointerdown','mousedown','touchstart','click'].forEach(ev=>m.addEventListener(ev,e=>e.stopPropagation()));
  const keep=m.querySelector('.rw-adsask-keep'),close=()=>{m.remove();document.removeEventListener('keydown',esc)},esc=e=>{if(e.key==='Escape')close()};
  keep.addEventListener('click',close);
  m.querySelector('.rw-adsask-off').addEventListener('click',()=>{close();onConfirm()});
  m.addEventListener('click',e=>{if(e.target===m)close()});
  document.addEventListener('keydown',esc);keep.focus();
}
