# BLACK CHAT — Quality and Repair Report

Generated: 2026-12-25

## Automated checks

- JavaScript module syntax (`node --check`): PASS.
- HTML IDs: 295 total, 0 duplicates.
- Buttons: 236 total; 115 buttons have IDs and all 115 IDs are referenced by the application scripts (main app + global network module).
- Local HTML paths: 12 references checked, 0 missing.
- CSS: 9 stylesheets parsed; 0 top-level parse errors.
- JSON: web manifest, project manifest, and Firebase rules all parsed successfully.
- Firebase root access remains closed (`.read=false`, `.write=false`); message deletion is sender-only and hidden-message records are user-scoped.
- BLACK HUB: 89 original + 411 standalone = **500 unique tool entries**. All standalone metadata groups have corresponding runner switch cases, and variants stay in the supported range.
- BLACK PLUS: 100 base + 100 extra free + 200 premium + 200 extra premium = **600 feature entries**.
- Voice record button: exactly one recorder click handler remains.
- Pending-send de-duplication, realtime reconciliation, reply metadata, audio upload type, message history paging, long-press delete menu and AI context trimming: PASS static checks.
- Core WebRTC `startCall` through `listenIncomingCalls` source block: byte-for-byte unchanged from the previous package.
- PWA: manifest and service worker are present; cache key changed to v4 to refresh installed clients.

## Changes included

1. Long-press menu is moved to a viewport-fixed layer, with all eight reactions visible, plus reply, copy, and trash actions. Popup coordinates are clamped to the visible screen width/height.
2. Trash opens **لدي فقط** and **لدى الجميع**. Everyone-delete appears only on a message whose `senderId` matches the authenticated user. Local hide is per-user and can sync across devices after Firebase rules are published.
3. A user-specific hidden path was added to `firebase/database.rules.json`. The rules allow each user to read/write only their own hidden list.
4. Firebase message write rules now allow a sender to remove only their own message in direct chats or groups. Other users' messages remain non-deletable by that client.
5. Older history auto-loads in 25-message pages when scrolling near the top; the manual button remains available.
6. Per-conversation send locking and pending-vs-server matching prevent a single action from rendering an optimistic bubble and a second realtime bubble simultaneously.
7. Duplicate legacy voice-recorder handler was removed. The remaining handler records, previews, and uploads after confirmation. Audio/video uploads use Cloudinary's `video` resource type while app audio messages retain `type: "audio"`.
8. Audio playback hydrates lazy-hidden URLs on play. AI default depth is quick/short and outgoing history is trimmed to four recent turns with shorter excerpts.

## Checks that require live accounts/devices

Not performed here: Firebase write/delete against the user's live project, a real voice record/upload/playback cycle through the configured Cloudinary preset, two-account message delivery/read status, incoming/outgoing WebRTC calls on two phones, live Gemini generation using the user's own API key/quota, and manual tapping of every dynamically generated BLACK HUB/PLUS action. The report does not claim these live tests passed.

## Required Firebase step

Before **لدى الجميع** and cross-device **لدي فقط** sync can work, merge the included `firebase/database.rules.json` with the rules currently deployed in Firebase and publish the result. The file is based on the latest project rules snapshot found in the workspace; do not overwrite newer custom live rules without comparing them first. If the rules are not published, `لدي فقط` still falls back to this device's local storage, while `لدى الجميع` will be rejected by Firebase.
