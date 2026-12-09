import { supabase } from './supabase';

async function extractAdminError(error, data) {
  let status = error?.context?.status || error?.status || data?.status || 500;
  let message = data?.error || error?.message || 'The admin request failed.';
  if (error?.context && typeof error.context.json === 'function') {
    const body = await error.context.json().catch(() => null);
    if (body?.error) message = body.error;
    if (error.context.status) status = error.context.status;
  }
  return { status, message };
}

export async function adminApi(action, params = {}) {
  const token = sessionStorage.getItem('hrm_admin_token');
  const { data, error } = await supabase.functions.invoke('admin-api', {
    body: { action, ...params },
    headers: token ? { 'x-admin-token': token } : {},
  });
  if (error || data?.error) {
    const { status, message } = await extractAdminError(error, data);
    if (status === 401) {
      sessionStorage.removeItem('hrm_admin_token');
      localStorage.removeItem('adminAuth');
      window.location.assign('/admin/login');
    }
    console.error('admin-api', action, status, message);
    const err = new Error(message);
    err.status = status;
    throw err;
  }
  return data || {};
}
