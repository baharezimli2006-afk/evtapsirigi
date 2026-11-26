import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const env = import.meta.env;

export const DEFAULT_DATABASE_ID =
  'ai-studio-android-edutrack-42f56b16-7ab7-4c05-8c31-094feaafab91';

const RUNTIME_CONFIG_STORAGE_KEY = 'edutrack_firebase_web_config';

export interface FirebaseWebConfigInput {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  databaseId?: string;
}

function isPlaceholder(value?: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return (
    lower.startsWith('your_') ||
    lower.includes('placeholder') ||
    lower === 'undefined' ||
    lower === 'null'
  );
}

function loadRuntimeConfigFromStorage(): FirebaseWebConfigInput | null {
  try {
    const raw = localStorage.getItem(RUNTIME_CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<FirebaseWebConfigInput>;
    if (
      !isPlaceholder(parsed.apiKey) &&
      !isPlaceholder(parsed.authDomain) &&
      !isPlaceholder(parsed.projectId) &&
      !isPlaceholder(parsed.appId)
    ) {
      return {
        apiKey: parsed.apiKey!.trim(),
        authDomain: parsed.authDomain!.trim(),
        projectId: parsed.projectId!.trim(),
        storageBucket: parsed.storageBucket?.trim() || undefined,
        messagingSenderId: parsed.messagingSenderId?.trim() || undefined,
        appId: parsed.appId!.trim(),
        databaseId: parsed.databaseId?.trim() || DEFAULT_DATABASE_ID,
      };
    }
    return null;
  } catch {
    return null;
  }
}

const envConfigCandidate = {
  VITE_FIREBASE_API_KEY: env.VITE_FIREBASE_API_KEY?.trim() || '',
  VITE_FIREBASE_AUTH_DOMAIN: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  VITE_FIREBASE_PROJECT_ID: env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  VITE_FIREBASE_APP_ID: env.VITE_FIREBASE_APP_ID?.trim() || '',
};

export const firebaseMissingVars = Object.entries(envConfigCandidate)
  .filter(([, val]) => isPlaceholder(val))
  .map(([key]) => key);

const envConfigured = firebaseMissingVars.length === 0;
const runtimeConfig = envConfigured ? null : loadRuntimeConfigFromStorage();

export const isFirebaseFromRuntimeStorage = !envConfigured && runtimeConfig !== null;
export const isFirebaseConfigured = envConfigured || runtimeConfig !== null;

export const firestoreDatabaseId = envConfigured
  ? !isPlaceholder(env.VITE_FIREBASE_DATABASE_ID)
    ? env.VITE_FIREBASE_DATABASE_ID!.trim()
    : DEFAULT_DATABASE_ID
  : runtimeConfig?.databaseId || DEFAULT_DATABASE_ID;

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (envConfigured) {
  const config = {
    apiKey: envConfigCandidate.VITE_FIREBASE_API_KEY,
    authDomain: envConfigCandidate.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: envConfigCandidate.VITE_FIREBASE_PROJECT_ID,
    storageBucket: !isPlaceholder(env.VITE_FIREBASE_STORAGE_BUCKET)
      ? env.VITE_FIREBASE_STORAGE_BUCKET!.trim()
      : undefined,
    messagingSenderId: !isPlaceholder(env.VITE_FIREBASE_MESSAGING_SENDER_ID)
      ? env.VITE_FIREBASE_MESSAGING_SENDER_ID!.trim()
      : undefined,
    appId: envConfigCandidate.VITE_FIREBASE_APP_ID,
  };
  app = getApps().length > 0 ? getApp() : initializeApp(config);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app, firestoreDatabaseId);
} else if (runtimeConfig) {
  const config = {
    apiKey: runtimeConfig.apiKey,
    authDomain: runtimeConfig.authDomain,
    projectId: runtimeConfig.projectId,
    storageBucket: runtimeConfig.storageBucket,
    messagingSenderId: runtimeConfig.messagingSenderId,
    appId: runtimeConfig.appId,
  };
  app = getApps().length > 0 ? getApp() : initializeApp(config);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app, firestoreDatabaseId);
}

export const auth = authInstance;
export const db = dbInstance;

export function parseFirebaseConfigSnippet(input: string): Partial<FirebaseWebConfigInput> {
  const extract = (key: string): string | undefined => {
    const regex = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const match = input.match(regex);
    return match?.[1]?.trim();
  };
  return {
    apiKey: extract('apiKey'),
    authDomain: extract('authDomain'),
    projectId: extract('projectId'),
    storageBucket: extract('storageBucket'),
    messagingSenderId: extract('messagingSenderId'),
    appId: extract('appId'),
  };
}

export function saveRuntimeFirebaseConfig(config: FirebaseWebConfigInput): void {
  if (
    isPlaceholder(config.apiKey) ||
    isPlaceholder(config.authDomain) ||
    isPlaceholder(config.projectId) ||
    isPlaceholder(config.appId)
  ) {
    throw new Error('apiKey, authDomain, projectId və appId sahələri mütləq doldurulmalıdır.');
  }
  localStorage.setItem(
    RUNTIME_CONFIG_STORAGE_KEY,
    JSON.stringify({
      ...config,
      databaseId: config.databaseId?.trim() || DEFAULT_DATABASE_ID,
    })
  );
  window.location.reload();
}

export function clearRuntimeFirebaseConfig(): void {
  localStorage.removeItem(RUNTIME_CONFIG_STORAGE_KEY);
  window.location.reload();
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google giriş pəncərəsi bağlandı. Yenidən cəhd edin.';
    case 'auth/cancelled-popup-request':
      return 'Giriş sorğusu ləğv edildi.';
    case 'auth/popup-blocked':
      return 'Brauzer açılan pəncərəni (popup) blokladı. Zəhmət olmasa icazə verin.';
    case 'auth/unauthorized-domain':
      return 'Bu domen Firebase Authentication "Authorized domains" siyahısına əlavə edilməyib.';
    case 'auth/network-request-failed':
      return 'İnternet bağlantısı xətası. Şəbəkəni yoxlayın.';
    case 'auth/invalid-api-key':
      return 'Firebase API açarı etibarsızdır. Konfiqurasiyanı yoxlayın.';
    default:
      return (err as Error)?.message || 'Google ilə daxil olarkən xəta baş verdi.';
  }
}

export async function signInWithGoogle(): Promise<{ user: User | null; error?: string }> {
  if (!authInstance) {
    return {
      user: null,
      error: 'Firebase konfiqurasiyası əlavə edilməyib. "Firebase Qoş" və ya Demo rejimindən istifadə edin.',
    };
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const res = await signInWithPopup(authInstance, provider);
    return { user: res.user };
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-blocked') {
      try {
        await signInWithRedirect(authInstance, provider);
        return { user: null };
      } catch (redirectErr) {
        return { user: null, error: mapAuthError(redirectErr) };
      }
    }
    return { user: null, error: mapAuthError(err) };
  }
}

export async function consumeGoogleRedirectResult(): Promise<{ user: User | null; error?: string }> {
  if (!authInstance) return { user: null };
  try {
    const result = await getRedirectResult(authInstance);
    return { user: result?.user ?? null };
  } catch (err) {
    return { user: null, error: mapAuthError(err) };
  }
}

export async function signOutFirebase(): Promise<void> {
  if (authInstance) {
    await signOut(authInstance);
  }
}
