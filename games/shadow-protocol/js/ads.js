'use strict';
/* ===== SHADOW PROTOCOL :: ads — Android app only =====
   The Android app (shadow-protocol-app) exposes window.SPNative, which runs Unity LevelPlay ads.
   On the website there is no SPNative, so everything here is switched off and the game is unchanged.
   - Interstitial: only between missions (when leaving the results / "operative down" screen),
     never during play. The app decides how often (it skips the first one each session and spaces them out).
   - Rewarded: an optional "watch an ad to double your credits" button on the results screen. */
const SPAds = {
  on: (() => { try { return !!(window.SPNative && SPNative.adsEnabled()); } catch (e) { return false; } })(),
  next: null, onReward: null,
  rewardedReady() { try { return this.on && SPNative.rewardedReady(); } catch (e) { return false; } },
  // run fn after an interstitial if one is due, otherwise straight away
  gate(fn) {
    if (!this.on) return fn();
    this.next = fn; let shown = false;
    try { shown = SPNative.maybeInterstitial(); } catch (e) { }
    if (!shown) this.done();
  },
  done() { const f = this.next; this.next = null; this.audio(true); if (f) f(); },   // called by the app when the ad closes
  reward(fn) {
    this.onReward = fn; let shown = false;
    try { shown = SPNative.showRewarded(); } catch (e) { }
    if (!shown) this.rewarded(false);
  },
  rewarded(ok) { const f = this.onReward; this.onReward = null; this.audio(true); if (f) f(!!ok); }, // called by the app
  audio(on) { try { if (Snd.ctx) on ? Snd.ctx.resume() : Snd.ctx.suspend(); } catch (e) { } },
  privacy() { try { SPNative.adPrivacy(); } catch (e) { } }
};
window.SPAds = SPAds;
