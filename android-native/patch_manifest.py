import sys, re
path = sys.argv[1]
s = open(path, encoding='utf-8').read()
if 'com.mymoneymanager.personal.QuickWidget' in s:
    print('manifest already patched'); sys.exit(0)
receivers = '''
        <receiver android:name="com.mymoneymanager.personal.QuickWidget" android:exported="true" android:label="@string/widget_quick_label">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/quick_widget_info" />
        </receiver>
        <receiver android:name="com.mymoneymanager.personal.AddWidget" android:exported="true" android:label="@string/widget_add_label">
            <intent-filter><action android:name="android.appwidget.action.APPWIDGET_UPDATE" /></intent-filter>
            <meta-data android:name="android.appwidget.provider" android:resource="@xml/add_widget_info" />
        </receiver>
'''
link = '''
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="bostan" />
            </intent-filter>
'''
if '</activity>' not in s or '</application>' not in s:
    sys.exit('unexpected manifest layout')
s = s.replace('</activity>', link + '        </activity>', 1)
s = s.replace('</application>', receivers + '    </application>', 1)
open(path, 'w', encoding='utf-8').write(s)
print('manifest patched')
