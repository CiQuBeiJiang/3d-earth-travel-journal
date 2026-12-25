/*
 * The Supabase project that holds the online copy; see .env.example. Both values end up in
 * the website and are meant to be public: what anyone may do with them is decided by
 * supabase/schema.sql. Never put a secret or service_role key here.
 * Without them the website keeps everything in the browser.
 */
export const CLOUD_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const CLOUD_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
