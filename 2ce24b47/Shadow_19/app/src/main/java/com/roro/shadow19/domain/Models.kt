package com.roro.shadow19.domain

data class KevItem(
    val cveId: String,
    val vendor: String,
    val product: String,
    val name: String,
    val dateAdded: String,
    val description: String,
    val requiredAction: String,
    val dueDate: String,
    val ransomwareUse: String
)

data class IntelligenceState(
    val items: List<KevItem> = emptyList(),
    val lastUpdated: String? = null,
    val isLoading: Boolean = false,
    val error: String? = null
)

data class NetworkSnapshot(
    val connected: Boolean,
    val transport: String,
    val localAddresses: List<String>,
    val rxBytesSinceBoot: Long?,
    val txBytesSinceBoot: Long?,
    val measuredAt: String
)

data class LabStep(
    val title: String,
    val detail: String,
    val technical: String,
    val expected: String
)
