package com.ahmedemad.ios26keyboard;

import android.app.Activity;
import android.os.Bundle;
import android.content.Intent;
import android.view.inputmethod.InputMethodManager;
import android.content.Context;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.graphics.Color;
import android.view.Gravity;

public class SettingsActivity extends Activity {
    @Override public void onCreate(Bundle b) {
        super.onCreate(b);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setPadding(28,48,28,28);
        page.setGravity(Gravity.CENTER_HORIZONTAL);
        page.setBackgroundColor(Color.rgb(242,243,248));
        TextView title = new TextView(this);
        title.setText("iOS 26 Keyboard");
        title.setTextColor(Color.BLACK);
        title.setTextSize(27);
        title.setGravity(Gravity.CENTER);
        page.addView(title);
        TextView info = new TextView(this);
        info.setText("\nكيبورد مستوحى من تصميم iOS 26\n\n1) فعّل الكيبورد من إعدادات أندرويد.\n2) اختر iOS 26 Keyboard.\n3) افتح أي تطبيق واستخدمه من زر تغيير لوحة المفاتيح.\n");
        info.setTextSize(16);
        info.setTextColor(Color.DKGRAY);
        page.addView(info);
        Button enable = new Button(this);
        enable.setText("تفعيل الكيبورد");
        enable.setOnClickListener(v -> startActivity(new Intent("android.settings.INPUT_METHOD_SETTINGS")));
        page.addView(enable);
        Button choose = new Button(this);
        choose.setText("اختيار الكيبورد");
        choose.setOnClickListener(v -> {
            InputMethodManager imm=(InputMethodManager)getSystemService(Context.INPUT_METHOD_SERVICE);
            if(imm!=null) imm.showInputMethodPicker();
        });
        page.addView(choose);
        setContentView(page);
    }
}
