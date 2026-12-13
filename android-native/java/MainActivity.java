package com.mymoneymanager.personal;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private volatile float topDp = 0f;
    private volatile float bottomDp = 0f;

    public class InsetsJs {
        @JavascriptInterface
        public float top() {
            return topDp;
        }

        @JavascriptInterface
        public float bottom() {
            return bottomDp;
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        try {
            final Window w = getWindow();
            WindowCompat.setDecorFitsSystemWindows(w, false);
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.WHITE);
            WindowInsetsControllerCompat ctl = WindowCompat.getInsetsController(w, w.getDecorView());
            ctl.setAppearanceLightStatusBars(false);
            ctl.setAppearanceLightNavigationBars(true);

            final WebView wv = getBridge().getWebView();
            wv.addJavascriptInterface(new InsetsJs(), "BostanInsets");

            final View content = findViewById(android.R.id.content);
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
                float d = getResources().getDisplayMetrics().density;
                boolean imeOn = ime.bottom > bars.bottom;
                topDp = bars.top / d;
                bottomDp = imeOn ? 0f : bars.bottom / d;
                v.setPadding(0, 0, 0, imeOn ? ime.bottom : 0);
                final String js = "document.documentElement.style.setProperty('--sat','" + topDp + "px');"
                        + "document.documentElement.style.setProperty('--sab','" + bottomDp + "px');";
                wv.post(() -> wv.evaluateJavascript(js, null));
                return insets;
            });
            ViewCompat.requestApplyInsets(content);
        } catch (Throwable ignored) {
        }
    }
}
