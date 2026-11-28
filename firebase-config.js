/*
 * Firebase configuration — shared by the public site and admin.
 *
 * Replace the placeholder values below with your Firebase project config.
 * Find them in the Firebase Console → Project Settings → Your apps → Web app.
 */
const firebaseConfig = {
  apiKey: "AIzaSyDpr0SOTT7_IzuxCrWPFGJnipVYdC96-sc",
  authDomain: "personal-portfolio-78a62.firebaseapp.com",
  projectId: "personal-portfolio-78a62",
  storageBucket: "personal-portfolio-78a62.firebasestorage.app",
  messagingSenderId: "947692728620",
  appId: "1:947692728620:web:df8b0dcde87003b3c3fc89",
  measurementId: "G-PGEF97SGF7"
};

firebase.initializeApp(firebaseConfig);
window.db = firebase.firestore();
if (firebase.auth) {
    window.auth = firebase.auth();
}
