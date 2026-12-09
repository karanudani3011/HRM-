import { onAuthStateChanged } from 'firebase/auth';
import { supabase } from './supabase';
import { auth } from '../firebase';

function waitForAuthReady() {
  if (!auth) return Promise.resolve(null);
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

async function extractError(error, data) {
  let status = error?.context?.status || error?.status || data?.status || 500;
  let message = data?.error || error?.message || 'The request could not be completed.';
  if (error?.context && typeof error.context.json === 'function') {
    const body = await error.context.json().catch(() => null);
    if (body?.error) message = body.error;
    if (error.context.status) status = error.context.status;
  }
  return { status, message };
}

export async function matrimonyApi(action, params = {}) {
  const user = await waitForAuthReady();
  if (!user) {
    window.location.assign('/portal/login');
    throw { status: 401, message: 'Please sign in to continue.' };
  }

  const invokeWithToken = async (forceRefresh = false) => {
    const token = await user.getIdToken(forceRefresh);
    return supabase.functions.invoke('matrimony-api', {
      body: { action, ...params },
      headers: { 'x-firebase-token': token },
    });
  };

  let { data, error } = await invokeWithToken(false);

  if (error || data?.error) {
    let { status, message } = await extractError(error, data);

    if (status === 401) {
      ({ data, error } = await invokeWithToken(true));
      if (!error && !data?.error) {
        return data || {};
      }
      ({ status, message } = await extractError(error, data));
      if (status === 401) {
        window.location.assign('/portal/login');
      }
    }

    console.error('matrimony-api', action, status, message);
    const apiError = new Error(message);
    apiError.status = status;
    throw apiError;
  }

  return data || {};
}

export function matrimonyToast(message, type = 'error') {
  window.dispatchEvent(new CustomEvent('matrimony-toast', { detail: { message, type } }));
}
