# Shadow_19 — Privacy Notice (development draft)

**Important:** This is a technical disclosure for the current development build, not a legally reviewed Google Play Privacy Policy. The publisher must add its legal identity, contact address, retention terms, jurisdiction, and a public HTTPS URL before production release.

## Current build behavior

- The app does not currently create user accounts or synchronize profile data to a backend.
- Learning progress is stored locally in Android app preferences on the device.
- Toolbox calculations such as SHA-256, Base64, URL decoding, JSON formatting, regex matching, and log text analysis run locally in the app.
- The Global Cyber Intelligence screen requests the public CISA Known Exploited Vulnerabilities JSON feed when opened or refreshed. The request is sent directly to CISA.
- DNS Lookup sends the entered hostname to the Android system DNS resolver when the user runs the tool.
- SSL Certificate Inspector makes an HTTPS connection to the hostname the user entered and displays the server certificate details.
- Network Monitor reads Android connectivity state and aggregate TrafficStats counters exposed by the operating system.

## Permissions

The current manifest requests `INTERNET` and `ACCESS_NETWORK_STATE`. It does not request contacts, SMS, microphone, camera, location, accessibility, or background location permissions.

## Sensitive information

Do not enter real passwords, authentication tokens, private keys, confidential logs, or personal information into educational tools. The app does not need such information for the functions included in this development build.

## Changes before public release

A final policy must accurately describe any future account backend, analytics, crash reporting, push notifications, diagnostic collection, third-party SDKs, retention, deletion, and data sharing. Play Console Data Safety answers must be completed from the final release build and its SDK inventory.
