package com.roro.shadow19.util

import java.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLDecoder
import java.net.URLEncoder
import java.nio.charset.StandardCharsets
import java.security.MessageDigest

object LocalTools {
    fun sha256(value: String): String = MessageDigest.getInstance("SHA-256")
        .digest(value.toByteArray(StandardCharsets.UTF_8))
        .joinToString("") { "%02x".format(it) }

    fun encodeBase64(value: String): String = Base64.getEncoder().encodeToString(
        value.toByteArray(StandardCharsets.UTF_8)
    )

    fun decodeBase64(value: String): String = String(
        Base64.getMimeDecoder().decode(value.trim()), StandardCharsets.UTF_8
    )

    fun decodeUrl(value: String): String = URLDecoder.decode(value, StandardCharsets.UTF_8.name())

    fun encodeUrl(value: String): String = URLEncoder.encode(value, StandardCharsets.UTF_8.name())

    fun prettyJson(value: String): String {
        val trimmed = value.trim()
        return when {
            trimmed.startsWith("{") -> JSONObject(trimmed).toString(2)
            trimmed.startsWith("[") -> JSONArray(trimmed).toString(2)
            else -> error("JSON must start with { or [")
        }
    }

    fun passwordAssessment(value: String): String {
        if (value.isEmpty()) return "Enter a password to assess it locally."
        var score = 0
        if (value.length >= 12) score++
        if (value.length >= 16) score++
        if (value.any(Char::isLowerCase) && value.any(Char::isUpperCase)) score++
        if (value.any(Char::isDigit)) score++
        if (value.any { !it.isLetterOrDigit() }) score++
        val repeated = value.windowed(3).any { it.all { c -> c == it.first() } }
        if (repeated) score--
        val level = when {
            score <= 1 -> "Weak"
            score <= 3 -> "Moderate"
            else -> "Strong"
        }
        return "Strength: $level\nLength: ${value.length}\nChecks passed: ${score.coerceIn(0, 5)}/5\n\nThis is a local heuristic, not a guarantee against password attacks. Never submit your real password to third-party tools."
    }
}
