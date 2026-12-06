import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const withCacheBust = (fileUrl, updatedAt) => {
  if (!fileUrl) return '';
  try {
    const url = new URL(fileUrl);
    if (updatedAt) url.searchParams.set('v', String(new Date(updatedAt).getTime()));
    return url.toString();
  } catch {
    const separator = fileUrl.includes('?') ? '&' : '?';
    return updatedAt ? `${fileUrl}${separator}v=${encodeURIComponent(new Date(updatedAt).getTime())}` : fileUrl;
  }
};

export const useMou = (portalType) => {
  const [mou, setMou] = useState(null);
  const [loading, setLoading] = useState(Boolean(portalType));
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadMou = async () => {
      setLoading(true);
      setError('');
      try {
        const { data, error: fetchError } = await supabase
          .from('mou_documents')
          .select('title,version,file_url,updated_at')
          .eq('portal_type', portalType)
          .maybeSingle();
        if (fetchError) throw fetchError;
        if (active) {
          setMou(data ? { ...data, view_url: withCacheBust(data.file_url, data.updated_at) } : null);
        }
      } catch (fetchError) {
        if (active) {
          setMou(null);
          setError(fetchError?.message || 'The MOU could not be loaded right now.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMou();
    return () => { active = false; };
  }, [portalType]);

  return { mou, loading, error };
};

export default useMou;
