// Firebase is optional.
// The website works immediately in local demo mode.
// To sync the same data on every device, create a Firebase project,
// enable Cloud Firestore, create a Web App, and paste its public config below.
// Never paste your Google password or OTP anywhere in this project.
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: ''
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);
