/* Retro World: friendly "you're leaving" warning for links to itch.io and APKPure.
   Shown every time, so children (and grown-ups) know they're heading to another website. */
(function () {
  'use strict';
  var SITES = [
    { test: /(^|\.)itch\.io$/i, name: 'itch.io', note: 'itch.io is a big indie game store. It also has games and content that are not suitable for children.' },
    { test: /(^|\.)apkpure\.com$/i, name: 'APKPure', note: 'APKPure is an app store for Android. It shows its own ads and lots of apps that we have not checked.' }
  ];
  function siteFor(a) {
    try {
      var u = new URL(a.href, location.href);
      for (var i = 0; i < SITES.length; i++) if (SITES[i].test.test(u.hostname)) return SITES[i];
    } catch (e) {}
    return null;
  }
  var css = '#rwLeave{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(4,6,14,.78);backdrop-filter:blur(3px);font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '#rwLeave .box{max-width:440px;width:100%;background:#12152a;color:#eef0ff;border:2px solid #36f2ff;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.6);padding:24px 22px 20px;text-align:center}' +
    '#rwLeave .ico{font-size:40px;line-height:1;margin-bottom:8px}#rwLeave h2{margin:0 0 10px;font-size:21px;letter-spacing:.02em}' +
    '#rwLeave p{margin:0 0 10px;font-size:15px;line-height:1.5;color:#cfd3ee}#rwLeave .kid{background:#1d2140;border-radius:10px;padding:10px 12px;color:#ffe08a;font-weight:600}' +
    '#rwLeave .row{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px}' +
    '#rwLeave button,#rwLeave a.go{font:inherit;font-weight:700;font-size:15px;border-radius:10px;padding:12px 18px;cursor:pointer;text-decoration:none;min-width:150px}' +
    '#rwLeave .stay{background:#36f2ff;color:#04121a;border:0}#rwLeave a.go{background:transparent;color:#eef0ff;border:2px solid #5a5f8a}' +
    '#rwLeave a.go:hover{border-color:#eef0ff}#rwLeave .stay:focus-visible,#rwLeave a.go:focus-visible{outline:3px solid #ffe08a;outline-offset:2px}';
  var lastFocus = null;
  function close() {
    var d = document.getElementById('rwLeave');
    if (d) d.remove();
    document.removeEventListener('keydown', onKey, true);
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (e) {}
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }
  function warn(a, site) {
    close();
    lastFocus = document.activeElement;
    if (!document.getElementById('rwLeaveCss')) {
      var st = document.createElement('style'); st.id = 'rwLeaveCss'; st.textContent = css; document.head.appendChild(st);
    }
    var d = document.createElement('div');
    d.id = 'rwLeave';
    d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'rwLeaveT');
    d.innerHTML = '<div class="box"><div class="ico">🚪</div><h2 id="rwLeaveT">You’re leaving Retro World</h2>' +
      '<p>This link opens <b></b>, a separate website that we don’t run.</p><p class="note"></p>' +
      '<p class="kid">👋 Kids: please ask a parent or grown-up before you continue.</p>' +
      '<div class="row"><button type="button" class="stay">Stay on Retro World</button><a class="go" rel="noopener">Continue ↗</a></div></div>';
    d.querySelector('b').textContent = site.name;
    d.querySelector('.note').textContent = site.note;
    var go = d.querySelector('a.go');
    go.href = a.href;
    go.dataset.rwOk = '1';
    go.textContent = 'Continue to ' + site.name + ' ↗';
    go.target = '_blank';
    go.addEventListener('click', function () { setTimeout(close, 0); });
    d.querySelector('.stay').addEventListener('click', close);
    d.addEventListener('click', function (e) { if (e.target === d) close(); });
    document.body.appendChild(d);
    document.addEventListener('keydown', onKey, true);
    d.querySelector('.stay').focus();
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button > 0) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || a.dataset.rwOk) return;
    var site = siteFor(a);
    if (!site) return;
    e.preventDefault();
    e.stopPropagation();
    warn(a, site);
  }, true);
})();
