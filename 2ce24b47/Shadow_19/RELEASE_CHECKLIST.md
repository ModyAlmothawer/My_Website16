# Shadow_19 — Google Play release gate

Do not mark the app production-ready until every applicable item is checked against the final signed build.

## Engineering

- [ ] Generate the official Gradle wrapper using Gradle 9.9.3 and commit `gradlew`, `gradlew.bat`, and `gradle-wrapper.jar`.
- [ ] Run Gradle sync and `:app:testDebugUnitTest` successfully.
- [ ] Build and install `:app:assembleDebug` on a physical Android device.
- [ ] Test Arabic layout/RTL, English system locale, small screens, large screens, keyboard handling, rotation and process recreation.
- [ ] Test CISA feed success, empty response, HTTP errors, timeouts, offline startup and manual retry.
- [ ] Test all 20 Toolbox actions with valid, invalid, empty and oversized inputs.
- [ ] Test Network Monitor on Wi-Fi, mobile data, VPN, airplane mode and devices where TrafficStats returns unavailable values.
- [ ] Run accessibility checks, crash checks, memory profiling, battery profiling and startup performance checks.
- [ ] Review exported components, network security, dependency vulnerabilities and release R8 behavior.

## Product, privacy and policy

- [ ] Implement and test registration, login, reset and account deletion before advertising account functionality.
- [ ] Add final Terms of Use, publisher contact, and a legally reviewed public HTTPS Privacy Policy.
- [ ] Complete Play Console Data Safety from the final app and SDK inventory.
- [ ] Add a support email/site and a vulnerability disclosure contact.
- [ ] Complete content rating, target audience, ads declaration (if applicable), store listing and screenshots.
- [ ] Verify target API 36 or newer immediately before submission.
- [ ] Run Google Play internal testing and review the Pre-launch Report.

## Signing and delivery

- [ ] Generate a private upload key and back it up securely.
- [ ] Add local `keystore.properties` without committing it.
- [ ] Build `:app:bundleRelease` and verify the resulting AAB signature.
- [ ] Upload to an internal testing track before staged production rollout.
