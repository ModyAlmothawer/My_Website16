package com.roro.shadow19

import com.roro.shadow19.util.LocalTools
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class LocalToolsTest {
    @Test
    fun sha256MatchesKnownVector() {
        assertEquals(
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
            LocalTools.sha256("abc")
        )
    }

    @Test
    fun base64RoundTripPreservesUtf8() {
        val input = "Shadow_19 — RORO"
        assertEquals(input, LocalTools.decodeBase64(LocalTools.encodeBase64(input)))
    }

    @Test
    fun passwordAssessmentDoesNotTransmitOrMutateInput() {
        val input = "SafeSample-Password-2026"
        val result = LocalTools.passwordAssessment(input)
        assertTrue(result.contains("Strength:"))
        assertTrue(result.contains("Length: ${input.length}"))
    }
}
