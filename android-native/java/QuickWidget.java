package com.mymoneymanager.personal;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

public class QuickWidget extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.widget_quick);
            v.setInt(R.id.wroot, "setBackgroundResource", WidgetLinks.sky());
            v.setOnClickPendingIntent(R.id.btn_add, WidgetLinks.open(context, "bostan://add", 11));
            v.setOnClickPendingIntent(R.id.btn_pay, WidgetLinks.open(context, "bostan://pay", 12));
            v.setOnClickPendingIntent(R.id.btn_vault, WidgetLinks.open(context, "bostan://vault", 13));
            manager.updateAppWidget(id, v);
        }
    }
}
