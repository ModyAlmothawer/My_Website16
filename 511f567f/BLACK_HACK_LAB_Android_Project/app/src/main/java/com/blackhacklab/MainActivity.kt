package com.blackhacklab

import android.app.Activity
import android.os.Bundle
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.BitmapFactory
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.ColorDrawable
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.*
import android.text.InputType
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URI
import java.net.InetAddress
import java.util.Locale
import java.util.concurrent.Executors
import kotlin.math.log2

class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var root: LinearLayout
    private lateinit var target: EditText
    private lateinit var output: TextView
    private lateinit var progress: ProgressBar
    private lateinit var runButton: Button
    private val red = Color.rgb(255, 65, 55)
    private val green = Color.rgb(70, 235, 130)
    private val dark = Color.rgb(12, 8, 10)
    private val panel = Color.argb(220, 18, 12, 15)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildUi()
    }

    private fun buildUi() {
        val scroll = ScrollView(this)
        root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(22, 30, 22, 30)
            background = BitmapDrawable(resources, BitmapFactory.decodeResource(resources, R.drawable.lab_background)).apply { alpha = 115 }
        }
        scroll.addView(root)
        setContentView(scroll)

        val title = TextView(this).apply {
            text = "BLACK HACK LAB"
            textSize = 29f
            setTextColor(red)
            typeface = Typeface.create("sans-serif-black", Typeface.BOLD)
            gravity = Gravity.CENTER
        }
        root.addView(title, matchWrap())
        addText("AUTHORIZED SECURITY TESTING • v1.0.0", 12f, Color.LTGRAY, true)

        val intro = TextView(this).apply {
            text = "اختبر موقعك المصرّح لك بفحصه. النتائج تُجمع من اتصالات فعلية، وأي اختبار لم يُنفّذ سيظهر بوضوح."
            textSize = 14f
            setTextColor(Color.WHITE)
            gravity = Gravity.CENTER
            setPadding(14, 18, 14, 18)
            background = ColorDrawable(panel)
        }
        root.addView(intro, matchWrap())

        addText("رابط الموقع أو واجهة الاختبار", 15f, green, false)
        target = EditText(this).apply {
            hint = "https://example.com"
            setHintTextColor(Color.GRAY)
            setTextColor(Color.WHITE)
            textSize = 16f
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
            setSingleLine(true)
            setPadding(14, 12, 14, 12)
            background = ColorDrawable(Color.rgb(38, 24, 28))
        }
        root.addView(target, matchWrap())

        runButton = makeButton("START FULL SAFE TEST", red)
        root.addView(runButton, matchWrap())
        runButton.setOnClickListener { startScan() }

        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progress = 0
            progressTintList = android.content.res.ColorStateList.valueOf(green)
        }
        root.addView(progress, matchWrap())

        output = TextView(this).apply {
            text = "جاهز. أدخل رابط موقع تملكه أو لديك تصريح باختباره."
            textSize = 14f
            setTextColor(Color.WHITE)
            setPadding(16, 16, 16, 16)
            background = ColorDrawable(panel)
        }
        root.addView(output, matchWrap())

        addText("اختبار كلمة المرور المحلي", 19f, red, true)
        addText("هذا الاختبار لا يتصل بأي صفحة تسجيل دخول ولا يرسل كلمة المرور. أدخل كلمة اختبارية، وسيحسب التطبيق تقدير القوة ومحاكاة محلية فقط.", 13f, Color.LTGRAY, false)
        val pw = EditText(this).apply {
            hint = "كلمة مرور تجريبية"
            setHintTextColor(Color.GRAY)
            setTextColor(Color.WHITE)
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            background = ColorDrawable(Color.rgb(38, 24, 28))
            setPadding(14, 12, 14, 12)
        }
        root.addView(pw, matchWrap())
        val pwResult = TextView(this).apply {
            setTextColor(Color.WHITE); textSize = 14f; setPadding(10, 12, 10, 12)
        }
        root.addView(makeButton("حلّل قوة كلمة المرور", green).apply {
            setOnClickListener {
                val value = pw.text.toString()
                pwResult.text = if (value.isBlank()) "اكتب كلمة اختبارية أولاً." else passwordAssessment(value)
            }
        }, matchWrap())
        root.addView(pwResult, matchWrap())

        addText("مهم: لا توجد هنا ميزة تخمين كلمات مرور حسابات أو تسجيل دخول آلي. اختبار مقاومة تسجيل الدخول الفعلي يحتاج حساب اختبار وبيئة staging ونقطة قياس آمنة يجهزها مالك النظام.", 12f, Color.LTGRAY, false)
    }

    private fun startScan() {
        val raw = target.text.toString().trim()
        val parsed = try { URI(raw) } catch (_: Exception) { null }
        if (parsed == null || parsed.host.isNullOrBlank() || !(parsed.scheme == "https" || parsed.scheme == "http")) {
            output.text = "رابط غير صالح. اكتب رابطًا كاملًا يبدأ بـ https://"
            return
        }
        runButton.isEnabled = false
        progress.progress = 5
        output.text = "بدأ الفحص الفعلي…\n"
        worker.execute {
            val report = StringBuilder()
            fun line(s: String) { report.append(s).append("\n") }
            line("تقرير BLACK HACK LAB")
            line("الهدف: ${parsed.scheme}://${parsed.host}")
            line("الوقت: ${java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(java.util.Date())}")
            line("")
            try {
                val addresses = InetAddress.getAllByName(parsed.host)
                line("DNS: نجح — ${addresses.joinToString { it.hostAddress }}")
            } catch (e: Exception) {
                line("DNS: فشل — ${e.javaClass.simpleName}: ${e.message}")
            }
            runOnUiThread { progress.progress = 25; output.text = report.toString() }

            try {
                val conn = (URL(raw).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 9000
                    readTimeout = 9000
                    instanceFollowRedirects = true
                    setRequestProperty("User-Agent", "BLACK-HACK-LAB-Safe-Audit/1.0")
                }
                conn.connect()
                val code = conn.responseCode
                line("HTTP: تم الاتصال فعليًا — status $code")
                line("الرابط النهائي: ${conn.url}")
                val headers = conn.headerFields.filterKeys { it != null }.mapKeys { it.key.lowercase(Locale.ROOT) }
                val checks = listOf(
                    "strict-transport-security" to "HSTS",
                    "content-security-policy" to "Content-Security-Policy",
                    "x-content-type-options" to "X-Content-Type-Options",
                    "referrer-policy" to "Referrer-Policy",
                    "permissions-policy" to "Permissions-Policy",
                    "x-frame-options" to "X-Frame-Options"
                )
                line("")
                line("فحص ترويسات الأمان:")
                checks.forEach { (key, label) ->
                    line(if (headers.containsKey(key)) "موجودة: $label — ${headers[key]?.joinToString()}" else "غير ظاهرة: $label")
                }
                val server = headers["server"]?.joinToString()
                line("")
                line(if (server.isNullOrBlank()) "Server header: غير معلنة" else "Server header: $server (الإفصاح عنها ليس ثغرة مؤكدة)")
                val contentType = headers["content-type"]?.joinToString() ?: "غير معروف"
                line("Content-Type: $contentType")
                conn.disconnect()
            } catch (e: Exception) {
                line("HTTP: تعذر إكمال الفحص — ${e.javaClass.simpleName}: ${e.message}")
                line("قد يكون السبب شهادة TLS أو اتصالًا أو سياسة خادم؛ لم يتم اعتبار ذلك ثغرة مؤكدة.")
            }
            line("")
            line("حدود هذا الفحص:")
            line("• فحص قراءة واحد فقط؛ لا يجرب كلمات مرور ولا يرسل نماذج تسجيل دخول.")
            line("• غياب ترويسة لا يثبت وحده وجود ثغرة؛ يلزم مراجعة سياق التطبيق.")
            line("• لم يتم اختبار صلاحيات الحسابات أو API المحمية أو منطق الأعمال.")
            runOnUiThread {
                progress.progress = 100
                output.text = report.toString()
                runButton.isEnabled = true
            }
        }
    }

    private fun passwordAssessment(p: String): String {
        var pool = 0
        if (p.any { it.isLowerCase() }) pool += 26
        if (p.any { it.isUpperCase() }) pool += 26
        if (p.any { it.isDigit() }) pool += 10
        if (p.any { !it.isLetterOrDigit() }) pool += 32
        val entropy = if (pool > 0) p.length * log2(pool.toDouble()) else 0.0
        val level = when {
            p.length < 8 || entropy < 35 -> "ضعيفة"
            entropy < 60 -> "متوسطة"
            entropy < 80 -> "قوية"
            else -> "قوية جدًا"
        }
        return "التقييم: $level\nالطول: ${p.length}\nمجموعة الرموز المقدرة: $pool\nإنتروبيا تقريبية: ${"%.1f".format(Locale.US, entropy)} بت\nملاحظة: هذا تقدير محلي وليس محاولة لاكتشاف كلمة المرور."
    }

    private fun addText(s: String, size: Float, color: Int, bold: Boolean) {
        val t = TextView(this).apply {
            text = s; textSize = size; setTextColor(color)
            if (bold) typeface = Typeface.DEFAULT_BOLD
            setPadding(2, 14, 2, 10)
        }
        root.addView(t, matchWrap())
    }
    private fun makeButton(text: String, color: Int) = Button(this).apply {
        this.text = text
        setTextColor(Color.BLACK)
        setBackgroundColor(color)
        textSize = 15f
        isAllCaps = false
    }
    private fun matchWrap() = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
        bottomMargin = 12
    }
}
