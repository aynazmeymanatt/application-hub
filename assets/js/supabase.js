import { createClient } from '../vendor/supabase-js.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

if (SUPABASE_URL.includes('YOUR-PROJECT') || SUPABASE_ANON_KEY.includes('YOUR-ANON')) {
  console.warn('Fill in assets/js/config.js with your Supabase URL and anon key.');
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
