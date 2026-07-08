/**
 * firestore.service.js
 * -----------------------------------------------------------------------
 * Centralized Firestore access layer.
 *
 * Imports Firestore's modular functions (collection, doc, getDocs, getDoc)
 * from the Firestore SDK, and the initialized `db` instance from
 * firebase-app.js. This is the only file where these Firestore functions
 * are called directly — every repository (categories, products, etc.)
 * Scope: Shared read and write helpers for Firebase repositories.
 * -----------------------------------------------------------------------
 */

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { db } from './firebase-app.js';

/**
 * Fetches every document in a collection.
 * @param {string} collectionName - Firestore collection name.
 * @returns {Promise<Array<Object>>} Array of documents, each including its `id`.
 */
export async function getCollection(collectionName) {
  const collectionRef = collection(db, collectionName);
  const snapshot = await getDocs(collectionRef);

  return snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));
}

/**
 * Fetches a single document by ID from a collection.
 * @param {string} collectionName - Firestore collection name.
 * @param {string} id - Document ID.
 * @returns {Promise<Object|null>} The document data (with `id`), or null if it doesn't exist.
 */
export async function getDocument(collectionName, id) {
  const docRef = doc(db, collectionName, id);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    return null;
  }

  return {
    id: docSnap.id,
    ...docSnap.data(),
  };
}

/**
 * Creates a document in a collection and returns the new document id.
 * @param {string} collectionName
 * @param {Object} data
 * @returns {Promise<string>}
 */
export async function addDocument(collectionName, data) {
  const collectionRef = collection(db, collectionName);
  const docRef = await addDoc(collectionRef, data);
  return docRef.id;
}

/**
 * Updates a document in a collection.
 * @param {string} collectionName
 * @param {string} id
 * @param {Object} data
 * @returns {Promise<void>}
 */
export async function updateDocument(collectionName, id, data) {
  const docRef = doc(db, collectionName, id);
  await updateDoc(docRef, data);
}

/**
 * Deletes a document from a collection.
 * @param {string} collectionName
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteDocument(collectionName, id) {
  const docRef = doc(db, collectionName, id);
  await deleteDoc(docRef);
}