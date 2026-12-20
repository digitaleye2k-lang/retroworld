package eu.cc.retroworld;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.graphics.Bitmap;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.content.res.Configuration;
import android.os.Handler;
import android.os.Looper;
import android.webkit.RenderProcessGoneDetail;
import android.util.DisplayMetrics;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdLoader;
import com.google.android.gms.ads.nativead.MediaView;
import com.google.android.gms.ads.nativead.NativeAd;
import com.google.android.gms.ads.nativead.NativeAdOptions;
import com.google.android.gms.ads.nativead.NativeAdView;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.view.Gravity;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.TextView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.util.concurrent.atomic.AtomicBoolean;
import android.widget.Toast;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

/** Retro World — opens the site in Mobile Mode, full screen, as an app. */
public class MainActivity extends Activity {
    private static final String HOME = "https://retroworld.eu.cc/?view=mobile&app=1";
    private static final String VERSION = BuildConfig.VERSION_NAME;
    private SharedPreferences prefs;
    private boolean immersiveOn = true;
    private static final int FILE_REQ = 7;
    private WebView web;
    private FrameLayout root;
    private View customView;
    private WebChromeClient.CustomViewCallback customCb;
    private ValueCallback<Uri[]> filePathCb;
    private long lastBack = 0;
    // ---- AdMob ----
    private FrameLayout banner;      // holder for the native ad card
    private NativeAdView nativeView;
    private NativeAd nativeAd;
    private TextView nHead, nBody;
    private Button nCta;
    private ImageView nIcon;
    private MediaView nMedia;
    private long lastNative = 0;
    private InterstitialAd interstitial;
    private final AtomicBoolean adsStarted = new AtomicBoolean(false);
    private final Handler h = new Handler(Looper.getMainLooper());
    private boolean polling = false, paused = false;
    private boolean inGame = false;
    private long gameStart = 0, lastInterstitial = 0;
    private OnBackInvokedCallback backCb;

    @SuppressLint({"SetJavaScriptEnabled"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        prefs = getSharedPreferences("rw_app", MODE_PRIVATE);
        immersiveOn = prefs.getBoolean("immersive", true);
        if (prefs.getBoolean("keepOn", true)) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyOrientation(prefs.getString("orient", "auto"));
        root = new FrameLayout(this);
        root.setBackgroundColor(0xFF121316);
        web = new WebView(this);
        LinearLayout col = new LinearLayout(this);
        col.setOrientation(LinearLayout.VERTICAL);
        col.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f));
        banner = new FrameLayout(this);
        buildNativeView();
        banner.setVisibility(View.GONE);
        col.addView(banner, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(col, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        wasLarge = largeScreen();
        sizeBanner();
        // Android 15+ draws apps edge to edge: keep the page clear of the status bar, navigation bar and camera cutout
        root.setOnApplyWindowInsetsListener((v, ins) -> {
            int l, t, r, bt;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                l = i.left; t = i.top; r = i.right; bt = i.bottom;
            } else { l = ins.getSystemWindowInsetLeft(); t = ins.getSystemWindowInsetTop(); r = ins.getSystemWindowInsetRight(); bt = ins.getSystemWindowInsetBottom(); }
            v.setPadding(l, t, r, bt);
            return ins;
        });
        // Android 13+ (and required on Android 16): back gestures go through OnBackInvokedDispatcher
        if (Build.VERSION.SDK_INT >= 33) {
            backCb = this::handleBack;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCb);
        }

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setUserAgentString(s.getUserAgentString() + " RetroWorldApp/" + VERSION);
        s.setTextZoom(prefs.getInt("textZoom", 100));
        web.addJavascriptInterface(new Bridge(), "RWNative");
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.setBackgroundColor(0xFF121316);
        // the site shows AdSense ads: register this WebView with the Google Mobile Ads SDK (WebView API for Ads)
        try { MobileAds.registerWebView(web); } catch (Throwable ignored) { }
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                String h = u.getHost() == null ? "" : u.getHost();
                if (h.endsWith("retroworld.eu.cc") || h.endsWith("digitaleye2k-lang.github.io")) return false;
                if ("https".equals(u.getScheme()) && (h.contains("google") || h.contains("doubleclick") || h.contains("googlesyndication"))) return false; // ads/frames
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception e) { }
                return true;
            }
            /** The WebView renderer can be killed by Android when memory runs low (big 3D games). Rebuild instead of crashing the app. */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                try { root.removeAllViews(); v.destroy(); } catch (Throwable ignored) { }
                web = null;
                h.removeCallbacksAndMessages(null);
                recreate();
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) {
                    v.loadData("<html><body style='margin:0;background:#121316;color:#e8eaed;font-family:sans-serif;display:grid;place-items:center;height:100vh;text-align:center'>"
                        + "<div><div style='font-size:64px'>📡</div><h2>No connection</h2><p style='color:#9aa0a6'>Retro World needs internet to load games.</p>"
                        + "<a href='" + HOME + "' style='display:inline-block;margin-top:14px;padding:12px 28px;border-radius:24px;background:#7bd88f;color:#00391a;text-decoration:none;font-weight:700'>Try again</a></div></body></html>", "text/html", "UTF-8");
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onShowCustomView(View v, CustomViewCallback cb) {
                if (customView != null) { cb.onCustomViewHidden(); return; }
                customView = v; customCb = cb;
                root.addView(v, new FrameLayout.LayoutParams(-1, -1));
                web.setVisibility(View.GONE);
            }
            @Override public void onHideCustomView() {
                if (customView == null) return;
                root.removeView(customView); customView = null; web.setVisibility(View.VISIBLE);
                if (customCb != null) customCb.onCustomViewHidden();
            }
            @Override public void onPermissionRequest(PermissionRequest r) { r.deny(); }
            @Override public boolean onShowFileChooser(WebView w, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (filePathCb != null) filePathCb.onReceiveValue(null);
                filePathCb = cb;
                try { startActivityForResult(p.createIntent(), FILE_REQ); }
                catch (Exception e) { filePathCb = null; return false; }
                return true;
            }
        });
        web.setDownloadListener((url, ua, cd, mime, len) -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
            catch (Exception e) { Toast.makeText(this, "Download not supported here", Toast.LENGTH_SHORT).show(); }
        });
        immersive();
        startAdsWithConsent();
        if (b != null) web.restoreState(b); else web.loadUrl(HOME);
    }

    // ---------- AdMob: consent (UMP) -> init -> adaptive banner + occasional interstitial ----------
    private void startAdsWithConsent() {
        final ConsentInformation ci = UserMessagingPlatform.getConsentInformation(this);
        ci.requestConsentInfoUpdate(this, new ConsentRequestParameters.Builder().build(),
            () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(this, err -> { if (ci.canRequestAds()) initAds(); }),
            err -> { if (ci.canRequestAds()) initAds(); });
        if (ci.canRequestAds()) initAds();
    }
    private void initAds() {
        if (!adsStarted.compareAndSet(false, true)) return;
        MobileAds.initialize(this, st -> runOnUiThread(() -> {
            loadNative();
            loadInterstitial();
            startPolling();
        }));
    }
    private boolean realInterstitial() { return !getString(R.string.admob_interstitial_id).contains("3940256099942544"); }
    private int dp(int v) { return (int) (v * getResources().getDisplayMetrics().density + .5f); }
    private void buildNativeView() {
        nativeView = new NativeAdView(this);
        LinearLayout card = new LinearLayout(this);
        card.setOrientation(LinearLayout.HORIZONTAL);
        card.setGravity(Gravity.CENTER_VERTICAL);
        card.setPadding(dp(10), dp(8), dp(10), dp(8));
        GradientDrawable bg = new GradientDrawable(); bg.setColor(0xFF1C1E23); bg.setStroke(dp(1), 0xFF2E3138);
        card.setBackground(bg);
        nMedia = new MediaView(this);
        card.addView(nMedia, new LinearLayout.LayoutParams(dp(100), dp(56)));
        nIcon = new ImageView(this); nIcon.setVisibility(View.GONE);
        LinearLayout txt = new LinearLayout(this); txt.setOrientation(LinearLayout.VERTICAL);
        LinearLayout.LayoutParams tp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); tp.leftMargin = dp(10); tp.rightMargin = dp(8);
        LinearLayout top = new LinearLayout(this); top.setGravity(Gravity.CENTER_VERTICAL);
        TextView badge = new TextView(this); badge.setText("Ad"); badge.setTextSize(10); badge.setTextColor(0xFF00391A); badge.setTypeface(null, android.graphics.Typeface.BOLD);
        GradientDrawable bb = new GradientDrawable(); bb.setColor(0xFF7BD88F); bb.setCornerRadius(dp(4)); badge.setBackground(bb); badge.setPadding(dp(5), dp(1), dp(5), dp(1));
        top.addView(badge);
        nHead = new TextView(this); nHead.setTextColor(0xFFE8EAED); nHead.setTextSize(14); nHead.setMaxLines(1); nHead.setEllipsize(android.text.TextUtils.TruncateAt.END); nHead.setTypeface(null, android.graphics.Typeface.BOLD);
        LinearLayout.LayoutParams hp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f); hp.leftMargin = dp(6);
        top.addView(nHead, hp);
        nBody = new TextView(this); nBody.setTextColor(0xFF9AA0A6); nBody.setTextSize(12); nBody.setMaxLines(2); nBody.setEllipsize(android.text.TextUtils.TruncateAt.END);
        txt.addView(top); txt.addView(nBody);
        card.addView(txt, tp);
        nCta = new Button(this); nCta.setAllCaps(false); nCta.setTextSize(13); nCta.setTextColor(0xFF00391A); nCta.setMinHeight(0); nCta.setMinimumHeight(0); nCta.setPadding(dp(14), dp(8), dp(14), dp(8));
        GradientDrawable cb = new GradientDrawable(); cb.setColor(0xFF7BD88F); cb.setCornerRadius(dp(18)); nCta.setBackground(cb);
        card.addView(nCta, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        nativeView.addView(card);
        nativeView.setMediaView(nMedia); nativeView.setHeadlineView(nHead); nativeView.setBodyView(nBody); nativeView.setCallToActionView(nCta); nativeView.setIconView(nIcon);
        nativeView.setVisibility(View.GONE);
        banner.addView(nativeView, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    }
    private void loadNative() {
        lastNative = System.currentTimeMillis();
        AdLoader loader = new AdLoader.Builder(this, getString(R.string.admob_native_id))
            .forNativeAd(ad -> {
                if (isDestroyed()) { ad.destroy(); return; }
                if (nativeAd != null) nativeAd.destroy();
                nativeAd = ad;
                nHead.setText(ad.getHeadline());
                nBody.setText(ad.getBody() == null ? "" : ad.getBody());
                nCta.setText(ad.getCallToAction() == null ? "Open" : ad.getCallToAction());
                if (ad.getMediaContent() != null) nMedia.setMediaContent(ad.getMediaContent());
                nativeView.setNativeAd(ad);
                nativeView.setVisibility(View.VISIBLE);
                if (!inGame) banner.setVisibility(View.VISIBLE);
            })
            .withAdListener(new AdListener() { @Override public void onAdFailedToLoad(LoadAdError e) { if (nativeAd == null) banner.setVisibility(View.GONE); } })
            .withNativeAdOptions(new NativeAdOptions.Builder().build())
            .build();
        loader.loadAd(new AdRequest.Builder().build());
    }
    private void loadInterstitial() {
        if (!realInterstitial()) return;
        InterstitialAd.load(this, getString(R.string.admob_interstitial_id), new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
            @Override public void onAdLoaded(InterstitialAd ad) { interstitial = ad; }
            @Override public void onAdFailedToLoad(LoadAdError e) { interstitial = null; }
        });
    }
    /** Banner is hidden while a game is running (never over the controls); an interstitial may show right AFTER a game is closed. */
    private void startPolling() { if (polling || paused || web == null) return; polling = true; pollGameState(); }
    private void pollGameState() {
        if (paused || web == null || isFinishing()) { polling = false; return; }
        web.evaluateJavascript("document.body&&document.body.classList.contains('game-active')?'1':'0'", v -> {
            boolean g = v != null && v.contains("1");
            if (g && !inGame) { inGame = true; gameStart = System.currentTimeMillis(); banner.setVisibility(View.GONE); }
            else if (!g && inGame) {
                inGame = false; banner.setVisibility(View.VISIBLE);
                long n = System.currentTimeMillis();
                if (realInterstitial() && interstitial != null && n - gameStart > 90_000 && n - lastInterstitial > 240_000) {
                    final InterstitialAd ad = interstitial; interstitial = null; lastInterstitial = n;
                    ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                        @Override public void onAdDismissedFullScreenContent() { loadInterstitial(); immersive(); }
                        @Override public void onAdFailedToShowFullScreenContent(AdError e) { loadInterstitial(); }
                    });
                    ad.show(MainActivity.this);
                }
            }
            if (!inGame && System.currentTimeMillis() - lastNative > 90_000) loadNative();
            if (paused) { polling = false; return; }
            h.postDelayed(this::pollGameState, 1200);
        });
    }

    /** Settings the page's Controls & app panel can change (assets/rw-easypad.js). Only harmless, local actions. */
    private class Bridge {
        @JavascriptInterface public String getVersion() { return VERSION; }
        @JavascriptInterface public void vibrate(int ms) {
            final int d = Math.max(5, Math.min(80, ms));
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE)); else v.vibrate(d);
            } catch (Exception e) { }
        }
        @JavascriptInterface public String getOrientation() { return prefs.getString("orient", "auto"); }
        @JavascriptInterface public void setOrientation(String o) {
            final String v = "portrait".equals(o) || "landscape".equals(o) ? o : "auto";
            prefs.edit().putString("orient", v).apply(); runOnUiThread(MainActivity.this::reapplyOrientation);
        }
        /** Temporary rotation while a landscape game is open ("" = back to the player's own setting). Not saved. */
        @JavascriptInterface public void setGameOrientation(String o) {
            runOnUiThread(() -> {
                gameOrient = ("landscape".equals(o) || "portrait".equals(o)) ? o : null;
                reapplyOrientation();
            });
        }
        @JavascriptInterface public boolean getImmersive() { return immersiveOn; }
        @JavascriptInterface public void setImmersive(boolean on) { immersiveOn = on; prefs.edit().putBoolean("immersive", on).apply(); runOnUiThread(MainActivity.this::immersive); }
        @JavascriptInterface public boolean getKeepScreenOn() { return prefs.getBoolean("keepOn", true); }
        @JavascriptInterface public void setKeepScreenOn(boolean on) {
            prefs.edit().putBoolean("keepOn", on).apply();
            runOnUiThread(() -> { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        @JavascriptInterface public int getTextZoom() { return prefs.getInt("textZoom", 100); }
        @JavascriptInterface public void setTextZoom(int z) { final int v = Math.max(80, Math.min(140, z)); prefs.edit().putInt("textZoom", v).apply(); runOnUiThread(() -> { if (web != null) web.getSettings().setTextZoom(v); }); }
        /** GDPR: lets players reopen Google's consent form (shown in Controls & app settings when required). */
        @JavascriptInterface public boolean isPrivacyOptionsRequired() {
            try { return UserMessagingPlatform.getConsentInformation(MainActivity.this).getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED; }
            catch (Throwable t) { return false; }
        }
        @JavascriptInterface public void showPrivacyOptions() {
            runOnUiThread(() -> { try { UserMessagingPlatform.showPrivacyOptionsForm(MainActivity.this, err -> { if (err != null) Toast.makeText(MainActivity.this, "Privacy options are not available right now", Toast.LENGTH_SHORT).show(); immersive(); }); } catch (Throwable t) { } });
        }
        /** True when this copy was installed from Google Play (so "Rate the app" is only offered there). */
        @JavascriptInterface public boolean isFromPlay() {
            try {
                String i = Build.VERSION.SDK_INT >= 30 ? getPackageManager().getInstallSourceInfo(getPackageName()).getInstallingPackageName()
                    : getPackageManager().getInstallerPackageName(getPackageName());
                return "com.android.vending".equals(i);
            } catch (Throwable t) { return false; }
        }
        @JavascriptInterface public void openStore() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + getPackageName()))); }
                catch (Exception e) { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + getPackageName()))); } catch (Exception ignored) { } }
            });
        }
        @JavascriptInterface public void clearCache() { runOnUiThread(() -> { if (web == null) return; web.clearCache(true); web.reload(); Toast.makeText(MainActivity.this, "Cache cleared", Toast.LENGTH_SHORT).show(); }); }
    }
    /** Foldables and tablets (smallest width 600dp+, e.g. an unfolded inner screen): never lock rotation,
     *  so the app fills the whole screen instead of being letterboxed. Phones and cover screens keep the lock. */
    private boolean largeScreen() { return getResources().getConfiguration().smallestScreenWidthDp >= 600; }
    private void applyOrientation(String o) {
        if (largeScreen()) { setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED); return; }
        setRequestedOrientation("portrait".equals(o) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
            : "landscape".equals(o) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
    }
    /** Keep the native ad card a sensible width on wide unfolded screens instead of stretching edge to edge. */
    private void sizeBanner() {
        if (nativeView == null) return;
        int w = getResources().getConfiguration().screenWidthDp;
        FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) nativeView.getLayoutParams();
        if (lp == null) return;
        lp.width = w > 680 ? dp(640) : ViewGroup.LayoutParams.MATCH_PARENT;
        lp.gravity = Gravity.CENTER_HORIZONTAL;
        nativeView.setLayoutParams(lp);
    }
    private boolean wasLarge;
    private String gameOrient = null;
    /** A game's own landscape/portrait request wins over the app setting, except on large screens. */
    private void reapplyOrientation() {
        if (gameOrient != null && !largeScreen()) {
            setRequestedOrientation("landscape".equals(gameOrient) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT);
        } else applyOrientation(prefs.getString("orient", "auto"));
    }
    /** Fold / unfold, split screen and window resizing arrive here instead of restarting the app,
     *  so a game in progress keeps running when the phone is opened or closed. */
    @Override public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        boolean large = c.smallestScreenWidthDp >= 600;
        if (large != wasLarge) { wasLarge = large; reapplyOrientation(); }
        sizeBanner();
        if (root != null) root.requestApplyInsets();
        immersive();
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c == null) return;
            if (immersiveOn) {
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(WindowInsets.Type.systemBars());
            } else c.show(WindowInsets.Type.systemBars());
            return;
        }
        if (!immersiveOn) { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE); return; }
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); if (web != null) web.saveState(o); }
    @Override protected void onPause() { super.onPause(); paused = true; if (web != null) web.onPause(); }
    @Override protected void onResume() { super.onResume(); paused = false; if (web != null) web.onResume(); immersive(); if (adsStarted.get()) startPolling(); }
    @Override protected void onDestroy() { h.removeCallbacksAndMessages(null); if (Build.VERSION.SDK_INT >= 33 && backCb != null) getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback(backCb); if (nativeAd != null) nativeAd.destroy(); if (web != null) { root.removeView(web); web.destroy(); } super.onDestroy(); }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        if (req == FILE_REQ && filePathCb != null) {
            filePathCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            filePathCb = null;
        } else super.onActivityResult(req, res, data);
    }

    @Override public void onBackPressed() { handleBack(); }
    private void handleBack() {
        if (web == null) { finish(); return; }
        if (customView != null) { web.getWebChromeClient().onHideCustomView(); return; }
        // let the page handle Back first (close game / detail sheet), then exit on double press
        web.evaluateJavascript("(function(){var s=document.getElementById('rwEPs');if(s&&s.classList.contains('on')){s.classList.remove('on');return 'h'}var p=document.getElementById('player');if(p&&p.classList.contains('open')){var c=p.querySelector('.close,.player-x');if(c){c.click();return 'h'}}"
            + "var d=document.getElementById('mDetail');if(d&&d.classList.contains('open')){d.classList.remove('open');return 'h'}return 'n'})()", v -> {
            if (v != null && v.contains("h")) return;
            if (web.canGoBack()) { web.goBack(); return; }
            long n = System.currentTimeMillis();
            if (n - lastBack < 1800) finish();
            else { lastBack = n; Toast.makeText(this, "Press back again to exit", Toast.LENGTH_SHORT).show(); }
        });
    }
}
