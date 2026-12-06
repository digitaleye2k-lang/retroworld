/* RETRO WORLD — home spotlight (console-style featured game + category rail) */
(()=>{
'use strict';
const root=document.getElementById('rwSpot');if(!root)return;
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const FRONT=['neon-runner.html','crownstone.html','quetzal.html','opal-lagoon.html','astra-bounce.html','jade-dynasty.html','ricochet-nova.html','royal-ludo.html','beat-up-mafia.html','gun-fu.html','kitty-climb.html','rail-rush.html','dead-ground.html','stick-ops.html','shadow-protocol.html','neon-rift.html','apex-rally.html','breakout-45.html','ghostblade.html','stick-fury.html','jungle-gunship.html','hellbyte-93.html','sandblade-1990.html','block-rig-3d.html','lonely-universe.html','raptor-run.html'];
const ITCH={'gun-fu.html':'https://digitaleye2k.itch.io/beat-up-mafia-10','beat-up-mafia.html':'https://digitaleye2k.itch.io/beat-up-mafia','block-rig.html':'https://digitaleye2k.itch.io/block-rig-2d-3d','block-rig-3d.html':'https://digitaleye2k.itch.io/block-rig-2d-3d','neon-rift.html':'https://digitaleye2k.itch.io/neon-rift'};
const TABS=[['new',"What's new"],['itch','On itch.io'],['epic3d','Epic & 3D'],['stick','Stick Mania'],['arcade','Arcade'],['shooter','Shooters'],['puzzle','Puzzle'],['driving','Racing'],['sports','Sports'],['platform','Platform'],['board','Board & cards'],['space','Space'],['all','All games']];
const kids=()=>document.documentElement.classList.contains('kids-mode');
const thumb=id=>id==='beat-up-mafia.html'?'games/beat-up-mafia/preview.jpg':'assets/thumbs/'+id.replace(/\.html$/,'')+'.jpg';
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
  const src=thumb(g.id),img=$('.rws-shot img',root),bg=$('.rws-bg',root);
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
  sec.innerHTML='<div class="rw-a11y-l">Background colour</div><div class="rw-swatches" role="radiogroup" aria-label="Background colour"></div><div class="rw-a11y-l">Background effect</div><div class="rw-fx" role="radiogroup" aria-label="Background effect"></div><label class="rw-sw"><input type="checkbox" data-crt><span><b>📺 Retro CRT effect</b><small>Old-TV scanlines over the site</small></span></label>';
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
  new MutationObserver(()=>{if(!panel.hidden)paint()}).observe(panel,{attributes:true,attributeFilter:['hidden']});
  paint();return true}
if(!mount()){let n=0;const t=setInterval(()=>{if(mount()||++n>40)clearInterval(t)},250)}
})();
