/* RETRO WORLD: inside the Retro World player, hide a game's own mute / pause / fullscreen
   buttons (the site's player bar already has them) and let the site's pause button drive the
   game's own pause. Does nothing when the game is opened on its own.
   <script src="../rw-tidy.js" data-hide="#sound,#fullscreen" data-pause="#pause"></script>
   data-auto  = also hide icon-only buttons whose aria-label is about mute / music / sound / pause */
(function(){
  var me=document.currentScript;
  try{if(window.parent===window)return}catch(e){}
  var HIDE=(me&&me.getAttribute('data-hide'))||'', PAUSE=(me&&me.getAttribute('data-pause'))||'', AUTO=!!(me&&me.hasAttribute('data-auto'));
  var AUD=/^(un)?mute\b|^toggle (music|sound|audio|sfx)|^(music|sound|audio|sfx)\b/i, PAU=/^(pause|resume)\b/i;

  // PlusGames keep one shared audio setting: turn sound back on, the site's mute button handles muting now
  try{var K='crownstone_audio_prefs_v1',p=JSON.parse(localStorage.getItem(K)||'null');
    if(p&&(p.muted||p.musicEnabled===false||p.sfxEnabled===false)){p.muted=false;p.musicEnabled=true;p.sfxEnabled=true;localStorage.setItem(K,JSON.stringify(p))}}catch(e){}

  var st=document.createElement('style');
  st.textContent=(HIDE?HIDE+'{display:none!important}':'')+'[data-rw-hide]{display:none!important}';
  (document.head||document.documentElement).appendChild(st);

  var vis=function(el){return !!(el&&el.getClientRects().length)};
  var txt=function(el){return (el.textContent||'').replace(/\s+/g,' ').trim()};
  var fixedSound=false;

  function scan(){
    if(AUTO)document.querySelectorAll('button[aria-label]:not([data-rw-hide])').forEach(function(b){
      var l=b.getAttribute('aria-label')||'';if(txt(b))return; // icon-only buttons only
      if(AUD.test(l)){b.setAttribute('data-rw-hide','');if(/^unmute/i.test(l))b.click()}
      else if(PAU.test(l)){b.setAttribute('data-rw-hide','');b.setAttribute('data-rw-pause','')}
    });
    if(!fixedSound&&HIDE&&document.readyState!=='loading'){fixedSound=true;
      try{document.querySelectorAll(HIDE).forEach(function(b){
        var l=(b.getAttribute('aria-label')||'')+' '+txt(b);
        if(/sound|audio|music|mute/i.test(l)&&(b.getAttribute('aria-pressed')==='false'||/\boff\b|^unmute/i.test(txt(b))))b.click();
      })}catch(e){}}
  }
  function pauseBtn(){var b=PAUSE?document.querySelector(PAUSE):null;return b||document.querySelector('button[data-rw-pause]')}
  function resumeBtn(){var r=null;document.querySelectorAll('button').forEach(function(b){if(!r&&/^resume\b/i.test(txt(b))&&vis(b))r=b});return r}
  var last='';
  function tell(force){
    var paused=!!resumeBtn(), ok=!!pauseBtn()||paused, k=paused+'|'+ok+'|'+location.href;
    if(!force&&k===last)return;last=k;
    try{parent.postMessage({source:'retro-world-boost',type:'state',paused:paused,href:ok?location.href:'about:none'},'*')}catch(e){}
  }
  addEventListener('message',function(e){var d=e.data;if(!d||d.source!=='retro-world'||d.type!=='rw-cmd')return;
    if(d.cmd==='hello')tell(true);
    if(d.cmd==='pause'){var want=typeof d.value==='boolean'?d.value:!resumeBtn();
      if(want&&!resumeBtn()){var p=pauseBtn();if(p)p.click()}
      else if(!want){var r=resumeBtn();if(r)r.click()}
      setTimeout(function(){tell(true)},120);setTimeout(function(){tell(true)},500)}
  });
  var q=0;function tick(){q=0;scan();tell()}
  function start(){scan();tell(true);new MutationObserver(function(){if(!q)q=setTimeout(tick,200)}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','aria-label','style']})}
  if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
})();
