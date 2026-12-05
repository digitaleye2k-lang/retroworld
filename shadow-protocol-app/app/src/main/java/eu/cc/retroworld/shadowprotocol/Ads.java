package eu.cc.retroworld.shadowprotocol;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.webkit.WebView;

import com.unity3d.mediation.LevelPlay;
import com.unity3d.mediation.LevelPlayAdError;
import com.unity3d.mediation.LevelPlayAdInfo;
import com.unity3d.mediation.LevelPlayConfiguration;
import com.unity3d.mediation.LevelPlayInitError;
import com.unity3d.mediation.LevelPlayInitListener;
import com.unity3d.mediation.LevelPlayInitRequest;
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAd;
import com.unity3d.mediation.interstitial.LevelPlayInterstitialAdListener;
import com.unity3d.mediation.rewarded.LevelPlayReward;
import com.unity3d.mediation.rewarded.LevelPlayRewardedAd;
import com.unity3d.mediation.rewarded.LevelPlayRewardedAdListener;

/**
 * Unity LevelPlay ads for Shadow Protocol.
 * - Interstitial: only between missions, never in the first transition of a session,
 *   and at least MIN_GAP_MS apart (any ad, including rewarded, resets the timer).
 * - Rewarded (optional): "watch an ad to double your credits" on the results screen.
 * The game talks to this through MainActivity's SPNative bridge; replies go to window.SPAds.
 * With no internet the game simply plays without ads.
 */
class Ads {
    private static final long MIN_GAP_MS = 150_000;   // 2.5 minutes between ads
    private static final int SKIP_FIRST = 1;           // no ad on the first mission end of a session

    private final Activity act;
    private final WebView web;
    private final SharedPreferences prefs;
    private final Handler ui = new Handler(Looper.getMainLooper());

    private LevelPlayInterstitialAd inter;
    private LevelPlayRewardedAd rew;
    private volatile boolean interReady, rewReady, started;
    private volatile long lastAdAt = 0;
    private volatile int transitions = 0;
    private boolean rewardEarned, rewardPending;
    private int initTries = 0;

    Ads(Activity act, WebView web, SharedPreferences prefs) {
        this.act = act; this.web = web; this.prefs = prefs;
    }

    boolean enabled() { return !BuildConfig.LP_APP_KEY.isEmpty() && !BuildConfig.LP_INTERSTITIAL.isEmpty(); }
    boolean rewardedReady() { return rewReady; }

    /** First launch asks about personalised ads, then starts LevelPlay. */
    void start() {
        if (!enabled() || started) return;
        if (!prefs.contains("ads_consent")) askConsent(true); else init();
    }

    void askConsent(boolean thenInit) {
        ui.post(() -> {
            if (act.isFinishing()) return;
            new AlertDialog.Builder(act, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                    .setTitle("Ads in Shadow Protocol")
                    .setMessage("Shadow Protocol is free and shows a short ad now and then between missions — never during play.\n\n"
                            + "May our ad partners (Unity LevelPlay, Unity Ads and Google AdMob) use your device's advertising ID to show ads that suit you? "
                            + "If you say no, you'll still see ads, but they won't be personalised.\n\n"
                            + "You can change this any time in Settings → Ad privacy.")
                    .setCancelable(false)
                    .setPositiveButton("Personalised ads", (d, w) -> { save(true); if (thenInit) init(); else applyConsent(); })
                    .setNegativeButton("Non-personalised", (d, w) -> { save(false); if (thenInit) init(); else applyConsent(); })
                    .show();
        });
    }

    private void save(boolean ok) { prefs.edit().putBoolean("ads_consent", ok).apply(); }

    /** Passes the player's choice to LevelPlay. Uses the 9.5+ API when present, else the older one. */
    private void applyConsent() {
        boolean ok = prefs.getBoolean("ads_consent", false);
        try {
            Class<?> c = Class.forName("com.unity3d.mediation.LevelPlayPrivacySettings");
            c.getMethod("setGDPRConsent", boolean.class).invoke(null, ok);
            return;
        } catch (Throwable ignored) { }
        try { LevelPlay.class.getMethod("setConsent", boolean.class).invoke(null, ok); } catch (Throwable ignored) { }
    }

    private void init() {
        started = true;
        applyConsent();
        LevelPlayInitRequest req = new LevelPlayInitRequest.Builder(BuildConfig.LP_APP_KEY).build();
        LevelPlay.init(act, req, new LevelPlayInitListener() {
            @Override public void onInitSuccess(LevelPlayConfiguration configuration) { ui.post(Ads.this::createAds); }
            @Override public void onInitFailed(LevelPlayInitError error) {
                // usually no internet: try again later, a few times
                if (++initTries <= 5) ui.postDelayed(Ads.this::init, 60_000L * initTries);
            }
        });
    }

    private void createAds() {
        inter = new LevelPlayInterstitialAd(BuildConfig.LP_INTERSTITIAL);
        inter.setListener(new LevelPlayInterstitialAdListener() {
            @Override public void onAdLoaded(LevelPlayAdInfo info) { interReady = true; }
            @Override public void onAdLoadFailed(LevelPlayAdError error) { interReady = false; ui.postDelayed(() -> inter.loadAd(), 45_000); }
            @Override public void onAdDisplayed(LevelPlayAdInfo info) { interReady = false; lastAdAt = now(); js("SPAds.audio(false)"); }
            @Override public void onAdDisplayFailed(LevelPlayAdError error, LevelPlayAdInfo info) { interReady = false; js("SPAds.done()"); inter.loadAd(); }
            @Override public void onAdClicked(LevelPlayAdInfo info) { }
            @Override public void onAdClosed(LevelPlayAdInfo info) { lastAdAt = now(); js("SPAds.done()"); inter.loadAd(); }
            @Override public void onAdInfoChanged(LevelPlayAdInfo info) { }
        });
        inter.loadAd();

        if (!BuildConfig.LP_REWARDED.isEmpty()) {
            rew = new LevelPlayRewardedAd(BuildConfig.LP_REWARDED);
            rew.setListener(new LevelPlayRewardedAdListener() {
                @Override public void onAdLoaded(LevelPlayAdInfo info) { rewReady = true; }
                @Override public void onAdLoadFailed(LevelPlayAdError error) { rewReady = false; ui.postDelayed(() -> rew.loadAd(), 45_000); }
                @Override public void onAdDisplayed(LevelPlayAdInfo info) { rewReady = false; lastAdAt = now(); js("SPAds.audio(false)"); }
                @Override public void onAdDisplayFailed(LevelPlayAdError error, LevelPlayAdInfo info) { rewReady = false; finishReward(); rew.loadAd(); }
                @Override public void onAdClicked(LevelPlayAdInfo info) { }
                @Override public void onAdRewarded(LevelPlayReward reward, LevelPlayAdInfo info) { rewardEarned = true; }
                // the reward callback can arrive just after the close, so wait a moment before answering the game
                @Override public void onAdClosed(LevelPlayAdInfo info) { lastAdAt = now(); ui.postDelayed(Ads.this::finishReward, 600); rew.loadAd(); }
                @Override public void onAdInfoChanged(LevelPlayAdInfo info) { }
            });
            rew.loadAd();
        }
    }

    /** Called by the game when the player leaves a results / defeat screen. True = an ad is showing. */
    boolean maybeInterstitial() {
        transitions++;
        if (!interReady || inter == null) return false;
        if (transitions <= SKIP_FIRST) return false;
        if (now() - lastAdAt < MIN_GAP_MS) return false;
        interReady = false;
        ui.post(() -> {
            if (inter != null && inter.isAdReady()) inter.showAd(act);
            else js("SPAds.done()");
        });
        return true;
    }

    boolean showRewarded() {
        if (!rewReady || rew == null) return false;
        rewReady = false; rewardEarned = false; rewardPending = true;
        ui.post(() -> {
            if (rew != null && rew.isAdReady()) rew.showAd(act);
            else finishReward();
        });
        return true;
    }

    private void finishReward() {
        if (!rewardPending) return;
        rewardPending = false;
        js("SPAds.rewarded(" + rewardEarned + ")");
        rewardEarned = false;
    }

    private void js(String code) {
        ui.post(() -> web.evaluateJavascript("try{" + code + "}catch(e){}", null));
    }

    private static long now() { return System.currentTimeMillis(); }
}
