import { supabase } from './supabase.js';
import { requireAuth, signOut } from './auth.js';

const session = await requireAuth();
if (session) {
  document.getElementById('user-email').textContent = session.user.email;
  document.getElementById('sign-out').addEventListener('click', signOut);

  // Phase 1 connection test: count rows without downloading them.
  const status = document.getElementById('db-status');
  const { count, error } = await supabase
    .from('opportunities')
    .select('*', { count: 'exact', head: true });

  status.textContent = error
    ? `Database error: ${error.message}`
    : `Connected. ${count} opportunities in the database.`;
  status.classList.toggle('error', Boolean(error));
}
