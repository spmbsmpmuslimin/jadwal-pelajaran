// src/lib/supabase.js
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase env variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Simple error handler
export const handleError = (error) => {
  if (error) {
    console.error('Supabase Error:', error);
    return { success: false, message: error.message };
  }
  return { success: true };
};

// Auth shortcuts
export const auth = {
  signUp: (email, password) => supabase.auth.signUp({ email, password }),
  signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
  signOut: () => supabase.auth.signOut(),
  getUser: () => supabase.auth.getUser(),
};

// DB shortcuts  
export const db = {
  select: (table, columns = '*') => supabase.from(table).select(columns),
  insert: (table, data) => supabase.from(table).insert(data).select(),
  update: (table, id, data) => supabase.from(table).update(data).eq('id', id).select(),
  delete: (table, id) => supabase.from(table).delete().eq('id', id),
};

export default supabase;