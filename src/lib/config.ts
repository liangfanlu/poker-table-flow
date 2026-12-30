/**
 * 云端模式由 Vite 环境变量决定：
 * - 同时配置 VITE_SUPABASE_URL 与 VITE_SUPABASE_ANON_KEY：自动启用 Supabase 云端同步；
 * - 任一缺失：自动降级为本地演示模式（localStorage）。
 */
const env = import.meta.env;

export const SUPABASE_URL = String(env.VITE_SUPABASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = String(env.VITE_SUPABASE_ANON_KEY ?? '').trim();

export const CLOUD_ENABLED = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
export const LOCAL_DEMO_MODE = !CLOUD_ENABLED;
