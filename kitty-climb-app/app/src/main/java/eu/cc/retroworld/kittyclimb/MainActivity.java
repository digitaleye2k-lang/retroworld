package eu.cc.retroworld.kittyclimb;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Kitty Climb — offline Android build.
 * The game ships inside the APK with the same folder layout as the website and is served from
 * a private https origin, so saves (localStorage), sounds and the Fredoka font all work offline.
 * No ads, no internet permission.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/games/cartridges/kitty-climb.html";
    private static final String FONT_CSS = "@font-face{font-family:'Fredoka';font-style:normal;font-weight:300 700;font-display:swap;src:url(https://" + HOST + "/assets/fonts/fredoka/Fredoka.ttf) format('truetype')}";
    private static final Pattern RANGE = Pattern.compile("bytes=(\\d*)-(\\d*)");

    private WebView web;
    private long lastBack = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " KittyClimbApp/" + BuildConfig.VERSION_NAME);
        web.addJavascriptInterface(new Bridge(), "KCNative");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if ("fonts.googleapis.com".equals(u.getHost())) {   // the game's Google Fonts link -> bundled Fredoka
                    Map<String, String> h = new HashMap<>(); h.put("Access-Control-Allow-Origin", "*");
                    return new WebResourceResponse("text/css", "utf-8", 200, "OK", h, new java.io.ByteArrayInputStream(FONT_CSS.getBytes(java.nio.charset.StandardCharsets.UTF_8)));
                }
                if (!HOST.equals(u.getHost())) return notFound();     // offline game: nothing else is fetched
                return serveAsset(u.getPath(), r.getRequestHeaders());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
                return true;
            }
        });
        setContentView(web);
        immersive();
        if (b != null) web.restoreState(b); else web.loadUrl(HOME);
    }

    /** Serves a file from the APK's assets, with Range support so the intro video can seek. */
    private WebResourceResponse serveAsset(String path, Map<String, String> headers) {
        if (path == null || path.equals("/")) path = "/games/cartridges/kitty-climb.html";
        String p = path.substring(1);
        if (p.endsWith("/")) p += "index.html";
        if (p.contains("..")) return notFound();
        AssetManager am = getAssets();
        try {
            long size = -1;
            try { size = am.openFd(p).getLength(); } catch (IOException compressed) {
                InputStream c = am.open(p); size = 0; byte[] buf = new byte[65536]; int n;
                while ((n = c.read(buf)) > 0) size += n; c.close();
            }
            String mime = mime(p);
            Map<String, String> out = new HashMap<>();
            out.put("Accept-Ranges", "bytes");
            out.put("Cache-Control", "no-cache");
            out.put("Access-Control-Allow-Origin", "*");
            String range = null;
            if (headers != null) for (Map.Entry<String, String> e : headers.entrySet())
                if ("range".equalsIgnoreCase(e.getKey())) range = e.getValue();
            InputStream in = am.open(p, AssetManager.ACCESS_STREAMING);
            Matcher m = range != null ? RANGE.matcher(range) : null;
            if (m != null && m.find() && size > 0) {
                long start = m.group(1).isEmpty() ? 0 : Long.parseLong(m.group(1));
                long end = m.group(2).isEmpty() ? size - 1 : Math.min(Long.parseLong(m.group(2)), size - 1);
                if (m.group(1).isEmpty() && !m.group(2).isEmpty()) { start = size - Long.parseLong(m.group(2)); end = size - 1; }
                if (start > end || start >= size) { in.close(); return new WebResourceResponse(mime, null, 416, "Range Not Satisfiable", out, null); }
                long skipped = 0; while (skipped < start) { long k = in.skip(start - skipped); if (k <= 0) break; skipped += k; }
                out.put("Content-Range", "bytes " + start + "-" + end + "/" + size);
                out.put("Content-Length", String.valueOf(end - start + 1));
                return new WebResourceResponse(mime, null, 206, "Partial Content", out, new Limited(in, end - start + 1));
            }
            if (size >= 0) out.put("Content-Length", String.valueOf(size));
            return new WebResourceResponse(mime, mime.startsWith("text/") || mime.endsWith("javascript") ? "utf-8" : null, 200, "OK", out, in);
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", new HashMap<>(), null);
    }

    private static String mime(String p) {
        String x = p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (x) {
            case "html": return "text/html";
            case "js": return "application/javascript";
            case "css": return "text/css";
            case "json": return "application/json";
            case "mp3": return "audio/mpeg";
            case "mp4": return "video/mp4";
            case "png": return "image/png";
            case "jpg": case "jpeg": return "image/jpeg";
            case "webp": return "image/webp";
            case "svg": return "image/svg+xml";
            case "woff2": return "font/woff2";
            case "ttf": return "font/ttf";
            default: return "application/octet-stream";
        }
    }

    /** InputStream that stops after a byte count (for Range responses). */
    private static class Limited extends FilterInputStream {
        private long left;
        Limited(InputStream in, long n) { super(in); left = n; }
        @Override public int read() throws IOException { if (left <= 0) return -1; int c = super.read(); if (c >= 0) left--; return c; }
        @Override public int read(byte[] b, int off, int len) throws IOException {
            if (left <= 0) return -1; int n = super.read(b, off, (int) Math.min(len, left)); if (n > 0) left -= n; return n;
        }
    }

    /** Small bridge the game can use: window.KCNative.vibrate(ms). */
    private class Bridge {
        @JavascriptInterface public String getVersion() { return BuildConfig.VERSION_NAME; }
        @JavascriptInterface public void vibrate(int ms) {
            try {
                Vibrator vb = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (vb == null) return;
                int d = Math.max(5, Math.min(ms, 80));
                if (Build.VERSION.SDK_INT >= 26) vb.vibrate(VibrationEffect.createOneShot(d, VibrationEffect.DEFAULT_AMPLITUDE));
                else vb.vibrate(d);
            } catch (Exception ignored) { }
        }
        @JavascriptInterface public void exit() { runOnUiThread(MainActivity.this::finish); }
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    /** Back = the game's Escape key (pause). Press twice quickly to quit. */
    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        long now = System.currentTimeMillis();
        if (now - lastBack < 1800) { super.onBackPressed(); return; }
        lastBack = now;
        web.evaluateJavascript("(function(){var o={key:'Escape',code:'Escape',keyCode:27,which:27,bubbles:true};"
                + "window.dispatchEvent(new KeyboardEvent('keydown',o));setTimeout(function(){window.dispatchEvent(new KeyboardEvent('keyup',o));},60);})()", null);
        Toast.makeText(this, "Press back again to quit", Toast.LENGTH_SHORT).show();
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); web.evaluateJavascript("try{window.dispatchEvent(new Event('blur'))}catch(e){}", null); }
    @Override protected void onResume() { super.onResume(); web.onResume(); immersive(); }
    @Override protected void onSaveInstanceState(Bundle o) { super.onSaveInstanceState(o); web.saveState(o); }
    @Override protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }
}
