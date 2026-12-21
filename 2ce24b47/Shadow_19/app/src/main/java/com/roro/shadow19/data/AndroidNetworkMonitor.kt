package com.roro.shadow19.data

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.TrafficStats
import android.os.Build
import com.roro.shadow19.domain.NetworkSnapshot
import java.net.NetworkInterface
import java.time.Instant

class AndroidNetworkMonitor(private val context: Context) {
    fun capture(): NetworkSnapshot {
        val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        val network = manager.activeNetwork
        val capabilities = network?.let(manager::getNetworkCapabilities)
        val connected = capabilities != null &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)

        val transport = when {
            capabilities == null -> "Unavailable"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "Mobile data"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "Ethernet"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_VPN) -> "VPN"
            else -> "Other / unknown"
        }

        val localAddresses = runCatching {
            NetworkInterface.getNetworkInterfaces().toList()
                .filter { it.isUp && !it.isLoopback }
                .flatMap { iface -> iface.inetAddresses.toList() }
                .filter { !it.isLoopbackAddress && !it.isLinkLocalAddress }
                .map { it.hostAddress?.substringBefore('%') ?: "" }
                .filter { it.isNotBlank() }
                .distinct()
        }.getOrDefault(emptyList())

        fun bytes(value: Long): Long? = value.takeIf { it >= 0L }

        return NetworkSnapshot(
            connected = connected,
            transport = transport,
            localAddresses = localAddresses,
            rxBytesSinceBoot = bytes(TrafficStats.getTotalRxBytes()),
            txBytesSinceBoot = bytes(TrafficStats.getTotalTxBytes()),
            measuredAt = Instant.now().toString()
        )
    }
}
