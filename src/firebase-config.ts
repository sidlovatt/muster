import type { FirebaseOptions } from 'firebase/app';

// Web app config from the Firebase console (Project settings > Your apps).
// It is public by design: the database rules in database.rules.json do the protecting.
// Set this to null to force offline mode only (big screen, no phones).
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: 'AIzaSyAbwjit2qAv7z0N1VS2zhvkJyXv9ABY0Xk',
  authDomain: 'muster-b4c5c.firebaseapp.com',
  databaseURL: 'https://muster-b4c5c-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'muster-b4c5c',
  storageBucket: 'muster-b4c5c.firebasestorage.app',
  messagingSenderId: '901743577061',
  appId: '1:901743577061:web:18a679afbc6560eaef910c',
};
