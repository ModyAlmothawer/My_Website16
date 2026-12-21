package com.roro.shadow19.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import java.util.Base64
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Book
import androidx.compose.material.icons.filled.Build
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.Dashboard
import androidx.compose.material.icons.filled.ErrorOutline
import androidx.compose.material.icons.filled.Explore
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Security
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material.icons.filled.Terminal
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.roro.shadow19.data.AndroidNetworkMonitor
import com.roro.shadow19.data.CisaKevRepository
import com.roro.shadow19.domain.KevItem
import com.roro.shadow19.domain.LabStep
import com.roro.shadow19.domain.NetworkSnapshot
import com.roro.shadow19.ui.theme.ShadowBackground
import com.roro.shadow19.ui.theme.ShadowBlue
import com.roro.shadow19.ui.theme.ShadowDanger
import com.roro.shadow19.ui.theme.ShadowGold
import com.roro.shadow19.ui.theme.ShadowGreen
import com.roro.shadow19.ui.theme.ShadowMuted
import com.roro.shadow19.ui.theme.ShadowSurface
import com.roro.shadow19.ui.theme.ShadowSurfaceAlt
import com.roro.shadow19.ui.theme.ShadowText
import com.roro.shadow19.util.LocalTools
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.InetAddress
import java.net.URLDecoder
import java.net.URLEncoder
import java.net.URL
import java.nio.charset.StandardCharsets
import java.security.cert.X509Certificate
import java.util.Locale
import javax.net.ssl.HttpsURLConnection

private enum class AppScreen(val title: String) {
    HOME("مركز القيادة"), INTEL("الاستخبارات العالمية"), LABS("المختبرات"),
    ACADEMY("الأكاديمية"), TOOLBOX("صندوق الأدوات"), MONITOR("مراقبة الشبكة"),
    DIRECTORY("دليل الأدوات"), CTF("ساحة التحديات"), PROFILE("الملف الشخصي"),
    ABOUT("حول Shadow_19"), DETAIL("تفاصيل التقرير")
}

private data class Feature(
    val title: String,
    val subtitle: String,
    val screen: AppScreen,
    val icon: androidx.compose.ui.graphics.vector.ImageVector,
    val accent: Color
)

private data class ToolDefinition(val name: String, val description: String)
private data class DirectoryTool(val name: String, val category: String, val description: String, val level: String, val platform: String, val url: String)
private data class Course(val name: String, val level: String, val lessons: Int, val description: String)

@Composable
fun ShadowApp() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var screen by rememberSaveable { mutableStateOf(AppScreen.HOME) }
    var selectedKev by remember { mutableStateOf<KevItem?>(null) }
    var selectedTool by rememberSaveable { mutableStateOf<String?>(null) }
    var selectedLab by rememberSaveable { mutableIntStateOf(0) }

    var kevItems by remember { mutableStateOf(emptyList<KevItem>()) }
    var kevLoading by remember { mutableStateOf(false) }
    var kevError by remember { mutableStateOf<String?>(null) }
    var kevUpdated by remember { mutableStateOf<String?>(null) }
    var kevLoaded by remember { mutableStateOf(false) }

    var networkSnapshot by remember { mutableStateOf<NetworkSnapshot?>(null) }
    var networkError by remember { mutableStateOf<String?>(null) }
    var networkLoading by remember { mutableStateOf(false) }

    var labStarted by rememberSaveable { mutableStateOf(false) }
    var labStep by rememberSaveable { mutableIntStateOf(0) }
    var completedCourses by remember { mutableStateOf(context.getSharedPreferences("shadow19_progress", Context.MODE_PRIVATE).getStringSet("completed_courses", emptySet())?.toSet() ?: emptySet()) }

    fun refreshKev() {
        if (kevLoading) return
        kevLoading = true
        kevError = null
        scope.launch {
            runCatching { CisaKevRepository().fetchLatest() }
                .onSuccess { list ->
                    kevItems = list
                    kevUpdated = CisaKevRepository().formattedNow()
                    kevLoaded = true
                }
                .onFailure { error ->
                    kevError = error.message ?: "Unable to reach CISA right now."
                    kevLoaded = true
                }
            kevLoading = false
        }
    }

    fun refreshNetwork() {
        if (networkLoading) return
        networkLoading = true
        scope.launch {
            runCatching { withContext(Dispatchers.IO) { AndroidNetworkMonitor(context).capture() } }
                .onSuccess { networkSnapshot = it; networkError = null }
                .onFailure { networkError = it.message ?: "Network status is unavailable." }
            networkLoading = false
        }
    }

    LaunchedEffect(screen) {
        if (screen == AppScreen.INTEL && !kevLoaded) refreshKev()
        if (screen == AppScreen.MONITOR && networkSnapshot == null) refreshNetwork()
    }

    val isNested = selectedTool != null || screen == AppScreen.DETAIL
    BackHandler(enabled = screen != AppScreen.HOME || selectedTool != null) {
        when {
            selectedTool != null -> selectedTool = null
            screen == AppScreen.DETAIL -> screen = AppScreen.INTEL
            else -> screen = AppScreen.HOME
        }
    }

    Scaffold(
        containerColor = ShadowBackground,
        topBar = {
            ShadowTopBar(
                title = if (selectedTool != null) selectedTool!! else screen.title,
                showBack = screen != AppScreen.HOME,
                onBack = {
                    when {
                        selectedTool != null -> selectedTool = null
                        screen == AppScreen.DETAIL -> screen = AppScreen.INTEL
                        else -> screen = AppScreen.HOME
                    }
                },
                onHome = { screen = AppScreen.HOME; selectedTool = null }
            )
        },
        bottomBar = {
            if (!isNested) {
                ShadowNavigationBar(screen = screen, onNavigate = { screen = it; selectedTool = null })
            }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .background(ShadowBackground)
        ) {
            when {
                selectedTool != null -> ToolDetailScreen(
                    toolName = selectedTool!!,
                    onBack = { selectedTool = null }
                )
                screen == AppScreen.HOME -> HomeScreen(
                    onOpen = { screen = it },
                    isIntelFresh = kevUpdated != null,
                    activeLabs = if (labStarted) 1 else 0,
                    completedCourses = completedCourses.size
                )
                screen == AppScreen.INTEL -> IntelligenceScreen(
                    items = kevItems,
                    loading = kevLoading,
                    error = kevError,
                    lastUpdated = kevUpdated,
                    onRefresh = { refreshKev() },
                    onSelect = { selectedKev = it; screen = AppScreen.DETAIL }
                )
                screen == AppScreen.DETAIL -> selectedKev?.let { KevDetailScreen(it) } ?: EmptyState("لا يوجد تقرير محدد")
                screen == AppScreen.LABS -> LabsScreen(
                    selectedLab = selectedLab,
                    labStarted = labStarted,
                    labStep = labStep,
                    onSelectLab = { selectedLab = it; labStarted = false; labStep = 0 },
                    onStart = { labStarted = true; labStep = 0 },
                    onNext = { if (labStep < labStepsFor(selectedLab).lastIndex) labStep++ else labStarted = false },
                    onReset = { labStarted = false; labStep = 0 }
                )
                screen == AppScreen.ACADEMY -> AcademyScreen(
                    completed = completedCourses,
                    onComplete = { course ->
                        completedCourses = completedCourses + course
                        context.getSharedPreferences("shadow19_progress", Context.MODE_PRIVATE)
                            .edit().putStringSet("completed_courses", completedCourses).apply()
                    }
                )
                screen == AppScreen.TOOLBOX -> ToolboxScreen(onOpenTool = { selectedTool = it })
                screen == AppScreen.MONITOR -> MonitorScreen(
                    snapshot = networkSnapshot,
                    loading = networkLoading,
                    error = networkError,
                    onRefresh = { refreshNetwork() }
                )
                screen == AppScreen.DIRECTORY -> DirectoryScreen(onOpenWebsite = { openUrl(context, it) })
                screen == AppScreen.CTF -> CtfScreen()
                screen == AppScreen.PROFILE -> ProfileScreen(completedCourses.size)
                screen == AppScreen.ABOUT -> AboutScreen()
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun ShadowTopBar(title: String, showBack: Boolean, onBack: () -> Unit, onHome: () -> Unit) {
    TopAppBar(
        title = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(ShadowSurfaceAlt),
                    contentAlignment = Alignment.Center
                ) {
                    Text("19", color = ShadowGreen, fontSize = 17.sp, fontWeight = FontWeight.Black)
                }
                Spacer(Modifier.width(10.dp))
                Column {
                    Text("Shadow_19", color = ShadowText, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("RORO  •  $title", color = ShadowMuted, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
        },
        navigationIcon = {
            if (showBack) {
                IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = ShadowText) }
            }
        },
        actions = {
            IconButton(onClick = onHome) { Icon(Icons.Default.Home, contentDescription = "Home", tint = ShadowGreen) }
        },
        colors = TopAppBarDefaults.topAppBarColors(containerColor = ShadowBackground)
    )
}

@Composable
private fun ShadowNavigationBar(screen: AppScreen, onNavigate: (AppScreen) -> Unit) {
    val navItems = listOf(
        Triple(AppScreen.HOME, "الرئيسية", Icons.Default.Dashboard),
        Triple(AppScreen.INTEL, "Intel", Icons.Default.Explore),
        Triple(AppScreen.LABS, "Labs", Icons.Default.Terminal),
        Triple(AppScreen.ACADEMY, "Academy", Icons.Default.Book),
        Triple(AppScreen.TOOLBOX, "Tools", Icons.Default.Build)
    )
    NavigationBar(containerColor = ShadowSurface, contentColor = ShadowText, windowInsets = WindowInsets.navigationBars) {
        navItems.forEach { (target, label, icon) ->
            NavigationBarItem(
                selected = screen == target,
                onClick = { onNavigate(target) },
                icon = { Icon(icon, contentDescription = label) },
                label = { Text(label, fontSize = 9.sp, maxLines = 1) },
                alwaysShowLabel = true
            )
        }
    }
}

@Composable
private fun HomeScreen(
    onOpen: (AppScreen) -> Unit,
    isIntelFresh: Boolean,
    activeLabs: Int,
    completedCourses: Int
) {
    val features = listOf(
        Feature("Global Cyber Intelligence", "أخبار وثغرات من مصادر موثوقة", AppScreen.INTEL, Icons.Default.Explore, ShadowBlue),
        Feature("Cyber Labs", "تدريب تفاعلي داخل بيئات آمنة", AppScreen.LABS, Icons.Default.Terminal, ShadowGreen),
        Feature("Cyber Academy", "مسارات تعلم وتقدم محفوظ", AppScreen.ACADEMY, Icons.Default.Book, ShadowGold),
        Feature("Cyber Toolbox", "أدوات محلية تعمل على الجهاز", AppScreen.TOOLBOX, Icons.Default.Build, ShadowBlue),
        Feature("Network Monitor", "حالة اتصال Android الفعلية", AppScreen.MONITOR, Icons.Default.Wifi, ShadowGreen),
        Feature("Tools Directory", "أدوات احترافية وروابطها الرسمية", AppScreen.DIRECTORY, Icons.Default.Security, ShadowGold),
        Feature("CTF Arena", "تحديات تعليمية أصلية", AppScreen.CTF, Icons.Default.Lock, ShadowBlue),
        Feature("Profile & Progress", "تقدمك وإعداداتك", AppScreen.PROFILE, Icons.Default.AccountCircle, ShadowGreen),
        Feature("About & Privacy", "الشفافية وسياسة البيانات", AppScreen.ABOUT, Icons.Default.Info, ShadowGold)
    )
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp, vertical = 10.dp)) {
        Card(
            colors = CardDefaults.cardColors(containerColor = ShadowSurface),
            shape = RoundedCornerShape(24.dp),
            border = BorderStroke(1.dp, ShadowGreen.copy(alpha = 0.25f)),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(Modifier.padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(color = ShadowGreen.copy(alpha = 0.12f), shape = CircleShape) {
                        Icon(Icons.Default.Shield, contentDescription = null, tint = ShadowGreen, modifier = Modifier.padding(10.dp).size(28.dp))
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text("CYBER COMMAND CENTER", color = ShadowGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                        Text("مركز القيادة السيبراني", color = ShadowText, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    }
                    Text("RORO", color = ShadowGold, fontSize = 12.sp, fontWeight = FontWeight.Black)
                }
                Spacer(Modifier.height(12.dp))
                Text(
                    "منصة تعليم وتحليل دفاعي تجمع المختبرات والأدوات والمعلومات الأمنية في مساحة واحدة.",
                    color = ShadowMuted, fontSize = 13.sp, lineHeight = 20.sp
                )
                Spacer(Modifier.height(14.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusPill(if (isIntelFresh) "CISA: UPDATED" else "CISA: NOT LOADED", if (isIntelFresh) ShadowGreen else ShadowGold)
                    StatusPill("LABS: $activeLabs ACTIVE", ShadowBlue)
                }
            }
        }
        Spacer(Modifier.height(16.dp))
        SectionHeading("لوحة الحالة", "OVERVIEW")
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MetricCard("Learning progress", "$completedCourses courses", Icons.Default.Book, ShadowGold, Modifier.weight(1f))
            MetricCard("Active labs", "$activeLabs running", Icons.Default.Terminal, ShadowGreen, Modifier.weight(1f))
        }
        Spacer(Modifier.height(18.dp))
        SectionHeading("الأقسام الرئيسية", "CORE MODULES")
        features.chunked(2).forEach { rowFeatures ->
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                rowFeatures.forEach { feature ->
                    FeatureCard(feature, Modifier.weight(1f)) { onOpen(feature.screen) }
                }
                if (rowFeatures.size == 1) Spacer(Modifier.weight(1f))
            }
            Spacer(Modifier.height(10.dp))
        }
        Spacer(Modifier.height(8.dp))
        Card(colors = CardDefaults.cardColors(containerColor = ShadowSurfaceAlt), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
            Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Default.Info, contentDescription = null, tint = ShadowBlue)
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text("شفافية البيانات", color = ShadowText, fontWeight = FontWeight.SemiBold)
                    Text("المؤشرات الحية تُعرض فقط بعد جلبها من مصدرها. لا توجد أرقام تجريبية معروضة كأنها مباشرة.", color = ShadowMuted, fontSize = 11.sp)
                }
            }
        }
        Spacer(Modifier.height(16.dp))
    }
}

@Composable
private fun FeatureCard(feature: Feature, modifier: Modifier = Modifier, onClick: () -> Unit) {
    Card(
        modifier = modifier.height(132.dp).clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = ShadowSurface),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, feature.accent.copy(alpha = 0.18f))
    ) {
        Column(Modifier.fillMaxSize().padding(13.dp), verticalArrangement = Arrangement.SpaceBetween) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Surface(color = feature.accent.copy(alpha = 0.12f), shape = RoundedCornerShape(11.dp)) {
                    Icon(feature.icon, contentDescription = null, tint = feature.accent, modifier = Modifier.padding(8.dp).size(22.dp))
                }
                Spacer(Modifier.weight(1f))
                Icon(Icons.Default.ChevronRight, contentDescription = null, tint = ShadowMuted, modifier = Modifier.size(18.dp))
            }
            Column {
                Text(feature.title, color = ShadowText, fontWeight = FontWeight.Bold, fontSize = 12.sp, maxLines = 2)
                Spacer(Modifier.height(3.dp))
                Text(feature.subtitle, color = ShadowMuted, fontSize = 10.sp, maxLines = 2, lineHeight = 14.sp)
            }
        }
    }
}

@Composable
private fun MetricCard(title: String, value: String, icon: androidx.compose.ui.graphics.vector.ImageVector, accent: Color, modifier: Modifier = Modifier) {
    Card(modifier = modifier, colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(16.dp)) {
        Column(Modifier.padding(13.dp)) {
            Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(20.dp))
            Spacer(Modifier.height(8.dp))
            Text(value, color = ShadowText, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text(title, color = ShadowMuted, fontSize = 10.sp)
        }
    }
}

@Composable
private fun IntelligenceScreen(
    items: List<KevItem>,
    loading: Boolean,
    error: String?,
    lastUpdated: String?,
    onRefresh: () -> Unit,
    onSelect: (KevItem) -> Unit
) {
    Column(Modifier.fillMaxSize().padding(horizontal = 16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.weight(1f)) {
                Text("GLOBAL CYBER INTELLIGENCE", color = ShadowGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("CISA Known Exploited Vulnerabilities", color = ShadowText, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text("مصدر رسمي • سجل الثغرات المستغلة فعليًا", color = ShadowMuted, fontSize = 11.sp)
            }
            IconButton(onClick = onRefresh, enabled = !loading) {
                if (loading) CircularProgressIndicator(modifier = Modifier.size(21.dp), strokeWidth = 2.dp, color = ShadowGreen)
                else Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = ShadowGreen)
            }
        }
        lastUpdated?.let { Text("آخر جلب ناجح: $it", color = ShadowMuted, fontSize = 10.sp, modifier = Modifier.padding(bottom = 8.dp)) }
        if (loading && items.isEmpty()) {
            LoadingState("جاري الاتصال بمصدر CISA الرسمي...")
        } else if (error != null && items.isEmpty()) {
            ErrorState("تعذر تحديث البيانات", error, "تحقق من الإنترنت ثم اضغط تحديث.", onRefresh)
        } else if (items.isEmpty()) {
            EmptyState("لم تصل سجلات من المصدر بعد", "اضغط تحديث لإعادة المحاولة.")
        } else {
            Text("${items.size} سجل مسترجع من CISA", color = ShadowGreen, fontSize = 11.sp, modifier = Modifier.padding(vertical = 8.dp))
            if (error != null) Text("آخر تحديث فشل، يتم عرض آخر بيانات تم جلبها بنجاح: $error", color = ShadowGold, fontSize = 10.sp)
            LazyColumn(contentPadding = PaddingValues(bottom = 18.dp), verticalArrangement = Arrangement.spacedBy(9.dp)) {
                items(items.take(150), key = { it.cveId }) { item -> KevCard(item) { onSelect(item) } }
            }
        }
    }
}

@Composable
private fun KevCard(item: KevItem, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = ShadowSurface),
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(1.dp, ShadowBlue.copy(alpha = 0.16f))
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(item.cveId, color = ShadowGreen, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                Spacer(Modifier.weight(1f))
                Text(item.dateAdded, color = ShadowMuted, fontSize = 10.sp)
            }
            Spacer(Modifier.height(6.dp))
            Text(item.name, color = ShadowText, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
            Text("${item.vendor} • ${item.product}", color = ShadowBlue, fontSize = 11.sp)
            Text(item.description, color = ShadowMuted, fontSize = 11.sp, maxLines = 2, overflow = TextOverflow.Ellipsis)
            Spacer(Modifier.height(5.dp))
            Text("VIEW DETAILS  ›", color = ShadowGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun KevDetailScreen(item: KevItem) {
    val context = LocalContext.current
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Text(item.cveId, color = ShadowGreen, fontSize = 13.sp, fontWeight = FontWeight.Bold)
        Text(item.name, color = ShadowText, fontSize = 22.sp, fontWeight = FontWeight.Bold)
        Text("${item.vendor} • ${item.product}", color = ShadowBlue, fontSize = 13.sp)
        Spacer(Modifier.height(14.dp))
        DetailBlock("وصف الثغرة", item.description)
        DetailBlock("درجة الخطورة / CVSS", "سجل CISA KEV لا يوفّر درجة CVSS لهذا الإدخال. راجع سجل NIST NVD لمعرفة التقييم إذا كان منشورًا.")
        DetailBlock("الإجراء المطلوب من CISA", item.requiredAction)
        DetailBlock("تاريخ الإضافة", item.dateAdded)
        DetailBlock("الموعد المحدد", item.dueDate)
        DetailBlock("استخدامها في حملات Ransomware", item.ransomwareUse)
        DetailBlock("مصدر البيانات", CisaKevRepository.SOURCE_LABEL)
        ActionButton("فتح سجل CISA", ShadowGreen) {
            openUrl(context, "https://www.cisa.gov/known-exploited-vulnerabilities-catalog")
        }
        OutlinedButton(onClick = { openUrl(context, "https://nvd.nist.gov/vuln/detail/${item.cveId}") }, modifier = Modifier.fillMaxWidth()) {
            Text("Open NIST NVD record", color = ShadowBlue)
        }
    }
}

private val labNames = listOf(
    "Web Security Lab" to "HTTP وHeaders وAuthentication وAccess Control",
    "Network Lab" to "TCP/IP وDNS وPorts وFirewall concepts",
    "Linux Lab" to "Filesystem وPermissions وProcesses",
    "Cryptography Lab" to "Hashing وEncoding وCipher concepts",
    "Digital Forensics Lab" to "Logs وMetadata وEvidence timeline",
    "Malware Analysis Lab" to "Static indicators وIOC وsafe triage"
)

private fun labStepsFor(index: Int): List<LabStep> = when (index) {
    0 -> listOf(
        LabStep("افحص استجابة HTTP", "اختَر استجابة تدريبية وتعرّف على مكوناتها.", "HTTP response = status line + headers + optional body", "200 OK تعني أن الطلب عولج بنجاح في المثال التعليمي."),
        LabStep("راجع Security Headers", "تعرّف على وظيفة Content-Security-Policy وHSTS.", "CSP limits allowed content sources; HSTS requests HTTPS-only access.", "وجود سياسة واضحة يقلل بعض مخاطر المتصفح، لكنه لا يثبت أمان التطبيق بالكامل."),
        LabStep("افهم التحكم في الوصول", "قارن بين صلاحية المستخدم والمالك داخل سيناريو محلي.", "Authorization must be enforced server-side for every protected object.", "لا تعتمد على إخفاء الزر في الواجهة كوسيلة حماية.")
    )
    1 -> listOf(
        LabStep("طبقات TCP/IP", "رتّب الطبقات من التطبيق إلى الوصول للشبكة.", "Application → Transport → Internet → Link", "كل طبقة تقدم وظيفة مختلفة لنقل البيانات."),
        LabStep("استكشاف DNS", "تعرف على تحويل اسم النطاق إلى عنوان IP.", "DNS maps domain names to resource records such as A and AAAA.", "DNS lookup لا يثبت أن الخادم موثوق أو آمن."),
        LabStep("مفهوم المنافذ", "اربط الخدمات بمنافذها الشائعة من خلال جدول تعليمي.", "A port identifies an application endpoint on a host.", "وجود منفذ مفتوح ليس دليلًا منفردًا على وجود ثغرة.")
    )
    2 -> listOf(
        LabStep("نظام الملفات", "تعرّف على المسارات والمجلدات الرئيسية في Linux.", "/etc stores configuration; /var stores variable data; /home stores user files.", "افهم وظيفة المسار قبل تغيير أي ملف."),
        LabStep("الصلاحيات", "اقرأ صيغة rwx للمالك والمجموعة والآخرين.", "r=4, w=2, x=1; permission bits are evaluated per class.", "أقل صلاحية مناسبة أفضل من منح صلاحيات واسعة."),
        LabStep("إدارة العمليات", "ميّز بين PID واستهلاك الموارد وحالة العملية.", "A process is a running program instance with a process identifier.", "أوقف العمليات فقط بعد فهم أثرها.")
    )
    3 -> listOf(
        LabStep("Hash مقابل Encoding", "حدد الفرق بين تحويل قابل للعكس وبصمة أحادية الاتجاه.", "Base64 is encoding; SHA-256 is a cryptographic hash function.", "Base64 ليس تشفيرًا ولا يحمي سرية البيانات."),
        LabStep("مفهوم Salt", "افهم لماذا يُستخدم salt مع تخزين كلمات المرور.", "A unique random salt reduces precomputed hash reuse.", "استخدم password hashing algorithms مخصصة مثل Argon2id في الأنظمة الفعلية."),
        LabStep("المفاتيح", "ميّز بين التشفير المتماثل وغير المتماثل.", "Symmetric crypto uses one shared key; asymmetric crypto uses a key pair.", "إدارة المفاتيح جزء أساسي من أمن التشفير.")
    )
    4 -> listOf(
        LabStep("تحليل سجل", "ابحث عن طابع زمني ومستوى الخطورة ومصدر الحدث.", "Timestamp + source + event + severity form a useful log record.", "السياق والتوقيت مهمان قبل تصنيف الحدث."),
        LabStep("بناء Timeline", "رتّب ثلاثة أحداث تدريبية حسب الوقت.", "Normalize timestamps to one timezone before correlation.", "التزامن الزمني يساعد على فهم تسلسل الحادث."),
        LabStep("حفظ الأدلة", "تعرف على أهمية Hash للأدلة قبل التحليل.", "Record cryptographic hashes and chain-of-custody metadata.", "لا تعدّل النسخة الأصلية من الدليل.")
    )
    else -> listOf(
        LabStep("مؤشرات آمنة", "تعرف على IOC مثل domain أو IP أو file hash.", "An IOC is a clue requiring contextual validation.", "لا تتعامل مع المؤشر منفردًا على أنه تأكيد اختراق."),
        LabStep("تحليل ثابت", "افحص خصائص ملف تجريبي دون تشغيله.", "Static triage can include hashes, file type and metadata.", "لا تشغّل عينات مشبوهة على هاتفك أو جهازك الأساسي."),
        LabStep("خطوة الاستجابة", "حدد الإجراء الدفاعي الأول عند الاشتباه.", "Preserve evidence, isolate carefully, document and escalate.", "اتبع خطة الاستجابة المعتمدة لدى الجهة المالكة للنظام.")
    )
}

@Composable
private fun LabsScreen(
    selectedLab: Int,
    labStarted: Boolean,
    labStep: Int,
    onSelectLab: (Int) -> Unit,
    onStart: () -> Unit,
    onNext: () -> Unit,
    onReset: () -> Unit
) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        SectionHeading("اختر بيئة التدريب", "SAFE CYBER LABS")
        labNames.forEachIndexed { index, pair ->
            SelectableRow(pair.first, pair.second, selected = selectedLab == index) { onSelectLab(index) }
        }
        Spacer(Modifier.height(12.dp))
        Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(20.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp)) {
                Text(labNames[selectedLab].first.uppercase(Locale.ROOT), color = ShadowGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(labNames[selectedLab].second, color = ShadowMuted, fontSize = 12.sp)
                Spacer(Modifier.height(12.dp))
                if (!labStarted) {
                    Text("المختبر جاهز للبدء. جميع الأمثلة محلية وتعليمية ولا تنفذ عمليات على أنظمة خارجية.", color = ShadowText, fontSize = 13.sp)
                    Spacer(Modifier.height(12.dp))
                    ActionButton("START LAB", ShadowGreen, onStart)
                } else {
                    val steps = labStepsFor(selectedLab)
                    val step = steps[labStep.coerceIn(0, steps.lastIndex)]
                    StatusPill("STEP ${labStep + 1} / ${steps.size}", ShadowBlue)
                    Spacer(Modifier.height(10.dp))
                    Text(step.title, color = ShadowText, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                    Text(step.detail, color = ShadowMuted, fontSize = 13.sp)
                    DetailBlock("TECHNICAL NOTE", step.technical)
                    DetailBlock("EXPECTED LEARNING", step.expected)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = onNext, modifier = Modifier.weight(1f), colors = ButtonDefaults.buttonColors(containerColor = ShadowGreen, contentColor = Color.Black)) {
                            Text(if (labStep == steps.lastIndex) "FINISH LAB" else "NEXT STEP")
                        }
                        OutlinedButton(onClick = onReset, modifier = Modifier.weight(1f)) { Text("RESET LAB", color = ShadowText) }
                    }
                }
            }
        }
        Spacer(Modifier.height(10.dp))
        Text("ملاحظة سلامة: المختبرات الحالية محاكاة تعليمية داخل التطبيق. لن يتم تشغيل أو فتح ملفات خبيثة أو اختبار أهداف خارجية.", color = ShadowGold, fontSize = 11.sp)
    }
}

private val courses = listOf(
    Course("Cybersecurity Fundamentals", "Beginner", 8, "المفاهيم الأساسية وإدارة المخاطر ومبادئ الحماية."),
    Course("Computer Networking", "Beginner", 10, "الشبكات وTCP/IP وDNS والتوجيه."),
    Course("Linux for Security", "Beginner", 9, "الملفات والصلاحيات والعمليات وسطر الأوامر التعليمي."),
    Course("Web Security & OWASP", "Intermediate", 12, "جلسات المستخدم والتحقق والتحكم في الوصول."),
    Course("Python for Security", "Intermediate", 10, "أساسيات Python لمعالجة السجلات والبيانات."),
    Course("Digital Forensics", "Advanced", 9, "جمع الأدلة وتحليل السجلات وبناء الخط الزمني."),
    Course("SOC Analyst", "Advanced", 12, "مراقبة التنبيهات والفرز والاستجابة للحوادث."),
    Course("Threat Intelligence", "Advanced", 8, "مصادر التهديدات وIOC والتحقق من السياق.")
)

@Composable
private fun AcademyScreen(completed: Set<String>, onComplete: (String) -> Unit) {
    val progress = (completed.size.toFloat() / courses.size).coerceIn(0f, 1f)
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp)) {
                Text("CYBER ACADEMY", color = ShadowGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("رحلتك التعليمية", color = ShadowText, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                Text("${completed.size} من ${courses.size} مسارات مكتملة", color = ShadowMuted, fontSize = 12.sp)
                Spacer(Modifier.height(10.dp))
                androidx.compose.material3.LinearProgressIndicator(progress = { progress }, modifier = Modifier.fillMaxWidth(), color = ShadowGreen, trackColor = ShadowSurfaceAlt)
            }
        }
        Spacer(Modifier.height(14.dp))
        courses.forEach { course ->
            val done = course.name in completed
            Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth().padding(bottom = 9.dp)) {
                Column(Modifier.padding(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(course.name, color = ShadowText, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                            Text("${course.level} • ${course.lessons} lessons", color = ShadowBlue, fontSize = 10.sp)
                        }
                        if (done) Icon(Icons.Default.CheckCircle, contentDescription = "Completed", tint = ShadowGreen)
                    }
                    Text(course.description, color = ShadowMuted, fontSize = 11.sp, modifier = Modifier.padding(top = 5.dp))
                    TextButton(onClick = { if (!done) onComplete(course.name) }, enabled = !done, modifier = Modifier.align(Alignment.End)) {
                        Text(if (done) "COMPLETED" else "MARK PATH COMPLETE", color = if (done) ShadowGreen else ShadowBlue)
                    }
                }
            }
        }
        Text("ملاحظة: هذه الدفعة تحتوي على مسارات تأسيسية وتسجيل تقدم. كتابة الدروس الكاملة والاختبارات التفصيلية تأتي كحزمة محتوى مستقلة في مرحلة الأكاديمية.", color = ShadowGold, fontSize = 11.sp)
    }
}

private val toolDefinitions = listOf(
    ToolDefinition("Password Strength Analyzer", "تقييم محلي لقوة كلمة مرور تجريبية"),
    ToolDefinition("SHA-256 Hash Calculator", "إنشاء بصمة SHA-256 محليًا"),
    ToolDefinition("Base64 Converter", "ترميز وفك ترميز Base64"),
    ToolDefinition("URL Decoder", "فك وترميز URL encoding"),
    ToolDefinition("JWT Decoder", "عرض Header وPayload دون التحقق من التوقيع"),
    ToolDefinition("JSON Viewer", "تنسيق والتحقق من JSON"),
    ToolDefinition("HTTP Header Inspector", "تحليل ترويسات الأمان المدخلة"),
    ToolDefinition("DNS Lookup", "حل اسم نطاق عبر DNS النظام"),
    ToolDefinition("IP Information Viewer", "تصنيف IPv4 وIPv6 محليًا"),
    ToolDefinition("SSL Certificate Inspector", "قراءة شهادة TLS لمضيف عام"),
    ToolDefinition("Subnet Calculator", "حساب Network وBroadcast لـ IPv4 CIDR"),
    ToolDefinition("CIDR Calculator", "تحليل بادئة الشبكة وعدد العناوين"),
    ToolDefinition("Port Learning Explorer", "مرجع تعليمي للمنافذ والخدمات"),
    ToolDefinition("Regex Tester", "مطابقة نمط مع نص محلي"),
    ToolDefinition("File Signature Viewer", "التعرف على أنواع ملفات من Hex signature"),
    ToolDefinition("Log Analyzer", "تحليل مؤشرات عامة داخل سجل نصي"),
    ToolDefinition("Caesar Cipher Demo", "تشفير وفك قيصر التعليمي"),
    ToolDefinition("Security Checklist", "قائمة مراجعة دفاعية أساسية"),
    ToolDefinition("IOC Viewer", "تمييز مؤشرات IP وDomain وHash"),
    ToolDefinition("Cyber Glossary", "قاموس مصطلحات سيبرانية")
)

@Composable
private fun ToolboxScreen(onOpenTool: (String) -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        SectionHeading("أدوات مستقلة", "CYBER TOOLBOX")
        toolDefinitions.forEach { tool ->
            SelectableRow(tool.name, tool.description, selected = false) { onOpenTool(tool.name) }
        }
        Text("تعمل الأدوات المحلية على الجهاز. DNS وTLS تتصلان بالخدمة العامة المطلوبة فقط عند تشغيلهما.", color = ShadowMuted, fontSize = 11.sp)
    }
}

@Composable
private fun ToolDetailScreen(toolName: String, onBack: () -> Unit) {
    // Tool inputs may contain tokens or private logs; do not persist them in saved-instance state.
    var input by remember(toolName) { mutableStateOf("") }
    var secondaryInput by remember(toolName) { mutableStateOf("") }
    var output by remember(toolName) { mutableStateOf<String?>(null) }
    var busy by remember { mutableStateOf(false) }
    var mode by rememberSaveable(toolName) { mutableStateOf("ENCODE") }
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("CYBER TOOLBOX", color = ShadowGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                Text(toolName, color = ShadowText, fontSize = 20.sp, fontWeight = FontWeight.Bold)
            }
            IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back", tint = ShadowMuted) }
        }
        Text(toolDescription(toolName), color = ShadowMuted, fontSize = 12.sp)
        Spacer(Modifier.height(12.dp))

        if (toolName == "Base64 Converter") {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = mode == "ENCODE", onClick = { mode = "ENCODE" }, label = { Text("ENCODE") })
                FilterChip(selected = mode == "DECODE", onClick = { mode = "DECODE" }, label = { Text("DECODE") })
            }
        }
        if (toolName == "Regex Tester") {
            OutlinedTextField(value = input, onValueChange = { input = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Regex pattern") }, minLines = 1)
            Spacer(Modifier.height(8.dp))
            OutlinedTextField(value = secondaryInput, onValueChange = { secondaryInput = it }, modifier = Modifier.fillMaxWidth(), label = { Text("Text to test") }, minLines = 3)
        } else {
            OutlinedTextField(
                value = input,
                onValueChange = { input = it },
                modifier = Modifier.fillMaxWidth(),
                label = { Text(toolInputLabel(toolName)) },
                minLines = when {
                    toolName in listOf("Password Strength Analyzer", "JWT Decoder") -> 1
                    toolName in listOf("JSON Viewer", "HTTP Header Inspector", "Log Analyzer", "File Signature Viewer") -> 4
                    else -> 2
                },
                singleLine = toolName in listOf("Password Strength Analyzer", "JWT Decoder"),
                visualTransformation = if (toolName in listOf("Password Strength Analyzer", "JWT Decoder")) PasswordVisualTransformation() else VisualTransformation.None
            )
        }
        Spacer(Modifier.height(10.dp))
        ActionButton(if (busy) "PROCESSING..." else toolActionLabel(toolName, mode), ShadowGreen) {
            if (!busy) {
                busy = true
                output = null
                scope.launch {
                    val result = runCatching {
                        withContext(Dispatchers.Default) { executeTool(toolName, input, secondaryInput, mode) }
                    }
                    output = result.fold({ it }, { "Error: ${it.message ?: "Unable to process input."}" })
                    busy = false
                }
            }
        }
        if (busy) {
            CircularProgressIndicator(color = ShadowGreen, modifier = Modifier.padding(14.dp))
        }
        output?.let { resultText ->
            Spacer(Modifier.height(12.dp))
            Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(14.dp)) {
                    Text("RESULT", color = ShadowGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    Text(resultText, color = ShadowText, fontSize = 12.sp, lineHeight = 18.sp)
                    TextButton(onClick = {
                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager
                        clipboard.setPrimaryClip(android.content.ClipData.newPlainText("Shadow_19 result", resultText))
                    }) { Text("COPY RESULT", color = ShadowBlue) }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Text(toolSafetyNote(toolName), color = ShadowGold, fontSize = 11.sp)
    }
}

private suspend fun executeTool(name: String, input: String, secondary: String, mode: String): String {
    return when (name) {
        "Password Strength Analyzer" -> LocalTools.passwordAssessment(input)
        "SHA-256 Hash Calculator" -> "SHA-256\n${LocalTools.sha256(input)}"
        "Base64 Converter" -> if (mode == "ENCODE") LocalTools.encodeBase64(input) else LocalTools.decodeBase64(input)
        "URL Decoder" -> "Decoded:\n${URLDecoder.decode(input, StandardCharsets.UTF_8.name())}\n\nEncoded:\n${URLEncoder.encode(input, StandardCharsets.UTF_8.name())}"
        "JWT Decoder" -> {
            val parts = input.trim().split('.')
            require(parts.size == 3) { "A JWT should contain three dot-separated parts." }
            fun decode(part: String): String = String(Base64.getUrlDecoder().decode(part), StandardCharsets.UTF_8)
            "HEADER\n${JSONObject(decode(parts[0])).toString(2)}\n\nPAYLOAD\n${JSONObject(decode(parts[1])).toString(2)}\n\nWarning: this only decodes content; it does not verify signature or trust."
        }
        "JSON Viewer" -> {
            val value = input.trim()
            if (value.startsWith("[")) JSONArray(value).toString(2) else JSONObject(value).toString(2)
        }
        "HTTP Header Inspector" -> inspectHeaders(input)
        "DNS Lookup" -> withContext(Dispatchers.IO) {
            val host = input.trim().removePrefix("https://").removePrefix("http://").substringBefore('/').substringBefore(':')
            require(host.isNotBlank()) { "Enter a domain name." }
            val addresses = InetAddress.getAllByName(host)
            "Host: $host\nResolved addresses:\n" + addresses.joinToString("\n") { "• ${it.hostAddress}" } + "\n\nDNS resolver: Android system resolver."
        }
        "IP Information Viewer" -> ipInfo(input.trim())
        "SSL Certificate Inspector" -> withContext(Dispatchers.IO) {
            val host = input.trim().removePrefix("https://").removePrefix("http://").substringBefore('/').substringBefore(':')
            require(host.isNotBlank()) { "Enter a hostname." }
            val connection = (URL("https://$host").openConnection() as HttpsURLConnection).apply {
                connectTimeout = 10_000; readTimeout = 10_000; requestMethod = "HEAD"
            }
            try {
                connection.connect()
                val cert = connection.serverCertificates.firstOrNull() as? X509Certificate ?: error("No X.509 server certificate available.")
                "Host: $host\nSubject: ${cert.subjectX500Principal.name}\nIssuer: ${cert.issuerX500Principal.name}\nValid from: ${cert.notBefore}\nValid until: ${cert.notAfter}\nSerial: ${cert.serialNumber.toString(16)}\n\nTLS connection succeeded. Certificate details are informational, not a full security audit."
            } finally { connection.disconnect() }
        }
        "Subnet Calculator", "CIDR Calculator" -> subnetInfo(input.trim())
        "Port Learning Explorer" -> portInfo(input.trim())
        "Regex Tester" -> {
            require(input.isNotBlank()) { "Enter a regular expression." }
            val regex = Regex(input)
            val matches = regex.findAll(secondary).toList()
            "Matches: ${matches.size}\n" + if (matches.isEmpty()) "No match found." else matches.take(50).joinToString("\n") { "• ${it.value} (index ${it.range.first})" }
        }
        "File Signature Viewer" -> fileSignature(input)
        "Log Analyzer" -> analyzeLog(input)
        "Caesar Cipher Demo" -> caesar(input, 3)
        "Security Checklist" -> "DEFENSIVE CHECKLIST\n[ ] Enable MFA on privileged accounts\n[ ] Apply security updates\n[ ] Use unique passwords and a password manager\n[ ] Back up critical data and test restore\n[ ] Review least-privilege access\n[ ] Monitor authentication and admin events\n[ ] Keep an incident response contact list\n\nMark each item after verifying it in your own environment."
        "IOC Viewer" -> iocInfo(input.trim())
        "Cyber Glossary" -> glossary(input.trim())
        else -> error("This tool is not available in this build.")
    }
}

private fun inspectHeaders(text: String): String {
    val headers = text.lines().mapNotNull { line ->
        val index = line.indexOf(':')
        if (index <= 0) null else line.substring(0, index).trim().lowercase() to line.substring(index + 1).trim()
    }.toMap()
    require(headers.isNotEmpty()) { "Paste response headers as Name: value lines." }
    val checks = listOf(
        "strict-transport-security" to "HSTS",
        "content-security-policy" to "Content Security Policy",
        "x-content-type-options" to "MIME sniffing protection",
        "x-frame-options" to "Clickjacking defense (legacy header)",
        "referrer-policy" to "Referrer policy",
        "permissions-policy" to "Browser permissions policy"
    )
    return checks.joinToString("\n") { (key, label) -> "${if (headers.containsKey(key)) "[FOUND]" else "[MISSING]"} $label${headers[key]?.let { ": $it" } ?: ""}" } +
        "\n\nThis is a header-presence review only. Correctness depends on deployment context."
}

private fun ipInfo(value: String): String {
    require(value.isNotBlank()) { "Enter an IPv4 or IPv6 address." }
    val address = InetAddress.getByName(value)
    require(address.hostAddress.substringBefore('%').equals(value, ignoreCase = true) || value.contains(':') || value.count { it == '.' } == 3) { "Input does not look like a literal IP address." }
    val type = when {
        address.isLoopbackAddress -> "Loopback"
        address.isSiteLocalAddress -> "Private / site-local"
        address.isLinkLocalAddress -> "Link-local"
        address.isMulticastAddress -> "Multicast"
        else -> "Public or globally scoped (classification only)"
    }
    return "Address: ${address.hostAddress}\nFamily: IPv${if (address.address.size == 4) 4 else 6}\nClassification: $type\n\nGeolocation and ownership are not inferred by this local tool."
}

private fun subnetInfo(cidr: String): String {
    val parts = cidr.split('/')
    require(parts.size == 2) { "Use IPv4 CIDR notation, e.g. 192.168.10.0/24" }
    val bytes = InetAddress.getByName(parts[0]).address
    require(bytes.size == 4) { "IPv4 CIDR only in this calculator." }
    val prefix = parts[1].toIntOrNull() ?: error("Invalid prefix length.")
    require(prefix in 0..32) { "Prefix must be from 0 to 32." }
    val ip = bytes.fold(0L) { acc, byte -> (acc shl 8) or (byte.toLong() and 0xff) }
    val mask = if (prefix == 0) 0L else (0xffffffffL shl (32 - prefix)) and 0xffffffffL
    val network = ip and mask
    val broadcast = network or (mask xor 0xffffffffL)
    fun dotted(value: Long) = (24 downTo 0 step 8).joinToString(".") { ((value shr it) and 255).toString() }
    val total = 1L shl (32 - prefix)
    val usable = when (prefix) { 32 -> 1; 31 -> 2; else -> (total - 2).coerceAtLeast(0) }
    return "Network: ${dotted(network)}\nBroadcast: ${dotted(broadcast)}\nSubnet mask: ${dotted(mask)}\nPrefix: /$prefix\nTotal addresses: $total\nUsable host addresses (traditional): $usable"
}

private fun portInfo(value: String): String {
    val port = value.toIntOrNull() ?: error("Enter a port number from 0 to 65535.")
    require(port in 0..65535) { "Port number must be from 0 to 65535." }
    val service = mapOf(20 to "FTP data", 21 to "FTP control", 22 to "SSH", 23 to "Telnet", 25 to "SMTP", 53 to "DNS", 80 to "HTTP", 110 to "POP3", 123 to "NTP", 143 to "IMAP", 443 to "HTTPS", 445 to "SMB", 587 to "SMTP submission", 853 to "DNS over TLS", 993 to "IMAPS", 3306 to "MySQL", 3389 to "RDP", 5432 to "PostgreSQL", 6379 to "Redis", 8080 to "HTTP alternate") [port] ?: "No common service label in this compact reference."
    return "Port: $port\nCommon service: $service\n\nReference only. This does not scan or connect to a host."
}

private fun fileSignature(text: String): String {
    val hex = text.replace("0x", "").replace(" ", "").replace(":", "").replace("-", "").uppercase()
    require(hex.isNotBlank() && hex.length % 2 == 0 && hex.all { it in "0123456789ABCDEF" }) { "Enter even-length hexadecimal bytes, e.g. 25504446" }
    val signatures = listOf("25504446" to "PDF", "89504E47" to "PNG", "FFD8FF" to "JPEG", "504B0304" to "ZIP / Office Open XML", "7F454C46" to "ELF executable", "4D5A" to "Windows PE / DOS executable", "1F8B" to "GZIP")
    val found = signatures.firstOrNull { hex.startsWith(it.first) }
    return "Hex bytes: $hex\nDetected type: ${found?.second ?: "Unknown signature"}\n\nSignature identification is not a malware scan and can be spoofed."
}

private fun analyzeLog(text: String): String {
    require(text.isNotBlank()) { "Paste log lines to analyze." }
    val lines = text.lines()
    val words = listOf("error", "failed", "denied", "unauthorized", "invalid", "timeout", "warning")
    val summary = words.map { word -> word to lines.count { it.contains(word, ignoreCase = true) } }
    val suspicious = lines.filter { line -> listOf("failed", "denied", "unauthorized", "invalid").any { line.contains(it, true) } }
    return "Lines analyzed: ${lines.size}\n" + summary.joinToString("\n") { "${it.first}: ${it.second}" } +
        "\n\nLines requiring review:\n" + (suspicious.take(20).joinToString("\n").ifBlank { "No matching terms found." })
}

private fun caesar(text: String, shift: Int): String = text.map { char ->
    when (char) {
        in 'a'..'z' -> 'a' + (char - 'a' + shift) % 26
        in 'A'..'Z' -> 'A' + (char - 'A' + shift) % 26
        else -> char
    }
}.joinToString("")

private fun iocInfo(value: String): String {
    require(value.isNotBlank()) { "Enter an indicator." }
    val type = when {
        value.matches(Regex("(?i)^[a-f0-9]{32}$")) -> "Possible MD5 hash"
        value.matches(Regex("(?i)^[a-f0-9]{40}$")) -> "Possible SHA-1 hash"
        value.matches(Regex("(?i)^[a-f0-9]{64}$")) -> "Possible SHA-256 hash"
        value.contains('.') && value.matches(Regex("(?i)^[a-z0-9.-]+$")) -> "Possible domain / hostname"
        value.matches(Regex("^\\d{1,3}(\\.\\d{1,3}){3}$")) -> "IPv4-like value"
        else -> "Unclassified indicator"
    }
    return "Input: $value\nType: $type\n\nFormat recognition only. No reputation lookup was performed."
}

private fun glossary(value: String): String {
    val terms = mapOf(
        "CVE" to "Common Vulnerabilities and Exposures: a public identifier for a disclosed vulnerability.",
        "CVSS" to "Common Vulnerability Scoring System: a framework for expressing vulnerability severity.",
        "IOC" to "Indicator of Compromise: an observable clue that may relate to malicious activity.",
        "SIEM" to "Security Information and Event Management: central collection and analysis of security events.",
        "MFA" to "Multi-Factor Authentication: authentication requiring more than one factor.",
        "EDR" to "Endpoint Detection and Response: monitoring and response technology for endpoints.",
        "XSS" to "Cross-Site Scripting: injection of untrusted script content into a web context.",
        "CSRF" to "Cross-Site Request Forgery: tricking an authenticated browser into an unwanted request.",
        "DNS" to "Domain Name System: resolves names to network records.",
        "TLS" to "Transport Layer Security: protocol for protecting data in transit."
    )
    if (value.isBlank()) return terms.entries.joinToString("\n\n") { "${it.key}\n${it.value}" }
    return terms.entries.filter { it.key.contains(value, true) || it.value.contains(value, true) }
        .joinToString("\n\n") { "${it.key}\n${it.value}" }.ifBlank { "No glossary entry matched. Try CVE, CVSS, IOC, SIEM, MFA, EDR, XSS, CSRF, DNS or TLS." }
}

@Composable
private fun MonitorScreen(snapshot: NetworkSnapshot?, loading: Boolean, error: String?, onRefresh: () -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text("ANDROID NETWORK STATUS", color = ShadowGreen, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text("معلومات يتيحها نظام Android", color = ShadowText, fontSize = 18.sp, fontWeight = FontWeight.Bold)
            }
            IconButton(onClick = onRefresh) { Icon(Icons.Default.Refresh, contentDescription = "Refresh", tint = ShadowGreen) }
        }
        if (snapshot == null) {
            if (loading) LoadingState("Reading Android network status...")
            else if (error != null) ErrorState("تعذرت قراءة حالة الشبكة", error, "تحقق من صلاحية الاتصال ثم أعد المحاولة.", onRefresh)
            else LoadingState("Reading Android network status...")
        } else {
            if (loading) Text("Updating network status...", color = ShadowBlue, fontSize = 10.sp)
            if (error != null) Text("تعذر التحديث الأخير: $error — يتم عرض آخر قراءة ناجحة.", color = ShadowGold, fontSize = 10.sp)
            StatusPill(if (snapshot.connected) "INTERNET CONNECTED" else "NO VALIDATED INTERNET", if (snapshot.connected) ShadowGreen else ShadowDanger)
            DetailBlock("نوع الاتصال", snapshot.transport)
            DetailBlock("حالة الإنترنت", if (snapshot.connected) "Connected and validated by Android" else "Not connected or not validated")
            DetailBlock("عناوين الشبكة المحلية", snapshot.localAddresses.joinToString("\n").ifBlank { "Unavailable on this device" })
            DetailBlock("إجمالي تنزيل الجهاز منذ الإقلاع", snapshot.rxBytesSinceBoot?.let(::formatBytes) ?: "Not exposed by this device")
            DetailBlock("إجمالي رفع الجهاز منذ الإقلاع", snapshot.txBytesSinceBoot?.let(::formatBytes) ?: "Not exposed by this device")
            DetailBlock("وقت القياس", snapshot.measuredAt)
            Text("هذه القيم ليست سرعة لحظية Mbps. عدادات TrafficStats إجمالية منذ إقلاع الجهاز وقد لا تتوفر على بعض الأجهزة. لا يراقب التطبيق اتصالات التطبيقات الأخرى أو محتواها.", color = ShadowGold, fontSize = 11.sp)
        }
    }
}

private fun formatBytes(bytes: Long): String {
    val units = listOf("B", "KB", "MB", "GB", "TB")
    var value = bytes.toDouble()
    var unit = 0
    while (value >= 1024 && unit < units.lastIndex) { value /= 1024; unit++ }
    return String.format(Locale.US, "%.2f %s", value, units[unit])
}

private val directoryTools = listOf(
    DirectoryTool("Wireshark", "Network Security", "تحليل حزم الشبكة والتقاطها على الأنظمة المدعومة.", "Intermediate", "Windows / macOS / Linux", "https://www.wireshark.org/"),
    DirectoryTool("Nmap", "Network Security", "اكتشاف الشبكات والخدمات في نطاق مصرح به.", "Intermediate", "Windows / macOS / Linux", "https://nmap.org/"),
    DirectoryTool("Burp Suite Community", "Web Security", "اختبار أمان تطبيقات الويب يدويًا.", "Intermediate", "Windows / macOS / Linux", "https://portswigger.net/burp/communitydownload"),
    DirectoryTool("OWASP ZAP", "Web Security", "فحص تطبيقات الويب واختبارات أمنية دفاعية.", "Beginner–Advanced", "Windows / macOS / Linux", "https://www.zaproxy.org/"),
    DirectoryTool("Metasploit Framework", "Penetration Testing", "إطار عمل لاختبارات الاختراق المصرح بها.", "Advanced", "Windows / macOS / Linux", "https://www.metasploit.com/"),
    DirectoryTool("Volatility", "Digital Forensics", "تحليل الذاكرة الجنائية الرقمية.", "Advanced", "Windows / macOS / Linux", "https://volatilityfoundation.org/"),
    DirectoryTool("Autopsy", "Digital Forensics", "منصة تحليل الأدلة الرقمية.", "Intermediate", "Windows / Linux", "https://www.autopsy.com/"),
    DirectoryTool("Zeek", "Network Security", "مراقبة وتحليل نشاط الشبكات وإنتاج سجلات أمنية.", "Advanced", "Linux / macOS", "https://zeek.org/"),
    DirectoryTool("Suricata", "Monitoring & SIEM", "محرك كشف تهديدات الشبكة ومنعها.", "Advanced", "Linux / Windows", "https://suricata.io/"),
    DirectoryTool("Wazuh", "Monitoring & SIEM", "منصة مفتوحة لمراقبة الأمن واكتشاف التهديدات.", "Intermediate", "Linux / Cloud", "https://wazuh.com/"),
    DirectoryTool("Snort", "Network Security", "نظام كشف ومنع التسلل للشبكات.", "Advanced", "Linux / Windows", "https://www.snort.org/")
)

@Composable
private fun DirectoryScreen(onOpenWebsite: (String) -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        SectionHeading("مكتبة الأدوات", "CYBER TOOLS DIRECTORY")
        Text("كل العناصر التالية أدوات خارجية مستقلة. زر الموقع يفتح المصدر الرسمي؛ التطبيق لا يدّعي تشغيلها داخله.", color = ShadowMuted, fontSize = 11.sp)
        Spacer(Modifier.height(10.dp))
        directoryTools.forEach { tool ->
            Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth().padding(bottom = 9.dp)) {
                Column(Modifier.padding(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(tool.name, color = ShadowText, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                            Text(tool.category, color = ShadowBlue, fontSize = 10.sp)
                        }
                        StatusPill(tool.level, ShadowGold)
                    }
                    Text(tool.description, color = ShadowMuted, fontSize = 11.sp, modifier = Modifier.padding(top = 6.dp))
                    Text("Platform: ${tool.platform}", color = ShadowMuted, fontSize = 10.sp, modifier = Modifier.padding(top = 4.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                        OutlinedButton(onClick = { onOpenWebsite(tool.url) }, modifier = Modifier.weight(1f)) { Text("OFFICIAL WEBSITE", color = ShadowGreen, fontSize = 10.sp) }
                        TextButton(onClick = { onOpenWebsite(tool.url) }) { Text("LEARN TOOL", color = ShadowBlue, fontSize = 10.sp) }
                    }
                }
            }
        }
    }
}

@Composable
private fun CtfScreen() {
    var answer by rememberSaveable { mutableStateOf("") }
    var solved by rememberSaveable { mutableStateOf(false) }
    var hint by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        SectionHeading("التحدي الأول", "CTF ARENA • WEB BASICS")
        Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp)) {
                StatusPill("BEGINNER • 100 XP", ShadowGold)
                Spacer(Modifier.height(10.dp))
                Text("Find the exposed version", color = ShadowText, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                Text("تحدٍ أصلي آمن: أمامك مقتطف تعليمي من ترويسة HTTP. استخرج قيمة Server دون تنفيذ أي طلب خارجي.", color = ShadowMuted, fontSize = 12.sp)
                Spacer(Modifier.height(12.dp))
                Surface(color = ShadowBackground, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
                    Text("HTTP/1.1 200 OK\nContent-Type: text/html\nServer: training-web/2.4\nX-Content-Type-Options: nosniff", color = ShadowGreen, fontSize = 12.sp, modifier = Modifier.padding(14.dp))
                }
                Spacer(Modifier.height(12.dp))
                OutlinedTextField(value = answer, onValueChange = { answer = it; solved = false }, modifier = Modifier.fillMaxWidth(), label = { Text("Your answer") })
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { solved = answer.trim().equals("training-web/2.4", true) }, colors = ButtonDefaults.buttonColors(containerColor = ShadowGreen, contentColor = Color.Black), modifier = Modifier.weight(1f)) { Text("SUBMIT FLAG") }
                    OutlinedButton(onClick = { hint = !hint }, modifier = Modifier.weight(1f)) { Text(if (hint) "HIDE HINT" else "SHOW HINT") }
                }
                if (hint) Text("تلميح: ابحث عن السطر الذي يبدأ بـ Server: وخذ القيمة بعد النقطتين.", color = ShadowGold, fontSize = 11.sp, modifier = Modifier.padding(top = 8.dp))
                if (solved) Text("Correct! +100 XP — أنت استخرجت قيمة Server بنجاح.", color = ShadowGreen, fontWeight = FontWeight.Bold, modifier = Modifier.padding(top = 10.dp))
            }
        }
        Spacer(Modifier.height(12.dp))
        Text("كل التحديات في هذه الدفعة تعمل على بيانات تدريب ثابتة ومملوكة للتطبيق. لا تستهدف أنظمة خارجية.", color = ShadowMuted, fontSize = 11.sp)
    }
}

@Composable
private fun ProfileScreen(completedCourses: Int) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Surface(color = ShadowSurface, shape = CircleShape, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Icon(Icons.Default.AccountCircle, contentDescription = null, tint = ShadowGreen, modifier = Modifier.padding(18.dp).size(64.dp))
        }
        Text("Shadow_19 Learner", color = ShadowText, fontWeight = FontWeight.Bold, fontSize = 20.sp, modifier = Modifier.align(Alignment.CenterHorizontally).padding(top = 10.dp))
        Text("Local profile • Account sync not configured", color = ShadowMuted, fontSize = 11.sp, modifier = Modifier.align(Alignment.CenterHorizontally))
        Spacer(Modifier.height(18.dp))
        DetailBlock("Learning progress", "$completedCourses / ${courses.size} paths marked complete")
        DetailBlock("Account status", "Guest profile stored on this device")
        DetailBlock("Privacy", "No account, cloud sync, analytics SDK or advertising SDK is configured in this first build.")
        Text("تسجيل الدخول والمزامنة السحابية واستعادة الحساب ستحتاج Backend موثوقًا وسياسة خصوصية نهائية قبل النشر التجاري.", color = ShadowGold, fontSize = 11.sp)
    }
}

@Composable
private fun AboutScreen() {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp)) {
        Text("Shadow_19", color = ShadowGreen, fontSize = 26.sp, fontWeight = FontWeight.Black)
        Text("A RORO cybersecurity learning platform", color = ShadowBlue, fontSize = 13.sp)
        Spacer(Modifier.height(14.dp))
        DetailBlock("About", "Shadow_19 is an educational and defensive cybersecurity platform. Its labs use intentionally isolated training material. External tools remain external and are clearly identified.")
        DetailBlock("Data sources", "CISA Known Exploited Vulnerabilities Catalog is fetched directly from its public JSON feed when the user opens Global Cyber Intelligence or refreshes it.")
        DetailBlock("Permissions", "Internet access and network-state access only in this build. No contacts, SMS, microphone, camera, location or accessibility permissions are requested.")
        DetailBlock("Privacy notice", "Local toolbox inputs are processed on-device except DNS and TLS inspection, which contact the hostname entered by the user. Do not enter real passwords, secrets or private logs into demonstration tools.")
        DetailBlock("Current release scope", "The first delivery includes navigation, theme, CISA KEV integration, Android network status, interactive learning flows and local mini tools. Cloud accounts, complete course content, backend feeds and signed release are not configured yet.")
        Text("Contact and legally reviewed Privacy Policy URL must be added by the publisher before Google Play submission.", color = ShadowGold, fontSize = 11.sp)
    }
}

@Composable
private fun SectionHeading(title: String, overline: String) {
    Column(Modifier.padding(bottom = 10.dp)) {
        Text(overline, color = ShadowGreen, fontSize = 10.sp, fontWeight = FontWeight.Bold)
        Text(title, color = ShadowText, fontSize = 19.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun StatusPill(text: String, color: Color) {
    Surface(color = color.copy(alpha = 0.12f), shape = RoundedCornerShape(30.dp), border = BorderStroke(1.dp, color.copy(alpha = 0.24f))) {
        Text(text, color = color, fontSize = 9.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 9.dp, vertical = 5.dp))
    }
}

@Composable
private fun SelectableRow(title: String, subtitle: String, selected: Boolean, onClick: () -> Unit) {
    Card(
        modifier = Modifier.fillMaxWidth().padding(bottom = 8.dp).clickable(onClick = onClick),
        colors = CardDefaults.cardColors(containerColor = if (selected) ShadowSurfaceAlt else ShadowSurface),
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, if (selected) ShadowGreen.copy(alpha = 0.4f) else Color.Transparent)
    ) {
        Row(Modifier.padding(13.dp), verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Text(title, color = ShadowText, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                Text(subtitle, color = ShadowMuted, fontSize = 10.sp)
            }
            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = if (selected) ShadowGreen else ShadowMuted)
        }
    }
}

@Composable
private fun DetailBlock(title: String, body: String) {
    Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(14.dp), modifier = Modifier.fillMaxWidth().padding(bottom = 9.dp)) {
        Column(Modifier.padding(13.dp)) {
            Text(title, color = ShadowBlue, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(4.dp))
            Text(body, color = ShadowText, fontSize = 12.sp, lineHeight = 18.sp)
        }
    }
}

@Composable
private fun ActionButton(text: String, accent: Color, onClick: () -> Unit) {
    Button(onClick = onClick, modifier = Modifier.fillMaxWidth(), colors = ButtonDefaults.buttonColors(containerColor = accent, contentColor = Color(0xFF07100A)), shape = RoundedCornerShape(12.dp)) {
        Text(text, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun LoadingState(message: String) {
    Column(Modifier.fillMaxWidth().padding(30.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        CircularProgressIndicator(color = ShadowGreen)
        Spacer(Modifier.height(12.dp))
        Text(message, color = ShadowMuted, fontSize = 12.sp)
    }
}

@Composable
private fun ErrorState(title: String, details: String, hint: String, onRetry: () -> Unit) {
    Card(colors = CardDefaults.cardColors(containerColor = ShadowSurface), shape = RoundedCornerShape(18.dp), modifier = Modifier.fillMaxWidth().padding(top = 12.dp)) {
        Column(Modifier.padding(16.dp)) {
            Icon(Icons.Default.ErrorOutline, contentDescription = null, tint = ShadowDanger, modifier = Modifier.size(28.dp))
            Text(title, color = ShadowText, fontWeight = FontWeight.Bold)
            Text(details, color = ShadowMuted, fontSize = 11.sp)
            Text(hint, color = ShadowGold, fontSize = 11.sp, modifier = Modifier.padding(top = 5.dp))
            TextButton(onClick = onRetry) { Text("RETRY", color = ShadowGreen) }
        }
    }
}

@Composable
private fun EmptyState(title: String, description: String = "") {
    Column(Modifier.fillMaxWidth().padding(28.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(Icons.Default.Cloud, contentDescription = null, tint = ShadowMuted, modifier = Modifier.size(38.dp))
        Text(title, color = ShadowText, fontWeight = FontWeight.SemiBold)
        if (description.isNotBlank()) Text(description, color = ShadowMuted, fontSize = 11.sp)
    }
}


private fun toolDescription(name: String): String = toolDefinitions.firstOrNull { it.name == name }?.description ?: "Educational cybersecurity utility."
private fun toolInputLabel(name: String): String = when (name) {
    "Password Strength Analyzer" -> "Test password (use a sample, not your real password)"
    "SHA-256 Hash Calculator" -> "Text to hash"
    "Base64 Converter" -> "Text or Base64 input"
    "URL Decoder" -> "URL-encoded text or plain text"
    "JWT Decoder" -> "JWT token"
    "JSON Viewer" -> "JSON document"
    "HTTP Header Inspector" -> "Paste response headers (one per line)"
    "DNS Lookup" -> "Public domain name"
    "IP Information Viewer" -> "IP address"
    "SSL Certificate Inspector" -> "Public hostname"
    "Subnet Calculator", "CIDR Calculator" -> "IPv4 CIDR, e.g. 192.168.1.0/24"
    "Port Learning Explorer" -> "Port number (0–65535)"
    "File Signature Viewer" -> "Hex bytes, e.g. 25504446"
    "Log Analyzer" -> "Paste sample log lines"
    "Caesar Cipher Demo" -> "Text to shift by 3"
    "Security Checklist" -> "No input required; press Run"
    "IOC Viewer" -> "IP, domain or hash"
    "Cyber Glossary" -> "Search term (blank lists all terms)"
    else -> "Input"
}
private fun toolActionLabel(name: String, mode: String): String = when (name) {
    "Base64 Converter" -> if (mode == "ENCODE") "ENCODE BASE64" else "DECODE BASE64"
    "DNS Lookup" -> "RUN DNS LOOKUP"
    "SSL Certificate Inspector" -> "INSPECT TLS CERTIFICATE"
    "Security Checklist" -> "SHOW CHECKLIST"
    else -> "RUN TOOL"
}
private fun toolSafetyNote(name: String): String = when (name) {
    "Password Strength Analyzer" -> "تقييم محلي تقريبي. لا تلصق كلمة مرورك الحقيقية ولا تحفظها داخل التطبيق."
    "JWT Decoder" -> "فك الترميز لا يتحقق من التوقيع ولا يثبت صحة Token. لا تدخل أسرارًا حقيقية."
    "DNS Lookup", "SSL Certificate Inspector" -> "الاتصال يتم فقط بالنطاق الذي أدخلته. استخدم نطاقًا تملكه أو لديك إذن بفحصه."
    "HTTP Header Inspector" -> "أدخل ترويسات من تطبيق تملكه أو مخول بتحليله. النتيجة ليست شهادة أمان."
    else -> "استخدم هذه الأداة للتعلم والتحليل المصرح به فقط. لا تشارك بيانات حساسة."
}

private fun openUrl(context: Context, url: String) {
    runCatching { context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) }
}
