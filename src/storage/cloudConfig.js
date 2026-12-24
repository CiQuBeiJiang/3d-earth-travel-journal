/*
 * The Supabase project that holds the online copy. Both values are meant to be public:
 * what anyone may do with them is decided by supabase/schema.sql. Never put a secret or
 * service_role key here. Set VITE_SUPABASE_URL to use another project.
 */
export const CLOUD_URL = import.meta.env.VITE_SUPABASE_URL || 'https://ggkngkbqwriqcljfrmig.supabase.co';
export const CLOUD_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_McxCJVuebXDkAWsWxxGjVQ_x23hCgdR';
