import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  'https://placeholder.supabase.co';

const hasRealSupabaseUrl = Boolean(supabaseUrl && !supabaseUrl.includes('placeholder'));
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || '';

if (hasRealSupabaseUrl && !supabaseServiceKey && process.env.NODE_ENV === 'production') {
  console.error(
    '[Supabase:Server] CRITICAL: SUPABASE_SERVICE_ROLE_KEY is missing. Refusing to fall back to the public anon key.'
  );
}

export const supabaseAdmin = createClient(
  supabaseUrl,
  supabaseServiceKey || (hasRealSupabaseUrl ? 'missing-service-role-key' : 'placeholder-service-key'),
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (url, options = {}) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);
        return fetch(url, {
          ...options,
          signal: controller.signal,
        }).finally(() => clearTimeout(timeoutId));
      },
    },
  }
);

export default supabaseAdmin;
