/**
 * auth.repository.js
 * -----------------------------------------------------------------------
 * Repository layer for Firebase Authentication and user profile storage.
 * -----------------------------------------------------------------------
 */

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { doc, setDoc } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db } from './firebase-app.js';
import { COLLECTIONS } from '../shared/constants.js';

const auth = getAuth();

function mapAuthError(error) {
  switch (error?.code) {
    case 'auth/email-already-in-use':
      return 'This email is already registered.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Please choose a stronger password.';
    case 'auth/user-not-found':
      return 'No account was found for this email.';
    case 'auth/wrong-password':
      return 'The password you entered is incorrect.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please try again later.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}

/**
 * @param {string} name
 * @param {string} email
 * @param {string} password
 * @returns {Promise<import('firebase/auth').UserCredential>}
 */
export async function registerUser(name, email, password) {
  const trimmedName = name.trim();
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedName || !trimmedEmail || !password) {
    throw new Error('Full name, email, and password are required.');
  }

  try {
    const credential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
    const user = credential.user;

    await setDoc(doc(db, COLLECTIONS.USERS, user.uid), {
      name: trimmedName,
      email: trimmedEmail,
      createdAt: new Date(),
    });

    return credential;
  } catch (error) {
    throw new Error(mapAuthError(error));
  }
}

/**
 * @param {string} email
 * @param {string} password
 * @returns {Promise<import('firebase/auth').UserCredential>}
 */
export async function loginUser(email, password) {
  const trimmedEmail = email.trim().toLowerCase();

  if (!trimmedEmail || !password) {
    throw new Error('Email and password are required.');
  }

  try {
    return signInWithEmailAndPassword(auth, trimmedEmail, password);
  } catch (error) {
    throw new Error(mapAuthError(error));
  }
}
