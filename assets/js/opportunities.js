import { supabase } from './supabase.js';

export const LIST_COLUMNS = 'id,seq_id,country,city,organization_name,opportunity_type,opportunity_title,' +
  'degree_level,field_of_study,application_status,application_date,deadline,priority,created_at';

const EQ_FILTERS = ['country', 'opportunity_type', 'degree_level', 'application_status', 'funding_type', 'priority'];
const SEARCH_COLUMNS = ['organization_name', 'opportunity_title', 'city', 'field_of_study', 'department', 'research_area'];
const clean = (s) => String(s).replace(/[,()*\\%]/g, ' ').trim();   // characters that would break the filter syntax

/** Adds the user's filters to a query. Works on both the table and the export view. */
export function applyFilters(query, f = {}) {
  for (const k of EQ_FILTERS) if (f[k]) query = query.eq(k, f[k]);
  if (f.statuses?.length) query = query.in('application_status', f.statuses);
  if (f.q && clean(f.q)) {
    const s = clean(f.q);
    query = query.or(SEARCH_COLUMNS.map(c => `${c}.ilike.*${s}*`).join(','));
  }
  if (f.field_of_study && clean(f.field_of_study)) query = query.ilike('field_of_study', `%${clean(f.field_of_study)}%`);
  if (f.deadline_from) query = query.gte('deadline', f.deadline_from);
  if (f.deadline_to) query = query.lte('deadline', f.deadline_to);
  return query;
}

export async function createOpportunity(values) {
  const { data, error } = await supabase.from('opportunities').insert(values).select('id, seq_id').single();
  if (error) throw error;
  return data;
}

/** One page of rows (filtering, sorting and paging all happen in the database). */
export async function fetchPage({ filters = {}, sort, page = 0, pageSize = 25, columns = LIST_COLUMNS }) {
  let q = applyFilters(supabase.from('opportunities').select(columns, { count: 'exact' }), filters);
  q = q.order(sort.column, { ascending: sort.ascending, nullsFirst: false });
  if (sort.column !== 'seq_id') q = q.order('seq_id', { ascending: false });
  const { data, count, error } = await q.range(page * pageSize, page * pageSize + pageSize - 1);
  if (error) throw error;
  return { rows: data, total: count ?? 0 };
}

export async function countWhere(filters) {
  const { count, error } = await applyFilters(supabase.from('opportunities').select('id', { count: 'exact', head: true }), filters);
  if (error) throw error;
  return count ?? 0;
}

export async function fetchOne(id) {
  const { data, error } = await supabase.from('opportunities').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
}

export async function fetchHistory(id) {
  const { data, error } = await supabase.from('status_history').select('old_status,new_status,changed_at')
    .eq('opportunity_id', id).order('changed_at');
  if (error) throw error;
  return data;
}

export async function updateOpportunity(id, values) {
  const { data, error } = await supabase.from('opportunities').update(values).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Nothing was updated (record not found or not allowed).');
}

export async function deleteOpportunity(id) {
  const { data, error } = await supabase.from('opportunities').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Nothing was deleted (record not found or not allowed).');
}

/** All rows for CSV: by ids (selected), or by filters (filtered / all). Reads in chunks of 1000. */
export async function fetchForExport({ filters = {}, ids } = {}) {
  const rows = [];
  if (ids) {
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase.from('opportunities_export').select('*').in('id', ids.slice(i, i + 100));
      if (error) throw error;
      rows.push(...data);
    }
    return rows.sort((a, b) => a.seq_id - b.seq_id);
  }
  for (let from = 0; ; from += 1000) {
    const q = applyFilters(supabase.from('opportunities_export').select('*').order('seq_id'), filters);
    const { data, error } = await q.range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  return rows;
}
