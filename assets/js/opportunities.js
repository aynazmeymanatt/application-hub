import { supabase } from './supabase.js';

export async function createOpportunity(values) {
  const { data, error } = await supabase
    .from('opportunities')
    .insert(values)
    .select('id, seq_id')
    .single();
  if (error) throw error;
  return data;
}
