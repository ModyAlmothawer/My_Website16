package com.roro.shadow19

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.core.view.WindowCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.roro.shadow19.ui.ShadowApp
import com.roro.shadow19.ui.theme.ShadowTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, true)
        window.statusBarColor = android.graphics.Color.rgb(5, 8, 12)
        window.navigationBarColor = android.graphics.Color.rgb(5, 8, 12)
        setContent {
            ShadowTheme {
                ShadowApp()
            }
        }
    }
}
