# Setup: phones (Firebase) and hosting (GitHub Pages)

About 10 minutes. The big screen works without any of this.

## 1. Firebase

1. Go to https://console.firebase.google.com and click **Create a project**. Name it `muster`.
   Turn Google Analytics off. Create.
2. **Build > Realtime Database > Create database**. Location: **Belgium (europe-west1)**.
   Start in **locked mode**.
3. In the database, open the **Rules** tab, delete what is there, paste in the whole of
   `database.rules.json` from this folder, and click **Publish**.
4. **Build > Authentication > Get started > Sign-in method > Anonymous > Enable > Save**.
5. **Authentication > Settings > Authorized domains > Add domain**: `sidlovatt.github.io`.
6. **Project settings** (cog, top left) > **Your apps** > the web icon `</>`. Nickname `muster`,
   no hosting. Register. Copy the `firebaseConfig = { ... }` block it shows.
7. Paste that block into `src/firebase-config.ts`, replacing `null`, so it reads:

   ```ts
   export const firebaseConfig: FirebaseOptions | null = {
     apiKey: '...',
     authDomain: 'muster-xxxx.firebaseapp.com',
     databaseURL: 'https://muster-xxxx-default-rtdb.europe-west1.firebasedatabase.app',
     projectId: 'muster-xxxx',
     storageBucket: '...',
     messagingSenderId: '...',
     appId: '...',
   };
   ```

   Or just send the block to Claude. It is safe to share: the rules protect the data.

## 2. GitHub Pages

1. Create the repository `sidlovatt/muster` (public, empty, no README) at https://github.com/new.
2. Push this folder to it (Claude can do this once the repo exists).
3. Repository **Settings > Pages > Build and deployment > Source: GitHub Actions**.
4. Every push to `main` deploys. The site is `https://sidlovatt.github.io/muster/`,
   the big screen is `https://sidlovatt.github.io/muster/host/`.

## 3. Before Friday

- Open the host page on the big screen once while online, so it is cached for no-internet use.
- Try it with two or three real phones on mobile data and on the unit Wi-Fi.
