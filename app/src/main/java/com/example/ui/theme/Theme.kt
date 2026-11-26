package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp

private val LightColorScheme = lightColorScheme(
    primary = EduBluePrimary,
    onPrimary = Color.White,
    primaryContainer = EduBlueContainer,
    onPrimaryContainer = EduOnBlueContainer,
    secondary = EduVioletSecondary,
    onSecondary = Color.White,
    secondaryContainer = EduVioletContainer,
    onSecondaryContainer = EduOnVioletContainer,
    tertiary = EduCyanTertiary,
    onTertiary = Color.White,
    tertiaryContainer = EduCyanContainer,
    onTertiaryContainer = EduOnCyanContainer,
    background = LightBackground,
    onBackground = LightTextPrimary,
    surface = LightSurface,
    onSurface = LightTextPrimary,
    surfaceVariant = LightSurfaceVariant,
    onSurfaceVariant = LightTextSecondary,
    outline = LightOutline,
    outlineVariant = LightOutlineVariant,
    error = EduError,
    onError = Color.White,
    errorContainer = EduErrorContainer,
    onErrorContainer = EduOnErrorContainer
)

private val DarkColorScheme = darkColorScheme(
    primary = DarkBluePrimary,
    onPrimary = Color(0xFF0A192F),
    primaryContainer = DarkBlueContainer,
    onPrimaryContainer = EduBlueContainer,
    secondary = DarkVioletSecondary,
    onSecondary = Color(0xFF1F0A4A),
    secondaryContainer = DarkVioletContainer,
    onSecondaryContainer = EduVioletContainer,
    tertiary = Color(0xFF22D3EE),
    onTertiary = Color(0xFF083344),
    background = DarkBackground,
    onBackground = DarkTextPrimary,
    surface = DarkSurface,
    onSurface = DarkTextPrimary,
    surfaceVariant = DarkSurfaceVariant,
    onSurfaceVariant = DarkTextSecondary,
    outline = DarkOutline,
    outlineVariant = DarkOutlineVariant,
    error = Color(0xFFF87171),
    onError = Color(0xFF450A0A),
    errorContainer = Color(0xFF7F1D1D),
    onErrorContainer = Color(0xFFFEE2E2)
)

val EduTrackShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(20.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun EduTrackTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit
) {
    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme

    MaterialTheme(
        colorScheme = colorScheme,
        typography = EduTrackTypography,
        shapes = EduTrackShapes,
        content = content
    )
}
