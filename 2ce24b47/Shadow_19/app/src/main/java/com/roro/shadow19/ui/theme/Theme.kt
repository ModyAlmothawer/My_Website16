package com.roro.shadow19.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val ShadowBackground = Color(0xFF05080C)
val ShadowSurface = Color(0xFF0D141B)
val ShadowSurfaceAlt = Color(0xFF121D26)
val ShadowGreen = Color(0xFFB5FF4D)
val ShadowBlue = Color(0xFF3D9DFF)
val ShadowGold = Color(0xFFD6AD55)
val ShadowText = Color(0xFFEAF1F5)
val ShadowMuted = Color(0xFF8A9AA7)
val ShadowDanger = Color(0xFFFF647C)

private val ShadowColors = darkColorScheme(
    primary = ShadowGreen,
    onPrimary = Color(0xFF15200A),
    secondary = ShadowBlue,
    onSecondary = Color(0xFF001A33),
    tertiary = ShadowGold,
    background = ShadowBackground,
    onBackground = ShadowText,
    surface = ShadowSurface,
    onSurface = ShadowText,
    surfaceVariant = ShadowSurfaceAlt,
    onSurfaceVariant = ShadowMuted,
    error = ShadowDanger
)

@Composable
fun ShadowTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = ShadowColors,
        content = content
    )
}
