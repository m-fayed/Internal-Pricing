/**
 * auth.service.js
 * -----------------------------------------------------------------------
 * Firebase Authentication helpers for the internal pricing tool.
 * -----------------------------------------------------------------------
 */

import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { auth } from './firebase-app.js';

/**
 * @param {(user: import('firebase/auth').User|null) => void} callback
 * @returns {import('firebase/auth').Unsubscribe}
 */
export function watchAuthState(callback) {
  return onAuthStateChanged(auth, (user) => {
    callback(user);
  }, (error) => {
    console.error('[auth] Auth state observer error:', error);
    callback(null);
  });
}

/**
 * @returns {import('firebase/auth').User|null}
 */
export function getCurrentUser() {
  return auth.currentUser;
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<import('firebase/auth').UserCredential>}
 */
export async function signIn(email, password) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signOutUser() {
  return signOut(auth);
}
