import { supabase } from '../lib/supabase';

export const getMouAcceptanceFields = async (tableName, mou, acceptedAt) => {
  if (!mou || !acceptedAt) return {};

  const values = {};
  const checks = await Promise.all(['mou_version', 'mou_accepted_at'].map(async (column) => {
    try {
      const { error } = await supabase.from(tableName).select(column).limit(0);
      return { column, exists: !error };
    } catch {
      return { column, exists: false };
    }
  }));

  checks.forEach(({ column, exists }) => {
    if (!exists) return;
    values[column] = column === 'mou_version' ? (mou.version || null) : acceptedAt;
  });
  return values;
};
