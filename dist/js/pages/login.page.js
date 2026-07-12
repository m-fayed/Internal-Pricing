/**
 * login.page.js
 * -----------------------------------------------------------------------
 * Handles Firebase Authentication sign-in and redirect to the dashboard.
 * -----------------------------------------------------------------------
 */

import { loginUser } from '../firebase/auth.repository.js';
import { watchAuthState } from '../firebase/auth.service.js';

const loginForm = document.getElementById('loginForm');
const loginEmailInput = document.getElementById('loginEmail');
const loginPasswordInput = document.getElementById('loginPassword');
const loginButton = document.getElementById('loginButton');
const loginSpinner = document.getElementById('loginSpinner');
const loginStatus = document.getElementById('loginStatus');
const SESSION_STORAGE_KEY = 'internal-pricing:user';

function readPersistedSession() {
  try {
    const storedValue = window.localStorage.getItem(SESSION_STORAGE_KEY);
    return storedValue ? JSON.parse(storedValue) : null;
  } catch (error) {
    console.warn('[login] Failed to read persisted session:', error);
    return null;
  }
}

function persistSession(user) {
  if (!user) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }

  window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
    uid: user.uid || '',
    email: user.email || '',
  }));
}

const persistedSession = readPersistedSession();
if (persistedSession) {
  window.location.replace('/index.html');
}

watchAuthState((user) => {
  if (user) {
    persistSession(user);
    window.location.replace('/index.html');
  }
});

function setStatus(message, type = '') {
  loginStatus.textContent = message;
  loginStatus.className = `status ${type}`.trim();
}

function setSubmittingState(isSubmitting) {
  loginButton.disabled = isSubmitting;
  loginButton.classList.toggle('is-loading', isSubmitting);
  loginSpinner.classList.toggle('is-active', isSubmitting);
  loginButton.querySelector('.button-label').firstChild.textContent = isSubmitting ? 'Signing In...' : 'Sign In';
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const email = loginEmailInput.value.trim();
  const password = loginPasswordInput.value;

  if (!email) {
    setStatus('Please enter your email address.', 'error');
    loginEmailInput.focus();
    return;
  }

  if (!password) {
    setStatus('Please enter your password.', 'error');
    loginPasswordInput.focus();
    return;
  }

  try {
    setSubmittingState(true);
    setStatus('Signing you in...', 'loading');

    const credential = await loginUser(email, password);
    persistSession(credential.user);
    setStatus('Signed in successfully. Redirecting...', 'success');
    window.location.replace('/index.html');
  } catch (error) {
    console.error('[login] Sign-in failed:', error);
    setStatus(error.message || 'Unable to sign in. Please try again.', 'error');
  } finally {
    setSubmittingState(false);
  }
});
