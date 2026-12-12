import { supabase } from './supabase.js';

// Resolved from this file's location, so it works from any page depth.
const LOGIN_URL = new URL('../../login.html', import.meta.url).href;
const HOME_URL  = new URL('../../index.html', import.meta.url).href;

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/** Call at the top of every protected page. Redirects to login if signed out. */
export async function requireAuth() {
  const session = await getSession();
  if (!session) {
    location.replace(LOGIN_URL);
    return null;
  }
  return session;
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  location.replace(HOME_URL);
}

export async function signOut() {
  await supabase.auth.signOut();
  location.replace(LOGIN_URL);
}
