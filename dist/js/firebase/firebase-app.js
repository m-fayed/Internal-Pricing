import { initializeApp, getApp, getApps } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { FIREBASE_CONFIG } from '../config/firebase.config.js';

const app = getApps().length ? getApp() : initializeApp(FIREBASE_CONFIG);

const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };