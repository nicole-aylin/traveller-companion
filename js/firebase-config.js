// Firebase settings for the shared campaign database.
// Paste the values from Firebase console → Project settings → Your apps → Web app (SDK setup and configuration → Config).
// These values are not secret: access is controlled by the sign-in allowlist in firestore.rules.
// While apiKey is empty the app keeps its old behaviour (Claude artifact database, else this browser only).
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDD4fLSI3nhPiQQ6nXoge06mjvFhACQLK4',
  authDomain: 'traveller-companion-9f19f.firebaseapp.com',
  projectId: 'traveller-companion-9f19f',
  storageBucket: 'traveller-companion-9f19f.firebasestorage.app',
  messagingSenderId: '962206794816',
  appId: '1:962206794816:web:b375f717f5c78356410ba5',
};

// All data lives under campaigns/<CAMPAIGN>/ in Firestore. Change it to start a separate campaign.
export const CAMPAIGN = 'main';
