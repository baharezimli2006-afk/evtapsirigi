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

const DEFAULT_DATABASE_ID = 'ai-studio-android-edutrack-42f56b16-7ab7-4c05-8c31-094feaafab91';

const requiredEnvMap = {
  VITE_FIREBASE_API_KEY: env.VITE_FIREBASE_API_KEY?.trim() || '',
  VITE_FIREBASE_AUTH_DOMAIN: env.VITE_FIREBASE_AUTH_DOMAIN?.trim() || '',
  VITE_FIREBASE_PROJECT_ID: env.VITE_FIREBASE_PROJECT_ID?.trim() || '',
  VITE_FIREBASE_APP_ID: env.VITE_FIREBASE_APP_ID?.trim() || '',
};

function isPlaceholder(value: string): boolean {
  if (!value) return true;
  const lower = value.toLowerCase();
  return (
    lower.startsWith('your_') ||
    lower.includes('placeholder') ||
    lower === 'undefined' ||
    lower === 'null'
  );
}

export const firebaseMissingVars = Object.entries(requiredEnvMap)
  .filter(([, val]) => isPlaceholder(val))
  .map(([key]) => key);

export const isFirebaseConfigured = firebaseMissingVars.length === 0;

export const firestoreDatabaseId =
  (env.VITE_FIREBASE_DATABASE_ID?.trim() && !isPlaceholder(env.VITE_FIREBASE_DATABASE_ID.trim())
    ? env.VITE_FIREBASE_DATABASE_ID.trim()
    : DEFAULT_DATABASE_ID);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  const config = {
    apiKey: requiredEnvMap.VITE_FIREBASE_API_KEY,
    authDomain: requiredEnvMap.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: requiredEnvMap.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    appId: requiredEnvMap.VITE_FIREBASE_APP_ID,
  };
  app = getApps().length > 0 ? getApp() : initializeApp(config);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app, firestoreDatabaseId);
}

export const auth = authInstance;
export const db = dbInstance;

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
      return 'Firebase API açarı etibarsızdır. Mühit dəyişənlərini yoxlayın.';
    default:
      return (err as Error)?.message || 'Google ilə daxil olarkən xəta baş verdi.';
  }
}

export async function signInWithGoogle(): Promise<{ user: User | null; error?: string }> {
  if (!authInstance) {
    return {
      user: null,
      error: 'Firebase mühit dəyişənləri quraşdırılmayıb. Demo rejimindən istifadə edə bilərsiniz.',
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
