/**
 * register.page.js
 * -----------------------------------------------------------------------
 * Handles the public registration form and stores user data in Firestore.
 * -----------------------------------------------------------------------
 */

import { registerUser } from '../firebase/auth.repository.js';

const registerForm = document.getElementById('registerForm');
const registerNameInput = document.getElementById('registerName');
const registerEmailInput = document.getElementById('registerEmail');
const registerPasswordInput = document.getElementById('registerPassword');
const registerButton = document.getElementById('registerButton');
const registerSpinner = document.getElementById('registerSpinner');
const registerStatus = document.getElementById('registerStatus');

function setStatus(message, type = '') {
  registerStatus.textContent = message;
  registerStatus.className = `status ${type}`.trim();
}

function setSubmittingState(isSubmitting) {
  registerButton.disabled = isSubmitting;
  registerButton.classList.toggle('is-loading', isSubmitting);
  registerSpinner.classList.toggle('is-active', isSubmitting);
  registerButton.querySelector('.button-label').firstChild.textContent = isSubmitting ? 'Creating Account...' : 'Create Account';
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

registerForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const name = registerNameInput.value.trim();
  const email = registerEmailInput.value.trim();
  const password = registerPasswordInput.value;

  if (!name) {
    setStatus('Please enter your full name.', 'error');
    registerNameInput.focus();
    return;
  }

  if (!email) {
    setStatus('Please enter your email address.', 'error');
    registerEmailInput.focus();
    return;
  }

  if (!isValidEmail(email)) {
    setStatus('Please enter a valid email address.', 'error');
    registerEmailInput.focus();
    return;
  }

  if (!password || password.length < 6) {
    setStatus('Please choose a password with at least 6 characters.', 'error');
    registerPasswordInput.focus();
    return;
  }

  try {
    setSubmittingState(true);
    setStatus('Creating your account...', 'loading');

    await registerUser(name, email, password);
    setStatus('Account created successfully. Redirecting to the dashboard...', 'success');

    window.location.href = '/index.html';
  } catch (error) {
    console.error('[register] Registration failed:', error);
    setStatus(error.message || 'Unable to create your account. Please try again.', 'error');
  } finally {
    setSubmittingState(false);
  }
});
