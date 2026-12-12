package com.mymoneymanager.personal;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

public class AddWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_add);
            v.setInt(R.id.btn_add, "setBackgroundResource", WidgetLinks.sky());
            v.setOnClickPendingIntent(R.id.btn_add, WidgetLinks.open(context, "bostan://add", 21));
            manager.updateAppWidget(id, v);
        }
    }
}
