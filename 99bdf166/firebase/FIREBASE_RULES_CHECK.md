# Firebase Realtime Database — message storage check

The app stores private messages at `messages/{chatId}/{messageId}` and group messages at `groupMessages/{groupId}/{messageId}`. A sent text message contains `senderId`, `senderName`, `text`, `type`, `createdAt`, and the sender's own delivery/read fields.

## Before testing

1. Open Firebase Console → Realtime Database → Rules.
2. Confirm that `messages/$chatId` grants read access only when `auth.uid` is a participant in `chats/$chatId/participants`.
3. Confirm that `messages/$chatId/$messageId` permits creating a new message only when the authenticated user is a participant and `newData.senderId === auth.uid`.
4. Confirm the corresponding participant-only rule exists for `groupMessages/$groupId/$messageId`.
5. Do not replace the entire Rules document with this guide, and do not set root `.read` or `.write` to `true`.

## Expected private-message rule fragment

Merge this branch into the existing top-level `rules` object only if your currently deployed rules are missing it. Preserve all your other existing branches (`users`, `publicProfiles`, `chats`, `userChats`, `groups`, `presence`, `blocks`, `stories`, `calls`, and any newer branches):

```json
"messages": {
  "$chatId": {
    ".read": "auth != null && root.child('chats').child($chatId).child('participants').child(auth.uid).val() === true",
    "$messageId": {
      ".write": "auth != null && !data.exists() && root.child('chats').child($chatId).child('participants').child(auth.uid).val() === true && newData.child('senderId').val() === auth.uid && newData.child('type').isString()",
      "reactions": {
        "$uid": {
          ".write": "auth != null && auth.uid === $uid && root.child('chats').child($chatId).child('participants').child(auth.uid).val() === true && root.child('messages').child($chatId).child($messageId).exists()"
        }
      },
      "deliveredTo": {
        "$uid": {
          ".write": "auth != null && auth.uid === $uid && root.child('chats').child($chatId).child('participants').child(auth.uid).val() === true && root.child('messages').child($chatId).child($messageId).exists()"
        }
      },
      "readBy": {
        "$uid": {
          ".write": "auth != null && auth.uid === $uid && root.child('chats').child($chatId).child('participants').child(auth.uid).val() === true && root.child('messages').child($chatId).child($messageId).exists()"
        }
      }
    }
  }
}
```

This fragment is not a complete deployable Rules file. The project already has a historical rules version with this branch; compare it to the rules currently deployed in Firebase before editing anything.

## Real verification

After deploying the app, sign in on two separate accounts. Send a message from account A to account B; confirm it appears on the right for A and on the left for B, refresh both pages, and confirm it remains present. Repeat in a group. If Firebase returns `PERMISSION_DENIED`, the app reports it; that is a Rules/configuration problem, not proof that a local optimistic bubble was saved.
