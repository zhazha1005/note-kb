import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * 两个环境变量都配好，前端才认为数据库连通。
 * 缺一个就在页面上提示去补 .env.local / Vercel 环境变量。
 */
export const isSupabaseReady = Boolean(
  supabaseUrl && supabaseUrl.startsWith("http") && supabaseAnonKey,
);

export const supabase = createClient(
  supabaseUrl && supabaseUrl.startsWith("http") ? supabaseUrl : "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key",
  {
    auth: { persistSession: false },
  },
);
