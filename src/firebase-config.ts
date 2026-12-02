import type { FirebaseOptions } from 'firebase/app';

// Paste the web app config from the Firebase console here (Project settings > Your apps).
// It is public by design: the database rules in database.rules.json do the protecting.
// While this is null, Muster runs in offline mode only (big screen, no phones).
export const firebaseConfig: FirebaseOptions | null = null;
