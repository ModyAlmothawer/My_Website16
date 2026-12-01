# MDARK7 LOVE CHAT ❤️

A private, Arabic-first romantic chat website built with **HTML, CSS, JavaScript, and Firebase**.

## Features

- Full-screen animated cinematic welcome screen.
- Optional background music (added locally by the site owner).
- Email/password sign-up and sign-in.
- Google sign-in.
- Real-time text messaging with Cloud Firestore.
- Responsive dark romantic interface.

## Project structure

```text
MDARK7-LOVE-CHAT/
├── assets/
│   └── .gitkeep
├── index.html
├── style.css
├── firebase.js
├── app.js
├── firestore.rules
├── firebase.json
├── .firebaserc
├── .gitignore
└── README.md
```

## 1. Firebase setup

This project is configured for the Firebase project `mdark7-love-chat`.

1. Open [Firebase Console](https://console.firebase.google.com/).
2. In **Authentication → Sign-in method**, enable **Email/Password** and **Google**.
3. Create a **Cloud Firestore** database.
4. In **Authentication → Settings → Authorized domains**, add the domain where the website will run.
5. Create the two accounts that will use the private chat.

### Restrict the chat to two accounts

1. Open **Authentication → Users** and copy the UID of each of the two accounts.
2. Open `firestore.rules`.
3. Replace `REPLACE_WITH_FIRST_USER_UID` and `REPLACE_WITH_SECOND_USER_UID` with the two real UIDs.
4. In Firebase Console, open **Firestore Database → Rules**, paste the complete contents of `firestore.rules`, and click **Publish**.

**Do not deploy the rules with the placeholder UIDs unchanged.** Until replaced, the chat will deny access. Do not use open rules such as `allow read, write: if true`.

## 2. Background music

The repository intentionally does **not** include a commercial song file. To use music:

1. Make sure you have the rights/permission to use the audio on your website.
2. Put your permitted audio file in `assets/`.
3. Name it `music.m4a` (or update the `src` in `index.html`).

Browsers generally block autoplay with sound. The music starts after the visitor presses **ابدأ الحكاية**.

The animated intro is built into CSS and does not require an external video file.

## 3. Run locally

Because the project uses JavaScript modules, serve it through a local web server rather than opening `index.html` as a `file://` URL.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## 4. Deploy with Firebase Hosting

Install Node.js and Firebase CLI, then run these commands from the project folder:

```bash
npm install -g firebase-tools
firebase login
firebase use mdark7-love-chat
firebase deploy --only hosting
```

The Firebase Hosting URL will be printed after deployment.

## 5. Upload to GitHub

1. Create a new repository on GitHub.
2. Keep it **Private** if you do not want the source code publicly visible.
3. Upload the project files, or use Git:

```bash
git init
git add .
git commit -m "Initial MDARK7 LOVE CHAT project"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace the GitHub URL with your repository URL.

## Security and limitations

- Never commit Firebase service-account JSON files, private keys, passwords, or `.env` files.
- Firebase web config is client-side configuration, not a service-account secret. Protect your data with Authentication and Firestore Security Rules.
- The included rules restrict message access to the two configured UIDs.
- This starter currently supports text messages only. Image/video uploads, voice notes, push notifications, and calls are not implemented.
- GitHub Pages alone does not replace Firebase configuration or Firestore Security Rules. Use Firebase Hosting (or another HTTPS host) for the configured Firebase deployment.

## License

No license is included. Add a license only if you want to grant others permission to reuse the code.
