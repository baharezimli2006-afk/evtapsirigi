import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function isSafePublicSupabaseKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('sb_secret_')) return false;
  try {
    const parts = trimmed.split('.');
    if (parts.length === 3) {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(Buffer.from(base64, 'base64').toString('utf8')) as {
        role?: string;
      };
      if (payload.role === 'service_role') return false;
    }
  } catch {
    // Non-JWT keys (e.g. sb_publishable_...) are allowed
  }
  return true;
}

function pickFirstEnv(
  envMap: Record<string, string | undefined>,
  keys: string[]
): string {
  for (const key of keys) {
    const val = envMap[key]?.trim().replace(/^["']|["']$/g, '');
    if (val && !val.toLowerCase().startsWith('your_') && !val.includes('your-project-ref')) {
      return val;
    }
  }
  return '';
}

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const mergedEnv: Record<string, string | undefined> = {
    ...fileEnv,
    ...process.env,
  };

  const resolvedUrl = pickFirstEnv(mergedEnv, [
    'VITE_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_URL',
  ]);

  const rawKey = pickFirstEnv(mergedEnv, [
    'VITE_SUPABASE_ANON_KEY',
    'VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
    'VITE_SUPABASE_PUBLISHABLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    'SUPABASE_ANON_KEY',
    'SUPABASE_PUBLISHABLE_KEY',
  ]);

  const resolvedAnonKey = isSafePublicSupabaseKey(rawKey) ? rawKey : '';

  const define: Record<string, string> = {};
  if (resolvedUrl) {
    define['import.meta.env.VITE_SUPABASE_URL'] = JSON.stringify(resolvedUrl);
  }
  if (resolvedAnonKey) {
    define['import.meta.env.VITE_SUPABASE_ANON_KEY'] = JSON.stringify(resolvedAnonKey);
  }

  return {
    plugins: [react(), tailwindcss()],
    define,
    build: {
      outDir: 'dist',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom'],
            supabase: ['@supabase/supabase-js'],
            charts: ['recharts'],
          },
        },
      },
    },
  };
});
