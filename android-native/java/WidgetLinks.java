package com.mymoneymanager.personal;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;

final class WidgetLinks {
    private WidgetLinks() {}

    static int sky() {
        int h = java.util.Calendar.getInstance().get(java.util.Calendar.HOUR_OF_DAY);
        if (h >= 5 && h < 10) return R.drawable.widget_sky_morning;
        if (h >= 10 && h < 16) return R.drawable.widget_sky_day;
        if (h >= 16 && h < 19) return R.drawable.widget_sky_evening;
        return R.drawable.widget_sky_night;
    }

    static PendingIntent open(Context c, String uri, int requestCode) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(uri));
        i.setPackage(c.getPackageName());
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
