import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

const env = import.meta.env;
const RUNTIME_STORAGE_KEY = 'edutrack_supabase_web_config';

export interface SupabaseConfigInput {
  url: string;
  anonKey: string;
}

function cleanValue(value?: string): string {
  return (value || '').trim().replace(/^["']|["']$/g, '');
}

function isPlaceholder(value?: string): boolean {
  const trimmed = cleanValue(value);
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower.startsWith('your_') ||
    lower.includes('your-project-ref') ||
    lower.includes('placeholder') ||
    lower === 'undefined' ||
    lower === 'null'
  );
}

export function isServiceRoleJwt(token: string): boolean {
  const trimmed = cleanValue(token);
  if (trimmed.toLowerCase().startsWith('sb_secret_')) return true;
  try {
    const parts = trimmed.split('.');
    if (parts.length !== 3) return false;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const payload = JSON.parse(json) as { role?: string };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}

function loadRuntimeConfig(): SupabaseConfigInput | null {
  try {
    const raw = localStorage.getItem(RUNTIME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseConfigInput>;
    const cleanUrl = cleanValue(parsed.url).replace(/\/+$/, '');
    const cleanKey = cleanValue(parsed.anonKey);
    if (!isPlaceholder(cleanUrl) && !isPlaceholder(cleanKey)) {
      if (isServiceRoleJwt(cleanKey)) {
        localStorage.removeItem(RUNTIME_STORAGE_KEY);
        return null;
      }
      return {
        url: cleanUrl,
        anonKey: cleanKey,
      };
    }
    return null;
  } catch {
    return null;
  }
}

const envUrl = cleanValue(env.VITE_SUPABASE_URL).replace(/\/+$/, '');
const envAnonKey = cleanValue(env.VITE_SUPABASE_ANON_KEY);

const envConfigured =
  !isPlaceholder(envUrl) && !isPlaceholder(envAnonKey) && !isServiceRoleJwt(envAnonKey);
const runtimeConfig = envConfigured ? null : loadRuntimeConfig();

export const isSupabaseFromRuntimeStorage = !envConfigured && runtimeConfig !== null;
export const isSupabaseConfigured = envConfigured || runtimeConfig !== null;
export const activeSupabaseUrl = envConfigured
  ? envUrl
  : runtimeConfig?.url || '';

export const supabaseMissingVars = [
  isPlaceholder(envUrl) ? 'VITE_SUPABASE_URL' : null,
  isPlaceholder(envAnonKey) ? 'VITE_SUPABASE_ANON_KEY' : null,
].filter((x): x is string => Boolean(x));

let supabaseClient: SupabaseClient | null = null;

if (envConfigured) {
  supabaseClient = createClient(envUrl, envAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'edutrack_supabase_auth',
    },
  });
} else if (runtimeConfig) {
  supabaseClient = createClient(runtimeConfig.url, runtimeConfig.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'edutrack_supabase_auth',
    },
  });
}

export const supabase = supabaseClient;

export function saveRuntimeSupabaseConfig(input: SupabaseConfigInput): void {
  const cleanUrl = cleanValue(input.url).replace(/\/+$/, '');
  const cleanKey = cleanValue(input.anonKey);

  if (isPlaceholder(cleanUrl) || isPlaceholder(cleanKey)) {
    throw new Error('Supabase Project URL və Anon/Publishable açarı doldurulmalıdır.');
  }
  if (!cleanUrl.startsWith('https://')) {
    throw new Error('Supabase URL https:// ilə başlamalıdır.');
  }
  if (isServiceRoleJwt(cleanKey)) {
    throw new Error(
      'Təhlükəsizlik xətası: service_role və ya sb_secret açarını frontend tətbiqinə daxil etmək qadağandır! Yalnız anon / publishable (public) açarı istifadə edin.'
    );
  }

  localStorage.setItem(
    RUNTIME_STORAGE_KEY,
    JSON.stringify({ url: cleanUrl, anonKey: cleanKey })
  );
  window.location.reload();
}

export function clearRuntimeSupabaseConfig(): void {
  localStorage.removeItem(RUNTIME_STORAGE_KEY);
  window.location.reload();
}

export function mapSupabaseError(err: unknown): string {
  const rawMsg =
    (err as { message?: string; error_description?: string })?.error_description ||
    (err as { message?: string })?.message ||
    '';
  const msg = rawMsg.toLowerCase();

  if (msg.includes('access_denied') || msg.includes('cancelled') || msg.includes('canceled')) {
    return 'Google ilə giriş istifadəçi tərəfindən ləğv edildi.';
  }
  if (msg.includes('provider is not enabled') || msg.includes('unsupported provider')) {
    return 'Supabase Dashboard-da Google OAuth provayderi aktiv edilməyib (Authentication → Providers → Google).';
  }
  if (msg.includes('redirect_uri_mismatch') || msg.includes('redirect url')) {
    return 'OAuth Redirect URL uyğunsuzluğu: Supabase Redirect URLs və Google Cloud Authorized Redirect URIs ayarlarını yoxlayın.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'İnternet bağlantısı və ya Supabase URL xətası. Şəbəkəni yoxlayın.';
  }
  if (msg.includes('invalid api key') || msg.includes('invalid jwt')) {
    return 'Supabase ANON açarı etibarsızdır. Mühit dəyişənlərini yoxlayın.';
  }
  if (msg.includes('row-level security') || msg.includes('permission denied')) {
    return `Bu əməliyyat üçün icazəniz yoxdur (RLS təhlükəsizlik siyasəti: ${rawMsg}).`;
  }
  if (
    (msg.includes('relation') && msg.includes('does not exist')) ||
    msg.includes('could not find the table') ||
    msg.includes('could not find the function') ||
    msg.includes('schema cache')
  ) {
    return 'Supabase verilənlər bazası cədvəlləri hələ yaradılmayıb. Layihədəki supabase/schema.sql faylını Supabase Dashboard → SQL Editor bölməsində icra (Run) edin.';
  }

  return rawMsg || 'Gözlənilməz sistem xətası baş verdi.';
}

export async function signInWithGoogleOAuth(): Promise<{ error?: string }> {
  if (!supabaseClient) {
    return {
      error:
        'Supabase konfiqurasiyası əlavə edilməyib. "Supabase-i Aktivləşdir" və ya Demo rejimindən istifadə edin.',
    };
  }
  const redirectTo = `${window.location.origin}/auth/callback`;
  const { error } = await supabaseClient.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    return { error: mapSupabaseError(error) };
  }
  return {};
}

export async function consumeOAuthCallbackFromUrl(): Promise<{
  user: User | null;
  error?: string;
}> {
  if (typeof window === 'undefined') return { user: null };

  const searchParams = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const urlError =
    searchParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error_description') ||
    hashParams.get('error');

  if (urlError) {
    const cleanUrl = window.location.pathname === '/auth/callback' ? '/' : window.location.pathname;
    window.history.replaceState(null, '', cleanUrl);
    return { user: null, error: mapSupabaseError({ message: decodeURIComponent(urlError) }) };
  }

  if (!supabaseClient) return { user: null };

  const hasAuthParams =
    searchParams.has('code') ||
    hashParams.has('access_token') ||
    window.location.pathname === '/auth/callback';

  if (hasAuthParams) {
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      window.history.replaceState(null, '', '/');
      if (error) return { user: null, error: mapSupabaseError(error) };
      return { user: data.session?.user ?? null };
    } catch (err) {
      window.history.replaceState(null, '', '/');
      return { user: null, error: mapSupabaseError(err) };
    }
  }

  return { user: null };
}

export async function signOutSupabase(): Promise<void> {
  if (supabaseClient) {
    await supabaseClient.auth.signOut();
  }
}

export const MULTI_ROLE_EXCEPTION_EMAIL = 'baharezimli2006@gmail.com';

export function isMultiRoleExceptionEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === MULTI_ROLE_EXCEPTION_EMAIL;
}

export function isTeacherEduEmail(email?: string | null): boolean {
  if (!email) return false;
  if (isMultiRoleExceptionEmail(email)) return true;
  const normalized = email.trim().toLowerCase();
  return /^[^@\s]+@([a-z0-9-]+\.)*edu(\.[a-z]{2,3})?$/.test(normalized);
}

