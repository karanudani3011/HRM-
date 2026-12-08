import { supabase } from './supabase';
import { auth } from '../firebase';

export async function matrimonyApi(action, params = {}) {
  const user = auth?.currentUser;
  if (!user) {
    window.location.assign('/portal/login');
    throw new Error('Please sign in to continue.');
  }
  const token = await user.getIdToken();
  const { data, error } = await supabase.functions.invoke('matrimony-api', {
    body: { action, ...params },
    headers: { 'x-firebase-token': token },
  });
  if (error || data?.error) {
    const status = error?.context?.status || error?.status || data?.status;
    const message = data?.error || error?.message || 'The request could not be completed.';
    if (status === 401) {
      window.location.assign('/portal/login');
    }
    const apiError = new Error(message);
    apiError.status = status;
    throw apiError;
  }
  return data || {};
}

export function matrimonyToast(message, type = 'error') {
  window.dispatchEvent(new CustomEvent('matrimony-toast', { detail: { message, type } }));
}
