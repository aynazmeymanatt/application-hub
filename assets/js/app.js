import { supabase } from './supabase.js';
import { initTopbar } from './nav.js';

const session = await initTopbar('home');
if (session) {
  const dbStatus = document.getElementById('db-status');
  const { count, error, status: httpStatus } = await supabase
    .from('opportunities')
    .select('*', { count: 'exact', head: true });

  dbStatus.textContent = error
    ? `Database error (HTTP ${httpStatus}): ${error.message || error.code || 'no details'}`
    : `Connected. ${count} opportunities in the database.`;
  dbStatus.classList.toggle('error', Boolean(error));
}
