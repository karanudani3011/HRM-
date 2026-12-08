import { supabase } from './supabase';

export async function adminApi(action, params = {}) {
  const token = sessionStorage.getItem('hrm_admin_token');
  const { data, error } = await supabase.functions.invoke('admin-api', {
    body: { action, ...params },
    headers: token ? { 'x-admin-token': token } : {},
  });
  if (error || data?.error) {
    const status = error?.context?.status || error?.status || data?.status;
    if (status === 401) {
      sessionStorage.removeItem('hrm_admin_token');
      localStorage.removeItem('adminAuth');
      window.location.assign('/admin/login');
    }
    const err = new Error(data?.error || error?.message || 'The admin request failed.');
    err.status = status;
    throw err;
  }
  return data || {};
}
