# BLACK HACK LAB — Android Studio source project

## What this build does
- Performs a real, single-request HTTP(S) reachability check against a URL you enter.
- Resolves DNS and reads selected security response headers.
- Locally estimates password strength; the password stays on-device.
- Reports what was actually checked and explicitly lists what was not tested.

## Important limits
This starter build does NOT perform password guessing, login attempts, credential discovery, authenticated API testing, APK static analysis, or exploit testing. A missing header is not automatically a vulnerability. Do not scan systems without authorization.

## Build the APK
1. Open this folder in Android Studio (Giraffe or newer).
2. Allow Gradle sync and install Android SDK Platform 35 if prompted.
3. Choose Build > Build Bundle(s) / APK(s) > Build APK(s).
4. Android Studio outputs the APK under `app/build/outputs/apk/debug/`.

This workspace does not include Android SDK/Gradle, so a compiled APK cannot be produced in this environment. The exact uploaded image is included as `app/src/main/res/drawable-nodpi/lab_background.jpg`; this initial source version reserves it in the project but uses a dark overlay-first layout for legibility. 
