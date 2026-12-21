# Shadow_19 — RORO Cybersecurity Platform

Android-native cybersecurity learning and defensive-analysis app built with Kotlin and Jetpack Compose.

## Project identity

- App / project name: **Shadow_19**
- Brand: **RORO**
- Application ID: `com.roro.shadow19`
- Minimum Android version: Android 8.0 (API 26)
- Target SDK: Android 16 (API 36)
- Compile SDK: Android 17 (API 37)
- Build stack: Android Gradle Plugin 9.6.0, Gradle 9.9.3, Compose compiler plugin 2.5.0, Compose BOM 2026.09.00
- JVM toolchain: JDK 17+

## Included in this delivery

1. Native Compose shell with navigation and the RORO dark visual system.
2. Command Center with entry points for the app modules.
3. Global Cyber Intelligence integration for the public CISA KEV JSON catalog. The UI reports network errors and never fills the feed with fabricated live records.
4. Independent vulnerability details with CISA and NIST NVD links.
5. Guided, local-only learning labs for web, networking, Linux, cryptography, forensics and safe malware triage concepts.
6. Academy path list with local completion tracking.
7. Twenty mini-tool entries, with local tools for SHA-256, Base64, URL encoding/decoding, JWT decoding, JSON formatting, header review, IP classification, IPv4 CIDR math, regex testing, log review, file signatures, and more. DNS and TLS inspection connect only to the entered hostname when the user presses Run.
8. Android Network Monitor using `ConnectivityManager`, `NetworkInterface` and `TrafficStats`; it does not claim to measure live Mbps or inspect traffic from other apps.
9. Tools Directory linking to official external projects; external tools are not represented as embedded tools.
10. A locally validated beginner CTF exercise.
11. About and initial privacy disclosure screens.
12. Minimal permissions, TLS-only network security configuration, adaptive icon and AndroidX SplashScreen integration.

## Open and build

Open this directory in a current Android Studio release that supports AGP 9.6.0 and Android SDK Platform 37. Install Android SDK Platform 36 and 37, Build Tools 37, and JDK 17 or newer. Gradle 9.9.3 is configured in `gradle/wrapper/gradle-wrapper.properties`.

The build environment used to assemble this source archive had no Android SDK, no installed Gradle distribution, and no outbound network access. Therefore, a Gradle sync, emulator run, APK build, AAB build, instrumentation test run, and device performance test have **not** been executed here. The official wrapper bootstrap JAR and launcher scripts are not included; generate them with an installed Gradle 9.9.3 environment using `gradle wrapper --gradle-version 9.9.3`, then run `gradle :app:assembleDebug` (or `./gradlew :app:assembleDebug` after creating the wrapper).

## Release signing

1. Generate a private upload key using Android Studio or `keytool`.
2. Copy `keystore.properties.example` to `keystore.properties`.
3. Fill in the real local path, alias and passwords. Never commit the properties file or keystore.
4. Build `:app:bundleRelease` from Android Studio / Gradle.
5. Verify the signed AAB with Play Console internal testing before any production rollout.

The source project intentionally does not contain signing credentials. See `RELEASE_CHECKLIST.md` for the required release gates.

## Important production gaps

This is the first implementation delivery, not a complete commercial release. The following are not completed and must not be advertised as available yet:

- Account registration, login, password reset, backend, cloud sync and account deletion.
- Full curriculum lesson text, illustrations, quizzes, certificates and downloadable offline course packs.
- Full Mini Bank / Shop / Social / Cloud / API demo sites with per-user isolated server-side datasets.
- Expanded live intelligence feeds from NIST, MITRE, ENISA, CERT-EU, FIRST, vendor advisories and RSS sources.
- CISA RSS/news parsing, source freshness monitoring and centralized backend caching.
- True throughput measurement with a documented consented test endpoint, per-app usage, or device telemetry beyond Android-exposed counters.
- A completed legal privacy policy URL, publisher contact details, Play Data Safety declarations, store listing, icon review and release QA evidence.
- Automated UI/integration/security tests and real-device profiling.

Do not submit this development build to Google Play as a finished product. Complete the remaining modules, test the full app on supported Android versions, review legal disclosures and sign the release artifact first.
