/* RETRO WORLD — small ad-blocker bar.
   Never blocks the page: it appears once, after the visitor has finished a first game, and stays away for a week when closed. */
(function () {
  'use strict';
  if (window.RETROWORLD_TV_DEVICE || window.RW_NO_ADS) return;
  var KEY = 'rw_adblock_bar', WEEK = 6048e5;
  try { if (Date.now() - (+localStorage.getItem(KEY) || 0) < WEEK) return; } catch (e) {}

  function baitBlocked() {
    var b = document.createElement('div');
    b.className = 'adsbox ad-banner ad-placement pub_300x250 textads banner-ads';
    b.setAttribute('aria-hidden', 'true');
    b.style.cssText = 'position:absolute;left:-9999px;top:-9999px;width:2px;height:2px;';
    b.innerHTML = '&nbsp;';
    document.body.appendChild(b);
    return new Promise(function (res) {
      setTimeout(function () {
        var cs = window.getComputedStyle(b);
        var blocked = !b.parentNode || b.offsetHeight === 0 || cs.display === 'none' || cs.visibility === 'hidden';
        if (b.parentNode) b.parentNode.removeChild(b);
        res(blocked);
      }, 250);
    });
  }

  function scriptBlocked() {
    if (!window.fetch || navigator.onLine === false) return Promise.resolve(false);
    return fetch('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7935805760564580', { method: 'HEAD', mode: 'no-cors', cache: 'no-store' })
      .then(function () { return false; }, function () { return true; });
  }

  function show() {
    if (document.getElementById('rwAdblock')) return;
    var st = document.createElement('style');
    st.textContent =
      '#rwAdblock{position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:900;width:min(560px,calc(100% - 24px));box-sizing:border-box;display:flex;align-items:center;gap:12px;padding:11px 12px 11px 16px;background:#12162bf2;border:1px solid #39406e;border-radius:14px;color:#e6e9f8;font:14px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px #0009}' +
      'body.game-active #rwAdblock{display:none}' +
      'body.rw-mobile #rwAdblock{bottom:calc(84px + env(safe-area-inset-bottom,0px))}' +
      '#rwAdblock p{margin:0;flex:1}' +
      '#rwAdblock button{flex:none;min-width:44px;min-height:44px;border:0;border-radius:10px;background:#7af0d2;color:#08131a;font:700 14px system-ui,sans-serif;cursor:pointer;padding:0 14px}' +
      '#rwAdblock button:focus-visible{outline:3px solid #7af;outline-offset:2px}';
    document.head.appendChild(st);
    var o = document.createElement('div');
    o.id = 'rwAdblock'; o.setAttribute('role', 'status');
    o.innerHTML = '<p>Enjoying the games? Ads keep Retro World free. Please consider allowing them on this site.</p><button type="button">OK</button>';
    document.body.appendChild(o);
    var nt = document.getElementById('rwNotice');       // sit above the cookie notice, not under it
    if (nt && nt.offsetHeight) o.style.bottom = Math.max(innerHeight - nt.getBoundingClientRect().top + 10, 12) + 'px';
    o.querySelector('button').onclick = function () { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} o.remove(); };
  }

  function run() {
    Promise.all([baitBlocked(), scriptBlocked()]).then(function (r) { if (r[0] || r[1]) show(); });
  }
  function watch() {
    var played = false, mo = new MutationObserver(function () {
      var on = document.body.classList.contains('game-active');
      if (on) played = true;
      else if (played) { mo.disconnect(); setTimeout(run, 1200); }
    });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  window.RWAdblock = { show: show };
})();
