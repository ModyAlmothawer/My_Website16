package com.roro.shadow19.data

import com.roro.shadow19.domain.KevItem
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

class CisaKevRepository {
    companion object {
        const val SOURCE_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
        const val SOURCE_LABEL = "CISA Known Exploited Vulnerabilities Catalog"
    }

    suspend fun fetchLatest(): List<KevItem> = withContext(Dispatchers.IO) {
        val connection = (URL(SOURCE_URL).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 12_000
            readTimeout = 15_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "Shadow_19-Android/1.0")
        }
        try {
            val code = connection.responseCode
            if (code !in 200..299) error("CISA returned HTTP $code")
            val body = connection.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            val root = JSONObject(body)
            val array = root.optJSONArray("vulnerabilities") ?: error("CISA response has no vulnerabilities list")
            buildList {
                for (i in 0 until array.length()) {
                    val entry = array.optJSONObject(i) ?: continue
                    val cve = entry.optString("cveID").trim()
                    if (cve.isEmpty()) continue
                    add(
                        KevItem(
                            cveId = cve,
                            vendor = entry.optString("vendorProject", "Unknown"),
                            product = entry.optString("product", "Unknown"),
                            name = entry.optString("vulnerabilityName", "Vulnerability"),
                            dateAdded = entry.optString("dateAdded", "Not provided"),
                            description = entry.optString("shortDescription", "No description provided by source."),
                            requiredAction = entry.optString("requiredAction", "Follow the vendor security advisory."),
                            dueDate = entry.optString("dueDate", "Not provided"),
                            ransomwareUse = entry.optString("knownRansomwareCampaignUse", "Unknown")
                        )
                    )
                }
            }.sortedByDescending { it.dateAdded }
        } finally {
            connection.disconnect()
        }
    }

    fun formattedNow(): String = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss z")
        .withZone(ZoneId.systemDefault())
        .format(Instant.now())
}
