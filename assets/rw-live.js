/* RETRO WORLD — view counter (Supabase).
   • +1 per browser session via rpc rw_hit_view(), from whichever page the visitor lands on.
     Counting never depends on the page layout, so a redesign can't switch it off again.
   • The total is shown in any element with [data-rw-views] (site footer, mobile home footer). */
(function () {
  'use strict';
  if (window.RWLive) return;
  var URL_ = 'https://boyllgyfvdtdxmfmpxks.supabase.co', KEY = 'sb_publishable_aCaqIVUczjqoKeCCV62A4g_6B7gBE2l';
  var HIT = 'rw_view_hit_v2', total = -1;

  function rpc(fn) {
    return fetch(URL_ + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}', cache: 'no-store', keepalive: true })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (v) { var n = parseInt(v, 10); if (!isFinite(n)) throw new Error('bad'); return n; });
  }
  function paint() {
    if (total < 0) return;
    var t = '◉ ' + total.toLocaleString('en-GB') + ' views';
    document.querySelectorAll('[data-rw-views]').forEach(function (e) { if (e.textContent !== t) e.textContent = t; });
  }
  function set(n) { if (n >= total) { total = n; paint(); } }

  function run() {
    var first = false;
    try { first = !sessionStorage.getItem(HIT); } catch (e) {}
    if (navigator.webdriver) first = false;               // automated tests are not visitors
    (first ? rpc('rw_hit_view').then(function (n) { try { sessionStorage.setItem(HIT, '1'); } catch (e) {} return n; }) : rpc('rw_get_views')).then(set).catch(function () {});
    // the mobile home is re-drawn when you change tabs: fill in the number again
    var mob = document.body && new MutationObserver(function () { paint(); });
    if (mob) setTimeout(function () { var m = document.getElementById('rwMob'); if (m) mob.observe(m, { childList: true, subtree: true }); paint(); }, 1500);
  }
  window.RWLive = { set: set };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
