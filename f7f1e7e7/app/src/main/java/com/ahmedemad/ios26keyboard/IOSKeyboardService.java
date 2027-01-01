package com.ahmedemad.ios26keyboard;

import android.inputmethodservice.InputMethodService;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.view.View;
import android.view.Gravity;
import android.view.inputmethod.InputConnection;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.Locale;

public class IOSKeyboardService extends InputMethodService {
    private boolean arabic=false, symbols=false, shifted=false;
    private LinearLayout root;
    private final int ink=Color.rgb(27,29,36), key=Color.WHITE, panel=Color.rgb(225,228,235), blue=Color.rgb(0,122,255);

    @Override public View onCreateInputView() { build(); return root; }
    private void build() {
        root=new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(4,8,4,8); root.setBackgroundColor(panel);
        addSuggestions();
        String[][] rows;
        if(symbols) rows=new String[][]{{"1","2","3","4","5","6","7","8","9","0"},{"@","#","$","%","&","-","+","(",")","/"},{"= ","*","\"","' ",":",";","!","?"}};
        else if(arabic) rows=new String[][]{{"ض","ص","ث","ق","ف","غ","ع","ه","خ","ح","ج"},{"ش","س","ي","ب","ل","ا","ت","ن","م","ك"},{"ظ","ط","ذ","د","ز","ر","و","ة"}};
        else rows=new String[][]{{"q","w","e","r","t","y","u","i","o","p"},{"a","s","d","f","g","h","j","k","l"},{"⇧","z","x","c","v","b","n","m","⌫"}};
        for(int i=0;i<rows.length;i++) addRow(rows[i],i);
        addBottom();
    }
    private void addSuggestions(){
        LinearLayout row=new LinearLayout(this); row.setGravity(Gravity.CENTER); row.setPadding(0,0,0,5);
        String[] opts={"⋯",arabic?"عربي":"English","⌄"};
        for(String s:opts){ TextView t=label(s,ink,14); row.addView(t,new LinearLayout.LayoutParams(0,38,1)); }
        root.addView(row);
    }
    private void addRow(String[] keys,int index){
        LinearLayout row=new LinearLayout(this); row.setGravity(Gravity.CENTER); row.setPadding(0,3,0,3);
        for(String k:keys){
            TextView v=label(k,ink, k.length()>1?15:21);
            boolean special=k.equals("⇧")||k.equals("⌫");
            v.setBackground(bg(special?Color.rgb(190,196,207):key,12));
            LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,48,special?1.35f:1f);
            lp.setMargins(2,0,2,0); row.addView(v,lp);
            v.setOnClickListener(view->press(k));
        }
        root.addView(row);
    }
    private void addBottom(){
        LinearLayout row=new LinearLayout(this); row.setGravity(Gravity.CENTER); row.setPadding(0,4,0,0);
        addBottomKey(row,"123",1.3f,()->{symbols=!symbols;build();});
        addBottomKey(row,"🌐",1.0f,()->{arabic=!arabic;symbols=false;build();});
        addBottomKey(row,",",0.8f,()->commit(","));
        addBottomKey(row,"space",4.4f,()->commit(" "));
        addBottomKey(row,".",0.8f,()->commit("."));
        addBottomKey(row,"↵",1.3f,()->{InputConnection ic=getCurrentInputConnection();if(ic!=null)ic.sendKeyEvent(new android.view.KeyEvent(android.view.KeyEvent.ACTION_DOWN,android.view.KeyEvent.KEYCODE_ENTER));});
        root.addView(row);
    }
    private void addBottomKey(LinearLayout row,String s,float weight,Runnable action){
        TextView v=label(s,ink,s.equals("space")?13:17); v.setBackground(bg(s.equals("↵")?blue:Color.WHITE,11));
        if(s.equals("↵"))v.setTextColor(Color.WHITE);
        LinearLayout.LayoutParams lp=new LinearLayout.LayoutParams(0,48,weight);lp.setMargins(2,0,2,0);row.addView(v,lp);v.setOnClickListener(w->action.run());
    }
    private void press(String s){
        if(s.equals("⇧")){shifted=!shifted;build();return;}
        if(s.equals("⌫")){InputConnection ic=getCurrentInputConnection();if(ic!=null)ic.deleteSurroundingText(1,0);return;}
        commit(shifted?s.toUpperCase(Locale.ROOT):s); if(shifted){shifted=false;build();}
    }
    private void commit(String s){InputConnection ic=getCurrentInputConnection();if(ic!=null)ic.commitText(s,1);}
    private TextView label(String s,int color,int size){TextView t=new TextView(this);t.setText(s);t.setTextColor(color);t.setTextSize(size);t.setGravity(Gravity.CENTER);t.setTypeface(Typeface.DEFAULT);return t;}
    private GradientDrawable bg(int c,int r){GradientDrawable d=new GradientDrawable();d.setColor(c);d.setCornerRadius(r*getResources().getDisplayMetrics().density);d.setStroke(1,Color.argb(18,0,0,0));return d;}
}
