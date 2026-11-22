import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export const adminEmail = (import.meta.env.VITE_ORBIT_ADMIN_EMAIL || "sanjaikumarb@gmail.com")
  .trim()
  .toLowerCase();
